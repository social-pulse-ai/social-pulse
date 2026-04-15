/**
 * Build the Call[] array for SocialPulseDelegate.executeBatch, for both
 * rotation directions.
 *
 * GO_RISK (hedge → risk):
 *   a) Aave.withdraw(USDC, amount, delegate)
 *   b) OKXRouter.<swap>(data)      — USDC → risk asset
 *   c) UniV3NPM.mint or increaseLiquidity
 *
 * GO_HEDGE (risk → hedge):
 *   a) UniV3NPM.decreaseLiquidity(params)
 *   b) UniV3NPM.collect(recipient=delegate, max)
 *   c) OKXRouter.<swap>(data)      — risk asset → USDC
 *   d) Aave.supply(USDC, amount, beneficiary, 0)
 *
 * Sizing is partially deferred: amount0Min / expectedOut are placeholders that
 * the executor refreshes from a live `onchainos swap quote` right before
 * submission. The planner's job is to produce a structurally correct batch
 * with correct addresses + selectors.
 */
import { encodeDecreaseLiquidity, encodeCollectMax, encodeIncreaseLiquidity } from "../clients/uniswap-v3-client.js";
import { encodeSupply, encodeWithdraw } from "../clients/aave-v3-client.js";
import type { Address, Hex } from "viem";

export interface BatchCall {
  to: Address;
  value: bigint;
  data: Hex;
}

export interface PositionState {
  tokenId: bigint;                // Uniswap V3 NFT id
  liquidity: bigint;              // for decreaseLiquidity sizing
}

export interface RotationContext {
  delegate: Address;              // the 7702 target (self-calls from the user's EOA)
  beneficiary: Address;           // the user's EOA — final owner of Aave / LP
  usdcToken: Address;
  riskAssetToken: Address;        // e.g. WETH
  uniV3Npm: Address;
  aavePool: Address;
  okxRouter: Address;
  /** Already-quoted swap calldata, fetched by the executor. */
  okxSwapCalldata: Hex;
  /** Quoted USDC output from router (used by go-hedge Aave.supply sizing). */
  expectedUsdcOut: bigint;
  /** Quoted risk-asset output from router (used by go-risk LP sizing). */
  expectedRiskOut: bigint;
  /** Deadline for Uniswap NPM calls, unix seconds. */
  deadline: bigint;
}

export function buildGoHedge(pos: PositionState, ctx: RotationContext): BatchCall[] {
  const decreaseData = encodeDecreaseLiquidity({
    tokenId: pos.tokenId,
    liquidity: pos.liquidity,
    amount0Min: 0n,
    amount1Min: 0n,
    deadline: ctx.deadline,
  });
  const collectData = encodeCollectMax({ tokenId: pos.tokenId, recipient: ctx.delegate });
  const supplyData = encodeSupply({
    asset: ctx.usdcToken,
    amount: ctx.expectedUsdcOut,
    onBehalfOf: ctx.beneficiary,
  });

  return [
    { to: ctx.uniV3Npm, value: 0n, data: decreaseData },
    { to: ctx.uniV3Npm, value: 0n, data: collectData },
    { to: ctx.okxRouter, value: 0n, data: ctx.okxSwapCalldata },
    { to: ctx.aavePool, value: 0n, data: supplyData },
  ];
}

/** GO_RISK expects a pre-existing LP position (tokenId) we increase into. */
export function buildGoRisk(
  usdcAmountToDeploy: bigint,
  pos: PositionState,
  ctx: RotationContext,
): BatchCall[] {
  const withdrawData = encodeWithdraw({
    asset: ctx.usdcToken,
    amount: usdcAmountToDeploy,
    to: ctx.delegate,
  });

  // Rough sizing: half the risk-out goes into token0 side, half token1.
  // The planner leaves min=0; the executor applies slippage + refreshes
  // quotes before signing.
  const increaseData = encodeIncreaseLiquidity({
    tokenId: pos.tokenId,
    amount0Desired: ctx.expectedRiskOut / 2n,
    amount1Desired: ctx.expectedRiskOut / 2n,
    amount0Min: 0n,
    amount1Min: 0n,
    deadline: ctx.deadline,
  });

  return [
    { to: ctx.aavePool, value: 0n, data: withdrawData },
    { to: ctx.okxRouter, value: 0n, data: ctx.okxSwapCalldata },
    { to: ctx.uniV3Npm, value: 0n, data: increaseData },
  ];
}
