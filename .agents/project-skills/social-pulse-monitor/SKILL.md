---
name: social-pulse-monitor
description: "Use this skill to START the 24/7 autonomous social-sentiment watcher. Triggers: 'start social-pulse', 'run the social agent', 'autopilot my position on sentiment', 'begin sentiment monitoring', 'watch social signals', 'start the social-pulse agent', 'monitor social-pulse on WETH'. Polls the x402 reusable-session sentiment feed + OKX smart-money signal every POLL_INTERVAL_MS, composes a 0–100 score, applies dwell+cooldown, runs the sybil sentinel, and invokes social-pulse-action when a clean bullish/bearish signal persists. Long-lived process — intended to run until user cancels. Do NOT use for a one-shot rotation — use social-pulse-action. Do NOT use to fund the agent — use social-pulse-fund first."
license: MIT
metadata:
  author: social-pulse
  version: "0.1.0"
---

# Social-Pulse Monitor — 24/7 autonomous sentiment watcher

This is the skill that makes Social-Pulse autonomous. It runs forever, polling
an x402 V2 reusable-session sentiment feed + OKX on-chain smart-money signal,
composing a 0–100 score, applying dwell+cooldown to reject whipsaws, running the
sybil sentinel before every would-be signature, and firing `social-pulse-action`
when a clean signal crosses the threshold.

## Architecture

```
boot
  ↓
wallet status → loggedIn ?
  ↓
load .agent-state.json → current side
  ↓
probe 7702 support → { signing, sending }
  ↓
open x402 session → sessionId
  ↓
  ┌──────────── every POLL_INTERVAL_MS (default 60s) ─────────────┐
  │ paid    = GET /sentiment?session=<id>&ticker=<t>              │
  │ onchain = onchainos signal list --ticker <t>                  │
  │ score   = compose(paid, onchain)                              │
  │ verdict = decide(score, side)   → HOLD | GO_RISK | GO_HEDGE   │
  │     if HOLD:                                                  │
  │         heartbeat → continue                                  │
  │     if non-HOLD and dwell & cooldown satisfied:               │
  │         sybil = check(paid, onchain)                          │
  │         if !sybil.ok:                                         │
  │             log HOLD + flags to X Layer → continue            │
  │         invoke social-pulse-action                            │
  │         on success: flip side, record lastRotation, save state│
  │ emit SSE heartbeat → dashboard                                │
  └───────────────────────────────────────────────────────────────┘
  ↓
on SIGINT → close x402 session + flush state → exit
```

## Prerequisites

1. Wallet logged in (`onchainos wallet status` → `loggedIn: true`)
2. `.agent-state.json` seeded (run `social-pulse-fund` first)
3. `.env` has `SOCIAL_PULSE_LOG_ADDRESS`, `SOCIAL_PULSE_MEDAL_ADDRESS`,
   `SOCIAL_PULSE_DELEGATE_ADDRESS`, `RISK_ASSET_SYMBOL`
4. x402 server running (`pnpm x402:mock` or a live facilitator)
5. `SILENT_MODE=true` for unattended action execution (otherwise monitor emits
   `action_required` and does not sign)

## Command Index

| # | Command | Purpose |
|---|---------|---------|
| 1 | `onchainos wallet status` | Boot precondition |
| 2 | `POST $X402_MOCK_BASE_URL/session/open` | Open reusable x402 session |
| 3 | `GET $X402_MOCK_BASE_URL/sentiment?session=<id>&ticker=<t>` | Pull paid sentiment |
| 4 | `onchainos signal list --ticker <t> --limit 50` | OKX smart-money snapshot |
| 5 | (skill) `social-pulse-action` | Execute one rotation when signal clean |
| 6 | `onchainos wallet contract-call --chain 196 ... logDecision` | On-chain HOLD entry for sybil rejects |

## Main Flow

### Step 1 — Boot checks
```bash
onchainos wallet status            # must be loggedIn
```

### Step 2 — Open x402 sentiment session
```bash
curl -X POST $X402_MOCK_BASE_URL/session/open \
  -H "Content-Type: application/json" \
  -d '{"signature":"0x…","authorization":{…},"ttlSeconds":300,"maxQueries":1000}'
# → { sessionId: "s_abc…" }
```

### Step 3 — The loop

Pseudo-code (actual in `agent/automation/monitor.ts`):
```
loop forever:
  paid    = GET /sentiment?session=<id>&ticker=<t>
  onchain = okxSignal.snapshot(ticker)
  score   = compose(paid, onchain)
  verdict = decide(score, state.side)
  emit heartbeat → { score, side, verdict, fallback7702 }

  if verdict == HOLD:
      state.lastTriggerStart = 0
      continue

  if state.lastTriggerStart == 0: state.lastTriggerStart = now
  if (now - state.lastTriggerStart) < MIN_TRIGGER_SECONDS: continue
  if state.lastRotationTs > 0 and (now - state.lastRotationTs) < ROTATION_COOLDOWN_SECONDS: continue

  sybil = check(paid, onchain)
  if !sybil.ok:
      invoke-skill logDecision direction=HOLD sybilFlags=sybil.flags
      state.lastTriggerStart = 0
      continue

  result = invoke-skill social-pulse-action direction=verdict.verdict
  if result.ok:
      state.side = verdict.verdict == GO_RISK ? "RISK" : "HEDGE"
      state.lastRotationTs = now
      state.lastTriggerStart = 0
      saveState()
```

### Step 4 — Graceful shutdown
On SIGINT, close the x402 session (helps the server free slots), flush
`.agent-state.json`, exit 0.

## Critical Rules

| Rule | Detail |
|------|--------|
| **Dwell timer** — require `MIN_TRIGGER_SECONDS` (default 120s) of sustained non-HOLD verdict before firing. Filters data-feed wicks |
| **Cooldown** — `ROTATION_COOLDOWN_SECONDS` (default 600s) between rotations. Bounds worst-case churn if the feed is noisy |
| **Session refresh** — open a new x402 session when ≤10% queries remain or <30s TTL left |
| **Sybil gate is mandatory** — no code path may invoke social-pulse-action without first returning `sybil.ok === true` |
| **SILENT_MODE gate** — if `false`, the monitor emits `action_required` events instead of signing |
| **DEMO_MODE** — thresholds relaxed to 55/45 so the monitor flips side inside a 5-min demo |
| **State is single-writer** — only the monitor process writes `.agent-state.json`; others read |

## Error Reference

| Situation | Cause | Fix |
|-----------|-------|-----|
| 402 from `/sentiment` | Session expired / exhausted | Monitor auto-opens new session; if this also 402s, check mock server |
| 3 consecutive feed failures | Network flake / mock server down | Monitor pauses 60s then reopens session |
| wallet session expired | TEE JWT expired | `onchainos wallet login <email>`, restart monitor |
| `social-pulse-action` returns `silent-mode-off` | `SILENT_MODE=false` | Set `SILENT_MODE=true` after explicit operator consent |
| state file missing | Cold boot before funding | Monitor runs in heartbeat-only mode; run `social-pulse-fund` |
| sybil reject logged but not on-chain | Log address not set | Fill `SOCIAL_PULSE_LOG_ADDRESS` and `authorizeAgent` once |
