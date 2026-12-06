import type { ReactNode } from "react";

export function Card({ children, className = "", raised = false }: { children: ReactNode; className?: string; raised?: boolean }) {
  return (
    <div
      className={`rounded-2xl border border-line bg-surface ${raised ? "shadow-[var(--shadow-raised)]" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, right }: { title: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
      <div className="text-[13px] font-medium text-ink">{title}</div>
      {right ? <div className="flex items-center gap-2">{right}</div> : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-5 py-10 text-center text-[14px] text-ink-3">{children}</div>;
}
