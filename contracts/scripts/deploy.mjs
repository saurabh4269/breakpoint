// Deploy Ladder to Hedera testnet, add every rung from curves/params.json (in order), seed bounties.
// Resumable: re-running skips the deploy and rungs already on-chain.
// Usage: node scripts/deploy.mjs [--min-left-hbar 1]
import fs from "node:fs";
import { abi, publicClient, wallet, send, mirrorBalanceTinybar, hbarToTinybar, TINYBAR_TO_WEIBAR, DEPLOYMENT_PATH, HASHSCAN } from "./lib.mjs";

const params = JSON.parse(fs.readFileSync(new URL("../../curves/params.json", import.meta.url)));
const bin = fs.readFileSync(new URL("../build/Ladder.bin", import.meta.url), "utf8").trim();
const minLeft = hbarToTinybar(process.argv.includes("--min-left-hbar") ? process.argv[process.argv.indexOf("--min-left-hbar") + 1] : "1");
// Seed bounties in HBAR (testnet; the underwriter tops up later from revenue).
const BOUNTY = { 0: 0.05, 1: 0.05, 2: 0.1, 3: 0.2, 4: 0.3, 5: 0.4, 6: 0.1, 7: 0.1 };
const bountyFor = (id) => BOUNTY[id] ?? 0.02;

const w = wallet("BP_TREASURY_PRIVATE_KEY");
const log = (o) => console.log(JSON.stringify(o));
let dep = fs.existsSync(DEPLOYMENT_PATH) ? JSON.parse(fs.readFileSync(DEPLOYMENT_PATH, "utf8")) : null;
const save = () => fs.writeFileSync(DEPLOYMENT_PATH, JSON.stringify(dep, null, 2) + "\n");
log({ treasury: w.account.address, balanceTinybar: String(await mirrorBalanceTinybar(w.account.address)) });

if (!dep?.address) {
  const gas = await publicClient.estimateGas({ account: w.account, data: bin });
  const hash = await w.client.deployContract({ abi, bytecode: bin, gas: (gas * 115n) / 100n });
  const rcpt = await publicClient.waitForTransactionReceipt({ hash, pollingInterval: 2000, timeout: 180_000 });
  if (rcpt.status !== "success") throw new Error("deploy reverted " + hash);
  dep = { address: rcpt.contractAddress, chainId: 296, deployTx: hash, deployedAt: new Date().toISOString(), seed: params.seed, seedString: params.seedString, deployer: w.account.address, deployGasUsed: String(rcpt.gasUsed), rungs: [] };
  save();
  log({ event: "deployed", address: dep.address, tx: hash, gasUsed: String(rcpt.gasUsed), link: `${HASHSCAN}/contract/${dep.address}` });
}

const onchain = Number(await publicClient.readContract({ address: dep.address, abi, functionName: "rungCount" }));
for (const r of params.rungs) {
  if (r.rungId < onchain) continue;
  if (r.rungId !== Number(await publicClient.readContract({ address: dep.address, abi, functionName: "rungCount" }))) throw new Error("rung order mismatch");
  const bounty = hbarToTinybar(bountyFor(r.rungId));
  const bal = await mirrorBalanceTinybar(w.account.address);
  if (bal !== null && bal - bounty < minLeft + hbarToTinybar(0.6)) {
    log({ event: "stop", reason: "treasury balance low", balanceTinybar: String(bal), nextRung: r.rungId });
    break;
  }
  const tx = await send(w, { address: dep.address, abi, functionName: "addRung", args: [BigInt(r.p), BigInt(r.n), BigInt(r.b)], value: bounty * TINYBAR_TO_WEIBAR });
  const g = await publicClient.readContract({ address: dep.address, abi, functionName: "getRung", args: [BigInt(r.rungId)] });
  if (String(g.gx) !== r.gx || String(g.qx) !== r.qx || String(g.gy) !== r.gy || String(g.qy) !== r.qy) throw new Error(`G/Q mismatch rung ${r.rungId}`);
  dep.rungs.push({ rungId: r.rungId, bits: r.bits, b: r.b, shape: r.shape, p: r.p, n: r.n, gx: r.gx, gy: r.gy, qx: r.qx, qy: r.qy, cofactor: r.cofactor, bountyTinybar: Number(g.bounty), addTx: tx.hash, addGasUsed: String(tx.rcpt.gasUsed) });
  save();
  log({ event: "rungAdded", rungId: r.rungId, bits: r.bits, b: r.b, bountyTinybar: Number(g.bounty), gasUsed: String(tx.rcpt.gasUsed), gasLimit: String(tx.gasLimit), tx: tx.hash });
}
log({ event: "done", address: dep.address, rungs: dep.rungs.length, balanceTinybar: String(await mirrorBalanceTinybar(w.account.address)) });
