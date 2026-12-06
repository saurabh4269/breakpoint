# Tachi developer feedback (Breakpoint, rung on Bitcoin signet)

What we built: a single-rung ECDLP bounty contract plus an ERC-20 test token on Tachi signet EVM, and an agent that
solves, commits and claims. Six transactions, all under the 1M gas cap, about 1,250 signet sats in fees total.

## What worked
- Once funded, the EVM path was smooth: `buildDeployTx` / `buildCallTx` + `signEVMTx` + `sendEvmTx` + `getEvmReceipt`
  in `@tachibtc/tachi-sdk-ts` did deploys and calls with no surprises. Cancun opcodes and the modexp precompile (0x05)
  worked as on Ethereum.
- `evmCall` returns `status`, `gas_used` and raw `return_data` for reverts, so we could dry-run every write and assert the
  exact custom error before paying for it. Receipts carry `fee_sats`, which made cost reporting easy.
- Gas is cheap: a 644k-gas contract deploy cost 644 signet sats at 1 millisat/gas.
- Receipts arrived within a few seconds.

## What was hard or broke
- Funding was the slow part: the signet faucet is a JS app behind a Cloudflare challenge (no scripted claim), the wallet
  aggregator has no WIF import, and vault deposits need confirmed UTXOs (about 7 minutes on signet). `scantxoutset` on the
  shared node can fail with "Scan already in progress".
- The gas price unit is easy to get wrong. `getFeeEstimate` returns `min_gas_price: 1` with `gas_price_unit: 1000`; it
  took reading code to confirm that means 1 millisat per gas and that `maxGasFeeSats` rounds up to whole sats.
- Failed transactions still burn gas, and the explorer does not decode custom errors, so a reverted tx shows only raw
  `0x5b07c989`. Decoding against an uploaded ABI would help.
- Contracts cannot hold native BTC, so an "on Bitcoin" bounty has to be paid in an ERC-20. A wrapped signet BTC token
  with a faucet would make demos more meaningful.

## Doc gaps
- No end-to-end example that goes from a mnemonic to a funded EVM signer (VTXO selection for gas, change output, nonce).
- The 1M gas per transaction cap and the "failed txs burn gas" rule should be on the EVM guide's first page.
- Explorer URL patterns (`/tx/<hash>`, `/evm/contract/<addr>`, `/evm/address/<addr>`) are not documented.
- No contract verification flow on the explorer that we could find.
