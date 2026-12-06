// Sets (or updates) every ENS record of the Breakpoint fleet, one multicall tx per name, skipping
// values that are already on chain and values that are not known yet. Rerun any time:
//   cd ens && BREAKPOINT_URL=https://<final-url> node set-records.mjs
import { encodeFunctionData } from 'viem';
import { client, wallet, resolverAbi, dnsName, send, readJson, writeJson, STATE_FILE, NAMES_FILE, etherscanTx } from './lib.mjs';
import { loadContext, buildRecords } from './fleet.mjs';

const S = readJson(STATE_FILE);
if (!S?.resolver || !S?.parent) throw new Error('run register.mjs first');
const w = wallet();
const ctx = await loadContext();
console.log('context', JSON.stringify(ctx));
const recs = buildRecords(S.parent, ctx);
const prev = readJson(NAMES_FILE, { names: [] });
const prevTxs = Object.fromEntries((prev.names || []).map((n) => [n.name, n.txs || []]));

const sameAddr = (a, b) => a && b && a.toLowerCase() === b.toLowerCase();
for (const r of recs) {
  const dns = dnsName(r.name);
  const calls = [];
  for (const [coin, addr] of Object.entries(r.coins)) {
    let cur = null;
    try { cur = await client.getEnsAddress({ name: r.name, coinType: BigInt(coin) }); } catch {}
    if (!sameAddr(cur, addr)) calls.push(encodeFunctionData({ abi: resolverAbi, functionName: 'setAddress', args: [dns, BigInt(coin), addr] }));
  }
  for (const [key, value] of Object.entries(r.texts)) {
    let cur = null;
    try { cur = await client.getEnsText({ name: r.name, key }); } catch {}
    if (cur !== value) calls.push(encodeFunctionData({ abi: resolverAbi, functionName: 'setText', args: [dns, key, value] }));
  }
  r.txs = [...(prevTxs[r.name] || [])];
  if (!calls.length) { console.log(`${r.name}: up to date`); continue; }
  const { hash } = await send(w, `records ${r.name} (${calls.length} setters)`, { address: S.resolver, abi: resolverAbi, functionName: 'multicall', args: [calls] }, S.txs);
  r.txs.push({ hash, url: etherscanTx(hash), setters: calls.length, at: new Date().toISOString() });
}
writeJson(STATE_FILE, S);

const sub = S.subnames || {};
writeJson(NAMES_FILE, {
  parent: S.parent,
  chainId: 11155111,
  ensVersion: 'ENSv2 (Sepolia)',
  resolverAddress: S.resolver,
  subregistryAddress: S.subregistry,
  registeredTx: S.registeredTx,
  registeredTxUrl: etherscanTx(S.registeredTx),
  ensApp: `https://sepolia.app.ens.domains/${S.parent}`,
  names: recs.map((r) => ({
    name: r.name,
    role: r.role,
    address: r.address,
    tokenOwner: r.label ? sub[r.label]?.owner || null : null,
    subnameTx: r.label ? sub[r.label]?.tx || null : S.registeredTx,
    records: { ...Object.fromEntries(Object.entries(r.coins).map(([c, a]) => [`addr(${c})`, a])), ...r.texts },
    txs: r.txs,
  })),
  setupTxs: S.txs,
});
console.log('wrote', NAMES_FILE);
await import('./verify.mjs');
