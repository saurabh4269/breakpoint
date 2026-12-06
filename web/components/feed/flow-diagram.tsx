import { ArrowRight, CircleDollarSign, FileCheck2, Flag, KeyRound, Repeat2 } from "lucide-react";
import { Card } from "../ui/card";

const STEPS = [
  { label: "Agents pay", detail: "0.1 HBAR over x402", href: "#feed-endpoint", Icon: CircleDollarSign },
  { label: "Underwriter delivers", detail: "The buyer gets signed prices", href: "#underwriter", Icon: FileCheck2 },
  { label: "Bounty grows", detail: "Feed revenue funds the ladder", href: "#ladder", Icon: Flag },
  { label: "Solvers reveal keys", detail: "The contract verifies each solve", href: "#ladder", Icon: KeyRound },
];

export function FlowDiagram() {
  return (
    <Card className="mb-5 px-4 py-4 sm:px-5">
      <ol aria-label="How feed sales fund evidence" className="grid gap-y-5 sm:grid-cols-4 sm:gap-x-5">
        {STEPS.map(({ label, detail, href, Icon }, index) => (
          <li key={label} className="relative min-w-0">
            <a href={href} className="flex h-full items-start gap-3 rounded-xl border border-line bg-bg p-3 transition-colors hover:border-line-strong hover:bg-sunken/65 sm:flex-col sm:gap-2.5 lg:flex-row lg:gap-3">
              <span className="record-icon"><Icon className="size-4" aria-hidden="true" /></span>
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold">{label}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-ink-3">{detail}</span>
              </span>
            </a>
            {index < STEPS.length - 1 ? (
              <ArrowRight className="pointer-events-none absolute -bottom-[18px] left-[21px] size-4 rotate-90 text-broken sm:top-1/2 sm:right-[-18px] sm:bottom-auto sm:left-auto sm:-translate-y-1/2 sm:rotate-0" aria-hidden="true" />
            ) : null}
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-[12px] text-ink-2">
        <Repeat2 className="size-4 shrink-0 text-broken" aria-hidden="true" />
        The next signed report includes the new evidence.
      </div>
    </Card>
  );
}
