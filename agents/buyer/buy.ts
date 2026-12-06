// Breakpoint feed buyer: any agent with a Hedera testnet account can pay the x402 feed and verify it.
//
//   HEDERA_ACCOUNT_ID=0.0.x HEDERA_PRIVATE_KEY=0x... npx tsx agents/buyer/buy.ts https://<host>/api/feed
//   HEDERA_ACCOUNT_ID=0.0.x HEDERA_PRIVATE_KEY=0x... npx tsx agents/buyer/buy.ts --ens underwriter.breakpoint.eth
//
// HEDERA_PRIVATE_KEY is an ECDSA key (hex). HEDERA_ACCOUNT_ID may be omitted: it is looked up from the key's EVM
// address on the mirror node. Price: 0.1 HBAR (testnet). The facilitator (Blocky402) pays the network fee.
// With --ens, the endpoint (text `agent-endpoint[x402]`, else `url` + /api/feed) and the expected signer (addr)
// come from ENS on Sepolia, and the report signature is checked against that ENS address.
// Options: --max-tinybar <n> (spend cap, default 10000000 = 0.1 HBAR), --json (print the whole response).
import { wrapFetchWithPayment } from "@x402/fetch";
import { x402Client, x402HTTPClient } from "@x402/core/client";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { AccountId, Client, createClientHederaSigner, Hbar, PrivateKey, TransferTransaction } from "@x402/hedera";
import { createPublicClient, http, keccak256, toHex, verifyMessage } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { normalize } from "viem/ens";

const MIRROR = "https://testnet.mirrornode.hedera.com/api/v1";
const args = process.argv.slice(2);
const opt = (f: string) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const ensName = opt("--ens");
const maxTinybar = opt("--max-tinybar") ?? "10000000";

function canonicalJson(v: unknown): string {
  const sort = (x: any): any => typeof x === "bigint" ? x.toString() : Array.isArray(x) ? x.map(sort)
    : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, sort(x[k])])) : x;
  return JSON.stringify(sort(v));
}

async function resolveEns(name: string) {
  const c = createPublicClient({ chain: sepolia, transport: http(process.env.SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com", { retryCount: 3 }) });
  const n = normalize(name);
  const [addr, x402, url] = await Promise.all([
    c.getEnsAddress({ name: n }).catch(() => null),
    c.getEnsText({ name: n, key: "agent-endpoint[x402]" }).catch(() => null),
    c.getEnsText({ name: n, key: "url" }).catch(() => null),
  ]);
  const endpoint = x402 || (url ? url.replace(/\/$/, "") + (/\/api\/feed$/.test(url) ? "" : "/api/feed") : null);
  if (!endpoint) throw new Error(`ENS ${n} has no agent-endpoint[x402] or url text record`);
  return { name: n, addr: addr as `0x${string}` | null, endpoint };
}

async function main() {
  const rawKey = process.env.HEDERA_PRIVATE_KEY;
  if (!rawKey) throw new Error("set HEDERA_PRIVATE_KEY (ECDSA hex) and HEDERA_ACCOUNT_ID");
  const hex = (rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`) as `0x${string}`;
  let accountId = process.env.HEDERA_ACCOUNT_ID;
  if (!accountId) {
    const evm = privateKeyToAccount(hex).address;
    const a: any = await (await fetch(`${MIRROR}/accounts/${evm}`)).json();
    if (!a.account) throw new Error(`no Hedera account for ${evm}; fund it first`);
    accountId = a.account as string;
  }

  // A faucet-created (hollow) account has no key on-ledger yet, so the facilitator cannot check its signature.
  // Its first self-paid transaction completes it: send 1 tinybar to the fee account 0.0.98.
  const info: any = await (await fetch(`${MIRROR}/accounts/${accountId}`)).json().catch(() => ({}));
  if (info && info.account && !info.key) {
    console.log(`${accountId} is a hollow account; completing it with a 1 tinybar self-paid transfer`);
    const c = Client.forTestnet().setOperator(AccountId.fromString(accountId), PrivateKey.fromStringECDSA(hex.slice(2)));
    c.setMaxAttempts(30);
    const t = await new TransferTransaction().addHbarTransfer(accountId, Hbar.fromTinybars(-1)).addHbarTransfer("0.0.98", Hbar.fromTinybars(1)).execute(c);
    await t.getReceipt(c);
    c.close();
    for (let i = 0; i < 20; i++) { // wait for the mirror node to show the key (the facilitator reads it there)
      const j: any = await (await fetch(`${MIRROR}/accounts/${accountId}`)).json().catch(() => ({}));
      if (j.key) break;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }

  let url = args.find((a) => /^https?:\/\//.test(a));
  let ens: Awaited<ReturnType<typeof resolveEns>> | null = null;
  if (ensName) {
    ens = await resolveEns(ensName);
    url = url ?? ens.endpoint;
    console.log(`ENS ${ens.name}: endpoint ${ens.endpoint}, signer ${ens.addr}`);
  }
  if (!url) throw new Error("usage: buy.ts <feed url> | --ens <name>");

  // 1. Show the 402 challenge.
  const challenge = await fetch(url);
  console.log(`GET ${url} -> ${challenge.status}`);
  if (challenge.status === 402) {
    const body: any = await challenge.json().catch(() => ({}));
    const acc = body.accepts?.[0];
    if (acc) console.log(`price ${Number(acc.amount) / 1e8} HBAR on ${acc.network}, payTo ${acc.payTo}, feePayer ${acc.extra?.feePayer}`);
  }

  // 2. Pay with the official x402 client (signs a TransferTransaction; facilitator co-signs as fee payer).
  const signer = createClientHederaSigner(accountId, PrivateKey.fromStringECDSA(hex.slice(2)), { network: "hedera:testnet" });
  const client = new x402Client()
    .register("hedera:*", new ExactHederaScheme(signer))
    .setSpendControls({ allowedAssets: [{ network: "hedera:testnet", asset: "0.0.0", maxAmountPerPayment: maxTinybar }] });
  const payFetch = wrapFetchWithPayment(fetch, client);
  const res = await payFetch(url);
  if (!res.ok) throw new Error(`paid request failed: ${res.status} ${await res.text()}`);
  const data: any = await res.json();
  let settlement: any = null;
  try { settlement = new x402HTTPClient(client).getPaymentSettleResponse((n) => res.headers.get(n)); } catch {}
  const tx = settlement?.transaction ?? data.paid?.transaction;
  console.log(`paid from ${accountId}: tx ${tx}`);
  if (tx) console.log(`  https://hashscan.io/testnet/transaction/${tx}`);

  // 3. Verify the report: hash, signature, signer (ENS if given), and the HCS audit message.
  const r = data.report;
  if (r?.reportHash) {
    const { signature, reportHash, hcs, ...unsigned } = r;
    const recomputed = keccak256(toHex(canonicalJson(unsigned)));
    const expected = (ens?.addr ?? r.signer) as `0x${string}`;
    const sigOk = await verifyMessage({ address: expected, message: { raw: reportHash }, signature });
    console.log(`report ${r.decision}: hash ${recomputed === reportHash ? "OK" : "MISMATCH"}, signature by ${expected} ${sigOk ? "OK" : "INVALID"}${ens ? " (address from ENS)" : " (address from report; pass --ens to check against ENS)"}`);
    if (hcs?.topicId && hcs?.sequence) {
      const m: any = await (await fetch(`${MIRROR}/topics/${hcs.topicId}/messages/${hcs.sequence}`)).json().catch(() => null);
      let onHcs: any = null; try { onHcs = JSON.parse(Buffer.from(m.message, "base64").toString("utf8")); } catch {}
      console.log(`HCS ${hcs.topicId} #${hcs.sequence}: ${onHcs?.reportHash === reportHash ? "reportHash matches the public audit trail" : "could not match (multi-chunk or not yet on mirror)"}`);
    }
    console.log(`reason: ${r.reason}`);
    console.log(`quotes [rungId, fallProb30d, premiumPerHbar]: ${JSON.stringify(r.quotes)}`);
  }
  // 4. Verify the fresh spot quote signed for this call from the live ladder.
  const s = data.spot;
  if (s?.reportHash) {
    const { signature, reportHash, ...unsigned } = s;
    const recomputed = keccak256(toHex(canonicalJson(unsigned)));
    const expected = (ens?.addr ?? s.signer) as `0x${string}`;
    const sigOk = await verifyMessage({ address: expected, message: { raw: reportHash }, signature });
    console.log(`spot quote ${s.ts}: hash ${recomputed === reportHash ? "OK" : "MISMATCH"}, signature ${sigOk ? "OK" : "INVALID"}; live frontier ${s.assessment?.frontierBits} bits${s.anchoredReportStale ? " (ladder moved since the last HCS report; trust the spot quote)" : ""}`);
  }
  if (args.includes("--json")) console.log(JSON.stringify(data, null, 2));
}

main().catch((e) => { console.error(e?.message ?? e); process.exit(1); });
