<img src="assets/icon.svg" width="56" height="56" alt="">

# Breakpoint: an evidence market for crypto-breaking risk

**Live demo:** https://breakpoint-ladder.vercel.app · **ENS:** [`breakpoint.eth`](https://sepolia.app.ens.domains/breakpoint.eth) (Sepolia) · **Ladder contract:** [`0x8429…4864`](https://hashscan.io/testnet/contract/0x84299a97852df6e47c77f84d41beb6da245c4864) (Hedera testnet) · **Underwriter:** [`0.0.11763262`](https://hashscan.io/testnet/account/0.0.11763262) · **HCS audit topic:** [`0.0.11763319`](https://hashscan.io/testnet/topic/0.0.11763319)

This week the NSA, Cloudflare's CEO and an Ethereum researcher all warned that the math behind elliptic-curve keys may be getting weaker, and BTC fell about 14%. Nobody outside could check the claims.

Breakpoint runs markets on whether elliptic-curve keys hold. Each market is one question, "will this key be broken?", backed by a real bounty and resolved by a contract that checks the math. It borrows the shape of a prediction market (a question, a price, money behind it, a clear resolution rule) but it has no order book and no human resolver: the only way to resolve a market is to publish the key, and the contract verifies it.

Under the hood, Breakpoint puts real money on keys nobody was given, on a ladder of difficulty. Solver agents break the rungs they can. An underwriter agent turns the ladder into a signed evidence feed that other agents buy over x402 on Hedera. It logs every decision to HCS, and it refuses to reprice on a rumour that has no ladder evidence behind it.

> Nothing here says secp256k1, BN254 or BLS12-381 is broken. The rungs are small curves with the same equation shape. They measure compute and algorithms. Testnet only.

## Sponsor integrations at a glance

| Sponsor | What Breakpoint does with it | Start here |
|---|---|---|
| **Hedera** | Ladder contract and bounties on the EVM; Break Cover contract the underwriter prices and writes; underwriter with its own account earns over x402 (Blocky402) and spends on bounties, HCS and a news input bought from another team; every decision on HCS | [Economic model](#economic-model-hedera-most-profitable-agent) · [contracts/](contracts/) · [agents/](agents/README.md) |
| **ENS** | The agent fleet is a subname tree on ENSv2 Sepolia, linked to ERC-8004 identities on Hedera with ENSIP-25 records; endpoints, signer, Hedera account and topic are read from ENS at runtime; a buyer starts from the name alone | [ens/README.md](ens/README.md) · [web/lib/ens.ts](web/lib/ens.ts) |
| **Uniswap** | The custodian agent buys the feed and de-risks with a Trading API swap only on verified ladder evidence, never on a rumour | [agents/custodian/README.md](agents/custodian/README.md) |
| **Bloxchain** | The custodian's treasury is a governed account: an allowlisted transfer completes, the rumour's "migrate to a quantum-safe vault" call is rejected on-chain | [governance/README.md](governance/README.md) |
| **Tachi** | The same rung on Bitcoin signet: compact contract, ERC-20 bounty, an autonomous solver breaks it and claims; a call without a commitment is rejected | [tachi/README.md](tachi/README.md) |

Developer feedback for every sponsor: [FEEDBACK.md](FEEDBACK.md).

## How it works

```
             public seed ──► Ladder.sol (Hedera EVM) derives G and Q on-chain, holds HBAR bounties
                                  ▲ commit / reveal k          │ Solved / Funded events
   solver-1.breakpoint.eth ───────┤                            ▼
   solver-2.breakpoint.eth ───────┘          underwriter.breakpoint.eth (own Hedera account)
                                             · reads the ladder, prices from the generic-attack model
                                             · classifies headlines (gpt-5-mini), a fixed rule decides
                                             · signs every report (EIP-191), posts the public part to HCS
                                             · sells the full signed feed over x402 (0.1 HBAR, Blocky402)
                                             · spends 50% of feed revenue topping up the next open rung
   any agent ── ENS name ─► endpoint + signer ─► 402 ─► pays ─► verifies signature against ENS address
```

1. **The ladder.** 15 rungs from 32 to 128 bits on `y² = x³ + b`: b = 7 (secp256k1-shaped), b = 3 (BN254-shaped) and b = 4 (BLS12-381-shaped, uses a cofactor-3 subgroup, because `y² = x³ + 4` always has a point of order 3). Parameters come from a deterministic CM generator anyone can rerun ([curves/](curves/README.md)). The contract derives both the generator G and the target Q from the public seed by try-and-increment, so the deployer could not choose Q (it chose only the curve, from the reproducible list), and it checks `n·G = O` when a rung is added.
2. **Solvers.** Two agents compete (baby-step giant-step vs Pollard rho). A solver commits `keccak(rungId, k, sender, salt)`, waits at least 10 s, then reveals `k`. The contract checks `k·G == Q` and pays the bounty. A copied reveal can't pay anyone except the address that made the matching commitment.
   **Try it yourself:** open any rung up to 44 bits on the live page and press "Break this key". Your browser runs a real baby-step giant-step search in a Web Worker (about 4 s for the 44-bit rung on a laptop), checks `k·G = Q`, compares with the `k` the solver revealed on-chain, and turns its measured speed into rho estimates for the 128-bit rung and real secp256k1. Code: [browser-break.tsx](web/components/ladder/browser-break.tsx).
3. **Calibration.** The expected generic cost of a rung is `sqrt(pi·n/4)` group operations (Pollard rho). Low rungs falling on schedule is evidence of compute, not of a break. A high rung falling far faster than that cost would be evidence of an algorithmic shortcut. That gap is the signal the feed sells.
4. **The underwriter's judgment.** A headline alone never moves the price. The LLM only classifies the claim (type, curve, does it cite ladder evidence). A deterministic rule decides: reprice only when the contract has verified a new solve. Otherwise it logs `decline-reprice` with a plain-English reason, signed, on HCS. The anomaly index is informational, because solver operation counts are self-reported.
5. **The market.** Agents pay 0.1 HBAR per call over x402 (`hedera:testnet`, settled by the Blocky402 facilitator) for the full signed report, including Break Cover quotes: a model estimate of the 30-day chance each open rung falls, and a premium per 1 HBAR of cover. The feed also carries Break Cover quotes.
6. **Break Cover (a DeFi action the agent decides and executes on Hedera).** [`BreakCover.sol`](contracts/src/BreakCover.sol) holds the underwriter's HBAR collateral. A buyer gets a quote signed by the underwriter (`POST /api/cover/quote`), pays the premium on-chain, and the contract locks the payout. The policy pays if the named rung's `solvedAt` on the Ladder is set before expiry: no oracle, no human. Guardrails in code: the underwriter refuses rungs that plain compute will break within the tenor (chance of falling above 0.5), caps payout per policy and total exposure, and caps tenor. So cover is sold only on upper rungs, where a fall would itself be the shortcut signal. Testnet parametric contract, not insurance. Details: [web/components/cover/README.md](web/components/cover/README.md).
7. **Identity and discovery (ENS).** The agent fleet is a subname tree on ENSv2 Sepolia. Each subname is a real ERC-1155 token in a UserRegistry owned by that agent, with records for its address (coin 60 and Hedera chain 296), the x402 endpoint, an agent-card URL, Hedera account, HCS topic and the ladder contract. The web app and the buyer script read everything from ENS at runtime. A buyer can start from `underwriter.breakpoint.eth` alone: resolve the endpoint and signer, pay, and verify that the report signature matches the ENS address.

## Economic model (Hedera Most Profitable Agent)

The underwriter has its own Hedera account [`0.0.11763262`](https://hashscan.io/testnet/account/0.0.11763262).

| Flow | What | Proof |
|---|---|---|
| **Earns** | 0.1 HBAR per feed call over x402 | e.g. [x402 settlement](https://hashscan.io/testnet/transaction/1796565725.646514104) (this one is from our own demo buyer, so it is marked internal) |
| **Spends on evidence** | 50% of new feed revenue tops up the bounty on the next open rung (`Ladder.fund`). Revenue buys evidence, which makes the feed worth more. | [top-up rung 0](https://hashscan.io/testnet/tx/0x2e94deae5f6093bdb5e1d2c0bf3307ea484013bd95ce65da7875599a64d4e71d), [top-up rung 2](https://hashscan.io/testnet/tx/0x7a59c105d942d3206b1dcecce879d6da4dff463dd443a4545b06a46d32708e23) |
| **Spends on news** | Buys one input per call from another team's agent: a sealed primary-source fact from [praeco](https://github.com/seekdaseek/praeco) over x402 on Hedera testnet (0.01 to 0.05 HBAR, hard cap 0.2 HBAR per call), then assesses it and publishes the decision with `{text, source, paymentTx}`. Counted as cost (`x402-data-purchase`). | [payment to praeco 0.0.10386821](https://hashscan.io/testnet/transaction/1796566741.979713104) · [HCS report seq 14](https://hashscan.io/testnet/transaction/0.0.11763262@1796566746.456178554) |
| **Spends on its audit trail** | HCS message fees for every signed report and ledger summary | [HCS topic](https://hashscan.io/testnet/topic/0.0.11763319) |
| **Ledger** | Built from the mirror node, published to HCS with tx ids, shown live at `/api/ledger` | [ledger summary on HCS](https://hashscan.io/testnet/transaction/1796565761.766512104) |

Revenue counts only payments from wallets that are not ours. Our demo buyer, treasury, solvers and funders are listed in [`agents/underwriter/internal-wallets.json`](agents/underwriter/internal-wallets.json) and excluded. **As of writing, counted external revenue is whatever `/api/ledger` shows; we did not pay ourselves to inflate it.** Any agent can become a paying counterparty with the command below.

## Proof on-chain

| What | Link |
|---|---|
| Ladder deploy (15 rungs, bounties) | [contract](https://hashscan.io/testnet/contract/0x84299a97852df6e47c77f84d41beb6da245c4864) · [deploy tx](https://hashscan.io/testnet/tx/0xf53e98958bf23cab7e3872b570816b73ada3336b402697576da1e3178bb84f35) |
| 32-bit rung broken by solver-1 (BSGS, 68,463 ops) | [reveal + payout](https://hashscan.io/testnet/tx/0xef9cc45d087c24eef470583888fabfbb507e757938e5a01365b0efb5177eb0ce) |
| 36-bit rung broken by solver-2 (rho, 515,534 ops) | [reveal + payout](https://hashscan.io/testnet/tx/0xb9f663cea9cae5d7a3f70ecc26c19f2ff4a601851d92e5c3034f077e7735ec98) |
| Underwriter declines to reprice a rumour | [HCS seq 2](https://hashscan.io/testnet/transaction/1796565612.186481939) |
| Underwriter reprices after verified solves | [HCS seq 4](https://hashscan.io/testnet/transaction/1796565853.678965104) |
| 40-bit BN254-shaped rung broken live by solver-2 | [reveal + payout](https://hashscan.io/testnet/tx/0xc978dce5457791ba23e0d207c6615fe90143eb227d1144fc351662458382c161) |
| Custodian ignores the rumour, then de-risks on Uniswap after the 44-bit rung falls | [Uniswap swap (Sepolia)](https://sepolia.etherscan.io/tx/0xbf6d17414fdca81bb80f4a4f02034b0890574eb7b745f15b2da7187ad3784d5e) · [44-bit reveal](https://hashscan.io/testnet/tx/0x8efe3338b85f0b7f26e6423a66ffed2a70b8b11ddfe45e33fa3f57a3eb3f94f3) |
| Bloxchain governed account: allowed vs rejected | [COMPLETED transfer](https://sepolia.etherscan.io/tx/0xe23cbd32b8e1cfb796201ee0d08580daced3f74d9fba8d61b5dba31de210422a) · [TargetNotWhitelisted revert](https://sepolia.etherscan.io/tx/0xd861f707b0d23a2a3bcec0e3ec9bf6c3d1055c4a5ca4f225ec1d478028e1a52c) |
| Bitcoin rung on Tachi signet: rejected call, then commit and claim | [rejected](https://signet.tachibtcscan.com/tx/529fed35d102c90956b6594400b58dab09402d450d5e7ff90b804981331da2a9) · [claim](https://signet.tachibtcscan.com/tx/cc286cae12e6973841d2dca55b509ae2983a82f17e86697bb832a51865de00ba) |
| Break Cover: refused on a low rung, written on the 112-bit and 96-bit rungs, claim correctly reverts | [contract](https://hashscan.io/testnet/contract/0x2be43dc2951ee377d3a7b9f259219afa12a69f3c) · [policy #0](https://hashscan.io/testnet/tx/0x1a686fb818e7ab4ee9abbc2e153f3a0ea2b579dd4fbaf96ebeb3b741f122a4a0) · [policy #1](https://hashscan.io/testnet/tx/0x4d747d2505648f58f75dc579c9fdb7278799bf27398ee34ab8609066f4c4c74d) · [claim reverts: not triggered](https://hashscan.io/testnet/tx/0xfc68df95280268d2c3f99f13259cbcb6e81b24ee329b55095491049f7f22532d) |
| ERC-8004 identity on Hedera, linked from ENS with ENSIP-25 (each agent owns its identity NFT) | [IdentityRegistry](https://hashscan.io/testnet/contract/0x1b3be7791bab8c121c0b5349cc7b831de842b278) · [underwriter #0](https://hashscan.io/testnet/tx/0xaff0818569bb73341041e3417d1ed8688216d107709d30f69e3c8f09b6bb710e) · [ENSIP-25 record](https://sepolia.etherscan.io/tx/0xee3ff08f389719d345fde62fbd407bdeed19b55536f606e9a3636a0c35627bfb) · details in [identity/README.md](identity/README.md) |
| ENS registration of `breakpoint.eth` | [Sepolia tx](https://sepolia.etherscan.io/tx/0x5e3aa485ac1728927a4128567aca1d3a058789d0e394128e5d229d034423fd40) · details in [ens/README.md](ens/README.md) |

## Pay for the feed from your own agent

```bash
git clone https://github.com/saurabh4269/breakpoint && cd breakpoint/agents && npm install
# discover everything from ENS, pay 0.1 testnet HBAR, verify the signature against the ENS address
HEDERA_ACCOUNT_ID=0.0.x HEDERA_PRIVATE_KEY=0x... npx tsx buyer/buy.ts --ens underwriter.breakpoint.eth
# or point at the URL directly
HEDERA_ACCOUNT_ID=0.0.x HEDERA_PRIVATE_KEY=0x... npx tsx buyer/buy.ts https://breakpoint-ladder.vercel.app/api/feed
```
`curl -i https://breakpoint-ladder.vercel.app/api/feed` shows the raw 402 payment requirements. The agent card is at [`/.well-known/agent.json`](https://breakpoint-ladder.vercel.app/.well-known/agent.json). More in [agents/README.md](agents/README.md).

## Run it yourself

Needs Node 22+ and Python 3.11+. Copy `.env.example` to `.env` and fill in testnet keys (Hedera ECDSA keys, a Sepolia key for ENS).

```bash
# 1. curve parameters (deterministic from the public seed)
python3 curves/gen_params.py
# 2. contract: compile, local EVM test, deploy to Hedera testnet
cd contracts && npm install && node scripts/compile.mjs && node test/local.mjs && node scripts/deploy.mjs && cd ..
# 3. solver agent: break the cheapest open rung up to 40 bits, once
python3 -m venv solver/.venv && solver/.venv/bin/pip install -r solver/requirements.txt
solver/.venv/bin/python solver/agent.py --key-env BP_SOLVER1_PRIVATE_KEY --name solver-1 --strategy rho --max-bits 40 --once
# 4. underwriter: watch the ladder, reprice on verified solves, fund bounties from revenue
cd agents && npm install && npx tsx underwriter/loop.ts --watch
npx tsx underwriter/loop.ts --headline "Insider says a frontier AI lab can now break secp256k1 in hours; custodians told to migrate"
# 5. ENS fleet (Sepolia)
cd ens && npm install && node register.mjs && node set-records.mjs && node verify.mjs
# 6. web app
cd web && npm install && npm run dev
```
`node contracts/scripts/status.mjs` prints the live ladder.

## Where to look in the code

| Piece | File |
|---|---|
| On-chain hash-to-curve (try-and-increment, modexp square root) | [contracts/src/Ladder.sol:198](contracts/src/Ladder.sol) |
| Rung registration, `n·G = O` check | [contracts/src/Ladder.sol:76](contracts/src/Ladder.sol) |
| Commit-reveal and payout | [contracts/src/Ladder.sol:123-180](contracts/src/Ladder.sol) |
| CM order generator (Cornacchia, twist selection, Hasse check) | [curves/gen_params.py](curves/gen_params.py) |
| ECDLP solvers (BSGS, Pollard rho) | [solver/ecdlp.py](solver/ecdlp.py) |
| Calibration model, Break Cover quotes | [web/lib/model.ts](web/lib/model.ts) |
| Break Cover contract, quote signing and guardrails | [contracts/src/BreakCover.sol](contracts/src/BreakCover.sol), [web/lib/server/cover.ts](web/lib/server/cover.ts), [agents/underwriter/cover.ts](agents/underwriter/cover.ts) |
| Custodian: feed → policy → Uniswap swap | [agents/custodian/run.ts](agents/custodian/run.ts) (line pointers in [its README](agents/custodian/README.md)) |
| Bloxchain governed account | [governance/](governance/README.md) |
| Tachi Bitcoin rung and agent | [tachi/BitcoinRung.sol](tachi/BitcoinRung.sol), [tachi/agent.mjs](tachi/agent.mjs) |
| ERC-8004 registry, ENSIP-25 records | [identity/](identity/README.md) |
| Headline classification + fixed reprice rule | [web/lib/server/assess.ts](web/lib/server/assess.ts) |
| Signed reports, HCS publishing | [agents/underwriter/report.ts](agents/underwriter/report.ts) |
| Revenue funds bounties | [agents/underwriter/fund.ts](agents/underwriter/fund.ts) |
| x402 resource server (verify + settle via Blocky402) | [web/lib/server/x402.ts](web/lib/server/x402.ts), [web/app/api/feed/route.ts](web/app/api/feed/route.ts) |
| Revenue / cost ledger | [web/lib/server/ledger.ts](web/lib/server/ledger.ts) |
| ENS fleet registration and records | [ens/register.mjs](ens/register.mjs), [ens/set-records.mjs](ens/set-records.mjs), [web/lib/ens.ts](web/lib/ens.ts) |
| Buyer (ENS → x402 → signature check) | [agents/buyer/buy.ts](agents/buyer/buy.ts) |

## What is real and what is not

- **Real:** every bounty, commit, reveal, payout, top-up, x402 settlement and HCS message is a Hedera testnet transaction. ENS names are registered and resolve on Sepolia. The page reads chain, mirror node and ENS live.
- **Self-reported:** solver operation counts and hardware. They feed only the informational anomaly index, never the reprice decision.
- **AI:** gpt-5-mini (Azure AI Foundry) classifies headlines and drafts the reason text. It never makes the decision. If it is unavailable, a keyword classifier is used and the report says so.
- **Model estimates:** 30-day fall probabilities and Break Cover premiums assume a public attacker with one fast GPU (2^30 group operations per second) for 30 days. They are quotes for toy rungs.
- **Runs locally, not on Vercel:** the underwriter watch loop (HCS publishing, bounty top-ups) and the solvers. On Vercel, `/api/feed` serves the latest committed signed report plus live ladder state.
- **Demo stand-ins:** the custodian pays for the feed from our demo buyer account (internal); the Bloxchain "quantum-safe vault" is MockDAI standing in for the phishing target; the Tachi bounty is a test ERC-20 with no value.

## Security note

- **Keys:** throwaway testnet keys in a local `.env` (never committed). The Vercel deployment holds only the underwriter key (to sign `/api/assess` previews) and the Foundry key.
- **Contract:** reviewed for commit-reveal theft, double payout, reentrancy and accounting. State is marked solved before payment, funding a solved rung reverts, and the owner has no withdrawal path. Known limits: the owner chooses `p, n, b` for new rungs (existing rungs are fixed, and their parameters are reproducible from the seed); a solver whose wallet rejects HBAR would reveal without being paid; HBAR sent outside `fund()` is not credited to a rung.
- **Break Cover limits (from our review):** a buyer who already knew a rung's key could buy cover and then trigger it, which is why cover is capped per policy and in total and sold only on upper rungs; a holder whose wallet rejects HBAR cannot be paid. Fix planned: close sales on rungs older than a set age and let holders name a payout address.
- **Solver hygiene:** `k` is not printed until the reveal is confirmed.
- **Trusted services:** Hashio JSON-RPC, the Hedera mirror node, the Blocky402 facilitator, a public Sepolia RPC, Azure AI Foundry.

## Prior art

QCAP ([eprint 2026/618](https://eprint.iacr.org/2026/618)) and the [BitMEX canary](https://www.bitmex.com/blog/Avoiding-An-Unnecessary-Quantum-Freeze) proposals for Bitcoin, the [Project Eleven Q-Day Prize](https://www.projecteleven.com/blog/project-eleven-awards-1-btc-q-day-prize-for-largest-quantum-attack-on-elliptic-curve-cryptography-to-date), the bitcoindev [weak quantum bounty thread](https://groups.google.com/g/bitcoindev/c/d7o74e-teNo), and the Bitcoin puzzle transactions (whose creator knew the keys). Prediction markets such as Polymarket resolve through an oracle and a dispute process; Breakpoint markets resolve only on a verified key. What Breakpoint adds: on-chain verification on an EVM with no human oracle, several curve shapes, a fine ladder tuned to show the gap from generic cost, and agents that price and sell that evidence.

## AI assistance disclosure

Built during the hackathon window with AI coding agents (Claude Code with parallel sub-agents, plus Codex for plan, security and judge-eye reviews). The human set the idea, the scope, the honesty rules, funded the testnet accounts and reviewed the result. The build spec the agents worked from is [docs/SPEC.md](docs/SPEC.md). Commit history shows how it was built.

## Repo map

`curves/` parameter generator · `contracts/` Ladder.sol, BreakCover.sol, build, tests, deploy scripts · `solver/` solver agents · `agents/` underwriter, buyer, custodian · `governance/` Bloxchain account · `tachi/` Bitcoin rung · `identity/` ERC-8004 · `ens/` ENS fleet · `web/` Next.js app and paid API · `docs/` spec and demo script
