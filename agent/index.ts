#!/usr/bin/env tsx
/**
 * Entry point. Parses --mode and dispatches.
 *
 *   tsx agent/index.ts                           → monitor (default)
 *   tsx agent/index.ts --mode analyze [TICKER]   → read-only sentiment snapshot
 *   tsx agent/index.ts --mode fund               → cross-chain + initial Aave deposit (TODO)
 *   tsx agent/index.ts --mode rotate-once        → one rotation cycle (respects DRY_RUN)
 */
import { parseArgs } from "node:util";
import { getLogger } from "./lib/logger.js";
import { runMonitor, runRotateOnce, runAnalyze } from "./automation/monitor.js";

const log = getLogger("entry");

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    options: { mode: { type: "string", default: "monitor" } },
    allowPositionals: true,
  });

  const mode = values.mode ?? "monitor";
  log.info({ mode }, "Social-Pulse boot");

  switch (mode) {
    case "monitor":
      await runMonitor();
      break;
    case "analyze":
      await runAnalyze(positionals[0]);
      break;
    case "rotate-once":
      await runRotateOnce();
      break;
    case "fund":
      log.error("fund mode not implemented yet — see social-pulse-fund SKILL.md");
      process.exitCode = 2;
      break;
    default:
      log.error({ mode }, "unknown --mode");
      process.exitCode = 1;
  }
}

main().catch((err) => {
  log.fatal({ err }, "fatal error");
  process.exitCode = 1;
});
