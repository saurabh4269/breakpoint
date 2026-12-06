// Headline classification (LLM or keyword fallback) and the deterministic repricing policy.
// Shared by /api/assess and the underwriter agent (agents/underwriter/assess.ts re-exports this).
import { keccak256, toHex } from "viem";
import type { LadderAssessment } from "../model";

export const SYSTEM_PROMPT = `You classify news headlines about cryptography for a crypto-breaking risk underwriter.
Return ONLY a JSON object with keys:
- claimType: one of "curve-break-claim", "quantum-claim", "algorithm-paper", "implementation-bug", "key-leak", "unrelated"
- curve: one of "secp256k1", "bn254", "bls12-381", "ed25519", "rsa", "generic", "none"
- citesLadderEvidence: true only if the headline cites a specific public, verifiable solve (for example a named Breakpoint ladder rung, a published discrete-log record, or a transaction); rumours, insiders and anonymous sources are false
- summary: one plain-English sentence (max 30 words) describing what is claimed, without endorsing it.
You never decide prices. You never claim any real curve is broken.`;
export const PROMPT_HASH = keccak256(toHex(SYSTEM_PROMPT));

export interface Classification { claimType: string; curve: string; citesLadderEvidence: boolean; summary: string; classifier: "llm:gpt-5-mini" | "keyword-fallback"; llmError?: string }

export async function classify(headline: string, cfg: { base?: string; key?: string } = { base: process.env.AZURE_FOUNDRY_OPENAI_V1, key: process.env.AZURE_FOUNDRY_KEY }): Promise<Classification> {
  const { base, key } = cfg;
  if (base && key) {
    try {
      const url = base.replace(/\/$/, "") + "/chat/completions";
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 30000);
      const res = await fetch(url, {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", "api-key": key, Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: "gpt-5-mini", messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: headline.slice(0, 500) }], response_format: { type: "json_object" } }),
      });
      clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j: any = await res.json();
      const o = JSON.parse(j.choices[0].message.content);
      return { claimType: String(o.claimType), curve: String(o.curve), citesLadderEvidence: o.citesLadderEvidence === true, summary: String(o.summary).slice(0, 240), classifier: "llm:gpt-5-mini" };
    } catch (e: any) {
      return { ...keywordClassify(headline), llmError: String(e?.message ?? e).slice(0, 80) };
    }
  }
  return { ...keywordClassify(headline), llmError: "LLM not configured" };
}

export function keywordClassify(h: string): Classification {
  const s = h.toLowerCase();
  const curve = /secp256k1|bitcoin|ethereum/.test(s) ? "secp256k1" : /bn254|bn-254|alt_bn128/.test(s) ? "bn254" : /bls12/.test(s) ? "bls12-381" : /ed25519/.test(s) ? "ed25519" : /rsa/.test(s) ? "rsa" : /curve|ecdsa|elliptic/.test(s) ? "generic" : "none";
  const claimType = /quantum|qubit/.test(s) ? "quantum-claim" : /break|broken|crack|solv/.test(s) ? "curve-break-claim" : /paper|arxiv|algorithm/.test(s) ? "algorithm-paper" : /leak|stolen|hack/.test(s) ? "key-leak" : /bug|cve|nonce/.test(s) ? "implementation-bug" : "unrelated";
  const citesLadderEvidence = /rung\s*\d+|0x[0-9a-f]{64}|breakpoint ladder/.test(s);
  return { claimType, curve, citesLadderEvidence, summary: `Keyword classifier: ${claimType} about ${curve}.`, classifier: "keyword-fallback" };
}

export type Decision = "reprice" | "hold" | "decline-reprice";

/**
 * The deterministic policy. A headline alone never moves prices.
 * Reprice ONLY on new on-chain verified solves (the contract checked k*G == Q).
 * The anomaly index is informational only, because solver op counts are self-reported.
 */
export function decide(opts: { newSolves: number[]; assessment: LadderAssessment; headline?: string; cls?: Classification | null }): { decision: Decision; reason: string } {
  const { newSolves, assessment: a, cls } = opts;
  const anomalyNote = `anomalyIndex ${a.anomalyIndex} bits (informational: solver op counts are self-reported)`;
  if (newSolves.length > 0) {
    return { decision: "reprice", reason: `Repriced: rung(s) ${newSolves.join(", ")} solved on-chain (verified k*G=Q) since the last report. Frontier now ${a.frontierBits} bits; ${anomalyNote}.` };
  }
  if (opts.headline) {
    const claim = cls ? `a ${cls.claimType} about ${cls.curve}` : "a claim";
    return {
      decision: "decline-reprice",
      reason: `Declined to reprice: the headline is ${claim}${cls?.citesLadderEvidence ? " that mentions evidence, but" : " with no verifiable evidence, and"} no rung was solved on-chain since the last report. Frontier stays ${a.frontierBits} bits. A headline alone never moves prices.`,
    };
  }
  return { decision: "hold", reason: `Hold: no new on-chain solves since the last report. Frontier ${a.frontierBits} bits; ${anomalyNote}.` };
}
