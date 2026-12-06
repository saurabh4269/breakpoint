import { readFileSync } from "node:fs";
import solc from "solc";

export function compile() {
  const names = ["BitcoinRung", "SignetBounty"];
  const sources = Object.fromEntries(names.map((name) => {
    const file = `${name}.sol`;
    return [file, { content: readFileSync(new URL(file, import.meta.url), "utf8") }];
  }));
  const output = JSON.parse(solc.compile(JSON.stringify({
    language: "Solidity",
    sources,
    settings: {
      evmVersion: "cancun",
      viaIR: true,
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
    },
  })));
  const errors = (output.errors ?? []).filter(({ severity }) => severity === "error");
  if (errors.length) throw new Error(errors.map(({ formattedMessage }) => formattedMessage).join("\n"));
  return Object.fromEntries(names.map((name) => {
    const { abi, evm } = output.contracts[`${name}.sol`][name];
    return [name, { abi, bytecode: `0x${evm.bytecode.object}` }];
  }));
}

if (import.meta.url === new URL(process.argv[1], "file:").href) {
  for (const [name, { bytecode }] of Object.entries(compile())) {
    console.log(`${name}: ${(bytecode.length - 2) / 2} init bytes`);
  }
}
