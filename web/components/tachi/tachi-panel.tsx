import { Bitcoin, CheckCircle2, Coins, KeyRound, Rocket, ShieldX } from "lucide-react";
import { short } from "@/lib/format";
import data from "@/lib/generated/tachi.json";
import { Card, CardHeader, DataTile } from "../ui/card";
import { CopyButton } from "../ui/copy-button";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";

type Tx = (typeof data.transactions)[number];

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
  const reveal = tx.step === "reveal";

  return (
    <li className="flex gap-3 px-4 py-3 sm:px-5">
      <div className={`record-icon ${failed ? "record-icon-broken" : reveal ? "record-icon-verified" : ""}`}>
        <Icon className="size-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h4 className="text-[14px] font-semibold">{tx.label}</h4>
          <Pill tone={failed ? "broken" : reveal ? "verified" : "neutral"} compact>
            {failed ? "Reverted" : reveal ? "Paid" : tx.actor === "agent" ? "Solver" : "Deployer"}
          </Pill>
        </div>
        {tx.note ? <p className="mt-1 text-[13px] text-ink-2">{tx.note}</p> : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-3">
          <ExtLink href={tx.url} mono title={tx.hash}>{short(tx.hash, 8, 6)}</ExtLink>
          <span className="font-mono text-[11px]">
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
        title={<span className="inline-flex items-center gap-2"><Bitcoin className="size-4" aria-hidden="true" /> Tachi signet EVM</span>}
        right={<Pill tone={data.status === "claimed" ? "verified" : "neutral"}>{data.status === "claimed" ? "Bounty claimed" : data.status}</Pill>}
      />
      <div className="border-b border-line px-4 py-4 sm:px-5">
        <dl className="grid grid-cols-3 gap-2.5">
          <DataTile label="Toy curve" value={`${data.rung.bits} bits`} detail={<>y² = x³ + {data.rung.b}</>} />
          <DataTile label="Solve time" value={`${data.solver.seconds} s`} detail={data.solver.strategy.toUpperCase()} />
          <DataTile label="Payout" value={`${data.payout.amount} ${data.payout.symbol}`} detail="Test token" />
        </dl>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px]">
          <ExtLink href={data.rung.url} mono title={data.rung.address}>Rung {data.rung.id}</ExtLink>
          <ExtLink href={data.token.url} mono title={data.token.address}>{data.token.symbol} contract</ExtLink>
          <ExtLink href={data.deployer.url} mono title={data.deployer.address}>Deployer {short(data.deployer.address)}</ExtLink>
          <ExtLink href={data.solver.url} mono title={data.solver.address}>Solver {short(data.solver.address)}</ExtLink>
          <ExtLink href={data.rung.url} mono title={data.seed}>Seed {short(data.seed, 10, 6)}</ExtLink>
          <CopyButton text={data.seed} label="Copy seed" />
        </div>
      </div>
      <ol className="divide-y divide-line">
        {data.transactions.map((tx) => <Row key={tx.hash} tx={tx} />)}
      </ol>
      <details className="border-t border-line px-4 py-3 text-[12px] text-ink-3 sm:px-5">
        <summary className="cursor-pointer font-medium text-ink-2">Network notes</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          {data.notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      </details>
    </Card>
  );
}
