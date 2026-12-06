import { randomBytes } from "node:crypto";
import { readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { decodeEventLog, decodeFunctionResult, toFunctionSelector, zeroAddress } from "viem";
import { compile } from "./compile.mjs";
import { call, commitmentFor, formatRung, solve } from "./protocol.mjs";
import { CHAIN_ID, EXPLORER, assertOutcome, client, env, evmRequest, preflight, wallet } from "./signet.mjs";
import { publishedPath, readRun, recordTx, runPath, withRun } from "./run-store.mjs";

const noCommitment = toFunctionSelector("NoCommitment()");
const tooYoung = toFunctionSelector("CommitTooYoung()");
const { BitcoinRung, SignetBounty } = compile();
const rungAbi = BitcoinRung.abi;
const tokenAbi = SignetBounty.abi;

async function read(abi, address, functionName, args = []) {
  const result = await client.evmCall(call(abi, address, functionName, args));
  assertOutcome(result);
  return decodeFunctionResult({ abi, functionName, data: result.return_data });
}

function tokenBalance(token, owner) {
  return read(tokenAbi, token, "balanceOf", [owner]);
}

function sameAddress(a, b) {
  return a.toLowerCase() === b.toLowerCase();
}

async function claimEvidence(state, address) {
  const { rung, token, transactions } = state;
  const receipt = await client.getEvmReceipt(transactions.reveal.hash);
  assertOutcome(receipt);
  const payout = receipt.logs
    .filter((log) => sameAddress(log.address, token.address))
    .map((log) => decodeEventLog({ abi: tokenAbi, data: log.data, topics: log.topics }))
    .find(({ eventName, args }) => eventName === "Transfer" &&
      sameAddress(args.from, rung.address) && sameAddress(args.to, address) && args.value === BigInt(rung.bounty));
  if (!payout) throw new Error("Reveal receipt does not contain the expected ERC-20 payout");

  const solver = await read(rungAbi, rung.address, "solver");
  if (!sameAddress(solver, address)) throw new Error("Rung attributed the claim to another address");
  const balance = await tokenBalance(token.address, address);
  const remaining = await tokenBalance(token.address, rung.address);
  return { amount: String(payout.args.value), balance: String(balance), rungBalance: String(remaining) };
}

const saltPath = `${runPath}.claim`;
function loadOrCreateSalt() {
  try {
    return readFileSync(saltPath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const salt = `0x${randomBytes(32).toString("hex")}`;
    writeFileSync(saltPath, salt, { mode: 0o600, flag: "wx" });
    return salt;
  }
}

async function waitForMaturity(account, reveal, minAge) {
  await delay((Number(minAge) + 1) * 1_000);
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const simulation = await client.evmCall(evmRequest(account, reveal));
    if (simulation.status === 1) return;
    assertOutcome(simulation, tooYoung);
    await delay(2_000);
  }
  throw new Error("The chain has not advanced enough for the commitment to mature");
}

async function runAgent(demoGuard) {
  const selector = env.TACHI_SOLVER_SIGNER ?? "mnemonic:1";
  const account = wallet(selector);
  await withRun(undefined, async (state, save) => {
    if (state.chainId !== `0x${CHAIN_ID.toString(16)}` || !state.transactions.fund) {
      throw new Error("The run file must identify a funded Tachi signet rung");
    }
    const rung = state.rung.address;
    const token = state.token.address;
    const onChain = formatRung(await read(rungAbi, rung, "parameters"));
    if (onChain.id !== state.rungId || !sameAddress(onChain.token, token) || onChain.bounty !== state.rung.bounty) {
      throw new Error("On-chain rung differs from the recorded deployment");
    }
    const winner = await read(rungAbi, rung, "solver");
    if (state.status === "claimed") {
      await claimEvidence(state, winner);
      console.log(`Already claimed by ${winner}`);
      return;
    }
    if (state.status !== "funded") throw new Error("Finish deployment before running the solver");
    if (state.solver && !sameAddress(state.solver.address, account.address)) {
      throw new Error("Resume this run with its original solver");
    }

    if (sameAddress(winner, zeroAddress)) {
      if (await tokenBalance(token, rung) !== BigInt(onChain.bounty)) {
        throw new Error("Open rung does not hold the recorded bounty");
      }
      await preflight([selector]);
      const { k: scalar, ops, seconds, strategy } = await solve(onChain);
      const k = BigInt(scalar);
      if (!await read(rungAbi, rung, "verify", [k])) throw new Error("Contract verification rejected the computed scalar");
      if (!state.solver) {
        state.solver = {
          address: account.address,
          url: `${EXPLORER}/evm/address/${account.address}`,
          strategy,
          operations: ops,
          seconds,
          balanceBefore: String(await tokenBalance(token, account.address)),
        };
        save();
      }
      console.log(`Solved the toy curve with ${strategy} in ${seconds} s (${ops} reported group operations)`);
      if (demoGuard && !state.transactions.commit) {
        // A dummy scalar exercises the guard without exposing the solved scalar.
        await recordTx(state, save, "rejected", account, call(rungAbi, rung, "reveal", [0n, `0x${"00".repeat(32)}`]), noCommitment);
      }
      const salt = loadOrCreateSalt();
      const commitment = commitmentFor(onChain.id, k, account.address, salt);
      const reveal = call(rungAbi, rung, "reveal", [k, salt]);
      await recordTx(state, save, "commit", account, call(rungAbi, rung, "commit", [commitment]));
      if (!state.transactions.reveal) {
        await waitForMaturity(account, reveal, await read(rungAbi, rung, "MIN_COMMIT_AGE"));
      }
      await recordTx(state, save, "reveal", account, reveal);
      state.solver.scalar = scalar;
    } else {
      if (!sameAddress(winner, account.address) || !state.transactions.reveal) {
        throw new Error(`Rung already claimed by ${winner}`);
      }
      // Recover the public scalar if the agent stopped after the reveal landed.
      const receipt = await client.getEvmReceipt(state.transactions.reveal.hash);
      assertOutcome(receipt);
      const claimed = receipt.logs
        .filter((log) => sameAddress(log.address, rung))
        .map((log) => decodeEventLog({ abi: rungAbi, data: log.data, topics: log.topics }))
        .find(({ eventName }) => eventName === "Claimed");
      if (!claimed) throw new Error("Couldn't recover the Claimed event");
      await recordTx(state, save, "reveal", account);
      state.solver.scalar = String(claimed.args.k);
    }

    const payout = await claimEvidence(state, account.address);
    if (BigInt(payout.balance) - BigInt(state.solver.balanceBefore) !== BigInt(payout.amount)) {
      throw new Error("Unexpected solver token balance change");
    }
    state.payout = payout;
    state.status = "claimed";
    save();
    try {
      unlinkSync(saltPath);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    console.log(`Claim verified: ${state.token.amount} ${state.token.symbol} paid to ${account.address}`);
  });
}

const flags = process.argv.slice(2);
if (flags.length === 1 && flags[0] === "--status") {
  const state = readRun() ?? readRun(publishedPath);
  if (!state?.rung) throw new Error("No recorded Tachi deployment");
  const winner = await read(rungAbi, state.rung.address, "solver");
  const report = { rung: state.rung.url, solver: winner };
  if (state.transactions.reveal) report.payout = await claimEvidence(state, winner);
  console.log(JSON.stringify(report, null, 2));
} else if (!flags.length || (flags.length === 1 && flags[0] === "--demo-guard")) {
  await runAgent(flags.includes("--demo-guard"));
} else {
  throw new Error("Usage: node agent.mjs [--demo-guard | --status]");
}
