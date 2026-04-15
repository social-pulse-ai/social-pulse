// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title  SocialPulseMedal — ERC-721 receipt NFT for every rotation
/// @author OKX Onchain OS Hackathon submission
/// @notice Minted once per accepted rotation by the Social-Pulse TEE agent.
///         Minimal ERC-721 (no external dependency) so the hackathon repo stays
///         self-contained. Metadata is a base64 data:application/json URI with
///         an inline SVG — the NFT is its own explorer card.
///
///         Deployed on X Layer (chainId 196) — zero gas, high throughput.
contract SocialPulseMedal {
    // --------------------------- ERC-721 core ---------------------------

    string public constant name = "Social-Pulse Medal";
    string public constant symbol = "SPULSE";

    mapping(uint256 => address) private _owners;
    mapping(address => uint256) private _balances;
    mapping(uint256 => address) private _tokenApprovals;
    mapping(address => mapping(address => bool)) private _operatorApprovals;

    struct MedalData {
        uint64  mintedAt;
        address mintedTo;
        bytes6  direction;        // "RISK  " | "HEDGE "
        uint8   sentimentScore;   // 0-100
        bytes32 batchTxHash;      // Arbitrum rotation tx this medal commemorates
    }
    mapping(uint256 => MedalData) public medalOf;

    uint256 public nextTokenId = 1;
    address public immutable deployer;
    /// @notice Only the agent set by the deployer can mint. Updatable by deployer.
    address public agent;

    // --------------------------- Events ---------------------------

    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);
    event Approval(address indexed owner, address indexed approved, uint256 indexed tokenId);
    event ApprovalForAll(address indexed owner, address indexed operator, bool approved);
    event AgentUpdated(address indexed previous, address indexed current);
    event MedalMinted(uint256 indexed tokenId, address indexed to, bytes6 direction, uint8 sentimentScore);

    // --------------------------- Errors ---------------------------

    error NotAgent();
    error NotDeployer();
    error NotOwnerOrApproved();
    error InvalidRecipient();
    error UnknownToken();
    error SoulboundTransfer();

    // --------------------------- Construction ---------------------------

    constructor(address initialAgent) {
        deployer = msg.sender;
        agent = initialAgent;
        emit AgentUpdated(address(0), initialAgent);
    }

    function setAgent(address next) external {
        if (msg.sender != deployer) revert NotDeployer();
        address prev = agent;
        agent = next;
        emit AgentUpdated(prev, next);
    }

    // --------------------------- Mint ---------------------------

    /// @notice Mint a receipt medal for a rotation. Only the configured agent may call.
    /// @param to              final owner (the rotated EOA)
    /// @param direction       packed tag, expected "RISK  " or "HEDGE "
    /// @param sentimentScore  0-100 snapshot score at mint time
    /// @param batchTxHash     Arbitrum rotation tx the medal commemorates
    function mint(
        address to,
        bytes6 direction,
        uint8 sentimentScore,
        bytes32 batchTxHash
    ) external returns (uint256 tokenId) {
        if (msg.sender != agent) revert NotAgent();
        if (to == address(0)) revert InvalidRecipient();

        tokenId = nextTokenId++;
        _owners[tokenId] = to;
        _balances[to] += 1;
        medalOf[tokenId] = MedalData({
            mintedAt:       uint64(block.timestamp),
            mintedTo:       to,
            direction:      direction,
            sentimentScore: sentimentScore,
            batchTxHash:    batchTxHash
        });
        emit Transfer(address(0), to, tokenId);
        emit MedalMinted(tokenId, to, direction, sentimentScore);
    }

    // --------------------------- ERC-721 transfers ---------------------------
    // Medals are intentionally SOULBOUND — they represent an on-chain receipt of an
    // autonomous decision on behalf of `to`. Third-party transfer is disallowed.
    // Minting (from == address(0)) is the only path to a new owner.

    function balanceOf(address owner) external view returns (uint256) {
        if (owner == address(0)) revert InvalidRecipient();
        return _balances[owner];
    }

    function ownerOf(uint256 tokenId) public view returns (address owner) {
        owner = _owners[tokenId];
        if (owner == address(0)) revert UnknownToken();
    }

    function approve(address, uint256) external pure {
        revert SoulboundTransfer();
    }

    function getApproved(uint256 tokenId) external view returns (address) {
        ownerOf(tokenId);
        return address(0);
    }

    function setApprovalForAll(address, bool) external pure {
        revert SoulboundTransfer();
    }

    function isApprovedForAll(address, address) external pure returns (bool) {
        return false;
    }

    function transferFrom(address, address, uint256) external pure {
        revert SoulboundTransfer();
    }

    function safeTransferFrom(address, address, uint256) external pure {
        revert SoulboundTransfer();
    }

    function safeTransferFrom(address, address, uint256, bytes calldata) external pure {
        revert SoulboundTransfer();
    }

    // --------------------------- Metadata ---------------------------

    function tokenURI(uint256 tokenId) external view returns (string memory) {
        MedalData memory m = medalOf[tokenId];
        if (m.mintedAt == 0) revert UnknownToken();
        string memory dir = _trimBytes6(m.direction);
        string memory svg = _svg(tokenId, dir, m.sentimentScore);
        string memory json = string.concat(
            '{"name":"Social-Pulse Medal #', _uint(tokenId),
            '","description":"On-chain receipt of an autonomous sentiment-driven rotation.",',
            '"attributes":[',
              '{"trait_type":"Direction","value":"', dir, '"},',
              '{"trait_type":"Sentiment","value":', _uint(m.sentimentScore), '}',
            '],',
            '"image":"data:image/svg+xml;base64,', _b64(bytes(svg)), '"}'
        );
        return string.concat("data:application/json;base64,", _b64(bytes(json)));
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        // ERC-165, ERC-721, ERC-721Metadata
        return id == 0x01ffc9a7 || id == 0x80ac58cd || id == 0x5b5e139f;
    }

    // --------------------------- Internal helpers ---------------------------

    function _trimBytes6(bytes6 b) internal pure returns (string memory) {
        uint256 len;
        for (len = 0; len < 6; len++) {
            if (b[len] == 0x00 || b[len] == 0x20) break;
        }
        bytes memory out = new bytes(len);
        for (uint256 i = 0; i < len; i++) out[i] = b[i];
        return string(out);
    }

    function _svg(uint256 id, string memory dir, uint8 score) internal pure returns (string memory) {
        string memory hue = keccak256(abi.encodePacked(id)) > bytes32(uint256(1) << 255)
            ? "#ff6b6b"
            : "#51cf66";
        return string.concat(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 350 350">',
            '<rect width="350" height="350" fill="#0b1220"/>',
            '<circle cx="175" cy="140" r="90" fill="', hue, '" opacity="0.3"/>',
            '<text x="175" y="155" font-family="monospace" font-size="46" fill="white" text-anchor="middle">', dir, '</text>',
            '<text x="175" y="260" font-family="monospace" font-size="18" fill="#94a3b8" text-anchor="middle">Social-Pulse</text>',
            '<text x="175" y="290" font-family="monospace" font-size="14" fill="#94a3b8" text-anchor="middle">Score ', _uint(score), '  #', _uint(id), '</text>',
            '</svg>'
        );
    }

    function _uint(uint256 v) internal pure returns (string memory) {
        if (v == 0) return "0";
        uint256 n = v; uint256 len;
        while (n != 0) { len++; n /= 10; }
        bytes memory buf = new bytes(len);
        while (v != 0) { buf[--len] = bytes1(uint8(48 + v % 10)); v /= 10; }
        return string(buf);
    }

    // Minimal base64 (adapted from OpenZeppelin, MIT).
    function _b64(bytes memory data) internal pure returns (string memory) {
        if (data.length == 0) return "";
        string memory TABLE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        uint256 encLen = 4 * ((data.length + 2) / 3);
        string memory result = new string(encLen);
        assembly {
            let tablePtr := add(TABLE, 1)
            let resultPtr := add(result, 32)
            for {
                let dataPtr := data
                let endPtr := add(dataPtr, mload(data))
            } lt(dataPtr, endPtr) {} {
                dataPtr := add(dataPtr, 3)
                let input := mload(dataPtr)
                mstore8(resultPtr, mload(add(tablePtr, and(shr(18, input), 0x3F))))
                resultPtr := add(resultPtr, 1)
                mstore8(resultPtr, mload(add(tablePtr, and(shr(12, input), 0x3F))))
                resultPtr := add(resultPtr, 1)
                mstore8(resultPtr, mload(add(tablePtr, and(shr(6, input), 0x3F))))
                resultPtr := add(resultPtr, 1)
                mstore8(resultPtr, mload(add(tablePtr, and(input, 0x3F))))
                resultPtr := add(resultPtr, 1)
            }
            switch mod(mload(data), 3)
            case 1 { mstore(sub(resultPtr, 2), shl(240, 0x3d3d)) }
            case 2 { mstore(sub(resultPtr, 1), shl(248, 0x3d)) }
        }
        return result;
    }
}
