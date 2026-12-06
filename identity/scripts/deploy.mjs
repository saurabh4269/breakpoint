// Deploy the ERC-8004 IdentityRegistry to Hedera testnet from the treasury key. Idempotent via state.json.
import fs from 'node:fs';
import path from 'node:path';
import { abi, publicClient, wallet, readJson, writeJson, STATE, ID_DIR, HASHSCAN } from './lib.mjs';

const S = readJson(STATE, {});
if (S.registry) { console.log('already deployed', S.registry); process.exit(0); }
const w = wallet('BP_TREASURY_PRIVATE_KEY');
const bytecode = fs.readFileSync(path.join(ID_DIR, 'build/IdentityRegistry.bin'), 'utf8').trim();
const gas = await publicClient.estimateGas({ account: w.account, data: bytecode });
const hash = await w.client.deployContract({ abi, bytecode, gas: (gas * 115n) / 100n });
const rcpt = await publicClient.waitForTransactionReceipt({ hash, pollingInterval: 2000, timeout: 180_000 });
if (rcpt.status !== 'success') throw new Error('deploy reverted ' + hash);
S.registry = rcpt.contractAddress;
S.deployTx = hash;
S.deployer = w.account.address;
S.deployedAt = new Date().toISOString();
writeJson(STATE, S);
console.log(`IdentityRegistry ${S.registry}\n  ${HASHSCAN}/contract/${S.registry}\n  ${HASHSCAN}/tx/${hash} gas=${rcpt.gasUsed}`);
