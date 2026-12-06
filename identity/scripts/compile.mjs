// Compile src/IdentityRegistry.sol and src/ReputationRegistry.sol with solc-js (cancun, like contracts/).
// ReputationRegistry needs viaIR (stack too deep without it, same as upstream); IdentityRegistry is
// built without it, which is how the deployed bytecode was produced. Writes abi/ and build/.
import solc from 'solc';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const findImports = (p) => {
  const f = path.join(root, 'node_modules', p);
  return fs.existsSync(f) ? { contents: fs.readFileSync(f, 'utf8') } : { error: 'not found ' + p };
};
fs.mkdirSync(path.join(root, 'abi'), { recursive: true });
fs.mkdirSync(path.join(root, 'build'), { recursive: true });
for (const [n, viaIR] of [['IdentityRegistry', false], ['ReputationRegistry', true]]) {
  const input = {
    language: 'Solidity',
    sources: { [`${n}.sol`]: { content: fs.readFileSync(path.join(root, `src/${n}.sol`), 'utf8') } },
    settings: {
      evmVersion: 'cancun',
      viaIR,
      optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  };
  const out = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
  for (const e of out.errors || []) if (e.severity === 'error') console.error(e.formattedMessage);
  if ((out.errors || []).some((e) => e.severity === 'error')) process.exit(1);
  const c = out.contracts[`${n}.sol`][n];
  fs.writeFileSync(path.join(root, `abi/${n}.json`), JSON.stringify(c.abi, null, 2) + '\n');
  fs.writeFileSync(path.join(root, `build/${n}.bin`), '0x' + c.evm.bytecode.object);
  console.log(`${n}: solc ${solc.version()}, ${c.evm.bytecode.object.length / 2} bytes`);
}
