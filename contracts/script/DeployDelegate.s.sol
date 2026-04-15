// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {SocialPulseDelegate} from "../src/SocialPulseDelegate.sol";

/// @notice Deploy SocialPulseDelegate on the LP chain (default: Arbitrum 42161).
///   forge script contracts/script/DeployDelegate.s.sol \
///     --rpc-url $ARBITRUM_RPC_URL --private-key $DEPLOYER_PRIVATE_KEY --broadcast
///
/// Allowlist is constructed from env:
///   UNISWAP_V3_NPM_ADDRESS
///   AAVE_V3_POOL_ADDRESS
///   OKX_ROUTER_ADDRESS
///
/// SocialPulseLog + SocialPulseMedal live on X Layer, so they are NOT in this
/// allowlist — the agent submits them as separate TEE-signed calls after the
/// Arbitrum rotation tx confirms.
contract DeployDelegate is Script {
    function run() external {
        address npm  = vm.envAddress("UNISWAP_V3_NPM_ADDRESS");
        address aave = vm.envAddress("AAVE_V3_POOL_ADDRESS");
        address okx  = vm.envAddress("OKX_ROUTER_ADDRESS");

        address[] memory targets = new address[](3);
        targets[0] = npm;
        targets[1] = aave;
        targets[2] = okx;

        vm.startBroadcast();
        SocialPulseDelegate delegate = new SocialPulseDelegate(targets);
        vm.stopBroadcast();

        console2.log("SocialPulseDelegate deployed at:", address(delegate));
        console2.log("Network chainId:", block.chainid);
        console2.log("Allowlist size:", uint256(3));
        console2.log("  [0] Uniswap V3 NPM:", npm);
        console2.log("  [1] Aave V3 Pool:  ", aave);
        console2.log("  [2] OKX Router:    ", okx);
        console2.log("Paste this into .env -> SOCIAL_PULSE_DELEGATE_ADDRESS");
    }
}
