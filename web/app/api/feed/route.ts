// Paid evidence feed: x402 v2 on hedera:testnet, 0.1 HBAR per call, settled via Blocky402.
import { connection } from "next/server";
import latest from "@/lib/server/data/latest-report.json";
import { paymentRequired, settleFromRequest, PAY_TO, FEED_PRICE_TINYBAR } from "@/lib/server/x402";
import { ladderSnapshot } from "@/lib/server/ladder";
import { HASH_RULE, signReport } from "@/lib/server/sign";
import { TOPIC_ID } from "@/lib/server/reports";

const DESCRIPTION = "Breakpoint underwriter evidence feed: latest signed pricing report with Break Cover quotes + live ladder state";

export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url).toString();
  const paid = await settleFromRequest(req, url, DESCRIPTION);
  if (!paid) return paymentRequired(url, DESCRIPTION);
  if (!paid.ok) return paid.response;
  let live: unknown = null;
  let spot: unknown = null;
  const report = latest as any;
  try {
    const s = await ladderSnapshot();
    const { assessment, ...rest } = s;
    live = rest;
    // A fresh quote signed for this buyer from the live ladder, so the paid answer is never older than this call.
    // The HCS-anchored report above stays the audit record; stale = the ladder moved since that report.
    spot = await signReport({ v: 1, kind: "spot-quote", ts: new Date().toISOString(), forPayer: paid.payer, paymentTx: paid.settlement.transaction ?? null,
      anchoredReportHash: report?.reportHash ?? null, ladderStateHash: (rest as any).stateHash ?? null,
      anchoredReportStale: Boolean(report?.ladder?.stateHash && (rest as any).stateHash && report.ladder.stateHash !== (rest as any).stateHash),
      assessment });
  } catch (e: any) { live = { error: String(e?.message ?? e) }; }
  return new Response(JSON.stringify({
    paid: { payer: paid.payer, transaction: paid.settlement.transaction ?? paid.settlement.transactionId, network: paid.settlement.network, amountTinybar: FEED_PRICE_TINYBAR, payTo: PAY_TO,
      hashscan: paid.settlement.transaction ? `https://hashscan.io/testnet/transaction/${paid.settlement.transaction}` : null },
    report,
    spot,
    verify: { hashRule: HASH_RULE, hcsTopic: TOPIC_ID, hcsMessage: report?.hcs?.hashscan ?? null, note: "The HCS message carries reportHash + signature. Recompute the hash over this full report (minus signature, reportHash, hcs) and check the signer." },
    live,
    disclaimer: "Testnet. Rungs are small curves shaped like real curves; they are not the real curves. Break Cover is a testnet parametric quote, not insurance. Classification text is AI-written when classification.by starts with llm.",
  }, null, 2), { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...paid.headers } });
}

// CORS preflight so browser-based agents on other origins can pay.
export function OPTIONS() {
  return new Response(null, { status: 204, headers: {
    "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "PAYMENT-SIGNATURE, X-PAYMENT, Content-Type",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE" } });
}
