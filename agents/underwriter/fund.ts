// "Revenue buys evidence": top up the bounty of the next open rung with a share of new feed revenue.
import { createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HERE, RPC, pk } from "./env.ts";
import { deployment, hederaTestnet, ladderAbi, publicClient, readLadder } from "./ladder.ts";
import { buildLedger } from "../../web/lib/server/ledger.ts";

export const FUND_SHARE = Number(process.env.BP_FUND_SHARE ?? 0.5);
const STATE = join(HERE, "fund-state.json");
type FundState = { fundedThroughTs: string; history: { ts: string; rungId: number; tinybar: number; txHash: string; revenueTinybar: number }[] };
function loadState(): FundState { return existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { fundedThroughTs: "0", history: [] }; }

/** Feed payments (external revenue + our own test buys, which are real HBAR in) not yet recycled into bounties. */
export async function pendingFeedRevenue() {
  const st = loadState();
  const ledger = await buildLedger();
  const fresh = ledger.entries.filter((e) => (e.kind === "x402-feed-revenue" || e.kind === "x402-feed-internal") && e.consensusTimestamp > st.fundedThroughTs);
  const total = fresh.reduce((s, e) => s + e.amountTinybar, 0);
  const newest = fresh.reduce((m, e) => (e.consensusTimestamp > m ? e.consensusTimestamp : m), st.fundedThroughTs);
  return { total, newest, count: fresh.length, external: fresh.filter((e) => e.kind === "x402-feed-revenue").length };
}

export async function fundNextRung(opts: { tinybar?: number; dryRun?: boolean } = {}) {
  const dep = deployment();
  if (!dep) return { skipped: "ladder not deployed yet" };
  const st = loadState();
  const pending = await pendingFeedRevenue();
  const tinybar = opts.tinybar ?? Math.floor(pending.total * FUND_SHARE);
  if (tinybar <= 0) return { skipped: "no new feed revenue", pending };
  const state = await readLadder();
  const open = state.rungs.filter((r) => !r.solvedAt).sort((a, b) => a.bits - b.bits);
  const next = open[0];
  if (!next) return { skipped: "no open rung" };
  if (opts.dryRun) return { dryRun: true, rungId: next.rungId, tinybar, pending };
  const account = privateKeyToAccount(pk("BP_UNDERWRITER_PRIVATE_KEY"));
  const wallet = createWalletClient({ account, chain: hederaTestnet, transport: http(RPC) });
  const hash = await wallet.writeContract({ address: dep.address, abi: ladderAbi(), functionName: "fund", args: [BigInt(next.rungId)], value: BigInt(tinybar) * 10_000_000_000n, gas: 150_000n });
  const rc = await publicClient.waitForTransactionReceipt({ hash, timeout: 120_000 });
  if (rc.status !== "success") throw new Error(`fund reverted ${hash}`);
  if (opts.tinybar === undefined) st.fundedThroughTs = pending.newest;
  st.history.push({ ts: new Date().toISOString(), rungId: next.rungId, tinybar, txHash: hash, revenueTinybar: pending.total });
  writeFileSync(STATE, JSON.stringify(st, null, 2) + "\n");
  return { rungId: next.rungId, bits: next.bits, tinybar, txHash: hash, hashscan: `https://hashscan.io/testnet/tx/${hash}`, revenueTinybar: pending.total };
}

if (process.argv[1]?.endsWith("fund.ts")) {
  const amt = process.argv.find((a) => a.startsWith("--tinybar="));
  fundNextRung({ tinybar: amt ? Number(amt.split("=")[1]) : undefined, dryRun: process.argv.includes("--dry-run") }).then((r) => console.log(JSON.stringify(r, null, 2)));
}
