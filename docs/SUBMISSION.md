# ETHGlobal submission text (copy into the form)

**Project name:** Breakpoint

**Short description (≤100 chars):** An evidence market for crypto-breaking risk: real bounties on keys nobody was given, priced by agents

**Live demo:** https://breakpoint-ladder.vercel.app
**Repo:** https://github.com/saurabh4269/breakpoint
**Prizes:** Hedera Most Profitable Agent · Hedera Smartest DeFi Agent (Break Cover + custodian) · ENS Best Integration of AI Agents with ENSv2 · Uniswap Build with Uniswap · ParticleCS Bloxchain Best Governed Agentic App · Tachi Best Agentic App on Bitcoin. Uniswap and Bloxchain feedback forms: link https://github.com/saurabh4269/breakpoint/blob/main/FEEDBACK.md

## Description

This week the NSA, Cloudflare's CEO and an Ethereum researcher warned that the math behind elliptic-curve keys may be getting weaker, and BTC fell about 14%. Nobody outside could check the claims. Agents that hold or move money had nothing to price that risk on except headlines.

Breakpoint turns the question "is crypto breaking?" into evidence anyone can check. A contract on Hedera holds real HBAR bounties on a ladder of elliptic-curve keys, from 32 to 128 bits, on curves with the same equation as secp256k1 and BN254 (and a BLS12-381-shaped subgroup). The contract derives every target from a public seed, so nobody was given the key, and it verifies a solution on-chain before it pays. Solver agents compete to break rungs with commit-reveal claims.

An underwriter agent with its own Hedera account reads the ladder, compares each solve with the cost of the best known generic attack, and sells a signed evidence feed to other agents over x402 for 0.1 HBAR a call. Every decision is signed and logged on HCS. The key behaviour: when a rumour arrives with no ladder movement, the underwriter declines to reprice and says why, on the record. When a rung really falls, it reprices. Half of feed revenue tops up the next bounty, so revenue buys more evidence.

Every agent has an ENS name on ENSv2 Sepolia (`underwriter.breakpoint.eth`, `solver-1`, `solver-2`, `ladder`), as real subname tokens with endpoint, signer, Hedera account and HCS topic records. A buyer can start from the name alone: resolve the endpoint and signer, pay over x402, and verify the signature against the ENS address.

The evidence is used, not just sold. A custodian agent buys the feed, ignores the "migrate now" rumour, and only after a real 44-bit solve moves a small slice of ETH into USDC with a Uniswap Trading API swap. Its treasury sits in a Bloxchain governed account, which completed an allowlisted transfer and rejected the rumour's "quantum-safe vault" migration on-chain. The underwriter also writes Break Cover on Hedera: a parametric contract that pays if a named rung falls before expiry, read straight from the Ladder. It refuses rungs that plain compute will break, so it only sells cover where a fall would mean a new attack. The same rung also runs on Bitcoin through Tachi signet, where an agent broke and claimed it. Each agent owns an ERC-8004 identity NFT on Hedera, linked both ways with its ENS name through ENSIP-25.

Nothing here says a real curve is broken. The rungs measure compute and algorithms; the signal is a rung falling far faster than generic cost predicts. Testnet only.

## How it's made

- **Curves:** a stdlib Python generator picks primes from the public seed and computes group orders with the CM method for j-invariant 0 curves (Cornacchia on 4p = t² + 3v², six twist candidates, Hasse uniqueness check). `y² = x³ + 4` always has a point of order 3, so the BLS12-381-shaped rung uses a cofactor-3 subgroup.
- **Ladder.sol (Hedera EVM):** on-chain try-and-increment hash-to-curve with modexp square roots, Jacobian scalar multiplication, `n·G = O` check on registration, commit-reveal bound to sender and rung with a minimum age, reentrancy-safe payout. Compiled with solc-js, tested on a local EVM, deployed with viem through Hashio.
- **Solvers:** baby-step giant-step and Pollard rho agents in Python that pick the cheapest open rung, solve, commit, wait, and reveal.
- **Underwriter:** TypeScript agent. A calibration model (sqrt(pi·n/4) group operations, a stated attacker budget) produces Break Cover quotes. gpt-5-mini (Azure AI Foundry) only classifies headlines; a fixed rule decides (reprice only on on-chain verified solves). Reports are canonical JSON, EIP-191 signed, with the public part posted to HCS via @hashgraph/sdk. A ledger built from the mirror node separates external revenue from our own wallets.
- **x402:** a v2 resource server in a Next.js route (`hedera:testnet`, exact scheme, HBAR) that verifies and settles through the Blocky402 facilitator. Each paid call returns the HCS-anchored report plus a fresh spot quote signed for that buyer.
- **ENS:** ENSv2 Sepolia registration with a per-name PermissionedResolver, a UserRegistry subname tree whose tokens are owned by each agent, multicall record batches, and runtime resolution via the Universal Resolver in both the web app and the buyer script.
- **Web:** Next.js on Vercel. The page reads Hashio, the mirror node, HCS and ENS live, checks report signatures in the browser, and links every number to HashScan or Etherscan.
- **Hacky bit:** the ENSv2 UserRegistry implementation address for Sepolia was missing from the docs; we found it in the ensjs changelog.

## Honest status
- External revenue at submission: see https://breakpoint-ladder.vercel.app/api/ledger (our own demo buyer's payments are marked internal and not counted).
- Break Cover is a live testnet contract; a payout has only been shown in the local test, because cover is sold only on upper rungs that have not fallen.
- HCS-14 IDs are computed, not registered on-chain. The ERC-8004 reputation entries are our underwriter rating our solvers, labelled as such.
- AI tools were used to build this (Claude Code, Codex for reviews). See README "AI assistance disclosure".

## Screenshots
`docs/screenshots/1-hero.png` … `6-agents.png`. Logo: `assets/icon.svg`.
