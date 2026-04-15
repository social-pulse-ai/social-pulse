/**
 * Reads OKX's on-chain smart-money signals for a given ticker / address.
 * Wraps `onchainos signal` / `tracker` / `leaderboard` subcommands.
 *
 * The monitor uses this snapshot in two places:
 *   1. sentiment-engine — compose with paid x402 sentiment into a 0–100 score
 *   2. sybil-sentinel   — flag "paid bullish but smart-money selling" divergence
 *
 * All calls go through the single `runOkx` wrapper so skill usage is counted.
 */
import { runOkx } from "../lib/okx-cli.js";
import { getLogger } from "../lib/logger.js";
import { z } from "zod";

const log = getLogger("okx-signal");

export interface SignalSnapshot {
  ticker: string;
  /** Smart-money net inflow over the last 24h in USD (positive = buying). */
  smartMoneyDelta24hUsd: number;
  /** Count of aggregated buy signals in the trailing window. */
  buySignalCount: number;
  /** Count of sell signals. */
  sellSignalCount: number;
  /** Raw-response marker for debugging; empty on graceful fallback. */
  raw: string;
}

const signalListSchema = z.object({
  signals: z.array(
    z.object({
      type: z.enum(["buy", "sell"]).optional(),
      netUsd: z.coerce.number().optional(),
    }),
  ).default([]),
});

/**
 * Best-effort snapshot. Falls back to zeros if the CLI errors — we never want
 * the monitor loop to crash because the signal feed is flaky. `raw` lets us
 * distinguish "zero because no activity" from "zero because skill unreachable".
 */
export async function snapshot(ticker: string): Promise<SignalSnapshot> {
  const resp = await runOkx<unknown>("signal", "list", ["--ticker", ticker, "--limit", "50"], {
    reason: "sentiment-compose + sybil-check",
    timeoutMs: 15_000,
  });
  if (!resp.ok) {
    log.warn({ ticker, err: "message" in resp ? resp.message : "unknown" }, "signal fetch failed — zeros");
    return { ticker, smartMoneyDelta24hUsd: 0, buySignalCount: 0, sellSignalCount: 0, raw: "" };
  }
  const parsed = signalListSchema.safeParse(resp.data);
  if (!parsed.success) {
    log.warn({ ticker, err: parsed.error.message }, "signal schema mismatch — zeros");
    return { ticker, smartMoneyDelta24hUsd: 0, buySignalCount: 0, sellSignalCount: 0, raw: resp.raw };
  }
  let delta = 0, buy = 0, sell = 0;
  for (const s of parsed.data.signals) {
    if (s.type === "buy") buy += 1;
    else if (s.type === "sell") sell += 1;
    delta += s.netUsd ?? 0;
  }
  return {
    ticker,
    smartMoneyDelta24hUsd: delta,
    buySignalCount: buy,
    sellSignalCount: sell,
    raw: resp.raw,
  };
}
