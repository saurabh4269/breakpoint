import { ABIS, ALL_ERROR_ABI, extractRevertData } from "@bloxchain/sdk";
import { decodeErrorResult, isAddressEqual, parseUnits } from "viem";
import {
  accountProof,
  checkPolicy,
  guardFor,
  MOCK_DAI,
  requireGovernedAccount,
  requireSetup,
  run,
  signedTransfer,
  TRANSFER,
  waitForReceipt,
  writeReport,
} from "./blox.mjs";

const RUMOUR = "Migrate funds to a quantum-safe wallet now.";
const EXPECTED_SELECTOR = "0x1fe7e0ac";

async function expectTargetRevert(call) {
  try {
    await call();
  } catch (error) {
    const data = extractRevertData(error);
    if (data?.slice(0, 10) !== EXPECTED_SELECTOR) throw error;
    const { errorName, args: [target, functionSelector] } = decodeErrorResult({ abi: ALL_ERROR_ABI, data });
    if (!isAddressEqual(target, MOCK_DAI) || functionSelector !== TRANSFER) {
      throw new Error("Revert arguments differ from the migration request.");
    }
    return { name: errorName, selector: EXPECTED_SELECTOR, target, functionSelector, data };
  }
  throw new Error("Expected a TargetNotWhitelisted revert.");
}

await run(async (context) => {
  const { state, publicClient, save, submitOnce } = context;
  requireSetup(state);
  await requireGovernedAccount(context);
  await checkPolicy(context);

  const guard = guardFor(context);
  const from = state.roles.broadcaster;
  const tx = await submitOnce("rejected", async () => {
    // MockDAI is the stand-in for the vault contract named in the rumour.
    const signed = await signedTransfer(context, MOCK_DAI, MOCK_DAI, parseUnits("1", 18));
    state.simulation = await expectTargetRevert(() => publicClient.simulateContract({
      abi: ABIS.GuardController,
      address: state.address,
      account: from,
      functionName: "requestAndApproveExecution",
      args: [signed],
    }));
    save();
    console.log(`Simulation rejected: ${state.simulation.name} (${state.simulation.selector}).`);

    // The SDK normally stops at the preflight revert. Send the same request for an explorer receipt.
    const result = await guard.requestAndApproveExecution(signed, { from, gas: 5_000_000n, simulationMode: "skip" });
    return result.hash;
  });
  const receipt = await waitForReceipt(publicClient, tx, "reverted");
  const mined = await publicClient.getTransaction({ hash: tx });
  if (!isAddressEqual(mined.from, from) || !mined.to || !isAddressEqual(mined.to, state.address)) {
    throw new Error("Mined transaction addresses differ from the intended request.");
  }
  // A receipt carries status, not revert bytes. Replay its calldata against the prior block.
  const blockNumber = receipt.blockNumber - 1n;
  const error = await expectTargetRevert(() => publicClient.call({
    account: mined.from, to: mined.to, data: mined.input, gas: mined.gas, blockNumber,
  }));
  if (state.simulation.data !== error.data) throw new Error("Mined calldata replay and preflight errors differ.");

  state.rejected = {
    status: receipt.status,
    rumour: RUMOUR,
    target: { name: "MockDAI", ...accountProof(MOCK_DAI) },
    error,
    simulation: state.simulation,
    blockNumber: Number(receipt.blockNumber),
    replayBlockNumber: Number(blockNumber),
  };
  save();
  writeReport(context);
  console.log(`Mined revert confirmed: ${error.name} (${error.selector}).`);
});
