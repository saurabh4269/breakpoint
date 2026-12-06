// Public HCS audit trail (decision, reason, hashes, signature). Quotes are only in the paid feed.
import { connection } from "next/server";
import { hcsMessages, TOPIC_ID } from "@/lib/server/reports";

export async function GET() {
  await connection();
  try {
    const all = await hcsMessages(50);
    return Response.json({ topicId: TOPIC_ID, hashscan: TOPIC_ID ? `https://hashscan.io/testnet/topic/${TOPIC_ID}` : null, reports: all.filter((m) => m.kind === "pricing-report"), ledger: all.filter((m) => m.kind === "ledger") }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) { return Response.json({ error: String(e?.message ?? e) }, { status: 502 }); }
}
