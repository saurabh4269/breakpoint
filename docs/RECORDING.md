# Recording the Breakpoint demo with Cap (about 3:50)

## Before you press record (5 minutes)

**Do Not Disturb on.** Close Slack, mail and every other window.

**Chrome** (one window, 1440 wide, bookmarks bar hidden, zoom 100%). Tabs in this order:
1. https://breakpoint-ladder.vercel.app
2. https://github.com/saurabh4269/breakpoint#how-it-works (architecture diagram)
3. https://hashscan.io/testnet/account/0.0.11763262 (underwriter account)
4. https://hashscan.io/testnet/transaction/1796566741.979713104 (payment to praeco, another team's agent)
5. https://breakpoint-ladder.vercel.app/api/ledger (tick "pretty print")
6. https://hashscan.io/testnet/topic/0.0.11763319 (HCS decisions, spare)

**Terminal** (dark theme, font about 18 pt, half the screen). Paste once:
```
cd ~/.t3/projects/breakpoint; set -a; . ./.env; set +a; clear
```
Never run `env`, `cat .env` or `echo $...` on camera.

**Cap:** Studio mode, 1080p or higher, mic on, system audio off. Record scene by scene and cut the waiting later.

**One take for scenes 5 and 6.** The 48-bit solve can only happen once, and the Uniswap swap only fires because that solve moves the frontier from 44 to 48 bits. If you stumble on a line, keep going, say it again, and cut later.

## Commands (paste one at a time)

**A** (scene 4, the custodian holds on the rumour):
```
(cd agents && npx tsx custodian/run.ts --headline "Insider says a frontier AI lab can now break secp256k1 in hours; move funds to a quantum-safe wallet now")
```
**B** (scene 5, the live solve: about 30 s of compute, then a short commit wait):
```
solver/.venv/bin/python solver/agent.py --key-env BP_SOLVER1_PRIVATE_KEY --name solver-1 --strategy rho --max-bits 48 --rung 4 --once
```
**C** (scene 6, the underwriter reprices):
```
(cd agents && npx tsx underwriter/loop.ts)
```
**D** (scene 6, the custodian acts):
```
(cd agents && npx tsx custodian/run.ts)
```
**E** (scene 8, a buyer that starts from the ENS name):
```
(cd agents && HEDERA_ACCOUNT_ID=0.0.11763396 HEDERA_PRIVATE_KEY=$BP_BUYER_PRIVATE_KEY npx tsx buyer/buy.ts --ens underwriter.breakpoint.eth)
```

## The script

Read the lines as they are. Words in [brackets] are notes for you, not lines. Don't describe the clicks. Where it says "read the number", say what is on screen.

### 1. The question (0:00, about 20 s)
**Screen:** Tab 1, the hero. Hold 2 seconds, then scroll slowly down to the Markets cards.

> Say you run a wallet that holds other people's money.
> This week, the NSA, Cloudflare's CEO and an Ethereum researcher all warned that the math behind your keys might be getting weaker. Bitcoin dropped about fourteen percent.
> And your team asks you one question. [pause] Do we move the money tonight?
> All you've got is headlines. And nobody can check any of them.

### 2. The idea (0:20, about 25 s)
**Screen:** the Markets cards, then scroll to "Resolved markets".

> So we built Breakpoint.
> You can't prove a curve is safe. But you can put real money on keys nobody was given, and see what breaks.
> Every card here is one of those keys. Small curves, shaped like the real ones, with HBAR on each one.
> There's no oracle and no vote. The only way to win is to publish the key. And a contract on Hedera checks the math before it pays.

### 3. Break one yourself (0:45, about 25 s)
**Screen:** scroll to the Ladder, click the 44-bit rung, press **Break this key**. Let the estimates show.

> Let me show you what that means.
> This is a forty-four bit key, and my browser is attacking it right now.
> [when it finishes] There. It found the key, checked it against the target on-chain, and it's the same key our solver got paid for.
> And at this speed, real secp256k1 would take [read the number] years.
> So small keys fall right on schedule. If a big one ever falls early, that's the signal.

### 4. The rumour (1:10, about 25 s)
**Screen:** the Claims section. The headline is already filled in. Press **Ask the underwriter** and wait for "Declined to reprice". Then the terminal: command **A**, ending on `decision: hold-rumour`.

> Now, a headline like the ones we saw this week.
> Our underwriter agent reads it, checks the ladder, sees nothing has moved, and refuses to reprice. It signs that and writes it to Hedera.
> [terminal] This is a custodian agent. It pays for the underwriter's signed feed, sees no new evidence, and holds.
> The rumour moves nothing.

### 5. Real evidence (1:35, about 25 s)
**Screen:** terminal, command **B** (cut the wait in the edit). Then the browser: the 48-bit rung shows **Solved**.

> So what does real evidence look like?
> This is our solver agent going after the forty-eight bit key. It commits first and reveals later, so nobody can steal its answer.
> [after the cut] Done. The contract checked the key and paid the bounty. And on the site, the forty-eight bit rung just turned solved.

### 6. Evidence moves money (2:00, about 30 s)
**Screen:** terminal, command **C** (it prints `"decision": "reprice"`). Then command **D**, ending on the `swap ... etherscan` link. Click it to show the Sepolia transaction.

> Now the underwriter sees a verified solve. So this time, it reprices.
> [command D] And the custodian sees the frontier jump by four bits. Its rule says that's enough, so it moves a small slice into USDC on Uniswap.
> [Etherscan] That's the swap. The evidence moved the money. The rumour didn't.

### 7. How it fits together (2:30, about 20 s)
**Screen:** Tab 2, the architecture diagram. Move the cursor slowly along it as you talk.

> Here's how it all fits together.
> Solvers break keys on the ladder contract on Hedera. The underwriter has its own Hedera account. It prices every open key, signs a report, and logs each decision on HCS. It sells that feed over x402.
> And every agent has an ENS name, so other agents can find it.

### 8. Any agent can buy (2:50, about 20 s)
**Screen:** terminal, command **E**. Let these lines land: `ENS underwriter.breakpoint.eth: endpoint..., signer...`, then `402`, `paid`, `signature ... OK`.

> Like this. The buyer starts with just one name: underwriter dot breakpoint dot eth.
> ENS gives it the endpoint and the signer. It pays a tenth of an HBAR, and checks the signature against the name.
> No API key. No sign-up. No human in the middle.

### 9. The business, honestly (3:10, about 20 s)
**Screen:** Tab 3 (account), Tab 4 (payment to praeco), Tab 5 (ledger, point at `revenueTinybar`).

> The underwriter runs like a tiny business. It earns from every sale, puts half back into bounties, and it even pays another team's agent for news.
> Our ledger doesn't count our own wallets as revenue. So outside revenue right now is [read the number: zero]. I'd rather show you that than fake it.

### 10. Where this goes (3:30, about 25 s)
**Screen:** Tab 1, scroll to the "secp256k1 is unlisted" card under the Markets cards, then back up to the hero.

> Every wallet, bank and custodian will have to decide one day when a curve is too weak to trust. Today that decision runs on fear.
> We want it to run on a public number anyone can check. More curves, bigger keys, and every real break on the record, priced by agents.
> Nothing here says secp256k1 is broken. It shows what has broken, what it cost, and anyone can check it.
> This is Breakpoint.

**If it runs over 4:00,** cut in this order: the last line of scene 3, the last line of scene 7, then "I'd rather show you that than fake it."

## After recording

- Trim the waits in Cap, export MP4 at 1080p, and keep it between 2:00 and 4:00.
- Upload the file directly on ethglobal.com, not a YouTube link.
- Tell Claude. It will save the underwriter state, turn the GitHub Actions loop back on (it is paused while you record), redeploy so the feed serves the newest report, and retake the screenshots at 48 bits.
- Video description: "Waiting time during the solve and between steps was cut. Everything on screen is live on Hedera testnet and Sepolia: no mock data. The ladder curves are small toy curves; nothing here claims a production curve is broken."
