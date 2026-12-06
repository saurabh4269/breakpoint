"use client";

import { ArrowDown, ArrowDownRight } from "lucide-react";
import { useEffect, useState } from "react";
import { hbar } from "@/lib/format";
import type { LadderRung } from "@/lib/ladder";
import { useLatestReport } from "@/lib/reports";
import { PaperStage } from "./hero/paper-stage";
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
  const solvedBits = rungs?.filter((rung) => rung.solver).map((rung) => rung.bits);
  const frontier = assessment?.frontierBits || (solvedBits && solvedBits.length ? Math.max(...solvedBits) : undefined);

  return (
    <section id="top" aria-labelledby="market-title" className="scroll-mt-20 pt-5 pb-6 sm:pt-7 lg:pt-8">
      <div className="relative min-w-0 overflow-hidden rounded-2xl border border-line bg-[#eeebe4]">
        <a href="#ladder" aria-label="View the bounty ladder" className="relative block h-[360px] sm:h-[460px] md:h-[600px] lg:h-[640px]">
          <PaperStage rungs={rungs} className="absolute inset-0" />
        </a>
        <CornerLabels frontier={frontier} rungs={rungs} />
        <div className="relative px-5 pt-5 pb-5 sm:px-7 md:pointer-events-none md:absolute md:inset-x-0 md:bottom-0 md:px-10 md:pb-9 lg:px-12 lg:pb-11">
          <div className="max-w-[36rem] md:pointer-events-auto">
            <p className="eyebrow text-ink-3">Evidence markets for cryptography</p>
            <h1 id="market-title" className="mt-3 max-w-[12ch] text-[clamp(2.6rem,6.4vw,5.6rem)] leading-[0.96] font-semibold tracking-[-0.06em] text-ink">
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
            <FrontierLine deployed={deployed} error={error} rungs={rungs} frontier={frontier} />
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:mt-6 sm:grid-cols-3">
        <StatTile href="#ladder" label="Open bounties" value={total === undefined ? (deployed && !error ? null : "Unavailable") : hbar(total)} unit={total === undefined ? undefined : "HBAR"} numeric />
        <StatTile href="#ladder" label="Verified solves" value={broken ?? (deployed && !error ? null : "Unavailable")} unit={rungs ? `/ ${rungs.length} rungs` : undefined} numeric />
        <StatTile href="#underwriter" label="Latest signed decision" value={report.data === undefined && !report.error ? null : report.data ? decisionLabel(report.data.decision) : "Unavailable"} className="col-span-2 sm:col-span-1" />
      </div>
    </section>
  );
}

function CornerLabels({ frontier, rungs }: { frontier: number | undefined; rungs: LadderRung[] | undefined }) {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date().toISOString().slice(11, 19));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="tnum pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 px-4 pt-3.5 font-mono text-[11px] tracking-[0.04em] text-ink-2 uppercase sm:px-6 sm:pt-5 sm:text-[12px]">
      <span>Hedera testnet</span>
      <span className="flex flex-col items-end gap-0.5 text-right">
        <span>{now ? `${now} UTC` : "\u00a0"}</span>
        {frontier ? <span className="text-[#c8402e]">frontier {frontier} bits</span> : rungs ? <span>no solves yet</span> : null}
      </span>
    </div>
  );
}

function FrontierLine({ deployed, error, rungs, frontier }: { deployed: boolean; error: string | null; rungs: LadderRung[] | undefined; frontier: number | undefined }) {
  return (
    <p className="tnum mt-2 flex min-h-6 flex-wrap items-baseline gap-x-2 font-mono text-[13px] text-ink-2">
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
    </p>
  );
}
