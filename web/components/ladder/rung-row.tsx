"use client";

import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { walletName } from "@/lib/config";
import { duration, hbar } from "@/lib/format";
import type { LadderEvent, LadderRung } from "@/lib/ladder";
import { expectedWorkBits } from "@/lib/model";
import { LiveDot } from "../ui/pill";
import { Pow } from "../ui/pow";
import { ROW_GRID } from "./scale";
import { ShapeChip } from "./shape-chip";
import { WorkBar } from "./work-bar";

export function RungRow({ rung, solved, now, onOpen }: { rung: LadderRung; solved?: LadderEvent; now: number; onOpen: () => void }) {
  const broken = !!rung.solver;
  const work = expectedWorkBits(rung.n);
  const secondsToBreak = solved ? Number(solved.args.secondsOpen as bigint) : rung.solvedAt - rung.openedAt;
  const bounty = broken && solved ? (solved.args.bounty as bigint) : rung.bountyTinybar;

  return (
    <motion.button
      layout
      type="button"
      onClick={onOpen}
      className={`group relative block w-full border-b border-line px-4 py-4 text-left transition-colors last:border-b-0 hover:bg-bg/70 sm:px-5 md:py-2.5 ${ROW_GRID} ${broken ? "cracked" : ""}`}
    >
      {broken ? <span className="absolute inset-y-0 left-0 w-[3px] bg-broken" /> : null}
      <div className="flex items-baseline gap-1">
        <span className={`tnum font-mono text-[19px] font-medium tracking-[-0.02em] ${broken ? "text-broken" : "text-ink"}`}>{rung.bits}</span>
        <span className="text-[12px] text-ink-3">bits</span>
      </div>
      <div className="mt-2 md:mt-0">
        <ShapeChip b={rung.b} />
      </div>
      <div className="mt-3 flex items-center gap-3 md:mt-0 md:self-stretch">
        <div className="flex-1 self-stretch">
          <WorkBar bits={work} tone={broken ? "broken" : "open"} />
        </div>
        <span className="tnum w-14 shrink-0 text-right font-mono text-[12px] text-ink-3"><Pow bits={work} /></span>
      </div>
      <div className="mt-2 md:mt-0 md:text-right">
        <span className={`tnum font-mono text-[14px] ${broken ? "text-ink-3 line-through decoration-ink-3/40" : "text-ink"}`}>{hbar(bounty)}</span>
        <span className="ml-1 text-[12px] text-ink-3">HBAR</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 md:mt-0">
        {broken ? (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-broken">
              <span className="size-1.5 rounded-full bg-broken" />
              Broken
              <span className="font-normal text-ink-2">by {walletName(rung.solver) ?? rung.solver?.slice(0, 8)}</span>
            </div>
            <div className="mt-0.5 text-[12px] text-ink-3">
              in {duration(secondsToBreak)} · k revealed
            </div>
          </div>
        ) : (
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
              <LiveDot />
              Open
            </div>
            <div className="tnum mt-0.5 text-[12px] text-ink-3">{rung.openedAt ? `for ${duration(now - rung.openedAt)}` : "–"}</div>
          </div>
        )}
        <ChevronRight className="size-4 shrink-0 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
    </motion.button>
  );
}
