"use client";

import { ArrowDown, ArrowDownRight } from "lucide-react";
import { hbar } from "@/lib/format";
import type { LadderRung } from "@/lib/ladder";
import { useLatestReport } from "@/lib/reports";
import { PaperLadder } from "./hero/paper-ladder";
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
        <LadderVisual deployed={deployed} error={error} rungs={rungs} frontier={frontier} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:mt-6 sm:grid-cols-3">
        <StatTile href="#ladder" label="Open bounties" value={total === undefined ? (deployed && !error ? null : "Unavailable") : hbar(total)} unit={total === undefined ? undefined : "HBAR"} numeric />
        <StatTile href="#ladder" label="Verified solves" value={broken ?? (deployed && !error ? null : "Unavailable")} unit={rungs ? `/ ${rungs.length} rungs` : undefined} numeric />
        <StatTile href="#underwriter" label="Latest signed decision" value={report.data === undefined && !report.error ? null : report.data ? decisionLabel(report.data.decision) : "Unavailable"} className="col-span-2 sm:col-span-1" />
      </div>
    </section>
  );
}

function LadderVisual({ deployed, error, rungs, frontier }: { deployed: boolean; error: string | null; rungs: LadderRung[] | undefined; frontier: number | undefined }) {
  return (
    <figure className="min-w-0">
      <a
        href="#ladder"
        aria-label="View the bounty ladder"
        className="group mx-auto block aspect-[300/340] w-full max-w-[230px] rounded-xl sm:max-w-[300px] md:max-w-[340px]"
      >
        <PaperLadder rungs={rungs} className="h-full w-full transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-1" />
      </a>
      <figcaption className="tnum mt-2 flex min-h-6 flex-wrap items-baseline justify-center gap-x-2 text-center font-mono text-[13px] text-ink-2">
        <span>Largest solved rung:</span>
        {frontier ? (
          <a href="#ladder" className="font-semibold text-ink underline decoration-line-strong underline-offset-4 hover:text-ink">
            {frontier} bits
          </a>
        ) : rungs ? (
          <span className="font-semibold text-ink">No solves yet</span>
        ) : deployed && !error ? (
          <Skeleton className="h-4 w-16" />
        ) : (
          <span className="font-semibold text-ink">Unavailable</span>
        )}
      </figcaption>
    </figure>
  );
}
