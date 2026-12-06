import type { ReactNode } from "react";
import { Skeleton } from "./ui/skeleton";

export function StatTile({ label, value, unit, foot, accent = false }: { label: string; value: ReactNode | null; unit?: string; foot?: ReactNode; accent?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-raised)]">
      <div className="text-[12.5px] font-medium text-ink-3">{label}</div>
      <div className="mt-3 flex items-baseline gap-1.5">
        {value === null ? (
          <Skeleton className="h-9 w-28" />
        ) : (
          <span className={`tnum text-[34px] font-semibold leading-none tracking-[-0.03em] ${accent ? "text-broken" : "text-ink"}`}>{value}</span>
        )}
        {unit && value !== null ? <span className="text-[15px] font-medium text-ink-3">{unit}</span> : null}
      </div>
      {foot ? <div className="mt-3 text-[13px] leading-snug text-ink-2">{foot}</div> : null}
    </div>
  );
}
