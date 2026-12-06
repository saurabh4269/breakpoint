// Local EVM test for BreakCover (ethereumjs). Deploys a Ladder with a tiny test rung (~12-bit, b=7)
// and BreakCover, then: buy with a signed EIP-712 quote, guardrail reverts, release after expiry,
// solve the rung (commit/reveal), claim the payout. Run: node scripts/compile.mjs && node scripts/cover-compile.mjs && node test/cover.mjs
import { createEVM } from "@ethereumjs/evm";
import { createBlock } from "@ethereumjs/block";
import { Common, Mainnet, Hardfork } from "@ethereumjs/common";
import { createAddressFromString, createAccount } from "@ethereumjs/util";
import { encodeFunctionData, decodeFunctionResult, encodeDeployData, keccak256, encodeAbiParameters, hexToBytes, bytesToHex, decodeErrorResult } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import fs from "node:fs";

const ladderAbi = JSON.parse(fs.readFileSync(new URL("../abi/Ladder.json", import.meta.url)));
const ladderBin = fs.readFileSync(new URL("../build/Ladder.bin", import.meta.url), "utf8").trim();
const abi = JSON.parse(fs.readFileSync(new URL("../abi/BreakCover.json", import.meta.url)));
const bin = fs.readFileSync(new URL("../build/BreakCover.bin", import.meta.url), "utf8").trim();

// ---- tiny curve: p = 7 mod 12, y^2 = x^3 + 7 with prime order (counted by Legendre symbols)
const mpow = (b, e, m) => { let r = 1n; b %= m; while (e) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; };
const isPrime = (n) => { if (n < 2) return false; for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; };
function countPoints(p) {
  let s = 0; const P = BigInt(p), h = (P - 1n) / 2n;
  for (let x = 0; x < p; x++) { const v = (BigInt(x) ** 3n + 7n) % P; if (v === 0n) continue; s += mpow(v, h, P) === 1n ? 1 : -1; }
  return p + 1 + s;
}
let p = 0, n = 0;
for (let c = 1 << 12; ; c++) { if (c % 12 !== 7 || !isPrime(c)) continue; const N = countPoints(c); if (isPrime(N)) { p = c; n = N; break; } }
console.log(`test curve p=${p} n=${n} (b=7)`);

const common = new Common({ chain: Mainnet, hardfork: Hardfork.Cancun });
const evm = await createEVM({ common });
const uwAcct = privateKeyToAccount("0x" + "11".repeat(32));
const otherAcct = privateKeyToAccount("0x" + "22".repeat(32));
const owner = createAddressFromString("0x1000000000000000000000000000000000000001");
const buyer = createAddressFromString("0x3000000000000000000000000000000000000003");
const solver = createAddressFromString("0x2000000000000000000000000000000000000002");
const uw = createAddressFromString(uwAcct.address);
const START = 10n ** 30n;
for (const a of [owner, buyer, solver, uw]) await evm.stateManager.putAccount(a, createAccount({ balance: START }));
let ts = 1_800_000_000n;
const blk = () => createBlock({ header: { timestamp: ts, gasLimit: 30_000_000n, number: 20_000_000n } }, { common });
const bal = async (a) => (await evm.stateManager.getAccount(a))?.balance ?? 0n;

async function deploy(from, data, value = 0n) {
  const r = await evm.runCall({ caller: from, data: hexToBytes(data), value, gasLimit: 30_000_000n, block: blk() });
  if (r.execResult.exceptionError) throw r.execResult.exceptionError;
  return { addr: r.createdAddress, gas: r.execResult.executionGasUsed };
}
async function call(to, a, from, fn, args = [], value = 0n) {
  const r = await evm.runCall({ caller: from, to, data: hexToBytes(encodeFunctionData({ abi: a, functionName: fn, args })), value, gasLimit: 30_000_000n, block: blk() });
  if (r.execResult.exceptionError) {
    let reason = r.execResult.exceptionError.error;
    try { reason = decodeErrorResult({ abi: [], data: bytesToHex(r.execResult.returnValue) }).args[0]; } catch {}
    return { err: reason };
  }
  return { gas: r.execResult.executionGasUsed, out: decodeFunctionResult({ abi: a, functionName: fn, data: bytesToHex(r.execResult.returnValue) }) };
}

let fails = 0;
const check = (name, cond, extra = "") => { console.log(`${cond ? "ok  " : "FAIL"} ${name} ${extra}`); if (!cond) fails++; };

// Ladder + tiny rung
const L = await deploy(owner, ladderBin);
const ladder = L.addr;
const add = await call(ladder, ladderAbi, owner, "addRung", [BigInt(p), BigInt(n), 7n], 1000n);
check("addRung tiny", !add.err, add.err ?? "");
const rung = (await call(ladder, ladderAbi, owner, "getRung", [0n])).out;

// BreakCover: caps 1 HBAR payout, 3 HBAR exposure, 7 days (tinybar units)
const HB = 100_000_000n;
const C = await deploy(uw, encodeDeployData({ abi, bytecode: bin, args: [ladder.toString(), uwAcct.address, 1n * HB, 3n * HB, 7n * 86400n] }), 3n * HB);
const cover = C.addr;
console.log("BreakCover deploy gas", C.gas);
const domain = { name: "BreakCover", version: "1", chainId: 1, verifyingContract: cover.toString() };
const types = { Quote: [
  { name: "rungId", type: "uint256" }, { name: "payout", type: "uint256" }, { name: "premium", type: "uint256" },
  { name: "expiry", type: "uint64" }, { name: "buyer", type: "address" }, { name: "nonce", type: "uint256" }, { name: "deadline", type: "uint64" } ] };
const sign = (q, acct = uwAcct) => acct.signTypedData({ domain, types, primaryType: "Quote", message: q });

const q0 = { rungId: 0n, payout: HB / 2n, premium: HB / 100n, expiry: ts + 1000n, buyer: buyer.toString(), nonce: 1n, deadline: ts + 300n };
const s0 = await sign(q0);
const onchainHash = (await call(cover, abi, buyer, "quoteHash", [q0])).out;
const { hashTypedData } = await import("viem");
check("quoteHash matches viem EIP-712", onchainHash === hashTypedData({ domain, types, primaryType: "Quote", message: q0 }));
check("wrong premium reverts", (await call(cover, abi, buyer, "buy", [q0, s0], HB / 50n)).err === "wrong premium");
check("bad signer reverts", (await call(cover, abi, buyer, "buy", [q0, await sign(q0, otherAcct)], q0.premium)).err === "bad signature");
check("non-buyer reverts", (await call(cover, abi, solver, "buy", [q0, s0], q0.premium)).err === "not quote buyer");
const b0 = await call(cover, abi, buyer, "buy", [q0, s0], q0.premium);
check("buy policy 0", !b0.err, b0.err ?? `gas ${b0.gas}`);
check("replay nonce reverts", (await call(cover, abi, buyer, "buy", [q0, s0], q0.premium)).err === "nonce used");
check("locked = 0.5 HBAR", (await call(cover, abi, buyer, "locked")).out === HB / 2n);
check("claim before trigger reverts", (await call(cover, abi, buyer, "claim", [0n])).err === "not triggered");
const qBig = { ...q0, nonce: 2n, payout: 2n * HB };
check("payout cap reverts", (await call(cover, abi, buyer, "buy", [qBig, await sign(qBig)], qBig.premium)).err === "bad payout");

// policy 1: short expiry, released after it lapses
const q1 = { ...q0, nonce: 3n, expiry: ts + 50n, payout: HB / 4n };
const b1 = await call(cover, abi, buyer, "buy", [q1, await sign(q1)], q1.premium);
check("buy policy 1", !b1.err, b1.err ?? "");
check("release before expiry reverts", (await call(cover, abi, buyer, "release", [1n])).err === "not expired");
ts += 60n;
const r1 = await call(cover, abi, solver, "release", [1n]);
check("release policy 1 after expiry", !r1.err, r1.err ?? "");
check("locked back to 0.5 HBAR", (await call(cover, abi, buyer, "locked")).out === HB / 2n);
check("expired quote reverts", (await call(cover, abi, buyer, "buy", [{ ...q0, nonce: 9n, deadline: ts - 1n }, await sign({ ...q0, nonce: 9n, deadline: ts - 1n })], q0.premium)).err === "quote expired");

// solve the tiny rung: brute force k off-chain, commit, wait, reveal
const P = BigInt(p);
const addPt = (A, B) => {
  if (!A) return B; if (!B) return A;
  if (A[0] === B[0] && (A[1] + B[1]) % P === 0n) return null;
  const l = A[0] === B[0] ? (3n * A[0] * A[0] * mpow(2n * A[1], P - 2n, P)) % P : (((B[1] - A[1] + P) % P) * mpow((B[0] - A[0] + P) % P, P - 2n, P)) % P;
  const x = (l * l - A[0] - B[0] + 2n * P) % P; return [x, (l * (A[0] - x + P) - A[1] + P * P) % P];
};
const G = [rung.gx, rung.gy]; let acc = G, k = 1n;
while (!(acc[0] === rung.qx && acc[1] === rung.qy)) { acc = addPt(acc, G); k++; }
const salt = keccak256("0x1234");
const commitment = keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }, { type: "address" }, { type: "bytes32" }], [0n, k, solver.toString(), salt]));
await call(ladder, ladderAbi, solver, "commit", [0n, commitment]);
ts += 11n;
const rv = await call(ladder, ladderAbi, solver, "reveal", [0n, k, salt]);
check(`rung solved (k=${k})`, !rv.err, rv.err ?? "");

const before = await bal(buyer);
const c0 = await call(cover, abi, solver, "claim", [0n]); // anyone can trigger; holder gets paid
check("claim policy 0 after solve", !c0.err, c0.err ?? `gas ${c0.gas}`);
check("holder received payout", (await bal(buyer)) - before === HB / 2n);
check("double claim reverts", (await call(cover, abi, buyer, "claim", [0n])).err === "not open");
check("locked = 0", (await call(cover, abi, buyer, "locked")).out === 0n);
const q2 = { ...q0, nonce: 4n };
check("buy on solved rung reverts", (await call(cover, abi, buyer, "buy", [q2, await sign(q2)], q2.premium)).err === "rung already solved");
check("withdrawFree by non-underwriter reverts", (await call(cover, abi, buyer, "withdrawFree", [1n])).err === "not underwriter");
const free = (await call(cover, abi, uw, "freeCollateral")).out;
check("free = 3 HBAR + 2 premiums - 0.5 payout", free === 3n * HB + 2n * (HB / 100n) - HB / 2n, String(free));
check("withdraw more than free reverts", (await call(cover, abi, uw, "withdrawFree", [free + 1n])).err === "exceeds free");
check("withdrawFree ok", !(await call(cover, abi, uw, "withdrawFree", [free])).err);
console.log(fails ? `${fails} FAILURES` : "ALL OK");
process.exit(fails ? 1 : 0);
