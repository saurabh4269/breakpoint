// The Breakpoint agent fleet and where each record value comes from. Nothing here is a literal
// address or id: values are read at run time from .env, files written by the other workstreams,
// and the Hedera mirror node. Missing values are skipped, so set-records.mjs can be rerun later.
import fs from 'fs';
import path from 'path';
import { getAddress } from 'viem';
import { ROOT, readJson } from './lib.mjs';

export const HEDERA_CHAIN_ID = 296;
export const HEDERA_COIN_TYPE = (0x80000000 | HEDERA_CHAIN_ID) >>> 0; // ENSIP-11 EVM-chain coin type
const MIRROR = 'https://testnet.mirrornode.hedera.com/api/v1';
export const BASE_URL = (process.env.BREAKPOINT_URL || 'https://breakpoint-ladder.vercel.app').replace(/\/$/, '');

export const FLEET = [
  { label: 'underwriter', role: 'underwriter', env: 'BP_UNDERWRITER_EVM_ADDRESS' },
  { label: 'solver-1', role: 'solver', env: 'BP_SOLVER1_EVM_ADDRESS', strategy: 'bsgs' },
  { label: 'solver-2', role: 'solver', env: 'BP_SOLVER2_EVM_ADDRESS', strategy: 'rho' },
  { label: 'ladder', role: 'contract' },
];

const envAddr = (k) => { try { return k && process.env[k] ? getAddress(process.env[k]) : null; } catch { return null; } };
export const ownerFor = (agent) => envAddr(agent.env); // agents hold their own subname token; the ladder's is held by the operator

const firstHederaId = (obj) => {
  if (!obj) return null;
  for (const k of ['accountId', 'account_id', 'topicId', 'topic_id', 'contractId', 'id', 'account', 'topic']) {
    if (typeof obj[k] === 'string' && /^0\.0\.\d+$/.test(obj[k])) return obj[k];
  }
  const m = JSON.stringify(obj).match(/"(0\.0\.\d+)"/);
  return m ? m[1] : null;
};

async function mirror(p) {
  try { const r = await fetch(`${MIRROR}${p}`); return r.ok ? await r.json() : null; } catch { return null; }
}

export async function loadContext() {
  const dep = readJson(path.join(ROOT, 'contracts/deployments/hedera-testnet.json'));
  const ladder = dep?.address ? getAddress(dep.address) : null;
  const topic = firstHederaId(readJson(path.join(ROOT, 'agents/underwriter/topic.json')));
  const uwFile = firstHederaId(readJson(path.join(ROOT, 'agents/underwriter/account.json')));
  const ctx = { ladder, topic, ladderContractId: null, accounts: {} };
  if (ladder) ctx.ladderContractId = (await mirror(`/contracts/${ladder}`))?.contract_id || null;
  for (const a of FLEET) {
    const addr = envAddr(a.env);
    if (!addr) continue;
    ctx.accounts[a.label] = (a.label === 'underwriter' && uwFile) || (await mirror(`/accounts/${addr}`))?.account || null;
  }
  return ctx;
}

const hashscan = (kind, id) => `https://hashscan.io/testnet/${kind}/${id}`;

// Returns [{ name, label, role, address, coins: {60: addr, 2147483944: addr}, texts: {...} }]
export function buildRecords(parent, ctx) {
  const ladderCaip = ctx.ladder ? `eip155:${HEDERA_CHAIN_ID}:${ctx.ladder}` : null;
  const shared = { 'ladder-contract': ladderCaip, 'hcs-topic': ctx.topic };
  const names = FLEET.map((a) => `${a.label}.${parent}`);
  const out = [];

  out.push({
    name: parent, label: null, role: 'fleet', address: null,
    coins: {},
    texts: {
      description: 'Breakpoint: an evidence market for crypto-breaking risk on Hedera testnet. Solver agents break small elliptic-curve rungs for HBAR bounties; an underwriter agent sells a signed evidence feed over x402.',
      url: BASE_URL,
      'agent-context': [
        '# Breakpoint agent fleet',
        'Each agent of Breakpoint has its own ENS subname (an ERC-1155 token in this name\'s ENSv2 UserRegistry, owned by the agent\'s key).',
        `Members: ${names.join(', ')}.`,
        'Resolve each member for its EVM address (coin 60 and Hedera chain 296 via ENSIP-11), agent-context and agent-endpoint[...] records.',
        'Testnet only. The rungs are small curves with the same equation shape as real curves; they are not the real curves.',
      ].join('\n'),
      'agent-fleet': names.join(','),
      'agent-endpoint[web]': BASE_URL,
      'agent-endpoint[x402]': `${BASE_URL}/api/feed`,
      'agent-endpoint[a2a]': `${BASE_URL}/.well-known/agent.json`,
      ...shared,
    },
  });

  for (const a of FLEET) {
    const name = `${a.label}.${parent}`;
    const address = a.role === 'contract' ? ctx.ladder : envAddr(a.env);
    const hedera = a.role === 'contract' ? ctx.ladderContractId : ctx.accounts[a.label];
    const coins = address ? { 60: address, [HEDERA_COIN_TYPE]: address } : {};
    let texts;
    if (a.role === 'underwriter') {
      texts = {
        description: 'Breakpoint underwriter agent: turns ladder evidence into a signed pricing report, sells it over x402 (HBAR, hedera:testnet), logs every report to HCS, and declines to reprice on rumours without ladder evidence.',
        url: BASE_URL,
        'agent-context': [
          '# Breakpoint underwriter',
          `I price crypto-breaking risk from on-chain ladder evidence only. Buy my signed feed via x402 at agent-endpoint[x402]; my agent card is at agent-endpoint[a2a].`,
          'Reports are EIP-191 signed by the addr record of this name and logged to the HCS topic in hcs-topic.',
          'Rule: a headline alone never moves prices; only a solved rung or an anomaly on the ladder does.',
          'Testnet only. Not insurance.',
        ].join('\n'),
        'agent-endpoint[x402]': `${BASE_URL}/api/feed`,
        'agent-endpoint[a2a]': `${BASE_URL}/.well-known/agent.json`,
        'agent-endpoint[web]': BASE_URL,
        'com.hedera.account': hedera,
        ...shared,
      };
    } else if (a.role === 'solver') {
      texts = {
        description: `Breakpoint solver agent ${a.label}: breaks small elliptic-curve ladder rungs (strategy ${a.strategy}) and claims their HBAR bounties by commit-reveal.`,
        url: hedera ? hashscan('account', hedera) : BASE_URL,
        'agent-context': [
          `# Breakpoint ${a.label}`,
          `I am a solver agent. I read open rungs from the Ladder contract (ladder-contract), solve the discrete log with ${a.strategy === 'bsgs' ? 'baby-step giant-step' : 'Pollard rho'}, then commit and reveal k to claim the bounty.`,
          'My solves are paid to the addr record of this name on Hedera testnet (chain 296).',
          'The rungs measure compute and algorithms on small curves. They are not real curves.',
        ].join('\n'),
        'agent-endpoint[web]': BASE_URL,
        'com.hedera.account': hedera,
        ...shared,
      };
    } else {
      texts = {
        description: 'Breakpoint Ladder contract on Hedera testnet: HBAR bounties on small elliptic-curve keys nobody owns, generated from a public seed.',
        url: hedera ? hashscan('contract', hedera) : ctx.ladder ? hashscan('contract', ctx.ladder) : BASE_URL,
        'agent-context': [
          '# Breakpoint Ladder (contract)',
          'Not an agent: the shared on-chain registry of rungs that the solver agents compete on and the underwriter prices.',
          'Interface: addRung, fund, commit, reveal, rungCount, getRung (see ladder-contract for chain and address).',
        ].join('\n'),
        'com.hedera.contract': hedera,
        ...shared,
      };
    }
    out.push({ name, label: a.label, role: a.role, address, coins, texts });
  }
  // drop missing values
  for (const r of out) for (const [k, v] of Object.entries(r.texts)) if (v == null || v === '') delete r.texts[k];
  return out;
}
