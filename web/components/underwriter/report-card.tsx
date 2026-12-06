"use client";

import { hashscan, topic } from "@/lib/config";
import { short } from "@/lib/format";
import { useLatestReport } from "@/lib/reports";
import { Card, CardHeader, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Skeleton } from "../ui/skeleton";
import { DecisionBadge } from "./decision-badge";
import { SignatureCheck } from "./signature-check";
import { VerdictLedger } from "./verdict-ledger";
import { useLadder } from "../ladder-provider";

export function ReportCard() {
  const { data: r, error } = useLatestReport();
  const proof = r?.hashscan ?? "/api/reports";
  const { assessment } = useLadder();
  return (
    <Card raised>
      <CardHeader title="Latest signed report" right={r ? <SignatureCheck report={r} compact /> : null} />
      {r === undefined ? (
        error ? (
          <Empty>Reports are not available yet.</Empty>
        ) : (
          <div className="space-y-3 p-5">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        )
      ) : r === null ? (
        <Empty>No report published yet. The underwriter posts one to HCS on every ladder change.</Empty>
      ) : (
        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <DecisionBadge decision={r.decision} />
            {r.ts ? <span className="font-mono text-[12px] text-ink-3">{fmtTs(r.ts)}</span> : null}
          </div>
          <div className="mt-4">
            <VerdictLedger decision={r.decision} frontierBits={assessment?.frontierBits} reportHash={r.reportHash} signer={r.signer} signature={r.signature} />
          </div>
          {r.reason ? <p className="mt-3 text-[13px] leading-relaxed text-ink-3">{r.reason}</p> : null}
          <dl className="mt-5 divide-y divide-line rounded-xl border border-line bg-bg text-[13px]">
            <Row k="Ladder state hash" v={r.stateHash ? <ExtLink href={proof} mono title={r.stateHash}>{short(r.stateHash, 10, 6)}</ExtLink> : "Unavailable"} />
            <Row k="Report hash" v={r.reportHash ? <ExtLink href={proof} mono title={r.reportHash}>{short(r.reportHash, 10, 6)}</ExtLink> : "Unavailable"} />
            <Row k="Signer" v={r.signer ? <ExtLink href={hashscan.account(r.signer)} mono title={r.signer}>{short(r.signer, 10, 6)}</ExtLink> : "Unavailable"} />
            <Row
              k="Published on HCS"
              v={
                r.topicId || topic ? (
                  <span className="inline-flex flex-wrap items-center justify-end gap-2">
                    <ExtLink href={hashscan.topic(r.topicId ?? topic!.topicId)} mono>
                      {r.topicId ?? topic!.topicId}
                    </ExtLink>
                    {r.sequence !== undefined ? <ExtLink href={proof} mono>#{r.sequence}</ExtLink> : null}
                  </span>
                ) : (
                  "Unavailable"
                )
              }
            />
          </dl>
          <p className="mt-3 text-[12px] text-ink-3">
            Your browser checks the EIP-191 signature against the report signer.
          </p>
        </div>
      )}
    </Card>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
      <dt className="text-ink-3">{k}</dt>
      <dd className="min-w-0 break-words text-right text-ink">{v}</dd>
    </div>
  );
}

export function fmtTs(ts: string): string {
  const n = Number(ts);
  const d = Number.isFinite(n) && n > 1e9 ? new Date(n * 1000) : new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}
