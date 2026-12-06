"use client";

import { short } from "@/lib/format";
import { useReports } from "@/lib/reports";
import { Card, CardHeader, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { decisionLabel } from "./decision-badge";
import { fmtTs } from "./report-card";

export function ReportHistory() {
  const { data } = useReports();
  const list = (data ?? []).slice(0, 8);
  return (
    <Card>
      <CardHeader title="Report history" right={<span className="text-[11.5px] text-ink-3">from the HCS topic</span>} />
      {list.length === 0 ? (
        <Empty>{data ? "No reports yet." : "Loading…"}</Empty>
      ) : (
        <ol className="relative px-5 py-4">
          <span className="absolute bottom-6 left-[27px] top-6 w-px bg-line" />
          {list.map((r, i) => (
            <li key={`${r.sequence}-${r.reportHash}-${i}`} className="relative flex gap-4 py-2.5">
              <span
                className={`relative z-10 mt-1.5 size-[9px] shrink-0 rounded-full border-2 border-surface ${r.decision === "reprice" ? "bg-broken" : "bg-ink"} ${i === 0 ? "ring-4 ring-sunken" : ""}`}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[13px] font-semibold">{decisionLabel(r.decision)}</span>
                  {r.ts ? <span className="font-mono text-[11.5px] text-ink-3">{fmtTs(r.ts)}</span> : null}
                  {r.hashscan ? (
                    <ExtLink href={r.hashscan} mono className="text-[11.5px]">
                      #{r.sequence ?? short(r.reportHash ?? "")}
                    </ExtLink>
                  ) : null}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-ink-2">{r.reason}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
