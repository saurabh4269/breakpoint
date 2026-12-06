// Compile Ladder.sol with solc-js (evmVersion cancun). Writes abi/Ladder.json and build/Ladder.bin.
import solc from "solc";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = fs.readFileSync(path.join(root, "src/Ladder.sol"), "utf8");
const input = {
  language: "Solidity",
  sources: { "Ladder.sol": { content: source } },
  settings: {
    evmVersion: "cancun",
    viaIR: true,
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
  },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
const errs = (out.errors || []).filter((e) => e.severity === "error");
for (const e of out.errors || []) console.error(e.formattedMessage);
if (errs.length) process.exit(1);
const c = out.contracts["Ladder.sol"].Ladder;
fs.mkdirSync(path.join(root, "abi"), { recursive: true });
fs.mkdirSync(path.join(root, "build"), { recursive: true });
fs.writeFileSync(path.join(root, "abi/Ladder.json"), JSON.stringify(c.abi, null, 2) + "\n");
fs.writeFileSync(path.join(root, "build/Ladder.bin"), "0x" + c.evm.bytecode.object);
console.log(`compiled with solc ${solc.version()}: bytecode ${c.evm.bytecode.object.length / 2} bytes, runtime ${c.evm.deployedBytecode.object.length / 2} bytes`);
