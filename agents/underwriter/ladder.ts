// Read ladder state from the Ladder contract on Hedera testnet (Hashio JSON-RPC, chainId 296).
import { createPublicClient, defineChain, http, keccak256, toHex } from "viem";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REPO, RPC, readJson } from "./env.ts";
import { LADDER_ABI } from "./abi.ts";
import { canonicalJson, shapeOf, type RungInput } from "./model.ts";

export const hederaTestnet = defineChain({
  id: 296, name: "Hedera Testnet", nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } }, blockExplorers: { default: { name: "HashScan", url: "https://hashscan.io/testnet" } },
});
export const publicClient = createPublicClient({ chain: hederaTestnet, transport: http(RPC, { retryCount: 3 }) });

export interface Deployment { address: `0x${string}`; chainId: number; deployTx?: string; rungs: { rungId: number; bits: number; b: number; shape?: string; n: string }[] }
export function deployment(): Deployment | null { return readJson<Deployment>("contracts/deployments/hedera-testnet.json"); }
export function ladderAbi(): any { const a = readJson<any>("contracts/abi/Ladder.json"); return a ? (Array.isArray(a) ? a : a.abi) : LADDER_ABI; }

/** Self-reported solver op counts from solver/runs.jsonl (if the solvers wrote it). */
export function solverOps(): Map<number, number> {
  const m = new Map<number, number>();
  const p = join(REPO, "solver/runs.jsonl");
  if (!existsSync(p)) return m;
  for (const line of readFileSync(p, "utf8").split("\n")) {
    try {
      const j = JSON.parse(line);
      const id = j.rungId ?? j.rung; const ops = j.ops ?? j.solverOps;
      if (id !== undefined && ops && (j.event === undefined || /solv|reveal|done|found/i.test(String(j.event)))) m.set(Number(id), Number(ops));
    } catch {}
  }
  return m;
}

export interface LadderState {
  deployed: boolean; address?: `0x${string}`; rungs: (RungInput & { k?: string; p?: string })[]; stateHash: `0x${string}` | null; readAt: number;
}

export async function readLadder(): Promise<LadderState> {
  const dep = deployment();
  const readAt = Math.floor(Date.now() / 1000);
  if (!dep?.address) return { deployed: false, rungs: [], stateHash: null, readAt };
  const abi = ladderAbi();
  const count = Number(await publicClient.readContract({ address: dep.address, abi, functionName: "rungCount" }));
  const ops = solverOps();
  const rungs = [];
  for (let i = 0; i < count; i++) {
    const r: any = await publicClient.readContract({ address: dep.address, abi, functionName: "getRung", args: [BigInt(i)] });
    const meta = dep.rungs?.find((x) => Number(x.rungId) === i);
    const n = BigInt(r.n); const b = Number(r.b);
    const solvedAt = Number(r.solvedAt);
    rungs.push({
      rungId: i, bits: meta?.bits ?? BigInt(r.p).toString(2).length, b, shape: meta?.shape ?? shapeOf(b),
      n: n.toString(), p: BigInt(r.p).toString(), bountyTinybar: BigInt(r.bounty).toString(),
      openedAt: Number(r.openedAt), solvedAt, solver: r.solver, k: solvedAt ? BigInt(r.k).toString() : undefined,
      solverOps: ops.get(i) ?? null, solverOpsSource: ops.has(i) ? ("self-reported" as const) : ("assumed-generic" as const),
    });
  }
  const stateHash = keccak256(toHex(canonicalJson(rungs.map((r) => ({ id: r.rungId, solver: r.solver, solvedAt: r.solvedAt, bounty: r.bountyTinybar })))));
  return { deployed: true, address: dep.address, rungs, stateHash, readAt };
}

/** Solved events (for tx hashes), via the mirror node logs API. */
export async function solvedEvents(address: string) {
  const { MIRROR } = await import("./env.ts");
  const res = await fetch(`${MIRROR}/contracts/${address}/results/logs?order=asc&limit=100`);
  if (!res.ok) return [];
  const j: any = await res.json();
  const SOLVED = keccak256(toHex("Solved(uint256,address,uint256,uint256,uint64)"));
  return (j.logs ?? []).filter((l: any) => l.topics?.[0] === SOLVED).map((l: any) => ({
    rungId: Number(BigInt(l.topics[1])), solver: "0x" + l.topics[2].slice(26), txHash: l.transaction_hash, timestamp: l.timestamp,
  }));
}
