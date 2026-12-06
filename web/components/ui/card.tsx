import type { ReactNode } from "react";

export function Card({ children, className = "", raised = false }: { children: ReactNode; className?: string; raised?: boolean }) {
  return (
    <div
      className={`min-w-0 rounded-2xl border border-line bg-surface ${raised ? "shadow-raised" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, right }: { title: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-4 py-3.5 sm:px-5">
      <h3 className="min-w-0 text-[15px] leading-snug font-semibold tracking-[-0.02em] text-ink">{title}</h3>
      {right ? <div className="flex min-w-0 flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

export function Empty({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`px-4 py-9 text-center text-[14px] text-ink-3 sm:px-5 ${className}`}>{children}</div>;
}

export function DataTile({ label, value, detail }: { label: ReactNode; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-bg p-3">
      <dt className="text-[12px] leading-snug text-ink-3">{label}</dt>
      <dd className="mt-1 break-words font-mono text-[15px] leading-tight font-medium sm:text-[17px]">{value}</dd>
      {detail ? <dd className="mt-1 text-[11px] leading-snug text-ink-3">{detail}</dd> : null}
    </div>
  );
}
