// Adapted from the hackathon context pack's live-tested Bloxchain write flow.
import { setTimeout as delay } from "node:timers/promises";
import { loadEnvFile } from "node:process";
import { closeSync, existsSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import official from "@bloxchain/contracts/official-deployed-addresses.json" with { type: "json" };
import {
  assertNetworkIsOfficial,
  assertOwnedAccount,
  createBitmapFromActions,
  EngineBlox,
  getBitValue,
  getOfficialAddress,
  getOfficialBasicMint,
  GuardController,
  GUARD_CONTROLLER_FUNCTION_SELECTORS as GUARD_SELECTORS,
  MetaTransactionSigner,
  resolveOfficialNetwork,
  TxAction,
} from "@bloxchain/sdk";
import {
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  erc20Abi,
  getAddress,
  http,
  keccak256,
  parseAbi,
  toHex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";

export const MOCK_USDC = getAddress("0x240b0316df57887dbbe58b586508b19e633a14aa");
export const MOCK_DAI = getAddress("0xf6fac8a58a0be13b9197f27c41b73162fe32572b");
export const TRANSFER = EngineBlox.ERC20_TRANSFER_SELECTOR;
export const TIMELOCK = 86_400n;
export const EXPLORER = "https://sepolia.etherscan.io";

const envPath = fileURLToPath(new URL("../.env", import.meta.url));
const accountAbi = parseAbi([
  "function getBroadcasters() view returns (address[])",
  "function getRecovery() view returns (address)",
  "function getTimeLockPeriodSec() view returns (uint256)",
]);

export const accountProof = (address) => ({ address, etherscan: `${EXPLORER}/address/${address}` });
export const txProof = (tx) => ({ tx, etherscan: `${EXPLORER}/tx/${tx}` });

function walletAccount(name) {
  const key = process.env[name]?.replace(/^0x/i, "");
  if (!key || !/^[0-9a-f]{64}$/i.test(key)) throw new Error(`Set ${name} to a Sepolia private key.`);
  try {
    return privateKeyToAccount(`0x${key}`);
  } catch {
    throw new Error(`Invalid Sepolia private key in ${name}.`);
  }
}

function optionalAddress(name, fallbackKey) {
  return process.env[name] ? getAddress(process.env[name]) : walletAccount(fallbackKey).address;
}

export async function run(step) {
  if (existsSync(envPath)) loadEnvFile(envPath);
  const statePath = process.env.BLOX_STATE_PATH
    ? resolve(process.env.BLOX_STATE_PATH)
    : fileURLToPath(new URL(".state.json", import.meta.url));
  let lock;
  try {
    lock = openSync(`${statePath}.lock`, "wx", 0o600);
    const owner = walletAccount("BLOX_OWNER_PRIVATE_KEY");
    const broadcaster = walletAccount("BLOX_BROADCASTER_PRIVATE_KEY");
    const rpc = process.env.BLOX_SEPOLIA_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";
    const publicClient = createPublicClient({ chain: sepolia, transport: http(rpc), pollingInterval: 3_000 });
    if (await publicClient.getChainId() !== sepolia.id) throw new Error("Governance scripts require Sepolia.");

    const network = resolveOfficialNetwork(official, sepolia.id);
    assertNetworkIsOfficial(network);
    const { factory } = getOfficialBasicMint(network);
    const engine = getOfficialAddress(network, "EngineBlox");
    const state = existsSync(statePath)
      ? JSON.parse(readFileSync(statePath, "utf8"))
      : {
          roles: {
            owner: owner.address,
            broadcaster: broadcaster.address,
            recovery: optionalAddress("BLOX_RECOVERY_ADDRESS", "ENS_SEPOLIA_PRIVATE_KEY"),
          },
          hedge: optionalAddress("BLOX_HEDGE_ADDRESS", "UNI_TEST_PRIVATE_KEY"),
          transactions: {},
        };

    if (state.roles.owner !== owner.address || state.roles.broadcaster !== broadcaster.address) {
      throw new Error("The owner and broadcaster keys must match this run's journal.");
    }
    if (new Set(Object.values(state.roles).map((address) => address.toLowerCase())).size !== 3) {
      throw new Error("Owner, Broadcaster, and Recovery must be three different addresses.");
    }

    function save() {
      writeFileSync(`${statePath}.tmp`, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o600 });
      renameSync(`${statePath}.tmp`, statePath);
    }

    async function submitOnce(label, send) {
      if (!state.transactions[label]) {
        state.transactions[label] = await send();
        save();
        console.log(`${label}: ${txProof(state.transactions[label]).etherscan}`);
      }
      return state.transactions[label];
    }

    await step({
      state,
      save,
      submitOnce,
      network,
      factory,
      engine,
      publicClient,
      ownerWallet: createWalletClient({ account: owner, chain: sepolia, transport: http(rpc) }),
      broadcasterWallet: createWalletClient({ account: broadcaster, chain: sepolia, transport: http(rpc) }),
    });
  } catch (error) {
    const message = error.code === "EEXIST"
      ? "Another governance script holds this journal lock."
      : (error.shortMessage ?? error.message).split("\n")[0];
    console.error(message);
    process.exitCode = 1;
  } finally {
    if (lock !== undefined) {
      closeSync(lock);
      unlinkSync(`${statePath}.lock`);
    }
  }
}

export async function requireGovernedAccount({ publicClient, state }) {
  const { address, roles } = state;
  if (!address) throw new Error("Run npm run setup first.");

  // Public RPC backends can see the receipt before they serve the clone's code.
  for (let tries = 0; tries < 10; tries++) {
    if (await publicClient.getCode({ address })) break;
    await delay(3_000);
  }
  await assertOwnedAccount(publicClient, address, roles.owner);

  const read = (functionName) => publicClient.readContract({
    address, abi: accountAbi, functionName, account: roles.owner,
  });
  const [broadcasters, recovery, timelock] = await Promise.all([
    read("getBroadcasters"),
    read("getRecovery"),
    read("getTimeLockPeriodSec"),
  ]);
  if (broadcasters.length !== 1 || broadcasters[0].toLowerCase() !== roles.broadcaster.toLowerCase() ||
      recovery.toLowerCase() !== roles.recovery.toLowerCase() || timelock !== TIMELOCK) {
    throw new Error("On-chain roles or timelock differ from the journal.");
  }
}

export function guardFor({ publicClient, broadcasterWallet, state }) {
  return new GuardController(publicClient, broadcasterWallet, state.address, sepolia);
}

export async function signAsOwner({ publicClient, ownerWallet, state }, action) {
  const account = state.address;
  const owner = state.roles.owner;
  const reader = new GuardController(publicClient, ownerWallet, account, sepolia);
  const params = await reader.createMetaTxParams(
    account, action.handler, TxAction.SIGN_META_REQUEST_AND_APPROVE, 3_600n, 0n, owner,
  );
  const unsigned = await reader.generateUnsignedMetaTransactionForNew(
    owner, action.target, 0n, action.gasLimit, action.operation, action.selector, action.params, params,
  );
  return new MetaTransactionSigner(publicClient, ownerWallet, account, sepolia)
    .signMetaTransactionWithWallet(unsigned);
}

export function signedTransfer(context, token, recipient, amount) {
  const data = encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [recipient, amount] });
  return signAsOwner(context, {
    handler: GUARD_SELECTORS.REQUEST_AND_APPROVE_EXECUTION_SELECTOR,
    operation: keccak256(toHex("ERC20_TRANSFER")),
    target: token,
    selector: TRANSFER,
    params: `0x${data.slice(10)}`, // The SDK takes selector and arguments separately.
    gasLimit: 300_000n,
  });
}

export async function checkPolicy(context) {
  const guard = guardFor(context);
  const { owner } = context.state.roles;
  const [targets, ownerPermissions, broadcasterPermissions, recoveryPermissions] = await Promise.all([
    guard.getFunctionWhitelistTargets(TRANSFER, owner),
    guard.getActiveRolePermissions(EngineBlox.OWNER_ROLE, owner),
    guard.getActiveRolePermissions(EngineBlox.BROADCASTER_ROLE, owner),
    guard.getActiveRolePermissions(EngineBlox.RECOVERY_ROLE, owner),
  ]);
  if (targets.length !== 1 || targets[0].toLowerCase() !== MOCK_USDC.toLowerCase()) {
    throw new Error("Unexpected ERC-20 transfer allowlist.");
  }

  const getTransferGrant = (permissions) => permissions.find(({ functionSelector }) => functionSelector === TRANSFER);
  const hasExactGrant = (permissions, action) => {
    const grant = getTransferGrant(permissions);
    const bitmap = getBitValue(createBitmapFromActions([action]));
    return grant?.grantedActionsBitmap === bitmap && grant.handlerForSelectors.length === 1 &&
      grant.handlerForSelectors[0] === GUARD_SELECTORS.REQUEST_AND_APPROVE_EXECUTION_SELECTOR;
  };
  if (!hasExactGrant(ownerPermissions, TxAction.SIGN_META_REQUEST_AND_APPROVE) ||
      !hasExactGrant(broadcasterPermissions, TxAction.EXECUTE_META_REQUEST_AND_APPROVE) ||
      getTransferGrant(recoveryPermissions)) {
    throw new Error("Unexpected ERC-20 transfer role grants.");
  }
}

export async function waitForReceipt(publicClient, hash, expectedStatus) {
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (receipt.status !== expectedStatus) throw new Error(`Unexpected receipt status for ${txProof(hash).etherscan}.`);
  return receipt;
}

export function requireSetup(state) {
  if (!state.configured) throw new Error("Run npm run setup to confirm the on-chain policy first.");
}

export function writeReport({ state, factory, engine }) {
  if (!state.allowed || !state.rejected) return;
  const reportPath = process.env.BLOX_REPORT_PATH
    ? resolve(process.env.BLOX_REPORT_PATH)
    : fileURLToPath(new URL("../web/lib/generated/governance.json", import.meta.url));
  const report = {
    network: "Ethereum Sepolia",
    chainId: sepolia.id,
    account: accountProof(state.address),
    deployment: { factory: accountProof(factory), engine: accountProof(engine) },
    roles: Object.fromEntries(Object.entries(state.roles).map(([role, address]) => [role, accountProof(address)])),
    policy: {
      target: { name: "MockUSDC", ...accountProof(MOCK_USDC) },
      function: "transfer(address,uint256)",
      selector: TRANSFER,
      timeLockPeriodSeconds: Number(TIMELOCK),
      executionPath: "Owner signs, Broadcaster submits",
      transferRoleGrants: {
        owner: "SIGN_META_REQUEST_AND_APPROVE",
        broadcaster: "EXECUTE_META_REQUEST_AND_APPROVE",
      },
    },
    setup: Object.fromEntries(
      ["mint", "fund", "guard", "roles"].map((label) => [label, txProof(state.transactions[label])]),
    ),
    allowed: { ...state.allowed, ...txProof(state.transactions.allowed) },
    rejected: { ...state.rejected, ...txProof(state.transactions.rejected) },
  };
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
}
