import { describe, expect, it } from "vitest";
import { compose } from "../core/sentiment-engine.js";
import type { SentimentFeedValue } from "../clients/x402-social-session.js";
import type { SignalSnapshot } from "../clients/okx-signal-client.js";

function paidOf(overrides: Partial<SentimentFeedValue> = {}): SentimentFeedValue {
  return {
    polarity: 0,
    mentionsLastHour: 500,
    velocityZ: 1.0,
    authorClusterEntropy: 2.8,
    signalCount: 2,
    horizonHours: 24,
    ...overrides,
  };
}

function signalOf(overrides: Partial<SignalSnapshot> = {}): SignalSnapshot {
  return {
    ticker: "WETH",
    smartMoneyDelta24hUsd: 0,
    buySignalCount: 0,
    sellSignalCount: 0,
    raw: "",
    ...overrides,
  };
}

describe("sentiment-engine compose()", () => {
  it("returns midpoint when everything is neutral", () => {
    const out = compose(paidOf(), signalOf());
    expect(out.score).toBeGreaterThanOrEqual(40);
    expect(out.score).toBeLessThanOrEqual(60);
  });

  it("scores high when paid is bullish + smart money buying + high velocity + signal count", () => {
    const out = compose(
      paidOf({ polarity: 90, velocityZ: 3.5, signalCount: 9 }),
      signalOf({ smartMoneyDelta24hUsd: 8_000_000 }),
    );
    expect(out.score).toBeGreaterThan(80);
  });

  it("scores low when paid is bearish + smart money selling", () => {
    const out = compose(
      paidOf({ polarity: -80, velocityZ: 0.2, signalCount: 0 }),
      signalOf({ smartMoneyDelta24hUsd: -8_000_000 }),
    );
    expect(out.score).toBeLessThan(20);
  });

  it("clamps components into [0,1]", () => {
    const out = compose(
      paidOf({ polarity: 200, velocityZ: 20, signalCount: 100 }),
      signalOf({ smartMoneyDelta24hUsd: 1e12 }),
    );
    expect(out.paidPolarity01).toBe(1);
    expect(out.smartMoney01).toBe(1);
    expect(out.velocity01).toBe(1);
    expect(out.signalCount01).toBe(1);
    expect(out.score).toBe(100);
  });
});
