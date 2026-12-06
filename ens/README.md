# Breakpoint on ENS (ENSv2, Sepolia)

The Breakpoint agent fleet is an ENSv2 subname tree. Each agent's name is its identity and its
discovery record: the web app finds every agent by resolving `breakpoint.eth` live, with no
hard-coded addresses.

| Name | What it is | Subname token owner | `addr` (coin 60, and chain 296 via ENSIP-11) |
|---|---|---|---|
| [`breakpoint.eth`](https://sepolia.app.ens.domains/breakpoint.eth) | the fleet (parent) | ENS operator wallet | (none) |
| [`underwriter.breakpoint.eth`](https://sepolia.app.ens.domains/underwriter.breakpoint.eth) | underwriter agent (prices risk, sells the x402 feed, logs to HCS) | the underwriter's own key | `BP_UNDERWRITER_EVM_ADDRESS` |
| [`solver-1.breakpoint.eth`](https://sepolia.app.ens.domains/solver-1.breakpoint.eth) | solver agent (baby-step giant-step) | solver-1's own key | `BP_SOLVER1_EVM_ADDRESS` |
| [`solver-2.breakpoint.eth`](https://sepolia.app.ens.domains/solver-2.breakpoint.eth) | solver agent (Pollard rho) | solver-2's own key | `BP_SOLVER2_EVM_ADDRESS` |
| [`ladder.breakpoint.eth`](https://sepolia.app.ens.domains/ladder.breakpoint.eth) | the Ladder contract on Hedera testnet (not an agent) | ENS operator wallet | address in `contracts/deployments/hedera-testnet.json` |

Full values, addresses and every tx hash: [`names.json`](./names.json).

## How it is built (ENSv2)

- **Resolver:** a dedicated `PermissionedResolver` proxy, deployed through the ENSv2 `VerifiableFactory`
  (`0xDa70…2991`): `0x60745C43A052DEe13937d4D96cB55F23a2E5860a`. All five names keep their records here
  (setters take the DNS-encoded full name).
- **Subregistry:** a `UserRegistry` proxy (impl `0x0822…a126`, same factory) at
  `0x58d183e151B947eD0dbE67A946961799FF67871F`. `breakpoint.eth` was registered with it as its subregistry,
  and `setParent(ETHRegistry, "breakpoint")` names it canonically.
- **Subnames are real ERC-1155 tokens** in that UserRegistry, not just wildcard records. Each agent's token is
  minted to the agent's own EVM key, with roles to change its resolver, attach its own sub-registry, renew and
  transfer. The operator keeps root roles on the registry (managed fleet, see ENS docs "Fully Controlled").
- **Parent registration:** ETHRegistrar (MockUSDC approve, commit, wait 65 s, register for 1 year).
- **Records:** one `multicall` tx per name; reruns only write values that changed.
- **Resolution:** the Universal Resolver walks root → `.eth` registry → our UserRegistry → resolver. viem's
  `getEnsAddress` / `getEnsText` on a Sepolia client resolve every name.

## Records (keys)

| Key | Standard | Set on | Value source |
|---|---|---|---|
| `addr` coin 60 | ENSIP-1/9 | agents, ladder | `.env` agent addresses; ladder from `contracts/deployments/hedera-testnet.json` |
| `addr` coin `2147483944` | ENSIP-11 (EVM chain 296 = Hedera testnet) | agents, ladder | same address: where the agent actually transacts |
| `agent-context` | ENSIP-26 | all | who the agent is and how to use it (Markdown) |
| `agent-endpoint[x402]` | ENSIP-26 (protocol `x402`) | parent, underwriter | `${BREAKPOINT_URL}/api/feed` (paid feed) |
| `agent-endpoint[a2a]` | ENSIP-26 key | parent, underwriter | `${BREAKPOINT_URL}/.well-known/agent.json` (our own agent card JSON; not a full A2A agent card yet) |
| `agent-endpoint[web]` | ENSIP-26 | parent, agents | `${BREAKPOINT_URL}` |
| `description`, `url` | ENSIP-5 | all | text; `url` of solvers/ladder points at HashScan |
| `agent-fleet` | Breakpoint (custom) | parent | comma-separated member names: how clients discover the fleet |
| `com.hedera.account` | Breakpoint (custom, reverse-DNS style) | underwriter, solvers | `agents/underwriter/account.json`, else Hedera mirror node lookup of the EVM address |
| `com.hedera.contract` | Breakpoint (custom) | ladder | mirror node `/contracts/<address>` |
| `hcs-topic` | Breakpoint (custom) | all | `agents/underwriter/topic.json` |
| `ladder-contract` | Breakpoint (custom, CAIP-10) | all | `eip155:296:<Ladder address>` |

ENSIP-25 (`agent-registration[<registry>][<agentId>]`) is not used: it attests an entry in an agent registry
such as ERC-8004, and Breakpoint's agents are not registered in one. The Ladder is linked with CAIP-10 instead.

## Scripts

```bash
cd ens && npm install
node register.mjs        # one time: resolver + subregistry + breakpoint.eth + 4 subname tokens, then records
node set-records.mjs     # rerun any time; reads .env + other workstreams' files; skips unchanged/missing values
BREAKPOINT_URL=https://<final-url> node set-records.mjs   # after the final Vercel URL is known
node verify.mjs          # resolves every name back via the Universal Resolver and prints the records
```

Uses `ENS_SEPOLIA_PRIVATE_KEY` from the repo `.env`. Progress lives in `state.json`, so `register.mjs` resumes.

## Verify yourself

```bash
node -e "import('viem').then(async({createPublicClient,http})=>{const{sepolia}=await import('viem/chains');const c=createPublicClient({chain:sepolia,transport:http('https://ethereum-sepolia-rpc.publicnode.com')});const f=await c.getEnsText({name:'breakpoint.eth',key:'agent-fleet'});for(const n of f.split(','))console.log(n,await c.getEnsAddress({name:n}),await c.getEnsText({name:n,key:'agent-endpoint[x402]'}))})"
```

or open https://sepolia.app.ens.domains/breakpoint.eth.

## Transactions (Sepolia)

| Step | Tx |
|---|---|
| Deploy PermissionedResolver | [0x9a40…6d5d](https://sepolia.etherscan.io/tx/0x9a40819623b67afba233f5495ccbc26aacab600f62f4333aae2a6496fa226d5d) |
| Deploy UserRegistry (subregistry) | [0x274b…d8d2](https://sepolia.etherscan.io/tx/0x274bf78a831520ac78a039eed1308c651d73387d7733c91681ed5aeff9aed8d2) |
| MockUSDC approve | [0xfd98…fbfa](https://sepolia.etherscan.io/tx/0xfd98e06b03f6f99d93bc6cf44f8cc61a510f717c2e47796ce0e301740c14fbfa) |
| Commit | [0x0f6a…9453](https://sepolia.etherscan.io/tx/0x0f6ae848e0c7fe61f079ce5491e4073f1f1cc697f67232cc8a28db7109bd9453) |
| Register `breakpoint.eth` | [0x5e3a…fd40](https://sepolia.etherscan.io/tx/0x5e3aa485ac1728927a4128567aca1d3a058789d0e394128e5d229d034423fd40) |
| UserRegistry.setParent | [0xcd3a…f8d5](https://sepolia.etherscan.io/tx/0xcd3aca2ad1648eab660941bfe43baddcb6ad1ee5d1f97f4fab1fb9de8cdef8d5) |
| Subname `underwriter` | [0x5b0a…6aee](https://sepolia.etherscan.io/tx/0x5b0a50e4b50371f123a4d38ff9d7e903bd8747b3b8e71091bb627a871d8c6aee) |
| Subname `solver-1` | [0x0a22…a30b](https://sepolia.etherscan.io/tx/0x0a225f1f08ec12346f5fb29e3480b331b8176e14395fba88c4f4b0091c8da30b) |
| Subname `solver-2` | [0x8668…2d64](https://sepolia.etherscan.io/tx/0x866808d9209a6ffa9b53fb0612c1be4524efef05c2b32e7fc25644a28a572d64) |
| Subname `ladder` | [0x0f37…22ba](https://sepolia.etherscan.io/tx/0x0f370c157b4c65ffa606573ca670f83d0a9237e07b6ad3f1957b92ace52522ba) |

Record multicalls per name are listed in `names.json` (`names[].txs`).

## Web app

`web/lib/ens.ts` exports `resolveAgent(name)` and `resolveFleet(parent)`. `resolveFleet` reads the parent's
`agent-fleet` record and resolves each member (addresses on coin 60 and chain 296, plus all agent text records)
through the Sepolia Universal Resolver. The only constant is the parent name (`NEXT_PUBLIC_ENS_PARENT`, default
`breakpoint.eth`).

Testnet only.
