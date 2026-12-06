"use client";

import { BadgeCheck, ChevronRight, CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { ResolvedAgent } from "@/lib/ens";
import { hbar, short } from "@/lib/format";
import { useLatestReport } from "@/lib/reports";
import { SignatureCheck } from "../underwriter/signature-check";

/** ENS name -> x402 endpoint -> 402 price -> the feed's signer matches the name's address. */
export function NameToPurchase({ underwriter }: { underwriter: ResolvedAgent }) {
  const endpoint = underwriter.records["agent-endpoint[x402]"] ?? underwriter.records.url ?? null;
  const [price, setPrice] = useState<string | null>(null);
  const report = useLatestReport().data;

  useEffect(() => {
    if (!endpoint) return;
    let live = true;
    // Call the endpoint ENS names. On another host (preview, localhost) call the same route here instead.
    const url = new URL(endpoint);
    const target = url.origin === window.location.origin ? endpoint : url.pathname;
    fetch(target, { cache: "no-store" })
      .then(async (r) => {
        const body = (await r.json().catch(() => ({}))) as { accepts?: { amount?: string }[] };
        const amount = body.accepts?.[0]?.amount;
        if (live) setPrice(r.status === 402 && amount ? `402 · ${hbar(amount, 4)} HBAR` : `${r.status}`);
      })
      .catch(() => live && setPrice("unreachable"));
    return () => {
      live = false;
    };
  }, [endpoint]);

  const signerMatches = !!report?.signer && !!underwriter.address && report.signer.toLowerCase() === underwriter.address.toLowerCase();

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="mb-3 text-[12px] font-medium text-ink-3">From a name to the feed and its signer</div>
      <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
        <Step n="1" k="ENS name" v={underwriter.name} />
        <Arrow />
        <Step n="2" k="agent-endpoint[x402]" v={endpoint ? endpoint.replace(/^https?:\/\//, "") : "not set"} />
        <Arrow />
        <Step n="3" k="Unpaid call" v={price ?? "calling…"} accent={price?.startsWith("402")} />
        <Arrow />
        <div className="flex-1 rounded-xl border border-line bg-bg p-3">
          <div className="text-[11px] text-ink-3">4 · Report signer = ENS addr</div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px]">
            {report ? (
              signerMatches ? (
                <span className="inline-flex items-center gap-1 font-medium text-verified">
                  <BadgeCheck className="size-4" /> {short(underwriter.address ?? "")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-broken">
                  <CircleAlert className="size-4" /> signer differs
                </span>
              )
            ) : (
              <span className="text-ink-3">waiting for a report</span>
            )}
            {report && signerMatches ? <SignatureCheck report={report} compact /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function Step({ n, k, v, accent }: { n: string; k: string; v: string; accent?: boolean }) {
  return (
    <div className="min-w-0 flex-1 rounded-xl border border-line bg-bg p-3">
      <div className="text-[11px] text-ink-3">
        {n} · {k}
      </div>
      <div className={`mt-1 truncate font-mono text-[12.5px] font-medium ${accent ? "text-broken" : "text-ink"}`} title={v}>
        {v}
      </div>
    </div>
  );
}

function Arrow() {
  return <ChevronRight className="mx-auto size-4 shrink-0 rotate-90 self-center text-ink-3 lg:rotate-0" />;
}
