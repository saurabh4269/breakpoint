// ERC-8004 Reputation Registry on Hedera testnet: deploy (treasury key), then the underwriter agent posts
// feedback on each solver agent for every solve the Ladder contract verified on-chain (revealed in
// solver/runs.jsonl). feedbackURI = the reveal tx on HashScan, feedbackHash = the reveal tx hash, so anyone
// can check the feedback against the chain. Note: the underwriter and the solvers are all Breakpoint's own
// agents, so this is internal feedback, labelled as such (tag2 carries the rung).
import fs from 'node:fs';
import path from 'node:path';
import { parseEventLogs } from 'viem';
import { publicClient, wallet, send, readJson, writeJson, STATE, ID_DIR, ROOT, HASHSCAN } from './lib.mjs';

const repAbi = JSON.parse(fs.readFileSync(path.join(ID_DIR, 'abi/ReputationRegistry.json'), 'utf8'));
const S = readJson(STATE);
if (!S.reputation) {
  const w = wallet('BP_TREASURY_PRIVATE_KEY');
  const bytecode = fs.readFileSync(path.join(ID_DIR, 'build/ReputationRegistry.bin'), 'utf8').trim();
  const args = [S.registry];
  const gas = await publicClient.estimateGas({ account: w.account, data: (await import('viem')).encodeDeployData({ abi: repAbi, bytecode, args }) });
  const hash = await w.client.deployContract({ abi: repAbi, bytecode, args, gas: (gas * 115n) / 100n });
  const rcpt = await publicClient.waitForTransactionReceipt({ hash, pollingInterval: 2000, timeout: 180_000 });
  if (rcpt.status !== 'success') throw new Error('deploy reverted ' + hash);
  S.reputation = rcpt.contractAddress;
  S.reputationDeployTx = hash;
  writeJson(STATE, S);
  console.log(`ReputationRegistry ${S.reputation}\n  ${HASHSCAN}/tx/${hash}`);
}

const ladder = readJson(path.join(ROOT, 'contracts/deployments/hedera-testnet.json')).address;
const solves = fs.readFileSync(path.join(ROOT, 'solver/runs.jsonl'), 'utf8').split('\n').filter(Boolean)
  .map((l) => { try { return JSON.parse(l); } catch { return null; } })
  .filter((r) => r?.event === 'revealed' && r.revealTx && S.agents[r.solver]);
S.feedback ||= [];
const uw = wallet('BP_UNDERWRITER_PRIVATE_KEY');
for (const r of solves) {
  if (S.feedback.some((f) => f.revealTx === r.revealTx)) continue;
  const rc = await publicClient.getTransactionReceipt({ hash: r.revealTx }).catch(() => null);
  if (rc?.status !== 'success') { console.log(`skip ${r.revealTx}: not a successful tx`); continue; }
  const agentId = BigInt(S.agents[r.solver].agentId);
  const tag2 = `rung-${r.rungId}-${r.bits}bit`;
  const { hash, rcpt } = await send(uw, {
    address: S.reputation, abi: repAbi, functionName: 'giveFeedback',
    args: [agentId, 100n, 0, 'verified-solve', tag2, `eip155:296:${ladder}`, `${HASHSCAN}/tx/${r.revealTx}`, r.revealTx],
  });
  const ev = parseEventLogs({ abi: repAbi, logs: rcpt.logs, eventName: 'NewFeedback' })[0];
  S.feedback.push({ solver: r.solver, agentId: Number(agentId), rungId: r.rungId, bits: r.bits, revealTx: r.revealTx, feedbackIndex: Number(ev.args.feedbackIndex), tx: hash });
  writeJson(STATE, S);
  console.log(`feedback ${r.solver} #${agentId} ${tag2}: ${HASHSCAN}/tx/${hash}`);
}
for (const [name, a] of Object.entries(S.agents)) {
  if (name === 'underwriter') continue;
  const [count, value] = await publicClient.readContract({ address: S.reputation, abi: repAbi, functionName: 'getSummary', args: [BigInt(a.agentId), [uw.account.address], '', ''] });
  console.log(`${name} summary from underwriter: count=${count} value=${value}`);
}
