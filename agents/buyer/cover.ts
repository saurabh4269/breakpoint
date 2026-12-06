// Break Cover buyer: get a signed quote from the underwriter, buy the policy on Hedera testnet, or claim/release.
//
//   npx tsx buyer/cover.ts --rung 13 --payout 0.5 --tenor 24          # quote + buy (prints policy id + HashScan)
//   npx tsx buyer/cover.ts --claim <policyId> [--send]                # simulate claim; --send submits it even if it reverts
//   npx tsx buyer/cover.ts --release <policyId>                       # after expiry with no trigger
//
// Quote source: --url https://<host>/api/cover/quote (or COVER_QUOTE_URL); otherwise the underwriter's quote code
// runs in-process (agents/underwriter/cover.ts, the same function the route serves).
// Key: BP_BUYER_PRIVATE_KEY (or HEDERA_PRIVATE_KEY), an ECDSA key. Hedera: msg.value is tinybar inside the EVM,
// JSON-RPC value is weibar (tinybar * 1e10).
import { createPublicClient, createWalletClient, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { HASHSCAN, RPC } from "../underwriter/env.ts";
import { hederaTestnet } from "../underwriter/ladder.ts";
import { COVER_ABI, DEPLOY_PATH, makeQuote, recordCover, syncCover } from "../underwriter/cover.ts";
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const opt = (f: string, d?: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const raw = String(process.env.BP_BUYER_PRIVATE_KEY || process.env.HEDERA_PRIVATE_KEY || "").trim();
if (!raw) throw new Error("set BP_BUYER_PRIVATE_KEY");
const account = privateKeyToAccount((raw.startsWith("0x") ? raw : `0x${raw}`) as Hex);
const pub = createPublicClient({ chain: hederaTestnet, transport: http(RPC, { retryCount: 3 }) });
const wallet = createWalletClient({ account, chain: hederaTestnet, transport: http(RPC, { retryCount: 2 }) });
const address = JSON.parse(readFileSync(DEPLOY_PATH, "utf8")).address as `0x${string}`;
const WEIBAR = 10_000_000_000n;
const log = (o: unknown) => console.log(JSON.stringify(o, null, 2));

async function quote() {
  const req = { rungId: Number(opt("--rung", "13")), payoutHbar: Number(opt("--payout", "0.5")), tenorHours: Number(opt("--tenor", "24")), buyer: account.address };
  const url = opt("--url", process.env.COVER_QUOTE_URL);
  if (url) {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(req) });
    return { source: url, q: await r.json() };
  }
  return { source: "in-process underwriter (agents/underwriter/cover.ts)", q: await makeQuote(req) };
}

async function buy() {
  const { source, q } = await quote();
  if (!q.accepted) { log({ event: "refused", source, reason: q.reason, checks: q.checks }); process.exit(2); }
  log({ event: "quote", source, rungId: q.quote.rungId, premiumHbar: q.premiumHbar, payoutHbar: q.payoutHbar, fallProbWithinTenor: q.pricing.fallProbWithinTenor, expiresAt: q.expiresAt, quoteHash: q.quoteHash, signer: q.signer });
  const tuple = { rungId: BigInt(q.quote.rungId), payout: BigInt(q.quote.payout), premium: BigInt(q.quote.premium), expiry: BigInt(q.quote.expiry), buyer: q.quote.buyer, nonce: BigInt(q.quote.nonce), deadline: BigInt(q.quote.deadline) };
  const value = tuple.premium * WEIBAR;
  const gas = await pub.estimateContractGas({ address, abi: COVER_ABI, functionName: "buy", args: [tuple, q.signature], value, account });
  const hash = await wallet.writeContract({ address, abi: COVER_ABI, functionName: "buy", args: [tuple, q.signature], value, gas: (gas * 120n) / 100n });
  const rc = await pub.waitForTransactionReceipt({ hash, pollingInterval: 2000, timeout: 180_000 });
  if (rc.status !== "success") throw new Error(`buy reverted ${hash}`);
  const policyId = Number(await pub.readContract({ address, abi: COVER_ABI, functionName: "policyCount" })) - 1;
  log({ event: "bought", policyId, tx: hash, hashscan: `${HASHSCAN}/tx/${hash}`, gasUsed: String(rc.gasUsed), contract: `${HASHSCAN}/contract/${address}` });
  recordCover((d, w) => {
    for (const o of [d, w]) {
      o.policies = o.policies ?? [];
      const p = o.policies.find((x: any) => x.policyId === policyId);
      const add = { policyId, buyTx: hash, buyTxLink: `${HASHSCAN}/tx/${hash}`, quoteSource: source, fallProbWithinTenor: q.pricing.fallProbWithinTenor, buyGasUsed: String(rc.gasUsed) };
      if (p) Object.assign(p, add); else o.policies.push(add);
    }
  });
  await new Promise((r) => setTimeout(r, 8000)); // let the mirror node index the event
  await syncCover(); // underwriter audit: HCS "cover-written" + refreshed JSON
}

async function act(fn: "claim" | "release", id: number) {
  try {
    await pub.simulateContract({ address, abi: COVER_ABI, functionName: fn, args: [BigInt(id)], account });
  } catch (e: any) {
    const reason = e?.cause?.reason ?? e?.shortMessage ?? String(e);
    log({ event: `${fn}-reverts`, policyId: id, reason });
    let tx: string | null = null;
    if (args.includes("--send")) { // submit anyway to leave an on-chain record of the revert
      tx = await wallet.writeContract({ address, abi: COVER_ABI, functionName: fn, args: [BigInt(id)], gas: 120_000n });
      const rc = await pub.waitForTransactionReceipt({ hash: tx as Hex, pollingInterval: 2000, timeout: 180_000 });
      log({ event: `${fn}-sent`, status: rc.status, tx, hashscan: `${HASHSCAN}/tx/${tx}` });
    }
    recordCover((d, w) => {
      const entry = { at: new Date().toISOString(), action: fn, policyId: id, reverted: true, reason, tx, txLink: tx ? `${HASHSCAN}/tx/${tx}` : null, mode: tx ? "sent on-chain" : "eth_call simulation" };
      d.claimChecks = [...(d.claimChecks ?? []), entry]; w.claimChecks = [...(w.claimChecks ?? []), entry];
    });
    return;
  }
  const hash = await wallet.writeContract({ address, abi: COVER_ABI, functionName: fn, args: [BigInt(id)] });
  const rc = await pub.waitForTransactionReceipt({ hash, pollingInterval: 2000, timeout: 180_000 });
  log({ event: fn, policyId: id, status: rc.status, tx: hash, hashscan: `${HASHSCAN}/tx/${hash}` });
  await syncCover();
}

if (opt("--claim")) await act("claim", Number(opt("--claim")));
else if (opt("--release")) await act("release", Number(opt("--release")));
else await buy();
process.exit(0);
