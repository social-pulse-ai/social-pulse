/**
 * Convert a composed sentiment score into a directional verdict, respecting
 * the current side of the hedge and the thresholds (relaxed in DEMO_MODE).
 *
 * Verdicts:
 *   HOLD       — score inside the dead-band, stay on current side
 *   GO_RISK    — score ≥ goRisk threshold and currently hedged → rotate into LP
 *   GO_HEDGE   — score ≤ goHedge threshold and currently risk-on → rotate into Aave
 *
 * The monitor applies dwell + cooldown on top of this verdict before signing.
 */
import { effectiveThresholds, getConfig } from "../config.js";
import type { SentimentComposition } from "./sentiment-engine.js";

export type Side = "HEDGE" | "RISK";
export type Verdict = "HOLD" | "GO_RISK" | "GO_HEDGE";

export interface DecisionReport {
  verdict: Verdict;
  score: number;
  side: Side;
  goRisk: number;
  goHedge: number;
  reason: string;
}

export function decide(comp: SentimentComposition, currentSide: Side): DecisionReport {
  const { goRisk, goHedge } = effectiveThresholds(getConfig());
  const score = comp.score;

  if (currentSide === "HEDGE" && score >= goRisk) {
    return {
      verdict: "GO_RISK",
      score,
      side: currentSide,
      goRisk,
      goHedge,
      reason: `score=${score} ≥ goRisk=${goRisk} — bullish rotation from HEDGE to RISK`,
    };
  }
  if (currentSide === "RISK" && score <= goHedge) {
    return {
      verdict: "GO_HEDGE",
      score,
      side: currentSide,
      goRisk,
      goHedge,
      reason: `score=${score} ≤ goHedge=${goHedge} — bearish rotation from RISK to HEDGE`,
    };
  }
  return {
    verdict: "HOLD",
    score,
    side: currentSide,
    goRisk,
    goHedge,
    reason: `score=${score}, side=${currentSide}, thresholds=[${goHedge},${goRisk}]`,
  };
}
