#!/usr/bin/env tsx
/**
 * x402 V2 reusable-session mock server for Social-Pulse's sentiment feed.
 *
 * Session semantics are real (402 payload, sessionId issuance, TTL + quota
 * enforcement); the sentiment values themselves are either:
 *   - generated from a seeded stub for each ticker, or
 *   - overridden via /debug/set-sentiment (DEMO_MODE) for deterministic pitches
 *   - forced into sybil-flag territory via /debug/inject-sybil
 *
 * Replacing with a real x402 provider = change X402_MOCK_BASE_URL in .env.
 */
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import { getConfig } from "../config.js";
import { getLogger } from "../lib/logger.js";

const log = getLogger("x402-mock");

interface Session {
  id: string;
  openedAt: number;
  expiresAt: number;
  maxQueries: number;
  queriesUsed: number;
  paymentProof?: { signature: string; authorization: unknown };
}

interface SentimentOverride {
  polarity?: number;
  mentionsLastHour?: number;
  velocityZ?: number;
  authorClusterEntropy?: number;
  signalCount?: number;
}

const sessions = new Map<string, Session>();
const sentimentOverrides = new Map<string, SentimentOverride>();
const sybilOverrides = new Map<string, { velocity?: boolean; cluster?: boolean }>();

function validSession(id: string | undefined | null): Session | null {
  if (!id) return null;
  const s = sessions.get(id);
  if (!s) return null;
  if (Date.now() > s.expiresAt) return null;
  if (s.queriesUsed >= s.maxQueries) return null;
  return s;
}

/**
 * Generate baseline sentiment for a ticker. Seeded from the ticker text so
 * reads are stable across polls — the demo's debug overrides create motion.
 */
function stubSentiment(ticker: string) {
  const t = ticker.toUpperCase();
  let seed = 0;
  for (let i = 0; i < t.length; i++) seed = (seed * 31 + t.charCodeAt(i)) >>> 0;
  const unit = (seed & 0xffff) / 0xffff;            // 0..1
  const polarity = Math.round(-20 + unit * 80);     // -20..+60
  const mentions = Math.round(200 + unit * 1800);   // 200..2000
  const velocity = Number((0.3 + unit * 1.2).toFixed(2)); // 0.3..1.5 (normal-ish)
  const entropy = Number((2.2 + unit * 1.4).toFixed(2));  // 2.2..3.6 (high-ish, meaning diverse)
  const signalCount = Math.round(unit * 8);                // 0..8
  return {
    polarity,
    mentionsLastHour: mentions,
    velocityZ: velocity,
    authorClusterEntropy: entropy,
    signalCount,
    horizonHours: 24,
  };
}

export function buildApp() {
  const cfg = getConfig();
  const app = new Hono();

  app.get("/health", (c) =>
    c.json({ ok: true, sessions: sessions.size, uptime: process.uptime() }),
  );

  // --- 402 entrypoint (sentiment) ---
  app.get("/sentiment", async (c) => {
    const sid = c.req.query("session") ?? c.req.header("X-Session-Id");
    const ticker = (c.req.query("ticker") ?? "WETH").toUpperCase();
    const s = validSession(sid);
    if (!s) {
      const payload = {
        x402Version: 2,
        accepts: [
          {
            network: "eip155:196",
            amount: cfg.X402_PAYMENT_AMOUNT.toString(),
            payTo: cfg.X402_PAYTO_ADDRESS,
            asset: cfg.X402_ASSET_ADDRESS,
            maxTimeoutSeconds: 300,
            description: "Social-Pulse sentiment reusable session (1000 queries / 5 min)",
          },
        ],
      };
      c.status(402);
      c.header("Content-Type", "application/json");
      return c.json(payload);
    }
    s.queriesUsed += 1;

    const base = stubSentiment(ticker);
    const ov = sentimentOverrides.get(ticker);
    const sybil = sybilOverrides.get(ticker);
    const out = {
      polarity: ov?.polarity ?? base.polarity,
      mentionsLastHour: ov?.mentionsLastHour ?? base.mentionsLastHour,
      velocityZ: sybil?.velocity ? 4.5 : (ov?.velocityZ ?? base.velocityZ),
      authorClusterEntropy: sybil?.cluster ? 0.6 : (ov?.authorClusterEntropy ?? base.authorClusterEntropy),
      signalCount: ov?.signalCount ?? base.signalCount,
      horizonHours: base.horizonHours,
      sourceTxHash: `0x${randomUUID().replace(/-/g, "").padEnd(64, "0")}`,
      session: {
        id: s.id,
        queriesUsed: s.queriesUsed,
        queriesLeft: s.maxQueries - s.queriesUsed,
        expiresAt: s.expiresAt,
      },
      t: Date.now(),
    };
    return c.json(out);
  });

  // --- Session open ---
  app.post("/session/open", async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body) return c.json({ ok: false, error: "invalid json" }, 400);
    const { signature, authorization, maxQueries, ttlSeconds } = body as {
      signature?: string;
      authorization?: unknown;
      maxQueries?: number;
      ttlSeconds?: number;
    };
    if (!signature || !authorization) {
      return c.json({ ok: false, error: "signature+authorization required" }, 400);
    }
    const id = `s_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const now = Date.now();
    const ttl = Math.max(60, Math.min(3600, ttlSeconds ?? 300));
    const max = Math.max(1, Math.min(100_000, maxQueries ?? 1000));
    sessions.set(id, {
      id,
      openedAt: now,
      expiresAt: now + ttl * 1000,
      maxQueries: max,
      queriesUsed: 0,
      paymentProof: { signature, authorization },
    });
    log.info({ id, ttl, maxQueries: max }, "session opened");
    return c.json({ ok: true, sessionId: id, ttlSeconds: ttl, maxQueries: max });
  });

  app.get("/session/:id", (c) => {
    const s = sessions.get(c.req.param("id"));
    if (!s) return c.json({ ok: false, error: "unknown session" }, 404);
    return c.json({
      ok: true,
      id: s.id,
      openedAt: s.openedAt,
      expiresAt: s.expiresAt,
      maxQueries: s.maxQueries,
      queriesUsed: s.queriesUsed,
      alive: Date.now() < s.expiresAt && s.queriesUsed < s.maxQueries,
    });
  });

  // --- Admin (DEMO_MODE only) ---
  if (cfg.DEMO_MODE) {
    app.post("/debug/fake-session", (c) => {
      const id = `s_demo_${randomUUID().replace(/-/g, "").slice(0, 8)}`;
      const now = Date.now();
      sessions.set(id, {
        id,
        openedAt: now,
        expiresAt: now + 10 * 60 * 1000,
        maxQueries: 10_000,
        queriesUsed: 0,
      });
      return c.json({ ok: true, sessionId: id, note: "DEMO_MODE fake session" });
    });

    app.post("/debug/set-sentiment", async (c) => {
      const body = (await c.req.json().catch(() => null)) as
        | ({ ticker?: string } & SentimentOverride)
        | null;
      const ticker = (body?.ticker ?? "WETH").toUpperCase();
      sentimentOverrides.set(ticker, {
        polarity: body?.polarity,
        mentionsLastHour: body?.mentionsLastHour,
        velocityZ: body?.velocityZ,
        authorClusterEntropy: body?.authorClusterEntropy,
        signalCount: body?.signalCount,
      });
      return c.json({ ok: true, ticker, override: sentimentOverrides.get(ticker) });
    });

    app.post("/debug/inject-sybil", async (c) => {
      const body = (await c.req.json().catch(() => null)) as
        | { ticker?: string; velocity?: boolean; cluster?: boolean; clear?: boolean }
        | null;
      const ticker = (body?.ticker ?? "WETH").toUpperCase();
      if (body?.clear) {
        sybilOverrides.delete(ticker);
        return c.json({ ok: true, ticker, cleared: true });
      }
      sybilOverrides.set(ticker, { velocity: body?.velocity, cluster: body?.cluster });
      return c.json({ ok: true, ticker, sybil: sybilOverrides.get(ticker) });
    });
  }

  return app;
}

const isMain = typeof process !== "undefined" && process.argv[1]?.includes("x402-mock");
if (isMain) {
  const cfg = getConfig();
  const app = buildApp();
  serve({ fetch: app.fetch, port: cfg.X402_MOCK_SERVER_PORT }, (info) => {
    log.info({ port: info.port, demo: cfg.DEMO_MODE }, "x402 mock sentiment server listening");
  });
}
