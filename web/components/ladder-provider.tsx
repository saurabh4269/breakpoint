"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { deployment } from "@/lib/config";
import { readLadder, readLadderEvents, type LadderEvent, type LadderRung } from "@/lib/ladder";
import { assessLadder, type LadderAssessment } from "@/lib/model";
import { usePoll } from "@/lib/use-poll";

interface LadderState {
  deployed: boolean;
  rungs: LadderRung[] | undefined;
  events: LadderEvent[] | undefined;
  assessment: LadderAssessment | undefined;
  error: string | null;
  updatedAt: number | null;
}

const Ctx = createContext<LadderState | null>(null);

export function LadderProvider({ children }: { children: ReactNode }) {
  const deployed = !!deployment;
  const rungs = usePoll(readLadder, 10_000, deployed);
  const events = usePoll(() => readLadderEvents(100), 10_000, deployed);

  const value = useMemo<LadderState>(() => {
    const assessment = rungs.data
      ? assessLadder(
          rungs.data.map((r) => ({
            rungId: r.rungId,
            bits: r.bits,
            b: r.b,
            shape: r.shape,
            n: r.n,
            bountyTinybar: r.bountyTinybar,
            openedAt: r.openedAt,
            solvedAt: r.solvedAt,
            solver: r.solver ?? undefined,
          })),
        )
      : undefined;
    return {
      deployed,
      rungs: rungs.data,
      events: events.data,
      assessment,
      error: rungs.error ?? events.error,
      updatedAt: rungs.updatedAt,
    };
  }, [deployed, rungs.data, rungs.error, rungs.updatedAt, events.data, events.error]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLadder(): LadderState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLadder outside LadderProvider");
  return v;
}

/** Solve and commit details for a rung, from the event log. */
export function rungHistory(events: LadderEvent[] | undefined, rungId: number) {
  const mine = (events ?? []).filter((e) => e.rungId === rungId);
  return {
    solved: mine.find((e) => e.name === "Solved"),
    commits: mine.filter((e) => e.name === "Committed"),
    funds: mine.filter((e) => e.name === "Funded"),
    added: mine.find((e) => e.name === "RungAdded"),
  };
}
