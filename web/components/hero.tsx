"use client";

import { ArrowDown, ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { hbar } from "@/lib/format";
import type { LadderRung } from "@/lib/ladder";
import { useLatestReport } from "@/lib/reports";
import { useLadder } from "./ladder-provider";
import { StatTile } from "./stat-tile";
import { decisionLabel } from "./underwriter/decision-badge";
import { Skeleton } from "./ui/skeleton";

export function Hero() {
  const { deployed, rungs, assessment, error } = useLadder();
  const report = useLatestReport();
  const open = rungs?.filter((rung) => !rung.solver);
  const total = open?.reduce((sum, rung) => sum + rung.bountyTinybar, BigInt(0));
  const broken = rungs?.filter((rung) => rung.solver).length;
  const frontier = assessment?.frontierBits;

  return (
    <section id="top" aria-labelledby="market-title" className="scroll-mt-20 pt-8 sm:pt-11 lg:pt-14">
      <div className="grid items-center gap-7 lg:grid-cols-[1.06fr_0.94fr] lg:gap-12">
        <div>
          <p className="eyebrow flex items-center gap-2.5">
            <span className="size-2 rounded-full bg-broken" aria-hidden="true" />
            Evidence markets for cryptography
          </p>
          <h1 id="market-title" className="mt-4 text-[clamp(2.65rem,6vw,4.5rem)] leading-[0.98] font-semibold tracking-[-0.068em]">
            Is crypto breaking?<br className="hidden lg:block" /> Check the evidence.
          </h1>
          <p className="mt-5 max-w-[33rem] text-[16px] leading-[1.55] text-ink-2 sm:text-[17px]">
            Breakpoint runs markets on whether elliptic-curve keys hold. Real bounties back every market, a contract resolves each one by checking the math, and agents buy the signed prices to protect the funds they hold.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
            <a href="#markets" className="action-primary">
              Browse markets <ArrowDown className="size-4" aria-hidden="true" />
            </a>
            <a href="#feed" className="group inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-ink-2 transition-colors hover:text-ink">
              Use the API <ArrowDownRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5" aria-hidden="true" />
            </a>
          </div>
          <p className="mt-4 max-w-[33rem] text-[13px] leading-relaxed text-ink-3">
            Try it: <a href="#ladder" className="font-medium text-ink-2 underline decoration-line underline-offset-4 hover:text-ink">open any rung up to 44 bits</a> and press Break this key. Your browser finds the key in seconds and checks it against the on-chain target.
          </p>
        </div>
        <FrontierChart deployed={deployed} error={error} rungs={rungs} frontier={frontier} />
      </div>

      <div className="mt-6 grid grid-cols-2 divide-x divide-line overflow-hidden rounded-2xl border border-line bg-surface sm:mt-8 sm:grid-cols-3">
        <StatTile href="#ladder" label="Open bounties" value={total === undefined ? (deployed && !error ? null : "Unavailable") : hbar(total)} unit={total === undefined ? undefined : "HBAR"} numeric />
        <StatTile href="#ladder" label="Verified solves" value={broken ?? (deployed && !error ? null : "Unavailable")} unit={rungs ? `/ ${rungs.length} rungs` : undefined} numeric />
        <StatTile href="#underwriter" label="Latest signed decision" value={report.data === undefined && !report.error ? null : report.data ? decisionLabel(report.data.decision) : "Unavailable"} className="col-span-2 border-t border-line sm:col-span-1 sm:border-t-0" />
      </div>

      <nav aria-label="How the market works" className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 px-1 font-mono text-[11px] text-ink-2 sm:mt-5 sm:gap-x-3 sm:text-[12px]">
        <a href="#ladder" className="market-step">Prove a solve</a>
        <ArrowRight className="market-arrow" aria-hidden="true" />
        <a href="#underwriter" className="market-step">Sign a price</a>
        <ArrowRight className="market-arrow" aria-hidden="true" />
        <a href="#feed" className="market-step">Sell the feed</a>
        <ArrowRight className="market-arrow" aria-hidden="true" />
        <a href="#ladder" className="market-step">Fund the next bounty</a>
      </nav>
    </section>
  );
}

function FrontierChart({ deployed, error, rungs, frontier }: { deployed: boolean; error: string | null; rungs: LadderRung[] | undefined; frontier: number | undefined }) {
  const ordered = [...(rungs ?? [])].sort((a, b) => a.bits - b.bits || a.rungId - b.rungId);
  const max = ordered.at(-1)?.bits ?? 1;

  return (
    <figure className="frontier-chart">
      <div className="flex items-start justify-between gap-4">
        <figcaption>
          <div className="eyebrow text-white/65">Largest solved rung</div>
          <div className="mt-2 flex min-h-[46px] items-baseline gap-2 font-mono">
            {frontier ? (
              <>
                <strong className="text-[46px] leading-none font-medium tracking-[-0.08em] text-[#ff977c]">{frontier}</strong>
                <span className="text-[15px] text-white/70">bits</span>
              </>
            ) : rungs ? (
              <span className="text-[22px] font-medium">No solves yet</span>
            ) : deployed && !error ? (
              <Skeleton className="mt-1 h-9 w-28 bg-white/15" />
            ) : (
              <span className="text-[22px] font-medium">Unavailable</span>
            )}
          </div>
        </figcaption>
        <a href={frontier ? "#frontier" : "#ladder"} aria-label={frontier ? "Jump to the largest solved rung" : "View the bounty ladder"} className="group grid size-9 shrink-0 place-items-center rounded-lg border border-white/20 text-white/80 transition-colors hover:bg-white/10 hover:text-white">
          <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
        </a>
      </div>
      <div className="chart-grid mt-4 flex h-[76px] items-end gap-1.5 sm:h-[86px] sm:gap-2">
        {ordered.length > 0 ? (
          <ul aria-label="Toy rungs by curve size" className="flex h-full w-full items-end gap-1.5 sm:gap-2">
            {ordered.map((rung) => (
              <li
                key={rung.rungId}
                title={`Rung ${rung.rungId} · ${rung.bits} bits · ${rung.solver ? "Solved" : "Open"}`}
                className={`chart-bar min-w-0 flex-1 rounded-t-[3px] ${rung.solver ? "chart-bar-solved" : ""}`}
                style={{ height: `${(rung.bits / max) * 100}%` }}
              >
                <span className="sr-only">{rung.bits} bits, {rung.solver ? "solved" : "open"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="self-center text-[13px] text-white/70">{rungs ? "No rungs yet" : deployed ? (error ? "Waiting for Hedera to respond" : "Reading the ladder…") : "Ladder deployment pending"}</p>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 font-mono text-[11px] text-white/70">
        <span>Curve size <span aria-hidden="true">→</span></span>
        <span className="flex gap-3.5">
          <span className="inline-flex items-center gap-1.5"><span className="size-[7px] rounded-xs bg-[#ff977c]" /> Solved</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-[7px] rounded-xs bg-[#82817b]" /> Open</span>
        </span>
      </div>
    </figure>
  );
}
