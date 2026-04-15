/**
 * Pre-signature gate: refuse to sign a rotation when the sentiment spike looks
 * manufactured. Three independent checks, any positive flag → reject.
 *
 *   1. Velocity anomaly: x402 feed's mention-rate z-score exceeds SYBIL_VELOCITY_Z.
 *      Rationale: a z-score above ~3 typically indicates a synchronized post storm.
 *   2. Author clustering: Shannon entropy of posting accounts is below
 *      SYBIL_CLUSTER_ENTROPY_MIN. Low entropy = few authors drive the spike.
 *   3. Smart-money divergence: paid polarity is bullish (>25) BUT on-chain smart
 *      money net-flow is MORE negative than SYBIL_SMART_MONEY_OPP_USD.
 *      Rationale: real rotations should see insiders moving with the social tide.
 *
 * The returned flag byte is what ends up in `SocialPulseLog.sybilFlags`:
 *   bit0 = velocity anomaly
 *   bit1 = author clustering
 *   bit2 = smart-money divergence
 *
 * Note on the "TEE-gated" framing: the sybil logic is plain TypeScript in the
 * agent runtime. The TEE guarantee is at the signing boundary — the monitor
 * refuses to call `onchainos wallet sign-typed-data` when this function returns
 * `ok: false`, so the TEE physically never produces a signature for a flagged
 * signal. This is the off-chain complement of the on-chain allowlist firewall
 * enforced by SocialPulseDelegate.
 */
import type { SentimentFeedValue } from "../clients/x402-social-session.js";
import type { SignalSnapshot } from "../clients/okx-signal-client.js";
import { getConfig } from "../config.js";

export const SYBIL_FLAG_VELOCITY = 0b001;
export const SYBIL_FLAG_CLUSTER = 0b010;
export const SYBIL_FLAG_SMART_MONEY_OPP = 0b100;

export interface SybilReport {
  ok: boolean;
  flags: number;
  reasons: string[];
}

export function check(
  paid: SentimentFeedValue,
  onchain: SignalSnapshot,
): SybilReport {
  const cfg = getConfig();
  let flags = 0;
  const reasons: string[] = [];

  if (paid.velocityZ >= cfg.SYBIL_VELOCITY_Z) {
    flags |= SYBIL_FLAG_VELOCITY;
    reasons.push(`velocityZ=${paid.velocityZ.toFixed(2)} ≥ ${cfg.SYBIL_VELOCITY_Z}`);
  }
  if (paid.authorClusterEntropy < cfg.SYBIL_CLUSTER_ENTROPY_MIN) {
    flags |= SYBIL_FLAG_CLUSTER;
    reasons.push(
      `authorEntropy=${paid.authorClusterEntropy.toFixed(2)} < ${cfg.SYBIL_CLUSTER_ENTROPY_MIN}`,
    );
  }
  if (paid.polarity > 25 && onchain.smartMoneyDelta24hUsd < cfg.SYBIL_SMART_MONEY_OPP_USD) {
    flags |= SYBIL_FLAG_SMART_MONEY_OPP;
    reasons.push(
      `polarity=${paid.polarity} but smartMoney=${onchain.smartMoneyDelta24hUsd} (threshold ${cfg.SYBIL_SMART_MONEY_OPP_USD})`,
    );
  }

  return { ok: flags === 0, flags, reasons };
}
