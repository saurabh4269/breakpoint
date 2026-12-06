// Free route: POST {rungId, payoutHbar, tenorHours, buyer} -> an EIP-712 Break Cover quote signed by the
// underwriter key, or a refusal with the guardrail that stopped it. GET returns the rules.
import { connection } from "next/server";
import { GUARDRAILS, TRIGGER_RULE, COVER, makeQuote } from "@/lib/server/cover";

const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(); const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  arr.push(now); hits.set(ip, arr);
  return arr.length > 10;
}

export async function GET() {
  return Response.json({ contract: COVER.contract, chainId: COVER.chainId, guardrails: GUARDRAILS, triggerRule: TRIGGER_RULE, usage: "POST {\"rungId\":13,\"payoutHbar\":0.5,\"tenorHours\":24,\"buyer\":\"0x...\"}" });
}

export async function POST(req: Request) {
  await connection();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return Response.json({ error: "rate limited: 10 per minute" }, { status: 429 });
  let body: any = {};
  try { body = await req.json(); } catch {}
  if (body?.rungId === undefined) return Response.json({ error: "POST {\"rungId\":13,\"payoutHbar\":0.5,\"tenorHours\":24,\"buyer\":\"0x...\"}" }, { status: 400 });
  try {
    const q = await makeQuote({ rungId: body.rungId, payoutHbar: body.payoutHbar ?? 0.5, tenorHours: body.tenorHours ?? 24, buyer: body.buyer });
    return Response.json(q, { status: 200 });
  } catch (e: any) {
    return Response.json({ error: `quote failed: ${String(e?.shortMessage ?? e?.message ?? e).slice(0, 200)}` }, { status: 502 });
  }
}
