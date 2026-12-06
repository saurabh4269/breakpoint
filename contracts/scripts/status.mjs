// Print the live ladder state and sync bountyTinybar into deployments/hedera-testnet.json.
import fs from "node:fs";
import { abi, publicClient, DEPLOYMENT_PATH } from "./lib.mjs";
const dep = JSON.parse(fs.readFileSync(DEPLOYMENT_PATH, "utf8"));
const n = Number(await publicClient.readContract({ address: dep.address, abi, functionName: "rungCount" }));
for (let i = 0; i < n; i++) {
  const g = await publicClient.readContract({ address: dep.address, abi, functionName: "getRung", args: [BigInt(i)] });
  const e = dep.rungs.find((x) => x.rungId === i);
  if (e) e.bountyTinybar = Number(g.bounty);
  const solved = g.solver !== "0x0000000000000000000000000000000000000000";
  console.log(JSON.stringify({ rungId: i, bits: e?.bits, b: Number(g.b), shape: e?.shape, bountyHbar: Number(g.bounty) / 1e8, status: solved ? "solved" : "open", solver: solved ? g.solver : null, k: solved ? String(g.k) : null }));
}
fs.writeFileSync(DEPLOYMENT_PATH, JSON.stringify(dep, null, 2) + "\n");
