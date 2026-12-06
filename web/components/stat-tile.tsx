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
    <a href={href} className={`group relative block min-w-0 px-4 py-3.5 transition-colors hover:bg-sunken/70 focus-visible:-outline-offset-2 sm:px-5 sm:py-4 ${className}`}>
      <div className="pr-4 text-[12px] font-medium text-ink-2">{label}</div>
      <ArrowUpRight className="absolute right-3.5 top-3.5 size-3.5 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 sm:right-5 sm:top-4.5" aria-hidden="true" />
      <div className="mt-1.5 flex min-h-6 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
        {value === null ? <Skeleton className="h-6 w-20" /> : (
          <span className={`text-[20px] leading-none font-semibold tracking-[-0.04em] sm:text-[24px] ${numeric && unit ? "font-mono" : ""}`}>{value}</span>
        )}
        {unit && value !== null ? <span className="font-mono text-[11px] font-medium text-ink-2">{unit}</span> : null}
      </div>
    </a>
  );
}
