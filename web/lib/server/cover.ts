// Break Cover pricing, guardrails and EIP-712 quote signing. Shared by POST /api/cover/quote and
// agents/underwriter/cover.ts (one source of truth). Server-only: signs with the underwriter key.
//
// Price: P(fall within tenor) from the generic-rho model, with the attacker budget scaled to the tenor
// and multiplied by 2^anomalyIndex (ladder evidence only; headlines never move it). Premium =
// max(minimum, payout * P * (1 + margin)). Guardrails refuse anything the pool should not write.
import { createPublicClient, hashTypedData, http, isAddress, keccak256, toHex, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { ATTACKER_OPS_PER_SEC_LOG2, PREMIUM_MARGIN, assessLadder, expectedWorkBits, fallProbability } from "../model";
import { HASHIO_RPC, hederaTestnet } from "../config";
import { readLadderServer } from "./ladder";
import { underwriterKey } from "./env";
import coverJson from "../generated/cover.json";

const TINYBAR_PER_HBAR = 100_000_000;
export const COVER = coverJson as unknown as { contract: Address; chainId: number; eip712: { name: string; version: string; chainId: number; verifyingContract: Address } };

export const GUARDRAILS = {
  maxFallProb: 0.5,
  maxPayoutHbar: 1,
  maxExposureHbar: 3,
  minTenorHours: 1,
  maxTenorHours: 168,
  minPremiumHbar: 0.01,
  margin: PREMIUM_MARGIN,
  quoteValidSeconds: 600,
} as const;

export const COVER_ABI = [
  { type: "function", name: "locked", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "freeCollateral", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "premiumsIn", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

export const QUOTE_TYPES = {
  Quote: [
    { name: "rungId", type: "uint256" },
    { name: "payout", type: "uint256" },
    { name: "premium", type: "uint256" },
    { name: "expiry", type: "uint64" },
    { name: "buyer", type: "address" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint64" },
  ],
} as const;

export const TRIGGER_RULE = "Pays the holder iff Ladder.getRung(rungId).solvedAt != 0 and solvedAt <= expiry (read on-chain, no oracle, no human).";

/** P(a generic attacker with the public compute budget breaks a rung of order n within tenorSeconds). */
export function fallProbWithin(n: string | bigint, tenorSeconds: number, anomalyIndex = 0): { p: number; expectedBits: number; budgetBits: number } {
  const expectedBits = expectedWorkBits(n);
  const budgetBits = ATTACKER_OPS_PER_SEC_LOG2 + Math.log2(Math.max(1, tenorSeconds)) + Math.max(0, anomalyIndex);
  return { p: fallProbability(expectedBits, budgetBits), expectedBits, budgetBits };
}

export function premiumTinybar(payoutTinybar: number, p: number): number {
  const fair = payoutTinybar * p * (1 + GUARDRAILS.margin);
  return Math.ceil(Math.max(GUARDRAILS.minPremiumHbar * TINYBAR_PER_HBAR, fair));
}

export interface QuoteRequest { rungId: number; payoutHbar: number; tenorHours: number; buyer: string }

export interface GuardrailCheck { name: string; ok: boolean; detail: string }

const client = createPublicClient({ chain: hederaTestnet, transport: http(HASHIO_RPC, { retryCount: 2 }) });

async function poolState() {
  const [locked, free, premiumsIn] = await Promise.all(
    (["locked", "freeCollateral", "premiumsIn"] as const).map((fn) => client.readContract({ address: COVER.contract, abi: COVER_ABI, functionName: fn }) as Promise<bigint>),
  );
  return { lockedTinybar: Number(locked), freeTinybar: Number(free), premiumsInTinybar: Number(premiumsIn) };
}

const sig4 = (x: number) => (x === 0 ? 0 : Number(x.toPrecision(4)));

export async function makeQuote(req: QuoteRequest, nowSec = Math.floor(Date.now() / 1000)) {
  const rungId = Math.floor(Number(req.rungId));
  const payoutHbar = Number(req.payoutHbar);
  const tenorHours = Number(req.tenorHours);
  const buyer = String(req.buyer ?? "");
  const checks: GuardrailCheck[] = [];
  const refuse = (reason: string, extra: Record<string, unknown> = {}) => ({ accepted: false as const, reason, checks, request: { rungId, payoutHbar, tenorHours, buyer }, guardrails: GUARDRAILS, triggerRule: TRIGGER_RULE, contract: COVER.contract, ...extra });

  if (!isAddress(buyer)) return refuse("buyer must be a 0x EVM address (the wallet that will call buy)");
  if (!Number.isFinite(payoutHbar) || payoutHbar <= 0) return refuse("payoutHbar must be a positive number");
  if (!Number.isFinite(tenorHours)) return refuse("tenorHours must be a number");

  const [ladder, pool] = await Promise.all([readLadderServer(), poolState()]);
  const assessment = assessLadder(ladder.rungs, ladder.readAt);
  const rung = ladder.rungs.find((r) => r.rungId === rungId);
  const ra = assessment.rungs.find((r) => r.rungId === rungId);
  if (!rung || !ra) return refuse(`rung ${rungId} does not exist (0 to ${ladder.rungs.length - 1})`);

  const tenorSeconds = Math.round(tenorHours * 3600);
  const payoutTinybar = Math.round(payoutHbar * TINYBAR_PER_HBAR);
  const { p, expectedBits, budgetBits } = fallProbWithin(rung.n, tenorSeconds, assessment.anomalyIndex);
  const pricing = {
    rungBits: rung.bits, shape: rung.shape, expectedWorkBits: Number(expectedBits.toFixed(3)), attackerBudgetBits: Number(budgetBits.toFixed(3)),
    anomalyIndex: assessment.anomalyIndex, fallProbWithinTenor: sig4(p),
    rule: "P = 1 - exp(-(pi/4)(W/E)^2), W = 2^30 ops/s * tenor * 2^anomalyIndex, E = sqrt(pi*n/4). Only verified ladder solves move anomalyIndex; headlines never do.",
  };

  checks.push({ name: "rung open", ok: ra.status === "open", detail: ra.status === "open" ? "not solved on-chain" : "already solved on-chain" });
  checks.push({ name: "tenor", ok: tenorHours >= GUARDRAILS.minTenorHours && tenorHours <= GUARDRAILS.maxTenorHours, detail: `${tenorHours} h (allowed ${GUARDRAILS.minTenorHours} to ${GUARDRAILS.maxTenorHours} h)` });
  checks.push({ name: "max payout", ok: payoutHbar <= GUARDRAILS.maxPayoutHbar, detail: `${payoutHbar} HBAR (max ${GUARDRAILS.maxPayoutHbar} HBAR per policy)` });
  checks.push({ name: "insurable", ok: p <= GUARDRAILS.maxFallProb, detail: `P(fall within tenor) = ${sig4(p)} (max ${GUARDRAILS.maxFallProb})` });
  const exposureAfter = (pool.lockedTinybar + payoutTinybar) / TINYBAR_PER_HBAR;
  checks.push({ name: "total exposure", ok: exposureAfter <= GUARDRAILS.maxExposureHbar, detail: `${(pool.lockedTinybar / TINYBAR_PER_HBAR).toFixed(2)} HBAR open + ${payoutHbar} = ${exposureAfter.toFixed(2)} HBAR (max ${GUARDRAILS.maxExposureHbar} HBAR)` });
  checks.push({ name: "collateral", ok: pool.freeTinybar >= payoutTinybar, detail: `${(pool.freeTinybar / TINYBAR_PER_HBAR).toFixed(2)} HBAR free in the contract` });

  const failed = checks.find((c) => !c.ok);
  if (failed) {
    const reason = failed.name === "insurable"
      ? `uninsurable: generic compute will break a ${rung.bits}-bit rung within ${tenorHours} h with probability ${sig4(p)}. That is not a shortcut signal, so there is nothing to cover.`
      : failed.name === "rung open" ? `rung ${rungId} is already solved on-chain; cover is only written on open rungs`
      : `guardrail "${failed.name}" failed: ${failed.detail}`;
    return refuse(reason, { pricing, pool });
  }

  const key = underwriterKey();
  if (!key) return refuse("underwriter key not configured on this server", { pricing, pool });
  const account = privateKeyToAccount(key);
  const premium = premiumTinybar(payoutTinybar, p);
  const nonce = BigInt(keccak256(toHex(`${buyer}:${rungId}:${nowSec}:${Math.random()}:${Math.random()}`)));
  const message = {
    rungId: BigInt(rungId), payout: BigInt(payoutTinybar), premium: BigInt(premium),
    expiry: BigInt(nowSec + tenorSeconds), buyer: buyer as Address, nonce, deadline: BigInt(nowSec + GUARDRAILS.quoteValidSeconds),
  };
  const domain = COVER.eip712;
  const signature: Hex = await account.signTypedData({ domain, types: QUOTE_TYPES, primaryType: "Quote", message });
  const quoteHash = hashTypedData({ domain, types: QUOTE_TYPES, primaryType: "Quote", message });
  return {
    accepted: true as const,
    quote: Object.fromEntries(Object.entries(message).map(([k, v]) => [k, typeof v === "bigint" ? v.toString() : v])) as Record<keyof typeof message, string>,
    signature, quoteHash, signer: account.address, eip712: { domain, types: QUOTE_TYPES, primaryType: "Quote" },
    premiumHbar: premium / TINYBAR_PER_HBAR, payoutHbar, tenorHours, expiresAt: new Date((nowSec + tenorSeconds) * 1000).toISOString(),
    pricing, pool, checks, guardrails: GUARDRAILS, triggerRule: TRIGGER_RULE, contract: COVER.contract,
    howToBuy: "Call BreakCover.buy(quote, signature) from the buyer address with value = premium (JSON-RPC value in weibar = tinybar * 1e10) before the deadline.",
  };
}
