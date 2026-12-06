# Developer feedback

Feedback from building Breakpoint during ETHGlobal Agentic Markets (6 Dec 2026). Every point comes from a real run; links go to the transactions. Uniswap and Bloxchain asked for this file; Hedera, ENS and Tachi notes are included where we have them.

## Uniswap feedback (custodian agent, Trading API on Ethereum Sepolia)

Integration: `agents/custodian/run.ts` calls `check_approval` -> `quote` -> `swap` and broadcasts with viem.
Real swap: https://sepolia.etherscan.io/tx/0xbf6d17414fdca81bb80f4a4f02034b0890574eb7b745f15b2da7187ad3784d5e
(0.0003 ETH -> 14.039525 USDC, CLASSIC route, Universal Router `0x7E4f6c5e954Da5c61B3423D81E2277431Ac043f3`).

### What worked
- The Trading API on Sepolia (11155111) worked first time end to end with an API key: three POSTs and one broadcast.
  No SDK, no router ABI, no pool lookup. For an agent this is the right shape: JSON in, a ready transaction out.
- Native ETH as `tokenIn` (`0x000...000`) needs no Permit2 signature: `check_approval` returns `approval: null`
  and `quote` returns no `permitData`, so the agent can skip signing entirely.
- The quote was deterministic enough to dry-run: our `--dry-run` quote and the real swap 10 s later gave the same
  output (14.039525 USDC), so the agent can log what it would do before it does it.
- Omitting `gasLimit` and letting viem estimate worked; Sepolia gas was ~0.0005 gwei.

### What broke or surprised us
- A wrong `x-api-key` with an empty body returns 400 (body validation runs first), not 401. With a valid body it
  is 401. Agents that branch on 401 to detect a bad key will misread this.
- `check_approval` for native ETH: the docs focus on ERC-20 tokens; it was not obvious that passing the zero address
  is valid and returns `approval: null`. We call it anyway so the flow is uniform for later ERC-20 de-risk legs.
- Sepolia USDC (`0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`) has thin liquidity; the quote is not a market price.
  A note in the docs about which testnet pools are seeded would save time.

### Doc gaps
- A single "agent quickstart" page with the minimum request bodies for `check_approval`, `quote` and `swap` on a
  testnet, including which fields are optional for native ETH, would cut integration time to minutes.
- The response shape of `/swap` (`swap.to`, `swap.data`, `swap.value`, optional `swap.gasLimit`) and whether to
  trust `gasLimit` or re-estimate is worth stating explicitly.
- Which testnets the Trading API supports (we confirmed Sepolia 11155111 and Unichain Sepolia 1301 live) is not
  listed in one place.

## Bloxchain developer feedback

We used SDK 2.0.2 and contracts 2.0.0 to mint and configure a fresh Sepolia BasicAccount for Breakpoint's custodian. The account let the agent submit an Owner-signed MockUSDC transfer and rejected a signed call to a different token contract. [Governed account](https://sepolia.etherscan.io/address/0x932728A934Be60771531285F2B6dD401CCE2be12) · [Completed transfer](https://sepolia.etherscan.io/tx/0xe23cbd32b8e1cfb796201ee0d08580daced3f74d9fba8d61b5dba31de210422a) · [Mined revert](https://sepolia.etherscan.io/tx/0xd861f707b0d23a2a3bcec0e3ec9bf6c3d1055c4a5ca4f225ec1d478028e1a52c)

- The official address catalog and `getOfficialBasicMint` gave us a repeatable setup. `cloneAddressFromReceipt` extracted the new account address, and `waitForTransactionAndAssertInner` let us check the state machine alongside the outer receipt. The walkthrough's distinction between the allowed token contract and the signed recipient prevented us from overstating the guard policy. [SDK walkthrough](https://docs.bloxchain.app/get-started/sdk-first-governed-action.md)
- The SDK's guard and role envelopes are 1M and 2M gas. The Sepolia transactions for one target and two role grants used 2,506,995 and 5,016,733 gas. The earlier context-pack run exhausted the default guard envelope. We set 10M and 20M on both the signed request and the outer transaction. Publish per-chain batch defaults or add a worked example for sizing both limits. [Guard transaction](https://sepolia.etherscan.io/tx/0x4923c2ac85bb9bc02ada9d08f4f1eed5ea72fd4aed7849e7c366844f58a49a9e) · [Role transaction](https://sepolia.etherscan.io/tx/0x9c4704c86aacdba0f5d79cbe1bc6f0bb89aa534edac0426a07ac79ab21bde876) · [Earlier guard failure](https://sepolia.etherscan.io/tx/0xe60102ff394e60fce7e02c4e627c294bbd8c0d1a553b5a2bcb7110be0d87adff)
- The context-pack test saw the mint receipt before its load-balanced RPC could serve the clone's code, so `assertOwnedAccount` reported `NotAnAccountError`. We polled `getCode` before checking ownership. A note or retry helper would make the mint walkthrough more reliable with public RPCs.
- `ABIS.GuardController` and `ABIS.BasicAccount` omit `TargetNotWhitelisted(address,bytes4)` even though `ALL_ERROR_ABI` contains it. We extracted the revert data and decoded `0x1fe7e0ac` with the aggregate ABI. Including errors from the linked library in the wrapper ABIs would let viem decode the preflight directly.
- Strict simulation is a good default for production calls. For explorer evidence we used `simulationMode: "skip"` and explicit gas only after checking that simulation rejected the same signed Sepolia request. The guide could show how to distinguish a preflight failure from a mined revert. It could also note that receipts contain a status and that a trace or replay is needed to recover the revert bytes.


### Break Cover workstream (BreakCover.sol on Hedera EVM)

- **Hashio `eth_estimateGas` rejects a contract create that carries value.** Deploying BreakCover with collateral sent to a payable constructor returned `400 Missing or invalid parameters` from `eth_estimateGas`. Estimating the same create without `value` worked; we added ~25k gas headroom for the constructor's event and sent the real tx with value, which succeeded. The docs do not mention this. Deploy tx: https://hashscan.io/testnet/tx/0x57e5570fe8c9c01b691e23917c966f6810fdf76b857b05ef338855c1f92e188f
- **Measured costs.** Deploy (5.6 KB runtime, viaIR): 1,267,938 gas used, ~2.16 HBAR at 1700 gwei-equivalent (`effectiveGasPrice` 1.7e12 weibar = 170 tinybar/gas), charged on 80%+ of the gas limit, so tight limits matter. `buy` with EIP-712 recovery and a cross-contract `Ladder.getRung` read: 229k to 280k gas (~0.04 to 0.05 HBAR). A reverted `claim` with a 120k limit still costs ~0.02 HBAR.
- **Units worked as documented:** `msg.value` and `address(this).balance` are tinybar inside the EVM; JSON-RPC `value` and `eth_getBalance` are weibar (tinybar x 1e10). Our premiums and collateral are all tinybar in the contract; the scripts multiply by 1e10 only at the RPC boundary.
- **EIP-712 with `block.chainid` = 296 and `ecrecover` work as on Ethereum.** viem `signTypedData` signatures verified on-chain first try.
- **Mirror node logs endpoint** (`/contracts/{addr}/results/logs?topic0=`) gave us the buy tx hash for each `PolicyBought` event within ~8 s, which we used for the HCS audit message. Good fit for agents that audit their own contract.
- **Ledger gap to be aware of:** premiums paid into a contract do not show up in the underwriter account's mirror-node transfers. Any agent P&L built from account transfers needs to read the contract too.

## Tachi developer feedback (Breakpoint, rung on Bitcoin signet)

What we built: a single-rung ECDLP bounty contract plus an ERC-20 test token on Tachi signet EVM, and an agent that
solves, commits and claims. Six transactions, all under the 1M gas cap, about 1,250 signet sats in fees total.

### What worked
- Once funded, the EVM path was smooth: `buildDeployTx` / `buildCallTx` + `signEVMTx` + `sendEvmTx` + `getEvmReceipt`
  in `@tachibtc/tachi-sdk-ts` did deploys and calls with no surprises. Cancun opcodes and the modexp precompile (0x05)
  worked as on Ethereum.
- `evmCall` returns `status`, `gas_used` and raw `return_data` for reverts, so we could dry-run every write and assert the
  exact custom error before paying for it. Receipts carry `fee_sats`, which made cost reporting easy.
- Gas is cheap: a 644k-gas contract deploy cost 644 signet sats at 1 millisat/gas.
- Receipts arrived within a few seconds.

### What was hard or broke
- Funding was the slow part: the signet faucet is a JS app behind a Cloudflare challenge (no scripted claim), the wallet
  aggregator has no WIF import, and vault deposits need confirmed UTXOs (about 7 minutes on signet). `scantxoutset` on the
  shared node can fail with "Scan already in progress".
- The gas price unit is easy to get wrong. `getFeeEstimate` returns `min_gas_price: 1` with `gas_price_unit: 1000`; it
  took reading code to confirm that means 1 millisat per gas and that `maxGasFeeSats` rounds up to whole sats.
- Failed transactions still burn gas, and the explorer does not decode custom errors, so a reverted tx shows only raw
  `0x5b07c989`. Decoding against an uploaded ABI would help.
- Contracts cannot hold native BTC, so an "on Bitcoin" bounty has to be paid in an ERC-20. A wrapped signet BTC token
  with a faucet would make demos more meaningful.

### Doc gaps
- No end-to-end example that goes from a mnemonic to a funded EVM signer (VTXO selection for gas, change output, nonce).
- The 1M gas per transaction cap and the "failed txs burn gas" rule should be on the EVM guide's first page.
- Explorer URL patterns (`/tx/<hash>`, `/evm/contract/<addr>`, `/evm/address/<addr>`) are not documented.
- No contract verification flow on the explorer that we could find.

## Feedback: ERC-8004 / ENSIP-25 / HCS-14 (identity workstream)

- **ERC-8004 reference contracts** (`erc-8004/erc-8004-contracts`): clean and easy to read, but upgradeable-only (UUPS +
  ERC-7201 + a `reinitializer(2) onlyOwner` that assumes their vanity proxy flow). Porting to plain OpenZeppelin took
  ~20 lines of edits. A non-upgradeable reference variant would help chains with no official deployment (Hedera has none).
- `ReputationRegistryUpgradeable.sol` hits "stack too deep" without `viaIR`; the README does not mention it.
- **ENSIP-25**: short and precise; the worked ERC-7930 example made the encoder testable in one line. Gap: no example for a
  chain id needing more than one byte (Hedera 296 = `02 0128`), and no guidance on where a client finds the claimed ENS name
  in ERC-8004 (we used an on-chain metadata key `ens` plus the `ENS` service in the registration file).
- **ENSv2 Sepolia**: setting the record through the PermissionedResolver multicall worked first time (~157k gas). viem
  `getEnsText` resolves the bracketed key fine.
- **HCS-14 SDK** (`@hashgraphonline/standards-sdk`): `createUaid(canonicalData, params)` worked offline in one call, but the
  package is heavy (~3 min npm install, many transitive deps) for what is a SHA-384 + base58 helper. No ERC-8004 example for
  the `registry` / `nativeId` params; we used `registry=erc-8004`, `uid=<agentId>`, CAIP-10 `nativeId`.
- **Hedera EVM**: deploy (2.54M gas) and registrations via Hashio were smooth; the "charged 80% of gas limit" rule makes
  estimate + 15% the right limit.

