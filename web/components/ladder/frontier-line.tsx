export function FrontierLine({ bits }: { bits: number }) {
  return (
    <div id="frontier" className="flex scroll-mt-20 items-center gap-3 border-y border-broken/20 bg-broken-soft px-4 py-2.5 sm:px-5">
      <span className="size-1.5 shrink-0 rounded-full bg-broken" aria-hidden="true" />
      <span className="font-mono text-[11px] font-medium text-broken sm:text-[12px]">
        Largest solved rung · {bits} bits
      </span>
      <span className="h-px flex-1 border-t border-dashed border-broken/35" aria-hidden="true" />
    </div>
  );
}
