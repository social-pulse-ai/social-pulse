import { describe, expect, it } from "vitest";
import { decide } from "../core/decision-engine.js";
import type { SentimentComposition } from "../core/sentiment-engine.js";

function compOf(score: number): SentimentComposition {
  return {
    score,
    paidPolarity01: 0.5,
    smartMoney01: 0.5,
    velocity01: 0.5,
    signalCount01: 0.5,
    weights: { paid: 40, smartMoney: 30, velocity: 20, signalCount: 10 },
  };
}

describe("decision-engine decide()", () => {
  it("HOLD when score inside the band on either side", () => {
    expect(decide(compOf(50), "HEDGE").verdict).toBe("HOLD");
    expect(decide(compOf(50), "RISK").verdict).toBe("HOLD");
  });

  it("GO_RISK only when currently hedged and score ≥ goRisk (default 70)", () => {
    expect(decide(compOf(75), "HEDGE").verdict).toBe("GO_RISK");
    // Already on RISK side — no further rotation
    expect(decide(compOf(95), "RISK").verdict).toBe("HOLD");
  });

  it("GO_HEDGE only when currently risk-on and score ≤ goHedge (default 30)", () => {
    expect(decide(compOf(20), "RISK").verdict).toBe("GO_HEDGE");
    // Already hedged
    expect(decide(compOf(5), "HEDGE").verdict).toBe("HOLD");
  });
});
