# Recording the Breakpoint demo with Cap (about 3:45)

## Before you press record (5 minutes)

**Do Not Disturb on.** Close Slack, mail and other tabs.

**Terminal** (one window, dark theme, font about 18 pt, window about half the screen):
```
cd ~/.t3/projects/breakpoint && set -a && . ./.env && set +a && clear
```
Never run `env`, `cat .env` or `echo $...` on camera.

**Chrome** (1440 wide, bookmarks bar hidden, zoom 100%). Open these tabs in this order:
1. https://breakpoint-ladder.vercel.app
2. https://hashscan.io/testnet/account/0.0.11763262 (underwriter account)
3. https://hashscan.io/testnet/transaction/1796566741.979713104 (payment to praeco, another team's agent)
4. https://breakpoint-ladder.vercel.app/api/ledger (tick "pretty print")
5. https://hashscan.io/testnet/topic/0.0.11763319 (HCS decisions, spare)

**Cap:** Studio mode, 1080p or higher, mic on, system audio off. Record scene by scene and cut the waiting in Cap's editor.

**One-shot warning:** the 48-bit solve (scene 4) can only happen once, and the Uniswap swap in scene 5 only fires because that solve moves the frontier from 44 to 48 bits. Record scenes 4 and 5 in one take. If you stumble on a line, keep recording, say it again, and cut later.

## Commands (paste one at a time)

Scene 3 (rumour, custodian holds):
```
cd agents && npx tsx custodian/run.ts --headline "Insider says a frontier AI lab can now break secp256k1 in hours; move funds to a quantum-safe wallet now"; cd ..
```
Scene 4 (live solve, about 15 s of compute, then a 12 s commit wait):
```
solver/.venv/bin/python solver/agent.py --key-env BP_SOLVER1_PRIVATE_KEY --name solver-1 --strategy rho --max-bits 48 --rung 4 --once
```
Scene 5 (custodian acts):
```
cd agents && npx tsx custodian/run.ts; cd ..
```
Scene 6 (a buyer starts from the ENS name):
```
cd agents && HEDERA_ACCOUNT_ID=0.0.11763396 HEDERA_PRIVATE_KEY=$BP_BUYER_PRIVATE_KEY npx tsx buyer/buy.ts --ens underwriter.breakpoint.eth; cd ..
```

## Script

Calm and serious, a little tense. Say it in your own words. Never describe the clicks. Read numbers off the screen; don't say a number you can't see.

| # | Time | On screen | Say |
|---|---|---|---|
| 1 | 0:00 | Tab 1, the hero. Hold 2 s, then scroll slowly into the Markets board | "You look after a wallet that holds other people's money. This week the NSA, Cloudflare's CEO and an Ethereum researcher all warned that the keys behind it may be getting weaker. Bitcoin fell about fourteen percent. Your team asks one question: do we move the money tonight?" |
| 1b | 0:20 | Markets cards, then the "Resolved" list | "Everything you have is a claim. So we built markets where a claim has to show up as evidence. Each card is a key nobody was given, with real HBAR on it. The only way to resolve one is to publish the key, and a contract checks the math." |
| 2 | 0:40 | Scroll to the ladder, open the **44-bit** rung, press **Break this key**. Wait for the result, then let the estimates show | "Here's what that means. My browser is attacking this 44-bit key right now. There: it found the key, checked it against the on-chain target, and it's the same key a solver claimed for the bounty. At this speed, real secp256k1 would take [read the number] years. Small keys fall on schedule. A big one falling early would be the signal." |
| 3 | 1:05 | Claims section: the headline is already filled in; press **Ask the underwriter** and show **Declined to reprice**. Then the terminal: scene 3 command, ending on `decision: hold` | "Now the kind of headline we saw this week. Our underwriter agent reads it, checks the ladder, sees nothing has moved, and declines to reprice. It signs that and writes it to Hedera. Our custodian agent pays for that signed feed, sees no evidence, and holds." |
| 4 | 1:30 | Terminal: scene 4 command (cut the waits). Then the browser: the 48-bit rung turns **Solved**, and the hero shows 48 bits | "Now real evidence. A solver agent goes after the 48-bit key. It commits first and reveals after, so nobody can copy its answer. The contract checks the key and pays the bounty." |
| 5 | 2:00 | Terminal: scene 5 command, ending on `swap ... etherscan` link. Click it: the Sepolia Etherscan tx. Optional: the Pricing section showing the new signed report | "The underwriter sees a verified solve and reprices. The custodian sees the frontier move and follows its written rule: it moves a small slice into USDC through Uniswap. Evidence moved the money. The rumour didn't." |
| 6 | 2:30 | Terminal: scene 6 command. Let the lines land: `ENS underwriter.breakpoint.eth: endpoint..., signer...`, `402`, `paid`, `signature ... OK (address from ENS)` | "Any agent can buy this feed. It starts from one name, underwriter.breakpoint.eth. ENS gives it the endpoint and the signer. It pays a tenth of an HBAR over x402 and checks the signature against the name. No API key, no sign-up, no human in the loop." |
| 7 | 3:00 | Tab 2 (account), tab 3 (payment to praeco), tab 4 (ledger totals) | "The underwriter has its own Hedera account. It earns from every sale, and it pays another team's agent for a fact it uses. The ledger leaves our own wallets out of revenue, so it only counts what outsiders pay. So far that's [read revenue]." |
| 8 | 3:25 | Tab 1: scroll to the locked secp256k1 card in Markets, then back to the hero | "Nothing here says secp256k1 is broken. It shows what has broken, what it cost, and anyone can check it. That's the answer your team needed tonight. Breakpoint." |

## After recording

- Trim the waits in Cap, export MP4 at 1080p, and keep it between 2:00 and 4:00.
- Upload it directly on ethglobal.com, not as a YouTube link.
- Tell Claude, so it can redeploy and the paid feed serves the newest report.
- Put this line in the video description: "Waiting time during the solve and between steps was cut. Everything on screen is live on Hedera testnet and Sepolia."
