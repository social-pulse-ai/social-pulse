---
name: social-pulse-action
description: "Use this skill to FORCE one bidirectional rotation (HEDGE ↔ RISK) inside the Social-Pulse agent, regardless of monitor state, respecting the sybil sentinel. Triggers: 'rotate social-pulse now', 'force one rotation', 'go risk now', 'go hedge now', 'rotate into risk', 'rotate into hedge', 'execute social-pulse rotation'. Queries the sentiment feed + OKX signal, composes a score, runs the sybil gate, and if clean fires an EIP-7702 Type-4 tx on Arbitrum (Aave ↔ Uniswap V3 via OKX DEX) followed by TEE-signed follow-ups on X Layer (SocialPulseMedal.mint + SocialPulseLog.log). Falls back to Multicall if 7702 not supported. Do NOT use for continuous monitoring — use social-pulse-monitor. Do NOT use to fund the agent — use social-pulse-fund."
license: MIT
metadata:
  author: social-pulse
  version: "0.1.0"
---

# Social-Pulse Action — One-shot bidirectional rotation

Fires a single rotation cycle end-to-end. Produces one Arbitrum Type-4 (or
Multicall) tx hash + two X Layer tx hashes (medal mint + log write). The exact
calldata depends on the current side of the hedge; the skill auto-detects.

## Architecture

```
current side from .agent-state.json
    │
    ▼
x402.getSentiment + okxSignal.snapshot
    │
    ▼
compose → decide → if HOLD, exit 0 with reason
    │
    ▼
sybilSentinel.check → if flagged:
    · log HOLD + flags to X Layer
    · exit without signing
    │
    ▼
rotationPlanner.build{GoRisk|GoHedge}  → Call[]
    │
    ▼
eip7702.authorizationDigest → TEE signs (sign-typed-data --type eip7702-auth)
    │
    ▼
onchainos gateway send-tx --type 4 --authorizationList ...  (Arbitrum 42161)
    │  (fallback: multicall-style direct call if 7702 unsupported)
    ▼
wait confirmation → capture arbitrumTxHash
    │
    ▼
onchainos wallet contract-call --chain 196  SocialPulseMedal.mint(...)
onchainos wallet contract-call --chain 196  SocialPulseLog.logDecision(...)
    │
    ▼
update .agent-state.json (side flipped, lastRotationTs set)
```

## Prerequisites

1. Wallet logged in and silent-mode consented
2. `.env` has `SOCIAL_PULSE_DELEGATE_ADDRESS`, `SOCIAL_PULSE_LOG_ADDRESS`, `SOCIAL_PULSE_MEDAL_ADDRESS`
3. `social-pulse-fund` has run at least once (starting HEDGE position exists on Arbitrum Aave)
4. If `GO_RISK` is the direction, an existing Uniswap V3 NFT position — `LP_POSITION_TOKEN_ID`. First run auto-mints if missing (future work).
5. `SILENT_MODE=true` OR user ready to authorize each signing step interactively

## Command Index

| # | Command | Purpose |
|---|---------|---------|
| 1 | `pnpm agent:rotate-once` | Entry point (respects DRY_RUN) |
| 2 | `onchainos swap quote --chain 42161 ...` | Get swap calldata for the rotation leg |
| 3 | `onchainos wallet sign-typed-data --type eip7702-auth ...` | TEE-sign the 7702 authorization tuple |
| 4 | `onchainos gateway send-tx --chain 42161 --type 4 ...` | Submit the Type-4 tx with authorizationList |
| 5 | `onchainos wallet contract-call --chain 196 --to $SOCIAL_PULSE_MEDAL_ADDRESS --fn "mint(address,bytes6,uint8,bytes32)" ...` | Mint the medal NFT |
| 6 | `onchainos wallet contract-call --chain 196 --to $SOCIAL_PULSE_LOG_ADDRESS --fn "logDecision(...)" ...` | Append the audit entry |

## Main Flow

### Step 1 — Decision (same as analyze, but against live state)
```
side = readState().side
paid = x402.getSentiment(ticker)
onchain = signalSnapshot(ticker)
score = compose(paid, onchain)
verdict = decide(comp, side)            // HOLD → exit
sybil = check(paid, onchain)            // !ok → log HOLD + exit
```

### Step 2 — Fetch live swap quote
For `GO_RISK`: USDC → riskAsset, amount = `hedgeUsdcAmount`
For `GO_HEDGE`: riskAsset → USDC, amount = `riskAssetAmount` (from Uniswap collect)

```bash
onchainos swap quote \
  --chain 42161 \
  --from-token $FROM --to-token $TO \
  --amount $AMOUNT \
  --recipient $SOCIAL_PULSE_DELEGATE_ADDRESS \
  --slippage-bps 100
```

### Step 3 — Build the Arbitrum batch
`rotationPlanner.buildGoRisk()` or `buildGoHedge()` emits `Call[]` — see
`agent/core/rotation-planner.ts`. The Call[] targets {NPM, OKX Router, Aave Pool}
only; any other address trips `TargetNotAllowed`.

### Step 4 — Sign the 7702 authorization (TEE)
```bash
onchainos wallet sign-typed-data \
  --type eip7702-auth \
  --chain 42161 \
  --delegate $SOCIAL_PULSE_DELEGATE_ADDRESS \
  --nonce <nonce> \
  --force
```
Returns `{yParity, r, s}` — assembled into the authorization tuple.

If `probe7702Support` returned `signing: false`, SKIP this step and instead
submit a plain `executeBatch(Call[])` call to the delegate as a regular tx.

### Step 5 — Submit Arbitrum Type-4 tx
```bash
onchainos gateway send-tx \
  --chain 42161 \
  --type 4 \
  --to $EOA \
  --data $(encode executeBatch calls) \
  --authorizationList <single-tuple-json> \
  --force
```
Wait for confirmation; capture `arbitrumTxHash`.

### Step 6 — Follow-up X Layer txs (TEE)
```bash
# medal mint
onchainos wallet contract-call \
  --chain 196 \
  --to $SOCIAL_PULSE_MEDAL_ADDRESS \
  --fn "mint(address,bytes6,uint8,bytes32)" \
  --args "[\"$EOA\",\"0x$DIRECTION_6B\",$SCORE,\"$ARBTX\"]" \
  --force
# → returns tokenId

# log entry (direction = 1 for RISK, 2 for HEDGE, 0 for HOLD)
onchainos wallet contract-call \
  --chain 196 \
  --to $SOCIAL_PULSE_LOG_ADDRESS \
  --fn "logDecision(address,uint8,uint8,uint8,uint256,bytes32,uint256,string)" \
  --args "[\"$EOA\",$DIRECTION_ENUM,$SCORE,$SYBIL_FLAGS,$USD_AMT,\"$ARBTX\",$TOKEN_ID,\"$REASON\"]" \
  --force
```

### Step 7 — Flip side in `.agent-state.json`

## Critical Rules

| Rule | Detail |
|------|--------|
| **Sybil first** | Every path through this skill runs the sentinel before any signing |
| **Allowlist enforced** | Only the three Arbitrum targets (NPM, OKX Router, Aave Pool) can appear in the batch — enforced on-chain |
| **X Layer = follow-up** | Medal + log are deliberately OFF the Arbitrum batch because they live on chainId 196 |
| **Soulbound medal** | The medal NFT cannot be transferred — it's a receipt, not a trade good |
| **DEMO_MODE tagging** | When DEMO_MODE=true, append `[DEMO]` to the log `reason` so real entries are distinguishable post-hoc |

## Error Reference

| Situation | Cause | Fix |
|-----------|-------|-----|
| `TargetNotAllowed(0x…)` | Planner produced an address not in the delegate allowlist | Check `SOCIAL_PULSE_DELEGATE_ADDRESS` matches `.env` NPM/Aave/Router |
| `CallFailed(2, 0x…)` | Swap leg reverted (slippage, calldata staleness) | Re-quote right before Step 5; tighten slippage or retry |
| `confirming: true` on sign | SILENT_MODE not set | `export SILENT_MODE=true` after operator approval |
| 7702 unsupported | TEE/`onchainos` too old | Agent auto-falls back to Multicall; batch still runs just not atomic with EOA upgrade |
| Log `NotAuthorized` | Agent wallet not `authorizeAgent`-ed by EOA | Run `onchainos wallet contract-call ... authorizeAgent(agentAddr)` once |
| Medal mint `NotAgent` | `SocialPulseMedal.agent` does not equal the signer | Redeploy with correct `AGENT_EVM_ADDRESS` or call `setAgent()` from deployer |
