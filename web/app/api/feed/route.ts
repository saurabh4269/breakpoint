// Paid evidence feed: x402 v2 on hedera:testnet, 0.1 HBAR per call, settled via Blocky402.
import { connection } from "next/server";
import latest from "@/lib/server/data/latest-report.json";
import { paymentRequired, settleFromRequest, PAY_TO, FEED_PRICE_TINYBAR } from "@/lib/server/x402";
import { ladderSnapshot } from "@/lib/server/ladder";
import { HASH_RULE } from "@/lib/server/sign";
import { TOPIC_ID } from "@/lib/server/reports";

const DESCRIPTION = "Breakpoint underwriter evidence feed: latest signed pricing report with Break Cover quotes + live ladder state";

export async function GET(req: Request) {
  await connection();
  const url = new URL(req.url).toString();
  const paid = await settleFromRequest(req, url, DESCRIPTION);
  if (!paid) return paymentRequired(url, DESCRIPTION);
  if (!paid.ok) return paid.response;
  let live: unknown = null;
  try { const s = await ladderSnapshot(); const { assessment, ...rest } = s; void assessment; live = rest; } catch (e: any) { live = { error: String(e?.message ?? e) }; }
  const report = latest as any;
  return new Response(JSON.stringify({
    paid: { payer: paid.payer, transaction: paid.settlement.transaction ?? paid.settlement.transactionId, network: paid.settlement.network, amountTinybar: FEED_PRICE_TINYBAR, payTo: PAY_TO,
      hashscan: paid.settlement.transaction ? `https://hashscan.io/testnet/transaction/${paid.settlement.transaction}` : null },
    report,
    verify: { hashRule: HASH_RULE, hcsTopic: TOPIC_ID, hcsMessage: report?.hcs?.hashscan ?? null, note: "The HCS message carries reportHash + signature. Recompute the hash over this full report (minus signature, reportHash, hcs) and check the signer." },
    live,
    disclaimer: "Testnet. Rungs are small curves shaped like real curves; they are not the real curves. Break Cover is a testnet parametric quote, not insurance. Classification text is AI-written when classification.by starts with llm.",
  }, null, 2), { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...paid.headers } });
}
