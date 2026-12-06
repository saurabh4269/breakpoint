import type { ReactNode } from "react";

export function Section({
  id,
  index,
  title,
  lede,
  aside,
  children,
}: {
  id: string;
  index: string;
  title: string;
  lede?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-line py-16 sm:py-20">
      <div className="mb-8 flex flex-col gap-4 sm:mb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="mb-3 font-mono text-[12px] tracking-wide text-ink-3">{index}</p>
          <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[32px]">{title}</h2>
          {lede ? <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{lede}</p> : null}
        </div>
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}
