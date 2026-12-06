# Custodian agent: acts on evidence, not headlines

A custodian holds other people's money. This week's headlines tell custodians to "migrate now". This agent is the
first customer of the Breakpoint feed: it buys the underwriter's signed feed over x402 (0.1 HBAR, Hedera testnet),
checks the signature against the address of `underwriter.breakpoint.eth` on ENS (Sepolia), and only then decides.
When the evidence warrants it, it de-risks through **Uniswap** (Trading API, Ethereum Sepolia).

## Demo policy (testnet, labelled as a demo, not advice)

> De-risk only on verified ladder evidence: if the underwriter's signed spot quote shows the frontier rose by 4 or
> more bits since the last check, swap 0.0003 ETH to USDC on Uniswap (Sepolia); otherwise hold. Headlines never move money.

- Policy constants: [`run.ts:27-32`](run.ts#L27-L32). Decision logic: [`run.ts:170-185`](run.ts#L170-L185).
- Last-seen frontier: [`state.json`](state.json). Every decision (reportHash, spot quote hash, payment tx, swap tx): [`decisions.jsonl`](decisions.jsonl).
- An invalid or missing signature always means hold (`hold-unverified`).

## Where the Uniswap calls are (for auditors)

All in [`agents/custodian/run.ts`](run.ts):

| Step | Lines | What |
|---|---|---|
| API base, chain, tokens | [41-44](run.ts#L41-L44) | `https://trade-api.gateway.uniswap.org/v1`, chainId 11155111, native ETH, Sepolia USDC `0x1c7D…7238` |
| Authenticated POST helper | [72-81](run.ts#L72-L81) | `x-api-key` header from `UNISWAP_API_KEY` |
| `POST /check_approval` | [88-93](run.ts#L88-L93) | native ETH in: API returns `approval: null`; an approval tx would be sent if it ever asked |
| `POST /quote` | [95-100](run.ts#L95-L100) | `EXACT_INPUT` ETH -> USDC, `BEST_PRICE`, V2/V3/V4 |
| `POST /swap` | [102-109](run.ts#L102-L109) | signs `permitData` only if returned (not for native ETH) |
| Broadcast | [116-122](run.ts#L116-L122) | viem `sendTransaction`, gas estimated by viem (never hard-coded), receipt + USDC balance delta |
| Called from the policy | [189](run.ts#L189) | only when `action === "de-risk"` |

Feed purchase + verification: [`run.ts:154-166`](run.ts#L154-L166) (uses the shared x402 client `agents/lib/x402client.ts`).

## Real runs (2026-12-06)

| # | Run | Frontier | Decision | Feed payment (Hedera) | Uniswap swap (Sepolia) |
|---|---|---|---|---|---|
| 1 | baseline | 40 | hold: baseline set | [0.0.7162784@1796567608.796625256](https://hashscan.io/testnet/transaction/0.0.7162784@1796567608.796625256) | none |
| 2 | `--headline "Insider says a frontier AI lab can now break secp256k1 in hours; ..."` | 40 -> 40 | hold-rumour: headline ignored | [0.0.7162784@1796567617.349849523](https://hashscan.io/testnet/transaction/0.0.7162784@1796567617.349849523) | none |
| - | evidence: solver-2 breaks rung 3 (44-bit toy curve) | | | commit [0x4ffb…dfd7](https://hashscan.io/testnet/tx/0x4ffb8063f7348f8a80a4739963a6a7dab57a8ca582953d024df1f571e970dfd7), reveal [0x8efe…94f3](https://hashscan.io/testnet/tx/0x8efe3338b85f0b7f26e6423a66ffed2a70b8b11ddfe45e33fa3f57a3eb3f94f3) | |
| 3a | `--dry-run` | 40 -> 44 | de-risk (quote only, 14.04 USDC) | [0.0.7162784@1796567664.442298238](https://hashscan.io/testnet/transaction/0.0.7162784@1796567664.442298238) | not broadcast |
| 3 | evidence | 40 -> 44 | **de-risk** | [0.0.7162784@1796567673.293209747](https://hashscan.io/testnet/transaction/0.0.7162784@1796567673.293209747) | [0xbf6d…4d5e](https://sepolia.etherscan.io/tx/0xbf6d17414fdca81bb80f4a4f02034b0890574eb7b745f15b2da7187ad3784d5e): 0.0003 ETH -> 14.039525 USDC (CLASSIC route, Universal Router `0x7E4f…43f3`) |

Custodian wallet: [`0xffD78128a72D1ee5bfF3Ae94B9394cbA39a83397`](https://sepolia.etherscan.io/address/0xffD78128a72D1ee5bfF3Ae94B9394cbA39a83397).
The Hedera tx id starts with `0.0.7162784` because the x402 facilitator (Blocky402) is the fee payer; the HBAR
moves from the demo buyer account `0.0.11763396` (an internal wallet that the ledger excludes).

## Run it

```bash
cd agents
npx tsx custodian/run.ts                    # buy feed, verify, decide, swap if the policy says so
npx tsx custodian/run.ts --headline "..."   # a headline is logged and ignored unless the signed frontier moved
npx tsx custodian/run.ts --dry-run          # quote on Uniswap but do not broadcast; state.json is not updated
npx tsx custodian/run.ts --watch            # every 30 s
```

Env (from the repo `.env`): `BP_BUYER_PRIVATE_KEY` (Hedera payer), `UNI_TEST_PRIVATE_KEY` (Sepolia wallet),
`UNISWAP_API_KEY`. Optional: `BP_FEED_URL`, `SEPOLIA_RPC`. To replay the demo from scratch, delete `state.json`.

Every run rewrites `web/lib/generated/custodian.json` (public, secret-free; dry runs excluded), which
`web/components/custodian/custodian-panel.tsx` renders as a decision timeline.

## Real vs mocked

- Real: x402 payment on Hedera testnet, signature check against ENS, the ladder break (a 44-bit toy curve shaped
  like secp256k1, not the real curve), the Uniswap Trading API calls and the Sepolia swap.
- Demo: the policy thresholds and the 0.0003 ETH slice. The headline is a test input, not a real news item.
  Nothing here says any real curve is broken.
