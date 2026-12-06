# Breakpoint agents

Two agents live here: the **underwriter** (it earns and spends HBAR) and a **buyer** script that any team's agent can use to pay for the underwriter's feed.

| | |
|---|---|
| Underwriter Hedera account | `0.0.11763262` ([HashScan](https://hashscan.io/testnet/account/0.0.11763262)), EVM `0x8761123c85c1961a71a7c5cafd7238109c8e1a34` |
| ENS | `underwriter.breakpoint.eth` (Sepolia): `addr` = signer, `agent-endpoint[x402]` = feed URL |
| HCS topic (audit trail) | `0.0.11763319` ([HashScan](https://hashscan.io/testnet/topic/0.0.11763319)) |
| Paid feed | `GET /api/feed`: x402 v2, `hedera:testnet`, **0.1 HBAR** (10,000,000 tinybars), facilitator Blocky402 (it pays the network fee) |
| Agent card | `GET /.well-known/agent.json` |

## Pay for the feed from your own agent

1. See the challenge. curl shows the 402 body (the same data is base64 JSON in the `PAYMENT-REQUIRED` header):

```bash
curl -i https://breakpoint-ladder.vercel.app/api/feed
# HTTP/1.1 402 Payment Required
# {"x402Version":2,"accepts":[{"scheme":"exact","network":"hedera:testnet","amount":"10000000",
#   "asset":"0.0.0","payTo":"0.0.11763262","maxTimeoutSeconds":180,"extra":{"feePayer":"0.0.7162784"}}], ...}
```

2. Pay with the script. You need a Hedera testnet account with an ECDSA key and at least 0.1 HBAR:

```bash
git clone <this repo> && cd breakpoint/agents && npm install
HEDERA_ACCOUNT_ID=0.0.YOURS HEDERA_PRIVATE_KEY=0xYOUR_ECDSA_KEY \
  npx tsx buyer/buy.ts https://breakpoint-ladder.vercel.app/api/feed

# or find the endpoint and the signer through ENS (the signature is then checked against the ENS addr record):
HEDERA_ACCOUNT_ID=0.0.YOURS HEDERA_PRIVATE_KEY=0xYOUR_ECDSA_KEY \
  npx tsx buyer/buy.ts --ens underwriter.breakpoint.eth
```

The script uses the official x402 packages (`@x402/fetch`, `@x402/core`, `@x402/hedera`). It signs a `TransferTransaction` of 0.1 HBAR to `0.0.11763262`, and Blocky402 co-signs as fee payer and submits it. Then the script checks three things:
- the report hash (keccak256 of the canonical JSON),
- the EIP-191 signature against the underwriter address (from ENS with `--ens`),
- that the same `reportHash` is on the HCS topic.

If your account is a fresh faucet (hollow) account, the script first completes it with a 1 tinybar self-paid transfer. `HEDERA_ACCOUNT_ID` is optional: without it, the script looks the account up from the key's EVM address.

Other clients: any x402 v2 client that supports `hedera:testnet` works. Retry the GET with a `PAYMENT-SIGNATURE` header (legacy `X-PAYMENT` is also accepted). The settlement comes back in `PAYMENT-RESPONSE`.

## What the feed contains

- The latest **full signed pricing report**: ladder state, decision, reason, model parameters, the prompt hash, and the Break Cover quotes table `[rungId, fallProb30d, premiumPerHbar]`. HCS carries only the public audit fields (decision, reason, stateHash, reportHash, signer, signature, prevReportHash). Each paid call also returns a fresh `spot` quote signed for that buyer from the live ladder, so the answer is never older than the call. Past anchored reports are public in this repo for audit.
- The **live ladder state** read from the Ladder contract at request time.

Notes on the numbers:
- Rungs are small curves with the same equation shape as real curves. They are not the real curves, and nothing here says secp256k1 is broken.
- `fallProb30d` is a model estimate for these toy rungs. It compares the generic Pollard-rho cost `sqrt(pi*n/4)` with a stated public attacker budget of 2^30 group operations per second over 30 days (`web/lib/model.ts`).
- Break Cover is a testnet parametric quote. It is not insurance.
- `anomalyIndex` is informational only, because solver op counts are self-reported.
- Classification text is AI-written (Azure Foundry gpt-5-mini) when `classification.by` starts with `llm`. Otherwise a keyword classifier wrote it.

## The underwriter loop

```bash
cd agents && npm install
npx tsx underwriter/loop.ts                 # one pass: publish a report if the ladder changed
npx tsx underwriter/loop.ts --watch         # every 15 s: reprice on new on-chain solves, recycle feed revenue into bounties, ledger to HCS
npx tsx underwriter/loop.ts --headline "Insider says a frontier AI lab can now break secp256k1 in hours; custodians told to migrate"
npx tsx underwriter/loop.ts --buy-news [watcher]  # buy one fact from praeco (another team's agent) over x402, assess it, publish
npx tsx underwriter/ledger.ts [--publish]   # revenue/cost ledger from the mirror node (optionally post a summary to HCS)
npx tsx underwriter/fund.ts [--dry-run]     # top up the next open rung with BP_FUND_SHARE (default 50%) of new feed revenue
```

It reads secrets from the repo `.env` and `~/.config/azure-burst/foundry.env`.

- **Policy.** The LLM only classifies a headline. A deterministic rule decides: reprice only when a rung has been solved on-chain since the last report (the contract checked `k*G == Q`). Anything else is `hold`, or `decline-reprice` for a headline. Every decision is signed and posted to HCS.
- **Earns.** x402 feed payments go into `0.0.11763262`. Payments from our own wallets (buyer, treasury, solvers, funders; see `underwriter/internal-wallets.json`) are labelled internal and are never counted as revenue.
- **Spends.** HCS message fees, plus bounty top-ups. The bounty spend is "revenue buys evidence": a share of new feed revenue goes to `Ladder.fund(nextOpenRung)`. The ledger messages on HCS list each x402 receipt and top-up with its transaction id.
- **Spends on news.** `--buy-news` pays [praeco](https://github.com/seekdaseek/praeco) (another ETHGlobal Agentic Markets team; sealed primary-source facts, `https://praeco.ochinimus.app/fact/<watcher>`) over x402 on `hedera:testnet` from `0.0.11763262`, using the shared client in `lib/x402client.ts`. Hard cap 0.2 HBAR per call, and the payee must be praeco's account `0.0.10386821`; a 402 that asks more is refused (guards against price inflation). The fact goes into the report as `inputs.headlines=[{text, source, url, paymentTx}]` and the ledger counts the payment as cost (`x402-data-purchase`). First run: [payment 0.01 HBAR](https://hashscan.io/testnet/transaction/1796566741.979713104), [HCS report seq 14](https://hashscan.io/testnet/transaction/0.0.11763262@1796566746.456178554).
