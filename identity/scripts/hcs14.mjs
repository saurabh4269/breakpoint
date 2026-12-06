// HCS-14 Universal Agent IDs (AID target) for each agent, with the Hashgraph Online standards SDK.
// The AID is a deterministic SHA-384 hash of six canonical fields; routing params point at the
// ERC-8004 entry (uid = agentId), the agent's CAIP-10 account on Hedera (nativeId) and its ENS name (domain).
import { createUaid, parseHcs14Did } from '@hashgraphonline/standards-sdk';
import path from 'node:path';
import { readJson, writeJson, STATE } from './lib.mjs';

const S = readJson(STATE);
const out = {};
for (const [name, a] of Object.entries(S.agents)) {
  const nativeId = `eip155:296:${a.owner}`;
  const uaid = await createUaid(
    { registry: 'erc-8004', name: a.ens, version: '1.0.0', protocol: name === 'underwriter' ? 'a2a' : 'other', nativeId, skills: [] },
    { uid: String(a.agentId), registry: 'erc-8004', proto: name === 'underwriter' ? 'a2a' : undefined, nativeId, domain: a.ens },
  );
  parseHcs14Did(uaid);
  out[name] = uaid;
  console.log(name, uaid);
}
writeJson(path.join(path.dirname(STATE), 'hcs14.json'), out);
