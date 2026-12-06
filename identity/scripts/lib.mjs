// Shared Hedera testnet (chain 296) helpers for the identity scripts. Keys from ../../.env, never printed.
import { createPublicClient, createWalletClient, http, defineChain } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ID_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.join(ID_DIR, '..');
dotenv.config({ path: path.join(ROOT, '.env'), quiet: true });

export const hedera = defineChain({
  id: 296,
  name: 'Hedera Testnet',
  nativeCurrency: { name: 'HBAR', symbol: 'HBAR', decimals: 18 },
  rpcUrls: { default: { http: ['https://testnet.hashio.io/api'] } },
});
export const MIRROR = 'https://testnet.mirrornode.hedera.com/api/v1';
export const HASHSCAN = 'https://hashscan.io/testnet';
export const SITE = 'https://breakpoint-ladder.vercel.app';
export const abi = JSON.parse(fs.readFileSync(path.join(ID_DIR, 'abi/IdentityRegistry.json'), 'utf8'));
export const publicClient = createPublicClient({ chain: hedera, transport: http(undefined, { timeout: 60_000, retryCount: 5 }) });

const clean = (v) => (v || '').split('#')[0].trim();
export function wallet(envName) {
  let k = clean(process.env[envName]);
  if (!k) throw new Error(`missing ${envName}`);
  if (!k.startsWith('0x')) k = '0x' + k;
  const account = privateKeyToAccount(k);
  return { account, client: createWalletClient({ account, chain: hedera, transport: http(undefined, { timeout: 60_000, retryCount: 3 }) }) };
}

// Hedera charges at least 80% of the gas limit, so keep limits tight: estimate + 15%.
export async function send(w, req) {
  const gas = await publicClient.estimateContractGas({ ...req, account: w.account });
  const hash = await w.client.writeContract({ ...req, gas: (gas * 115n) / 100n });
  const rcpt = await publicClient.waitForTransactionReceipt({ hash, pollingInterval: 2000, timeout: 180_000 });
  if (rcpt.status !== 'success') throw new Error(`tx reverted: ${hash}`);
  return { hash, rcpt };
}

export const STATE = path.join(ID_DIR, 'state.json');
export const GENERATED = path.join(ROOT, 'web/lib/generated/identity.json');
export const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
export const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? x.toString() : x), 2) + '\n');

export const AGENTS = [
  { name: 'underwriter', env: 'BP_UNDERWRITER_PRIVATE_KEY', ens: 'underwriter.breakpoint.eth', hedera: '0.0.11763262' },
  { name: 'solver-1', env: 'BP_SOLVER1_PRIVATE_KEY', ens: 'solver-1.breakpoint.eth', hedera: '0.0.11763376' },
  { name: 'solver-2', env: 'BP_SOLVER2_PRIVATE_KEY', ens: 'solver-2.breakpoint.eth', hedera: '0.0.11763377' },
];
export const agentURI = (name) => `${SITE}/agents/${name}.json`;

// ERC-7930 interoperable address for an EVM contract: version 0x0001, chain type 0x0000 (eip155),
// chain reference (minimal big-endian bytes of the chain id) with its length, then 20-byte address.
export function erc7930(chainId, address) {
  let hex = BigInt(chainId).toString(16);
  if (hex.length % 2) hex = '0' + hex;
  const refLen = (hex.length / 2).toString(16).padStart(2, '0');
  return ('0x0001' + '0000' + refLen + hex + '14' + address.slice(2)).toLowerCase();
}
