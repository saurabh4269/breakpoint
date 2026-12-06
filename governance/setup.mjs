import {
  BasicFactory,
  basicFactorySendGasLimit,
  createBitmapFromActions,
  encodeAddFunctionToRole,
  encodeAddTargetToWhitelist,
  EngineBlox,
  getBitValue,
  getOfficialAddress,
  GuardConfigActionType,
  GUARD_CONTROLLER_FUNCTION_SELECTORS as GUARD_SELECTORS,
  guardConfigBatchExecutionParams,
  RoleConfigActionType,
  RUNTIME_RBAC_FUNCTION_SELECTORS as RBAC_SELECTORS,
  roleConfigBatchExecutionParams,
  RuntimeRBAC,
  TxAction,
} from "@bloxchain/sdk";
import { keccak256, parseAbi, parseUnits, toHex } from "viem";
import { sepolia } from "viem/chains";
import {
  accountProof,
  checkPolicy,
  guardFor,
  MOCK_USDC,
  requireGovernedAccount,
  run,
  signAsOwner,
  TIMELOCK,
  TRANSFER,
  waitForReceipt,
} from "./blox.mjs";

const GUARD_GAS = 10_000_000n;
const ROLE_GAS = 20_000_000n;
const mintAbi = parseAbi(["function mint(address,uint256)"]);

await run(async (context) => {
  const { state, network, publicClient, ownerWallet, broadcasterWallet, save, submitOnce } = context;
  const { owner, broadcaster, recovery } = state.roles;
  const factory = new BasicFactory(publicClient, ownerWallet, context.factory, sepolia, basicFactorySendGasLimit(network));

  const mintTx = await submitOnce("mint", async () => {
    const mint = await factory.cloneBlox({
      initialOwner: owner, broadcaster, recovery, timeLockPeriodSec: TIMELOCK,
    }, { from: owner });
    return mint.hash;
  });
  const mintReceipt = await waitForReceipt(publicClient, mintTx, "success");
  state.address = factory.cloneAddressFromReceipt(mintReceipt);
  if (!state.address) throw new Error("BasicFactory mint receipt did not identify a clone.");
  save();
  await requireGovernedAccount(context);
  console.log(`Governed account: ${accountProof(state.address).etherscan}`);

  const fundTx = await submitOnce("fund", () => ownerWallet.writeContract({
    address: MOCK_USDC, abi: mintAbi, functionName: "mint", args: [state.address, parseUnits("25", 6)],
  }));
  await waitForReceipt(publicClient, fundTx, "success");

  const guard = guardFor(context);
  const guardDefinitions = getOfficialAddress(network, "GuardControllerDefinitions");
  const guardTx = await submitOnce("guard", async () => {
    const signed = await signAsOwner(context, {
      handler: GUARD_SELECTORS.GUARD_CONFIG_BATCH_META_SELECTOR,
      operation: keccak256(toHex("CONTROLLER_CONFIG_BATCH")),
      target: state.address,
      selector: GUARD_SELECTORS.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR,
      params: guardConfigBatchExecutionParams(publicClient, guardDefinitions, [{
        actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST,
        data: encodeAddTargetToWhitelist(publicClient, guardDefinitions, TRANSFER, MOCK_USDC),
      }]),
      gasLimit: GUARD_GAS,
    });
    const result = await guard.guardConfigBatchRequestAndApprove(signed, { from: broadcaster, gas: GUARD_GAS });
    return result.hash;
  });
  await guard.waitForTransactionAndAssertInner(guardTx, { timeout: 180_000 });

  const rbac = new RuntimeRBAC(publicClient, broadcasterWallet, state.address, sepolia);
  const roleDefinitions = getOfficialAddress(network, "RuntimeRBACDefinitions");
  const grant = (role, action) => ({
    actionType: RoleConfigActionType.ADD_FUNCTION_TO_ROLE,
    data: encodeAddFunctionToRole(publicClient, roleDefinitions, role, {
      functionSelector: TRANSFER,
      grantedActionsBitmap: getBitValue(createBitmapFromActions([action])),
      handlerForSelectors: [GUARD_SELECTORS.REQUEST_AND_APPROVE_EXECUTION_SELECTOR],
    }),
  });
  const roleTx = await submitOnce("roles", async () => {
    const signed = await signAsOwner(context, {
      handler: RBAC_SELECTORS.ROLE_CONFIG_BATCH_META_SELECTOR,
      operation: keccak256(toHex("ROLE_CONFIG_BATCH")),
      target: state.address,
      selector: RBAC_SELECTORS.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR,
      params: roleConfigBatchExecutionParams(publicClient, roleDefinitions, [
        grant(EngineBlox.OWNER_ROLE, TxAction.SIGN_META_REQUEST_AND_APPROVE),
        grant(EngineBlox.BROADCASTER_ROLE, TxAction.EXECUTE_META_REQUEST_AND_APPROVE),
      ]),
      gasLimit: ROLE_GAS,
    });
    const result = await rbac.roleConfigBatchRequestAndApprove(signed, { from: broadcaster, gas: ROLE_GAS });
    return result.hash;
  });
  await rbac.waitForTransactionAndAssertInner(roleTx, { timeout: 180_000 });
  await checkPolicy(context);
  state.configured = true;
  save();
  console.log("Guard and role batches completed.");
});
