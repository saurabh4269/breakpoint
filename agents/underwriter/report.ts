// Build, sign (EIP-191 over reportHash) and publish pricing reports to HCS.
import { TopicMessageSubmitTransaction } from "@hashgraph/sdk";
import { keccak256, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HERE, mirrorToWeb, pk, readJson } from "./env.ts";
import { underwriterClient, txUrl } from "./hedera.ts";
import { canonicalJson, MODEL_NAME, MODEL_VERSION, type LadderAssessment } from "./model.ts";
import { PROMPT_HASH, type Classification, type Decision } from "./assess.ts";
import type { LadderState } from "./ladder.ts";

export const HASH_RULE = "reportHash = keccak256(utf8(canonicalJson(report minus {signature, reportHash}))); signature = EIP-191 personal_sign over the 32 raw bytes of reportHash";
const REPORTS = join(HERE, "reports");

export function latestReport(): any | null {
  const p = join(REPORTS, "latest.json");
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
}

export async function buildReport(args: { state: LadderState; assessment: LadderAssessment; decision: Decision; reason: string; headlines?: (string | { text: string; source: string; url?: string; paymentTx: string | null })[]; cls?: Classification | null; prevReportHash?: string | null; extra?: Record<string, unknown> }) {
  const account = privateKeyToAccount(pk("BP_UNDERWRITER_PRIVATE_KEY"));
  const a = args.assessment;
  const body: Record<string, unknown> = {
    v: 1,
    kind: "pricing-report",
    ts: new Date().toISOString(),
    ladder: {
      address: args.state.address ?? null,
      chainId: 296,
      stateHash: args.state.stateHash,
      deployed: args.state.deployed,
      frontierBits: a.frontierBits,
      anomalyIndex: a.anomalyIndex,
      // [rungId, bits, b, status(o/s), bountyTinybar, observedWorkBits|null, opsSource]
      rungs: a.rungs.map((r) => [r.rungId, r.bits, r.b, r.status === "solved" ? "s" : "o", r.bountyTinybar, r.observedWorkBits, r.observedSource === "self-reported" ? "self-reported" : r.observedSource ? "assumed" : null]),
    },
    model: { name: MODEL_NAME, version: MODEL_VERSION, promptHash: PROMPT_HASH, attackerOpsPerSecLog2: a.model.attackerOpsPerSecLog2, margin: a.model.margin },
    inputs: { headlines: args.headlines ?? [] },
    classification: args.cls ? { claimType: args.cls.claimType, curve: args.cls.curve, citesLadderEvidence: args.cls.citesLadderEvidence, summary: args.cls.summary, by: args.cls.classifier, aiWritten: args.cls.classifier.startsWith("llm") } : null,
    decision: args.decision,
    reason: args.reason,
    // [rungId, fallProb30d, premiumPerHbar] ; testnet parametric quote, not insurance
    quotesNote: "[rungId, fallProb30d, premiumPerHbar]. Break Cover is a testnet parametric quote, not insurance. fallProb30d is a model estimate for toy rungs (small curves, not the real curves), from generic rho cost vs a public attacker budget of 2^" + a.model.attackerOpsPerSecLog2 + " ops/s.",
    anomalyNote: "anomalyIndex is informational only: solver op counts are self-reported. Repricing happens only on on-chain verified solves.",
    quotes: a.quotes.map((q) => [q.rungId, q.fallProb30d, q.premiumPerHbar]),
    prevReportHash: args.prevReportHash ?? null,
    signer: account.address,
    ...(args.extra ?? {}),
  };
  const reportHash = keccak256(toHex(canonicalJson(body)));
  const signature = await account.signMessage({ message: { raw: reportHash } });
  return { ...body, reportHash, signature } as Record<string, any> & { reportHash: `0x${string}`; signature: `0x${string}` };
}

export function hcsAudit(r: Record<string, any>) {
  return {
    v: 1, kind: r.kind, ts: r.ts, decision: r.decision, reason: String(r.reason).slice(0, 360),
    stateHash: r.ladder?.stateHash ?? null, frontierBits: r.ladder?.frontierBits ?? null, headline: (typeof r.inputs?.headlines?.[0] === "string" ? r.inputs.headlines[0] : r.inputs?.headlines?.[0]?.text)?.slice(0, 160) ?? null,
    ...(r.inputs?.headlines?.[0]?.paymentTx ? { headlineSource: r.inputs.headlines[0].source, headlinePaymentTx: r.inputs.headlines[0].paymentTx } : {}),
    classifiedBy: r.classification?.by ?? null, reportHash: r.reportHash, signer: r.signer, signature: r.signature, prevReportHash: r.prevReportHash ?? null,
  };
}

/** Publish an arbitrary compact JSON message (ledger summaries) to the underwriter topic. */
export async function publishMessage(obj: Record<string, unknown>) {
  const topic = readJson<{ topicId: string }>("agents/underwriter/topic.json");
  if (!topic) throw new Error("no topic.json");
  const client = underwriterClient();
  try {
    const tx = await new TopicMessageSubmitTransaction().setTopicId(topic.topicId).setMessage(canonicalJson(obj)).setMaxChunks(20).execute(client);
    const rc = await tx.getReceipt(client);
    return { txId: tx.transactionId.toString(), sequence: rc.topicSequenceNumber?.toString(), hashscan: txUrl(tx.transactionId.toString()) };
  } finally { client.close(); }
}

export async function publishReport(report: Record<string, any>) {
  const topic = readJson<{ topicId: string }>("agents/underwriter/topic.json");
  if (!topic) throw new Error("no topic.json; run setup.ts");
  // Public audit trail only. The full report (quotes table) is the paid /api/feed payload;
  // buyers check its reportHash + signature against this HCS message.
  const msg = canonicalJson(hcsAudit(report));
  const client = underwriterClient();
  try {
    const tx = await new TopicMessageSubmitTransaction().setTopicId(topic.topicId).setMessage(msg).setMaxChunks(20).execute(client);
    const rc = await tx.getReceipt(client);
    const txId = tx.transactionId.toString();
    const out = { ...report, hcs: { topicId: topic.topicId, txId, sequence: rc.topicSequenceNumber?.toString(), bytes: Buffer.byteLength(msg), hashscan: txUrl(txId) } };
    mkdirSync(REPORTS, { recursive: true });
    const name = `${report.ts.replace(/[:.]/g, "-")}-${report.decision}.json`;
    writeFileSync(join(REPORTS, name), JSON.stringify(out, null, 2) + "\n");
    if (report.kind === "pricing-report") {
      writeFileSync(join(REPORTS, "latest.json"), JSON.stringify(out, null, 2) + "\n");
      mirrorToWeb("latest-report.json", out); // bundled into the paid /api/feed response
    }
    return out;
  } finally {
    client.close();
  }
}
