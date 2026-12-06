import { erc20Abi, isAddressEqual, parseEventLogs, parseUnits } from "viem";
import {
  accountProof,
  checkPolicy,
  guardFor,
  MOCK_USDC,
  requireGovernedAccount,
  requireSetup,
  run,
  signedTransfer,
  writeReport,
} from "./blox.mjs";

const AMOUNT = "1";
const units = parseUnits(AMOUNT, 6);

await run(async (context) => {
  const { state, save, submitOnce } = context;
  requireSetup(state);
  await requireGovernedAccount(context);
  await checkPolicy(context);

  const guard = guardFor(context);
  const tx = await submitOnce("allowed", async () => {
    const signed = await signedTransfer(context, MOCK_USDC, state.hedge, units);
    const result = await guard.requestAndApproveExecution(signed, { from: state.roles.broadcaster });
    return result.hash;
  });
  const receipt = await guard.waitForTransactionAndAssertInner(tx, { timeout: 180_000 });
  const completed = guard.readInnerOutcomes(receipt).find(({ statusName }) => statusName === "COMPLETED");
  const transfer = parseEventLogs({ abi: erc20Abi, logs: receipt.logs, eventName: "Transfer", strict: true })
    .find(({ address, args }) => isAddressEqual(address, MOCK_USDC) &&
      isAddressEqual(args.from, state.address) && isAddressEqual(args.to, state.hedge) && args.value === units);
  if (!completed || !transfer) throw new Error("Expected a COMPLETED record and matching MockUSDC Transfer log.");

  state.allowed = {
    status: completed.statusName,
    amount: AMOUNT,
    amountBaseUnits: units.toString(),
    recipient: accountProof(state.hedge),
    blockNumber: Number(receipt.blockNumber),
    transferLogIndex: transfer.logIndex,
  };
  save();
  writeReport(context);
  console.log(`COMPLETED: ${AMOUNT} MockUSDC sent to ${state.hedge}.`);
});
