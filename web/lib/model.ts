/**
 * Breakpoint calibration model (shared by the underwriter agent and the web app).
 * Pure TypeScript, no dependencies.
 *
 * In two sentences: a rung of group order n costs about sqrt(pi*n/4) group operations
 * to break with generic Pollard rho, so we compare that to what a public attacker with
 * a stated compute budget can do in 30 days to get a fall probability. A solve that
 * needed far fewer operations than that generic cost (anomalyIndex, in bits) would be
 * evidence of an algorithmic shortcut; a solve on schedule is evidence of compute only.
 *
 * These are small test curves with the same equation shape as real curves. Nothing here
 * says anything about secp256k1 itself being weak. Break Cover is a testnet parametric
 * quote, not insurance.
 */

export const MODEL_NAME = "breakpoint-generic-rho";
export const MODEL_VERSION = "1.0.0";

/**
 * PUBLIC COMPUTE ASSUMPTION (explicit and adjustable).
 * A public attacker sustains 2^30 group operations per second (~1.07e9/s: one high-end
 * GPU running optimized Pollard rho) and points all of it at one rung for the whole
 * 30-day window (2^30 * 2.59e6 s ~= 2^51.3 operations). Shortcut evidence (anomalyIndex) multiplies that effective budget
 * by 2^anomalyIndex.
 */
export const ATTACKER_OPS_PER_SEC_LOG2 = 30;
export const COVER_WINDOW_SECONDS = 30 * 24 * 3600;
/** Underwriter margin on top of the fair probability. */
export const PREMIUM_MARGIN = 0.2;
/** Reprice when a solve used this many bits less work than generic rho predicts. */
export const ANOMALY_THRESHOLD_BITS = 4;

export type RungStatus = "open" | "solved";

export interface RungInput {
  rungId: number;
  bits: number;
  b: number;
  shape?: string;
  n: string | bigint; // group order (decimal string or bigint)
  bountyTinybar: string | bigint | number;
  openedAt?: number; // unix seconds
  solvedAt?: number; // unix seconds, 0 when open
  solver?: string; // 0x0 when open
  /** Operations the solver says it used. Self-reported, never verified on-chain. */
  solverOps?: number | null;
  solverOpsSource?: "self-reported" | "assumed-generic";
}

export interface RungAssessment {
  rungId: number;
  bits: number;
  b: number;
  shape: string;
  status: RungStatus;
  bountyTinybar: string;
  expectedOps: number;
  expectedWorkBits: number;
  observedWorkBits: number | null;
  observedSource: "self-reported" | "assumed-generic" | null;
  shortcutBits: number | null; // expected - observed, solved rungs only
  secondsOpen: number | null;
  solver: string | null;
  solvedAt: number | null;
  fallProb30d: number; // 1 for solved rungs
}

export interface Quote {
  rungId: number;
  bits: number;
  shape: string;
  fallProb30d: number;
  /** HBAR premium for 1 HBAR of parametric Break Cover over 30 days. */
  premiumPerHbar: number;
}

export interface LadderAssessment {
  model: { name: string; version: string; attackerOpsPerSecLog2: number; windowSeconds: number; margin: number; anomalyThresholdBits: number };
  rungs: RungAssessment[];
  frontierBits: number; // largest solved rung, 0 if none
  anomalyIndex: number; // max(expected - observed) over solved rungs, >= 0
  anomalyAboveThreshold: boolean;
  quotes: Quote[]; // open rungs only
  solvedCount: number;
  openCount: number;
}

/** log2 of a positive bigint (or decimal string), accurate to ~1e-15 relative. */
export function log2Big(x: bigint | string): number {
  const v = typeof x === "bigint" ? x : BigInt(x);
  if (v <= BigInt(0)) return -Infinity;
  const bitLen = v.toString(2).length;
  if (bitLen <= 53) return Math.log2(Number(v));
  const shift = bitLen - 53;
  const top = Number(v >> BigInt(shift));
  return Math.log2(top) + shift;
}

/** Expected generic Pollard-rho cost in bits: log2(sqrt(pi*n/4)). */
export function expectedWorkBits(n: bigint | string): number {
  return 0.5 * (Math.log2(Math.PI / 4) + log2Big(n));
}

export function expectedOps(n: bigint | string): number {
  return Math.pow(2, expectedWorkBits(n));
}

/**
 * Probability a rho attack finishes within W operations when the expected cost is E.
 * Rho's running time is close to a Rayleigh distribution with mean E:
 *   P(T <= W) = 1 - exp(-(pi/4) * (W/E)^2)
 * Computed in log space so tiny probabilities do not underflow to a wrong 0 too early.
 */
export function fallProbability(expectedBits: number, budgetBits: number): number {
  const ratioLog2 = 2 * (budgetBits - expectedBits); // log2((W/E)^2)
  if (ratioLog2 > 10) return 1;
  const x = (Math.PI / 4) * Math.pow(2, ratioLog2);
  return -Math.expm1(-x);
}

export function attackerBudgetBits(anomalyIndex = 0): number {
  return ATTACKER_OPS_PER_SEC_LOG2 + Math.log2(COVER_WINDOW_SECONDS) + Math.max(0, anomalyIndex);
}

export function premiumPerHbar(prob: number, margin = PREMIUM_MARGIN): number {
  return Math.min(1, prob * (1 + margin));
}

const ZERO_ADDR = /^0x0{40}$/i;

export function assessLadder(inputs: RungInput[], nowSec = Math.floor(Date.now() / 1000)): LadderAssessment {
  const rungs: RungAssessment[] = inputs.map((r) => {
    const solved = !!r.solvedAt && r.solvedAt > 0 && !!r.solver && !ZERO_ADDR.test(r.solver);
    const eBits = expectedWorkBits(r.n);
    let observedWorkBits: number | null = null;
    let observedSource: RungAssessment["observedSource"] = null;
    if (solved) {
      if (r.solverOps && r.solverOps > 0) {
        observedWorkBits = Math.log2(r.solverOps);
        observedSource = "self-reported";
      } else {
        observedWorkBits = eBits; // unknown: assume the solver did generic work
        observedSource = "assumed-generic";
      }
    }
    return {
      rungId: r.rungId,
      bits: r.bits,
      b: r.b,
      shape: r.shape ?? shapeOf(r.b),
      status: solved ? "solved" : "open",
      bountyTinybar: String(r.bountyTinybar),
      expectedOps: Math.pow(2, eBits),
      expectedWorkBits: round(eBits, 3),
      observedWorkBits: observedWorkBits === null ? null : round(observedWorkBits, 3),
      observedSource,
      shortcutBits: observedWorkBits === null ? null : round(eBits - observedWorkBits, 3),
      secondsOpen: r.openedAt ? (solved ? (r.solvedAt as number) : nowSec) - r.openedAt : null,
      solver: solved ? (r.solver as string) : null,
      solvedAt: solved ? (r.solvedAt as number) : null,
      fallProb30d: solved ? 1 : 0,
    };
  });

  const solvedRungs = rungs.filter((r) => r.status === "solved");
  const frontierBits = solvedRungs.reduce((m, r) => Math.max(m, r.bits), 0);
  const anomalyIndex = round(Math.max(0, ...solvedRungs.map((r) => r.shortcutBits ?? 0)), 3);
  const budget = attackerBudgetBits(anomalyIndex);

  const quotes: Quote[] = [];
  for (const r of rungs) {
    if (r.status !== "open") continue;
    const p = fallProbability(r.expectedWorkBits, budget);
    r.fallProb30d = sig(p);
    quotes.push({ rungId: r.rungId, bits: r.bits, shape: r.shape, fallProb30d: sig(p), premiumPerHbar: sig(premiumPerHbar(p)) });
  }

  return {
    model: {
      name: MODEL_NAME,
      version: MODEL_VERSION,
      attackerOpsPerSecLog2: ATTACKER_OPS_PER_SEC_LOG2,
      windowSeconds: COVER_WINDOW_SECONDS,
      margin: PREMIUM_MARGIN,
      anomalyThresholdBits: ANOMALY_THRESHOLD_BITS,
    },
    rungs,
    frontierBits,
    anomalyIndex,
    anomalyAboveThreshold: anomalyIndex > ANOMALY_THRESHOLD_BITS,
    quotes,
    solvedCount: solvedRungs.length,
    openCount: rungs.length - solvedRungs.length,
  };
}

/** The real secp256k1 shown as a symbolic top rung (not on-chain, no bounty). */
export const SECP256K1_N = "115792089237316195423570985008687907852837564279074904382605163141518161494337";
export function secp256k1Symbolic() {
  const eBits = expectedWorkBits(SECP256K1_N);
  const budget = attackerBudgetBits(0);
  // log2 of the fall probability, since the number itself underflows: P ~ (pi/4)(W/E)^2
  const log2Prob = Math.log2(Math.PI / 4) + 2 * (budget - eBits);
  return { name: "secp256k1 (real, symbolic, not on-chain)", expectedWorkBits: round(eBits, 3), log2FallProb30d: round(log2Prob, 1) };
}

export function shapeOf(b: number): string {
  if (b === 7) return "secp256k1-shaped";
  if (b === 3) return "BN254-shaped";
  if (b === 4) return "BLS12-381-shaped";
  return `b=${b}`;
}

/** Deterministic JSON: sorted object keys, bigint as decimal string, no whitespace. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortDeep(value));
}
function sortDeep(v: unknown): unknown {
  if (typeof v === "bigint") return v.toString();
  if (Array.isArray(v)) return v.map(sortDeep);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v as object).sort()) {
      const x = (v as Record<string, unknown>)[k];
      if (x !== undefined) out[k] = sortDeep(x);
    }
    return out;
  }
  return v;
}

function round(x: number, d: number): number {
  const f = Math.pow(10, d);
  return Math.round(x * f) / f;
}
function sig(x: number): number {
  return x === 0 ? 0 : Number(x.toPrecision(4));
}
