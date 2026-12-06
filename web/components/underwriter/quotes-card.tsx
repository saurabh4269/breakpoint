"use client";

import { Lock } from "lucide-react";
import { pct } from "@/lib/format";
import { useLadder } from "../ladder-provider";
import { Card, CardHeader, Empty } from "../ui/card";

export function QuotesCard() {
  const { deployed, assessment } = useLadder();
  const quotes = assessment?.quotes ?? [];
  return (
    <Card>
      <CardHeader title="Break Cover, open rungs" right={<span className="text-[11.5px] text-ink-3">model estimate for toy rungs</span>} />
      {!deployed || !assessment ? (
        <Empty>{deployed ? "Reading the ladder…" : "Quotes appear once the ladder is live."}</Empty>
      ) : quotes.length === 0 ? (
        <Empty>Every rung has been broken.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-left text-[11.5px] text-ink-3">
                <th className="px-5 py-2.5 font-medium">Rung</th>
                <th className="px-3 py-2.5 font-medium">Shape</th>
                <th className="px-3 py-2.5 text-right font-medium">Falls in 30 days</th>
                <th className="px-5 py-2.5 text-right font-medium">Premium per 1 HBAR</th>
              </tr>
            </thead>
            <tbody className="tnum font-mono text-[12.5px]">
              {[...quotes].sort((a, b) => a.bits - b.bits).map((q) => (
                <tr key={q.rungId} className="border-t border-line">
                  <td className="px-5 py-2.5 text-ink">{q.bits}-bit</td>
                  <td className="px-3 py-2.5 font-sans text-ink-2">{q.shape.replace("-shaped", "")}</td>
                  <td className="px-3 py-2.5 text-right">
                    <ProbBar p={q.fallProb30d} />
                  </td>
                  <td className="px-5 py-2.5 text-right text-ink">{q.premiumPerHbar < 1e-4 ? "< 0.0001" : q.premiumPerHbar.toFixed(4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-line px-5 py-3 text-[12px] text-ink-3">
        <Lock className="size-3.5" />
        Signed quotes are in the paid feed. Testnet parametric quote, not insurance.
      </div>
    </Card>
  );
}

function ProbBar({ p }: { p: number }) {
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-sunken sm:inline-block">
        <span className="block h-full rounded-full bg-ink" style={{ width: `${Math.max(2, p * 100)}%` }} />
      </span>
      <span className="w-14 text-right text-ink">{pct(p)}</span>
    </span>
  );
}
