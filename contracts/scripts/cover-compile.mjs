// Compile BreakCover.sol with solc-js (cancun, viaIR). Writes abi/BreakCover.json and build/BreakCover.bin.
import solc from "solc";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const input = {
  language: "Solidity",
  sources: { "BreakCover.sol": { content: fs.readFileSync(path.join(root, "src/BreakCover.sol"), "utf8") } },
  settings: {
    evmVersion: "cancun",
    viaIR: true,
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } },
  },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
for (const e of out.errors || []) console.error(e.formattedMessage);
if ((out.errors || []).some((e) => e.severity === "error")) process.exit(1);
const c = out.contracts["BreakCover.sol"].BreakCover;
fs.mkdirSync(path.join(root, "abi"), { recursive: true });
fs.mkdirSync(path.join(root, "build"), { recursive: true });
fs.writeFileSync(path.join(root, "abi/BreakCover.json"), JSON.stringify(c.abi, null, 2) + "\n");
fs.writeFileSync(path.join(root, "build/BreakCover.bin"), "0x" + c.evm.bytecode.object);
console.log(`compiled BreakCover with solc ${solc.version()}: bytecode ${c.evm.bytecode.object.length / 2} bytes, runtime ${c.evm.deployedBytecode.object.length / 2} bytes`);
