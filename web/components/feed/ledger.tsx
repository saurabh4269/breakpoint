"use client";

import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { hbar } from "@/lib/format";
import { getJson, usePoll } from "@/lib/use-poll";
import { Card, CardHeader, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";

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
  "x402-feed-internal": "Feed sale, our own buyer",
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
        right={data ? <ExtLink href={data.hashscan} mono>{data.accountId}</ExtLink> : <span className="text-[11.5px] text-ink-3">from the mirror node</span>}
      />
      {!data ? (
        <Empty>{error ? "Ledger not available yet." : "Reading the mirror node…"}</Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-px border-b border-line bg-line sm:grid-cols-4">
            <Total k="Revenue in" v={t!.revenueTinybar} sub={`${t!.externalPayers} outside payer${t!.externalPayers === 1 ? "" : "s"}`} />
            <Total k="Costs out" v={-t!.costTinybar} sub={`HCS ${hbar(t!.hcsFeesTinybar, 4)} · bounties ${hbar(t!.bountyTopUpsTinybar)}`} />
            <Total k="Net" v={t!.profitTinybar} strong />
            <Total k="Not counted" v={t!.internalFeedPaymentsTinybar} sub="payments from our own wallets" muted />
          </div>
          {data.entries.length === 0 ? (
            <Empty>No transactions yet.</Empty>
          ) : (
            <ul className="max-h-[340px] divide-y divide-line overflow-y-auto">
              {data.entries.slice(0, 40).map((e) => (
                <li key={e.txId + e.kind} className={`flex items-center gap-3 px-5 py-2.5 text-[13px] ${e.counted ? "" : "opacity-55"}`}>
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full ${e.amountTinybar >= 0 ? "bg-verified-soft text-verified" : "bg-sunken text-ink-2"}`}>
                    {e.amountTinybar >= 0 ? <ArrowDownLeft className="size-3.5" /> : <ArrowUpRight className="size-3.5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="font-medium">{KIND[e.kind] ?? e.kind}</span>
                      {e.counted ? null : <span className="rounded border border-line px-1 text-[10.5px] text-ink-3">internal, not counted</span>}
                    </div>
                    <div className="truncate font-mono text-[11.5px] text-ink-3">
                      {e.counterpartyLabel ?? e.counterparty ?? ""} · {new Date(Number(e.consensusTimestamp) * 1000).toISOString().slice(5, 19).replace("T", " ")}
                    </div>
                  </div>
                  <span className={`tnum font-mono text-[13px] ${e.amountTinybar >= 0 ? "text-verified" : "text-ink"}`}>
                    {e.amountTinybar >= 0 ? "+" : "−"}
                    {hbar(Math.abs(e.amountTinybar), 4)}
                  </span>
                  <ExtLink href={e.hashscan} className="text-[12px]">
                    tx
                  </ExtLink>
                </li>
              ))}
            </ul>
          )}
          {data.notes ? <p className="border-t border-line px-5 py-3 text-[12px] text-ink-3">{data.notes}</p> : null}
        </>
      )}
    </Card>
  );
}

function Total({ k, v, sub, strong, muted }: { k: string; v: number; sub?: string; strong?: boolean; muted?: boolean }) {
  return (
    <div className="bg-surface px-5 py-4">
      <div className="text-[11.5px] text-ink-3">{k}</div>
      <div className={`tnum mt-1 font-mono text-[20px] font-medium ${muted ? "text-ink-3" : strong ? (v >= 0 ? "text-verified" : "text-broken") : "text-ink"}`}>
        {v < 0 ? "−" : ""}
        {hbar(Math.abs(v), 4)}
        <span className="ml-1 font-sans text-[12px] text-ink-3">HBAR</span>
      </div>
      {sub ? <div className="mt-0.5 text-[11.5px] text-ink-3">{sub}</div> : null}
    </div>
  );
}
