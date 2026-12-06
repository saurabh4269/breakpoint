// Public HCS audit trail for the underwriter topic, read from the mirror node (chunked messages reassembled).
import topic from "../generated/topic.json";
import { MIRROR } from "../config";

export const TOPIC_ID: string | null = process.env.BP_HCS_TOPIC_ID || (topic as { topicId?: string } | null)?.topicId || null;

export async function hcsMessages(limit = 50) {
  if (!TOPIC_ID) return [];
  const r = await fetch(`${MIRROR}/topics/${TOPIC_ID}/messages?order=desc&limit=${limit}`, { cache: "no-store" } as RequestInit);
  if (!r.ok) return [];
  const j: any = await r.json();
  const groups = new Map<string, any[]>();
  for (const m of j.messages ?? []) {
    const key = m.chunk_info?.initial_transaction_id ? JSON.stringify(m.chunk_info.initial_transaction_id) : m.consensus_timestamp;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }
  const out: any[] = [];
  for (const parts of groups.values()) {
    parts.sort((a, b) => (a.chunk_info?.number ?? 1) - (b.chunk_info?.number ?? 1));
    const total = parts[0].chunk_info?.total ?? 1;
    if (parts.length < total) continue; // incomplete in this page
    const text = Buffer.concat(parts.map((p) => Buffer.from(p.message, "base64"))).toString("utf8");
    let data: any; try { data = JSON.parse(text); } catch { data = { raw: text }; }
    const first = parts[0];
    out.push({ ...data, sequence: first.sequence_number, consensusTimestamp: first.consensus_timestamp, topicId: TOPIC_ID, hashscan: `https://hashscan.io/testnet/transaction/${first.consensus_timestamp}`, payerAccount: first.payer_account_id });
  }
  return out.sort((a, b) => b.sequence - a.sequence);
}
