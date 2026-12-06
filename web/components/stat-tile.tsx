import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Skeleton } from "./ui/skeleton";

export function StatTile({ href, label, value, unit, numeric = false, className = "" }: {
  href: string;
  label: string;
  value: ReactNode | null;
  unit?: string;
  numeric?: boolean;
  className?: string;
}) {
  return (
    <a href={href} className={`group block min-w-0 bg-surface px-3.5 py-2.5 transition-colors hover:bg-bg focus-visible:-outline-offset-2 sm:px-5 sm:py-3.5 ${className}`}>
      <div className="flex items-start justify-between gap-2 text-[12px] font-medium text-ink-2">
        {label}
        <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink group-focus-visible:text-ink" aria-hidden="true" />
      </div>
      <div className="mt-1 flex min-h-6 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        {value === null ? <Skeleton className="h-6 w-20" /> : (
          <span className={`text-[20px] leading-tight font-semibold tracking-[-0.04em] sm:text-[23px] ${numeric && unit ? "tnum font-mono" : ""}`}>{value}</span>
        )}
        {unit && value !== null ? <span className="font-mono text-[11px] text-ink-3">{unit}</span> : null}
      </div>
    </a>
  );
}
