# ETHGlobal submission text (copy into the form)

Track: Building from Scratch. Prizes: ENS Best Integration of AI Agents with ENSv2, Hedera Most Profitable Agent.

**Project name:** Breakpoint

**Tagline (94 chars):** Real bounties on keys nobody was given, and an agent that sells what breaks as signed evidence

## Description

Breakpoint is an evidence market for crypto-breaking risk.

This week the NSA, Cloudflare's CEO and an Ethereum researcher warned that elliptic-curve keys may be getting weaker, and BTC fell about 14%. Nobody outside could check those claims. An agent that holds money had only headlines to act on.

We put real HBAR on keys nobody was given. A contract on Hedera testnet holds bounties on a ladder of 15 elliptic-curve keys, from 32 to 128 bits, on small curves with the same equation as secp256k1 and BN254, plus a BLS12-381-shaped subgroup. The contract derives each target from a public seed and checks every answer on-chain before it pays. Solver agents compete with commit-reveal claims. Four rungs have fallen so far, 32 to 44 bits, which is what plain compute predicts. Anyone can check this on the live page: open the 44-bit rung, press "Break this key", and your own browser finds the key in a few seconds, checks it against the on-chain target, and turns its measured speed into an estimate for real secp256k1.

An underwriter agent with its own Hedera account reads the ladder and sells a signed evidence feed over x402 for 0.1 HBAR a call. It signs every decision and logs it on HCS. When a rumour arrives and nothing on the ladder has moved, it declines to reprice and says why. When a rung falls, it reprices. It also buys one of its own inputs, a sourced fact, from another team's agent over x402.

Each agent has an ENSv2 name on Sepolia. A buyer starts from underwriter.breakpoint.eth, finds the endpoint and signer in its records, pays, and checks the signature against the name.

Around this we built a custodian that swaps on Uniswap only after a real solve, a Bloxchain governed treasury that rejects the rumour's "migrate now" transfer, a Break Cover contract, and the same rung on Bitcoin through Tachi.

No outside agent has paid for the feed yet, so the ledger shows a loss. Nothing here says a real curve is broken. Testnet only.

## How it's made

The curves come from a stdlib Python generator. It picks primes from a public seed and gets each group order with the CM method for j=0 curves: Cornacchia on 4p = t² + 3v², then a Hasse check.

Ladder.sol runs on the Hedera EVM. It hashes the seed to a curve point on-chain (try-and-increment, modexp square roots) and checks n·G = O when a rung is registered. Claims are commit-reveal, bound to the sender and the rung, with a 10 second minimum age. We compiled it with solc-js, tested it on a local EVM and deployed it with viem through Hashio. Hashio reports values in weibar (tinybar × 1e10), so all our value math converts.

The solvers are Python agents (baby-step giant-step and Pollard rho). They pick the cheapest open rung, solve, commit, wait and reveal. The same attack also runs in the visitor's browser: a Web Worker does baby-step giant-step with BigInt on rungs up to 44 bits, and on larger rungs it times real point additions on that curve to estimate the attack.

The underwriter is TypeScript. Its price model uses sqrt(pi·n/4) group operations against a stated attacker budget of 2^30 operations per second. gpt-5-mini on Azure AI Foundry only classifies headlines. A fixed rule decides: reprice only on a solve the contract verified. Each report is canonical JSON with an EIP-191 signature, and we post its public fields to HCS with @hashgraph/sdk.

The feed is an x402 v2 resource server in a Next.js route, exact scheme in HBAR on hedera:testnet, settled through the Blocky402 facilitator. Each paid call returns the HCS-anchored report plus a spot quote signed at call time. The ledger is built from the mirror node and marks our own wallets as internal.

For ENS we used ENSv2 on Sepolia: a PermissionedResolver per name, UserRegistry subnames held by each agent, multicall record writes, and the Universal Resolver at runtime. We deployed ERC-8004 identity and reputation registries on Hedera and linked them to the names through ENSIP-25.

The ENSv2 UserRegistry address for Sepolia was missing from the docs. We found it in the ensjs changelog.

We built this with Claude Code and used Codex for reviews. The README has the full disclosure.

## How did you use ENS?

Each agent has an ENSv2 subname on Sepolia (underwriter, solver-1, solver-2, ladder under breakpoint.eth), and each subname is a UserRegistry token owned by that agent's wallet. The records hold what another agent needs: the x402 endpoint, the signing address, the Hedera account and the HCS topic. Our buyer script starts from underwriter.breakpoint.eth and nothing else: it resolves those records at runtime, pays, and rejects the report if the signature does not match the name's address. ENSIP-25 records link each name to its ERC-8004 identity on Hedera, and the registration file links back, so both directions can be checked. Some of our record keys, such as agent-fleet and hcs-topic, are our own and not yet standards.

## How did you use Hedera?

The Ladder contract runs on the Hedera EVM. It holds HBAR bounties and verifies every key on-chain before it pays. The underwriter has its own account, 0.0.11763262. It earns 0.1 HBAR per feed call over x402 through Blocky402, and it pays for its own input from another team's agent (praeco) over x402. Every decision and every ledger summary goes to HCS topic 0.0.11763319. We build the revenue and cost ledger from the mirror node and keep our own wallets out of revenue, so right now it honestly shows zero outside revenue and about 4.9 HBAR of cost. ERC-8004 identities and the Break Cover contract also run on Hedera testnet.

## What we learned

A signed report is not evidence if it is stale. Our first paid feed returned the report baked in at build time, so a buyer paid 0.1 HBAR for old data. Now each paid call also returns a spot quote signed at that moment, with a flag when the anchored report is old.

An agent has to judge a claim against the evidence for that claim. After a real solve, our rumour check started to answer "repriced" for any headline, because it looked at the whole ladder. Now it judges each headline with no solves attached and reports earlier solves separately.

An honest ledger changes the story. We first counted 3 HBAR of cover collateral as a cost. When we fixed that and marked our own wallets internal, outside revenue was zero. Building an agent that can earn was the easy part. Getting another team's agent to pay is distribution, not code.

## What's next

Working now, on testnet: the ladder (15 rungs, 4 solved), solver agents, the underwriter with HCS reports, the x402 feed, the praeco purchase, the ENS names, ERC-8004 with ENSIP-25, Break Cover (2 live policies, refusals on low rungs), the custodian's Uniswap swap on Sepolia, Bloxchain allowed and rejected transfers, and the Tachi rung solved and claimed on signet.

Planned: outside buyers for the feed, an underwriter on mainnet, closing cover sales on rungs past a set age, a payout address that cover holders can name, registered HCS-14 IDs (today they are only computed), a standard A2A agent card, and reputation from raters other than ourselves.

## Links

- Repo: https://github.com/saurabh4269/breakpoint
- Live demo: https://breakpoint-ladder.vercel.app
- Ledger (live): https://breakpoint-ladder.vercel.app/api/ledger
- Underwriter account: https://hashscan.io/testnet/account/0.0.11763262
- HCS topic: https://hashscan.io/testnet/topic/0.0.11763319
- Ladder contract: https://hashscan.io/testnet/contract/0x84299a97852df6e47c77f84d41beb6da245c4864
- Break Cover: https://hashscan.io/testnet/contract/0x2be43dc2951ee377d3a7b9f259219afa12a69f3c
- ERC-8004 registry: https://hashscan.io/testnet/contract/0x1b3be7791bab8c121c0b5349cc7b831de842b278
- ENS: https://sepolia.app.ens.domains/breakpoint.eth
- Payment to praeco: https://hashscan.io/testnet/transaction/1796566741.979713104
- Declined to reprice (HCS): https://hashscan.io/testnet/transaction/1796565612.186481939
- Repriced (HCS): https://hashscan.io/testnet/transaction/1796565853.678965104
- Agent card: https://breakpoint-ladder.vercel.app/.well-known/agent.json

## Screenshots
`docs/screenshots/*.png`. Logo: `assets/icon.svg`.
