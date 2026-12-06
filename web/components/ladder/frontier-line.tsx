"use client";

import { useMemo } from "react";
import { useLadder } from "../ladder-provider";

const LAMPS = [
  { label: "Solved", color: "var(--broken)", hi: "#ff9b8a", glow: "rgba(175,53,25,0.6)" },
  { label: "Open", color: "var(--verified)", hi: "#a9f0b5", glow: "rgba(23,105,71,0.6)" },
  { label: "Cover written", color: "var(--signal)", hi: "#ffd0b8", glow: "rgba(237,99,62,0.55)" },
  { label: "For comparison", color: "var(--ink-3)", hi: "#c9cdc4", glow: "rgba(102,107,99,0.5)" },
] as const;

export function FrontierLine({ bits }: { bits: number }) {
  const { rungs } = useLadder();
  const solvedBits = useMemo(
    () => [...new Set((rungs ?? []).filter((r) => r.solver).map((r) => r.bits))].sort((a, b) => b - a),
    [rungs],
  );

  return (
    <div id="frontier" className="scroll-mt-20 border-y border-black px-3 py-3 sm:px-5">
      <div className="rounded-[6px] bg-[linear-gradient(180deg,#1d201d,#121412)] px-[18px] pb-[14px] pt-4 text-[#e4e8e0] shadow-[inset_0_0_0_1px_#000,inset_0_2px_0_rgba(255,255,255,0.06),0_10px_24px_-14px_rgba(0,0,0,0.6)]">
        <div className="text-[12px] font-bold tracking-[0.22em] text-[#a7ada4]">FRONTIER</div>
        <div className="mb-[10px] mt-1 flex items-center gap-4 sm:gap-[18px]">
          <span
            className="min-w-[1.1em] font-mono text-[52px] font-bold leading-none tabular-nums text-[#e2402e] [text-shadow:0_0_22px_rgba(226,64,46,0.55)] sm:text-[72px]"
            aria-live="polite"
          >
            {bits}
          </span>
          <p className="min-w-0 break-words font-mono text-[13px] text-[#e4e8e0] sm:text-[15px]">
            <span className="block text-[11px] font-bold tracking-[0.16em] text-[#a7ada4]">BITS SOLVED</span>
            {solvedBits.length ? solvedBits.join(" · ") : bits}
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-[#2d312d] pt-[10px] font-mono text-[12.5px] text-[#e4e8e0]">
          {LAMPS.map((l) => (
            <li key={l.label} className="flex items-center gap-[9px]">
              <i
                className="inline-block size-3 shrink-0 rounded-full"
                style={{ background: `radial-gradient(circle at 40% 35%, ${l.hi}, ${l.color} 55%)`, boxShadow: `0 0 0 1.5px #111, 0 0 10px 2px ${l.glow}` }}
                aria-hidden="true"
              />
              {l.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
