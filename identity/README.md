# identity: ERC-8004 agent identity on Hedera, linked from ENS (ENSIP-25) and HCS-14

Each Breakpoint agent has an on-chain identity NFT in an ERC-8004 Identity Registry on Hedera testnet, minted
from **the agent's own key**, so the agent owns its identity. Its ENS name points at that registry entry with an
ENSIP-25 text record, and the registry entry points back at the ENS name. Anyone can check both directions.

## What is live (Hedera testnet, chain 296)

| What | Link |
|---|---|
| IdentityRegistry `0x1b3b…b278` | [contract](https://hashscan.io/testnet/contract/0x1b3be7791bab8c121c0b5349cc7b831de842b278) · [deploy tx](https://hashscan.io/testnet/tx/0xd890f24310f8c1831dab4532aaa73a2bd028bf318cbbe9b70bcc7b2340b179e8) |
| ReputationRegistry `0xecbc…57f3` | [contract](https://hashscan.io/testnet/contract/0xecbc35afa5b6e604b76e452da5a8d71660aa57f3) · [deploy tx](https://hashscan.io/testnet/tx/0xf5fc5bee8f537bc53097fbb00a3d2dcea40015700a7567b69bc249310a41db68) |
| underwriter.breakpoint.eth = agentId 0 | [register tx](https://hashscan.io/testnet/tx/0xaff0818569bb73341041e3417d1ed8688216d107709d30f69e3c8f09b6bb710e) · [ENSIP-25 record tx](https://sepolia.etherscan.io/tx/0xee3ff08f389719d345fde62fbd407bdeed19b55536f606e9a3636a0c35627bfb) · [registration file](https://breakpoint-ladder.vercel.app/agents/underwriter.json) |
| solver-1.breakpoint.eth = agentId 1 | [register tx](https://hashscan.io/testnet/tx/0x78270d68561743bad9f026fbd5ddefd02378ca28b8c17235f3832bb27c4be8cf) · [ENSIP-25 record tx](https://sepolia.etherscan.io/tx/0xbad2b6d72a0d3867ef33f4988590856f3540dcce90b10386b51956935f0a583a) · [registration file](https://breakpoint-ladder.vercel.app/agents/solver-1.json) |
| solver-2.breakpoint.eth = agentId 2 | [register tx](https://hashscan.io/testnet/tx/0x045bb5fb0aef4a43d4d7ee0b15f778aa20c4c91b60aa13338e3443846b4c2ab5) · [ENSIP-25 record tx](https://sepolia.etherscan.io/tx/0xcad92893e06f566c8a41b72038d67721ae0fc5aedc44f0d4187e307e078e303b) · [registration file](https://breakpoint-ladder.vercel.app/agents/solver-2.json) |
| Reputation: underwriter's feedback on verified solves | solver-1 [32-bit](https://hashscan.io/testnet/tx/0x0d3c8d7ebd2846205f35c3f26a53f5fa7a586e1cddac0209ac8ac36008b4c65d) · solver-2 [36-bit](https://hashscan.io/testnet/tx/0x09af9789352eaf4e48f532d737ff999b94ca286129d20484a541c4e3b927ab7e), [40-bit](https://hashscan.io/testnet/tx/0x210eb148eb1ee53f5cdebb2b408a42c76cc8d73e4940c280162d33952ac08913), [44-bit](https://hashscan.io/testnet/tx/0xeabc77875cb7b0332d3cf0ac2b06795988db6fe7a15178122fdb7d4d36e6e9b7) |

All values (and the latest verification output) are in [`web/lib/generated/identity.json`](../web/lib/generated/identity.json).

## How the link works

- **agentRegistry** (ERC-8004): `eip155:296:0x1b3be7791bab8c121c0b5349cc7b831de842b278`.
- **ERC-7930 encoding** of the registry (ENSIP-25): `0x0001` version, `0000` eip155, `02` + `0128` (chain 296), `14` + address:
  `0x00010000020128141b3be7791bab8c121c0b5349cc7b831de842b278`. The encoder reproduces the ENSIP-25 mainnet example exactly.
- **ENS -> registry**: on `underwriter.breakpoint.eth` the text record
  `agent-registration[0x00010000020128141b3be7791bab8c121c0b5349cc7b831de842b278][0]` = `"1"` (same for solver-1 `[1]`, solver-2 `[2]`).
  Set by the ENS wallet through the fleet's PermissionedResolver, the same path `ens/set-records.mjs` uses.
- **Registry -> ENS**: each entry's on-chain metadata key `ens` holds the ENS name (how clients get the claimed name, as
  ENSIP-25 asks registries to document), and its `agentURI` is `https://breakpoint-ladder.vercel.app/agents/<name>.json`, an
  ERC-8004 `registration-v1` file whose services include `{"name":"ENS","endpoint":"<name>.breakpoint.eth"}` and whose
  `registrations` list this exact `agentId` + `agentRegistry`. Served by `web/app/agents/[name]/route.ts`.
- The ENS name's `addr` equals the identity NFT owner (checked by `verify.mjs`).
- **HCS-14**: each agent also has a deterministic `uaid:aid:…` from `@hashgraphonline/standards-sdk` (`createUaid`), with
  routing params `uid=<agentId>;registry=erc-8004;nativeId=eip155:296:<owner>;domain=<ens name>`. It is listed as a service in
  the registration file. It is derived, not registered anywhere on-chain.

## Contracts

`src/IdentityRegistry.sol` and `src/ReputationRegistry.sol` are faithful non-upgradeable ports of
[erc-8004/erc-8004-contracts](https://github.com/erc-8004/erc-8004-contracts) v2.0.0: same functions, events, reserved
`agentWallet` key, EIP-712 domain and self-feedback guard. Dropped: the UUPS proxy, the owner and the ERC-7201 storage slot.
There is no official ERC-8004 deployment on Hedera, so these are Breakpoint's own deployment. The Validation Registry is not deployed.

## Run it

```bash
cd identity && npm install
node scripts/compile.mjs      # solc-js, cancun
node scripts/deploy.mjs       # IdentityRegistry from BP_TREASURY_PRIVATE_KEY (skips if state.json has it)
node scripts/register.mjs     # each agent registers from its own key (BP_UNDERWRITER / BP_SOLVER1 / BP_SOLVER2)
node scripts/ens-link.mjs     # ENSIP-25 text records on Sepolia (ENS_SEPOLIA_PRIVATE_KEY), uses ens/lib.mjs
node scripts/hcs14.mjs        # HCS-14 UAIDs -> hcs14.json
node scripts/reputation.mjs   # ReputationRegistry + underwriter feedback for each verified solve in solver/runs.jsonl
node scripts/verify.mjs       # two-way check, writes web/lib/generated/identity.json
FILE_BASE=http://localhost:3000 node scripts/verify.mjs   # also check registration files on a local dev server
```

The UI panel is `web/components/identity/identity-panel.tsx`; it reruns the two-way check in the browser (Hashio + Sepolia RPC).

## Real vs not

- Real: both registries, the three identity NFTs (owned by the agents' keys), the ENSIP-25 text records, the feedback txs.
- Internal: the reputation feedback comes from Breakpoint's own underwriter about Breakpoint's own solvers. Each item cites
  the on-chain reveal tx the Ladder contract verified, but it is not independent third-party reputation.
- `registrationFileServed` in identity.json is `false`/`null` until the web app with `/agents/<name>.json` is deployed.
