const label: Record<number, string> = { 7: "secp256k1-shaped", 3: "BN254-shaped", 4: "BLS12-381-shaped" };

export function ShapeChip({ b, real = false }: { b: number; real?: boolean }) {
  return (
    <span className="inline-flex min-h-6 max-w-full flex-wrap items-center gap-x-1.5 rounded-md border border-line bg-bg px-1.5 text-[11px] leading-snug text-ink-2 sm:px-2 sm:text-[12px]">
      <span className="hidden font-mono text-[10px] text-ink-3 sm:inline">b={b}</span>
      {real ? "secp256k1 itself" : (label[b] ?? "custom")}
    </span>
  );
}
