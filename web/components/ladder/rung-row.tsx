"use client";

import { ChevronRight } from "lucide-react";
import { walletName } from "@/lib/config";
import { duration, hbar } from "@/lib/format";
import type { LadderEvent, LadderRung } from "@/lib/ladder";
import { expectedWorkBits } from "@/lib/model";
import { Pill } from "../ui/pill";
import { Pow } from "../ui/pow";
import { ROW_GRID } from "./scale";
import { ShapeChip } from "./shape-chip";
import { WorkBar } from "./work-bar";

// Inset variant of the conductor active-stop ring, so the parent card's overflow-hidden cannot clip it.
const FRONTIER_RING = "inset 0 0 0 1px #191b19, inset 0 0 0 6px #d4ff4f, inset 0 0 0 7px rgba(25,27,25,0.35)";

export function RungRow({
  rung,
  solved,
  now,
  onOpen,
  isFrontier = false,
}: {
  rung: LadderRung;
  solved?: LadderEvent;
  now: number;
  onOpen: () => void;
  isFrontier?: boolean;
}) {
  const broken = !!rung.solver;
  const work = expectedWorkBits(rung.n);
  const secondsToBreak = solved ? Number(solved.args.secondsOpen as bigint) : rung.solvedAt - rung.openedAt;
  const bounty = broken && solved ? (solved.args.bounty as bigint) : rung.bountyTinybar;

  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      data-frontier={isFrontier ? "true" : undefined}
      style={{ boxShadow: isFrontier ? FRONTIER_RING : "none", transition: "box-shadow 200ms cubic-bezier(0.2,0.8,0.2,1), background-color 150ms" }}
      className={`group grid w-full grid-cols-2 items-center gap-x-2.5 gap-y-2 border-b border-line px-4 py-3 text-left transition-colors focus-visible:-outline-offset-2 sm:px-5 lg:py-2.5 ${ROW_GRID} ${broken ? "bg-broken-soft/45 hover:bg-broken-soft" : "hover:bg-bg"}`}
    >
      <span className="col-start-1 row-start-1 flex items-baseline gap-1 lg:col-auto lg:row-auto">
        <span className={`tnum font-mono text-[18px] leading-none font-medium tracking-[-0.035em] ${broken ? "text-broken" : "text-ink"}`}>{rung.bits}</span>
        <span className="text-[12px] text-ink-3">bits</span>
      </span>
      <span className="col-start-1 row-start-2 lg:col-auto lg:row-auto"><ShapeChip b={rung.b} /></span>
      <span className="col-span-2 row-start-3 flex items-center gap-2.5 lg:col-auto lg:row-auto lg:self-stretch">
        <span className="text-[11px] text-ink-3 lg:hidden">Work</span>
        <span className="min-w-0 flex-1 self-stretch">
          <WorkBar bits={work} tone={broken ? "broken" : "open"} />
        </span>
        <span className="w-[3.25rem] shrink-0 text-right font-mono text-[12px] text-ink-2"><Pow bits={work} /></span>
      </span>
      <span className="col-start-2 row-start-1 text-right lg:col-auto lg:row-auto">
        <span className="tnum font-mono text-[14px] font-medium">{hbar(bounty)}</span>
        <span className="ml-1.5 text-[11px] text-ink-3">HBAR{broken && solved ? " paid" : ""}</span>
      </span>
      <span className="col-start-2 row-start-2 flex min-w-0 items-center justify-end gap-1.5 lg:col-auto lg:row-auto lg:justify-between lg:pl-1">
        <span className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-0.5 lg:justify-start">
          {isFrontier ? (
            <span
              className="shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9px] leading-none font-semibold tracking-[0.08em]"
              style={{ background: "#d4ff4f", color: "#5e7a00" }}
              title={`Frontier: largest solved rung, ${rung.bits} bits`}
            >
              FRONTIER
            </span>
          ) : null}
          <Pill tone={broken ? "broken" : "verified"} compact>{broken ? "Solved" : "Open"}</Pill>
          {broken ? (
            <span className="text-right text-[11px] leading-snug text-ink-3 lg:text-left">
              <span className="block">{walletName(rung.solver) ?? rung.solver?.slice(0, 8)}</span>
              <span className="font-mono">{duration(secondsToBreak)}</span>
            </span>
          ) : rung.openedAt ? (
            <span className="font-mono text-[11px] leading-snug text-ink-3" title="Time since this bounty opened">for {duration(now - rung.openedAt)}</span>
          ) : null}
        </span>
        <ChevronRight className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden="true" />
      </span>
    </button>
  );
}
