"use client";

import { verifyMessage, type Hex } from "viem";
import { getJson, usePoll } from "./use-poll";

/** The public fields of a signed pricing report, as published to HCS. */
export interface PublicReport {
  decision?: string;
  reason?: string;
  stateHash?: string;
  reportHash?: Hex;
  signer?: Hex;
  signature?: Hex;
  ts?: string;
  sequence?: string | number;
  topicId?: string;
  txId?: string;
  hashscan?: string;
}

type Raw = Record<string, unknown>;

function normalize(r: Raw): PublicReport {
  const hcs = (r.hcs as Raw | undefined) ?? {};
  const ladder = (r.ladder as Raw | undefined) ?? {};
  const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? (v as string) : undefined);
  return {
    decision: str(r.decision),
    reason: str(r.reason),
    stateHash: str(r.stateHash) ?? str(ladder.stateHash),
    reportHash: str(r.reportHash) as Hex | undefined,
    signer: str(r.signer) as Hex | undefined,
    signature: str(r.signature) as Hex | undefined,
    ts: str(r.ts) ?? str(r.consensusTimestamp),
    sequence: str(r.sequence) ?? str(r.sequenceNumber) ?? str(hcs.sequence),
    topicId: str(r.topicId) ?? str(hcs.topicId),
    txId: str(r.txId) ?? str(hcs.txId),
    hashscan: str(r.hashscan) ?? str(hcs.hashscan),
  };
}

let inflight: { at: number; p: Promise<PublicReport[]> } | null = null;

/** Several panels poll reports; calls within 3 s share one request. */
export function fetchReports(): Promise<PublicReport[]> {
  if (!inflight || Date.now() - inflight.at > 3000) inflight = { at: Date.now(), p: loadReports() };
  return inflight.p;
}

async function loadReports(): Promise<PublicReport[]> {
  const body = await getJson<unknown>("/api/reports");
  const list = Array.isArray(body) ? body : ((body as Raw).reports as unknown[] | undefined) ?? [];
  return (list as Raw[]).map(normalize).sort((a, b) => order(b) - order(a));
}

function order(r: PublicReport): number {
  if (r.sequence !== undefined) return Number(r.sequence);
  return r.ts ? Date.parse(r.ts) || Number(r.ts) || 0 : 0;
}

export function useReports() {
  return usePoll(fetchReports, 15_000);
}

export function useLatestReport() {
  const all = useReports();
  return { ...all, data: all.data ? (all.data[0] ?? null) : undefined };
}

/** EIP-191 over the 32 raw bytes of reportHash (see agents/underwriter/report.ts HASH_RULE). */
export async function verifyReport(r: PublicReport): Promise<boolean> {
  if (!r.reportHash || !r.signer || !r.signature) return false;
  try {
    return await verifyMessage({ address: r.signer, message: { raw: r.reportHash }, signature: r.signature });
  } catch {
    return false;
  }
}
