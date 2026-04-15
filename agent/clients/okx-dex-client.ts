/**
 * OKX DEX aggregator client — fetches swap calldata via `onchainos swap quote`.
 *
 * The returned `calldata` is plugged into the 7702 batch as a plain `{to, value, data}`
 * tuple pointing at OKX_ROUTER_ADDRESS. The SocialPulseDelegate allowlist explicitly
 * permits this router, so the batch call is accepted.
 */
import { runOkx } from "../lib/okx-cli.js";
import { getLogger } from "../lib/logger.js";
import { z } from "zod";
import type { Address, Hex } from "viem";

const log = getLogger("okx-dex");

const quoteSchema = z.object({
  to: z.string().startsWith("0x"),
  data: z.string().startsWith("0x"),
  value: z.string().default("0"),
  expectedOut: z.string().default("0"),
  chainId: z.coerce.number().optional(),
});

export interface SwapQuote {
  router: Address;
  calldata: Hex;
  value: bigint;
  expectedOut: bigint;
}

export async function getSwapQuote(args: {
  chainId: number;
  fromToken: Address;
  toToken: Address;
  amountIn: bigint;
  recipient: Address;
  slippageBps: number;
}): Promise<SwapQuote> {
  const cliArgs = [
    "--chain", String(args.chainId),
    "--from-token", args.fromToken,
    "--to-token", args.toToken,
    "--amount", args.amountIn.toString(),
    "--recipient", args.recipient,
    "--slippage-bps", String(args.slippageBps),
  ];
  const resp = await runOkx<unknown>("swap", "quote", cliArgs, {
    reason: "rotation-planner swap leg",
    timeoutMs: 20_000,
  });
  if (!resp.ok) {
    const msg = "message" in resp ? resp.message : "unknown";
    log.error({ args, err: msg }, "swap quote failed");
    throw new Error(`okx swap quote failed: ${msg}`);
  }
  const q = quoteSchema.parse(resp.data);
  return {
    router: q.to as Address,
    calldata: q.data as Hex,
    value: BigInt(q.value || "0"),
    expectedOut: BigInt(q.expectedOut || "0"),
  };
}
