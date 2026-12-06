import { decodeFunctionResult, encodeDeployData } from "viem";
import { compile } from "./compile.mjs";
import { BOUNTY, DEFAULT_RUNG_ID, TOKEN, call, constructorArgs, formatRung, seed } from "./protocol.mjs";
import { CHAIN_ID, EXPLORER, RPC, assertOutcome, client, env, preflight, wallet } from "./signet.mjs";
import { recordTx, withRun } from "./run-store.mjs";

const signer = env.TACHI_DEPLOY_SIGNER ?? "mnemonic:0";
const args = process.argv.slice(2);
if (args[0] === "--check") {
  await preflight(args.length > 1 ? args.slice(1) : [signer, env.TACHI_SOLVER_SIGNER ?? "mnemonic:1"]);
} else {
  const id = args[0] === "--rung-id" ? Number(args[1]) : DEFAULT_RUNG_ID;
  if ((args.length && (args[0] !== "--rung-id" || args.length !== 2)) ||
      !Number.isSafeInteger(id) || id < DEFAULT_RUNG_ID) {
    throw new Error("Usage: node deploy.mjs [--rung-id ID] or node deploy.mjs --check [SIGNER ...]");
  }
  await preflight([signer]);
  await deploy(id);
}

async function deploy(id) {
  const account = wallet(signer);
  const { BitcoinRung, SignetBounty } = compile();
  const initial = {
    network: "Tachi Bitcoin Signet",
    chainId: `0x${CHAIN_ID.toString(16)}`,
    rpc: RPC,
    explorer: EXPLORER,
    seed,
    status: "deploying",
    deployer: account.address,
    rungId: id,
    transactions: {},
  };

  await withRun(initial, async (state, save) => {
    if (state.chainId !== initial.chainId || state.rungId !== id || state.deployer !== account.address) {
      throw new Error("This run file belongs to another chain, rung ID or deployer");
    }
    if (state.status === "claimed") {
      console.log("This run is already claimed. Use a fresh rung ID and TACHI_RUN_FILE to redeploy.");
      return;
    }

    const tokenDeploy = await recordTx(state, save, "tokenDeploy", account, {
      initCode: encodeDeployData({ ...SignetBounty, args: [BOUNTY] }),
    });
    const token = tokenDeploy.contract;
    if (!token) throw new Error("Missing token contract address in receipt");
    const rungDeploy = await recordTx(state, save, "rungDeploy", account, {
      initCode: encodeDeployData({ ...BitcoinRung, args: constructorArgs(id, token) }),
    });
    const rung = rungDeploy.contract;
    if (!rung) throw new Error("Missing rung contract address in receipt");
    const readParams = await client.evmCall(call(BitcoinRung.abi, rung, "parameters"));
    assertOutcome(readParams);
    state.rung = {
      ...formatRung(decodeFunctionResult({
        abi: BitcoinRung.abi, functionName: "parameters", data: readParams.return_data,
      })),
      address: rung,
      url: `${EXPLORER}/evm/contract/${rung}`,
    };
    state.token = { ...TOKEN, address: token, url: `${EXPLORER}/evm/contract/${token}` };
    save();

    await recordTx(state, save, "fund", account, call(SignetBounty.abi, token, "transfer", [rung, BOUNTY]));
    const result = await client.evmCall(call(SignetBounty.abi, token, "balanceOf", [rung]));
    assertOutcome(result);
    const balance = decodeFunctionResult({ abi: SignetBounty.abi, functionName: "balanceOf", data: result.return_data });
    if (balance !== BOUNTY) throw new Error("Unexpected rung token balance after funding");
    state.status = "funded";
    state.fundedBalance = String(balance);
    save();
    console.log(`Funded rung ${id} at ${state.rung.url}`);
  });
}
