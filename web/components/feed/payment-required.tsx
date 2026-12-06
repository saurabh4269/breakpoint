"use client";

import { Loader2, RotateCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { hbar } from "@/lib/format";
import { Card, CardHeader } from "../ui/card";
import { CopyButton } from "../ui/copy-button";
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

/** Calls GET /api/feed with no payment and shows the real 402 it returns. */
export function PaymentRequired() {
  const [probe, setProbe] = useState<Probe | null>(null);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");

  const run = useCallback(async () => {
    setBusy(true);
    const t0 = performance.now();
    try {
      const res = await fetch("/api/feed", { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      setProbe({ status: res.status, ms: Math.round(performance.now() - t0), hasHeader: res.headers.has("payment-required"), body });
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
  const cmd = `HEDERA_ACCOUNT_ID=0.0.x HEDERA_PRIVATE_KEY=… npx tsx agents/buyer/buy.ts ${origin || "https://<host>"}/api/feed`;

  return (
    <Card raised className="overflow-hidden">
      <CardHeader
        title={
          <span className="flex items-center gap-2 font-mono text-[12.5px]">
            <span className="rounded-md bg-sunken px-1.5 py-0.5 font-semibold">GET</span>/api/feed
          </span>
        }
        right={
          <button type="button" onClick={run} className="press inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12px] text-ink-2 hover:bg-sunken hover:text-ink">
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCw className="size-3.5" />}
            Call again
          </button>
        }
      />
      <div className="p-5">
        {probe ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex h-7 items-center rounded-lg px-2.5 font-mono text-[13px] font-semibold ${probe.status === 402 ? "bg-broken-soft text-broken" : "bg-sunken text-ink"}`}>
                {probe.status} {probe.status === 402 ? "Payment Required" : ""}
              </span>
              <span className="font-mono text-[12px] text-ink-3">{probe.ms} ms</span>
              {probe.hasHeader ? <span className="font-mono text-[12px] text-ink-3">· PAYMENT-REQUIRED header set</span> : null}
            </div>
            {a ? (
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Field k="Price" v={amount ? `${hbar(amount, 4)} HBAR` : "–"} />
                <Field k="Network" v={a.network ?? "–"} />
                <Field k="Scheme" v={a.scheme ?? "–"} />
                <Field k="Pay to" v={a.payTo ?? "–"} />
              </div>
            ) : null}
            <div className="mt-4">
              <JsonView value={probe.body} highlight={["amount", "network", "payTo"]} />
            </div>
          </>
        ) : (
          <div className="flex h-40 items-center justify-center text-[13px] text-ink-3">
            <Loader2 className="mr-2 size-4 animate-spin" /> Calling the feed without paying…
          </div>
        )}
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[13px] font-medium">Buy it from your terminal</span>
            <CopyButton text={cmd} />
          </div>
          <pre className="overflow-x-auto rounded-xl border border-line bg-bg p-3.5 font-mono text-[12px] text-ink-2">
            <span className="select-none text-ink-3">$ </span>
            {cmd}
          </pre>
        </div>
      </div>
    </Card>
  );
}

function Field({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-line bg-bg p-3">
      <div className="text-[11px] text-ink-3">{k}</div>
      <div className="mt-0.5 truncate font-mono text-[13px] font-medium" title={v}>
        {v}
      </div>
    </div>
  );
}
