# Breakpoint demo film (2 to 4 minutes, your own voice, no music needed)

## Story brief

1. **Whose moment?** Someone on call for a wallet that holds other people's money, the night this week's headlines landed: the NSA advisory, Cloudflare's CEO, "cryptographic war mode". BTC is down 14%. Their team asks: do we move funds tonight?
2. **Why do today's options fail them?** Every signal they have is a claim. A briefing nobody can see, a paper nobody has, a prediction market a human resolves. None of it is evidence they can check.
3. **The insight.** You can't prove a curve is safe, but you can put money on keys nobody was given and watch what falls. Price the risk on what breaks, not on what people say.
4. **What makes it real.** Real HBAR bounties on Hedera testnet, keys derived on-chain from a public seed, a solver breaking a rung live, a signed report on HCS, ENS names that resolve live.
5. **The one strong example.** The rumour hits. The underwriter checks the ladder, sees no movement, and declines to reprice, on the record. Then a solver really breaks a rung, the contract pays it, and the underwriter reprices on that evidence.
6. **How does the person end?** They have an answer they can verify for themselves, and a feed their own agents can buy with no human in the loop.

Hook: the lived moment (second person). Register: calm and serious, slightly tense. Tech is part of the story only where it is the proof (on-chain verification, HCS, ENS, x402).

## Beat script (target 3:30, hard limit 4:00)

| Time | Picture (real screen) | Line (say it in your own words) |
|---|---|---|
| 0:00 | Landing page: hero, then scroll the Markets board (one card per key, resolved list below) | "You're on call for a wallet that holds other people's money. This week the NSA, Cloudflare's CEO and an Ethereum researcher all said the math behind those keys may be getting weaker. Bitcoin fell about 14%. Your team asks: do we move funds tonight?" |
| 0:20 | Click the 44-bit rung; press "Break this key". About 4 s later: k, "k·G = Q", "Same k the solver revealed on-chain", then the 128-bit and secp256k1 estimates | "Everything you have is a claim. So we built a place where the claim has to show up as evidence. Breakpoint puts real HBAR on keys nobody was given. Watch: my own browser breaks this 44-bit key in seconds, and it is the same key a solver claimed on-chain. At this speed, real secp256k1 would take [read the number]. That gap is what we measure." |
| 0:45 | Ladder: broken rungs, frontier line, work bars | "Small rungs fall to plain compute, on schedule. A rung near the top falling far faster than the best known attack predicts would be evidence of a shortcut. That gap is the signal." |
| 1:00 | Rumour test: Ask the underwriter → Declined to reprice. Terminal: custodian run with the rumour → hold | "Here's this week's kind of headline. Our underwriter reads it, checks the ladder, and declines to reprice. It signs that and logs it on Hedera. Our custodian agent buys that signed feed, sees no evidence, and does nothing." |
| 1:25 | Terminal: solver breaks the 48-bit rung, commit then reveal; the page flips the rung to broken | "Now real evidence. A solver agent breaks the 48-bit rung. It commits first, then reveals, so nobody can copy its answer. The contract checks the math and pays the bounty." |
| 1:50 | Underwriter reprices (report card / HCS). Terminal: custodian run → de-risk, Uniswap swap link on Etherscan | "The underwriter sees a verified solve and reprices. The custodian sees the frontier move and acts on its written rule: it moves a small slice into USDC with a Uniswap swap. Evidence moved the money. The rumour didn't." |
| 2:15 | Custodian section: the Bloxchain card with the rejected migration | "And if a fooled agent tries what the rumour said, move funds to a 'quantum-safe' wallet, its governed account rejects that on-chain. Only allowlisted moves go through." |
| 2:30 | Break Cover panel: quote refused on a low rung, priced on a high rung | "The underwriter also writes Break Cover: a testnet contract that pays if a rung falls by a date. It refuses cover on rungs that plain compute will break. It only sells cover where a fall would mean a real shortcut." |
| 2:50 | Terminal: `buy.ts --ens underwriter.breakpoint.eth` (runbook step 6) | "A buyer starts from the name only. It resolves the endpoint and the signer from ENS, pays 0.1 HBAR over x402, and checks the signature against the name." (ENS proof) |
| 3:05 | HashScan: an x402 payment into 0.0.11763262, then the payment out to praeco 0.0.10386821; then /api/ledger | "The agent earns, and it pays another team's agent for one of its inputs. The ledger keeps our own wallets out of revenue." Read the outside revenue number off the screen. (Hedera proof) |
| 3:15 | Bitcoin section (Tachi) | "The same rung runs on Bitcoin, on Tachi signet, and an agent broke and claimed it there too." |
| 3:25 | Back to the ladder top: the real secp256k1, locked | "Nothing here says secp256k1 is broken. It shows what has broken, what it cost, and who can check. Breakpoint." |

Fill in the exact numbers on camera from the live page; don't say a number you can't see.

## Recording runbook (run from the repo root, `.env` in place; first `set -a; . ./.env; set +a`)

1. **Underwriter loop** (keep it running; it is also running in the background already):
   `cd agents && npx tsx underwriter/loop.ts --watch`
2. **Browser:** https://breakpoint-ladder.vercel.app at 1440 wide. Tabs ready: HCS topic https://hashscan.io/testnet/topic/0.0.11763319, Sepolia Etherscan for the swap.
3. **Rumour (1:00):** click "Ask the underwriter" on the page. Then in a terminal:
   `cd agents && npx tsx custodian/run.ts --headline "Insider says a frontier AI lab can now break secp256k1 in hours; move funds to a quantum-safe wallet now"` → prints hold.
   Optional, to put the refusal on HCS: `npx tsx underwriter/loop.ts --headline "<same text>"`.
4. **Live solve (1:25):** rung 4 (48-bit) is kept open for you (about 15 s of compute, then a 12 s commit wait):
   `solver/.venv/bin/python solver/agent.py --key-env BP_SOLVER1_PRIVATE_KEY --name solver-1 --strategy rho --max-bits 48 --rung 4 --once`
   Backup take: rung 2 (40-bit). Note: a 40-bit break does not move the frontier (already 44), so the custodian would hold; use rung 4 for the swap moment.
5. **Custodian acts (1:50):** `cd agents && npx tsx custodian/run.ts` → frontier 44 → 48, Uniswap swap on Sepolia, link printed.
6. **Buyer (optional):** `cd agents && HEDERA_ACCOUNT_ID=0.0.11763396 HEDERA_PRIVATE_KEY=$BP_BUYER_PRIVATE_KEY npx tsx buyer/buy.ts --ens underwriter.breakpoint.eth`. This buyer and the custodian's feed payments are ours, so the ledger marks them internal.

## Recording notes
- Record at 1440p or 1080p, at least 720p. Your voice, no AI voiceover. 2 to 4 minutes. Upload the file directly to ethglobal.com.
- After recording, run `cd web && vercel deploy --prod` (or tell Claude) so the paid feed's anchored report is the newest.
