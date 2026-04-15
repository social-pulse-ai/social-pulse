// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {SocialPulseLog} from "../src/SocialPulseLog.sol";

/// @notice Deploy SocialPulseLog on X Layer (chainId 196).
///   forge script contracts/script/DeployLog.s.sol \
///     --rpc-url $XLAYER_RPC_URL --private-key $DEPLOYER_PRIVATE_KEY --broadcast
contract DeployLog is Script {
    function run() external {
        vm.startBroadcast();
        SocialPulseLog log = new SocialPulseLog();
        vm.stopBroadcast();

        console2.log("SocialPulseLog deployed at:", address(log));
        console2.log("Network chainId:", block.chainid);
        console2.log("Paste this into .env -> SOCIAL_PULSE_LOG_ADDRESS");
    }
}
