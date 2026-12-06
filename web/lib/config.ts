import { defineChain, parseAbi } from "viem";
import deploymentJson from "./generated/deployment.json";
import ensNamesJson from "./generated/ens-names.json";
import topicJson from "./generated/topic.json";
import walletsJson from "./generated/wallets.json";
import ensParentJson from "./generated/ens-parent.json";

export interface DeployedRung {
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
  bountyTinybar: string;
  cofactor?: number;
  addTx?: string;
}

export interface Deployment {
  address: `0x${string}`;
  chainId: number;
  deployTx?: string;
  deployedAt?: string;
  seed: string;
  rungs: DeployedRung[];
}

export interface Topic {
  topicId: string;
  hashscan?: string;
}

export const deployment = deploymentJson as unknown as Deployment | null;
export const topic = topicJson as unknown as Topic | null;
export const ensNames = ensNamesJson as unknown as Record<string, unknown> | null;

export const HASHIO_RPC = "https://testnet.hashio.io/api";
export const MIRROR = "https://testnet.mirrornode.hedera.com/api/v1";
export const HASHSCAN = "https://hashscan.io/testnet";
export const GITHUB_URL = process.env.NEXT_PUBLIC_GITHUB_URL ?? "https://github.com/saurabh4269/breakpoint";
export const SEED_PHRASE = "Breakpoint ladder v1 | ETHGlobal Agentic Markets | 2026-12-06";

export const hederaTestnet = defineChain({
  id: 296,
  name: "Hedera Testnet",
  nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 },
  rpcUrls: { default: { http: [HASHIO_RPC] } },
  blockExplorers: { default: { name: "HashScan", url: HASHSCAN } },
});

/** The Ladder interface from docs/SPEC.md section 3. */
export const ladderAbi = parseAbi([
  "struct Rung { uint256 p; uint256 n; uint256 b; uint256 gx; uint256 gy; uint256 qx; uint256 qy; uint256 bounty; uint64 openedAt; uint64 solvedAt; address solver; uint256 k; }",
  "function rungCount() view returns (uint256)",
  "function getRung(uint256 rungId) view returns (Rung)",
  "event RungAdded(uint256 indexed rungId, uint256 p, uint256 n, uint256 b, uint256 gx, uint256 gy, uint256 qx, uint256 qy)",
  "event Funded(uint256 indexed rungId, address indexed from, uint256 amount, uint256 total)",
  "event Committed(uint256 indexed rungId, address indexed solver, bytes32 commitment)",
  "event Solved(uint256 indexed rungId, address indexed solver, uint256 k, uint256 bounty, uint64 secondsOpen)",
]);

export const hashscan = {
  tx: (hash: string) => `${HASHSCAN}/transaction/${hash}`,
  contract: (addr: string) => `${HASHSCAN}/contract/${addr}`,
  account: (id: string) => `${HASHSCAN}/account/${id}`,
  topic: (id: string) => `${HASHSCAN}/topic/${id}`,
  topicMessage: (id: string, seq: number | string) => `${HASHSCAN}/topic/${id}/message/${seq}`,
};

/** Public addresses of our own wallets, keyed by role. */
export const wallets = walletsJson as Record<string, string>;

export function walletName(address: string | null | undefined): string | null {
  if (!address) return null;
  const a = address.toLowerCase();
  return Object.entries(wallets).find(([, v]) => v === a)?.[0] ?? null;
}

export const ensParent = (ensParentJson as { parent: string | null }).parent;
export const ensAppUrl = (name: string) => `https://sepolia.app.ens.domains/${name}`;
