"use client";

import { ArrowDown, ArrowDownRight, ArrowUpRight } from "lucide-react";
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
    <section id="top" aria-labelledby="market-title" className="scroll-mt-20 pt-7 pb-6 sm:pt-10 lg:pt-12">
      <div className="grid min-w-0 items-center gap-5 md:grid-cols-[1.08fr_0.92fr] md:gap-8 lg:gap-12">
        <div className="min-w-0">
          <p className="eyebrow text-ink-3">Evidence markets for cryptography</p>
          <h1 id="market-title" className="mt-3 max-w-[13ch] text-[clamp(2.45rem,5vw,4.125rem)] leading-[1.01] font-semibold tracking-[-0.06em]">
            Cryptography, put to the test.
          </h1>
          <p className="mt-3 max-w-[30rem] text-[15px] leading-relaxed text-ink-2 sm:mt-4 sm:text-[16px]">
            Follow bounties on toy elliptic curves. A Hedera testnet contract verifies each solve.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 sm:mt-5">
            <a href="#markets" className="action-primary">
              Browse markets <ArrowDown className="size-4" aria-hidden="true" />
            </a>
            <a href="#feed" className="group inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-ink-2 transition-colors hover:text-ink">
              Use the API <ArrowDownRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:translate-y-0.5" aria-hidden="true" />
            </a>
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-ink-3 sm:text-[13px]">
            <a href="#ladder" className="font-medium text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink">Try a browser solve</a> on any rung up to 44 bits.
          </p>
        </div>
        <FrontierChart deployed={deployed} error={error} rungs={rungs} frontier={frontier} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:mt-6 sm:grid-cols-3">
        <StatTile href="#ladder" label="Open bounties" value={total === undefined ? (deployed && !error ? null : "Unavailable") : hbar(total)} unit={total === undefined ? undefined : "HBAR"} numeric />
        <StatTile href="#ladder" label="Verified solves" value={broken ?? (deployed && !error ? null : "Unavailable")} unit={rungs ? `/ ${rungs.length} rungs` : undefined} numeric />
        <StatTile href="#underwriter" label="Latest signed decision" value={report.data === undefined && !report.error ? null : report.data ? decisionLabel(report.data.decision) : "Unavailable"} className="col-span-2 sm:col-span-1" />
      </div>
    </section>
  );
}

function FrontierChart({ deployed, error, rungs, frontier }: { deployed: boolean; error: string | null; rungs: LadderRung[] | undefined; frontier: number | undefined }) {
  const ordered = [...(rungs ?? [])].sort((a, b) => a.bits - b.bits || a.rungId - b.rungId);
  const max = ordered.at(-1)?.bits ?? 1;

  return (
    <figure className="min-w-0 rounded-xl border border-ink bg-ink p-4 text-white sm:p-5 lg:p-6">
      <div className="flex items-start justify-between gap-4">
        <figcaption>
          <div className="eyebrow text-white/70">Largest solved rung</div>
          <div className="tnum mt-1.5 flex min-h-9 items-baseline gap-2 font-mono sm:mt-2 sm:min-h-11">
            {frontier ? (
              <>
                <strong className="text-[38px] leading-none font-medium tracking-[-0.07em] text-[#ff977c] sm:text-[46px]">{frontier}</strong>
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
      <div className="chart-grid mt-3 flex h-[62px] items-end sm:mt-4 sm:h-[84px]">
        {ordered.length > 0 ? (
          <ul aria-label="Toy rungs by curve size" className="flex h-full w-full items-end gap-1.5 sm:gap-2">
            {ordered.map((rung) => (
              <li
                key={rung.rungId}
                title={`Rung ${rung.rungId} · ${rung.bits} bits · ${rung.solver ? "Solved" : "Open"}`}
                className={`min-w-0 flex-1 rounded-t-[2px] transition-opacity hover:opacity-80 ${rung.solver ? "bg-[#ff977c]" : "bg-white/40"}`}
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
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[11px] text-white/70">
        <span>Toy curve size <span aria-hidden="true">→</span></span>
        <span className="flex gap-3.5">
          <span className="inline-flex items-center gap-1.5"><span className="size-[7px] rounded-xs bg-[#ff977c]" /> Solved</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-[7px] rounded-xs bg-white/40" /> Open</span>
        </span>
      </div>
    </figure>
  );
}
