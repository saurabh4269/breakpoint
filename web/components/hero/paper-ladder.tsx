"use client";

import { useId } from "react";
import type { LadderRung } from "@/lib/ladder";

// Paper-cut ladder after the Folded Earth papercraft kit (paperkit-2d): warm cream card stock with a fibre grain,
// a short soft umber shadow on the lower right (light from the upper left), a pale lip on lit edges and crisp cuts.
const PAPER = "#f3ead9";
const RAIL = "#d6ae55";
const RAIL_EDGE = "#a97e4f";
const OPEN = "#f4e7c8";
const SOLVED = "#ff977c";
const SOLVED_DEEP = "#c8402e";
const GLOW = "#ffc45a";
const INK = "#3a2416";
const LIP = "#fff3d8";

const W = 300;
const H = 340;
const LEFT = 92;
const RIGHT = 208;
const TOP = 22;
const BOTTOM = 322;
const STRIP = 13;

interface Props {
  rungs: LadderRung[] | undefined;
  className?: string;
}

/** A zigzag torn edge from (x, y0) to (x, y1), deterministic per seed. */
function tear(x: number, y0: number, y1: number, seed: number, dir: 1 | -1) {
  const pts: string[] = [];
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const jitter = ((Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1 + 1) % 1;
    pts.push(`${(x + dir * (i % 2 === 0 ? 0 : 2 + jitter * 3)).toFixed(1)},${(y0 + (y1 - y0) * t).toFixed(1)}`);
  }
  return pts;
}

export function PaperLadder({ rungs, className }: Props) {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const grain = `pl-grain-${raw}`;
  const shadow = `pl-shadow-${raw}`;
  const glow = `pl-glow-${raw}`;

  const ordered = rungs ? [...rungs].sort((a, b) => a.bits - b.bits || a.rungId - b.rungId) : undefined;
  const frontierBits = ordered?.reduce<number | undefined>((best, r) => (r.solver && (best === undefined || r.bits > best) ? r.bits : best), undefined);
  const frontierId = ordered?.filter((r) => r.solver && r.bits === frontierBits).at(-1)?.rungId;

  const slots = ordered ?? Array.from({ length: 6 }, () => undefined);
  const n = Math.max(slots.length, 1);
  const gap = (BOTTOM - TOP) / (n + 1);
  const label = ordered
    ? `Paper ladder of ${ordered.length} rungs. ${ordered.filter((r) => r.solver).length} solved${frontierBits ? `, largest solved rung ${frontierBits} bits` : ""}.`
    : "Paper ladder, loading rungs";

  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className={className} preserveAspectRatio="xMidYMid meet">
      <defs>
        <filter id={grain} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85 0.35" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0.18  0 0 0 0 0.09  0 0 0 0 0.03  0 0 0 0.16 -0.02" result="fibre" />
          <feComposite in="fibre" in2="SourceGraphic" operator="in" result="fibreIn" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="fibreIn" />
          </feMerge>
        </filter>
        <filter id={shadow} x="-20%" y="-20%" width="150%" height="160%">
          <feDropShadow dx="2.2" dy="3" stdDeviation="1.1" floodColor="#3a1e0a" floodOpacity="0.42" />
        </filter>
        <filter id={glow} x="-40%" y="-200%" width="180%" height="500%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      {/* backing card */}
      <g filter={`url(#${shadow})`}>
        <rect x="18" y="8" width={W - 36} height={H - 16} rx="6" fill={PAPER} filter={`url(#${grain})`} />
      </g>
      <rect x="20" y="10" width={W - 40} height={H - 20} rx="5" fill="none" stroke={LIP} strokeWidth="1.2" opacity="0.8" />

      {/* rungs sit behind the rails */}
      {slots.map((rung, i) => {
        const y = BOTTOM - gap * (i + 1);
        const key = rung ? rung.rungId : `slot-${i}`;
        const solved = !!rung?.solver;
        const frontier = rung !== undefined && rung.rungId === frontierId;
        const x0 = LEFT + 4;
        const x1 = RIGHT - 4;
        const len = x1 - x0;
        const yt = y - STRIP / 2;
        const yb = y + STRIP / 2;

        let strip;
        if (solved) {
          const cut = x0 + len * 0.62;
          const leftPiece = [`${x0},${yt}`, `${cut},${yt}`, ...tear(cut, yt, yb, rung!.rungId, 1).slice(1, -1), `${cut},${yb}`, `${x0},${yb}`].join(" ");
          const rightPiece = [`${cut + 5},${yt}`, `${x1},${yt}`, `${x1},${yb}`, `${cut + 5},${yb}`, ...tear(cut + 5, yb, yt, rung!.rungId + 3, 1).slice(1, -1)].join(" ");
          strip = (
            <g>
              {frontier ? <ellipse cx={(x0 + x1) / 2} cy={y + 8} rx={len * 0.62} ry={14} fill={GLOW} opacity="0.75" filter={`url(#${glow})`} /> : null}
              <g filter={`url(#${shadow})`}>
                <polygon points={leftPiece} fill={frontier ? "#ff8a68" : SOLVED} transform={`rotate(${frontier ? 14 : 20} ${x0} ${y})`} filter={`url(#${grain})`} />
                <polygon points={rightPiece} fill={SOLVED_DEEP} opacity="0.92" transform={`rotate(-11 ${x1} ${y})`} />
              </g>
              <line x1={x0} y1={yt + 0.6} x2={cut - 2} y2={yt + 0.6} stroke={LIP} strokeWidth="0.9" opacity="0.7" transform={`rotate(${frontier ? 14 : 20} ${x0} ${y})`} />
            </g>
          );
        } else {
          strip = (
            <g filter={`url(#${shadow})`}>
              <rect x={x0} y={yt} width={len} height={STRIP} rx="1" fill={OPEN} stroke={RAIL_EDGE} strokeOpacity="0.35" strokeWidth="0.6" filter={`url(#${grain})`} />
              <line x1={x0 + 1} y1={yt + 0.8} x2={x1 - 1} y2={yt + 0.8} stroke={LIP} strokeWidth="1" opacity="0.9" />
            </g>
          );
        }

        return (
          <g key={key}>
            {strip}
            {rung ? (
              <text
                x={RIGHT + 18}
                y={y + 4}
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontSize="12"
                fontWeight={frontier ? 700 : 500}
                fill={frontier ? SOLVED_DEEP : INK}
                opacity={solved || frontier ? 1 : 0.72}
              >
                {rung.bits}b{frontier ? " ★" : ""}
              </text>
            ) : null}
            {rung ? <title>{`Rung ${rung.rungId}, ${rung.bits} bits, ${solved ? "solved" : "open"}`}</title> : null}
          </g>
        );
      })}

      {/* side rails: two scored card strips */}
      {[LEFT, RIGHT].map((x) => (
        <g key={x} filter={`url(#${shadow})`}>
          <rect x={x - 7} y={TOP - 4} width="14" height={BOTTOM - TOP + 8} rx="2" fill={RAIL} filter={`url(#${grain})`} />
          <line x1={x - 5.5} y1={TOP - 2} x2={x - 5.5} y2={BOTTOM + 2} stroke={LIP} strokeWidth="1.1" opacity="0.75" />
          <line x1={x + 1.5} y1={TOP} x2={x + 1.5} y2={BOTTOM} stroke={RAIL_EDGE} strokeWidth="0.6" strokeDasharray="3 3" opacity="0.6" />
        </g>
      ))}
    </svg>
  );
}
