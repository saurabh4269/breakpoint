import type { ReactNode } from "react";

type Tone = "neutral" | "broken" | "verified" | "dark";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-surface text-ink-2",
  broken: "border-[#f9c9bb] bg-broken-soft text-broken",
  verified: "border-[#bfe5d0] bg-verified-soft text-verified",
  dark: "border-ink bg-ink text-bg",
};

export function Pill({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[12px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function LiveDot({ tone = "verified" }: { tone?: "verified" | "broken" | "muted" }) {
  const color = tone === "verified" ? "bg-verified live-dot" : tone === "broken" ? "bg-broken" : "bg-ink-3";
  return <span className={`inline-block size-1.5 rounded-full ${color}`} />;
}
