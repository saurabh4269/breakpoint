# Breakpoint build spec (shared by every workstream)

Breakpoint is an evidence market for crypto-breaking risk. Real HBAR bounties sit on elliptic-curve keys that nobody owns, on a ladder of difficulty. Solver agents break the rungs they can. An underwriter agent turns the ladder state into a signed evidence feed, sells it over x402 on Hedera, logs every pricing report to HCS, and refuses to reprice on rumours that have no ladder evidence.

Honesty rules (apply to code, UI copy and docs):
- Never claim secp256k1 (or any real curve) is broken. Never say "quantum-proof".
- The rungs are small curves with the same equation shape as real curves. They measure compute and algorithms. They are not the real curves.
- Label anything simulated, seeded or AI-written. Testnet only. Never call Break Cover "insurance".

## 1. Chains and endpoints
- Hedera testnet EVM: chainId 296, RPC `https://testnet.hashio.io/api`. Mirror node `https://testnet.mirrornode.hedera.com/api/v1`. Explorer `https://hashscan.io/testnet`.
- JSON-RPC `value` is in weibar (18 decimals). Inside the EVM `msg.value` and balances are tinybar (8 decimals). 1 HBAR = 1e8 tinybar.
- ENS: ENSv2 on Sepolia (chainId 11155111), RPC `https://ethereum-sepolia-rpc.publicnode.com`.
- x402: facilitator Blocky402 `https://api.testnet.blocky402.com` (network `hedera:testnet`), client/server via `@x402/hedera` (see context pack `hedera/docs/solutions/ai/x402/*` and `resources/hedera/`).
- Context pack (read-only reference): `/private/tmp/claude-501/-Users-saurabh--t3-projects-breakpoint/0e6d57d6-acc5-4be0-a50e-daed693cde61/scratchpad/ctx/ethglobal-agenticmarkets-context`. Its `QUICKSTART.md` files and `LIVE-TEST-RESULTS.md` list `[LIVE FIX]` gotchas. Trust them.

## 2. Keys (in `/Users/saurabh/.t3/projects/breakpoint/.env`, never print, never commit)
- `BP_TREASURY_PRIVATE_KEY` / `_EVM_ADDRESS`: deploys the Ladder, seeds the first bounties.
- `BP_UNDERWRITER_PRIVATE_KEY` / `_EVM_ADDRESS`: the underwriter agent. Receives x402 feed revenue. Spends on HCS reports and on topping up bounties.
- `BP_SOLVER1_*`, `BP_SOLVER2_*`: two competing solver agents.
- `BP_BUYER_*`: our own demo buyer. Payments from it are NOT counted as revenue anywhere.
- `HEDERA_ACCOUNT_ID` + `HEDERA_PRIVATE_KEY` (ECDSA, 0.0.11762203, ~8 HBAR): existing funded account, usable as a funder.
- `ENS_SEPOLIA_PRIVATE_KEY` (~0.02 Sepolia ETH): ENS owner.
- All Hedera keys are ECDSA secp256k1. A new EVM address becomes a Hedera account (hollow) when it first receives HBAR; its first signed transaction completes it. Hashio rejects EVM txs from an account until the mirror node lists it (can lag minutes).

## 3. The ladder (contracts/)
Curves: short Weierstrass `y^2 = x^3 + b (mod p)`, `a = 0`, prime group order `n`, cofactor 1.
- `b = 7` is "secp256k1-shaped" (secp256k1 is `y^2 = x^3 + 7`).
- `b = 3` is "BN254-shaped" (BN254 G1 is `y^2 = x^3 + 3`).
- `b = 4` is "BLS12-381-shaped" (BLS12-381 G1 is `y^2 = x^3 + 4`).
These share the equation family (j-invariant 0) only. Pairing-friendliness is not reproduced. Say so.

Parameter generation (`curves/gen_params.py`, stdlib Python): pick primes `p` with `p ≡ 7 (mod 12)` (so `p ≡ 3 mod 4` for easy square roots and `p ≡ 1 mod 3` for CM), compute the order with the CM method (Cornacchia on `4p = t^2 + 3v^2`, test the six twist candidates), keep curves whose order `n` is prime. `p` is chosen deterministically from the public seed (first suitable prime at or above `2^(bits-1) + (H(seed, bits, b) mod 2^(bits-2))`), so anyone can rerun it.

Nothing-up-my-sleeve points: both the generator `G` and the target `Q` are derived on-chain from the public seed by try-and-increment: `x = uint256(keccak256(abi.encodePacked(SEED, rungId, tag, ctr))) mod p` for `ctr = 0,1,2,...` until `x^3 + b` is a square; `y = (x^3+b)^((p+1)/4) mod p`, take the even `y`. `tag` is `"G"` or `"Q"`. Nobody knows `k` with `kG = Q`. The deployer cannot pick `Q`. The contract also checks `n·G = O` when a rung is added, which proves the order on-chain.

Public seed: `SEED = keccak256("Breakpoint ladder v1 | ETHGlobal Agentic Markets | 2026-12-06")`.

Rungs (bits = bit length of p ≈ bit length of n): 32, 36, 40, 44, 48, 52 on b=7; 40 on b=3; 40 on b=4; 56, 64, 72, 80, 96, 112, 128 on b=7. Plus the real secp256k1 shown in the UI as a symbolic top rung (no bounty, not on-chain).

`Ladder.sol` (Solidity ^0.8.24, EVM Cancun, uses the modexp precompile 0x05):
```
struct Rung { uint256 p; uint256 n; uint256 b; uint256 gx; uint256 gy; uint256 qx; uint256 qy; uint256 bounty; uint64 openedAt; uint64 solvedAt; address solver; uint256 k; }
function addRung(uint256 p, uint256 n, uint256 b) external onlyOwner returns (uint256 rungId)   // derives G, Q; checks n·G = O
function fund(uint256 rungId) external payable                                                    // anyone can add bounty
function commit(uint256 rungId, bytes32 commitment) external                                     // commitment = keccak256(abi.encode(rungId, k, msg.sender, salt))
function reveal(uint256 rungId, uint256 k, bytes32 salt) external                                // needs a commit from msg.sender >= MIN_COMMIT_AGE (10 s) old; checks k·G == Q; pays bounty
function rungCount() external view returns (uint256)
function getRung(uint256 rungId) external view returns (Rung memory)
event RungAdded(uint256 indexed rungId, uint256 p, uint256 n, uint256 b, uint256 gx, uint256 gy, uint256 qx, uint256 qy);
event Funded(uint256 indexed rungId, address indexed from, uint256 amount, uint256 total);
event Committed(uint256 indexed rungId, address indexed solver, bytes32 commitment);
event Solved(uint256 indexed rungId, address indexed solver, uint256 k, uint256 bounty, uint64 secondsOpen);
```
Deployment output: `contracts/deployments/hedera-testnet.json` = `{ address, chainId: 296, deployTx, deployedAt, seed, rungs: [{ rungId, bits, b, shape, p, n, gx, gy, qx, qy, bountyTinybar, addTx }] }`. The ABI goes to `contracts/abi/Ladder.json`. The web app imports both.

Calibration (shared formula, used by the underwriter and the UI): expected generic cost of a rung = `sqrt(pi * n / 4)` group operations (Pollard rho). `workBits = log2(that)`. A rung that falls with far less work than expected (given the solver's declared hardware) is ladder evidence of an algorithmic shortcut. A rung that falls on schedule is evidence of compute only.

## 4. Solvers (solver/)
Python 3, stdlib only. `solver/ecdlp.py`: baby-step giant-step for small rungs and Pollard rho (distinguished points or Brent) for larger ones, affine arithmetic with `pow(x, -1, p)`. `solver/agent.py --key-env BP_SOLVER1_PRIVATE_KEY --name solver-1 --strategy bsgs|rho --max-bits 48`: reads open rungs from the contract over JSON-RPC, picks the cheapest unsolved one within its budget, solves it, commits, waits, reveals, prints a JSON line per event (rung, ops, seconds, tx hashes). Uses `web3`/`eth_account` from a venv if needed (`solver/requirements.txt`). Never run anything above ~52 bits locally (the Mac must not run heavy jobs over ~3 minutes).

## 5. Underwriter (agents/underwriter, TypeScript, Node 22+, run with tsx)
- Watches the Ladder (events via Hashio `eth_getLogs` or mirror node `/contracts/{addr}/results/logs`).
- Model (`agents/underwriter/model.ts`, pure functions, also imported by the web app): for each rung computes expected work, status, time open; overall `frontierBits` (largest solved rung), `anomalyIndex` (max over solved rungs of `expectedWorkBits - observedWorkBits`, where observed work is the solver's reported op count; 0 when none), and Break Cover quotes: implied probability that each unsolved rung falls within 30 days, from the generic-cost model and the public compute assumption, plus a premium per 1 HBAR of cover.
- Report = `{ v: 1, kind: "pricing-report", ts, ladder: { address, stateHash, rungs: [...] }, model: { name, version, promptHash }, inputs: { headlines: [...] }, decision: "reprice" | "hold" | "decline-reprice", reason, quotes: [...], prevReportHash }`. Signed EIP-191 by the underwriter key (`signature`, `signer`). `reportHash = keccak256(canonical JSON without signature)`.
- Publishes every report (or its hash plus a URL if over 1 KB, HCS limit is 1024 bytes per chunk; prefer compact JSON and chunking via the SDK) to the Breakpoint HCS topic. Topic id goes in `agents/underwriter/topic.json`.
- Rumour rule (the thesis): a headline alone never moves prices. The LLM (Azure Foundry `gpt-5-mini`, optional, via `AZURE_FOUNDRY_OPENAI_V1` + `AZURE_FOUNDRY_KEY` from `~/.config/azure-burst/foundry.env`) only classifies the headline (claim type, which curve, cites evidence?) and writes the plain-English reason. A deterministic policy makes the decision: reprice only when the ladder state changed (new rung solved, or anomalyIndex above threshold). Otherwise `decline-reprice`. If the LLM is unavailable a keyword classifier is used and the report says so.
- Economics: revenue = x402 payments for the feed (HBAR into the underwriter account). Spend = HCS message fees + topping up the bounty on the next unsolved rung with a share of revenue (revenue buys evidence). Ledger built from the mirror node (`/transactions?account.id=`), with our own wallets marked as "internal" and excluded from revenue.

## 6. Web app (web/, Next.js App Router, TypeScript, deployed to Vercel)
- Paid API (x402, `hedera:testnet`, HBAR, payTo = underwriter account):
  - `GET /api/feed` → latest signed frontier report + live ladder state. Price 0.5 HBAR (testnet).
- Free API: `GET /api/ladder` (public ladder state, no assessment), `POST /api/assess` `{ headline }` → underwriter decision preview (rate-limited, signed, not published unless the underwriter loop publishes it), `GET /api/ledger` (revenue/cost from the mirror node), `GET /.well-known/agent.json` (agent card: name, ENS, endpoints, price, payTo).
- Pages: one main page. Hero claim, the ladder (visual), live event stream, underwriter panel (latest report, signature verified in the browser, HCS link), rumour test, buy-the-feed panel (the real 402 response, a copy-paste buyer command, the ledger), agents resolved live from ENS.
- Every number on screen comes from chain, mirror node, ENS or the signed report. Every hash links to HashScan / Etherscan.

## 7. ENS (ens/)
ENSv2 Sepolia. Parent name (try `breakpoint.eth`, else a close variant). Subnames: `underwriter.<parent>`, `solver-1.<parent>`, `solver-2.<parent>`, `ladder.<parent>`. Records: `addr` (EVM address), text `agent-context` (ENSIP-26 style description), `agent-endpoint[x402]` / `url` (feed URL), `com.hedera.account` (0.0.x), `hcs-topic`, `ladder-contract` (`eip155:296:<address>`). Output `ens/names.json`. The web app resolves these at runtime with viem (Universal Resolver), no hard-coded values.
