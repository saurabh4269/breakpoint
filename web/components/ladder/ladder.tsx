"use client";

import { AnimatePresence } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { deployment } from "@/lib/config";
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
      <RealCurveRow />
      {!deployed ? (
        <Empty>
          <div className="mx-auto max-w-sm">
            <div className="font-medium text-ink">Ladder deploying…</div>
            <div className="mt-1">Rungs appear here as soon as the contract is live on Hedera testnet.</div>
          </div>
        </Empty>
      ) : rungs === undefined ? (
        <LoadingRows error={error} />
      ) : (
        sorted.map((r, i) => (
          <div key={r.rungId}>
            {i === frontierIdx ? <FrontierLine bits={r.bits} /> : null}
            <RungRow rung={r} solved={rungHistory(events, r.rungId).solved} now={now} onOpen={() => setOpenId(r.rungId)} />
          </div>
        ))
      )}
      <Legend />
      <AnimatePresence>
        {selected ? <RungSheet key={selected.rungId} rung={selected} events={events} onClose={() => setOpenId(null)} /> : null}
      </AnimatePresence>
    </Card>
  );
}

function AxisHeader() {
  return (
    <div className={`hidden border-b border-line bg-bg/60 px-5 py-2.5 text-[11.5px] font-medium text-ink-3 md:grid ${ROW_GRID.replace("md:grid ", "")}`}>
      <span>Rung</span>
      <span>Curve shape</span>
      <div className="flex items-center gap-3">
        <div className="relative h-4 flex-1">
          {TICKS.map((t) => (
            <span key={t} className="tnum absolute -translate-x-1/2 font-mono" style={{ left: `${at(t)}%` }}>
              <Pow bits={t} digits={0} />
            </span>
          ))}
        </div>
        <span className="w-14" />
      </div>
      <span className="text-right">Bounty</span>
      <span>Status</span>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line bg-bg/60 px-5 py-3 text-[12px] text-ink-3">
      <span>Bar: expected group operations to break it with generic Pollard rho, sqrt(pi·n/4), log scale.</span>
      <span className="inline-flex items-center gap-2">
        <span className="h-3 w-px bg-ink/30" />
        One fast GPU for 30 days ≈ <Pow bits={ATTACKER_BITS} /> operations
      </span>
      <span>Click a rung for its full parameters.</span>
      {deployment ? null : <span>Contract not deployed yet.</span>}
    </div>
  );
}

function LoadingRows({ error }: { error: string | null }) {
  return (
    <div>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-5 border-b border-line px-5 py-4">
          <Skeleton className="h-6 w-14" />
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-2 flex-1" />
          <Skeleton className="h-5 w-20" />
        </div>
      ))}
      {error ? <div className="px-5 py-3 text-[12px] text-ink-3">Still reading the chain ({error}). Retrying every 10 s.</div> : null}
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
