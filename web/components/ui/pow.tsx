/** 2 to the power `bits`, typeset with a superscript. */
export function Pow({ bits, digits = 1 }: { bits: number; digits?: number }) {
  return (
    <span className="tnum font-mono">
      2<sup className="ml-px text-[0.78em]">{bits.toFixed(digits)}</sup>
    </span>
  );
}
