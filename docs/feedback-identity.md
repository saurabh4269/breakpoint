# Feedback: ERC-8004 / ENSIP-25 / HCS-14 (identity workstream)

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
