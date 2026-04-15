---
name: social-pulse-analyze
description: "Use this skill to produce a read-only sentiment + smart-money report for a ticker, WITHOUT touching user funds. Triggers: 'analyze social pulse on $PEPE', 'what's the social score on OKB', 'check sentiment for WETH', 'show smart money vs social divergence', 'social-pulse report on $X', 'score this ticker', 'sentiment analysis OKB'. Opens (or reuses) an x402 reusable session, pulls the paid sentiment feed, cross-references OKX on-chain smart-money signals, runs the sybil sentinel, and returns a JSON report with composed score, raw components, sybil flags, and the directional decision that WOULD be taken from a HEDGE position. Do NOT use to rotate or sign — use social-pulse-action for that. Does NOT persist state."
license: MIT
metadata:
  author: social-pulse
  version: "0.1.0"
---

# Social-Pulse Analyze — Read-only sentiment + smart-money report

Single-shot diagnostic: takes a ticker, pulls a paid sentiment sample + the OKX
on-chain signal snapshot, composes them into a 0–100 score, runs the sybil
sentinel, and reports what the monitor WOULD do. Safe to call any time — no
signatures, no rotations, no writes.

## Architecture

```
ticker
   │
   ├─► POST /session/open  (x402 mock or real facilitator)
   │        returns sessionId
   ├─► GET /sentiment?session=<id>&ticker=<t>
   │        returns { polarity, velocityZ, authorClusterEntropy, signalCount }
   └─► onchainos signal list --ticker <t> --limit 50
            returns smart-money buy/sell + netUsd delta
              │
              ▼
        sentiment-engine.compose() → score 0–100 + component breakdown
              │
              ▼
        sybil-sentinel.check()   → ok / flags
              │
              ▼
        decision-engine.decide(side=HEDGE) → HOLD | GO_RISK | GO_HEDGE
              │
              ▼
        JSON report (stdout)
```

## Prerequisites

1. Wallet logged in (`onchainos wallet status` → `loggedIn: true`)
2. x402 mock (or real) server reachable at `X402_MOCK_BASE_URL`
3. `.env` has `RISK_ASSET_SYMBOL` (default WETH) — or provide a ticker positional

## Command Index

| # | Command | Purpose |
|---|---------|---------|
| 1 | `pnpm agent:analyze -- OKB` | Programmatic entry — runs the full analyze pipeline |
| 2 | `onchainos signal list --ticker OKB` | Raw smart-money signal dump (underpins #1) |
| 3 | `curl -s "$X402_MOCK_BASE_URL/sentiment?session=<id>&ticker=OKB"` | Raw paid-feed sample (underpins #1) |

## Main Flow

### Step 1 — Boot the x402 session
The agent opens a 60-second session with 4 queries (plenty for one report).
Internally: `POST /session/open` with a placeholder signature+authorization.

### Step 2 — Pull paid sentiment
`GET /sentiment?session=<id>&ticker=<t>` returns:
```json
{
  "polarity": 82,
  "mentionsLastHour": 1450,
  "velocityZ": 2.4,
  "authorClusterEntropy": 3.1,
  "signalCount": 7,
  "horizonHours": 24
}
```

### Step 3 — Snapshot OKX on-chain signal
```bash
onchainos signal list --ticker <t> --limit 50
```
Aggregated into `{ smartMoneyDelta24hUsd, buySignalCount, sellSignalCount }`.

### Step 4 — Compose + sybil + decide
```
score = compose(paid, onchain)                  // 0–100
sybil = check(paid, onchain)                    // { ok, flags, reasons }
decision = decide({score}, side="HEDGE")        // HOLD | GO_RISK | GO_HEDGE
```

### Step 5 — Emit the report
The skill prints a JSON object to stdout:
```json
{
  "ticker": "OKB",
  "score": 78,
  "components": {
    "paidPolarity": 82,
    "paidVelocityZ": 2.4,
    "paidClusterEntropy": 3.1,
    "paidSignalCount": 7,
    "smartMoneyDelta24hUsd": 3200000,
    "buySignals": 4,
    "sellSignals": 1
  },
  "sybil": { "ok": true, "flags": 0, "reasons": [] },
  "decision": { "verdict": "GO_RISK", "score": 78, "reason": "..." }
}
```

## Critical Rules

| Rule | Detail |
|------|--------|
| **No signing** | This skill MUST never trigger the TEE. Even if the decision is `GO_RISK`, it's advisory |
| **Session reuse** | If a prior session is still alive, reuse it to save the paid-query quota |
| **Ticker case** | All tickers upper-cased before querying |
| **Graceful fallback** | If `onchainos signal list` errors, the snapshot is zero-filled and the report still returns — never throws |
| **Honor DEMO_MODE** | When DEMO_MODE=true the mock may return `/debug/set-sentiment` overrides — this is expected |

## Error Reference

| Situation | Cause | Fix |
|-----------|-------|-----|
| `x402 session/open failed: 402` | Mock server started without `DEMO_MODE=true` and real payment required | Start mock with `DEMO_MODE=true` or provide a real EIP-3009 signature |
| `x402 session expired or exhausted (402)` | TTL or quota exhausted between open and read | Skill auto-refreshes — this is only thrown if refresh also 402s |
| `signal fetch failed — zeros` | `onchainos signal list` not authenticated | Run `onchainos wallet login` first; not fatal — report still emits |
| `Invalid environment: X402_MOCK_BASE_URL` | `.env` not loaded | `source .env && pnpm agent:analyze -- OKB` |
