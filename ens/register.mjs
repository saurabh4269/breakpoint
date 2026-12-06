// Breakpoint ENSv2 (Sepolia) registration:
//  1. deploy a dedicated PermissionedResolver proxy (VerifiableFactory)
//  2. deploy a UserRegistry proxy (VerifiableFactory) = the subregistry holding the agent fleet
//  3. register <parent>.eth via ETHRegistrar (MockUSDC mint+approve, commit, wait 65 s, register) with
//     that resolver and that subregistry
//  4. register each agent label (underwriter, solver-1, solver-2, ladder) as an ERC-1155 token in the
//     UserRegistry, owned by the agent's own EVM address, resolving through the shared resolver
//  5. run set-records.mjs (text + addr records, batched with multicall)
// Idempotent: progress is kept in ens/state.json, so a rerun resumes where it stopped.
import { encodeFunctionData, keccak256, stringToHex, labelhash, zeroAddress, zeroHash, erc20Abi, parseAbi, parseEventLogs, toHex } from 'viem';
import { client, wallet, A, regAbi, registryAbi, factoryAbi, resolverAbi, send, readJson, writeJson, STATE_FILE } from './lib.mjs';
import { FLEET, ownerFor } from './fleet.mjs';

const CANDIDATES = (process.env.ENS_PARENT_CANDIDATES || 'breakpoint,breakpointmarket,breakpoint-ladder,bkpt').split(',');
const DURATION = 31536000n; // 1 year (>= MIN_REGISTER_DURATION of 28 days)

// EnhancedAccessControl roles are one bit per nibble; admin role = role << 128.
const R = { REGISTRAR: 1n << 0n, REGISTER_RESERVED: 1n << 4n, SET_PARENT: 1n << 8n, UNREGISTER: 1n << 12n, RENEW: 1n << 16n,
  SET_SUBREGISTRY: 1n << 20n, SET_RESOLVER: 1n << 24n, CAN_TRANSFER: 1n << 28n, SET_URI: 1n << 36n, UPGRADE: 1n << 124n };
const withAdmin = (x) => x | (x << 128n);
const ROOT_ROLES = [R.REGISTRAR, R.REGISTER_RESERVED, R.SET_PARENT, R.UNREGISTER, R.RENEW, R.SET_SUBREGISTRY, R.SET_RESOLVER, R.SET_URI, R.UPGRADE]
  .reduce((a, r) => a | withAdmin(r), 0n);
// Agent token roles: may change its own resolver, attach its own sub-registry, renew, transfer.
const TOKEN_ROLES = withAdmin(R.SET_RESOLVER) | withAdmin(R.SET_SUBREGISTRY) | withAdmin(R.RENEW) | (R.CAN_TRANSFER << 128n);
const RESOLVER_ALL = BigInt('0x' + '1'.repeat(64));

const w = wallet();
const me = w.account.address;
const S = readJson(STATE_FILE, { txs: [] });
const save = () => writeJson(STATE_FILE, S);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function deployProxy(key, impl, saltTag, initData) {
  if (S[key]) return S[key];
  const salt = BigInt(keccak256(stringToHex(`${saltTag}|${me}`)));
  const { receipt } = await send(w, `deploy ${key}`, { address: A.VerifiableFactory, abi: factoryAbi, functionName: 'deployProxy', args: [impl, salt, initData] }, S.txs);
  S[key] = parseEventLogs({ abi: factoryAbi, eventName: 'ProxyDeployed', logs: receipt.logs })[0].args.proxyAddress;
  save();
  console.log(key, S[key]);
  return S[key];
}

console.log('owner', me);
// 1. resolver
await deployProxy('resolver', A.PermissionedResolverImpl, 'breakpoint-resolver-v1',
  encodeFunctionData({ abi: resolverAbi, functionName: 'initialize', args: [[{ account: me, roleBitmap: RESOLVER_ALL }], []] }));
// 2. subregistry
await deployProxy('subregistry', A.UserRegistryImpl, 'breakpoint-fleet-registry-v1',
  encodeFunctionData({ abi: parseAbi(['function initialize((address account,uint256 roleBitmap)[] grants)']), args: [[{ account: me, roleBitmap: ROOT_ROLES }]] }));

// 3. parent
if (!S.label) {
  for (const l of CANDIDATES) {
    const ok = await client.readContract({ address: A.ETHRegistrar, abi: regAbi, functionName: 'isAvailable', args: [l] });
    console.log('available?', `${l}.eth`, ok);
    if (ok) { S.label = l; break; }
  }
  if (!S.label) throw new Error('no candidate parent name available');
  S.parent = `${S.label}.eth`;
  S.secret = keccak256(toHex(crypto.randomUUID()));
  save();
}
const label = S.label;
if (!S.registeredTx) {
  const [base, premium] = await client.readContract({ address: A.ETHRegistrar, abi: regAbi, functionName: 'getRegisterPrice', args: [label, DURATION, A.MockUSDC] });
  const price = base + premium;
  console.log('price (MockUSDC, 6 dp)', price);
  const bal = await client.readContract({ address: A.MockUSDC, abi: erc20Abi, functionName: 'balanceOf', args: [me] });
  if (bal < price) await send(w, 'MockUSDC.mint', { address: A.MockUSDC, abi: parseAbi(['function mint(address to,uint256 amount)']), functionName: 'mint', args: [me, price * 2n] }, S.txs);
  const allowance = await client.readContract({ address: A.MockUSDC, abi: erc20Abi, functionName: 'allowance', args: [me, A.ETHRegistrar] });
  if (allowance < price) await send(w, 'MockUSDC.approve', { address: A.MockUSDC, abi: erc20Abi, functionName: 'approve', args: [A.ETHRegistrar, price] }, S.txs);
  const commitment = await client.readContract({ address: A.ETHRegistrar, abi: regAbi, functionName: 'makeCommitment',
    args: [label, me, S.secret, S.subregistry, S.resolver, DURATION, zeroHash] });
  let at = await client.readContract({ address: A.ETHRegistrar, abi: regAbi, functionName: 'commitmentAt', args: [commitment] });
  if (at === 0n) {
    await send(w, 'ETHRegistrar.commit', { address: A.ETHRegistrar, abi: regAbi, functionName: 'commit', args: [commitment] }, S.txs);
    at = await client.readContract({ address: A.ETHRegistrar, abi: regAbi, functionName: 'commitmentAt', args: [commitment] });
  }
  const now = (await client.getBlock()).timestamp;
  const wait = Number(at) + 65 - Number(now);
  if (wait > 0) { console.log(`waiting ${wait}s for MIN_COMMITMENT_AGE`); await sleep(wait * 1000); }
  const { hash } = await send(w, `ETHRegistrar.register ${S.parent}`, { address: A.ETHRegistrar, abi: regAbi, functionName: 'register',
    args: [label, me, S.secret, S.subregistry, S.resolver, DURATION, A.MockUSDC, zeroHash] }, S.txs);
  S.registeredTx = hash;
  save();
}
// make sure the parent points at our subregistry (covers names registered before this step existed)
const sub = await client.readContract({ address: A.ETHRegistry, abi: registryAbi, functionName: 'getSubregistry', args: [label] });
if (sub.toLowerCase() !== S.subregistry.toLowerCase())
  await send(w, 'ETHRegistry.setSubregistry', { address: A.ETHRegistry, abi: registryAbi, functionName: 'setSubregistry', args: [BigInt(labelhash(label)), S.subregistry] }, S.txs);
// tell the subregistry its canonical parent (lets indexers / the ENS app name it)
if (!S.parentSet) {
  try {
    await send(w, 'UserRegistry.setParent', { address: S.subregistry, abi: registryAbi, functionName: 'setParent', args: [A.ETHRegistry, label] }, S.txs);
    S.parentSet = true; save();
  } catch (e) { console.log('setParent skipped:', e.shortMessage || e.message); }
}

// 4. subnames as tokens in the UserRegistry
const parentExpiry = await client.readContract({ address: A.ETHRegistry, abi: registryAbi, functionName: 'getExpiry', args: [BigInt(labelhash(label))] });
S.subnames ||= {};
for (const agent of FLEET) {
  if (S.subnames[agent.label]) continue;
  const owner = ownerFor(agent) || me;
  const { hash } = await send(w, `UserRegistry.register ${agent.label}.${S.parent}`, { address: S.subregistry, abi: registryAbi, functionName: 'register',
    args: [agent.label, owner, zeroAddress, S.resolver, TOKEN_ROLES, parentExpiry] }, S.txs);
  S.subnames[agent.label] = { owner, tx: hash };
  save();
}
console.log('registration done; now setting records');
await import('./set-records.mjs');
