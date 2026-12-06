import type { ReactNode } from "react";

type Tone = "neutral" | "broken" | "verified" | "dark";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-surface text-ink-2",
  broken: "border-broken/20 bg-broken-soft text-broken",
  verified: "border-verified/20 bg-verified-soft text-verified",
  dark: "border-ink bg-ink text-bg",
};

export function Pill({ children, tone = "neutral", compact = false, className = "" }: {
  children: ReactNode;
  tone?: Tone;
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1.5 rounded-full border font-medium leading-snug ${compact ? "min-h-5 px-2 text-[11px]" : "min-h-6 px-2.5 text-[12px]"} ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function LiveDot({ tone = "verified" }: { tone?: "verified" | "broken" | "muted" }) {
  const color = tone === "verified" ? "bg-verified live-dot" : tone === "broken" ? "bg-broken" : "bg-ink-3";
  return <span className={`inline-block size-1.5 shrink-0 rounded-full ${color}`} aria-hidden="true" />;
}
