import { ATTACKER_BITS, at } from "./scale";

export function WorkBar({ bits, tone }: { bits: number; tone: "broken" | "open" | "locked" }) {
  const fill = {
    broken: "bg-signal",
    open: "bg-[#626a5c]",
    locked: "bg-[repeating-linear-gradient(135deg,#81867b_0_2px,transparent_2px_5px)]",
  }[tone];

  return (
    <span className="relative block h-full min-h-[14px] w-full" aria-hidden="true">
      <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-sunken">
        <span className={`block h-full rounded-full transition-[width] duration-500 ${fill}`} style={{ width: `${at(bits)}%` }} />
        <span className="absolute -inset-y-1 z-10 w-px bg-ink/35" style={{ left: `${at(ATTACKER_BITS)}%` }} />
      </span>
    </span>
  );
}
