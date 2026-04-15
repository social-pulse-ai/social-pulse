---
name: social-pulse-fund
description: "Use this skill to deposit USDC into the Social-Pulse agent's starting HEDGE position on Arbitrum. Triggers: 'fund social-pulse', 'deposit into social-pulse', 'fund my sentiment agent', 'start with 200 USDC', 'deposit to social-pulse hedge', 'bridge USDC to social-pulse', 'initialize my social-pulse position'. Resolves the user's USDC source chain, bridges/swaps to Arbitrum USDC via OKX DEX, then supplies into Aave V3 as the safe default starting side. Do NOT use this skill for rotations — use social-pulse-action. Do NOT use to open a Uniswap V3 LP position — the agent mints that itself on the first GO_RISK rotation."
license: MIT
metadata:
  author: social-pulse
  version: "0.1.0"
---

# Social-Pulse Fund — Cross-chain USDC → Arbitrum Aave hedge

This skill moves USDC from wherever the user holds it to their Arbitrum EOA, then
supplies it into Aave V3 as the agent's initial HEDGE leg. Every subsequent rotation
starts from this position.

## Architecture

```
user usdc (any chain)
    │
    │  onchainos swap execute  (OKX DEX cross-chain route)
    ▼
Arbitrum USDC on user's EOA
    │
    │  onchainos wallet contract-call --chain 42161
    │     Aave V3 Pool.supply(USDC, amount, eoa, 0)
    ▼
aUSDC on user's EOA — side=HEDGE — agent state seeded
```

## Prerequisites

1. Wallet logged in (`onchainos wallet status` → `loggedIn: true`)
2. `.env` has `AAVE_V3_POOL_ADDRESS`, `USDC_ADDRESS`, `LP_CHAIN_ID=42161`
3. Source chain holding USDC (or any token the OKX aggregator can route)
4. Amount decided — recommend ≥ $200 for meaningful slippage math

## Command Index

| # | Command | Purpose |
|---|---------|---------|
| 1 | `onchainos wallet status` | Read EOA + login state |
| 2 | `onchainos portfolio balance --chain <src>` | Inspect source liquidity |
| 3 | `onchainos swap quote --from-chain <src> --to-chain 42161 --from-token <X> --to-token USDC --amount <n>` | Plan the route |
| 4 | `onchainos swap execute --force` | Perform the cross-chain swap into Arbitrum USDC |
| 5 | `onchainos wallet contract-call --chain 42161 --to $AAVE_V3_POOL_ADDRESS --fn "supply(address,uint256,address,uint16)" --args '[USDC, amount, EOA, 0]' --force` | Aave supply |

## Main Flow

### Step 1 — Resolve source balance
```bash
onchainos wallet status                       # note EOA address + chain list
onchainos portfolio balance --chain 42161     # also check if user already holds Arbitrum USDC
```

### Step 2 — Plan the cross-chain route
If the user already has Arbitrum USDC, skip to Step 3.
Otherwise:
```bash
onchainos swap quote \
  --from-chain $SRC_CHAIN_ID \
  --to-chain 42161 \
  --from-token $SRC_TOKEN \
  --to-token $USDC_ADDRESS \
  --amount $AMOUNT
```
Return the quoted output + slippage. Ask the user to confirm before executing.

### Step 3 — Execute the swap
```bash
onchainos swap execute \
  --from-chain $SRC_CHAIN_ID \
  --to-chain 42161 \
  --from-token $SRC_TOKEN \
  --to-token $USDC_ADDRESS \
  --amount $AMOUNT \
  --slippage-bps 100 \
  --force
```
Capture `swapTxHash` in each leg for the README tx proof.

### Step 4 — Aave supply on Arbitrum
```bash
onchainos wallet contract-call \
  --chain 42161 \
  --to $AAVE_V3_POOL_ADDRESS \
  --fn "supply(address,uint256,address,uint16)" \
  --args "[\"$USDC_ADDRESS\",$AMOUNT_BASE,\"$EOA\",0]" \
  --force
```

### Step 5 — Seed agent state
Write `.agent-state.json`:
```json
{ "side": "HEDGE", "hedgeUsdcAmount": "<base>", "fundedAtMs": <now>, "ticker": "WETH" }
```
The monitor consumes this on boot.

## Critical Rules

| Rule | Detail |
|------|--------|
| **Always start HEDGE** | First rotation must be `GO_RISK`, so funds must begin in Aave |
| **6-decimal USDC** | Multiply human amount by 10⁶ before building Aave calldata |
| **Approval first** | Aave needs ERC-20 approval — `onchainos wallet contract-call` handles it inline via `--approve` flag, or emit an approve tx in a preceding step |
| **Verify post-tx** | Re-read `onchainos defi positions --chain 42161` — user should see an Aave USDC supply position |

## Error Reference

| Situation | Cause | Fix |
|-----------|-------|-----|
| `InsufficientAllowance` | No USDC approval to Aave Pool | Emit a separate `approve(poolAddress, amount)` call first |
| `confirming: true` | onchainos asked to confirm | Re-run with `--force`; only after user authorized silent mode |
| `chain mismatch` | `--chain` arg differs from resolved token chain | Use numeric chainId for contract-call on Arbitrum (`42161`) |
| User never bridged | The swap quote didn't actually submit | Check `swapTxHash` is non-empty and confirmed on Arbiscan |
