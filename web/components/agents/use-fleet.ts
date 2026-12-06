"use client";

import { useEffect, useState } from "react";
import { resolveFleet, type ResolvedFleet } from "@/lib/ens";

export interface FleetState {
  fleet: ResolvedFleet | null;
  ms: number | null;
  error: string | null;
}

/** Resolves the agent fleet from ENS Sepolia in the browser, timing the round trip. */
export function useFleet(): FleetState {
  const [state, setState] = useState<FleetState>({ fleet: null, ms: null, error: null });
  useEffect(() => {
    let live = true;
    const t0 = performance.now();
    resolveFleet()
      .then((fleet) => live && setState({ fleet, ms: Math.round(performance.now() - t0), error: null }))
      .catch((e) => live && setState({ fleet: null, ms: null, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}
