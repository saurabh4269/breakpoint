// Deploy BreakCover to Hedera testnet from the underwriter account, with collateral sent to the constructor.
// Usage: node scripts/cover-deploy.mjs [--collateral-hbar 3]
import fs from "node:fs";
import { encodeDeployData } from "viem";
import { publicClient, wallet, mirrorBalanceTinybar, hbarToTinybar, TINYBAR_TO_WEIBAR, HASHSCAN } from "./lib.mjs";

const OUT = new URL("../deployments/break-cover.json", import.meta.url).pathname;
const abi = JSON.parse(fs.readFileSync(new URL("../abi/BreakCover.json", import.meta.url)));
const bin = fs.readFileSync(new URL("../build/BreakCover.bin", import.meta.url), "utf8").trim();
const ladder = JSON.parse(fs.readFileSync(new URL("../deployments/hedera-testnet.json", import.meta.url))).address;
const arg = (k, d) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : d);
const collateral = hbarToTinybar(arg("--collateral-hbar", "3"));
const CAPS = { maxPayoutTinybar: hbarToTinybar(1), maxExposureTinybar: hbarToTinybar(3), maxTenorSeconds: 7n * 86400n };

if (fs.existsSync(OUT) && JSON.parse(fs.readFileSync(OUT, "utf8")).address) { console.log("already deployed", OUT); process.exit(0); }
const w = wallet("BP_UNDERWRITER_PRIVATE_KEY");
const before = await mirrorBalanceTinybar(w.account.address);
console.log(JSON.stringify({ underwriter: w.account.address, balanceTinybar: String(before) }));
const data = encodeDeployData({ abi, bytecode: bin, args: [ladder, w.account.address, CAPS.maxPayoutTinybar, CAPS.maxExposureTinybar, CAPS.maxTenorSeconds] });
const value = collateral * TINYBAR_TO_WEIBAR;
// Hashio's eth_estimateGas rejects a contract create that carries value, so estimate without it and add headroom
// for the Deposited event in the constructor.
const gas = (await publicClient.estimateGas({ account: w.account, data }).catch((e) => { console.log("estimate failed:", e.shortMessage); return 1_300_000n; })) + 25_000n;
const hash = await w.client.sendTransaction({ data, value, gas: (gas * 115n) / 100n });
const rcpt = await publicClient.waitForTransactionReceipt({ hash, pollingInterval: 2000, timeout: 180_000 });
if (rcpt.status !== "success") throw new Error("deploy reverted " + hash);
await new Promise((r) => setTimeout(r, 6000));
const after = await mirrorBalanceTinybar(w.account.address);
const dep = {
  address: rcpt.contractAddress, chainId: 296, ladder, underwriter: w.account.address, underwriterAccountId: "0.0.11763262",
  deployTx: hash, deployTxLink: `${HASHSCAN}/tx/${hash}`, contractLink: `${HASHSCAN}/contract/${rcpt.contractAddress}`,
  deployedAt: new Date().toISOString(), gasEstimate: String(gas), gasLimit: String((gas * 115n) / 100n), gasUsed: String(rcpt.gasUsed),
  effectiveGasPrice: String(rcpt.effectiveGasPrice), initialCollateralTinybar: String(collateral),
  deployCostTinybar: before !== null && after !== null ? String(before - after - collateral) : null,
  caps: Object.fromEntries(Object.entries(CAPS).map(([k, v]) => [k, String(v)])),
  eip712: { name: "BreakCover", version: "1", chainId: 296, verifyingContract: rcpt.contractAddress },
  policies: [],
};
fs.writeFileSync(OUT, JSON.stringify(dep, null, 2) + "\n");
console.log(JSON.stringify({ event: "deployed", ...dep }));
