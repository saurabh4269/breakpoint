import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";

export function ExtLink({ href, children, title, mono = false, className = "" }: {
  href: string;
  children: ReactNode;
  title?: string;
  mono?: boolean;
  className?: string;
}) {
  return (
    <a
      href={href}
      title={title}
      target="_blank"
      rel="noreferrer"
      className={`group inline-flex items-center gap-0.5 text-ink-2 underline decoration-line-strong underline-offset-[3px] transition-colors hover:text-ink hover:decoration-ink ${mono ? "font-mono text-[12.5px]" : ""} ${className}`}
    >
      {children}
      <ArrowUpRight className="size-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" aria-hidden="true" />
    </a>
  );
}
