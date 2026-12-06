"use client";

import { ArrowDownRight } from "lucide-react";
import { pct } from "@/lib/format";
import { useLadder } from "../ladder-provider";
import { Card, CardHeader, Empty } from "../ui/card";
import { Pill } from "../ui/pill";

export function QuotesCard() {
  const { deployed, assessment } = useLadder();
  const quotes = assessment?.quotes ?? [];

  return (
    <Card className="overflow-hidden">
      <CardHeader title="Open-rung quotes" right={<Pill>Toy curves</Pill>} />
      {!deployed || !assessment ? (
        <Empty>{deployed ? "Reading the ladder…" : "Quotes appear once the ladder is live."}</Empty>
      ) : quotes.length === 0 ? (
        <Empty>Every rung has been solved.</Empty>
      ) : (
        <table className="w-full text-[13px]">
          <thead className="bg-bg">
            <tr className="text-left text-[11px] text-ink-3">
              <th scope="col" className="py-2.5 pr-1 pl-4 font-medium sm:pl-5">Rung</th>
              <th scope="col" className="px-1.5 py-2.5 text-right font-medium">30-day fall odds</th>
              <th scope="col" className="py-2.5 pr-4 pl-1 text-right font-medium sm:pr-5">Premium per HBAR</th>
            </tr>
          </thead>
          <tbody>
            {[...quotes].sort((a, b) => a.bits - b.bits).map((quote) => (
              <tr key={quote.rungId} className="border-t border-line">
                <th scope="row" className="py-2 pr-1 pl-4 text-left font-normal sm:pl-5">
                  <span className="font-mono text-[13px] font-medium">{quote.bits}-bit</span>
                  <span className="block text-[11px] text-ink-3">{quote.shape.replace("-shaped", "")}</span>
                </th>
                <td className="px-1.5 py-2 text-right"><ProbBar probability={quote.fallProb30d} /></td>
                <td className="py-2 pr-4 pl-1 text-right font-mono text-[12px] sm:pr-5">
                  {quote.premiumPerHbar < 1e-4 ? "< 0.0001" : quote.premiumPerHbar.toFixed(4)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="border-t border-line px-4 py-3 text-[12px] sm:px-5">
        <a href="#feed" className="inline-flex items-center gap-1.5 font-medium text-ink-2 hover:underline">
          Signed quotes are in the x402 feed <ArrowDownRight className="size-3.5" aria-hidden="true" />
        </a>
      </div>
    </Card>
  );
}

function ProbBar({ probability }: { probability: number }) {
  return (
    <span className="inline-flex items-center justify-end gap-2 font-mono text-[12px]">
      <span className="hidden h-1.5 w-12 overflow-hidden rounded-full bg-sunken sm:inline-block" aria-hidden="true">
        <span className="block h-full rounded-full bg-ink" style={{ width: `${probability * 100}%` }} />
      </span>
      <span className="whitespace-nowrap">{pct(probability)}</span>
    </span>
  );
}
