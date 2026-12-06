import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createBlock } from "@ethereumjs/block";
import { Common, Hardfork, Mainnet } from "@ethereumjs/common";
import { createEVM } from "@ethereumjs/evm";
import { createAccount, createAddressFromString } from "@ethereumjs/util";
import { bytesToHex, decodeErrorResult, decodeFunctionResult, encodeDeployData, hexToBytes } from "viem";
import { compile } from "./compile.mjs";
import { BOUNTY, DEFAULT_RUNG_ID, GAS_CAPS, call, commitmentFor, constructorArgs, formatRung, solve } from "./protocol.mjs";

const { BitcoinRung, SignetBounty } = compile();
const common = new Common({ chain: Mainnet, hardfork: Hardfork.Cancun });
const evm = await createEVM({ common });
const owner = createAddressFromString("0x1000000000000000000000000000000000000001");
const solver = createAddressFromString("0x2000000000000000000000000000000000000002");
for (const account of [owner, solver]) {
  await evm.stateManager.putAccount(account, createAccount({ balance: 10n ** 18n }));
}
let timestamp = 1_800_000_000n;

async function execute({ from = owner, to, data, gasCap = 1_000_000, expectedError }) {
  const bytes = hexToBytes(data);
  const calldataGas = bytes.reduce((gas, byte) => gas + (byte ? 16 : 4), 0);
  const intrinsic = 21_000 + calldataGas + (to ? 0 : 32_000 + 2 * Math.ceil(bytes.length / 32));
  const block = createBlock({ header: { timestamp, gasLimit: 1_000_000n, number: 20_000_000n } }, { common });
  const { createdAddress, execResult } = await evm.runCall({
    caller: from, to: to && createAddressFromString(to), data: bytes, gasLimit: BigInt(gasCap - intrinsic), block,
  });
  const returnData = bytesToHex(execResult.returnValue);
  if (expectedError) {
    assert.equal(execResult.exceptionError?.error, "revert");
    assert.equal(decodeErrorResult({ abi: BitcoinRung.abi, data: returnData }).errorName, expectedError);
  } else {
    assert.equal(execResult.exceptionError, undefined, returnData);
  }
  return { createdAddress, returnData, gas: BigInt(intrinsic) + execResult.executionGasUsed };
}

async function deploy(contract, args, gasCap) {
  const data = encodeDeployData({ ...contract, args });
  const result = await execute({ data, gasCap });
  console.log(`Deploy used ${result.gas} gas (cap ${gasCap})`);
  return result.createdAddress.toString();
}

async function read(to, abi, functionName, args = []) {
  const { returnData } = await execute(call(abi, to, functionName, args));
  return decodeFunctionResult({ abi, functionName, data: returnData });
}

const token = await deploy(SignetBounty, [BOUNTY], GAS_CAPS.tokenDeploy);
const rung = await deploy(BitcoinRung, constructorArgs(DEFAULT_RUNG_ID, token), GAS_CAPS.rungDeploy);
const rungAbi = BitcoinRung.abi;
const tokenAbi = SignetBounty.abi;
const parameters = formatRung(await read(rung, rungAbi, "parameters"));
const referencePath = fileURLToPath(new URL("../curves", import.meta.url));
const reference = execFileSync(process.env.TACHI_PYTHON || "python3", [
  "-c",
  "import json,sys; sys.path.insert(0,sys.argv[1]); from gen_params import hash_to_curve; i,p,b=map(int,sys.argv[2:]); print(json.dumps([str(x) for tag in (b'G',b'Q') for x in hash_to_curve(i,tag,p,b)[:2]]))",
  referencePath, String(parameters.id), parameters.p, String(parameters.b),
], { encoding: "utf8", timeout: 10_000 });
assert.deepEqual([parameters.gx, parameters.gy, parameters.qx, parameters.qy], JSON.parse(reference));

await execute({ ...call(tokenAbi, token, "transfer", [rung, BOUNTY]), gasCap: GAS_CAPS.fund });
const { k: scalar } = await solve(parameters);
const k = BigInt(scalar);
assert.equal(await read(rung, rungAbi, "verify", [k]), true);
assert.equal(await read(rung, rungAbi, "verify", [0n]), false);
assert.equal(await read(rung, rungAbi, "verify", [BigInt(parameters.n)]), false);

const salt = `0x${"12".repeat(32)}`;
const reveal = call(rungAbi, rung, "reveal", [k, salt]);
const rejected = await execute({ ...reveal, from: solver, expectedError: "NoCommitment", gasCap: GAS_CAPS.rejected });
const commitment = commitmentFor(parameters.id, k, solver.toString(), salt);
const committed = await execute({ ...call(rungAbi, rung, "commit", [commitment]), from: solver, gasCap: GAS_CAPS.commit });
await execute({ ...reveal, from: solver, expectedError: "CommitTooYoung" });
await execute({ ...reveal, expectedError: "NoCommitment" });
timestamp += await read(rung, rungAbi, "MIN_COMMIT_AGE");
await execute({ ...call(rungAbi, rung, "reveal", [k, `0x${"34".repeat(32)}`]), from: solver, expectedError: "BadCommitment" });
const claimed = await execute({ ...reveal, from: solver, gasCap: GAS_CAPS.reveal });
assert.equal((await read(rung, rungAbi, "solver")).toLowerCase(), solver.toString());
assert.equal(await read(token, tokenAbi, "balanceOf", [solver.toString()]), BOUNTY);
assert.equal(await read(token, tokenAbi, "balanceOf", [rung]), 0n);
await execute({ ...reveal, from: solver, expectedError: "AlreadySolved" });
console.log(`Commit ${committed.gas} gas, rejected reveal ${rejected.gas}, successful reveal ${claimed.gas}`);
console.log("Seed derivation, scalar verification, commit guards, payout and double-claim checks passed");
