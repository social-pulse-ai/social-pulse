import { describe, expect, it } from "vitest";
import { check, SYBIL_FLAG_VELOCITY, SYBIL_FLAG_CLUSTER, SYBIL_FLAG_SMART_MONEY_OPP } from "../core/sybil-sentinel.js";
import type { SentimentFeedValue } from "../clients/x402-social-session.js";
import type { SignalSnapshot } from "../clients/okx-signal-client.js";

const healthy: SentimentFeedValue = {
  polarity: 60,
  mentionsLastHour: 900,
  velocityZ: 1.5,
  authorClusterEntropy: 2.8,
  signalCount: 4,
  horizonHours: 24,
};

const smOk: SignalSnapshot = {
  ticker: "WETH",
  smartMoneyDelta24hUsd: 2_000_000,
  buySignalCount: 3,
  sellSignalCount: 0,
  raw: "",
};

describe("sybil-sentinel check()", () => {
  it("passes a clean signal", () => {
    const r = check(healthy, smOk);
    expect(r.ok).toBe(true);
    expect(r.flags).toBe(0);
  });

  it("flags high velocity", () => {
    const r = check({ ...healthy, velocityZ: 4.5 }, smOk);
    expect(r.flags & SYBIL_FLAG_VELOCITY).toBeTruthy();
    expect(r.ok).toBe(false);
  });

  it("flags low author entropy (bot cluster)", () => {
    const r = check({ ...healthy, authorClusterEntropy: 0.5 }, smOk);
    expect(r.flags & SYBIL_FLAG_CLUSTER).toBeTruthy();
    expect(r.ok).toBe(false);
  });

  it("flags smart-money divergence (paid bullish, smart money exiting)", () => {
    const r = check({ ...healthy, polarity: 80 }, { ...smOk, smartMoneyDelta24hUsd: -2_000_000 });
    expect(r.flags & SYBIL_FLAG_SMART_MONEY_OPP).toBeTruthy();
    expect(r.ok).toBe(false);
  });

  it("can flag multiple conditions at once", () => {
    const r = check(
      { ...healthy, velocityZ: 5, authorClusterEntropy: 0.3, polarity: 70 },
      { ...smOk, smartMoneyDelta24hUsd: -1_000_000 },
    );
    expect(r.ok).toBe(false);
    expect(r.flags).toBe(SYBIL_FLAG_VELOCITY | SYBIL_FLAG_CLUSTER | SYBIL_FLAG_SMART_MONEY_OPP);
    expect(r.reasons.length).toBe(3);
  });
});
