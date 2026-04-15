// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {SocialPulseMedal} from "../src/SocialPulseMedal.sol";

/// @notice Deploy SocialPulseMedal on X Layer (chainId 196).
///   forge script contracts/script/DeployMedal.s.sol \
///     --rpc-url $XLAYER_RPC_URL --private-key $DEPLOYER_PRIVATE_KEY --broadcast
///
/// Reads AGENT_EVM_ADDRESS from env — that address will be the sole minter.
contract DeployMedal is Script {
    function run() external {
        address agent = vm.envAddress("AGENT_EVM_ADDRESS");
        vm.startBroadcast();
        SocialPulseMedal medal = new SocialPulseMedal(agent);
        vm.stopBroadcast();

        console2.log("SocialPulseMedal deployed at:", address(medal));
        console2.log("Network chainId:", block.chainid);
        console2.log("Initial agent minter:", agent);
        console2.log("Paste this into .env -> SOCIAL_PULSE_MEDAL_ADDRESS");
    }
}
