// Shared viem setup for Hedera testnet (chainId 296). Keys from ../../.env (never printed).
import { createPublicClient, createWalletClient, http, defineChain } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import dotenv from "dotenv";
import fs from "node:fs";
dotenv.config({ path: new URL("../../.env", import.meta.url).pathname, quiet: true });

export const clean = (v) => (v || "").split("#")[0].trim();
export const hedera = defineChain({
  id: 296,
  name: "Hedera Testnet",
  nativeCurrency: { name: "HBAR", symbol: "HBAR", decimals: 18 },
  rpcUrls: { default: { http: ["https://testnet.hashio.io/api"] } },
  blockExplorers: { default: { name: "HashScan", url: "https://hashscan.io/testnet" } },
});
export const MIRROR = "https://testnet.mirrornode.hedera.com/api/v1";
export const HASHSCAN = "https://hashscan.io/testnet";
export const TINYBAR_TO_WEIBAR = 10_000_000_000n;
export const hbarToTinybar = (h) => BigInt(Math.round(Number(h) * 1e8));

export const abi = JSON.parse(fs.readFileSync(new URL("../abi/Ladder.json", import.meta.url)));
export const DEPLOYMENT_PATH = new URL("../deployments/hedera-testnet.json", import.meta.url).pathname;
export const publicClient = createPublicClient({ chain: hedera, transport: http(undefined, { timeout: 60_000, retryCount: 5 }) });

export function wallet(envName) {
  let k = clean(process.env[envName]);
  if (!k) throw new Error(`missing ${envName}`);
  if (!k.startsWith("0x")) k = "0x" + k;
  const account = privateKeyToAccount(k);
  return { account, client: createWalletClient({ account, chain: hedera, transport: http(undefined, { timeout: 60_000, retryCount: 3 }) }) };
}

export async function mirrorBalanceTinybar(addr) {
  const r = await fetch(`${MIRROR}/accounts/${addr}`);
  if (!r.ok) return null;
  const j = await r.json();
  return BigInt(j.balance?.balance ?? 0);
}

// Hedera charges at least 80% of the gas limit, so keep limits tight: estimate + 15%.
export async function send(w, req) {
  const gas = await publicClient.estimateContractGas({ ...req, account: w.account }).catch(async (e) => {
    throw new Error(`estimate failed: ${e.shortMessage || e.message}`);
  });
  const limit = (gas * 115n) / 100n;
  const hash = await w.client.writeContract({ ...req, gas: limit });
  const rcpt = await publicClient.waitForTransactionReceipt({ hash, pollingInterval: 2000, timeout: 180_000 });
  if (rcpt.status !== "success") throw new Error(`tx reverted: ${hash}`);
  return { hash, rcpt, gasLimit: limit, gasEstimate: gas };
}
