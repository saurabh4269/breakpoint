import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { setTimeout as delay } from "node:timers/promises";
import { schnorr } from "@noble/curves/secp256k1.js";
import {
  TachiClient, EVM_CHAIN_ID, buildCallTx, buildDeployTx, evmAddressFromPubKey,
  evmTxHash, maxGasFeeSats, signEVMTx,
} from "@tachibtc/tachi-sdk-ts";
import { Keystore, getNetwork } from "@tachibtc/taurus-wallet-aggregator";

export const RPC = "https://rpc-signet.tachibtc.com";
export const EXPLORER = "https://signet.tachibtcscan.com";
export const CHAIN_ID = EVM_CHAIN_ID;
export const GAS_PRICE = 1n; // millisats per gas
export const MAX_GAS = 1_000_000;
export const client = new TachiClient({ baseUrl: RPC, timeout: 10_000 });

const envFile = new URL("../.env", import.meta.url);
let fileEnv = {};
try {
  fileEnv = parseEnv(readFileSync(envFile, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
export const env = { ...fileEnv, ...process.env };

export function wallet(selector) {
  let key;
  if (selector === "taproot") {
    const hex = env.TACHI_SIGNET_TWEAKED_PRIVATE_KEY_HEX?.replace(/^0x/, "");
    if (!hex || !/^[a-f\d]{64}$/i.test(hex)) throw new Error("Missing or invalid tweaked signet key");
    key = Uint8Array.from(Buffer.from(hex, "hex"));
  } else if (/^mnemonic:[01]$/.test(selector)) {
    if (!env.TACHI_SIGNET_MNEMONIC) throw new Error("Missing signet mnemonic");
    // Same BIP84 account and receive indices as the live-tested Tachi script.
    const keystore = Keystore.fromMnemonic(env.TACHI_SIGNET_MNEMONIC, "", getNetwork("signet"), "p2wpkh", 0);
    key = Uint8Array.from(keystore.signerFor(false, Number(selector.at(-1))).privateKey);
  } else {
    throw new Error("Use taproot, mnemonic:0 or mnemonic:1 for the signet signer");
  }
  const pubKey = Buffer.from(schnorr.getPublicKey(key)).toString("hex");
  return { pubKey, address: evmAddressFromPubKey(pubKey), sign: (digest) => schnorr.sign(digest, key) };
}

export async function spendable(pubKey) {
  const { vtxos } = await client.getAddressVtxos(pubKey);
  return vtxos
    .filter((coin) => !coin.spent && !coin.locked)
    .map((coin) => ({ id: coin.id, sats: BigInt(coin.amount ?? coin.amountSats) }))
    .filter((coin) => coin.sats > 0n)
    .sort((a, b) => a.sats === b.sats ? 0 : a.sats > b.sats ? -1 : 1);
}

export async function preflight(selectors) {
  const chain = await client.bitcoinRPC({ method: "getblockchaininfo" });
  if (chain.result?.chain !== "signet") throw new Error("The Tachi RPC did not confirm Bitcoin signet");
  const fees = await client.getFeeEstimate();
  console.log(`Fee estimate: ${JSON.stringify(fees)}. EVM gas bid: ${GAS_PRICE} millisat/gas.`);
  for (const selector of selectors) {
    const account = wallet(selector);
    const coins = await spendable(account.pubKey);
    const total = coins.reduce((sum, coin) => sum + coin.sats, 0n);
    console.log(`${selector} ${account.address} has ${total} spendable signet sats in ${coins.length} VTXO(s)`);
  }
}

export function evmRequest(account, build) {
  return "initCode" in build
    ? { from: account.address, data: build.initCode }
    : { from: account.address, to: build.to, data: build.data };
}

export function assertOutcome(outcome, expectedRevert) {
  const valid = expectedRevert
    ? outcome.status === 0 && outcome.return_data?.toLowerCase() === expectedRevert
    : outcome.status === 1;
  if (!valid) throw new Error(`Unexpected EVM outcome: status ${outcome.status}, ${outcome.error ?? outcome.return_data ?? "no detail"}`);
}

// Prepare exactly one VTXO-funded EVM write. Journal its hash before broadcasting.
export async function prepare(account, build, gasCap, expectedRevert) {
  const simulation = await client.evmCall(evmRequest(account, build));
  assertOutcome(simulation, expectedRevert);
  const gasLimit = BigInt(Math.min(Math.ceil(simulation.gas_used * 1.2), gasCap, MAX_GAS));
  if (gasLimit <= BigInt(simulation.gas_used)) throw new Error(`Simulation used ${simulation.gas_used} gas with cap ${gasCap}`);
  const fee = maxGasFeeSats({ gasLimit, gasPrice: GAS_PRICE });
  const inputs = [];
  let total = 0n;
  for (const coin of await spendable(account.pubKey)) {
    total += coin.sats;
    inputs.push(coin.id);
    if (total > fee) break;
  }
  if (total <= fee) throw new Error(`Need more than ${fee} spendable signet sats for this write`);

  const common = {
    inputs,
    outputs: [{ owner: account.pubKey, amount: total - fee }],
    pubKey: account.pubKey,
    nonce: await client.getEvmNonce(account.pubKey),
    gasLimit,
    gasPrice: GAS_PRICE,
  };
  const tx = await signEVMTx(
    "initCode" in build ? buildDeployTx({ ...common, ...build }) : buildCallTx({ ...common, ...build }),
    account.sign,
  );
  return { tx, hash: await evmTxHash(tx), gasLimit: Number(gasLimit), maxFeeSats: Number(fee) };
}

export async function waitForReceipt(hash) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    try {
      return await client.getEvmReceipt(hash);
    } catch (error) {
      if (error.statusCode && error.statusCode !== 404) throw error;
      await delay(1_000);
    }
  }
  throw new Error(`Receipt unavailable for ${EXPLORER}/tx/${hash}. Check the explorer before retrying.`);
}
