# Uniswap feedback (custodian agent, Trading API on Ethereum Sepolia)

Integration: `agents/custodian/run.ts` calls `check_approval` -> `quote` -> `swap` and broadcasts with viem.
Real swap: https://sepolia.etherscan.io/tx/0xbf6d17414fdca81bb80f4a4f02034b0890574eb7b745f15b2da7187ad3784d5e
(0.0003 ETH -> 14.039525 USDC, CLASSIC route, Universal Router `0x7E4f6c5e954Da5c61B3423D81E2277431Ac043f3`).

## What worked
- The Trading API on Sepolia (11155111) worked first time end to end with an API key: three POSTs and one broadcast.
  No SDK, no router ABI, no pool lookup. For an agent this is the right shape: JSON in, a ready transaction out.
- Native ETH as `tokenIn` (`0x000...000`) needs no Permit2 signature: `check_approval` returns `approval: null`
  and `quote` returns no `permitData`, so the agent can skip signing entirely.
- The quote was deterministic enough to dry-run: our `--dry-run` quote and the real swap 10 s later gave the same
  output (14.039525 USDC), so the agent can log what it would do before it does it.
- Omitting `gasLimit` and letting viem estimate worked; Sepolia gas was ~0.0005 gwei.

## What broke or surprised us
- A wrong `x-api-key` with an empty body returns 400 (body validation runs first), not 401. With a valid body it
  is 401. Agents that branch on 401 to detect a bad key will misread this.
- `check_approval` for native ETH: the docs focus on ERC-20 tokens; it was not obvious that passing the zero address
  is valid and returns `approval: null`. We call it anyway so the flow is uniform for later ERC-20 de-risk legs.
- Sepolia USDC (`0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238`) has thin liquidity; the quote is not a market price.
  A note in the docs about which testnet pools are seeded would save time.

## Doc gaps
- A single "agent quickstart" page with the minimum request bodies for `check_approval`, `quote` and `swap` on a
  testnet, including which fields are optional for native ETH, would cut integration time to minutes.
- The response shape of `/swap` (`swap.to`, `swap.data`, `swap.value`, optional `swap.gasLimit`) and whether to
  trust `gasLimit` or re-estimate is worth stating explicitly.
- Which testnets the Trading API supports (we confirmed Sepolia 11155111 and Unichain Sepolia 1301 live) is not
  listed in one place.
