// Resolves every Breakpoint name back through the Sepolia Universal Resolver (viem) and prints it.
// Discovery starts from the parent's agent-fleet text record, not from a hard-coded list.
import { client, readJson, NAMES_FILE } from './lib.mjs';
import { HEDERA_COIN_TYPE } from './fleet.mjs';

const parent = process.argv[2] || readJson(NAMES_FILE)?.parent;
const KEYS = ['description', 'url', 'agent-context', 'agent-fleet', 'agent-endpoint[x402]', 'agent-endpoint[a2a]', 'agent-endpoint[web]',
  'com.hedera.account', 'com.hedera.contract', 'hcs-topic', 'ladder-contract'];
async function show(name) {
  const [addr, hedera, resolver, ...texts] = await Promise.all([
    client.getEnsAddress({ name }).catch(() => null),
    client.getEnsAddress({ name, coinType: BigInt(HEDERA_COIN_TYPE) }).catch(() => null),
    client.getEnsResolver({ name }).catch(() => null),
    ...KEYS.map((key) => client.getEnsText({ name, key }).catch(() => null)),
  ]);
  console.log(`\n== ${name}  resolver=${resolver}`);
  console.log(`  addr(60)        ${addr}`);
  console.log(`  addr(chain 296) ${hedera}`);
  KEYS.forEach((k, i) => texts[i] != null && console.log(`  ${k.padEnd(22)} ${texts[i].replace(/\n/g, ' / ').slice(0, 160)}`));
  return texts[KEYS.indexOf('agent-fleet')];
}
const fleet = await show(parent);
for (const n of (fleet || '').split(',').filter(Boolean)) await show(n);
