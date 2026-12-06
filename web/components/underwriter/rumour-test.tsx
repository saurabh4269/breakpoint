"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Loader2 } from "lucide-react";
import { useState } from "react";
import type { Hex } from "viem";
import { useLadder } from "../ladder-provider";
import { Card } from "../ui/card";
import { DecisionBadge } from "./decision-badge";
import { SignatureCheck } from "./signature-check";
import { VerdictLedger } from "./verdict-ledger";

const EXAMPLES = [
  { label: "Rumour", text: "Insider says a frontier AI lab can now break secp256k1 in hours; custodians told to migrate" },
  { label: "Evidence style", text: "Researchers publish a 60-bit ECDLP solve on a secp256k1-shaped curve in 2^20 operations, with code" },
  { label: "Neutral", text: "Bitcoin developers discuss a soft fork for post-quantum signatures on the mailing list" },
];

interface Classification {
  claimType?: string;
  curve?: string;
  citesLadderEvidence?: boolean;
  summary?: string;
  by?: string;
  classifier?: string;
  aiWritten?: boolean;
}

interface AssessResponse {
  decision?: string;
  reason?: string;
  classification?: Classification | null;
  ladder?: { frontierBits?: number; anomalyIndex?: number; stateHash?: string; rungs?: unknown[] };
  reportHash?: Hex;
  signer?: Hex;
  signature?: Hex;
  error?: string;
}

export function RumourTest() {
  const [headline, setHeadline] = useState(EXAMPLES[0].text);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AssessResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/assess", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ headline }),
      });
      const body = (await res.json().catch(() => ({}))) as AssessResponse;
      if (!res.ok) throw new Error(body.error ?? `The underwriter returned ${res.status}`);
      setResult(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr] [&>*]:min-w-0">
      <Card raised className="p-5">
        <label htmlFor="headline" className="text-[13px] font-medium">
          Headline
        </label>
        <textarea
          id="headline"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          rows={4}
          maxLength={400}
          className="mt-2 w-full resize-none rounded-xl border border-line bg-bg p-3.5 text-[15px] leading-relaxed outline-none transition-colors focus:border-ink"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.label}
              type="button"
              onClick={() => setHeadline(ex.text)}
              className={`press h-7 rounded-full border px-3 text-[12px] font-medium ${headline === ex.text ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink-2 hover:border-line-strong"}`}
            >
              {ex.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={ask}
          disabled={busy || headline.trim().length < 8}
          className="press mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[14px] font-semibold text-bg hover:bg-[#26262a] disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {busy ? "The underwriter is checking the ladder…" : "Ask the underwriter"}
          {busy ? null : <ArrowRight className="size-4" />}
        </button>
        <p className="mt-3 text-[12px] leading-relaxed text-ink-3">
          An AI model only classifies the headline. A fixed rule makes the decision: prices move only when the ladder changes.
        </p>
      </Card>

      <div className="min-h-[320px]">
        <AnimatePresence mode="wait">
          {error ? (
            <motion.div key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <Card className="p-6 text-[14px] text-ink-2">{error}</Card>
            </motion.div>
          ) : result ? (
            <motion.div
              key={result.reportHash ?? result.reason}
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
            >
              <DecisionCard r={result} />
            </motion.div>
          ) : (
            <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="flex h-full min-h-[320px] items-center justify-center rounded-2xl border border-dashed border-line-strong p-8 text-center text-[14px] text-ink-3">
                The underwriter&apos;s decision appears here, signed.
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function DecisionCard({ r }: { r: AssessResponse }) {
  const { rungs, assessment } = useLadder();
  const c = r.classification;
  const frontier = r.ladder?.frontierBits ?? assessment?.frontierBits ?? 0;
  const anomaly = r.ladder?.anomalyIndex ?? assessment?.anomalyIndex ?? 0;
  const solved = (rungs ?? []).filter((x) => x.solver).length;
  const total = r.ladder?.rungs?.length ?? rungs?.length ?? 0;
  const classifier = c?.by ?? c?.classifier;
  return (
    <Card raised className="overflow-hidden">
      <div className={`h-1 ${r.decision === "reprice" ? "bg-broken" : "bg-ink"}`} />
      <div className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <DecisionBadge decision={r.decision} />
          {r.signature ? <SignatureCheck report={{ reportHash: r.reportHash, signer: r.signer, signature: r.signature }} compact /> : null}
        </div>
        <div className="mt-4">
          <VerdictLedger decision={r.decision} frontierBits={frontier} reportHash={r.reportHash} signer={r.signer} signature={r.signature} />
        </div>
        {r.reason ? <p className="mt-3 text-[13px] leading-relaxed text-ink-3">{r.reason}</p> : null}

        {c ? (
          <div className="mt-5">
            <div className="mb-2 text-[11.5px] font-medium text-ink-3">How the headline was read</div>
            <div className="flex flex-wrap gap-2">
              <Tag k="Claim" v={c.claimType} />
              <Tag k="Curve" v={c.curve} />
              <Tag k="Cites ladder evidence" v={c.citesLadderEvidence ? "yes" : "no"} />
              {classifier ? <Tag k="Read by" v={classifier.startsWith("llm") ? `${classifier.replace("llm:", "")} (AI)` : classifier} /> : null}
            </div>
          </div>
        ) : null}

        <div className="mt-5">
          <div className="mb-2 text-[11.5px] font-medium text-ink-3">Ladder evidence checked</div>
          <div className="grid grid-cols-3 gap-2">
            <Evidence k="Rungs read" v={total ? `${total}` : "–"} />
            <Evidence k="Broken" v={`${solved}`} sub={frontier ? `frontier ${frontier} bits` : "no frontier yet"} />
            <Evidence k="Anomaly index" v={`${anomaly}`} sub="bits of shortcut" />
          </div>
        </div>
      </div>
    </Card>
  );
}

function Tag({ k, v }: { k: string; v?: string }) {
  if (!v) return null;
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-line bg-bg px-2.5 text-[12px]">
      <span className="text-ink-3">{k}</span>
      <span className="font-medium text-ink">{v}</span>
    </span>
  );
}

function Evidence({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-line bg-bg p-3">
      <div className="text-[11px] text-ink-3">{k}</div>
      <div className="tnum mt-0.5 font-mono text-[18px] font-medium">{v}</div>
      {sub ? <div className="text-[11px] text-ink-3">{sub}</div> : null}
    </div>
  );
}
