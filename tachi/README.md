# Breakpoint rung on Bitcoin (Tachi signet EVM)

One Breakpoint rung lives on Tachi, the Bitcoin-secured EVM on signet. `BitcoinRung.sol` is a compact single-rung
version of `contracts/src/Ladder.sol`: same `y^2 = x^3 + b` family, same public seed, same try-and-increment
hash-to-curve with a modexp square root (even-root rule), commit-reveal with a minimum age, a `verify(k)` view, and
an ERC-20 bounty. Rung 1000 uses the 40-bit `b = 7` curve from `curves/params.json`, so anyone can recompute G and Q
from the seed (`local.mjs` checks the contract against `curves/gen_params.py`). This is a toy-size curve; real curves
such as secp256k1 are not affected.

## Live on Tachi Bitcoin Signet (chain ID 0x54434849)

| What | Link |
| --- | --- |
| BitcoinRung (rung 1000) | [0x8e0a...581b](https://signet.tachibtcscan.com/evm/contract/0x8e0aabf3a3b6d42354e15de28b32a1fc917f581b) |
| BPTEST test token (no value) | [0xb0b4...d832](https://signet.tachibtcscan.com/evm/contract/0xb0b41e89325df816f8a8de5a78d7c163ad8cd832) |
| Deployer (mnemonic account 0) | [0xe1bc...fa1d](https://signet.tachibtcscan.com/evm/address/0xe1bcb071d7aaf37db0f4dada438866923aeafa1d) |
| Solver agent (mnemonic account 1) | [0x6e6d...4322](https://signet.tachibtcscan.com/evm/address/0x6e6d2cf8aefe634db8139a9b78e1d23af7844322) |

| Step | Who | Result | Tx |
| --- | --- | --- | --- |
| Deploy test token | deployer | ok, 332,083 gas | [9cad479d...](https://signet.tachibtcscan.com/tx/9cad479df53b8c1515bd54e4a13f1425811bb98d9c8342fe732aad85b48ba234) |
| Deploy BitcoinRung | deployer | ok, 643,669 gas | [45265f59...](https://signet.tachibtcscan.com/tx/45265f593d73f5c1361b7289f98d872adb24e10cd1143ca23a1bdd0eba0d58eb) |
| Fund rung with 100 BPTEST | deployer | ok | [13c955c6...](https://signet.tachibtcscan.com/tx/13c955c65934cdd7442f7f5585f2164e66befcac7db89987714a970a9063fb14) |
| Reveal without a commitment | agent | **reverted** `NoCommitment()` | [529fed35...](https://signet.tachibtcscan.com/tx/529fed35d102c90956b6594400b58dab09402d450d5e7ff90b804981331da2a9) |
| Commit `keccak(rung, k, solver, salt)` | agent | ok, 68,413 gas | [e86797e7...](https://signet.tachibtcscan.com/tx/e86797e709dbd77697ed16a3a20519a321b4302569e04d1f47fa498977776b4a) |
| Reveal k, receive 100 BPTEST | agent | ok, 123,921 gas | [cc286cae...](https://signet.tachibtcscan.com/tx/cc286cae12e6973841d2dca55b509ae2983a82f17e86697bb832a51865de00ba) |

Every write stayed under Tachi's 1M gas cap. Total fees for all six writes were about 1,250 signet sats.
Full record: `deployments.json` (also summarised for the site in `web/lib/generated/tachi.json`).

## What the agent does on its own

`node agent.mjs --demo-guard` runs with no human input after start:

1. Reads `parameters()` from the deployed rung and checks it matches the recorded deployment and still holds the bounty.
2. Solves the discrete log with `solver/ecdlp.py` (baby-step giant-step) as a subprocess (about 3 s here).
3. Checks the answer with the contract's own `verify(k)` view before spending gas.
4. With `--demo-guard`, sends one reveal with no commitment so the chain shows the guard refusing it.
5. Commits `keccak256(abi.encode(rungId, k, solver, salt))` with a fresh random salt, waits for the 10 s minimum age
   (polling a simulated reveal), then reveals.
6. Verifies the payout from the receipt's `Transfer` log and from balances, then marks the run claimed.

Every write is simulated first with `evmCall`, gas-limited to 1.2x the simulation (capped per step), journalled to
disk before broadcast, and resumable if the process stops.

## Where Tachi is used

- Tachi EVM on Bitcoin signet for the two contracts and all six transactions.
- `@tachibtc/tachi-sdk-ts`: `buildDeployTx`, `buildCallTx`, `signEVMTx` (BIP340 Schnorr), `evmCall`, `getEvmNonce`,
  `sendEvmTx`, `getEvmReceipt`, `getAddressVtxos`, `getFeeEstimate`.
- Gas is paid in signet sats from each signer's ledger VTXOs, at the RPC minimum of 1 millisat per gas.
- `@tachibtc/taurus-wallet-aggregator` derives the two signers from the signet mnemonic (BIP84 receive 0 and 1).

## What is mocked or offchain

- BPTEST is a test ERC-20 we minted. Tachi EVM contracts cannot hold native BTC, so the bounty is a token with no value.
- Solving happens offchain in Python; only verification is onchain.
- The curve is 40-bit toy size by design. No real curve is broken.
- The deployer and the solver are both our own accounts (distinct addresses, so the payout really moves between them).

## Security note

- **Key custody:** keys sit in the repo's root `.env` (gitignored) on one laptop. They are signet-only test keys; the
  scripts never print them. The commit salt is kept in `artifacts/` with mode 0600 and deleted after the claim.
- **Spending controls:** each step has a hard gas cap (`GAS_CAPS` in `protocol.mjs`, never above 1M), gas price is fixed
  at 1 millisat/gas, and a write is only sent if a dry-run `evmCall` gives the expected result (success, or the exact
  expected revert for the demo). Failed transactions still burn gas, which is why we simulate first.
- **Trusted services:** the Tachi RPC (`rpc-signet.tachibtc.com`) for simulation, nonces, VTXO lists and receipts, and
  the explorer for display. A dishonest RPC could lie in simulation; the contract still enforces the rules onchain.
- **Limitations:** commit-reveal stops simple front-running of the reveal, but there is no bond, so anyone could commit
  spam. One rung, one claim. No audit. The contract has no owner and no withdraw, so an unclaimed bounty stays locked.

## Run it

```bash
cd tachi && npm install
npm test                      # local EVM: seed derivation, guards, payout, gas under 1M
node deploy.mjs --check       # balances of both signers
node deploy.mjs --rung-id 1001  # fresh deploy + fund (set TACHI_RUN_FILE to a new path first)
node agent.mjs --demo-guard   # solve, rejected reveal, commit, reveal, verify payout
node agent.mjs --status       # read claim state from chain
```

Keys come from `TACHI_SIGNET_MNEMONIC` (and optionally `TACHI_SIGNET_TWEAKED_PRIVATE_KEY_HEX`) in the root `.env`.
`TACHI_DEPLOY_SIGNER` / `TACHI_SOLVER_SIGNER` pick `mnemonic:0`, `mnemonic:1` or `taproot`.
