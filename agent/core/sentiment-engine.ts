/**
 * Compose paid x402 sentiment + OKX on-chain smart-money signal into a single
 * 0–100 score, preserving the raw component breakdown so the audit log can
 * cite evidence for the decision.
 *
 * Formula (weights are env-overridable, default 40/30/20/10):
 *   score = w_paid * paidPolarity01
 *         + w_sm   * smartMoney01
 *         + w_vel  * velocity01
 *         + w_cnt  * signalCount01
 *
 * where each component is normalized into [0,1]:
 *   paidPolarity01   = (polarity + 100) / 200       (-100 bearish → 1 bullish)
 *   smartMoney01     = clamp01(0.5 + smDelta / 1e7) (capped at ±$10M)
 *   velocity01       = clamp01(velocityZ / 4)       (z-score 4 is "frenzy")
 *   signalCount01    = clamp01(signalCount / 10)
 *
 * The final score is 0–100 (int).
 */
import type { SentimentFeedValue } from "../clients/x402-social-session.js";
import type { SignalSnapshot } from "../clients/okx-signal-client.js";
import { getConfig } from "../config.js";

export interface SentimentComposition {
  score: number;                 // 0–100
  paidPolarity01: number;
  smartMoney01: number;
  velocity01: number;
  signalCount01: number;
  weights: { paid: number; smartMoney: number; velocity: number; signalCount: number };
}

function clamp01(x: number): number {
  if (x < 0) return 0;
  if (x > 1) return 1;
  return x;
}

export function compose(
  paid: SentimentFeedValue,
  onchain: SignalSnapshot,
): SentimentComposition {
  const cfg = getConfig();
  const weights = {
    paid: cfg.SENTIMENT_WEIGHT_PAID,
    smartMoney: cfg.SENTIMENT_WEIGHT_SMART_MONEY,
    velocity: cfg.SENTIMENT_WEIGHT_VELOCITY,
    signalCount: cfg.SENTIMENT_WEIGHT_SIGNAL_COUNT,
  };
  const total = weights.paid + weights.smartMoney + weights.velocity + weights.signalCount;
  if (total === 0) throw new Error("sentiment weights sum to zero");

  const paidPolarity01 = clamp01((paid.polarity + 100) / 200);
  const smartMoney01 = clamp01(0.5 + onchain.smartMoneyDelta24hUsd / 10_000_000);
  const velocity01 = clamp01(paid.velocityZ / 4);
  const signalCount01 = clamp01(paid.signalCount / 10);

  const raw =
    weights.paid * paidPolarity01 +
    weights.smartMoney * smartMoney01 +
    weights.velocity * velocity01 +
    weights.signalCount * signalCount01;
  const score = Math.round((raw / total) * 100);

  return { score, paidPolarity01, smartMoney01, velocity01, signalCount01, weights };
}
