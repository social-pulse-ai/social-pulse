# CLAUDE.md

Guidance for Claude Code sessions working on **Social-Pulse** — a social-sentiment-driven
autonomous payment & settlement kernel. EIP-7702 Type-4 transactions route user funds
between Uniswap V3 LP positions and Aave V3 yield based on a paid x402 V2 sentiment feed,
with a TEE-gated sybil sentinel rejecting manipulated pumps. Built for the OKX Onchain OS
Hackathon.

## Project Overview

**Social-Pulse** is an autonomous AI agent that:

1. Continuously buys real-time social-sentiment data over an **x402 V2 reusable session**
   (~0.005 USDC per query). Composes the paid feed with OKX's on-chain smart-money signal
   into a single `0–100` score.
2. Runs a **sybil sentinel** before signing anything: rejects spikes driven by bot-cluster
   posting, synchronized accounts, or smart-money selling into a paid-bullish spike.
3. On a validated bullish signal, fires an **EIP-7702 Type-4 transaction** on Arbitrum
   that atomically performs `Aave.withdraw → OKX DEX swap USDC→risk-asset → Uniswap V3
   mint/increaseLiquidity`. On a bearish signal, runs the inverse flow.
4. After the Arbitrum tx confirms, fires two TEE-signed follow-up calls on X Layer
   (chainId 196): `SocialPulseMedal.mint` and `SocialPulseLog.log` — immutable, zero-gas
   on-chain receipts of every decision.
5. Users speak to the agent in natural language via four MCP skills.

It differs from the sibling `Uni-Guardian` project (same authors) which exits LPs on
impermanent-loss risk. Social-Pulse uses social sentiment as its signal and rotates
**bidirectionally**.

## OKX Product Stack

| Product | Role in Social-Pulse |
|---|---|
| **Agentic Wallet (TEE)** | Signs 7702 auth tuple + Arbitrum batch tx + X Layer follow-up tx |
| **X Layer (chainId 196)** | Hosts `SocialPulseLog` + `SocialPulseMedal` — zero-gas decision ledger + medal NFT |
| **OKX DEX Swap** | USDC ↔ risk-asset leg inside the Arbitrum 7702 batch |
| **OKX DEX Signal** | Smart-money / whale / KOL flows — composed into sentiment score + sybil check |
| **OKX DEX Market** | Price, volume, index price for risk-asset |
| **OKX Bridge** | Pre-fund the agent: user USDC → Arbitrum |
| **x402 V2** | Reusable-session micropayments for the social-sentiment feed |

The 4 **project skills** (the product surface) live in `.agents/project-skills/`:

- `social-pulse-fund` — cross-chain USDC → Arbitrum Aave (hedge-first)
- `social-pulse-analyze` — read-only sentiment + smart-money divergence report
- `social-pulse-action` — force one bidirectional rotation
- `social-pulse-monitor` — 24/7 autonomous loop with sybil gate

## Commands

```bash
pnpm install
pnpm agent:analyze -- OKB       # read-only sentiment + smart-money report for a ticker
pnpm agent:fund                 # one-time: bridge + Aave.supply on Arbitrum
pnpm agent:start                # 24/7 monitor loop (needs SILENT_MODE=true)
pnpm agent:rotate-once          # force one rotation cycle (for demo)
pnpm agent:dry-run              # print planned calls without signing
pnpm x402:mock                  # start the x402 mock sentiment server on :8402

pnpm contracts:build            # forge build
pnpm contracts:test             # forge test -vvv
pnpm contracts:deploy:log       # SocialPulseLog → X Layer
pnpm contracts:deploy:medal     # SocialPulseMedal → X Layer
pnpm contracts:deploy:delegate  # SocialPulseDelegate → Arbitrum

pnpm typecheck                  # tsc --noEmit
pnpm test                       # vitest
```

## Architecture

```
Arbitrum (rotation happens here)            X Layer (audit + medal, zero gas)
─────────────────────────────────           ──────────────────────────────────
 Uniswap V3 NonfungiblePositionManager       SocialPulseLog     SocialPulseMedal (ERC-721)
         ▲                                         ▲                       ▲
         │ decrease/increase + collect              │ log()                  │ mint()
         │                                          │                        │
 SocialPulseDelegate (7702 target) ─────────────────┴────────────────────────┘
         │ executeBatch([ NPM, OKX Router, Aave Pool ])
         │
 Aave V3 Pool ← supply / withdraw (USDC)
 OKX Aggregator Router ← swap USDC ↔ risk-asset

                  │
                  │ Type-4 tx signed via Agentic Wallet TEE
                  │
          agent/  (TypeScript runtime)
          ────────────────────────────
          automation/monitor.ts  ─── 60s tick
                    │
                    ├─ clients/x402-social-session.ts  ← sentiment feed (reusable session)
                    ├─ clients/okx-signal-client.ts    ← smart-money + leaderboard
                    ├─ core/sentiment-engine.ts        ← compose score 0–100
                    ├─ core/sybil-sentinel.ts          ← pre-signing gate
                    ├─ core/decision-engine.ts         ← HOLD / GO_RISK / GO_HEDGE
                    └─ core/rotation-planner.ts        ← builds batch calldata
                                                          │
                                               lib/eip7702.ts → TEE sign
                                               lib/okx-cli.ts → submit
```

## Data Flow

```
User NL command ("start social-pulse on my $WETH position")
    → social-pulse-monitor skill → boot loop
            │
            ├─ every POLL_INTERVAL_MS:
            │     x402.getSentiment(ticker) → { score, velocity, clusterEntropy }
            │     okxSignal.snapshot(ticker) → { smartMoneyDelta, buySignalCount }
            │     sentimentEngine.compose(paid, onchain) → score 0–100
            │     decisionEngine.decide(score, state) → HOLD | GO_RISK | GO_HEDGE
            │         if HOLD → heartbeat only
            │         if non-HOLD:
            │             sybilSentinel.check(paid, onchain)
            │                 if flagged → log(direction=HOLD, flags) → skip
            │             plan = rotationPlanner.build{GoRisk|GoHedge}(state)
            │             auth = eip7702.build(plan)
            │             arbTx = okx-cli.sendType4(auth + plan)
            │             medalTokenId = okx-cli.contractCall(medal.mint, chain=196)
            │             okx-cli.contractCall(log.log, chain=196, { arbTx, medalTokenId })
```

## Key Files (read these first when onboarding)

- `agent/index.ts` — entry point (modes: analyze / fund / rotate-once / monitor / dry-run)
- `agent/lib/okx-cli.ts` — the ONE place every `onchainos` invocation goes through
- `agent/lib/eip7702.ts` — Type-4 authorization tuple builder + TEE signer glue
- `agent/core/sentiment-engine.ts` — compose paid + on-chain feeds into score 0–100
- `agent/core/sybil-sentinel.ts` — the pre-signature gate (velocity / cluster / smart-money)
- `agent/core/decision-engine.ts` — threshold + dwell + cooldown → HOLD | GO_RISK | GO_HEDGE
- `agent/core/rotation-planner.ts` — assembles the 3-call batch for 7702 delegate
- `agent/automation/monitor.ts` — the 60s tick loop
- `contracts/src/SocialPulseLog.sol` — X Layer audit ledger
- `contracts/src/SocialPulseMedal.sol` — X Layer ERC-721 receipt NFT
- `contracts/src/SocialPulseDelegate.sol` — Arbitrum 7702 target + Multicall fallback
- `agent/x402-mock/server.ts` — reusable-session sentiment feed server

## Conventions

- **File naming**: kebab-case (`sentiment-engine.ts`, `sybil-sentinel.ts`)
- **TypeScript strict**, no `any`. Parse external data with `zod`.
- **No private keys in the runtime process.** All signing goes through
  `onchainos wallet sign-typed-data` / `contract-call` (TEE). The only exception
  is `DEPLOYER_PRIVATE_KEY` used for `forge script`, run once at deploy time.
- **Allowlist-first**. `SocialPulseDelegate.executeBatch` hardcodes the permitted set
  of targets (Uniswap NPM, Aave Pool, OKX Router). This is the on-chain half of the
  "intent firewall" — the off-chain half is the `sybil-sentinel` gate.
- **--force** — only after explicit silent-mode consent documented in README.
- **EIP-7702 fallback** — if the chain / wallet doesn't support Type-4, call
  `executeBatch` directly as a Multicall. Detect at boot; log which path is used.
- **X Layer numeric chain**: `--chain 196` for `wallet contract-call` / `gateway`;
  `--chain xlayer` for the DeFi/market family. **Arbitrum**: `--chain 42161`.

## Project-scoped onchainos state

The `onchainos` CLI honors `ONCHAINOS_HOME` — default is `~/.onchainos/`, which
mixes this project's login / wallets / audit with every other OKX hackathon
project on the same machine. Social-Pulse pins the CLI to `./.onchainos/`:

- **Agent runtime / `pnpm agent:*`**: `agent/lib/okx-cli.ts` computes a
  project-local default from the file's own path and passes it into every
  `execa("onchainos", …)` call. Works regardless of `cwd` or whether `.env`
  loaded.
- **Direct shell CLI use**: `source scripts/activate.sh` once per shell, or use
  `direnv allow` (the `.envrc` exports the same var).
- **Git**: `.onchainos/` is gitignored — session JWT, wallets, audit log never
  leave your machine.

To return to the shared global state in a shell: `unset ONCHAINOS_HOME`.

## Env

Copy `.env.example` to `.env`. Critical vars to fill in after bootstrap:

- `SOCIAL_PULSE_LOG_ADDRESS` — from `forge script` on X Layer
- `SOCIAL_PULSE_MEDAL_ADDRESS` — from `forge script` on X Layer
- `SOCIAL_PULSE_DELEGATE_ADDRESS` — from `forge script` on Arbitrum
- `LP_POSITION_TOKEN_ID` — the Uniswap V3 NFT tokenId (set after first `fund`)
- `RISK_ASSET_SYMBOL` / `RISK_ASSET_ADDRESS` — the token the agent rotates into (default WETH)
- `GO_RISK_THRESHOLD` / `GO_HEDGE_THRESHOLD` — score thresholds (70 / 30)
- `SILENT_MODE` — flip to `true` only after the user authorizes unattended signing
- `DEMO_MODE` — true for hackathon demo (lowers thresholds so the monitor fires quickly)

## Demo Mode

When `DEMO_MODE=true`:
- Effective `GO_RISK_THRESHOLD` → 55, `GO_HEDGE_THRESHOLD` → 45 (easy to cross)
- `/debug/set-sentiment` exposed on x402-mock for deterministic sentiment injection
- `/debug/inject-sybil` exposed on x402-mock for forcing the sentinel to fire
- Audit log `reason` strings tagged `[DEMO]`
- Skills emit verbose stderr so judges can follow along

This is the only reliable way to demo the full rotation + sybil-rejection flow inside
a 5-minute pitch.

## Known Limits (v0.1)

- Sentiment model is a weighted linear composition — no ML. The differentiator is
  the **infrastructure** (7702 + TEE + x402 reusable sessions + sybil gate), not the
  sentiment math.
- x402 server is self-hosted (mock facilitator). Session semantics (402 payload,
  sessionId, TTL, quota) are real; upstream sentiment values are generated. Replacing
  with a real x402 provider = change `X402_MOCK_BASE_URL`.
- Single risk position per run. Multi-position portfolio is post-hackathon.
- Follow-up X Layer calls (medal + log) are sequential, not atomic with the Arbitrum tx.
  They're still autonomous (same TEE, no human approval) and cheap (zero gas on X Layer).
