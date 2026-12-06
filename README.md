<img src="assets/icon.svg" width="56" height="56" alt="">

# Breakpoint

**Real bounties on keys nobody was given, and an agent that sells what breaks as signed evidence.**

**Live demo:** https://breakpoint-ladder.vercel.app (Hedera testnet and Sepolia)

![Breakpoint: a paper ladder of toy elliptic-curve keys on Hedera testnet](docs/screenshots/1-hero.png)

## What it does

We put real HBAR on a ladder of elliptic-curve keys that nobody was given, from 32 to 128 bits. A contract on Hedera derives every target from a public seed and pays only when someone publishes a key it can check.

Solver agents break the rungs they can. An underwriter agent with its own Hedera account reads the ladder, signs a price for each open rung, and sells that feed to other agents over x402. It logs every decision on HCS.

When a rumour says "secp256k1 is broken" and nothing on the ladder has moved, the underwriter declines to reprice and says why. When a rung really falls, it reprices.

Nothing here says secp256k1, BN254 or BLS12-381 is broken. The rungs are small curves with the same equation shape. Testnet only.

## Check it yourself

You don't need to trust our page. Every number on it comes from one of these:

| What | Where |
|---|---|
| The ladder contract, its bounties and every solve | [Ladder on HashScan](https://hashscan.io/testnet/contract/0x84299a97852df6e47c77f84d41beb6da245c4864) |
| The underwriter's own account (what it earns and spends) | [0.0.11763262](https://hashscan.io/testnet/account/0.0.11763262) |
| Every signed decision, including the refusals | [HCS topic 0.0.11763319](https://hashscan.io/testnet/topic/0.0.11763319) |
| Revenue and cost ledger, built live from the mirror node | [/api/ledger](https://breakpoint-ladder.vercel.app/api/ledger) |
| The agents' names and records | [breakpoint.eth on ENS (Sepolia)](https://sepolia.app.ens.domains/breakpoint.eth) |
| The paid feed (returns 402 until you pay) | [/api/feed](https://breakpoint-ladder.vercel.app/api/feed) · [agent card](https://breakpoint-ladder.vercel.app/.well-known/agent.json) |

The quickest check is in the browser. Open the 44-bit rung on the live page and press "Break this key". Your own browser runs a baby-step giant-step search in a few seconds, checks `k·G = Q` against the on-chain target, and shows that it is the same key a solver claimed. Then it uses the speed it just measured to estimate the 128-bit rung and real secp256k1.

To pay for the feed from your own agent, starting from the ENS name only:

```bash
git clone https://github.com/saurabh4269/breakpoint && cd breakpoint/agents && npm install
HEDERA_ACCOUNT_ID=0.0.x HEDERA_PRIVATE_KEY=0x... npx tsx buyer/buy.ts --ens underwriter.breakpoint.eth
```

It reads the endpoint and the signer from ENS, pays 0.1 testnet HBAR over x402, and checks the report's signature against the address the name resolves to.

## Why we built it

The week we built this, the NSA, Cloudflare's CEO and an Ethereum researcher all warned that the math behind elliptic-curve keys may be getting weaker, and BTC fell about 14%. Nobody outside could check any of it. If you run a wallet or an agent that holds money, all you had were headlines.

You can't prove a curve is safe. But you can put money on keys nobody was given and watch what falls. Small keys fall to plain compute, on schedule. A big key falling much earlier than the best known attack predicts would be a real signal. That gap is what Breakpoint measures and sells.

## The vision

Every wallet, bank, custodian and agent that holds money will have to decide, at some point, when a curve is too weak to trust and when to move keys. Today that decision runs on headlines and fear.

Our long-term idea is a public, checkable measure of how hard keys really are to break. The ladder grows over time: more curves, bigger rungs, and progress in hardware and algorithms shows up as rungs falling, with the cost on record. Agents price it, and the price is backed by bounties that anyone can claim. An insurer, a custodian or a protocol could read it before deciding to migrate, the way they read a price feed today.

What works today is the first step of that: one ladder of 15 rungs on Hedera testnet, two solver agents, an underwriter that prices and sells the evidence, and a few agents that act on it. The rest is the plan, not something we have built.

## What is live today

- **The ladder.** 15 rungs on `y² = x³ + b`: b = 7 (secp256k1-shaped), b = 3 (BN254-shaped) and b = 4 (BLS12-381-shaped, using a prime-order subgroup of index 3). When we wrote this, four rungs had fallen (32 to 44 bits). The live page always shows the current state.
- **Markets.** Each open rung is shown as a market: "will this key be broken?", with the expected attack time, the bounty, and a cover price where the underwriter sells cover. It looks like a prediction market, but it has no order book and no human resolver. The only way to resolve one is to publish the key.
- **The underwriter.** It charges 0.1 testnet HBAR per feed call (no outside buyer has paid yet), sends half of new feed payments, including our own demo buys, to top up the next open bounty, pays for one of its inputs (a sourced fact from praeco, another team's agent, over x402), and pays HCS fees for its audit trail.
- **ENS identity.** The underwriter and both solvers each hold their own ENSv2 subname on Sepolia under `breakpoint.eth`, with the endpoint, signer, Hedera account and topic in the records. Each of those names links both ways to an ERC-8004 identity on Hedera through ENSIP-25. `ladder.breakpoint.eth` is held by our ENS operator and points to the contract.
- **Agents that act on the evidence.** A custodian buys the feed, holds on the rumour, and swaps a small slice of ETH to USDC on Uniswap only after a verified solve moves the frontier. Its treasury is a Bloxchain governed account that rejected the rumour's "move to a quantum-safe vault" transfer on-chain.
- **Break Cover.** A testnet parametric contract on Hedera that pays if a named rung falls before expiry, read straight from the Ladder. The underwriter refuses cover on rungs that plain compute will break, so it only sells cover when its model puts the chance of a fall before expiry at 50% or less. It is not insurance.
- **Bitcoin.** The same kind of rung runs on Tachi signet, where an agent broke it and claimed the bounty.

## Honest limits

- Testnet only. Nothing is on mainnet.
- **No outside agent has paid for the feed yet.** Our own buyer's payments are marked internal and not counted, so the ledger shows a loss. Gas is most of the cost. Check [/api/ledger](https://breakpoint-ladder.vercel.app/api/ledger) for the current numbers.
- The 30-day chances and cover prices are our model (generic Pollard rho against an attacker doing 2^30 group operations per second), not a crowd price.
- Solver operation counts are self-reported. They move the model's anomaly index, and through it the chances and cover quotes, but never the reprice decision, which needs a solve the contract verified.
- A Break Cover payout has only been shown in the local test, because cover is sold only on upper rungs, which have not fallen.
- HCS-14 IDs are computed, not registered. The ERC-8004 reputation entries are our underwriter rating our solvers.
- Some ENS record keys are our own (`agent-fleet`, `hcs-topic`, `ladder-contract`), not standards yet.
- The underwriter's watch loop and the solvers run on our machine, not on Vercel.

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
                                             · sends 50% of feed payments to top up the next open rung
   any agent ── ENS name ─► endpoint + signer ─► 402 ─► pays ─► verifies signature against ENS address
```

1. **Targets nobody chose.** The contract derives the generator G and the target Q from the public seed by try-and-increment, so nobody, including us, could pick Q or know its key. It checks `n·G = O` when a rung is added. Curve parameters come from a deterministic CM generator anyone can rerun ([curves/](curves/README.md)).
2. **Claims nobody can copy.** A solver commits `keccak(rungId, k, sender, salt)`, waits at least 10 seconds, then reveals `k`. The contract checks `k·G == Q` and pays. A copied reveal can only pay the address that made the matching commit.
3. **What counts as signal.** The expected generic cost of a rung is `sqrt(pi·n/4)` group operations. Low rungs falling on schedule is evidence of compute. A high rung falling far faster than that would be evidence of a shortcut.
4. **The model never decides.** gpt-5-mini only classifies a headline (what it claims, which curve, whether it cites ladder evidence). A fixed rule decides: reprice only when the contract has verified a new solve. Otherwise the underwriter logs `decline-reprice` with its reason, signed, on HCS.
5. **The feed.** 0.1 HBAR per call over x402 (`hedera:testnet`, exact scheme, settled by the Blocky402 facilitator). Each paid call returns the HCS-anchored report plus, when the live read succeeds, a spot quote signed at the time of the call and a flag if the anchored report is out of date.

## Economic model

The underwriter has its own Hedera account, [`0.0.11763262`](https://hashscan.io/testnet/account/0.0.11763262).

| Flow | What | Proof |
|---|---|---|
| **Earns** | 0.1 HBAR per feed call over x402 | [an x402 settlement](https://hashscan.io/testnet/transaction/1796565725.646514104) (from our own demo buyer, so marked internal) |
| **Spends on evidence** | 50% of new feed payments (ours included) top up the bounty on the next open rung | [top-up rung 0](https://hashscan.io/testnet/tx/0x2e94deae5f6093bdb5e1d2c0bf3307ea484013bd95ce65da7875599a64d4e71d) · [top-up rung 2](https://hashscan.io/testnet/tx/0x7a59c105d942d3206b1dcecce879d6da4dff463dd443a4545b06a46d32708e23) |
| **Spends on news** | Buys a sourced fact from [praeco](https://github.com/seekdaseek/praeco), another team's agent, over x402 (0.01 to 0.05 HBAR, hard cap 0.2 HBAR a call), then publishes its decision with the source and payment tx | [payment to praeco](https://hashscan.io/testnet/transaction/1796566741.979713104) · [HCS report](https://hashscan.io/testnet/transaction/0.0.11763262@1796566746.456178554) |
| **Spends on its audit trail** | HCS fees for every signed report and ledger summary | [HCS topic](https://hashscan.io/testnet/topic/0.0.11763319) |
| **Ledger** | Built from the mirror node, summarised on HCS, live at `/api/ledger` | [ledger summary on HCS](https://hashscan.io/testnet/transaction/1796565761.766512104) |

Revenue counts only payments from wallets that are not ours. Our buyer, treasury, solvers and funders are listed in [`agents/underwriter/internal-wallets.json`](agents/underwriter/internal-wallets.json). We did not pay ourselves to make the number look better. Cover collateral sent to the Break Cover contract is counted as capital, not cost.

## More proof on-chain

| What | Link |
|---|---|
| Ladder deploy (15 rungs, bounties) | [deploy tx](https://hashscan.io/testnet/tx/0xf53e98958bf23cab7e3872b570816b73ada3336b402697576da1e3178bb84f35) |
| 32-bit rung broken by solver-1 | [reveal and payout](https://hashscan.io/testnet/tx/0xef9cc45d087c24eef470583888fabfbb507e757938e5a01365b0efb5177eb0ce) |
| 36-bit rung broken by solver-2 | [reveal and payout](https://hashscan.io/testnet/tx/0xb9f663cea9cae5d7a3f70ecc26c19f2ff4a601851d92e5c3034f077e7735ec98) |
| 40-bit BN254-shaped rung broken by solver-2 | [reveal and payout](https://hashscan.io/testnet/tx/0xc978dce5457791ba23e0d207c6615fe90143eb227d1144fc351662458382c161) |
| Underwriter declines to reprice a rumour | [HCS](https://hashscan.io/testnet/transaction/1796565612.186481939) |
| Underwriter reprices after verified solves | [HCS](https://hashscan.io/testnet/transaction/1796565853.678965104) |
| Custodian holds on the rumour, then swaps on Uniswap after the 44-bit rung falls | [44-bit reveal](https://hashscan.io/testnet/tx/0x8efe3338b85f0b7f26e6423a66ffed2a70b8b11ddfe45e33fa3f57a3eb3f94f3) · [Uniswap swap (Sepolia)](https://sepolia.etherscan.io/tx/0xbf6d17414fdca81bb80f4a4f02034b0890574eb7b745f15b2da7187ad3784d5e) |
| Bloxchain governed account: allowed and rejected | [completed transfer](https://sepolia.etherscan.io/tx/0xe23cbd32b8e1cfb796201ee0d08580daced3f74d9fba8d61b5dba31de210422a) · [TargetNotWhitelisted revert](https://sepolia.etherscan.io/tx/0xd861f707b0d23a2a3bcec0e3ec9bf6c3d1055c4a5ca4f225ec1d478028e1a52c) |
| Bitcoin rung on Tachi signet: rejected call, then commit and claim | [rejected](https://signet.tachibtcscan.com/tx/529fed35d102c90956b6594400b58dab09402d450d5e7ff90b804981331da2a9) · [claim](https://signet.tachibtcscan.com/tx/cc286cae12e6973841d2dca55b509ae2983a82f17e86697bb832a51865de00ba) |
| Break Cover: refused on a low rung, written on the 112-bit and 96-bit rungs, an early claim reverts | [contract](https://hashscan.io/testnet/contract/0x2be43dc2951ee377d3a7b9f259219afa12a69f3c) · [policy #0](https://hashscan.io/testnet/tx/0x1a686fb818e7ab4ee9abbc2e153f3a0ea2b579dd4fbaf96ebeb3b741f122a4a0) · [policy #1](https://hashscan.io/testnet/tx/0x4d747d2505648f58f75dc579c9fdb7278799bf27398ee34ab8609066f4c4c74d) · [claim reverts](https://hashscan.io/testnet/tx/0xfc68df95280268d2c3f99f13259cbcb6e81b24ee329b55095491049f7f22532d) |
| ERC-8004 identity on Hedera, linked from ENS with ENSIP-25 | [IdentityRegistry](https://hashscan.io/testnet/contract/0x1b3be7791bab8c121c0b5349cc7b831de842b278) · [underwriter #0](https://hashscan.io/testnet/tx/0xaff0818569bb73341041e3417d1ed8688216d107709d30f69e3c8f09b6bb710e) · [ENSIP-25 record](https://sepolia.etherscan.io/tx/0xee3ff08f389719d345fde62fbd407bdeed19b55536f606e9a3636a0c35627bfb) |
| `breakpoint.eth` registration | [Sepolia tx](https://sepolia.etherscan.io/tx/0x5e3aa485ac1728927a4128567aca1d3a058789d0e394128e5d229d034423fd40) |

## Sponsors

| Sponsor | What we do with it | Start here |
|---|---|---|
| **Hedera** | Ladder and Break Cover contracts on the EVM, the underwriter's account that earns over x402 and spends, every decision on HCS, ERC-8004 identities | [Economic model](#economic-model) · [contracts/](contracts/) · [agents/](agents/README.md) |
| **ENS** | The agent fleet as ENSv2 subnames, read at runtime by the web app and the buyer; ENSIP-25 links to ERC-8004 | [ens/README.md](ens/README.md) · [web/lib/ens.ts](web/lib/ens.ts) |
| **Uniswap** | The custodian's Trading API swap, only on verified ladder evidence | [agents/custodian/README.md](agents/custodian/README.md) |
| **Bloxchain** | The custodian's governed treasury: allowlisted transfer completes, the rumour's transfer is rejected | [governance/README.md](governance/README.md) |
| **Tachi** | A rung on Bitcoin signet, broken and claimed by an agent | [tachi/README.md](tachi/README.md) |

Our notes for each sponsor's developer team: [FEEDBACK.md](FEEDBACK.md).

## How we built it

We spent most of our time on the idea, not the code. We went back and forth with Grok Bot and Claude for many rounds: what a "quantum risk" product could honestly claim, why a bounty on keys nobody was given is evidence and a headline is not, and how to keep it from saying anything false about real curves.

Then we spent about three hours building a context pack, so coding agents could build the whole thing close to one shot. It held:

- the hackathon rules, prizes and judging criteria (`JUDGING.md`, `SCORECARD.md`) and the submission requirements (`SUBMISSION.md`)
- a folder for each partner (Hedera, ENS, Uniswap Foundation, Tachi, ParticleCS for Bloxchain), each with a `QUICKSTART.md`, the partner's docs and GitHub repos, prize requirements and the gotchas we found
- transcripts of the workshop videos, community posts and the event's resource pages
- `LIVE-TEST-RESULTS.md` and the scripts behind it: real testnet transactions we ran against every partner before building (an ENSv2 name registered, a Bloxchain governed account, a Uniswap swap on Sepolia, HCS and Hashio on Hedera, a Tachi signet transfer), with 24 fixes for places where the docs and reality disagreed
- `AGENTS.md`, `INTEGRATION.md` and prompt notes for the agents

The pack lives outside this repo, because most of it is third-party docs. The build spec we wrote from it is in [docs/SPEC.md](docs/SPEC.md), and the brief for the second wave of work is [docs/WAVE2.md](docs/WAVE2.md).

Once the idea was final, we built it with Grok Bot and T3 Code: Claude doing the work with parallel subagents, and Codex reviewing the plan, the contracts, the security and the UI. I funded the testnet accounts, made the calls on scope and honesty, and reviewed what came back.

The git history is the record of the build. Every step is a commit in this repo, made during the hackathon. A few of them:

- `9bcb5e2` curve parameter generator
- `9884710` Ladder deployed to Hedera testnet with 15 rungs and seed bounties
- `0bab623` underwriter agent with signed HCS reports
- `6cd3f72` x402 buyer that finds the endpoint and signer through ENS
- `ef23fee` ERC-8004 registry on Hedera and ENSIP-25 records
- `86d0d5f` custodian that swaps on Uniswap only on verified evidence
- `f96c404` a rung on Bitcoin with Tachi
- `105dae0` ledger fix: cover collateral is capital, not cost
- `61b5a5f` breaking a key in the visitor's browser
- `7e55f21` the markets board
- `29780cd` the three.js paper ladder in the hero

Three things we learned:

- A signed report is not evidence if it is stale. Our first paid feed returned a report baked in at build time. Now every paid call also gets a quote signed at that moment.
- An agent has to judge a claim against the evidence for that claim. After a real solve, our rumour check started answering "repriced" for any headline, because it looked at the whole ladder. Now it judges each headline on its own.
- An honest ledger changes the story. Once we stopped counting our own payments, outside revenue was zero. Building an agent that can earn was the easy part. Getting other agents to pay is distribution, not code.

## Run it yourself

Needs Node 22+ and Python 3.11+. Copy `.env.example` to `.env` and fill in testnet keys (Hedera ECDSA keys, a Sepolia key for ENS).

```bash
# 1. curve parameters (deterministic from the public seed)
python3 curves/gen_params.py
# 2. contract: compile and test on a local EVM. deploy.mjs resumes the checked-in Hedera deployment;
#    move contracts/deployments/hedera-testnet.json aside first for a fresh one
(cd contracts && npm install && node scripts/compile.mjs && node test/local.mjs && node scripts/deploy.mjs)
# 3. solver agent: break the cheapest open rung up to 40 bits, once
python3 -m venv solver/.venv && solver/.venv/bin/pip install -r solver/requirements.txt
solver/.venv/bin/python solver/agent.py --key-env BP_SOLVER1_PRIVATE_KEY --name solver-1 --strategy rho --max-bits 40 --once
# 4. underwriter (it imports from web/, so install that too). Run --watch in its own terminal
(cd web && npm install) && (cd agents && npm install)
(cd agents && npx tsx underwriter/loop.ts --watch)
(cd agents && npx tsx underwriter/loop.ts --headline "Insider says a frontier AI lab can now break secp256k1 in hours; custodians told to migrate")
# 5. ENS fleet on Sepolia. To register your own, move ens/state.json aside and set ENS_PARENT_CANDIDATES
(cd ens && npm install && node register.mjs && node set-records.mjs && node verify.mjs)
# 6. web app
(cd web && npm run dev)
```

`node contracts/scripts/status.mjs` prints the live ladder. `curl -i https://breakpoint-ladder.vercel.app/api/feed` shows the raw 402 payment requirements.

## Where to look in the code

| Piece | File |
|---|---|
| On-chain hash-to-curve (try-and-increment, modexp square root) | [contracts/src/Ladder.sol](contracts/src/Ladder.sol) |
| Rung registration and the `n·G = O` check; commit-reveal and payout | [contracts/src/Ladder.sol](contracts/src/Ladder.sol) |
| CM order generator (Cornacchia, twist selection, Hasse check) | [curves/gen_params.py](curves/gen_params.py) |
| ECDLP solvers (BSGS, Pollard rho) | [solver/ecdlp.py](solver/ecdlp.py) |
| Breaking a key in the browser | [web/components/ladder/browser-break.tsx](web/components/ladder/browser-break.tsx) |
| Price model and Break Cover quotes | [web/lib/model.ts](web/lib/model.ts) |
| Break Cover contract, quote signing and guardrails | [contracts/src/BreakCover.sol](contracts/src/BreakCover.sol) · [web/lib/server/cover.ts](web/lib/server/cover.ts) · [agents/underwriter/cover.ts](agents/underwriter/cover.ts) |
| Headline classification and the fixed reprice rule | [web/lib/server/assess.ts](web/lib/server/assess.ts) |
| Signed reports and HCS publishing | [agents/underwriter/report.ts](agents/underwriter/report.ts) |
| Revenue funds bounties | [agents/underwriter/fund.ts](agents/underwriter/fund.ts) |
| x402 resource server (verify and settle via Blocky402) | [web/lib/server/x402.ts](web/lib/server/x402.ts) · [web/app/api/feed/route.ts](web/app/api/feed/route.ts) |
| Revenue and cost ledger | [web/lib/server/ledger.ts](web/lib/server/ledger.ts) |
| ENS fleet registration and records | [ens/register.mjs](ens/register.mjs) · [ens/set-records.mjs](ens/set-records.mjs) · [web/lib/ens.ts](web/lib/ens.ts) |
| Buyer (ENS, then x402, then the signature check) | [agents/buyer/buy.ts](agents/buyer/buy.ts) |
| Custodian (feed, policy, Uniswap swap) | [agents/custodian/run.ts](agents/custodian/run.ts) |
| Bloxchain governed account | [governance/](governance/README.md) |
| Tachi Bitcoin rung and agent | [tachi/BitcoinRung.sol](tachi/BitcoinRung.sol) · [tachi/agent.mjs](tachi/agent.mjs) |
| ERC-8004 registry and ENSIP-25 records | [identity/](identity/README.md) |

## What is real and what is a stand-in

- **Real:** every bounty, commit, reveal, payout, top-up, x402 settlement and HCS message is a Hedera testnet transaction. The ENS names are registered and resolve on Sepolia. The page reads the chain, the mirror node and ENS live.
- **AI:** gpt-5-mini (Azure AI Foundry) classifies and summarises headlines. It never makes the decision, and the reason in each report comes from the fixed rule. If it is down, a keyword classifier takes over and the report says so.
- **Stand-ins for the demo:** the custodian pays for the feed from our own demo buyer account (marked internal); the Bloxchain "quantum-safe vault" is MockDAI standing in for the phishing target; the Tachi bounty is a test ERC-20 with no value.

## Security note

- **Keys:** throwaway testnet keys in a local `.env`, never committed. The Vercel deployment holds only the underwriter key (to sign previews) and the Foundry key.
- **Ladder contract:** reviewed for commit-reveal theft, double payout, reentrancy and accounting. A rung is marked solved before payment, funding a solved rung reverts, and the owner has no withdrawal path. Known limits: the owner chooses `p, n, b` for new rungs (existing ones are fixed and reproducible from the seed); if a solver's wallet rejects HBAR, its reveal reverts; HBAR sent outside `fund()` is not credited to a rung.
- **Break Cover:** a buyer who already knew a rung's key could buy cover and trigger it, which is why cover is capped per policy and in total and sold only on upper rungs. A holder whose wallet rejects HBAR cannot be paid. Planned fix: stop sales on rungs past a set age and let holders name a payout address.
- **Solvers** never print `k` before the reveal is confirmed.
- **Services we trust:** Hashio JSON-RPC, the Hedera mirror node, the Blocky402 facilitator, a public Sepolia RPC, Azure AI Foundry.

## Prior art

QCAP ([eprint 2026/618](https://eprint.iacr.org/2026/618)) and the [BitMEX Research canary](https://cointelegraph.com/news/bitmex-pitches-bitcoin-canary-fund-instead-of-quantum-coin-freeze) proposals for Bitcoin, the [Project Eleven Q-Day Prize](https://www.projecteleven.com/blog/project-eleven-awards-1-btc-q-day-prize-for-largest-quantum-attack-on-elliptic-curve-cryptography-to-date), the bitcoindev [weak quantum bounty thread](https://groups.google.com/g/bitcoindev/c/d7o74e-teNo), and the Bitcoin puzzle transactions (whose creator knew the keys). Prediction markets such as Polymarket resolve through an oracle and a dispute process. Ours resolve only on a key the contract has checked. What we add: on-chain verification on an EVM with no human oracle, several curve shapes, a fine ladder tuned to show the gap from generic cost, and agents that price and sell that evidence.

## Repo map

`curves/` parameter generator · `contracts/` Ladder.sol, BreakCover.sol, tests, deploy scripts · `solver/` solver agents · `agents/` underwriter, buyer, custodian · `governance/` Bloxchain account · `tachi/` Bitcoin rung · `identity/` ERC-8004 · `ens/` ENS fleet · `web/` Next.js app and paid API · `docs/` spec, demo script, submission text, screenshots
