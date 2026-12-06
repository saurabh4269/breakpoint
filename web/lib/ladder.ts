"use client";

import { createPublicClient, decodeEventLog, http, type Hex } from "viem";
import { deployment, hederaTestnet, ladderAbi, MIRROR } from "./config";
import { bitLength } from "./format";
import { shapeOf } from "./model";

export interface LadderRung {
  rungId: number;
  bits: number;
  b: number;
  shape: string;
  p: string;
  n: string;
  gx: string;
  gy: string;
  qx: string;
  qy: string;
  bountyTinybar: bigint;
  openedAt: number;
  solvedAt: number;
  solver: string | null;
  k: string | null;
  cofactor: number;
  addTx?: string;
}

export type LadderEventName = "RungAdded" | "Funded" | "Committed" | "Solved";

export interface LadderEvent {
  name: LadderEventName;
  rungId: number;
  txHash: string;
  ts: number;
  args: Record<string, unknown>;
}

const ZERO = /^0x0{40}$/i;

export const ladderClient = createPublicClient({ chain: hederaTestnet, transport: http() });

export async function readLadder(): Promise<LadderRung[]> {
  if (!deployment) return [];
  const address = deployment.address;
  const count = Number(await ladderClient.readContract({ address, abi: ladderAbi, functionName: "rungCount" }));
  const ids = Array.from({ length: count }, (_, i) => i);
  const rows = await Promise.all(
    ids.map((id) => ladderClient.readContract({ address, abi: ladderAbi, functionName: "getRung", args: [BigInt(id)] })),
  );
  return rows.map((r, i) => {
    const meta = deployment?.rungs.find((x) => x.rungId === i);
    const b = Number(r.b);
    const solved = r.solvedAt > BigInt(0) && !ZERO.test(r.solver);
    return {
      rungId: i,
      bits: meta?.bits ?? bitLength(r.p.toString()),
      b,
      shape: meta?.shape ?? shapeOf(b),
      p: r.p.toString(),
      n: r.n.toString(),
      gx: r.gx.toString(),
      gy: r.gy.toString(),
      qx: r.qx.toString(),
      qy: r.qy.toString(),
      bountyTinybar: r.bounty,
      openedAt: Number(r.openedAt),
      solvedAt: Number(r.solvedAt),
      solver: solved ? r.solver : null,
      k: solved ? r.k.toString() : null,
      cofactor: meta?.cofactor ?? 1,
      addTx: meta?.addTx,
    };
  });
}

interface MirrorLog {
  topics: string[];
  data: string;
  transaction_hash: string;
  timestamp: string;
}

export async function readLadderEvents(limit = 100): Promise<LadderEvent[]> {
  if (!deployment) return [];
  const res = await fetch(`${MIRROR}/contracts/${deployment.address}/results/logs?order=desc&limit=${limit}`);
  if (!res.ok) throw new Error(`mirror node ${res.status}`);
  const body = (await res.json()) as { logs?: MirrorLog[] };
  const out: LadderEvent[] = [];
  for (const log of body.logs ?? []) {
    try {
      const decoded = decodeEventLog({
        abi: ladderAbi,
        topics: log.topics.filter(Boolean) as [Hex, ...Hex[]],
        data: (log.data || "0x") as Hex,
      });
      const args = decoded.args as unknown as Record<string, unknown>;
      out.push({
        name: decoded.eventName,
        rungId: Number(args.rungId as bigint),
        txHash: log.transaction_hash,
        ts: Number(log.timestamp.split(".")[0]),
        args,
      });
    } catch {
      // Not a Ladder event we know: skip it.
    }
  }
  return out;
}
