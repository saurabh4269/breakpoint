// Server-side ladder read (Hashio JSON-RPC) + model assessment. No secrets.
import { createPublicClient, http, keccak256, toHex } from "viem";
import { deployment, hederaTestnet, ladderAbi, HASHIO_RPC } from "../config";
import { assessLadder, canonicalJson, secp256k1Symbolic, shapeOf, type RungInput } from "../model";

const client = createPublicClient({ chain: hederaTestnet, transport: http(HASHIO_RPC, { retryCount: 2 }) });

export async function readLadderServer() {
  const readAt = Math.floor(Date.now() / 1000);
  if (!deployment?.address) return { deployed: false as const, address: null, rungs: [] as RungInput[], stateHash: null, readAt };
  const count = Number(await client.readContract({ address: deployment.address, abi: ladderAbi, functionName: "rungCount" }));
  const rungs = await Promise.all(Array.from({ length: count }, async (_, i) => {
    const r: any = await client.readContract({ address: deployment!.address, abi: ladderAbi, functionName: "getRung", args: [BigInt(i)] });
    const meta = deployment!.rungs?.find((x) => Number(x.rungId) === i);
    const b = Number(r.b);
    return {
      rungId: i, bits: meta?.bits ?? BigInt(r.p).toString(2).length, b, shape: meta?.shape ?? shapeOf(b),
      n: BigInt(r.n).toString(), bountyTinybar: BigInt(r.bounty).toString(), openedAt: Number(r.openedAt), solvedAt: Number(r.solvedAt),
      solver: r.solver as string, k: Number(r.solvedAt) ? BigInt(r.k).toString() : null, solverOps: null, solverOpsSource: "assumed-generic" as const,
    };
  }));
  const stateHash = keccak256(toHex(canonicalJson(rungs.map((r) => ({ id: r.rungId, solver: r.solver, solvedAt: r.solvedAt, bounty: r.bountyTinybar })))));
  return { deployed: true as const, address: deployment.address, rungs, stateHash, readAt };
}

export async function ladderSnapshot() {
  const s = await readLadderServer();
  const a = assessLadder(s.rungs, s.readAt);
  return {
    deployed: s.deployed, address: s.address, chainId: 296, stateHash: s.stateHash, readAt: s.readAt,
    frontierBits: a.frontierBits, anomalyIndex: a.anomalyIndex, anomalyNote: "informational only: solver op counts are self-reported",
    rungs: a.rungs.map((r) => { const raw = s.rungs.find((x) => x.rungId === r.rungId) as any; return { ...r, openedAt: raw?.openedAt, k: raw?.k ?? null }; }),
    symbolicTop: secp256k1Symbolic(), model: a.model, quotes: a.quotes, assessment: a,
    note: "Rungs are small curves with the same equation shape as real curves. They measure compute and algorithms, not the real curves.",
  };
}
