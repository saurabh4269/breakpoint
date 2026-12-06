// Add bounty to a rung. Usage: node scripts/fund.mjs <rungId> <hbar> [--key-env BP_TREASURY_PRIVATE_KEY]
import fs from "node:fs";
import { abi, wallet, send, publicClient, hbarToTinybar, TINYBAR_TO_WEIBAR, DEPLOYMENT_PATH, HASHSCAN } from "./lib.mjs";
const [rungId, hbar] = process.argv.slice(2);
if (rungId === undefined || !hbar) { console.error("usage: node scripts/fund.mjs <rungId> <hbar> [--key-env NAME]"); process.exit(1); }
const ke = process.argv.includes("--key-env") ? process.argv[process.argv.indexOf("--key-env") + 1] : "BP_TREASURY_PRIVATE_KEY";
const dep = JSON.parse(fs.readFileSync(DEPLOYMENT_PATH, "utf8"));
const w = wallet(ke);
const tx = await send(w, { address: dep.address, abi, functionName: "fund", args: [BigInt(rungId)], value: hbarToTinybar(hbar) * TINYBAR_TO_WEIBAR });
const g = await publicClient.readContract({ address: dep.address, abi, functionName: "getRung", args: [BigInt(rungId)] });
const e = dep.rungs.find((x) => x.rungId === Number(rungId));
if (e) { e.bountyTinybar = Number(g.bounty); fs.writeFileSync(DEPLOYMENT_PATH, JSON.stringify(dep, null, 2) + "\n"); }
console.log(JSON.stringify({ event: "funded", rungId: Number(rungId), hbar: Number(hbar), totalTinybar: Number(g.bounty), tx: tx.hash, link: `${HASHSCAN}/tx/${tx.hash}` }));
