const label: Record<number, string> = { 7: "secp256k1-shaped", 3: "BN254-shaped", 4: "BLS12-381-shaped" };

export function ShapeChip({ b, real = false }: { b: number; real?: boolean }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-bg px-2 text-[12px] text-ink-2">
      <span className="font-mono text-[11px] text-ink-3">b={b}</span>
      {real ? "secp256k1 itself" : (label[b] ?? "custom")}
    </span>
  );
}
