// Underwriter revenue/cost ledger (mirror node) + periodic summary messages on HCS.
// Usage: npx tsx underwriter/ledger.ts [--publish]
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HERE } from "./env.ts";
import { buildLedger } from "../../web/lib/server/ledger.ts";
import { publishMessage } from "./report.ts";

const STATE = join(HERE, "ledger-state.json");

/** Publishes totals plus every x402 receipt and bounty top-up not yet logged (with tx ids). */
export async function publishLedgerSummary(extra: { topUp?: any }) {
  const l = await buildLedger();
  const st = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { loggedThrough: "0" };
  const fresh = l.entries.filter((e) => e.consensusTimestamp > st.loggedThrough && ["x402-feed-revenue", "x402-feed-internal", "bounty-top-up", "x402-data-purchase"].includes(e.kind));
  const msg = {
    v: 1, kind: "ledger", ts: new Date().toISOString(), account: l.accountId,
    totals: { revenue: l.totals.revenueTinybar, cost: l.totals.costTinybar, hcsFees: l.totals.hcsFeesTinybar, topUps: l.totals.bountyTopUpsTinybar, dataPurchases: l.totals.dataPurchasesTinybar, profit: l.totals.profitTinybar, externalPayers: l.totals.externalPayers, internalNotCounted: l.totals.internalFeedPaymentsTinybar },
    unit: "tinybar",
    receipts: fresh.slice(0, 8).map((e) => ({ k: e.kind, tx: e.txId, amt: e.amountTinybar, from: e.counterparty, internal: e.kind === "x402-feed-internal" })),
    topUp: extra.topUp?.txHash ? { tx: extra.topUp.txHash, rung: extra.topUp.rungId, tinybar: extra.topUp.tinybar } : undefined,
  };
  const r = await publishMessage(msg);
  if (fresh.length) writeFileSync(STATE, JSON.stringify({ loggedThrough: fresh.reduce((m, e) => (e.consensusTimestamp > m ? e.consensusTimestamp : m), st.loggedThrough) }) + "\n");
  console.log("ledger summary on HCS", r.hashscan);
  return { ...r, msg };
}

if (process.argv[1]?.endsWith("ledger.ts")) {
  (async () => {
    const l = await buildLedger();
    console.log(JSON.stringify({ totals: l.totals, entries: l.entries.slice(0, 15) }, null, 2));
    if (process.argv.includes("--publish")) await publishLedgerSummary({});
  })();
}
