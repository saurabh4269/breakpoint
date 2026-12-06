"use client";

import { Cpu, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { LadderRung } from "@/lib/ladder";
import { ATTACKER_OPS_PER_SEC_LOG2, expectedWorkBits } from "@/lib/model";

// Runs a real discrete-log attack on this rung inside the visitor's browser (a Web Worker, plain BigInt).
// Small rungs (p < 2^53) are solved with baby-step giant-step and the key is checked against Q.
// Larger rungs get a short benchmark of real group additions on their own curve, and the measured
// rate is turned into an estimate with the same sqrt(pi·n/4) model the underwriter uses.

const SOLVE_MAX_BITS = 44;
const BENCH_MS = 1500;

const WORKER_SRC = `
let stop = false;
self.onmessage = (e) => {
  const d = e.data;
  if (d.type === "stop") { stop = true; return; }
  stop = false;
  const P = BigInt(d.p), N = BigInt(d.n), B = BigInt(d.b);
  const G = [BigInt(d.gx), BigInt(d.gy)], Q = [BigInt(d.qx), BigInt(d.qy)];
  const md = (a) => { a %= P; return a < 0n ? a + P : a; };
  const inv = (a) => { let t = 0n, nt = 1n, r = P, nr = md(a); while (nr) { const q = r / nr; [t, nt] = [nt, t - q * nt]; [r, nr] = [nr, r - q * nr]; } return md(t); };
  let ops = 0;
  const add = (A, C) => {
    ops++;
    if (!A) return C; if (!C) return A;
    let l;
    if (A[0] === C[0]) { if (md(A[1] + C[1]) === 0n) return null; l = md(3n * A[0] * A[0] * inv(2n * A[1])); }
    else l = md((C[1] - A[1]) * inv(C[0] - A[0]));
    const x = md(l * l - A[0] - C[0]);
    return [x, md(l * (A[0] - x) - A[1])];
  };
  const neg = (A) => A && [A[0], md(-A[1])];
  const mul = (k, A) => { let out = null; k = ((k % N) + N) % N; while (k > 0n) { if (k & 1n) out = add(out, A); A = add(A, A); k >>= 1n; } return out; };
  const onCurve = (A) => md(A[1] * A[1] - A[0] * A[0] * A[0] - B) === 0n;
  if (!onCurve(G) || !onCurve(Q)) { self.postMessage({ type: "error", msg: "G or Q is not on the curve" }); return; }
  const t0 = performance.now();
  if (d.type === "bench") {
    let R = G;
    while (performance.now() - t0 < d.ms && !stop) { for (let i = 0; i < 512; i++) R = add(R, G); }
    const s = (performance.now() - t0) / 1000;
    self.postMessage({ type: "bench", ops, seconds: s });
    return;
  }
  // Baby-step giant-step: k = i*m + j.
  // Baby table capped at 2^20 entries to keep memory small; giant steps cover the rest.
  const m = BigInt(Math.min(Math.ceil(Math.sqrt(Number(N))), 1 << 20));
  const giants = (N + m - 1n) / m;
  const total = Number(m + giants);
  const table = new Map();
  let R = null;
  for (let j = 1n; j <= m; j++) {
    R = add(R, G);
    if (!table.has(Number(R[0]))) table.set(Number(R[0]), j);
    if ((j & 16383n) === 0n) {
      if (stop) return;
      self.postMessage({ type: "progress", phase: "baby", done: Number(j), total, ops, seconds: (performance.now() - t0) / 1000 });
    }
  }
  const step = neg(mul(m, G));
  let S = Q;
  for (let i = 0n; i <= giants; i++) {
    if (!S) { finish(i * m); return; }
    const j = table.get(Number(S[0]));
    if (j !== undefined) {
      for (const k of [i * m + j, i * m - j]) { const T = mul(k, G); if (T && T[0] === Q[0] && T[1] === Q[1]) { finish(((k % N) + N) % N); return; } }
    }
    S = add(S, step);
    if ((i & 16383n) === 0n) {
      if (stop) return;
      self.postMessage({ type: "progress", phase: "giant", done: Number(m + i), total, ops, seconds: (performance.now() - t0) / 1000 });
    }
  }
  self.postMessage({ type: "error", msg: "no key found" });
  function finish(k) {
    const seconds = (performance.now() - t0) / 1000;
    const searchOps = ops;
    const T = mul(k, G);
    const ok = !!T && T[0] === Q[0] && T[1] === Q[1];
    self.postMessage({ type: "solved", k: k.toString(), ok, ops: searchOps, seconds });
  }
};`;

type State =
  | { s: "idle" }
  | { s: "running"; done: number; total: number; ops: number; seconds: number }
  | { s: "solved"; k: string; ok: boolean; ops: number; seconds: number }
  | { s: "bench"; rate: number }
  | { s: "error"; msg: string };

const SECP256K1_N = "115792089237316195423570985008687907852837564279074904382605163141518161494337";
const AGE_OF_UNIVERSE_YEARS = 1.38e10;
const YEAR = 365.25 * 24 * 3600;

export function humanSeconds(log2s: number): string {
  if (log2s < Math.log2(1)) return "under a second";
  const s = 2 ** log2s;
  if (log2s < Math.log2(120)) return `${s.toFixed(0)} seconds`;
  if (log2s < Math.log2(7200)) return `${(s / 60).toFixed(0)} minutes`;
  if (log2s < Math.log2(2 * 86400)) return `${(s / 3600).toFixed(1)} hours`;
  if (log2s < Math.log2(2 * YEAR)) return `${(s / 86400).toFixed(0)} days`;
  const years = log2s - Math.log2(YEAR);
  if (years < Math.log2(1e6)) return `${Math.round(2 ** years).toLocaleString("en-US")} years`;
  const exp = years * Math.LOG10E * Math.LN2;
  return `10^${exp.toFixed(0)} years`;
}

export function BrowserBreak({ rung }: { rung: LadderRung }) {
  const [st, setSt] = useState<State>({ s: "idle" });
  const workerRef = useRef<Worker | null>(null);
  const canSolve = rung.bits <= SOLVE_MAX_BITS && Number(rung.p) < 2 ** 53;

  useEffect(() => () => workerRef.current?.terminate(), []);

  function start() {
    workerRef.current?.terminate();
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: "text/javascript" }));
    const w = new Worker(url);
    URL.revokeObjectURL(url);
    workerRef.current = w;
    setSt(canSolve ? { s: "running", done: 0, total: 1, ops: 0, seconds: 0 } : { s: "running", done: 0, total: 1, ops: 0, seconds: 0 });
    w.onmessage = (e) => {
      const d = e.data;
      if (d.type === "progress") setSt({ s: "running", done: d.done, total: d.total, ops: d.ops, seconds: d.seconds });
      else if (d.type === "solved") { setSt({ s: "solved", k: d.k, ok: d.ok, ops: d.ops, seconds: d.seconds }); w.terminate(); }
      else if (d.type === "bench") { setSt({ s: "bench", rate: d.ops / d.seconds }); w.terminate(); }
      else if (d.type === "error") { setSt({ s: "error", msg: d.msg }); w.terminate(); }
    };
    w.onerror = () => setSt({ s: "error", msg: "the worker failed in this browser" });
    w.postMessage({ type: canSolve ? "solve" : "bench", ms: BENCH_MS, p: rung.p, n: rung.n, b: rung.b, gx: rung.gx, gy: rung.gy, qx: rung.qx, qy: rung.qy });
  }

  function cancel() {
    workerRef.current?.terminate();
    workerRef.current = null;
    setSt({ s: "idle" });
  }

  const rate = st.s === "solved" ? st.ops / Math.max(st.seconds, 1e-3) : st.s === "bench" ? st.rate : st.s === "running" && st.seconds > 0.5 ? st.ops / st.seconds : null;
  const est = (n: string) => (rate ? humanSeconds(expectedWorkBits(n) - Math.log2(rate)) : null);
  const matchesChain = st.s === "solved" && rung.k ? st.k === rung.k : null;

  return (
    <div className="rounded-xl border border-line bg-bg p-4">
      <p className="text-[13px] leading-relaxed text-ink-2">
        {canSolve
          ? "Run a real baby-step giant-step attack on this rung in your own browser. Nothing is sent anywhere. When it finds k, it checks k·G = Q."
          : "This rung is too big to solve in a browser. Measure how fast your browser adds points on this curve, and see how long the attack would take."}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {st.s === "running" ? (
          <button type="button" onClick={cancel} className="press inline-flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium text-ink hover:bg-sunken">
            <Square className="size-3.5" aria-hidden="true" /> Stop
          </button>
        ) : (
          <button type="button" onClick={start} className="press inline-flex h-9 items-center gap-2 rounded-lg bg-ink px-3 text-[13px] font-medium text-surface hover:opacity-90">
            {canSolve ? <Play className="size-3.5" aria-hidden="true" /> : <Cpu className="size-3.5" aria-hidden="true" />}
            {canSolve ? (st.s === "solved" ? "Break it again" : "Break this key") : st.s === "bench" ? "Measure again" : "Measure my browser"}
          </button>
        )}
        {st.s === "running" ? (
          <span className="tnum font-mono text-[12px] text-ink-3" aria-live="polite">
            {canSolve ? `${Math.min(100, Math.round((100 * st.done) / st.total))}% of the search space · ` : "measuring · "}
            {st.ops.toLocaleString("en-US")} point additions · {st.seconds.toFixed(1)} s
          </span>
        ) : null}
      </div>

      {st.s === "running" && canSolve ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sunken">
          <div className="h-full rounded-full bg-ink transition-[width] duration-200" style={{ width: `${Math.min(100, (100 * st.done) / st.total)}%` }} />
        </div>
      ) : null}

      {st.s === "solved" ? (
        <div className="mt-4 space-y-1.5 font-mono text-[12px]" aria-live="polite">
          <div className={st.ok ? "text-broken" : "text-ink"}>k = {st.k}</div>
          <div className="text-ink-2">{st.ok ? "k·G = Q, checked in your browser" : "k·G does not equal Q"}</div>
          {matchesChain !== null ? <div className="text-ink-2">{matchesChain ? "Same k the solver revealed on-chain" : "Differs from the on-chain k"}</div> : null}
          <div className="text-ink-3">
            {st.ops.toLocaleString("en-US")} point additions in {st.seconds.toFixed(1)} s
          </div>
        </div>
      ) : null}

      {st.s === "error" ? <p className="mt-3 text-[12.5px] text-ink-2">Could not run: {st.msg}.</p> : null}

      {rate && st.s !== "running" ? (
        <div className="mt-4 border-t border-line pt-3">
          <div className="text-[12px] text-ink-3">
            Your browser: <span className="tnum font-mono text-ink">{Math.round(rate).toLocaleString("en-US")}</span> point additions per second (2^{Math.log2(rate).toFixed(1)}). At that rate, generic rho would need about:
          </div>
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 font-mono text-[12px]">
            <dt className="text-ink-2">this {rung.bits}-bit rung</dt>
            <dd className="text-right text-ink">{est(rung.n)}</dd>
            <dt className="text-ink-2">the 128-bit rung</dt>
            <dd className="text-right text-ink">{humanSeconds(64 + 0.5 * Math.log2(Math.PI / 4) - Math.log2(rate))}</dd>
            <dt className="text-ink-2">real secp256k1</dt>
            <dd className="text-right text-ink">{est(SECP256K1_N)}</dd>
          </dl>
          <p className="mt-2 text-[11.5px] leading-relaxed text-ink-3">
            For scale: the universe is about {AGE_OF_UNIVERSE_YEARS.toExponential(2).replace("e+", " × 10^")} years old. The underwriter prices cover against an attacker at 2^{ATTACKER_OPS_PER_SEC_LOG2} additions per second, about {Math.round(2 ** ATTACKER_OPS_PER_SEC_LOG2 / rate).toLocaleString("en-US")} times your browser. A rung falling far faster than this is the signal.
          </p>
        </div>
      ) : null}
    </div>
  );
}
