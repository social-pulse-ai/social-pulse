/**
 * Thin client for the x402 V2 reusable-session SOCIAL SENTIMENT feed.
 *
 * Session lifecycle:
 *   1. Submit an EIP-3009-style payment authorization → get a sessionId.
 *   2. Hit GET /sentiment?session=<id>&ticker=<sym> for up to N queries
 *      until the TTL or maxQueries runs out.
 *   3. Refresh when queries ≤ 10% remain or TTL < 30s.
 *
 * The mock server we ship accepts any signature+authorization object (it's a
 * demo facilitator). In production the same client shape works against a real
 * x402 provider — only the base URL changes.
 */
import { z } from "zod";

export interface X402SessionHandle {
  sessionId: string;
  baseUrl: string;
  expiresAt: number;
  queriesLeft: number;
}

const openRespSchema = z.object({
  ok: z.literal(true),
  sessionId: z.string(),
  ttlSeconds: z.number(),
  maxQueries: z.number(),
});

const sentimentRespSchema = z.object({
  /** Net sentiment polarity, -100 (bearish) … +100 (bullish). */
  polarity: z.number(),
  /** Mentions in the last hour, absolute count. */
  mentionsLastHour: z.number(),
  /** Mentions/hour z-score vs trailing 24h baseline. Used by sybil velocity check. */
  velocityZ: z.number(),
  /** Shannon entropy of posting accounts (higher = more diverse, lower = cluster). */
  authorClusterEntropy: z.number(),
  /** Count of distinct "signal" events flagged by the data provider (buy/sell/watch). */
  signalCount: z.number(),
  horizonHours: z.number(),
  sourceTxHash: z.string().optional(),
  session: z
    .object({
      id: z.string(),
      queriesUsed: z.number(),
      queriesLeft: z.number(),
      expiresAt: z.number(),
    })
    .optional(),
});

export type SentimentFeedValue = z.infer<typeof sentimentRespSchema>;

export async function openSession(
  baseUrl: string,
  args: {
    signature: string;
    authorization: unknown;
    ttlSeconds?: number;
    maxQueries?: number;
  },
): Promise<X402SessionHandle> {
  const resp = await fetch(`${baseUrl}/session/open`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!resp.ok) throw new Error(`x402 session/open failed: ${resp.status}`);
  const parsed = openRespSchema.parse(await resp.json());
  return {
    sessionId: parsed.sessionId,
    baseUrl,
    expiresAt: Date.now() + parsed.ttlSeconds * 1000,
    queriesLeft: parsed.maxQueries,
  };
}

export async function getSentiment(
  handle: X402SessionHandle,
  ticker: string,
): Promise<SentimentFeedValue> {
  const url = new URL(`${handle.baseUrl}/sentiment`);
  url.searchParams.set("session", handle.sessionId);
  url.searchParams.set("ticker", ticker);
  const resp = await fetch(url.toString());
  if (resp.status === 402) {
    throw new Error("x402 session expired or exhausted (402)");
  }
  if (!resp.ok) throw new Error(`x402 /sentiment failed: ${resp.status}`);
  const parsed = sentimentRespSchema.parse(await resp.json());
  if (parsed.session) {
    handle.queriesLeft = parsed.session.queriesLeft;
    handle.expiresAt = parsed.session.expiresAt;
  }
  return parsed;
}

export function needsRefresh(handle: X402SessionHandle): boolean {
  const ttlLeftMs = handle.expiresAt - Date.now();
  if (ttlLeftMs < 30_000) return true;
  if (handle.queriesLeft < 10) return true;
  return false;
}
