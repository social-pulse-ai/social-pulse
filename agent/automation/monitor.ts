/**
 * The 24/7 monitor loop.
 *
 * Boot:  wallet status → open x402 session → probe 7702 → enter loop.
 * Tick:  fetch sentiment → fetch on-chain signals → compose score → decide →
 *        apply dwell/cooldown → sybil-check → fire rotation action or heartbeat.
 * Shut:  SIGINT → flush state → exit.
 *
 * `executeRotation` is intentionally left as a structured stub — it assembles
 * the plan + auth tuple + log reason but prints them instead of submitting in
 * DRY_RUN mode. Wiring the actual TEE sign + submit is the final step before
 * a live mainnet demo and happens via `lib/okx-cli.ts` + `lib/eip7702.ts`.
 */
import { getConfig } from "../config.js";
import { getLogger } from "../lib/logger.js";
import { getSkillCounts, runOkx } from "../lib/okx-cli.js";
import { probe7702Support } from "../lib/eip7702.js";
import {
  getSentiment,
  needsRefresh,
  openSession,
  type SentimentFeedValue,
  type X402SessionHandle,
} from "../clients/x402-social-session.js";
import { snapshot as signalSnapshot, type SignalSnapshot } from "../clients/okx-signal-client.js";
import { compose } from "../core/sentiment-engine.js";
import { decide, type Side } from "../core/decision-engine.js";
import { check as sybilCheck } from "../core/sybil-sentinel.js";

const log = getLogger("monitor");

interface MonitorState {
  side: Side;                   // current position: HEDGE or RISK
  lastTriggerStart: number;     // unix ms — first tick a non-HOLD verdict appeared
  lastRotationTs: number;       // unix ms — last time we actually rotated
  tickCount: number;
  lastHold: { score: number; reason: string } | null;
  lastRotation: { direction: "GO_RISK" | "GO_HEDGE"; score: number; reason: string; atMs: number } | null;
  lastSybilReject: { score: number; flags: number; reasons: string[]; atMs: number } | null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function openOrRefreshSession(
  existing: X402SessionHandle | null,
  baseUrl: string,
): Promise<X402SessionHandle> {
  if (existing && !needsRefresh(existing)) return existing;
  log.info({ refreshing: Boolean(existing) }, "opening x402 sentiment session");
  return openSession(baseUrl, {
    // Mock facilitator accepts anything shaped like a signature. Real x402 would
    // need a real EIP-3009 `transferWithAuthorization` signed by the EOA TEE.
    signature: "0x" + "00".repeat(65),
    authorization: { note: "social-pulse placeholder authorization" },
    ttlSeconds: 300,
    maxQueries: 1000,
  });
}

/**
 * Execute a rotation. In DRY_RUN / SILENT_MODE=false, it logs the plan and exits.
 * Full TEE signing + Arbitrum submit + X Layer follow-up calls are wired here
 * when the user is ready to fire a real rotation (see CLAUDE.md phase plan).
 */
async function executeRotation(args: {
  direction: "GO_RISK" | "GO_HEDGE";
  score: number;
  reason: string;
  sybilFlags: number;
}): Promise<{ ok: boolean; reason: string }> {
  const cfg = getConfig();
  if (cfg.DRY_RUN) {
    log.warn({ ...args }, "DRY_RUN — would execute rotation");
    return { ok: true, reason: "dry-run" };
  }
  if (!cfg.SILENT_MODE) {
    log.warn({ ...args }, "rotation ready but SILENT_MODE=false — emitting action_required");
    return { ok: false, reason: "silent-mode-off" };
  }
  // TODO: implement TEE-signed 7702 submission + X Layer follow-up mint + log.
  // The plan + auth tuple assembly lives in rotation-planner + lib/eip7702.
  log.error({ ...args }, "executeRotation live-path not implemented (Phase 2)");
  return { ok: false, reason: "not implemented" };
}

function fmtPairForLog(paid: SentimentFeedValue, onchain: SignalSnapshot): string {
  return `polarity=${paid.polarity} velocityZ=${paid.velocityZ.toFixed(2)} entropy=${paid.authorClusterEntropy.toFixed(2)} smDelta=${onchain.smartMoneyDelta24hUsd.toFixed(0)}`;
}

export async function runMonitor(): Promise<void> {
  const cfg = getConfig();
  const ticker = cfg.RISK_ASSET_SYMBOL;

  const status = await runOkx<{ loggedIn?: boolean }>("wallet", "status");
  if (!status.ok || !("loggedIn" in (status.data ?? {}) ? (status.data as { loggedIn: boolean }).loggedIn : false)) {
    log.warn({ resp: status }, "wallet not logged in — continuing in read-only mode");
  }

  const support = await probe7702Support(async (c, s, a) => {
    const r = await runOkx(c, s, a ?? []);
    return { ok: r.ok, raw: r.ok ? r.raw : (r as { raw?: string }).raw ?? "" };
  });
  log.info({ support }, "eip-7702 probe");

  let session: X402SessionHandle | null = null;
  const state: MonitorState = {
    side: "HEDGE",           // safe default — funds start in Aave
    lastTriggerStart: 0,
    lastRotationTs: 0,
    tickCount: 0,
    lastHold: null,
    lastRotation: null,
    lastSybilReject: null,
  };
  const stop = new AbortController();

  process.on("SIGINT", () => { log.info("SIGINT — shutting down"); stop.abort(); });
  process.on("SIGTERM", () => { log.info("SIGTERM — shutting down"); stop.abort(); });

  while (!stop.signal.aborted) {
    try {
      session = await openOrRefreshSession(session, cfg.X402_MOCK_BASE_URL);
      const paid = await getSentiment(session, ticker);
      const onchain = await signalSnapshot(ticker);
      const comp = compose(paid, onchain);
      const verdict = decide(comp, state.side);
      const now = Date.now();
      state.tickCount += 1;

      log.info(
        {
          tick: state.tickCount,
          ticker,
          score: comp.score,
          side: state.side,
          verdict: verdict.verdict,
          pair: fmtPairForLog(paid, onchain),
          queriesLeft: session.queriesLeft,
          fallback7702: !support.signing,
        },
        `heartbeat — ${verdict.verdict}`,
      );

      if (verdict.verdict === "HOLD") {
        state.lastTriggerStart = 0;
        state.lastHold = { score: comp.score, reason: verdict.reason };
        await sleep(cfg.POLL_INTERVAL_MS);
        continue;
      }

      if (state.lastTriggerStart === 0) state.lastTriggerStart = now;
      const dwellMs = now - state.lastTriggerStart;
      const cooldownMs = now - state.lastRotationTs;

      if (dwellMs < cfg.MIN_TRIGGER_SECONDS * 1000) {
        log.info({ dwellMs, verdict: verdict.verdict }, "signal present but dwell-timer not met");
        await sleep(cfg.POLL_INTERVAL_MS);
        continue;
      }
      if (state.lastRotationTs && cooldownMs < cfg.ROTATION_COOLDOWN_SECONDS * 1000) {
        log.info({ cooldownMs }, "signal present but cooldown active");
        await sleep(cfg.POLL_INTERVAL_MS);
        continue;
      }

      const sybil = sybilCheck(paid, onchain);
      if (!sybil.ok) {
        log.warn({ flags: sybil.flags, reasons: sybil.reasons }, "sybil sentinel rejected signal");
        state.lastSybilReject = { score: comp.score, flags: sybil.flags, reasons: sybil.reasons, atMs: now };
        state.lastTriggerStart = 0;
        // Intent: log on-chain with direction=HOLD + sybilFlags set, no mint, no sign.
        // Wired in executeRotation when SILENT_MODE path is implemented.
        await sleep(cfg.POLL_INTERVAL_MS);
        continue;
      }

      const res = await executeRotation({
        direction: verdict.verdict,
        score: comp.score,
        reason: `${verdict.reason}; ${fmtPairForLog(paid, onchain)}`,
        sybilFlags: 0,
      });
      if (res.ok) {
        state.lastRotationTs = now;
        state.lastTriggerStart = 0;
        state.side = verdict.verdict === "GO_RISK" ? "RISK" : "HEDGE";
        state.lastRotation = {
          direction: verdict.verdict,
          score: comp.score,
          reason: verdict.reason,
          atMs: now,
        };
      }
    } catch (err) {
      log.error({ err }, "tick failed");
    }

    try { await sleep(cfg.POLL_INTERVAL_MS); } catch { /* aborted */ }
  }

  log.info({ skillCounts: getSkillCounts(), state }, "monitor stopped");
}

/** One-shot rotation cycle, mainly used for the `agent:rotate-once` demo mode. */
export async function runRotateOnce(): Promise<void> {
  const cfg = getConfig();
  const ticker = cfg.RISK_ASSET_SYMBOL;
  log.info({ ticker, dryRun: cfg.DRY_RUN }, "rotate-once invoked");

  const session = await openSession(cfg.X402_MOCK_BASE_URL, {
    signature: "0x" + "00".repeat(65),
    authorization: { note: "social-pulse rotate-once" },
    ttlSeconds: 60,
    maxQueries: 4,
  });
  const paid = await getSentiment(session, ticker);
  const onchain = await signalSnapshot(ticker);
  const comp = compose(paid, onchain);
  const verdict = decide(comp, "HEDGE");
  const sybil = sybilCheck(paid, onchain);

  log.info({ comp, verdict, sybil }, "rotate-once result");
  if (verdict.verdict === "HOLD") {
    log.info("verdict=HOLD — nothing to do");
    return;
  }
  if (!sybil.ok) {
    log.warn({ sybil }, "verdict actionable but sybil sentinel rejected");
    return;
  }
  await executeRotation({
    direction: verdict.verdict,
    score: comp.score,
    reason: verdict.reason,
    sybilFlags: 0,
  });
}

/** Read-only analyze mode — prints a single sentiment snapshot. */
export async function runAnalyze(tickerOverride?: string): Promise<void> {
  const cfg = getConfig();
  const ticker = (tickerOverride ?? cfg.RISK_ASSET_SYMBOL).toUpperCase();

  const session = await openSession(cfg.X402_MOCK_BASE_URL, {
    signature: "0x" + "00".repeat(65),
    authorization: { note: "social-pulse analyze" },
    ttlSeconds: 60,
    maxQueries: 4,
  });
  const paid = await getSentiment(session, ticker);
  const onchain = await signalSnapshot(ticker);
  const comp = compose(paid, onchain);
  const sybil = sybilCheck(paid, onchain);

  // Prints a concise JSON blob — what skills/social-pulse-analyze returns.
  const out = {
    ticker,
    score: comp.score,
    components: {
      paidPolarity: paid.polarity,
      paidVelocityZ: paid.velocityZ,
      paidClusterEntropy: paid.authorClusterEntropy,
      paidSignalCount: paid.signalCount,
      smartMoneyDelta24hUsd: onchain.smartMoneyDelta24hUsd,
      buySignals: onchain.buySignalCount,
      sellSignals: onchain.sellSignalCount,
    },
    sybil: { ok: sybil.ok, flags: sybil.flags, reasons: sybil.reasons },
    decision: decide(comp, "HEDGE"),
  };
  process.stdout.write(JSON.stringify(out, null, 2) + "\n");
}
