"use client";

import { ArrowRight, Check, Loader2, ShieldAlert, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { createPublicClient, http, type Address } from "viem";
import { hashscan } from "@/lib/config";
import cover from "@/lib/generated/cover.json";
import { Card, CardHeader, DataTile, Empty } from "../ui/card";
import { ExtLink } from "../ui/ext-link";
import { LiveDot, Pill } from "../ui/pill";

const RPC = "https://testnet.hashio.io/api";
const C = cover as any;
const CONTRACT = C.contract as Address;
const rungBits = (id: number) => (C.rungs as { rungId: number; bits: number }[]).find((r) => r.rungId === id)?.bits ?? id;
const hb = (tinybar: string | number | bigint) => (Number(tinybar) / 1e8).toLocaleString("en-US", { maximumFractionDigits: 4 });
const short = (v: string, h = 6, t = 4) => (v.length <= h + t + 1 ? v : `${v.slice(0, h)}…${v.slice(-t)}`);
const pct = (p: number) => (p >= 0.995 ? "> 99%" : p >= 0.01 ? `${(p * 100).toFixed(p >= 0.1 ? 0 : 1)}%` : p === 0 ? "0%" : p.toExponential(1));
const STATUS = ["none", "open", "claimed", "released"];

interface Policy {
  policyId: number; holder: string; rungId: number; payoutTinybar: string; premiumTinybar: string; expiry: number;
  status: string; quoteHash?: string; buyTxLink?: string | null; hcs?: { hashscan: string; sequence?: string } | null;
}
interface Pool { lockedTinybar: string; freeTinybar: string; premiumsInTinybar: string; live: boolean }

function usePool() {
  const [pool, setPool] = useState<Pool>({ lockedTinybar: C.ledger.lockedTinybar, freeTinybar: C.ledger.freeTinybar, premiumsInTinybar: C.ledger.premiumsInTinybar, live: false });
  const [policies, setPolicies] = useState<Policy[]>(C.policies as Policy[]);
  useEffect(() => {
    let stop = false;
    const client = createPublicClient({ transport: http(RPC) });
    const read = (functionName: string, args: unknown[] = []) => client.readContract({ address: CONTRACT, abi: C.abi, functionName, args } as any) as Promise<any>;
    async function load() {
      try {
        const [locked, free, prem, count] = await Promise.all([read("locked"), read("freeCollateral"), read("premiumsIn"), read("policyCount")]);
        const live: Policy[] = await Promise.all(
          Array.from({ length: Number(count) }, async (_, i) => {
            const p = await read("getPolicy", [BigInt(i)]);
            const known = (C.policies as Policy[]).find((x) => x.policyId === i);
            return { ...known, policyId: i, holder: p.holder, rungId: Number(p.rungId), payoutTinybar: String(p.payout), premiumTinybar: String(p.premium), expiry: Number(p.expiry), status: STATUS[Number(p.status)], quoteHash: p.quoteHash };
          }),
        );
        if (stop) return;
        setPool({ lockedTinybar: String(locked), freeTinybar: String(free), premiumsInTinybar: String(prem), live: true });
        setPolicies(live);
      } catch {
        /* keep the published snapshot */
      }
    }
    load();
    const t = setInterval(load, 30_000);
    return () => { stop = true; clearInterval(t); };
  }, []);
  return { pool, policies };
}

export function CoverPanel() {
  const { pool, policies } = usePool();
  const limit = Number(C.caps.maxExposureHbar);
  const exposure = Number(pool.lockedTinybar) / 1e8;
  const open = policies.filter((p) => p.status === "open");
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
      <Card>
        <CardHeader
          title="Break Cover, written on-chain"
          right={<Pill compact><LiveDot tone={pool.live ? "verified" : "muted"} />{pool.live ? "read from the contract" : "snapshot"}</Pill>}
        />
        <dl className="grid grid-cols-3 gap-2 px-4 pt-4 sm:gap-2.5 sm:px-5 max-sm:[&_dt]:min-h-[2lh]">
          <DataTile label="Open exposure" value={<Amount value={pool.lockedTinybar} />} detail={`limit ${limit} HBAR`} />
          <DataTile label="Free collateral" value={<Amount value={pool.freeTinybar} />} detail="in the contract" />
          <DataTile label="Premiums in" value={<Amount value={pool.premiumsInTinybar} />} detail="accrue as collateral" />
        </dl>
        <div className="px-4 pt-3 pb-4 sm:px-5">
          <div aria-hidden="true" className="h-1.5 w-full overflow-hidden rounded-full bg-sunken">
            <div className="h-full rounded-full bg-ink" style={{ width: `${Math.min(100, Math.max(1, (exposure / limit) * 100))}%` }} />
          </div>
          <div className="tnum mt-1.5 text-[11.5px] text-ink-3">{((exposure / limit) * 100).toFixed(0)}% of the exposure limit used</div>
        </div>
        {policies.length === 0 ? (
          <Empty>No policies written yet.</Empty>
        ) : (
          <div className="border-t border-line">
            <table role="table" aria-label="Break Cover policies" className="block w-full text-[13px] sm:table">
              <thead role="rowgroup" className="sr-only sm:not-sr-only sm:table-header-group">
                <tr role="row" className="bg-bg text-left text-[11.5px] text-ink-3">
                  <th role="columnheader" scope="col" className="py-2.5 pr-2 pl-5 font-medium">Policy</th>
                  <th role="columnheader" scope="col" className="px-2 py-2.5 font-medium">Rung</th>
                  <th role="columnheader" scope="col" className="px-2 py-2.5 text-right font-medium">Payout (HBAR)</th>
                  <th role="columnheader" scope="col" className="px-2 py-2.5 text-right font-medium">Premium (HBAR)</th>
                  <th role="columnheader" scope="col" className="px-2 py-2.5 font-medium">Expires</th>
                  <th role="columnheader" scope="col" className="py-2.5 pr-5 pl-2 font-medium">Proof</th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="tnum block divide-y divide-line text-[12.5px] sm:table-row-group">
                {[...policies].reverse().map((p) => (
                  <tr key={p.policyId} role="row" className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)] items-start gap-x-2 gap-y-3 px-4 py-3 sm:table-row sm:border-t sm:border-line">
                    <th role="rowheader" scope="row" className="col-span-2 text-left font-normal sm:py-3 sm:pr-2 sm:pl-5">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span className="font-mono"><span className="sm:hidden">Policy </span>#{p.policyId}</span>
                        <Pill compact tone={p.status === "claimed" ? "broken" : p.status === "open" ? "neutral" : "verified"}>{p.status}</Pill>
                      </span>
                    </th>
                    <PolicyCell label="Rung" className="text-right font-mono sm:text-left"><span className="whitespace-nowrap">{rungBits(p.rungId)}-bit</span></PolicyCell>
                    <PolicyCell label="Payout (HBAR)" className="font-mono sm:text-right">{hb(p.payoutTinybar)}</PolicyCell>
                    <PolicyCell label="Premium (HBAR)" className="font-mono sm:text-right">{hb(p.premiumTinybar)}</PolicyCell>
                    <PolicyCell label="Expires">{new Date(p.expiry * 1000).toISOString().slice(5, 16).replace("T", " ")} UTC</PolicyCell>
                    <PolicyCell label="Proof" className="col-span-full sm:pr-5">
                      <span className="flex flex-wrap gap-x-3 gap-y-1">
                        {p.buyTxLink ? <ExtLink href={p.buyTxLink}>buy tx</ExtLink> : null}
                        {p.hcs?.hashscan ? <ExtLink href={p.hcs.hashscan}>HCS audit</ExtLink> : null}
                      </span>
                    </PolicyCell>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="space-y-2 rounded-b-2xl border-t border-line bg-bg px-4 py-3.5 text-[12px] leading-relaxed text-ink-3 sm:px-5">
          <div><span className="font-medium text-ink-2">Trigger:</span> pays the holder iff the Ladder records the rung solved at or before expiry. Read on-chain, no oracle, no human.</div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            <ExtLink href={C.contractLink}>BreakCover {short(CONTRACT)}</ExtLink>
            {(C.claimChecks as any[]).filter((c) => c.txLink).slice(-1).map((c) => <ExtLink key={c.txLink} href={c.txLink}>claim on #{c.policyId} reverted: {c.reason}</ExtLink>)}
            <span>{open.length} open · testnet parametric contract, not insurance</span>
          </div>
        </div>
      </Card>
      <QuoteForm />
    </div>
  );
}

function Amount({ value }: { value: string }) {
  return (
    <span className="tnum">
      {hb(value)} <span className="block text-[11px] text-ink-3 sm:inline">HBAR</span>
    </span>
  );
}

function PolicyCell({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <td role="cell" className={`sm:px-2 sm:py-3 ${className}`}>
      <span aria-hidden="true" className="mb-0.5 block font-sans text-[11.5px] text-ink-3 sm:hidden">{label}</span>
      {children}
    </td>
  );
}

const PRESETS = [
  { label: "52-bit, 24 h", rungId: 5, tenor: 24 },
  { label: "96-bit, 24 h", rungId: 12, tenor: 24 },
  { label: "112-bit, 24 h", rungId: 13, tenor: 24 },
  { label: "96-bit, 7 days", rungId: 12, tenor: 168 },
];

function QuoteForm() {
  const [rungId, setRungId] = useState(13);
  const [payout, setPayout] = useState("0.5");
  const [tenor, setTenor] = useState("24");
  const [buyer, setBuyer] = useState<string>((C.policies?.[0]?.holder as string) ?? "0x0000000000000000000000000000000000000001");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask() {
    setBusy(true); setError(null);
    try {
      const r = await fetch("/api/cover/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ rungId, payoutHbar: Number(payout), tenorHours: Number(tenor), buyer }) });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error ?? `The underwriter returned ${r.status}`);
      setRes(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  }

  const input = "mt-1 h-10 w-full min-w-0 rounded-lg border border-line bg-bg px-3 font-mono text-[13px] text-ink outline-none transition-colors focus:border-ink";
  const quoteFile = res?.accepted ? JSON.stringify({
    quote: res.quote,
    signature: res.signature,
    quoteHash: res.quoteHash,
    signer: res.signer,
    eip712: res.eip712,
  }, null, 2) : "";

  return (
    <Card raised>
      <CardHeader title="Get a quote" />
      <div className="p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" aria-pressed={rungId === p.rungId && tenor === String(p.tenor)} onClick={() => { setRungId(p.rungId); setTenor(String(p.tenor)); }}
              className="press min-h-9 rounded-full border border-line bg-bg px-3 text-[12px] font-medium text-ink-2 hover:border-line-strong aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg sm:min-h-8">
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <label className="col-span-2 min-w-0 text-[12px] text-ink-3 sm:col-span-1">Rung
            <select value={rungId} onChange={(e) => setRungId(Number(e.target.value))} className={input}>
              {(C.rungs as { rungId: number; bits: number; shape: string }[]).map((r) => <option key={r.rungId} value={r.rungId}>{r.bits}-bit {r.shape.replace("-shaped", "")}</option>)}
            </select>
          </label>
          <label className="min-w-0 text-[12px] text-ink-3">Payout (HBAR)
            <input value={payout} onChange={(e) => setPayout(e.target.value)} inputMode="decimal" className={input} />
          </label>
          <label className="min-w-0 text-[12px] text-ink-3">Tenor (hours)
            <input value={tenor} onChange={(e) => setTenor(e.target.value)} inputMode="numeric" className={input} />
          </label>
        </div>
        <label className="mt-3 block text-[12px] text-ink-3">Buyer address (the wallet that will call buy)
          <input value={buyer} onChange={(e) => setBuyer(e.target.value.trim())} className={`${input} max-sm:text-[11px]`} />
        </label>
        <button type="button" onClick={ask} disabled={busy}
          className="press mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[14px] font-semibold text-bg hover:bg-[#26262a] disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {busy ? "Pricing against the ladder…" : "Ask the underwriter"}
          {busy ? null : <ArrowRight className="size-4" />}
        </button>

        {error ? <div role="status" className="mt-4 rounded-xl border border-line bg-bg p-3 text-[13px] break-words text-ink-2">{error}</div> : null}
        {res ? (
          <div className="mt-4 overflow-hidden rounded-xl border border-line">
            <div className={`h-1 ${res.accepted ? "bg-verified" : "bg-broken"}`} />
            <div className="p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center gap-2">
                {res.accepted ? <Pill tone="verified"><Check className="size-3" />Quote signed</Pill> : <Pill tone="broken"><ShieldAlert className="size-3" />Refused</Pill>}
                {res.pricing ? <span className="tnum font-mono text-[12px] text-ink-2">P(fall in tenor) {pct(res.pricing.fallProbWithinTenor)}</span> : null}
              </div>
              {res.accepted ? (
                <div className="mt-3 text-[14px]">
                  Premium <span className="tnum font-mono font-medium">{res.premiumHbar} HBAR</span> for <span className="tnum font-mono font-medium">{res.payoutHbar} HBAR</span> of cover until {new Date(res.expiresAt).toISOString().slice(5, 16).replace("T", " ")} UTC.
                  <dl className="mt-3 grid gap-2 font-mono text-[11px] text-ink-3">
                    <div>
                      <dt>quoteHash</dt>
                      <dd>
                        <a
                          className="text-ink-2 underline decoration-line-strong underline-offset-[3px] [overflow-wrap:anywhere] hover:decoration-ink"
                          href={`data:application/json,${encodeURIComponent(quoteFile)}`}
                          download="break-cover-quote.json"
                          title="Download the signed quote"
                        >{res.quoteHash}</a>
                      </dd>
                    </div>
                    <div>
                      <dt>signer</dt>
                      <dd><ExtLink href={hashscan.account(res.signer)}><span className="[overflow-wrap:anywhere]">{res.signer}</span></ExtLink></dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <p className="mt-3 text-[14px] leading-relaxed">{res.reason}</p>
              )}
              {res.checks?.length ? (
                <ul className="mt-3 space-y-1 text-[12px]">
                  {res.checks.map((c: any) => (
                    <li key={c.name} className="flex items-start gap-1.5">
                      {c.ok ? <Check className="mt-0.5 size-3 shrink-0 text-verified" /> : <X className="mt-0.5 size-3 shrink-0 text-broken" />}
                      <span className="min-w-0 break-words text-ink-2"><span className="font-medium text-ink">{c.name}</span> · {c.detail}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        ) : null}
        <p className="mt-3 text-[12px] leading-relaxed text-ink-3">
          Low rungs are refused: plain compute will break them, which is not a shortcut signal. Cover is sold on the upper rungs, where a payout would be the shortcut signal itself. Prices move only with verified ladder solves.
        </p>
      </div>
    </Card>
  );
}
