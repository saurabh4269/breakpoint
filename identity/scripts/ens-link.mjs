// ENSIP-25: on each agent's ENS name set text agent-registration[<ERC-7930 registry>][<agentId>] = "1".
// Writes through the fleet's PermissionedResolver with the ENS wallet, exactly like ens/set-records.mjs.
import { encodeFunctionData } from 'viem';
import { client, wallet as ensWallet, resolverAbi, dnsName, send as ensSend, readJson as readEns, NAMES_FILE, etherscanTx } from '../../ens/lib.mjs';
import { readJson, writeJson, STATE, erc7930 } from './lib.mjs';

const S = readJson(STATE, {});
if (!S.registry) throw new Error('run deploy.mjs and register.mjs first');
const resolver = readEns(NAMES_FILE).resolverAddress;
const w = ensWallet();
S.registry7930 = erc7930(296, S.registry);
for (const [name, a] of Object.entries(S.agents)) {
  const key = `agent-registration[${S.registry7930}][${a.agentId}]`;
  a.ensip25 = { key, value: '1' };
  let cur = null;
  try { cur = await client.getEnsText({ name: a.ens, key }); } catch {}
  if (cur === '1') { console.log(`${a.ens}: ${key} already set`); continue; }
  const call = encodeFunctionData({ abi: resolverAbi, functionName: 'setText', args: [dnsName(a.ens), key, '1'] });
  const { hash } = await ensSend(w, `ENSIP-25 ${a.ens}`, { address: resolver, abi: resolverAbi, functionName: 'multicall', args: [[call]] });
  a.ensip25.tx = hash;
  a.ensip25.txUrl = etherscanTx(hash);
  writeJson(STATE, S);
}
writeJson(STATE, S);
