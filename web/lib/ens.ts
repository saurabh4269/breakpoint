// Live ENS (ENSv2, Sepolia) resolution of the Breakpoint agent fleet.
// Everything is read at runtime through the Sepolia Universal Resolver with viem. The only input is
// the parent name (NEXT_PUBLIC_ENS_PARENT, default = the `parent` in ens/names.json); the list of fleet members
// comes from the parent's `agent-fleet` text record, so adding an agent on chain adds it here.
import { createPublicClient, http } from 'viem';
import { normalize } from 'viem/ens';
import { sepolia } from 'viem/chains';

export const ENS_CHAIN_ID = 11155111;
export const ENS_RPC = 'https://ethereum-sepolia-rpc.publicnode.com';
export const HEDERA_CHAIN_ID = 296;
/** ENSIP-11 coin type for EVM chain 296 (Hedera testnet). */
export const HEDERA_COIN_TYPE = BigInt((0x80000000 | HEDERA_CHAIN_ID) >>> 0);

// Mirrors `parent` in ens/names.json. Not imported from there so the web app builds standalone on Vercel.
export const ENS_PARENT: string = process.env.NEXT_PUBLIC_ENS_PARENT || 'breakpoint.eth';

export const AGENT_TEXT_KEYS = [
  'description',
  'url',
  'avatar',
  'agent-context', // ENSIP-26
  'agent-endpoint[x402]', // ENSIP-26 endpoint, protocol x402 (paid feed)
  'agent-endpoint[a2a]', // ENSIP-26 endpoint, A2A agent card
  'agent-endpoint[mcp]', // ENSIP-26 endpoint
  'agent-endpoint[web]', // ENSIP-26 endpoint
  'com.hedera.account',
  'com.hedera.contract',
  'hcs-topic',
  'ladder-contract', // CAIP-10: eip155:296:<address>
  'agent-fleet', // parent only: comma-separated member names
] as const;
export type AgentTextKey = (typeof AGENT_TEXT_KEYS)[number];

export type ResolvedAgent = {
  name: string;
  /** coin type 60 address record */
  address: `0x${string}` | null;
  /** ENSIP-11 address for Hedera testnet (chain 296) */
  hederaAddress: `0x${string}` | null;
  resolver: `0x${string}` | null;
  records: Partial<Record<AgentTextKey, string>>;
  /** role inferred from the label (underwriter / solver / ladder / fleet) */
  role: 'fleet' | 'underwriter' | 'solver' | 'contract' | 'agent';
  ensAppUrl: string;
  resolvedAt: string;
};

export type ResolvedFleet = { parent: ResolvedAgent; members: ResolvedAgent[] };

let _client: ReturnType<typeof createPublicClient> | null = null;
export function ensClient() {
  if (!_client) _client = createPublicClient({ chain: sepolia, transport: http(ENS_RPC, { retryCount: 3, batch: { batchSize: 50, wait: 16 } }) });
  return _client;
}

function roleOf(name: string, parent: string): ResolvedAgent['role'] {
  if (name === parent) return 'fleet';
  const label = name.split('.')[0];
  if (label.startsWith('underwriter')) return 'underwriter';
  if (label.startsWith('solver')) return 'solver';
  if (label.startsWith('ladder')) return 'contract';
  return 'agent';
}

export async function resolveAgent(name: string, parent: string = ENS_PARENT): Promise<ResolvedAgent> {
  const n = normalize(name);
  const c = ensClient();
  const safe = <T,>(p: Promise<T>) => p.catch(() => null);
  const [address, hederaAddress, resolver, ...texts] = await Promise.all([
    safe(c.getEnsAddress({ name: n })),
    safe(c.getEnsAddress({ name: n, coinType: HEDERA_COIN_TYPE })),
    safe(c.getEnsResolver({ name: n })),
    ...AGENT_TEXT_KEYS.map((key) => safe(c.getEnsText({ name: n, key }))),
  ]);
  const records: ResolvedAgent['records'] = {};
  AGENT_TEXT_KEYS.forEach((k, i) => {
    const v = texts[i] as string | null;
    if (v) records[k] = v;
  });
  return {
    name: n,
    address: (address as `0x${string}` | null) ?? null,
    hederaAddress: (hederaAddress as `0x${string}` | null) ?? null,
    resolver: (resolver as `0x${string}` | null) ?? null,
    records,
    role: roleOf(n, normalize(parent)),
    ensAppUrl: `https://sepolia.app.ens.domains/${n}`,
    resolvedAt: new Date().toISOString(),
  };
}

export async function resolveFleet(parent: string = ENS_PARENT): Promise<ResolvedFleet> {
  const p = await resolveAgent(parent, parent);
  const memberNames = (p.records['agent-fleet'] || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const members = await Promise.all(memberNames.map((m) => resolveAgent(m, parent)));
  return { parent: p, members };
}

/** Parses `eip155:<chainId>:<address>` (CAIP-10), e.g. the ladder-contract record. */
export function parseCaip10(v?: string | null): { chainId: number; address: `0x${string}` } | null {
  const m = v?.match(/^eip155:(\d+):(0x[0-9a-fA-F]{40})$/);
  return m ? { chainId: Number(m[1]), address: m[2] as `0x${string}` } : null;
}
