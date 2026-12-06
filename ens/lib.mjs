// Shared ENSv2 Sepolia helpers for Breakpoint (register / set-records / verify).
import { config } from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createPublicClient, createWalletClient, http, parseAbi, toHex } from 'viem';
import { normalize, packetToBytes } from 'viem/ens';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';

export const ENS_DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(ENS_DIR, '..');
config({ path: path.join(ROOT, '.env'), quiet: true });

export const RPC = process.env.SEPOLIA_RPC_URL || 'https://ethereum-sepolia-rpc.publicnode.com';
export const transport = http(RPC, { retryCount: 5, retryDelay: 1500 });
export const client = createPublicClient({ chain: sepolia, transport });

export function wallet() {
  const raw = process.env.ENS_SEPOLIA_PRIVATE_KEY;
  if (!raw) throw new Error('ENS_SEPOLIA_PRIVATE_KEY missing in .env');
  const account = privateKeyToAccount(raw.startsWith('0x') ? raw : `0x${raw}`);
  return createWalletClient({ account, chain: sepolia, transport });
}

// Live ENSv2 Sepolia deployment (docs/learn/deployments.md + ensjs 5.3.1/5.4.0 changelog).
export const A = {
  ETHRegistrar: '0xf633e7fc17e2bbe0d0965d18ec1821dcb754a3d3',
  ETHRegistry: '0xd4ebcbbdf463c9c45784603db0ddd499bc44a8b4',
  MockUSDC: '0x240b0316df57887dbbe58b586508b19e633a14aa',
  VerifiableFactory: '0xDa70306C98E97eCe36F997a21368e53298572991',
  PermissionedResolverImpl: '0x115eb53f0c60696633855f90b138178fb40b2b2c',
  UserRegistryImpl: '0x0822d199699f0a9D378617817a1439663234a126',
  UniversalResolverV2: '0x24e1d8e068620b647ca097f961a61055f4f42d72',
};

export const regAbi = parseAbi([
  'function isAvailable(string) view returns (bool)',
  'function getRegisterPrice(string,uint64,address) view returns (uint256 base,uint256 premium)',
  'function makeCommitment(string label,address owner,bytes32 secret,address subregistry,address resolver,uint64 duration,bytes32 referrer) pure returns (bytes32)',
  'function commit(bytes32)',
  'function commitmentAt(bytes32) view returns (uint64)',
  'function register(string label,address owner,bytes32 secret,address subregistry,address resolver,uint64 duration,address paymentToken,bytes32 referrer) returns (uint256)',
]);
export const registryAbi = parseAbi([
  'function register(string label,address owner,address registry,address resolver,uint256 roleBitmap,uint64 expiry) returns (uint256)',
  'function setSubregistry(uint256 anyId,address registry)',
  'function setResolver(uint256 anyId,address resolver)',
  'function setParent(address parent,string label)',
  'function getSubregistry(string label) view returns (address)',
  'function getResolver(string label) view returns (address)',
  'function getExpiry(uint256 anyId) view returns (uint64)',
  'function getTokenId(uint256 anyId) view returns (uint256)',
  'function ownerOf(uint256 id) view returns (address)',
  'function latestOwnerOf(uint256 id) view returns (address)',
]);
export const factoryAbi = parseAbi([
  'function deployProxy(address implementation, uint256 salt, bytes data) returns (address)',
  'event ProxyDeployed(address indexed sender, address indexed proxyAddress, uint256 salt, address implementation)',
]);
export const resolverAbi = parseAbi([
  'function initialize((address account, uint256 roleBitmap)[] grants, bytes[] calls)',
  'function setText(bytes name, string key, string value)',
  'function setAddress(bytes name, uint256 coinType, bytes value)',
  'function multicall(bytes[] calls) returns (bytes[])',
]);

export const dnsName = (name) => toHex(packetToBytes(normalize(name)));
export const etherscanTx = (h) => `https://sepolia.etherscan.io/tx/${h}`;

export const STATE_FILE = path.join(ENS_DIR, 'state.json');
export const NAMES_FILE = path.join(ENS_DIR, 'names.json');
export const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
export const writeJson = (p, v) => fs.writeFileSync(p, JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? x.toString() : x), 2) + '\n');

export async function send(w, label, req, txLog) {
  const { request } = await client.simulateContract({ account: w.account, ...req });
  const hash = await w.writeContract(request);
  const r = await client.waitForTransactionReceipt({ hash, timeout: 300_000 });
  console.log(`${label}: ${etherscanTx(hash)} status=${r.status} gas=${r.gasUsed}`);
  if (r.status !== 'success') throw new Error(`${label} reverted`);
  if (txLog) txLog.push({ label, hash, url: etherscanTx(hash) });
  return { hash, receipt: r };
}
