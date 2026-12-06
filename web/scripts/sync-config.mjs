// Copies the shared JSON outputs (deployment, ABI, ENS names, HCS topic) into lib/generated
// so the app can import them statically. A missing source keeps the existing copy, or writes null.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(web, "..");
const out = join(web, "lib", "generated");
mkdirSync(out, { recursive: true });

const sources = {
  "deployment.json": "contracts/deployments/hedera-testnet.json",
  "ladder-abi.json": "contracts/abi/Ladder.json",
  "ens-names.json": "ens/names.json",
  "topic.json": "agents/underwriter/topic.json",
};

for (const [name, rel] of Object.entries(sources)) {
  const src = join(root, rel);
  const dest = join(out, name);
  if (existsSync(src)) {
    const parsed = JSON.parse(readFileSync(src, "utf8"));
    writeFileSync(dest, JSON.stringify(parsed, null, 2) + "\n");
    console.log(`sync-config: ${rel} -> lib/generated/${name}`);
  } else if (!existsSync(dest)) {
    writeFileSync(dest, "null\n");
    console.log(`sync-config: ${rel} missing, wrote null`);
  }
}

// Public wallet addresses (never keys) so the UI can label who did what.
const envPath = join(root, ".env");
const roles = { TREASURY: "treasury", UNDERWRITER: "underwriter", SOLVER1: "solver-1", SOLVER2: "solver-2", BUYER: "buyer" };
if (existsSync(envPath)) {
  const wallets = {};
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^BP_([A-Z0-9]+)_EVM_ADDRESS=(0x[0-9a-fA-F]{40})\s*$/);
    if (m && roles[m[1]]) wallets[roles[m[1]]] = m[2].toLowerCase();
  }
  writeFileSync(join(out, "wallets.json"), JSON.stringify(wallets, null, 2) + "\n");
  console.log(`sync-config: wallets.json (${Object.keys(wallets).length} public addresses)`);
} else if (!existsSync(join(out, "wallets.json"))) {
  writeFileSync(join(out, "wallets.json"), "{}\n");
}

// ENS parent name only (the state file also holds a registration secret, which is not copied).
const ensState = join(root, "ens", "state.json");
if (existsSync(ensState)) {
  const { parent } = JSON.parse(readFileSync(ensState, "utf8"));
  writeFileSync(join(out, "ens-parent.json"), JSON.stringify({ parent: parent ?? null }) + "\n");
} else if (!existsSync(join(out, "ens-parent.json"))) {
  writeFileSync(join(out, "ens-parent.json"), JSON.stringify({ parent: null }) + "\n");
}
