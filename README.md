# Social-Pulse

An autonomous AI agent that turns social-sentiment signals into on-chain financial
primitives. A paid x402 V2 reusable session streams real-time sentiment; a TEE-gated
sybil sentinel rejects manipulated pumps; an EIP-7702 Type-4 transaction atomically
rotates user funds between Uniswap V3 LP (risk-on) and Aave V3 yield (hedge). All
decisions are logged to X Layer as zero-gas audit entries + ERC-721 medal receipts.

Built for the **OKX Onchain OS Hackathon**.

## Architecture

```
          ┌──────────────────── Social-Pulse Agent (TypeScript) ──────────────────────┐
          │                                                                          │
          │  x402 V2 session ──► sentiment-engine ──► decision ──► sybil-sentinel ──►┤
          │  OKX DEX Signal ───►                       │                              │
          │                                     HOLD | GO_RISK | GO_HEDGE             │
          │                                                                          │
          │              TEE (Agentic Wallet) signs Type-4 tx + follow-ups            │
          └────────────┬──────────────────────────────────────────┬──────────────────┘
                       │ Arbitrum                                 │ X Layer (zero gas)
                       ▼                                          ▼
   ┌───────────────────────────────────┐        ┌──────────────────────────────────────┐
   │ SocialPulseDelegate               │        │ SocialPulseLog  — append-only ledger │
   │   executeBatch([NPM, OKX, Aave])  │        │ SocialPulseMedal — ERC-721 per event │
   └───────────────────────────────────┘        └──────────────────────────────────────┘
```

## Scoring Surface (OKX hackathon dimensions)

| Dimension | How Social-Pulse hits it |
|---|---|
| **Technical Implementation** | Live tx hashes on Arbiscan + X Layer explorer; autonomous monitor loop |
| **OKX Ecosystem Integration** | Agentic Wallet · DEX Swap · DEX Signal · DEX Market · Bridge · X Layer · x402-payment (7 products) |
| **Innovation** | EIP-7702 Type-4 + x402 V2 reusable sessions + sybil sentinel — rarely combined |
| **User Experience** | 4 natural-language skills, no CLI knowledge needed |
| **AI Agent Prize** | Fully autonomous; TEE signs without user confirmation after `SILENT_MODE=true` |
| **X Layer Prize** | 2 contracts deployed + accumulating log entries during judging |
| **DeFi Prize** | Uniswap V3 + Aave V3 integration (via OKX DEX Aggregator router) |
| **Cross-chain Prize** | Arbitrum rotation ↔ X Layer audit + medal |
| **Best Data Analysis** | Paid x402 feed + OKX smart-money signal composition |

## Quick Start

```bash
cp .env.example .env
pnpm install

# One-time: pull Foundry's forge-std for the contracts build
cd contracts && forge install --no-commit foundry-rs/forge-std && cd ..

pnpm contracts:build
pnpm x402:mock        # terminal 1 — sentiment server on :8402
pnpm agent:dry-run    # terminal 2 — preview one rotation without signing
```

See `CLAUDE.md` for full command reference + operator runbook.

## Live Proofs

_Populated after first mainnet run:_

- SocialPulseLog (X Layer 196): `_TBD_`
- SocialPulseMedal (X Layer 196): `_TBD_`
- SocialPulseDelegate (Arbitrum 42161): `_TBD_`
- First rotation tx (Arbitrum): `_TBD_`
- First medal mint (X Layer): `_TBD_`

## The Four Skills

- [`social-pulse-fund`](.agents/project-skills/social-pulse-fund/SKILL.md)
- [`social-pulse-analyze`](.agents/project-skills/social-pulse-analyze/SKILL.md)
- [`social-pulse-action`](.agents/project-skills/social-pulse-action/SKILL.md)
- [`social-pulse-monitor`](.agents/project-skills/social-pulse-monitor/SKILL.md)
