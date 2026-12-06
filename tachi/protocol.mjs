import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { encodeAbiParameters, encodeFunctionData, keccak256, parseUnits } from "viem";

export const DEFAULT_RUNG_ID = 1000;
export const BOUNTY = parseUnits("100", 18);
export const TOKEN = { name: "Breakpoint signet bounty", symbol: "BPTEST", decimals: 18, amount: "100" };
export const GAS_CAPS = { tokenDeploy: 450_000, rungDeploy: 1_000_000, fund: 90_000, rejected: 50_000, commit: 90_000, reveal: 200_000 };

const params = JSON.parse(readFileSync(new URL("../curves/params.json", import.meta.url), "utf8"));
// Reuse curve parameters only. Rung 1000 derives fresh points on the same curve.
export const curve = params.rungs.find(({ bits, b }) => bits === 40 && b === 7);
export const seed = params.seed;

export function constructorArgs(rungId, token) {
  return [BigInt(rungId), BigInt(curve.p), BigInt(curve.n), BigInt(curve.b), token, BOUNTY];
}

export function formatRung(values) {
  const [id, p, n, b, gx, gy, qx, qy, token, bounty] = values;
  return {
    id: Number(id), bits: p.toString(2).length, p: String(p), n: String(n), b: Number(b),
    gx: String(gx), gy: String(gy), qx: String(qx), qy: String(qy), token, bounty: String(bounty),
  };
}

export function call(abi, to, functionName, args = []) {
  return { to, data: encodeFunctionData({ abi, functionName, args }) };
}

export function commitmentFor(id, k, solver, salt) {
  return keccak256(encodeAbiParameters(
    [{ type: "uint256" }, { type: "uint256" }, { type: "address" }, { type: "bytes32" }],
    [BigInt(id), k, solver, salt],
  ));
}

export async function solve(rung) {
  if (rung.p !== curve.p || rung.n !== curve.n || rung.b !== curve.b) {
    throw new Error("The agent only solves the configured 40-bit toy curve");
  }
  const python = process.env.TACHI_PYTHON || "python3";
  const solver = fileURLToPath(new URL("../solver/ecdlp.py", import.meta.url));
  const args = [solver, rung.p, rung.n, rung.b, rung.gx, rung.gy, rung.qx, rung.qy, "bsgs"].map(String);
  const { stdout } = await promisify(execFile)(python, args, {
    timeout: 60_000,
    env: { PATH: process.env.PATH },
  });
  return JSON.parse(stdout);
}
