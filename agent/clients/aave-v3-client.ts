/**
 * Aave V3 Pool calldata helpers. Rotation planner uses `supply` on go-hedge
 * and `withdraw` on go-risk. Accepts the USDC amount in 6-decimal base units.
 */
import { encodeFunctionData, type Address, type Hex } from "viem";

const AAVE_POOL_ABI = [
  {
    name: "supply",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "asset", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "onBehalfOf", type: "address" },
      { name: "referralCode", type: "uint16" },
    ],
    outputs: [],
  },
  {
    name: "withdraw",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "asset", type: "address" },
      { name: "amount", type: "uint256" },
      { name: "to", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

export interface SupplyArgs {
  asset: Address;
  amount: bigint;
  onBehalfOf: Address;
}

export interface WithdrawArgs {
  asset: Address;
  amount: bigint;
  to: Address;
}

export function encodeSupply(args: SupplyArgs): Hex {
  return encodeFunctionData({
    abi: AAVE_POOL_ABI,
    functionName: "supply",
    args: [args.asset, args.amount, args.onBehalfOf, 0],
  });
}

export function encodeWithdraw(args: WithdrawArgs): Hex {
  return encodeFunctionData({
    abi: AAVE_POOL_ABI,
    functionName: "withdraw",
    args: [args.asset, args.amount, args.to],
  });
}
