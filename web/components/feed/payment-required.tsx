"use client";

import { Loader2, RotateCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { hashscan } from "@/lib/config";
import { hbar } from "@/lib/format";
import { Card, CardHeader, DataTile, Empty } from "../ui/card";
import { CopyButton } from "../ui/copy-button";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";
import { JsonView } from "./json-view";

interface Accept {
  scheme?: string;
  network?: string;
  amount?: string;
  maxAmountRequired?: string;
  payTo?: string;
  asset?: string;
}

interface Probe {
  status: number;
  ms: number;
  hasHeader: boolean;
  body: { accepts?: Accept[] } & Record<string, unknown>;
}

/** Calls GET /api/feed with no payment and shows the actual response. */
export function PaymentRequired() {
  const [probe, setProbe] = useState<Probe | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [origin, setOrigin] = useState("");

  const run = useCallback(async () => {
    setBusy(true);
    setFailed(false);
    const t0 = performance.now();
    try {
      const res = await fetch("/api/feed", { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      setProbe({ status: res.status, ms: Math.round(performance.now() - t0), hasHeader: res.headers.has("payment-required"), body });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setOrigin(window.location.origin);
      run();
    }, 0);
    return () => clearTimeout(t);
  }, [run]);

  const a = probe?.body.accepts?.[0];
  const amount = a?.amount ?? a?.maxAmountRequired;
  const command = origin ? `npx tsx agents/buyer/buy.ts ${origin}/api/feed` : null;

  return (
    <div id="feed-endpoint" className="min-w-0 scroll-mt-20">
      <Card raised>
        <CardHeader
          title={
            <span className="flex items-center gap-2 font-mono text-[13px]">
              <span className="rounded-md bg-sunken px-1.5 py-0.5 text-[11px] font-semibold">GET</span>/api/feed
            </span>
          }
          right={
            <button type="button" onClick={run} disabled={busy} className="press inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] text-ink-2 hover:bg-sunken hover:text-ink disabled:opacity-65">
              {busy ? <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden="true" /> : <RotateCw className="size-3.5" aria-hidden="true" />}
              Call again
            </button>
          }
        />
        <div className="p-4 sm:p-5">
          {failed ? <p role="status" className="mb-3 rounded-lg bg-broken-soft px-3 py-2 text-[13px] text-broken">The feed is unreachable. Try again.</p> : null}
          {probe ? (
            <>
              <div aria-live="polite" className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <Pill tone={probe.status === 402 ? "broken" : "neutral"} className="font-mono">
                  {probe.status}{probe.status === 402 ? " Payment Required" : ""}
                </Pill>
                <span className="font-mono text-[12px] text-ink-3">{probe.ms} ms</span>
                {probe.hasHeader ? <span className="font-mono text-[11px] text-ink-3">PAYMENT-REQUIRED header</span> : null}
              </div>
              {a ? (
                <dl className="mt-4 grid grid-cols-2 gap-2.5">
                  <DataTile label="Price" value={amount ? `${hbar(amount, 4)} HBAR` : "Unavailable"} />
                  <DataTile label="Network" value={a.network ?? "Unavailable"} />
                  <DataTile label="Scheme" value={a.scheme ?? "Unavailable"} />
                  <DataTile label="Pay to" value={a.payTo ? <ExtLink href={hashscan.account(a.payTo)} mono>{a.payTo}</ExtLink> : "Unavailable"} />
                </dl>
              ) : null}
              <details className="mt-4 rounded-xl border border-line bg-bg px-3 py-2.5">
                <summary className="cursor-pointer text-[13px] font-medium">Response body</summary>
                <div className="mt-2"><JsonView value={probe.body} highlight={["amount", "network", "payTo"]} /></div>
              </details>
            </>
          ) : failed ? null : (
            <Empty><span role="status" className="inline-flex items-center gap-2"><Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> Calling the feed…</span></Empty>
          )}
          {command ? (
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h4 className="text-[13px] font-semibold">Buy from your terminal</h4>
                <CopyButton text={command} />
              </div>
              <pre className="rounded-xl border border-line bg-bg p-3 font-mono text-[12px] break-words whitespace-pre-wrap text-ink-2">
                <span className="select-none text-ink-3">$ </span>
                {command}
              </pre>
              <p className="mt-2 text-[12px] text-ink-3">Run from the repo with <code className="font-mono">HEDERA_PRIVATE_KEY</code> set for a funded testnet account.</p>
            </div>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
