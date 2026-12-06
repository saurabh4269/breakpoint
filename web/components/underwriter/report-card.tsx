"use client";

import { hashscan, topic } from "@/lib/config";
import { short } from "@/lib/format";
import { useLatestReport } from "@/lib/reports";
import { Card, CardHeader, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { Skeleton } from "../ui/skeleton";
import { DecisionBadge } from "./decision-badge";
import { SignatureCheck } from "./signature-check";

export function ReportCard() {
  const { data: r, error } = useLatestReport();
  return (
    <Card raised>
      <CardHeader title="Latest signed report" right={r ? <SignatureCheck report={r} /> : null} />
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
        <div className="p-5">
          <div className="flex flex-wrap items-center gap-3">
            <DecisionBadge decision={r.decision} />
            {r.ts ? <span className="font-mono text-[12px] text-ink-3">{fmtTs(r.ts)}</span> : null}
          </div>
          <p className="mt-4 text-[16px] leading-relaxed text-ink">{r.reason}</p>
          <dl className="mt-6 divide-y divide-line rounded-xl border border-line bg-bg text-[13px]">
            <Row k="Ladder state hash" v={r.stateHash ? <span className="font-mono text-[12px]">{short(r.stateHash, 10, 6)}</span> : "–"} />
            <Row k="Report hash" v={r.reportHash ? <span className="font-mono text-[12px]">{short(r.reportHash, 10, 6)}</span> : "–"} />
            <Row k="Signer" v={r.signer ? <span className="font-mono text-[12px]">{short(r.signer, 10, 6)}</span> : "–"} />
            <Row
              k="Published on HCS"
              v={
                r.topicId || topic ? (
                  <span className="flex items-center gap-3">
                    <ExtLink href={hashscan.topic(r.topicId ?? topic!.topicId)} mono>
                      {r.topicId ?? topic!.topicId}
                    </ExtLink>
                    {r.sequence !== undefined ? <span className="font-mono text-[12px] text-ink-3">#{r.sequence}</span> : null}
                  </span>
                ) : (
                  "–"
                )
              }
            />
          </dl>
          <p className="mt-3 text-[12px] text-ink-3">
            Checked in your browser: viem recovers the signer from the EIP-191 signature over the report hash.
          </p>
        </div>
      )}
    </Card>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5">
      <dt className="text-ink-3">{k}</dt>
      <dd className="min-w-0 truncate text-right text-ink">{v}</dd>
    </div>
  );
}

export function fmtTs(ts: string): string {
  const n = Number(ts);
  const d = Number.isFinite(n) && n > 1e9 ? new Date(n * 1000) : new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toISOString().replace("T", " ").slice(0, 19) + " UTC";
}
