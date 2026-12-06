# Breakpoint demo film (2 to 4 minutes, your own voice, no music needed)

## Story brief

1. **Whose moment?** Someone on call for a wallet that holds other people's money, the night this week's headlines landed: the NSA advisory, Cloudflare's CEO, "cryptographic war mode". BTC is down 14%. Their team asks: do we move funds tonight?
2. **Why do today's options fail them?** Every signal they have is a claim. A briefing nobody can see, a paper nobody has, a prediction market a human resolves. None of it is evidence they can check.
3. **The insight.** You can't prove a curve is safe, but you can put money on keys nobody owns and watch what falls. Price the risk on what breaks, not on what people say.
4. **What makes it real.** Real HBAR bounties on Hedera testnet, keys derived on-chain from a public seed, a solver breaking a rung live, a signed report on HCS, ENS names that resolve live.
5. **The one strong example.** The rumour hits. The underwriter checks the ladder, sees no movement, and declines to reprice, on the record. Then a solver really breaks a rung, the contract pays it, and the underwriter reprices on that evidence.
6. **How does the person end?** They have an answer they can verify for themselves, and a feed their own agents can buy with no human in the loop.

Hook: the lived moment (second person). Register: calm and serious, slightly tense. Tech is part of the story only where it is the proof (on-chain verification, HCS, ENS, x402).

## Beat script (target ~3:00)

| Time | Picture (real screen) | Line (say it in your own words) |
|---|---|---|
| 0:00 | Landing page, hero and the ladder | "You're on call for a wallet that holds other people's money. This week the NSA, Cloudflare's CEO and an Ethereum researcher all said the math behind those keys may be getting weaker. Bitcoin fell 14%. Your team asks: do we move funds tonight?" |
| 0:20 | Scroll the ladder slowly | "Everything you have is a claim. No paper, no proof. So we built a place where the claim has to show up as evidence." |
| 0:35 | Click a rung, the drawer with p, n, G, Q, seed | "Breakpoint puts real money on keys nobody owns. Each rung is a small curve with the same equation as secp256k1. The contract derives the target from a public seed, so the deployer could not choose it. Bigger rung, harder key." |
| 1:00 | Ladder: broken rungs, frontier line, expected work bars | "Small rungs fall to plain compute, on schedule. If a rung near the top fell far faster than the best known attack predicts, that would be evidence. That gap is the signal." |
| 1:20 | Rumour test: paste the headline, Ask the underwriter | "Here's this week's kind of headline. Our underwriter agent reads it, checks the ladder, finds nothing moved, and declines to reprice. It signs that decision and logs it on Hedera." |
| 1:45 | HashScan HCS topic message | "That refusal is on the public record, with the ladder state it checked." |
| 1:55 | Terminal: solver agent breaks the 40-bit secp256k1-shaped rung, commit then reveal; UI rung flips to broken | "Now real evidence. A solver agent breaks the 40-bit rung. It commits first, then reveals, so nobody can copy its answer. The contract checks the math and pays the bounty." |
| 2:20 | Underwriter reprices, new report; HashScan payout | "The underwriter sees a verified solve and reprices. Same rule every time: evidence moves the price, rumours don't." |
| 2:35 | Buy-the-feed panel: 402 response, buyer command, ledger | "Other agents buy this signed feed for 0.1 HBAR over x402. The underwriter spends part of that on the next bounty. Revenue buys evidence." |
| 2:50 | Agents section resolved from ENS | "Every agent has an ENS name. A buyer starts from underwriter.breakpoint.eth, finds the endpoint and the signing key, pays, and checks the signature." |
| 3:05 | Back to the ladder top: the real secp256k1, locked | "Nothing here says secp256k1 is broken. It says what has broken, what it cost, and who can check. Breakpoint." |

Fill in the exact numbers on camera from the live page; don't say a number you can't see.

## Recording runbook (run from the repo root, `.env` in place)

1. **Underwriter loop** (keep it running in a terminal you can show):
   `cd agents && npx tsx underwriter/loop.ts --watch`
2. **Browser:** https://breakpoint-ladder.vercel.app at 1440 wide. Tabs ready: the HCS topic https://hashscan.io/testnet/topic/0.0.11763319 and the underwriter account https://hashscan.io/testnet/account/0.0.11763262.
3. **Rumour (1:20):** click "Ask the underwriter" on the page (signed preview). To put the refusal on HCS for the 1:45 shot, also run:
   `cd agents && npx tsx underwriter/loop.ts --headline "Insider says a frontier AI lab can now break secp256k1 in hours; custodians told to migrate"`
4. **Live solve (1:55):** the 40-bit secp256k1-shaped rung (rung 2) is kept open for you:
   `solver/.venv/bin/python solver/agent.py --key-env BP_SOLVER1_PRIVATE_KEY --name solver-1 --strategy rho --max-bits 40 --rung 2 --once`
   It solves in about a second, commits, waits about 12 s, reveals. The page flips the rung within about 10 s and the loop publishes a reprice.
   If you need another take, rungs 3 (44-bit, ~5 s) and 7 (40-bit BLS12-381-shaped) are also open.
5. **Buyer (2:35):** shows ENS discovery, the x402 payment and both signature checks:
   `cd agents && HEDERA_ACCOUNT_ID=0.0.11763396 HEDERA_PRIVATE_KEY=$BP_BUYER_PRIVATE_KEY npx tsx buyer/buy.ts --ens underwriter.breakpoint.eth`
   (load `.env` first: `set -a; . ../.env; set +a`). This buyer is ours, so the ledger marks it internal. Say so if you show the ledger.

## Recording notes
- Record at 1440p or 1080p, at least 720p. Your voice, no AI voiceover. 2 to 4 minutes. Upload the file directly to ethglobal.com.
- After recording, run `cd web && vercel deploy --prod` (or tell Claude) so the paid feed's anchored report is the newest.
