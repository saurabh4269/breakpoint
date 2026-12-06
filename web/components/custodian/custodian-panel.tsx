import { ArrowRightLeft, Megaphone, PauseCircle, ShieldCheck } from "lucide-react";
import { ensAppUrl, GITHUB_URL } from "@/lib/config";
import { short } from "@/lib/format";
import data from "@/lib/generated/custodian.json";
import { Card, CardHeader, DataTile, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";

type Decision = (typeof data.decisions)[number];

const DECISION_LOG = `${GITHUB_URL}/blob/main/agents/custodian/decisions.jsonl`;
const kinds = {
  hold: { label: "Held position", Icon: PauseCircle },
  "hold-rumour": { label: "Held after headline", Icon: Megaphone },
  "hold-unverified": { label: "Held on unverified evidence", Icon: PauseCircle },
  "de-risk": { label: "Swapped on Uniswap", Icon: ArrowRightLeft },
};

function Row({ decision }: { decision: Decision }) {
  const kind = kinds[decision.action as keyof typeof kinds] ?? kinds.hold;
  const swap = decision.swap as { tx: string; etherscan: string; amountInEth: string; usdcReceived: string; routing: string } | null;

  return (
    <li className="flex gap-3 px-4 py-3.5 sm:px-5">
      <div className={`record-icon ${swap ? "record-icon-verified" : ""}`}>
        <kind.Icon className="size-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h4 className="text-[14px] font-semibold">{kind.label}</h4>
          <time dateTime={decision.ts} className="font-mono text-[11px] text-ink-3">
            {new Date(decision.ts).toISOString().slice(5, 19).replace("T", " ")} UTC
          </time>
          <Pill tone={swap ? "verified" : "neutral"} compact className="font-mono">
            {decision.previousFrontierBits == null ? null : `${decision.previousFrontierBits} → `}
            {decision.frontierBits} bits
          </Pill>
        </div>
        {decision.headline ? <blockquote className="mt-1 text-[13px] text-ink-2">“{decision.headline}”</blockquote> : null}
        <p className="mt-1 text-[13px] text-ink-2">{decision.reason}</p>
        {swap ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-[13px] font-medium">{swap.amountInEth} ETH → {Number(swap.usdcReceived).toFixed(2)} USDC</span>
            <ExtLink href={swap.etherscan} mono title={swap.tx}>Swap {short(swap.tx)}</ExtLink>
            <span className="font-mono text-[11px] text-ink-3">{swap.routing}</span>
          </div>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-3">
          {decision.paymentHashscan && decision.paymentTx ? (
            <ExtLink href={decision.paymentHashscan} mono title={decision.paymentTx}>Feed payment {short(decision.paymentTx, 8, 6)}</ExtLink>
          ) : null}
          {decision.spotQuoteHash ? (
            <ExtLink href={DECISION_LOG} mono title={decision.spotQuoteHash}>Spot quote {short(decision.spotQuoteHash)}</ExtLink>
          ) : null}
          {decision.reportHash ? (
            <ExtLink href={DECISION_LOG} mono title={decision.reportHash}>Report {short(decision.reportHash)}</ExtLink>
          ) : null}
          {decision.signatureOk ? (
            <span className="inline-flex flex-wrap items-center gap-x-1.5 text-verified">
              <ShieldCheck className="size-3.5" aria-hidden="true" /> Signature verified
            </span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export function CustodianPanel() {
  const list = [...data.decisions].reverse();
  const last = data.decisions.at(-1);

  return (
    <Card>
      <CardHeader title="Decision log" right={<Pill>Sepolia</Pill>} />
      <div className="grid gap-4 border-b border-line px-4 py-4 sm:px-5 lg:grid-cols-[1.25fr_1fr] lg:items-start">
        <div>
          <p className="text-[14px] text-ink-2">
            The custodian swaps <span className="font-mono">{data.policy.sliceEth} ETH</span> to USDC when the signed frontier rises by at least <span className="font-mono">{data.policy.minFrontierRiseBits} bits</span>.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
            <ExtLink href={data.custodianEtherscan} mono title={data.custodian}>Wallet {short(data.custodian)}</ExtLink>
            <ExtLink href={ensAppUrl(data.signerEns)} mono>{data.signerEns}</ExtLink>
          </div>
        </div>
        {last?.balances ? (
          <dl className="grid grid-cols-2 gap-2.5">
            <DataTile label="ETH balance" value={Number(last.balances.eth).toFixed(4)} />
            <DataTile label="USDC balance" value={Number(last.balances.usdc).toFixed(2)} />
          </dl>
        ) : null}
      </div>
      {list.length === 0 ? (
        <Empty>No custodian decisions yet.</Empty>
      ) : (
        <ol className="divide-y divide-line">
          {list.map((decision, i) => <Row key={`${decision.ts}-${i}`} decision={decision} />)}
        </ol>
      )}
    </Card>
  );
}
