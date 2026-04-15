/**
 * Uniswap V3 NonfungiblePositionManager calldata builder.
 *
 * We only need to assemble calldata — the actual submit goes through the 7702
 * executeBatch on SocialPulseDelegate. Positions are read back by the planner
 * via a viem publicClient (not here; here is write-path only).
 */
import { encodeFunctionData, type Address, type Hex } from "viem";

const NPM_ABI = [
  {
    name: "decreaseLiquidity",
    type: "function",
    stateMutability: "payable",
    inputs: [{
      type: "tuple",
      components: [
        { name: "tokenId", type: "uint256" },
        { name: "liquidity", type: "uint128" },
        { name: "amount0Min", type: "uint256" },
        { name: "amount1Min", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    }],
    outputs: [
      { name: "amount0", type: "uint256" },
      { name: "amount1", type: "uint256" },
    ],
  },
  {
    name: "collect",
    type: "function",
    stateMutability: "payable",
    inputs: [{
      type: "tuple",
      components: [
        { name: "tokenId", type: "uint256" },
        { name: "recipient", type: "address" },
        { name: "amount0Max", type: "uint128" },
        { name: "amount1Max", type: "uint128" },
      ],
    }],
    outputs: [
      { name: "amount0", type: "uint256" },
      { name: "amount1", type: "uint256" },
    ],
  },
  {
    name: "increaseLiquidity",
    type: "function",
    stateMutability: "payable",
    inputs: [{
      type: "tuple",
      components: [
        { name: "tokenId", type: "uint256" },
        { name: "amount0Desired", type: "uint256" },
        { name: "amount1Desired", type: "uint256" },
        { name: "amount0Min", type: "uint256" },
        { name: "amount1Min", type: "uint256" },
        { name: "deadline", type: "uint256" },
      ],
    }],
    outputs: [
      { name: "liquidity", type: "uint128" },
      { name: "amount0", type: "uint256" },
      { name: "amount1", type: "uint256" },
    ],
  },
] as const;

const MAX_U128 = (1n << 128n) - 1n;

export interface DecreaseArgs {
  tokenId: bigint;
  liquidity: bigint;
  amount0Min: bigint;
  amount1Min: bigint;
  deadline: bigint;
}

export interface CollectArgs {
  tokenId: bigint;
  recipient: Address;
}

export interface IncreaseArgs {
  tokenId: bigint;
  amount0Desired: bigint;
  amount1Desired: bigint;
  amount0Min: bigint;
  amount1Min: bigint;
  deadline: bigint;
}

export function encodeDecreaseLiquidity(args: DecreaseArgs): Hex {
  return encodeFunctionData({
    abi: NPM_ABI,
    functionName: "decreaseLiquidity",
    args: [{
      tokenId: args.tokenId,
      liquidity: args.liquidity,
      amount0Min: args.amount0Min,
      amount1Min: args.amount1Min,
      deadline: args.deadline,
    }],
  });
}

export function encodeCollectMax(args: CollectArgs): Hex {
  return encodeFunctionData({
    abi: NPM_ABI,
    functionName: "collect",
    args: [{
      tokenId: args.tokenId,
      recipient: args.recipient,
      amount0Max: MAX_U128,
      amount1Max: MAX_U128,
    }],
  });
}

export function encodeIncreaseLiquidity(args: IncreaseArgs): Hex {
  return encodeFunctionData({
    abi: NPM_ABI,
    functionName: "increaseLiquidity",
    args: [{
      tokenId: args.tokenId,
      amount0Desired: args.amount0Desired,
      amount1Desired: args.amount1Desired,
      amount0Min: args.amount0Min,
      amount1Min: args.amount1Min,
      deadline: args.deadline,
    }],
  });
}
