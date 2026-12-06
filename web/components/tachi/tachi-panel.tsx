"use client";

import { Bitcoin, CheckCircle2, Coins, KeyRound, Rocket, ShieldX } from "lucide-react";
import data from "@/lib/generated/tachi.json";
import { Card, CardHeader } from "../ui/card";
import { CopyButton } from "../ui/copy-button";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";

type Tx = (typeof data.transactions)[number];

const short = (v: string, head = 6, tail = 4) => (v.length > head + tail + 1 ? `${v.slice(0, head)}…${v.slice(-tail)}` : v);

const icons: Record<string, typeof Rocket> = {
  tokenDeploy: Coins,
  rungDeploy: Rocket,
  fund: Coins,
  rejected: ShieldX,
  commit: KeyRound,
  reveal: CheckCircle2,
};

function Row({ tx }: { tx: Tx }) {
  const Icon = icons[tx.step] ?? Rocket;
  const failed = tx.status === 0;
  return (
    <li className="relative flex gap-4 py-3">
      <span
        className={`relative z-10 mt-1.5 size-[9px] shrink-0 rounded-full border-2 border-surface ${failed ? "bg-broken" : tx.actor === "agent" ? "bg-verified" : "bg-ink"}`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
            <Icon className="size-3.5" />
            {tx.label}
          </span>
          <Pill tone={failed ? "broken" : "neutral"} className="h-5 px-2 text-[11px]">
            {failed ? "reverted" : "ok"} · {tx.actor}
          </Pill>
        </div>
        {tx.note ? <p className="mt-0.5 text-[13px] text-ink-2">{tx.note}</p> : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink-3">
          <ExtLink href={tx.url} mono className="text-[11.5px]">
            {short(tx.hash, 8, 6)}
          </ExtLink>
          <span className="font-mono">
            {tx.gasUsed.toLocaleString("en-US")} gas · {tx.feeSats} signet sats
          </span>
        </div>
      </div>
    </li>
  );
}

export function TachiPanel() {
  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-1.5">
            <Bitcoin className="size-4" /> Rung {data.rung.id} on Bitcoin (Tachi signet EVM)
          </span>
        }
        right={
          <Pill tone={data.status === "claimed" ? "verified" : "neutral"}>
            {data.status === "claimed" ? "claimed by agent" : data.status}
          </Pill>
        }
      />
      <div className="border-b border-line px-5 py-3.5 text-[13px] leading-relaxed text-ink-2">
        <p>
          A {data.rung.bits}-bit toy rung of the same y² = x³ + {data.rung.b} family, with G and Q derived from the public
          seed. The agent read it from chain, solved it with {data.solver.strategy} in {data.solver.seconds} s, committed,
          waited, revealed, and received {data.payout.amount} {data.payout.symbol}. One unbacked reveal was refused on-chain.
        </p>
        <div className="mt-2 grid gap-x-6 gap-y-1 text-[11.5px] text-ink-3 sm:grid-cols-2">
          <span>
            rung{" "}
            <ExtLink href={data.rung.url} mono className="text-[11.5px]">
              {short(data.rung.address)}
            </ExtLink>
          </span>
          <span>
            {data.token.symbol} (test token, no value){" "}
            <ExtLink href={data.token.url} mono className="text-[11.5px]">
              {short(data.token.address)}
            </ExtLink>
          </span>
          <span>
            deployer{" "}
            <ExtLink href={data.deployer.url} mono className="text-[11.5px]">
              {short(data.deployer.address)}
            </ExtLink>
          </span>
          <span>
            solver agent{" "}
            <ExtLink href={data.solver.url} mono className="text-[11.5px]">
              {short(data.solver.address)}
            </ExtLink>
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11.5px] text-ink-3">seed {short(data.seed, 10, 6)}</span>
          <CopyButton text={data.seed} label="Copy seed" />
        </div>
      </div>
      <ol className="relative px-5 py-3">
        <span className="absolute bottom-6 left-[27px] top-6 w-px bg-line" />
        {data.transactions.map((tx) => (
          <Row key={tx.hash} tx={tx} />
        ))}
      </ol>
      <div className="border-t border-line px-5 py-3 text-[11.5px] leading-relaxed text-ink-3">
        {data.notes.join(" ")}
      </div>
    </Card>
  );
}
