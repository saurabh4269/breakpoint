import { closeSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertOutcome, client, EXPLORER, prepare, waitForReceipt } from "./signet.mjs";
import { GAS_CAPS } from "./protocol.mjs";

export const publishedPath = fileURLToPath(new URL("./deployments.json", import.meta.url));
export const runPath = process.env.TACHI_RUN_FILE
  ? resolve(process.env.TACHI_RUN_FILE)
  : fileURLToPath(new URL("./artifacts/signet.json", import.meta.url));

export function readRun(path = runPath) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

export async function withRun(initial, work) {
  mkdirSync(dirname(runPath), { recursive: true, mode: 0o700 });
  const lockPath = `${runPath}.lock`;
  const lock = openSync(lockPath, "wx", 0o600);
  try {
    const state = readRun() ?? initial;
    if (!state) throw new Error("Deploy and fund a rung with npm run deploy first");
    const save = () => {
      const pendingPath = `${runPath}.tmp`;
      writeFileSync(pendingPath, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
      renameSync(pendingPath, runPath);
    };
    await work(state, save);
  } finally {
    closeSync(lock);
    unlinkSync(lockPath);
  }
}

export async function recordTx(state, save, step, wallet, build, expectedRevert) {
  let entry = state.transactions[step];
  if (!entry) {
    const { tx, hash, gasLimit, maxFeeSats } = await prepare(wallet, build, GAS_CAPS[step], expectedRevert);
    entry = { hash, url: `${EXPLORER}/tx/${hash}`, gasLimit, maxFeeSats };
    state.transactions[step] = entry;
    save();
    console.log(`${step}: ${entry.url} (reserve ≤ ${maxFeeSats} signet sats)`);
    const sent = await client.sendEvmTx(tx);
    if (sent.result.code !== 0) {
      delete state.transactions[step];
      save();
      throw new Error(`Tachi broadcast rejected ${step}: ${sent.result.log}`);
    }
  }
  if (entry.status === undefined) {
    const receipt = await waitForReceipt(entry.hash);
    Object.assign(entry, {
      status: receipt.status,
      gasUsed: receipt.gas_used,
      feeSats: receipt.fee_sats,
      contract: receipt.contract_address,
      error: receipt.error,
      revertData: receipt.status === 0 ? receipt.return_data : undefined,
    });
    save();
    console.log(`${step}: status ${entry.status}, ${entry.gasUsed} gas, ${entry.feeSats} signet sats`);
  }
  assertOutcome({ status: entry.status, return_data: entry.revertData, error: entry.error }, expectedRevert);
  return entry;
}
