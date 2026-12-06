// Two-way check for every agent, then write the public summary web/lib/generated/identity.json
// (which also feeds the registration files served at /agents/<name>.json).
//   Registry -> ENS (ENSIP-25 flow): read the "ens" metadata + agentURI from the ERC-8004 registry on
//     Hedera, build agent-registration[<ERC-7930 registry>][<agentId>] and resolve it on that ENS name.
//   ENS -> registry: the ENS name's addr equals the NFT owner, and the registration file at agentURI lists
//     the ENS name as a service and this registry entry under registrations.
import { hexToString } from 'viem';
import { client as ens } from '../../ens/lib.mjs';
import { abi, publicClient, readJson, writeJson, STATE, GENERATED, HASHSCAN, SITE, erc7930, ROOT } from './lib.mjs';
import path from 'node:path';

const S = readJson(STATE);
const names = readJson(path.join(ROOT, 'ens/names.json'));
const ensRec = Object.fromEntries(names.names.map((n) => [n.name, n]));
const reg7930 = erc7930(296, S.registry);
const agentRegistry = `eip155:296:${S.registry}`;
const hcs14 = readJson(path.join(path.dirname(STATE), 'hcs14.json'), {});

const out = [];
for (const [name, a] of Object.entries(S.agents)) {
  const id = BigInt(a.agentId);
  const [uri, owner, wallet, ensBytes] = await Promise.all([
    publicClient.readContract({ address: S.registry, abi, functionName: 'tokenURI', args: [id] }),
    publicClient.readContract({ address: S.registry, abi, functionName: 'ownerOf', args: [id] }),
    publicClient.readContract({ address: S.registry, abi, functionName: 'getAgentWallet', args: [id] }),
    publicClient.readContract({ address: S.registry, abi, functionName: 'getMetadata', args: [id, 'ens'] }),
  ]);
  const claimedEns = hexToString(ensBytes);
  const key = `agent-registration[${reg7930}][${a.agentId}]`;
  const text = await ens.getEnsText({ name: claimedEns, key }).catch(() => null);
  const ensAddr = await ens.getEnsAddress({ name: claimedEns }).catch(() => null);
  let file = null;
  // FILE_BASE=http://localhost:3000 checks a local dev server before the site is redeployed.
  const fileUrl = process.env.FILE_BASE ? uri.replace(SITE, process.env.FILE_BASE) : uri;
  try { const r = await fetch(fileUrl); if (r.ok) file = await r.json(); } catch {}
  const fileOk = file
    ? file.services?.some((s) => s.name === 'ENS' && s.endpoint === claimedEns) &&
      file.registrations?.some((r) => r.agentRegistry.toLowerCase() === agentRegistry.toLowerCase() && Number(r.agentId) === a.agentId)
    : null;
  const check = {
    registryToEns: !!text,
    ensText: text,
    ensAddrMatchesOwner: !!ensAddr && ensAddr.toLowerCase() === owner.toLowerCase(),
    agentUriOnChain: uri,
    claimedEnsOnChain: claimedEns,
    registrationFileServed: file !== null,
    registrationFileLinksBack: fileOk,
    registrationFileCheckedAt: fileUrl,
    checkedAt: new Date().toISOString(),
  };
  const r = ensRec[a.ens];
  console.log(`${name} #${a.agentId}: ENSIP-25 ${check.registryToEns ? 'OK' : 'MISSING'} | ENS addr == NFT owner ${check.ensAddrMatchesOwner} | file ${fileOk === null ? 'not served yet' : fileOk ? 'links back' : 'MISMATCH'}`);
  out.push({
    name, agentId: a.agentId, owner, agentWallet: wallet, hederaAccount: a.hederaAccount, ens: a.ens,
    agentURI: uri, registerTx: a.registerTx, registerTxUrl: `${HASHSCAN}/tx/${a.registerTx}`,
    ensip25: { key, value: '1', tx: a.ensip25?.tx ?? null, txUrl: a.ensip25?.txUrl ?? null },
    ensAppUrl: `https://sepolia.app.ens.domains/${a.ens}`,
    description: r?.records?.description ?? '',
    x402: r?.records?.['agent-endpoint[x402]'] ?? null,
    a2a: r?.records?.['agent-endpoint[a2a]'] ?? null,
    hcs14: hcs14[name] ?? null,
    feedback: (S.feedback || []).filter((f) => f.solver === name).map((f) => ({ ...f, txUrl: `${HASHSCAN}/tx/${f.tx}`, revealTxUrl: `${HASHSCAN}/tx/${f.revealTx}` })),
    check,
  });
}

writeJson(GENERATED, {
  standard: 'ERC-8004 Identity Registry (v2.0.0 interface, non-upgradeable port) + ENSIP-25',
  chainId: 296,
  registry: S.registry,
  registryUrl: `${HASHSCAN}/contract/${S.registry}`,
  agentRegistry,
  registry7930: reg7930,
  deployTx: S.deployTx,
  deployTxUrl: `${HASHSCAN}/tx/${S.deployTx}`,
  reputation: S.reputation ?? null,
  reputationUrl: S.reputation ? `${HASHSCAN}/contract/${S.reputation}` : null,
  reputationDeployTxUrl: S.reputationDeployTx ? `${HASHSCAN}/tx/${S.reputationDeployTx}` : null,
  feedbackNote: 'Feedback is posted by the underwriter agent for each solve the Ladder contract verified. All agents are Breakpoint-run, so this is internal feedback.',
  ensResolver: names.resolverAddress,
  site: SITE,
  agents: out,
});
console.log('wrote', GENERATED);
