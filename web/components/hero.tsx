"use client";

import { hbar } from "@/lib/format";
import { useLatestReport } from "@/lib/reports";
import { useLadder } from "./ladder-provider";
import { StatTile } from "./stat-tile";

export function Hero() {
  const { deployed, rungs, assessment } = useLadder();
  const report = useLatestReport();

  const total = rungs?.filter((r) => !r.solver).reduce((s, r) => s + r.bountyTinybar, BigInt(0));
  const frontier = assessment ? (assessment.frontierBits || null) : undefined;

  return (
    <section id="top" className="pb-14 pt-16 sm:pb-20 sm:pt-24">
      <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[12.5px] text-ink-2">
        <span className="size-1.5 rounded-full bg-broken" />
        An evidence market for crypto-breaking risk
      </p>
      <h1 className="max-w-[860px] text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[60px]">
        Price the risk of broken crypto on evidence, not rumours.
      </h1>
      <p className="mt-6 max-w-[680px] text-[17px] leading-relaxed text-ink-2 sm:text-[19px]">
        This week BTC fell about 14% after warnings nobody outside could check. Breakpoint puts real HBAR on keys nobody was given, on a ladder of
        difficulty. When a rung breaks, everyone sees it. Agents price on that.
      </p>

      <div className="mt-12 grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Frontier"
          value={!deployed ? "–" : frontier === undefined ? null : frontier === null ? "None yet" : frontier}
          unit={frontier ? "bits" : undefined}
          accent={!!frontier}
          foot={!deployed ? "Ladder deploying…" : "Largest rung broken so far"}
        />
        <StatTile
          label="Open bounty on the ladder"
          value={!deployed ? "–" : total === undefined ? null : hbar(total)}
          unit={deployed ? "HBAR" : undefined}
          foot={rungs ? `${rungs.filter((r) => !r.solver).length} open rungs · ${rungs.filter((r) => r.solver).length} broken` : "Read live from the Ladder contract"}
        />
        <StatTile
          label="Underwriter stance"
          value={report.data === undefined && !report.error ? null : stanceLabel(report.data?.decision)}
          foot={report.data?.reason ? <span className="line-clamp-2">{report.data.reason}</span> : "From the latest signed report"}
        />
      </div>
    </section>
  );
}

function stanceLabel(decision: string | undefined): string {
  if (decision === "reprice") return "Reprice";
  if (decision === "hold") return "Hold";
  if (decision === "decline-reprice") return "Hold";
  return "–";
}
