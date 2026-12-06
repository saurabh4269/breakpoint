import { ArrowRightLeft, Megaphone, PauseCircle, ShieldCheck } from "lucide-react";
import data from "@/lib/generated/custodian.json";
import { Card, CardHeader, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";

type Decision = (typeof data.decisions)[number];

const short = (v: string, head = 6, tail = 4) => (v.length > head + tail + 1 ? `${v.slice(0, head)}…${v.slice(-tail)}` : v);
const fmt = (ts: string) => new Date(ts).toISOString().replace("T", " ").slice(0, 19) + " UTC";

const kinds: Record<string, { label: string; dot: string; Icon: typeof PauseCircle }> = {
  hold: { label: "Hold", dot: "bg-ink", Icon: PauseCircle },
  "hold-rumour": { label: "Hold: rumour ignored", dot: "bg-ink-3", Icon: Megaphone },
  "hold-unverified": { label: "Hold: unverified", dot: "bg-ink-3", Icon: PauseCircle },
  "de-risk": { label: "De-risk on Uniswap", dot: "bg-broken", Icon: ArrowRightLeft },
};

function Row({ d, latest }: { d: Decision; latest: boolean }) {
  const k = kinds[d.action] ?? kinds.hold;
  const swap = d.swap as { tx: string; etherscan: string; amountInEth: string; usdcReceived: string; routing: string } | null;
  return (
    <li className="relative flex gap-4 py-3">
      <span className={`relative z-10 mt-1.5 size-[9px] shrink-0 rounded-full border-2 border-surface ${k.dot} ${latest ? "ring-4 ring-sunken" : ""}`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
            <k.Icon className="size-3.5" />
            {k.label}
          </span>
          <span className="font-mono text-[11.5px] text-ink-3">{fmt(d.ts)}</span>
          <span className="font-mono text-[11.5px] text-ink-2">
            frontier {d.previousFrontierBits ?? "-"} → {d.frontierBits} bits
          </span>
        </div>
        {d.headline ? (
          <p className="mt-1 text-[12.5px] italic text-ink-3">Headline: “{d.headline}”</p>
        ) : null}
        <p className="mt-0.5 text-[13px] text-ink-2">{d.reason}</p>
        {swap ? (
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[12.5px] text-ink">
            Swapped {swap.amountInEth} ETH → {Number(swap.usdcReceived).toFixed(2)} USDC ({swap.routing})
            <ExtLink href={swap.etherscan} mono className="text-[11.5px]">
              {short(swap.tx)}
            </ExtLink>
          </p>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink-3">
          {d.paymentHashscan ? (
            <span>
              feed paid{" "}
              <ExtLink href={d.paymentHashscan} mono className="text-[11.5px]">
                {short(d.paymentTx ?? "", 8, 6)}
              </ExtLink>
            </span>
          ) : null}
          <span className="font-mono">spot {short(d.spotQuoteHash ?? "")}</span>
          <span className="font-mono">report {short(d.reportHash ?? "")}</span>
          {d.signatureOk ? (
            <span className="inline-flex items-center gap-1 text-verified">
              <ShieldCheck className="size-3" /> signed by {data.signerEns}
            </span>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export function CustodianPanel() {
  const list = [...data.decisions].reverse();
  const last = data.decisions[data.decisions.length - 1];
  return (
    <Card>
      <CardHeader
        title="Custodian agent: acts on evidence, not headlines"
        right={<Pill>demo policy · Sepolia</Pill>}
      />
      <div className="border-b border-line px-5 py-3.5 text-[13px] leading-relaxed text-ink-2">
        <p>{data.policy.text}</p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink-3">
          <span>
            wallet{" "}
            <ExtLink href={data.custodianEtherscan} mono className="text-[11.5px]">
              {short(data.custodian)}
            </ExtLink>
          </span>
          {last?.balances ? (
            <span className="font-mono">
              {Number(last.balances.eth).toFixed(4)} ETH · {Number(last.balances.usdc).toFixed(2)} USDC
            </span>
          ) : null}
          <span>feed paid in HBAR over x402 (Hedera testnet)</span>
        </p>
      </div>
      {list.length === 0 ? (
        <Empty>No decisions yet.</Empty>
      ) : (
        <ol className="relative px-5 py-3">
          <span className="absolute bottom-6 left-[27px] top-6 w-px bg-line" />
          {list.map((d, i) => (
            <Row key={`${d.ts}-${i}`} d={d} latest={i === 0} />
          ))}
        </ol>
      )}
    </Card>
  );
}
