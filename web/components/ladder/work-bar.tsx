import { motion } from "framer-motion";
import { ATTACKER_BITS, at } from "./scale";

export function WorkBar({ bits, tone }: { bits: number; tone: "broken" | "open" | "locked" }) {
  const fill =
    tone === "broken"
      ? "bg-broken"
      : tone === "locked"
        ? "bg-[repeating-linear-gradient(135deg,#0b0b0c_0_2px,transparent_2px_6px)] opacity-30"
        : "bg-gradient-to-r from-[#d4d4d0] to-[#0b0b0c]";
  return (
    <div className="relative h-full min-h-6 w-full">
      <div className="absolute inset-y-0 w-px bg-ink/15" style={{ left: `${at(ATTACKER_BITS)}%` }} />
      <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-sunken">
        <motion.div
          className={`h-full rounded-full ${fill}`}
          initial={{ width: 0 }}
          animate={{ width: `${at(bits)}%` }}
          transition={{ duration: 0.9, ease: [0.23, 1, 0.32, 1] }}
        />
      </div>
    </div>
  );
}
