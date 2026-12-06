// Break Cover, underwriter side. Pricing and guardrails are the same code as POST /api/cover/quote
// (web/lib/server/cover.ts). This agent also audits every policy written: it reads PolicyBought from the
// mirror node, posts a "cover-written" message to the underwriter HCS topic, and refreshes the public JSON.
//
//   npx tsx underwriter/cover.ts --quote <rungId> <payoutHbar> <tenorHours> <buyer0x>   # print a quote or refusal
//   npx tsx underwriter/cover.ts --refusal <rungId> [payout] [tenor] [buyer]            # quote + record a refusal
//   npx tsx underwriter/cover.ts --sync                                                  # audit new policies to HCS, refresh JSON
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createPublicClient, http, keccak256, toHex } from "viem";
import { REPO, MIRROR, HASHSCAN, RPC } from "./env.ts";
import { hederaTestnet } from "./ladder.ts";
import { publishMessage } from "./report.ts";
import { makeQuote, TRIGGER_RULE } from "../../web/lib/server/cover.ts";

export { makeQuote };
export const DEPLOY_PATH = join(REPO, "contracts/deployments/break-cover.json");
export const WEB_JSON = join(REPO, "web/lib/generated/cover.json");
export const COVER_ABI = JSON.parse(readFileSync(join(REPO, "contracts/abi/BreakCover.json"), "utf8"));
const client = createPublicClient({ chain: hederaTestnet, transport: http(RPC, { retryCount: 3 }) });

const readJ = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const writeJ = (p: string, o: unknown) => writeFileSync(p, JSON.stringify(o, null, 2) + "\n");
const hbar = (t: bigint | number | string) => Number(t) / 1e8;

/** Merge a patch into both public records (deployment file and the web hand-off JSON). */
export function recordCover(fn: (dep: any, web: any) => void) {
  const dep = readJ(DEPLOY_PATH), web = readJ(WEB_JSON);
  fn(dep, web);
  web.updatedAt = new Date().toISOString();
  writeJ(DEPLOY_PATH, dep); writeJ(WEB_JSON, web);
}

async function policyBoughtTxs(address: string): Promise<Map<number, { tx: string; ts: string }>> {
  const topic0 = keccak256(toHex("PolicyBought(uint256,address,uint256,uint256,uint256,uint64,bytes32)"));
  const r = await fetch(`${MIRROR}/contracts/${address}/results/logs?topic0=${topic0}&order=asc&limit=100`);
  const m = new Map<number, { tx: string; ts: string }>();
  if (!r.ok) return m;
  for (const l of (await r.json()).logs ?? []) m.set(Number(BigInt(l.topics[1])), { tx: l.transaction_hash, ts: l.timestamp });
  return m;
}

export async function syncCover() {
  const dep = readJ(DEPLOY_PATH);
  const address = dep.address as `0x${string}`;
  const read = (functionName: string, args: unknown[] = []) => client.readContract({ address, abi: COVER_ABI, functionName, args }) as Promise<any>;
  const count = Number(await read("policyCount"));
  const txs = count ? await policyBoughtTxs(address) : new Map();
  const STATUS = ["none", "open", "claimed", "released"];
  const policies: any[] = [];
  for (let i = 0; i < count; i++) {
    const p = await read("getPolicy", [BigInt(i)]);
    const [hit] = await read("triggered", [BigInt(i)]);
    const prev = (dep.policies ?? []).find((x: any) => x.policyId === i) ?? {};
    const t = txs.get(i);
    policies.push({
      ...prev, policyId: i, holder: p.holder, rungId: Number(p.rungId), payoutTinybar: String(p.payout), premiumTinybar: String(p.premium),
      payoutHbar: hbar(p.payout), premiumHbar: hbar(p.premium), startedAt: Number(p.startedAt), expiry: Number(p.expiry),
      expiryIso: new Date(Number(p.expiry) * 1000).toISOString(), status: STATUS[Number(p.status)], triggered: hit, quoteHash: p.quoteHash,
      buyTx: t?.tx ?? prev.buyTx ?? null, buyTxLink: t?.tx ? `${HASHSCAN}/tx/${t.tx}` : prev.buyTxLink ?? null,
    });
  }
  // HCS audit trail: one "cover-written" message per policy, posted once.
  for (const p of policies) {
    if (p.hcs) continue;
    const msg = { v: 1, kind: "cover-written", contract: address, policyId: p.policyId, rungId: p.rungId, holder: p.holder, premiumTinybar: p.premiumTinybar, payoutTinybar: p.payoutTinybar, expiry: p.expiry, quoteHash: p.quoteHash, tx: p.buyTx, trigger: "Ladder.solvedAt != 0 && solvedAt <= expiry" };
    const out = await publishMessage(msg);
    p.hcs = { txId: out.txId, sequence: out.sequence, hashscan: out.hashscan };
    console.log(JSON.stringify({ event: "hcs-cover-written", policyId: p.policyId, ...p.hcs }));
  }
  const [locked, free, premiumsIn, paidOut, bal] = await Promise.all([read("locked"), read("freeCollateral"), read("premiumsIn"), read("paidOut"), client.getBalance({ address })]);
  recordCover((d, w) => {
    d.policies = policies;
    w.policies = policies;
    w.triggerRule = TRIGGER_RULE;
    w.ledger = {
      ...w.ledger,
      note: "Premiums are paid into the BreakCover contract, not the underwriter account, so a ledger built from the underwriter account's transfers will not see them. They accrue in the contract as underwriter free collateral (withdrawable with withdrawFree). Figures read from the contract.",
      premiumsInTinybar: String(premiumsIn), lockedTinybar: String(locked), freeTinybar: String(free), paidOutTinybar: String(paidOut),
      contractBalanceTinybar: String(bal / 10_000_000_000n), exposureHbar: hbar(locked), exposureLimitHbar: 3,
      readAt: new Date().toISOString(),
    };
  });
  console.log(JSON.stringify({ event: "synced", policies: policies.length, lockedHbar: hbar(locked), freeHbar: hbar(free), premiumsInHbar: hbar(premiumsIn) }));
  return policies;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2);
  if (a[0] === "--quote" || a[0] === "--refusal") {
    const q = await makeQuote({ rungId: Number(a[1]), payoutHbar: Number(a[2] ?? 0.5), tenorHours: Number(a[3] ?? 24), buyer: a[4] ?? String(process.env.BP_BUYER_EVM_ADDRESS ?? "").trim() });
    console.log(JSON.stringify(q, null, 2));
    if (a[0] === "--refusal" && !q.accepted) {
      recordCover((d, w) => {
        const entry = { at: new Date().toISOString(), request: q.request, reason: q.reason, fallProbWithinTenor: (q as any).pricing?.fallProbWithinTenor ?? null, checks: q.checks, source: "agents/underwriter/cover.ts (same code as POST /api/cover/quote)" };
        d.refusals = [...(d.refusals ?? []), entry]; w.refusals = [...(w.refusals ?? []), entry];
      });
    }
  } else if (a[0] === "--sync") {
    await syncCover();
  } else {
    console.log("usage: --quote <rungId> <payoutHbar> <tenorHours> <buyer> | --refusal <rungId> ... | --sync");
  }
  process.exit(0);
}
