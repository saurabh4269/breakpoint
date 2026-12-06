import { Lock } from "lucide-react";
import { secp256k1Symbolic } from "@/lib/model";
import { Pill } from "../ui/pill";
import { Pow } from "../ui/pow";
import { ROW_GRID } from "./scale";
import { ShapeChip } from "./shape-chip";
import { WorkBar } from "./work-bar";

export function RealCurveRow() {
  const real = secp256k1Symbolic();

  return (
    <div className={`grid grid-cols-2 items-center gap-x-2.5 gap-y-2 bg-sunken/65 px-4 py-3 sm:px-5 ${ROW_GRID}`}>
      <span className="col-start-1 row-start-1 flex items-baseline gap-1 lg:col-auto lg:row-auto">
        <span className="tnum font-mono text-[18px] leading-none font-medium tracking-[-0.035em] text-ink-2">256</span>
        <span className="text-[12px] text-ink-3">bits</span>
      </span>
      <span className="col-start-1 row-start-2 lg:col-auto lg:row-auto"><ShapeChip b={7} real /></span>
      <span className="col-span-2 row-start-3 flex items-center gap-2.5 lg:col-auto lg:row-auto lg:self-stretch">
        <span className="text-[11px] text-ink-3 lg:hidden">Work</span>
        <span className="min-w-0 flex-1 self-stretch">
          <WorkBar bits={real.expectedWorkBits} tone="locked" />
        </span>
        <span className="w-[3.25rem] shrink-0 text-right font-mono text-[12px] text-ink-2"><Pow bits={real.expectedWorkBits} /></span>
      </span>
      <span className="col-start-2 row-start-1 text-right text-[12px] text-ink-3 lg:col-auto lg:row-auto">No bounty</span>
      <span className="col-start-2 row-start-2 text-right lg:col-auto lg:row-auto lg:pl-1 lg:text-left">
        <Pill className="h-5 px-2 text-[11px]"><Lock className="size-3" aria-hidden="true" /> For comparison</Pill>
      </span>
    </div>
  );
}
