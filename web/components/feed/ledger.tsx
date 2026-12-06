"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { hbar } from "@/lib/format";
import { getJson, usePoll } from "@/lib/use-poll";
import { Card, CardHeader, DataTile, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";

interface Entry {
  consensusTimestamp: string;
  txId: string;
  kind: string;
  counterparty: string | null;
  counterpartyLabel: string | null;
  amountTinybar: number;
  counted: boolean;
  hashscan: string;
}

interface LedgerBody {
  accountId: string;
  hashscan: string;
  balanceTinybar: number | null;
  totals: {
    revenueTinybar: number;
    externalPayers: number;
    internalFeedPaymentsTinybar: number;
    costTinybar: number;
    hcsFeesTinybar: number;
    bountyTopUpsTinybar: number;
    profitTinybar: number;
  };
  notes?: string;
  entries: Entry[];
}

const KIND: Record<string, string> = {
  "x402-feed-revenue": "Feed sale",
  "x402-feed-internal": "Internal feed payment",
  "x402-data-purchase": "x402 input purchase",
  "cover-collateral": "Break Cover collateral",
  "funding-in": "Funding in",
  "hcs-fee": "HCS report fee",
  "bounty-top-up": "Bounty top-up",
  "evm-gas": "Contract gas",
  "transfer-out": "Transfer out",
  other: "Other",
};

export function Ledger() {
  const { data, error } = usePoll(() => getJson<LedgerBody>("/api/ledger"), 20_000);
  const t = data?.totals;
  return (
    <Card>
      <CardHeader
        title="Underwriter ledger"
        right={<div className="flex min-h-8 items-center">{data ? <ExtLink href={data.hashscan} mono>{data.accountId}</ExtLink> : <Pill>Hedera mirror node</Pill>}</div>}
      />
      {!data ? (
        <Empty>{error ? "Ledger not available yet." : "Reading the mirror node…"}</Empty>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2.5 border-b border-line px-4 py-4 sm:px-5">
            <Total label="Revenue" amount={t!.revenueTinybar} detail={`${t!.externalPayers} outside payer${t!.externalPayers === 1 ? "" : "s"}`} />
            <Total label="Costs" amount={-t!.costTinybar} detail={`HCS ${hbar(t!.hcsFeesTinybar, 4)} · bounties ${hbar(t!.bountyTopUpsTinybar)}`} />
            <Total label="Net" amount={t!.profitTinybar} strong />
            <Total label="Internal payments" amount={t!.internalFeedPaymentsTinybar} detail="Excluded from net" />
          </dl>
          {data.entries.length === 0 ? (
            <Empty>No transactions yet.</Empty>
          ) : (
            <ul tabIndex={0} aria-label="Ledger transactions" className="max-h-[340px] divide-y divide-line overflow-y-auto overscroll-contain focus-visible:-outline-offset-2">
              {data.entries.slice(0, 40).map((e) => (
                <li key={e.txId + e.kind} className="flex items-start gap-2.5 px-4 py-2.5 text-[13px] sm:gap-3 sm:px-5">
                  <span className={`record-icon ${e.amountTinybar >= 0 ? "record-icon-verified" : ""}`}>
                    {e.amountTinybar >= 0 ? <ArrowDownLeft className="size-4" aria-hidden="true" /> : <ArrowUpRight className="size-4" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-medium">{KIND[e.kind] ?? e.kind}</span>
                      {e.counted ? null : <Pill compact>{e.kind === "cover-collateral" ? "Capital" : "Excluded"}</Pill>}
                    </div>
                    <div className="mt-0.5 break-words font-mono text-[11px] text-ink-3">
                      {e.counterpartyLabel ?? e.counterparty}{e.counterpartyLabel || e.counterparty ? " · " : ""}{new Date(Number(e.consensusTimestamp) * 1000).toISOString().slice(5, 19).replace("T", " ")}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className={`tnum font-mono text-[13px] ${e.amountTinybar >= 0 ? "text-verified" : "text-ink"}`}>
                      {e.amountTinybar >= 0 ? "+" : "−"}
                      {hbar(Math.abs(e.amountTinybar), 4)}
                    </div>
                    <ExtLink href={e.hashscan} title={e.txId} className="text-[12px]">Tx</ExtLink>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {data.notes ? <p className="border-t border-line px-4 py-3 text-[12px] text-ink-3 sm:px-5">{data.notes}</p> : null}
        </>
      )}
    </Card>
  );
}

function Total({ label, amount, detail, strong = false }: { label: string; amount: number; detail?: string; strong?: boolean }) {
  return (
    <DataTile
      label={label}
      value={<span className={strong ? (amount >= 0 ? "text-verified" : "text-broken") : ""}>
        {amount < 0 ? "−" : ""}{hbar(Math.abs(amount), 4)} <span className="text-[11px] text-ink-3">HBAR</span>
      </span>}
      detail={detail}
    />
  );
}
