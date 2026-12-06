"use client";

import { AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { rungHistory, useLadder } from "../ladder-provider";
import { Card, Empty } from "../ui/card";
import { Pow } from "../ui/pow";
import { Skeleton } from "../ui/skeleton";
import { FrontierLine } from "./frontier-line";
import { RealCurveRow } from "./real-curve-row";
import { RungRow } from "./rung-row";
import { RungSheet } from "./rung-sheet";
import { ATTACKER_BITS, at, ROW_GRID, TICKS } from "./scale";

export function Ladder() {
  const { deployed, rungs, events, error } = useLadder();
  const [openId, setOpenId] = useState<number | null>(null);
  const now = useNow();

  const sorted = useMemo(() => [...(rungs ?? [])].sort((a, b) => b.bits - a.bits || b.rungId - a.rungId), [rungs]);
  const frontierIdx = sorted.findIndex((r) => r.solver);
  const selected = sorted.find((r) => r.rungId === openId) ?? null;

  return (
    <Card raised className="overflow-hidden">
      <AxisHeader />
      {!deployed ? (
        <Empty>
          <div className="mx-auto max-w-sm">
            <div className="font-medium text-ink">Ladder deployment pending</div>
            <div className="mt-1">Rungs will appear when the contract is live on Hedera testnet.</div>
          </div>
        </Empty>
      ) : rungs === undefined ? (
        <LoadingRows error={error} />
      ) : rungs.length === 0 ? (
        <Empty>No rungs yet.</Empty>
      ) : (
        sorted.map((r, i) => (
          <div key={r.rungId}>
            {i === frontierIdx ? <FrontierLine bits={r.bits} /> : null}
            <RungRow rung={r} isFrontier={i === frontierIdx} solved={rungHistory(events, r.rungId).solved} now={now} onOpen={() => setOpenId(r.rungId)} />
          </div>
        ))
      )}
      <RealCurveRow />
      <Legend />
      <AnimatePresence>
        {selected ? <RungSheet key={selected.rungId} rung={selected} events={events} onClose={() => setOpenId(null)} /> : null}
      </AnimatePresence>
    </Card>
  );
}

function AxisHeader() {
  return (
    <div className={`hidden border-b border-line bg-sunken/55 px-5 py-3 text-[11px] font-medium text-ink-3 ${ROW_GRID}`}>
      <span className="eyebrow">Rung</span>
      <span className="eyebrow">Curve shape</span>
      <div className="flex items-center gap-3">
        <div className="relative h-4 min-w-0 flex-1">
          {TICKS.map((t) => (
            <span key={t} className="tnum absolute -translate-x-1/2 font-mono" style={{ left: `${at(t)}%` }}>
              <Pow bits={t} digits={0} />
            </span>
          ))}
        </div>
        <span className="w-[3.25rem] shrink-0 text-right text-[11px]">Work</span>
      </div>
      <span className="eyebrow text-right">Bounty</span>
      <span className="eyebrow pl-1">Status</span>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-line px-4 py-3 text-[12px] text-ink-3 sm:px-5">
      <span>Bars show estimated Pollard rho operations on a log scale.</span>
      <span className="flex flex-wrap items-center gap-x-1.5">
        <span className="mr-0.5 h-3 w-px bg-ink/35" aria-hidden="true" />
        GPU budget over 30 days ≈ <Pow bits={ATTACKER_BITS} /> operations
      </span>
    </div>
  );
}

function LoadingRows({ error }: { error: string | null }) {
  return (
    <div aria-busy="true" aria-label="Loading ladder rungs">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-line px-4 py-3 sm:gap-5 sm:px-5">
          <Skeleton className="h-6 w-14" />
          <Skeleton className="hidden h-6 w-32 sm:inline-block" />
          <Skeleton className="h-2 flex-1" />
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
      {error ? <div className="break-words px-5 py-3 text-[12px] text-ink-3">Waiting for Hedera to respond. Retrying automatically.</div> : null}
    </div>
  );
}

function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return now;
}
