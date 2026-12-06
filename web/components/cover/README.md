# Break Cover

A testnet parametric contract on Hedera that the underwriter agent prices, signs and writes. Not insurance.

**What it pays on.** A policy pays its holder iff `Ladder.getRung(rungId).solvedAt != 0 && solvedAt <= expiry`. The contract reads the Ladder itself: no oracle, no human. A solve can only happen through the Ladder's commit/reveal with a verified `k`.

**Why it is sold on the upper rungs only.** The underwriter refuses any policy whose chance of falling to plain generic compute within the tenor is above 50%. Low rungs (32 to 80 bits) will fall to compute, and that is not a shortcut signal, so there is nothing to cover. Cover is sold on the 96, 112 and 128-bit rungs, where generic attacks should not get there in time. A payout there would be the shortcut signal itself.

## Pieces

| Path | What |
|---|---|
| `contracts/src/BreakCover.sol` | Collateral pool in HBAR, `buy(quote, sig)` with an EIP-712 quote signed by the underwriter, `claim`, `release`, `deposit`, `withdrawFree`. On-chain caps: 1 HBAR per policy, 3 HBAR exposure, 7 days. CEI + reentrancy guard. |
| `contracts/test/cover.mjs` | Local EVM test: Ladder with a tiny 12-bit rung + BreakCover; buy, guardrail reverts, release after expiry, solve the rung, claim the payout (26 checks). |
| `web/lib/server/cover.ts` | Pricing + guardrails + signing (one source of truth). |
| `web/app/api/cover/quote` | `POST {rungId, payoutHbar, tenorHours, buyer}` returns a signed quote or a refusal with the reason. Free. |
| `agents/underwriter/cover.ts` | Same pricing; `--sync` audits each new policy to HCS (`cover-written`) and refreshes `web/lib/generated/cover.json`. |
| `agents/buyer/cover.ts` | Gets a quote, buys on-chain, `--claim <id>`, `--release <id>`. |
| `web/components/cover/cover-panel.tsx` | Open policies (read live from the contract, JSON fallback), exposure bar, live quote form. |

## Pricing

`P(fall within T) = 1 - exp(-(pi/4)(W/E)^2)` with `E = sqrt(pi*n/4)` generic rho operations and `W = 2^30 ops/s * T * 2^anomalyIndex`. `premium = max(0.01 HBAR, payout * P * 1.2)`. `anomalyIndex` moves only with verified ladder solves (the same rule as the feed); headlines never move a price. Guardrails, enforced in code and returned with every quote: P <= 0.5, payout <= 1 HBAR, open exposure <= 3 HBAR, tenor 1 to 168 h, free collateral covers the payout.

## Live on Hedera testnet

- Contract: [`0x2be43dc2…9f3c`](https://hashscan.io/testnet/contract/0x2be43dc2951ee377d3a7b9f259219afa12a69f3c), [deploy tx](https://hashscan.io/testnet/tx/0x57e5570fe8c9c01b691e23917c966f6810fdf76b857b05ef338855c1f92e188f) from the underwriter `0.0.11763262`, 3 HBAR collateral.
- Refused: 52-bit rung, 24 h (P = 1, "uninsurable"); 96-bit rung, 7 days (P = 0.9995). Recorded in `web/lib/generated/cover.json`.
- Policy #0: 112-bit rung, 0.5 HBAR payout, 0.01 HBAR premium, 24 h. [buy tx](https://hashscan.io/testnet/tx/0x1a686fb818e7ab4ee9abbc2e153f3a0ea2b579dd4fbaf96ebeb3b741f122a4a0) · [HCS audit](https://hashscan.io/testnet/transaction/0.0.11763262@1796568080.990240763)
- Policy #1: 96-bit rung, 0.25 HBAR payout, 0.0427 HBAR premium (P = 14% in 24 h), quoted over HTTP by `/api/cover/quote`. [buy tx](https://hashscan.io/testnet/tx/0x4d747d2505648f58f75dc579c9fdb7278799bf27398ee34ab8609066f4c4c74d) · [HCS audit](https://hashscan.io/testnet/transaction/0.0.11763262@1796568266.052831846)
- `claim(0)` reverted on-chain with "not triggered", as it should: [tx](https://hashscan.io/testnet/tx/0xfc68df95280268d2c3f99f13259cbcb6e81b24ee329b55095491049f7f22532d)

Real: the contract, the quotes, the signatures, the policies, the HCS messages. The buyer is our own demo wallet (`0.0.11763396`), so its premiums are internal, not revenue.

## Run

```bash
cd contracts && node scripts/compile.mjs && node scripts/cover-compile.mjs && node test/cover.mjs
cd ../agents
npx tsx underwriter/cover.ts --quote 5 0.5 24            # refusal with the reason
npx tsx buyer/cover.ts --rung 13 --payout 0.5 --tenor 24  # buy (add --url https://<host>/api/cover/quote to quote over HTTP)
npx tsx buyer/cover.ts --claim 0                          # reverts: not triggered
npx tsx underwriter/cover.ts --sync                       # HCS audit + refresh JSON
curl -s -XPOST https://<host>/api/cover/quote -H 'content-type: application/json' -d '{"rungId":13,"payoutHbar":0.5,"tenorHours":24,"buyer":"0x..."}'
```
