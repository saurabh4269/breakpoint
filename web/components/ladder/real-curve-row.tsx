import { Lock } from "lucide-react";
import { secp256k1Symbolic } from "@/lib/model";
import { Pow } from "../ui/pow";
import { ROW_GRID } from "./scale";
import { ShapeChip } from "./shape-chip";
import { WorkBar } from "./work-bar";

export function RealCurveRow() {
  const real = secp256k1Symbolic();
  return (
    <div className={`relative border-b border-dashed border-line-strong bg-[linear-gradient(180deg,#f4f4f2,transparent)] px-4 py-4 sm:px-5 md:py-3 ${ROW_GRID}`}>
      <div className="flex items-baseline gap-1">
        <span className="tnum font-mono text-[19px] font-medium tracking-[-0.02em] text-ink-3">256</span>
        <span className="text-[12px] text-ink-3">bits</span>
      </div>
      <div className="mt-2 md:mt-0">
        <ShapeChip b={7} real />
      </div>
      <div className="mt-3 flex items-center gap-3 md:mt-0 md:self-stretch">
        <div className="flex-1 self-stretch">
          <WorkBar bits={real.expectedWorkBits} tone="locked" />
        </div>
        <span className="tnum w-14 shrink-0 text-right font-mono text-[12px] text-ink-3"><Pow bits={real.expectedWorkBits} /></span>
      </div>
      <div className="mt-2 text-[12px] text-ink-3 md:mt-0 md:text-right">No bounty</div>
      <div className="mt-2 flex items-start gap-2 md:mt-0">
        <Lock className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
        <div className="text-[12px] leading-snug text-ink-3">
          Not on the ladder: the real curve. Shown for scale.
        </div>
      </div>
    </div>
  );
}
