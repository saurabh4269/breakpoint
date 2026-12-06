// Free decision preview for a headline. Signed by the underwriter key, NOT published to HCS.
import { connection } from "next/server";
import { classify, decide, PROMPT_HASH } from "@/lib/server/assess";
import { env } from "@/lib/server/env";
import { ladderSnapshot } from "@/lib/server/ladder";
import { signReport } from "@/lib/server/sign";
import { MODEL_NAME, MODEL_VERSION } from "@/lib/model";
import latest from "@/lib/server/data/latest-report.json";

const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(); const arr = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  arr.push(now); hits.set(ip, arr);
  return arr.length > 6;
}

export async function POST(req: Request) {
  await connection();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return Response.json({ error: "rate limited: 6 per minute" }, { status: 429 });
  let headline = "";
  try { headline = String((await req.json()).headline ?? "").trim().slice(0, 300); } catch {}
  if (!headline) return Response.json({ error: "POST {\"headline\": \"...\"}" }, { status: 400 });
  const snap = await ladderSnapshot();
  const last = latest as any;
  const prevSolved: number[] = last?.ladder?.rungs ? last.ladder.rungs.filter((r: any[]) => r[3] === "s").map((r: any[]) => r[0]) : [];
  const nowSolved = snap.rungs.filter((r) => r.status === "solved").map((r) => r.rungId);
  const newSolves = last ? nowSolved.filter((id) => !prevSolved.includes(id)) : [];
  const cls = await classify(headline, { base: env("AZURE_FOUNDRY_OPENAI_V1"), key: env("AZURE_FOUNDRY_KEY") });
  // The question here is "does this headline move the price?". A headline posted now cannot be the cause of earlier
  // solves, so it is judged against the current ladder. Solves since the last anchored report are repriced by the
  // evidence rule on their own (the underwriter loop publishes those to HCS), and we say so.
  const judged = decide({ newSolves: [], assessment: snap.assessment, headline, cls });
  const decision = judged.decision;
  const reason = newSolves.length
    ? `${judged.reason} Separately, rung(s) ${newSolves.join(", ")} were solved on-chain since the last anchored report; the evidence rule reprices those on their own, not because of this headline.`
    : judged.reason;
  const preview = await signReport({
    v: 1, kind: "assessment-preview", ts: new Date().toISOString(), published: false,
    ladder: { address: snap.address, stateHash: snap.stateHash, frontierBits: snap.frontierBits, anomalyIndex: snap.anomalyIndex },
    model: { name: MODEL_NAME, version: MODEL_VERSION, promptHash: PROMPT_HASH },
    inputs: { headlines: [headline] },
    classification: { claimType: cls.claimType, curve: cls.curve, citesLadderEvidence: cls.citesLadderEvidence, summary: cls.summary, by: cls.classifier, aiWritten: cls.classifier.startsWith("llm"), llmError: cls.llmError },
    decision, reason, prevReportHash: last?.reportHash ?? null,
  });
  return Response.json({ ...preview, note: "Preview only, not published to HCS. The deterministic policy decides; the LLM only classifies. Reprices happen only on on-chain verified solves." });
}
