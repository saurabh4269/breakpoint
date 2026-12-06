// Local EVM test (ethereumjs): deploy, addRung for every rung in curves/params.json,
// cross-check G/Q vs Python reference, commit/reveal with known k on a tiny curve, measure gas.
import { createEVM } from "@ethereumjs/evm";
import { createBlock } from "@ethereumjs/block";
import { Common, Mainnet, Hardfork } from "@ethereumjs/common";
import { createAddressFromString, createAccount } from "@ethereumjs/util";
import { encodeFunctionData, decodeFunctionResult, keccak256, encodeAbiParameters, hexToBytes, bytesToHex } from "viem";
import fs from "node:fs";

const abi = JSON.parse(fs.readFileSync(new URL("../abi/Ladder.json", import.meta.url)));
const bin = fs.readFileSync(new URL("../build/Ladder.bin", import.meta.url), "utf8");
const params = JSON.parse(fs.readFileSync(new URL("../../curves/params.json", import.meta.url)));
const common = new Common({ chain: Mainnet, hardfork: Hardfork.Cancun });
const evm = await createEVM({ common });
const owner = createAddressFromString("0x1000000000000000000000000000000000000001");
const solver = createAddressFromString("0x2000000000000000000000000000000000000002");
for (const a of [owner, solver]) await evm.stateManager.putAccount(a, createAccount({ balance: 10n ** 30n }));
let ts = 1_800_000_000n;
const blk = () => createBlock({ header: { timestamp: ts, gasLimit: 30_000_000n, number: 20_000_000n } }, { common });

const dep = await evm.runCall({ caller: owner, data: hexToBytes(bin), gasLimit: 30_000_000n, block: blk() });
if (dep.execResult.exceptionError) throw dep.execResult.exceptionError;
const addr = dep.createdAddress;
console.log("deploy gas", dep.execResult.executionGasUsed);

async function call(from, fn, args = [], value = 0n) {
  const r = await evm.runCall({ caller: from, to: addr, data: hexToBytes(encodeFunctionData({ abi, functionName: fn, args })), value, gasLimit: 30_000_000n, block: blk() });
  if (r.execResult.exceptionError) return { err: r.execResult.exceptionError.error, ret: bytesToHex(r.execResult.returnValue) };
  return { gas: r.execResult.executionGasUsed, out: decodeFunctionResult({ abi, functionName: fn, data: bytesToHex(r.execResult.returnValue) }) };
}

let ok = true;
for (const r of params.rungs) {
  const res = await call(owner, "addRung", [BigInt(r.p), BigInt(r.n), BigInt(r.b)]);
  if (res.err) { console.log("addRung FAIL", r.rungId, res); ok = false; continue; }
  const g = (await call(owner, "getRung", [BigInt(r.rungId)])).out;
  const match = g.gx === BigInt(r.gx) && g.gy === BigInt(r.gy) && g.qx === BigInt(r.qx) && g.qy === BigInt(r.qy);
  if (!match) ok = false;
  console.log(`rung ${r.rungId} ${r.bits}-bit b=${r.b} addRung gas ${res.gas} G/Q match python: ${match}`);
}

// known-k test: pick k, compute k*G via contract ecMul? Instead use verify on a rung with k computed off-chain:
// use rung 0, solve with python later; here check a fake k fails and commit/reveal flow guards.
const rid = 0n;
const kFile = process.env.K0;  // optional real k for rung 0
await call(owner, "fund", [rid], 12345n);
const k = kFile ? BigInt(kFile) : 5n;
const salt = keccak256("0x1234");
const commitment = keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }, { type: "address" }, { type: "bytes32" }], [rid, k, solver.toString(), salt]));
console.log("commit", await call(solver, "commit", [rid, commitment]).then((x) => x.gas ?? x.err));
console.log("reveal too early ->", (await call(solver, "reveal", [rid, k, salt])).err);
ts += 11n;
const rv = await call(solver, "reveal", [rid, k, salt]);
console.log("reveal ->", rv.err ?? `ok gas ${rv.gas}`);
if (kFile) {
  const after = (await call(owner, "getRung", [rid])).out;
  const bal = (await evm.stateManager.getAccount(solver)).balance;
  console.log("solver set:", after.solver, "k:", after.k, "solver bal delta:", bal - 10n ** 30n);
  if (after.solver.toLowerCase() !== solver.toString()) ok = false;
  console.log("double reveal ->", (await call(solver, "reveal", [rid, k, salt])).err);
}
// verify gas for 128-bit
const v = await call(owner, "verify", [14n, 123456789123456789123456789n]);
console.log("verify(128-bit) gas", v.gas, "result", v.out);
console.log(ok ? "ALL OK" : "FAILURES");
