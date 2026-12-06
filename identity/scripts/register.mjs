// Register each Breakpoint agent in the ERC-8004 IdentityRegistry from its OWN key, so the agent owns
// its identity NFT. agentURI points at the registration file served by the web app; on-chain metadata
// key "ens" carries the claimed ENS name (the ENSIP-25 "registry-to-ENS" starting point).
import { parseEventLogs, toHex } from 'viem';
import { abi, wallet, send, readJson, writeJson, STATE, AGENTS, agentURI, HASHSCAN } from './lib.mjs';

const S = readJson(STATE, {});
if (!S.registry) throw new Error('run deploy.mjs first');
S.agents ||= {};
for (const a of AGENTS) {
  if (S.agents[a.name]?.agentId != null) { console.log(`${a.name}: already agentId ${S.agents[a.name].agentId}`); continue; }
  const w = wallet(a.env);
  const { hash, rcpt } = await send(w, {
    address: S.registry, abi, functionName: 'register',
    args: [agentURI(a.name), [{ metadataKey: 'ens', metadataValue: toHex(a.ens) }]],
  });
  const ev = parseEventLogs({ abi, logs: rcpt.logs, eventName: 'Registered' })[0];
  S.agents[a.name] = { agentId: Number(ev.args.agentId), owner: w.account.address, ens: a.ens, hederaAccount: a.hedera, agentURI: agentURI(a.name), registerTx: hash };
  writeJson(STATE, S);
  console.log(`${a.name}: agentId ${ev.args.agentId} owner ${w.account.address}\n  ${HASHSCAN}/tx/${hash}`);
}
