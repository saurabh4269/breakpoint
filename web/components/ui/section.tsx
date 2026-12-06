import type { ReactNode } from "react";

export function Section({
  id,
  index,
  title,
  lede,
  aside,
  compact = false,
  children,
}: {
  id: string;
  index?: string;
  title: string;
  lede?: ReactNode;
  aside?: ReactNode;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-20 ${compact ? "pb-11 pt-7 sm:pb-14 sm:pt-8" : "border-t border-line py-10 sm:py-14"}`}>
      {index ? <p className="eyebrow mb-2 text-ink-3">{index}</p> : null}
      <div className={`flex flex-col gap-2 lg:flex-row lg:items-baseline lg:justify-between lg:gap-8 ${compact ? "mb-3.5 sm:mb-4" : "mb-5 sm:mb-6"}`}>
        <h2 id={`${id}-title`} className="text-[28px] leading-tight font-semibold tracking-[-0.045em] sm:text-[34px]">{title}</h2>
        {lede ? <p className="max-w-[32rem] text-[14px] leading-relaxed text-ink-2 sm:text-[15px]">{lede}</p> : null}
        {aside ? <div className="shrink-0">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}
