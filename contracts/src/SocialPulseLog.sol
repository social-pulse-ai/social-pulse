// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title  SocialPulseLog — immutable decision ledger for Social-Pulse
/// @author OKX Onchain OS Hackathon submission
/// @notice Every autonomous rotation performed by the Social-Pulse agent writes one
///         Entry describing the sentiment signal that drove the decision, the sybil
///         flags (if any), the direction, the linked Arbitrum batch tx hash, and the
///         medal tokenId minted on SocialPulseMedal.
///
///         Deployed on X Layer (chainId 196) — zero gas, permanent proof.
contract SocialPulseLog {
    // --------------------------- Types ---------------------------

    /// @dev direction of the rotation. HOLD entries are written when the sybil
    ///      sentinel rejects a would-be rotation so the defensive case is auditable.
    enum Direction {
        HOLD,
        GO_RISK,
        GO_HEDGE
    }

    struct Entry {
        uint64    timestamp;        // block.timestamp when logged
        address   owner;            // the asset holder (EOA being rotated)
        address   agent;            // msg.sender — the TEE Agentic Wallet
        Direction direction;
        uint8     sentimentScore;   // 0-100, composed score that triggered the decision
        uint8     sybilFlags;       // bitmask: bit0=velocityAnomaly, bit1=clusterBot, bit2=smartMoneyDivergence
        uint256   usdAmount;        // USDC notional touched (6 decimals); 0 on HOLD
        bytes32   batchTxHash;      // Arbitrum Type-4 (or Multicall) tx hash; 0 on HOLD
        uint256   medalTokenId;     // SocialPulseMedal tokenId; 0 on HOLD
        string    reason;           // ≤200 chars, e.g. "sentiment 82, smart-money +$3.2M, dwell 180s"
    }

    // --------------------------- Storage -------------------------

    Entry[] private _entries;
    mapping(address => uint256[]) private _ownerIndex;
    /// @notice owner -> authorized agent wallet (only one at a time)
    mapping(address => address) public authorizedAgent;

    // --------------------------- Events --------------------------

    event AgentAuthorized(address indexed owner, address indexed agent);
    event AgentRevoked(address indexed owner, address indexed previousAgent);
    event Logged(
        uint256   indexed id,
        address   indexed owner,
        address   indexed agent,
        Direction direction,
        uint8     sentimentScore,
        uint8     sybilFlags
    );

    // --------------------------- Errors --------------------------

    error NotAuthorized();
    error ReasonTooLong();
    error NoAgent();
    error InvalidScore();

    // --------------------------- Modifiers -----------------------

    modifier onlyAuthorized(address owner) {
        if (msg.sender != authorizedAgent[owner] && msg.sender != owner) {
            revert NotAuthorized();
        }
        _;
    }

    // --------------------------- Agent management ----------------

    function authorizeAgent(address agent) external {
        authorizedAgent[msg.sender] = agent;
        emit AgentAuthorized(msg.sender, agent);
    }

    function revokeAgent() external {
        address prev = authorizedAgent[msg.sender];
        if (prev == address(0)) revert NoAgent();
        delete authorizedAgent[msg.sender];
        emit AgentRevoked(msg.sender, prev);
    }

    // --------------------------- Log write -----------------------

    /// @notice Append one decision entry. Only the owner or their authorized agent may call.
    function logDecision(
        address   owner,
        Direction direction,
        uint8     sentimentScore,
        uint8     sybilFlags,
        uint256   usdAmount,
        bytes32   batchTxHash,
        uint256   medalTokenId,
        string calldata reason
    ) external onlyAuthorized(owner) returns (uint256 id) {
        if (sentimentScore > 100) revert InvalidScore();
        if (bytes(reason).length > 200) revert ReasonTooLong();

        _entries.push(
            Entry({
                timestamp:      uint64(block.timestamp),
                owner:          owner,
                agent:          msg.sender,
                direction:      direction,
                sentimentScore: sentimentScore,
                sybilFlags:     sybilFlags,
                usdAmount:      usdAmount,
                batchTxHash:    batchTxHash,
                medalTokenId:   medalTokenId,
                reason:         reason
            })
        );
        id = _entries.length - 1;
        _ownerIndex[owner].push(id);
        emit Logged(id, owner, msg.sender, direction, sentimentScore, sybilFlags);
    }

    // --------------------------- Views ---------------------------

    function entryCount() external view returns (uint256) {
        return _entries.length;
    }

    function entry(uint256 id) external view returns (Entry memory) {
        return _entries[id];
    }

    function entriesFor(address owner) external view returns (uint256[] memory) {
        return _ownerIndex[owner];
    }

    /// @notice Return the most recent `n` entries (newest first).
    function recent(uint256 n) external view returns (Entry[] memory out) {
        uint256 total = _entries.length;
        uint256 take = n > total ? total : n;
        out = new Entry[](take);
        for (uint256 i = 0; i < take; i++) {
            out[i] = _entries[total - 1 - i];
        }
    }
}
