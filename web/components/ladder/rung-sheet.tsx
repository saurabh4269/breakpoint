"use client";

import { motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { deployment, hashscan, SEED_PHRASE, walletName } from "@/lib/config";
import { clock, duration, hbar, pct } from "@/lib/format";
import type { LadderEvent, LadderRung } from "@/lib/ladder";
import { attackerBudgetBits, expectedWorkBits, fallProbability } from "@/lib/model";
import { rungHistory } from "../ladder-provider";
import { CopyButton } from "../ui/copy-button";
import { ExtLink } from "../ui/ext-link";
import { Pill } from "../ui/pill";
import { Pow } from "../ui/pow";
import { BrowserBreak } from "./browser-break";
import { ShapeChip } from "./shape-chip";

export function RungSheet({ rung, events, onClose }: { rung: LadderRung; events: LadderEvent[] | undefined; onClose: () => void }) {
  const h = rungHistory(events, rung.rungId);
  const work = expectedWorkBits(rung.n);
  const prob = rung.solver ? 1 : fallProbability(work, attackerBudgetBits(0));
  const dialogRef = useRef<HTMLDialogElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    const overflow = document.documentElement.style.overflow;
    dialog?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.documentElement.style.overflow = overflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <motion.dialog
      ref={dialogRef}
      aria-labelledby="rung-sheet-title"
      className="rung-sheet fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[560px] flex-col border-l border-line bg-surface text-ink shadow-[var(--shadow-sheet)] open:flex"
      initial={reduceMotion ? false : { x: "100%" }}
      animate={{ x: 0 }}
      exit={reduceMotion ? undefined : { x: "100%" }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-4 sm:px-6 sm:py-5">
        <div>
          <div className="font-mono text-[12px] text-ink-3">Rung #{rung.rungId}</div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2 id="rung-sheet-title" className="text-[22px] font-semibold tracking-[-0.03em]">{rung.bits}-bit curve</h2>
            <ShapeChip b={rung.b} />
            {rung.solver ? <Pill tone="broken">Broken</Pill> : <Pill tone="verified">Open</Pill>}
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close rung details" className="press grid size-10 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-sunken hover:text-ink">
          <X className="size-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6">
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <Fact label="Expected work" value={<Pow bits={work} />} sub="group operations" />
          <Fact label="Bounty" value={hbar(h.solved ? (h.solved.args.bounty as bigint) : rung.bountyTinybar)} sub={rung.solver ? "HBAR paid" : "HBAR"} />
          <Fact label="30-day fall odds" value={rung.solver ? "Fell" : pct(prob)} sub="model estimate" />
        </div>

        <Block title={rung.bits <= 44 ? "Break it in your browser" : "Time it in your browser"}>
          <BrowserBreak key={rung.rungId} rung={rung} />
        </Block>

        <Block title="The curve">
          <p className="font-mono text-[13px] text-ink">
            y² = x³ + {rung.b} (mod p)
          </p>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
            This toy curve uses the same equation shape as its production counterpart, with much smaller numbers.
          </p>
        </Block>

        <Block title="Parameters">
          <Param name="p" value={rung.p} />
          <Param name="n" value={rung.n} hint="prime group order, checked on-chain (n·G = O)" />
          <Param name="b" value={String(rung.b)} />
          {rung.cofactor > 1 ? (
            <Param name="h" value={String(rung.cofactor)} hint={`cofactor: the curve has ${rung.cofactor}·n points, G and Q live in the prime-order subgroup`} />
          ) : null}
          <Param name="G" value={`(${rung.gx}, ${rung.gy})`} />
          <Param name="Q" value={`(${rung.qx}, ${rung.qy})`} hint="target: find k with k·G = Q" />
          {rung.k ? <Param name="k" value={rung.k} hint="revealed by the solver" accent /> : null}
        </Block>

        <Block title="Where G and Q come from">
          <p className="text-[13px] leading-relaxed text-ink-2">
            The contract derives G and Q from a public seed. For each tag, it hashes the seed, rung ID, tag, and a counter until x³ + b is a square modulo p. It then takes the even y.
          </p>
          <pre className="mt-3 whitespace-pre-wrap break-all rounded-xl bg-sunken p-3 font-mono text-[11.5px] leading-relaxed text-ink-2">
            SEED = keccak256(&quot;{SEED_PHRASE}&quot;)
            {deployment?.seed ? (
              <>
                {"\n     = "}
                <ExtLink href={hashscan.contract(deployment.address)} mono className="inline" title="Seed published by the ladder contract">{deployment.seed}</ExtLink>
              </>
            ) : null}
          </pre>
        </Block>

        <Block title="Verify it yourself" right={<CopyButton text={snippet(rung)} />}>
          <pre className="overflow-x-auto rounded-xl bg-ink p-4 font-mono text-[11.5px] leading-relaxed text-[#e7e7e4]">{snippet(rung)}</pre>
        </Block>

        <Block title="On-chain record">
          <ul className="space-y-2.5 text-[13px]">
            {rung.addTx ? <TxRow label="Rung added" hash={rung.addTx} /> : null}
            {h.funds.map((e) => (
              <TxRow key={e.txHash + "f"} label={`Funded +${hbar(e.args.amount as bigint)} HBAR`} hash={e.txHash} ts={e.ts} />
            ))}
            {h.commits.map((e) => (
              <TxRow key={e.txHash + "c"} label={`Commit by ${walletName(e.args.solver as string) ?? "solver"}`} hash={e.txHash} ts={e.ts} />
            ))}
            {h.solved ? (
              <TxRow
                label={`Reveal: k checked, ${hbar(h.solved.args.bounty as bigint)} HBAR paid after ${duration(Number(h.solved.args.secondsOpen as bigint))}`}
                hash={h.solved.txHash}
                ts={h.solved.ts}
                accent
              />
            ) : null}
            {deployment ? (
              <li>
                <ExtLink href={hashscan.contract(deployment.address)}>Ladder contract on HashScan</ExtLink>
              </li>
            ) : null}
          </ul>
        </Block>
      </div>
    </motion.dialog>
  );
}

function Fact({ label, value, sub }: { label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className="rounded-xl border border-line bg-bg p-3">
      <div className="text-[11.5px] text-ink-3">{label}</div>
      <div className="tnum mt-1 font-mono text-[17px] font-medium">{value}</div>
      <div className="text-[11px] text-ink-3">{sub}</div>
    </div>
  );
}

function Block({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between">
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {right}
      </div>
      {children}
    </div>
  );
}

function Param({ name, value, hint, accent }: { name: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <div className="flex gap-3 border-b border-line py-2 last:border-b-0">
      <span className={`w-5 shrink-0 font-mono text-[13px] font-medium ${accent ? "text-broken" : "text-ink"}`}>{name}</span>
      <div className="min-w-0">
        <div className={`break-all font-mono text-[12px] ${accent ? "text-broken" : "text-ink-2"}`}>{value}</div>
        {hint ? <div className="mt-0.5 text-[11.5px] text-ink-3">{hint}</div> : null}
      </div>
    </div>
  );
}

function TxRow({ label, hash, ts, accent }: { label: string; hash: string; ts?: number; accent?: boolean }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className={accent ? "font-medium text-broken" : "text-ink"}>{label}</span>
      <span className="flex shrink-0 items-center gap-3">
        {ts ? <span className="hidden font-mono text-[11.5px] text-ink-3 sm:inline">{clock(ts)}</span> : null}
        <ExtLink href={hashscan.tx(hash)} mono>
          {hash.slice(0, 10)}
        </ExtLink>
      </span>
    </li>
  );
}

function snippet(r: LadderRung): string {
  const check = r.k
    ? `k = ${r.k}\nassert mul(k, G) == Q   # the revealed key opens the rung`
    : `assert mul(n, G) is None  # G has prime order n\n# Find k with mul(k, G) == Q to claim the bounty.`;
  return `# python3, no dependencies
p = ${r.p}
n = ${r.n}
b = ${r.b}
G = (${r.gx}, ${r.gy})
Q = (${r.qx}, ${r.qy})

def add(P, R):
    if P is None: return R
    if R is None: return P
    if P[0] == R[0] and (P[1] + R[1]) % p == 0: return None
    if P == R: l = 3 * P[0] * P[0] * pow(2 * P[1], -1, p) % p
    else: l = (R[1] - P[1]) * pow(R[0] - P[0], -1, p) % p
    x = (l * l - P[0] - R[0]) % p
    return (x, (l * (P[0] - x) - P[1]) % p)

def mul(k, P):
    out = None
    while k:
        if k & 1: out = add(out, P)
        P, k = add(P, P), k >> 1
    return out

for X, Y in (G, Q): assert (Y * Y - X ** 3 - b) % p == 0  # both on the curve
${check}`;
}
