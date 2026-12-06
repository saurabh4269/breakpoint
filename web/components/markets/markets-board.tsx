"use client";

import { ArrowUpRight, CircleCheck, Lock } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { deployment, hashscan, walletName } from "@/lib/config";
import { duration, hbar } from "@/lib/format";
import cover from "@/lib/generated/cover.json";
import { ATTACKER_OPS_PER_SEC_LOG2 } from "@/lib/model";
import { useLadder } from "../ladder-provider";
import { humanSeconds } from "../ladder/browser-break";
import { Card, CardHeader, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Pow } from "../ui/pow";
import { Skeleton } from "../ui/skeleton";

const MAX_FALL_PROB = (cover as { caps: { maxFallProb: number } }).caps.maxFallProb;
const FILTERS = [
  { value: "all", label: "All" },
  { value: "cover", label: "Cover available" },
  { value: "expected", label: "Expected to fall" },
] as const;

type Filter = (typeof FILTERS)[number]["value"];

function chance(p: number): string {
  if (p >= 0.995) return ">99%";
  if (p >= 0.01) return `${Math.round(p * 100)}%`;
  if (p >= 0.0001) return `${(p * 100).toFixed(2)}%`;
  if (p <= 0) return "0%";
  return `<0.01%`;
}

export function MarketsBoard() {
  const { rungs, assessment, deployed, error } = useLadder();
  const [filter, setFilter] = useState<Filter>("all");
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  if (!assessment || !rungs) {
    if (!deployed || error) {
      return <Card><Empty>Markets are unavailable right now.</Empty></Card>;
    }

    return (
      <div aria-busy="true" aria-label="Loading markets" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Card key={i} className="space-y-4 p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-8 w-2/5" />
            <Skeleton className="h-20 w-full" />
          </Card>
        ))}
      </div>
    );
  }

  const byId = new Map(rungs.map((r) => [r.rungId, r]));
  const open = assessment.rungs
    .filter((r) => r.status !== "solved")
    .sort((a, b) => Number(b.fallProb30d <= MAX_FALL_PROB) - Number(a.fallProb30d <= MAX_FALL_PROB) || b.bits - a.bits || a.b - b.b);
  const resolved = assessment.rungs.filter((r) => r.status === "solved").sort((a, b) => (b.solvedAt ?? 0) - (a.solvedAt ?? 0));
  const quote = new Map(assessment.quotes.map((q) => [q.rungId, q]));
  const policies = (cover as { policies: { rungId: number; payoutHbar: number; status: string }[] }).policies.filter((p) => p.status === "open");
  const visibleMarkets = open.filter((r) => filter === "all" || (r.fallProb30d <= MAX_FALL_PROB) === (filter === "cover"));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div role="group" aria-label="Filter open markets" className="inline-flex max-w-full gap-0.5 rounded-lg border border-line bg-sunken/75 p-0.5">
          {FILTERS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className="min-h-11 cursor-pointer rounded-md border border-transparent px-2.5 text-[12px] leading-tight font-medium text-ink-2 transition-colors hover:text-ink focus-visible:-outline-offset-2 aria-pressed:border-line aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-xs sm:min-h-9 sm:px-3"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="tnum flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-ink-3">
          <p role="status">{visibleMarkets.length === open.length ? open.length : `${visibleMarkets.length} of ${open.length}`} open</p>
          <span aria-hidden="true">·</span>
          <a href="#resolved-markets" className="underline decoration-line-strong underline-offset-4 hover:text-ink">{resolved.length} resolved</a>
          <span aria-hidden="true">·</span>
          <p>{policies.length} {policies.length === 1 ? "live cover policy" : "live cover policies"}</p>
        </div>
      </div>

      {visibleMarkets.length === 0 ? (
        <Card><Empty>No open markets match this filter.</Empty></Card>
      ) : (
        <div className="grid gap-3 sm:auto-rows-fr sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {visibleMarkets.map((r) => {
            const rung = byId.get(r.rungId);
            const q = quote.get(r.rungId);
            const sellsCover = r.fallProb30d <= MAX_FALL_PROB;
            const covered = policies.filter((p) => p.rungId === r.rungId).reduce((s, p) => s + p.payoutHbar, 0);
            const attackLog2s = r.expectedWorkBits - ATTACKER_OPS_PER_SEC_LOG2;
            const questionId = `market-question-${r.rungId}`;
            const metaId = `market-meta-${r.rungId}`;

            return (
              <a
                key={r.rungId}
                href="#ladder"
                aria-labelledby={`${questionId} ${metaId}`}
                className="group flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-raised focus-visible:rounded-xl sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p id={metaId} className="font-mono text-[11px] leading-5 text-ink-3">Rung #{r.rungId} · {r.shape}</p>
                    <h3 id={questionId} className="mt-1 text-[17px] leading-snug font-semibold tracking-[-0.025em]">Will the {r.bits}-bit key be broken?</h3>
                  </div>
                  <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink group-focus-visible:text-ink" aria-hidden="true" />
                </div>

                <div className="mt-5">
                  <p className="tnum font-mono text-[29px] leading-[1.1] font-medium tracking-[-0.055em]">{humanSeconds(attackLog2s)}</p>
                  <p className="mt-1 text-[12px] text-ink-3">
                    Expected attack time at <span className="sr-only">2 to the power of {ATTACKER_OPS_PER_SEC_LOG2}</span>
                    <span aria-hidden="true"><Pow bits={ATTACKER_OPS_PER_SEC_LOG2} digits={0} /></span> ops/s
                  </p>
                </div>

                <dl className="mt-4 space-y-1.5 border-t border-line pt-3 text-[12px]">
                  <MarketDetail label="Bounty for proof"><span className="tnum font-mono">{hbar(BigInt(r.bountyTinybar))} HBAR</span></MarketDetail>
                  <MarketDetail label="Break Cover">
                    {sellsCover && q ? (
                      <span className="tnum font-mono">{q.premiumPerHbar < 0.0001 ? "<0.0001" : q.premiumPerHbar.toFixed(4)} <span className="font-sans">HBAR per 1 HBAR</span></span>
                    ) : (
                      <span className="text-ink-2">{covered > 0 ? "Short tenors only" : "30-day cover unavailable"}</span>
                    )}
                  </MarketDetail>
                  {sellsCover ? <MarketDetail label="30-day chance of a fall"><span className="tnum font-mono">{chance(r.fallProb30d)}</span></MarketDetail> : null}
                  {covered > 0 ? <MarketDetail label="Cover written"><span className="tnum font-mono">{covered} HBAR payout</span></MarketDetail> : null}
                  <MarketDetail label="Open for"><span className="tnum font-mono text-ink-2">{rung?.openedAt && now >= rung.openedAt ? duration(now - rung.openedAt) : "…"}</span></MarketDetail>
                </dl>
              </a>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex items-start gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3.5 sm:items-center sm:px-5">
        <div className="grid size-8 shrink-0 place-items-center rounded-md bg-sunken text-ink-2" aria-hidden="true"><Lock className="size-4" /></div>
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold">secp256k1 is unlisted</h3>
          <p className="mt-0.5 text-[12px] text-ink-3">The ladder tracks toy curves. Verifying a break of production secp256k1 would require the actual key.</p>
        </div>
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader
          title={<span id="resolved-markets" className="flex scroll-mt-20 items-center gap-2"><CircleCheck className="size-4 shrink-0 text-verified" aria-hidden="true" /> Resolved markets</span>}
          right={<p className="text-[12px] text-ink-3">The contract verifies each solve by checking <span className="whitespace-nowrap font-mono">k·G = Q</span>.</p>}
        />
        {resolved.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px] sm:text-[13px]">
              <caption className="sr-only">Toy curves solved on-chain</caption>
              <thead className="border-b border-line bg-sunken/55 text-[11px] text-ink-2 sm:text-[12px]">
                <tr>
                  <th scope="col" className="py-2 pr-1.5 pl-3 font-medium sm:pl-5">Market</th>
                  <th scope="col" className="px-1.5 py-2 font-medium sm:px-2">Solver</th>
                  <th scope="col" className="px-1.5 py-2 font-medium sm:px-2">Time open</th>
                  <th scope="col" className="py-2 pr-3 pl-1.5 text-right font-medium sm:pr-5">Bounty paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {resolved.map((r) => (
                  <tr key={r.rungId} className="hover:bg-bg">
                    <th scope="row" className="py-2.5 pr-1.5 pl-3 text-left font-semibold sm:pl-5">
                      <span className="whitespace-nowrap">{r.bits}-bit</span> <span className="block text-[11px] font-normal whitespace-nowrap text-ink-3 sm:inline sm:text-[13px]">{r.shape}</span>
                    </th>
                    <td className="px-1.5 py-2.5 font-mono whitespace-nowrap text-ink-2 sm:px-2">{walletName(r.solver ?? "") ?? r.solver?.slice(0, 8)}</td>
                    <td className="tnum px-1.5 py-2.5 font-mono whitespace-nowrap text-ink-2 sm:px-2">{r.secondsOpen && r.secondsOpen > 0 ? duration(r.secondsOpen) : ""}</td>
                    <td className="tnum py-2.5 pr-3 pl-1.5 text-right font-mono whitespace-nowrap sm:pr-5">{hbar(BigInt(r.bountyTinybar))} <span className="font-sans text-ink-3">HBAR</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>No markets have resolved yet.</Empty>}
        {deployment ? (
          <div className="border-t border-line px-4 py-3 text-[12px] sm:px-5">
            <ExtLink href={hashscan.contract(deployment.address)}>View ladder contract on HashScan</ExtLink>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

function MarketDetail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-3">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
    </div>
  );
}
