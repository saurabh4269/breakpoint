"use client";

import { ArrowUpRight, CircleCheck, Lock, ShieldCheck } from "lucide-react";
import cover from "@/lib/generated/cover.json";
import { deployment, hashscan, walletName } from "@/lib/config";
import { duration, hbar } from "@/lib/format";
import { useEffect, useState } from "react";
import { useLadder } from "../ladder-provider";
import { humanSeconds } from "../ladder/browser-break";
import { ATTACKER_OPS_PER_SEC_LOG2 } from "@/lib/model";
import { Skeleton } from "../ui/skeleton";

// Each open rung is a market with one question: will this key be broken? The headline number is the expected
// generic-rho attack time for the underwriter's stated attacker. The 30-day chance and the cover price are the
// underwriter's model price (not a crowd price), shown only where it sells cover. Resolution is on-chain: the Ladder contract records a solve only after it checks k·G = Q.

const MAX_FALL_PROB = (cover as { caps: { maxFallProb: number } }).caps.maxFallProb;

function chance(p: number): string {
  if (p >= 0.995) return ">99%";
  if (p >= 0.01) return `${Math.round(p * 100)}%`;
  if (p >= 0.0001) return `${(p * 100).toFixed(2)}%`;
  if (p <= 0) return "0%";
  return `<0.01%`;
}

function shapeLabel(shape: string): string {
  return shape.replace("-shaped", "");
}

export function MarketsBoard() {
  const { rungs, assessment, deployed, error } = useLadder();
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  if (!assessment || !rungs) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-line bg-surface p-5">
            {deployed && !error ? <Skeleton className="h-28 w-full" /> : <p className="text-[13px] text-ink-3">Markets are unavailable right now.</p>}
          </div>
        ))}
      </div>
    );
  }

  const byId = new Map(rungs.map((r) => [r.rungId, r]));
  const open = assessment.rungs
    .filter((r) => r.status !== "solved")
    .sort((a, b) => Number(b.fallProb30d <= MAX_FALL_PROB) - Number(a.fallProb30d <= MAX_FALL_PROB) || b.bits - a.bits || a.b - b.b);
  const resolved = assessment.rungs.filter((r) => r.status === "solved").sort((a, b) => (b.solvedAt ?? 0) - (a.solvedAt ?? 0));
  const quote = new Map(assessment.quotes.map((q) => [q.rungId, q]));
  const atStake = open.reduce((s, r) => s + BigInt(r.bountyTinybar), BigInt(0));
  const policies = (cover as { policies: { rungId: number; payoutHbar: number; status: string }[] }).policies.filter((p) => p.status === "open");

  return (
    <div>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Open markets" value={String(open.length)} />
        <Kpi label="Bounties behind them" value={`${hbar(atStake)} HBAR`} />
        <Kpi label="Resolved by proof" value={String(resolved.length)} />
        <Kpi label="Live cover policies" value={String(policies.length)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {open.map((r) => {
          const rung = byId.get(r.rungId);
          const q = quote.get(r.rungId);
          const sellsCover = r.fallProb30d <= MAX_FALL_PROB;
          const covered = policies.filter((p) => p.rungId === r.rungId).reduce((s, p) => s + p.payoutHbar, 0);
          const attackLog2s = r.expectedWorkBits - ATTACKER_OPS_PER_SEC_LOG2;
          const THOUSAND_YEARS_LOG2 = Math.log2(1000 * 365.25 * 86400);
          const pctWidth = Math.max(2, Math.min(100, (100 * Math.max(0, attackLog2s)) / THOUSAND_YEARS_LOG2));
          return (
            <a
              key={r.rungId}
              href="#ladder"
              className="group flex flex-col rounded-2xl border border-line bg-surface p-5 transition-shadow hover:shadow-[var(--shadow-raised)]"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[11.5px] text-ink-3">
                  {shapeLabel(r.shape)} · rung #{r.rungId}
                </span>
                <ArrowUpRight className="size-4 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true" />
              </div>
              <h3 className="mt-2 text-[16px] leading-snug font-semibold tracking-[-0.02em]">
                Will the {r.bits}-bit key be broken?
              </h3>

              <div className="mt-4 flex items-end justify-between gap-3">
                <div>
                  <div className="tnum font-mono text-[26px] leading-none font-medium tracking-[-0.03em]">{humanSeconds(attackLog2s)}</div>
                  <div className="mt-1 text-[11.5px] text-ink-3">expected attack at 2^{ATTACKER_OPS_PER_SEC_LOG2} ops/s</div>
                </div>
                <div className="text-right">
                  <div className="tnum font-mono text-[14px] font-medium">{hbar(BigInt(r.bountyTinybar))} HBAR</div>
                  <div className="text-[11.5px] text-ink-3">bounty for the proof</div>
                </div>
              </div>

              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
                <div className={`h-full rounded-full ${sellsCover ? "bg-ink" : "bg-broken"}`} style={{ width: `${pctWidth}%` }} />
              </div>

              <div className="mt-4 space-y-1.5 border-t border-line pt-3 text-[12px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-3">Break Cover</span>
                  {sellsCover && q ? (
                    <span className="tnum font-mono text-ink">{q.premiumPerHbar < 0.0001 ? "<0.0001" : q.premiumPerHbar.toFixed(4)} HBAR per 1 HBAR</span>
                  ) : (
                    <span className="text-ink-2">{covered > 0 ? "Short tenors only" : "Not sold: compute alone breaks it"}</span>
                  )}
                </div>
                {sellsCover ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-ink-3">30-day chance of a fall</span>
                    <span className="tnum font-mono text-ink">{chance(r.fallProb30d)}</span>
                  </div>
                ) : null}
                {covered > 0 ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-ink-3">Cover written</span>
                    <span className="tnum font-mono text-ink">{covered} HBAR payout</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-ink-3">Open for</span>
                  <span className="font-mono text-ink-2">{rung?.openedAt && now ? duration(now - rung.openedAt) : "…"}</span>
                </div>
              </div>
            </a>
          );
        })}

        <div className="flex flex-col rounded-2xl border border-dashed border-line bg-bg p-5">
          <div className="flex items-center gap-2 font-mono text-[11.5px] text-ink-3">
            <Lock className="size-3.5" aria-hidden="true" /> secp256k1 · production
          </div>
          <h3 className="mt-2 text-[16px] leading-snug font-semibold tracking-[-0.02em]">Will real secp256k1 fall?</h3>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
            Not listed. No one can prove a negative, and no contract can verify a break of the real curve without the key. The ladder exists to watch the rungs below it.
          </p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <h3 className="flex items-center gap-2 text-[13px] font-semibold">
            <CircleCheck className="size-4 text-broken" aria-hidden="true" /> Resolved: fell, proven on-chain
          </h3>
          <span className="flex items-center gap-1.5 text-[12px] text-ink-3">
            <ShieldCheck className="size-3.5" aria-hidden="true" /> Resolved by the contract checking k·G = Q. No oracle, no vote.
          </span>
        </div>
        <ul className="divide-y divide-line">
          {resolved.map((r) => (
            <li key={r.rungId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2.5 text-[13px]">
              <span>
                <span className="font-medium">{r.bits}-bit</span> <span className="text-ink-3">{shapeLabel(r.shape)}</span>
              </span>
              <span className="flex items-center gap-4 font-mono text-[12px] text-ink-2">
                <span>{walletName(r.solver ?? "") ?? r.solver?.slice(0, 8)}</span>
                <span>{r.secondsOpen ? `after ${duration(r.secondsOpen)}` : ""}</span>
                <span className="text-ink">{hbar(BigInt(r.bountyTinybar))} HBAR paid</span>
              </span>
            </li>
          ))}
        </ul>
        {deployment ? (
          <div className="border-t border-line px-5 py-2.5 text-[12px]">
            <a href={hashscan.contract(deployment.address)} target="_blank" rel="noreferrer" className="text-ink-2 underline decoration-line underline-offset-4 hover:text-ink">
              Every resolution on HashScan
            </a>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <div className="text-[11.5px] text-ink-3">{label}</div>
      <div className="tnum mt-0.5 font-mono text-[18px] font-medium">{value}</div>
    </div>
  );
}
