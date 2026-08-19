// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {BulwarkVault} from "./BulwarkVault.sol";

/// @notice The AI agent signs a risk score off-chain; this contract authenticates
/// the signature, enforces hysteresis bands, and triggers vault rebalancing.
contract RiskOracle is EIP712 {
    using ECDSA for bytes32;

    uint8 public constant DE_RISK_THRESHOLD = 70;
    uint8 public constant RE_RISK_THRESHOLD = 50;
    uint256 public constant COOLDOWN = 1 days;
    uint256 public constant MAX_SCORE_AGE = 1 hours;

    bytes32 public constant RISK_UPDATE_TYPEHASH =
        keccak256("RiskUpdate(uint8 score,uint64 timestamp,bytes32 evidenceHash,uint256 nonce)");

    struct RiskUpdate {
        uint8 score;
        uint64 timestamp;
        bytes32 evidenceHash;
        uint256 nonce;
    }

    event RiskDecision(
        uint8 indexed score,
        bytes32 indexed evidenceHash,
        bytes32 blobVersionedHash,
        bool deRisked,
        uint64 timestamp
    );

    address public immutable vault;
    address public immutable agent;
    uint256 public immutable chainId;
    bool public deRisked;
    uint256 public lastRebalanceAt;
    uint256 public lastNonce;

    constructor(address vault_, address agent_, uint256 chainId_) EIP712("BulwarkRiskOracle", "1") {
        vault = vault_;
        agent = agent_;
        chainId = chainId_; // recorded for off-chain signing context; EIP-712 uses block.chainid
    }

    /// @dev Cooldown only applies after the first rebalance: `lastRebalanceAt`
    ///      starts at 0, so the very first decision must always be allowed through.
    function _checkCooldown() private view {
        if (lastRebalanceAt != 0) {
            require(block.timestamp >= lastRebalanceAt + COOLDOWN, "cooldown");
        }
    }

    /// @dev Public digest helper so the agent (and tests) can compute the exact
    ///      EIP-712 digest that must be signed.
    function hashRiskUpdate(RiskUpdate calldata u) public view returns (bytes32) {
        return _hashTypedDataV4(
            keccak256(abi.encode(RISK_UPDATE_TYPEHASH, u.score, u.timestamp, u.evidenceHash, u.nonce))
        );
    }

    function updateScore(RiskUpdate calldata u, bytes32 blobVersionedHash, bytes calldata signature) external {
        address signer = hashRiskUpdate(u).recover(signature);
        require(signer == agent, "unauthorized");

        require(u.timestamp <= block.timestamp && block.timestamp - u.timestamp <= MAX_SCORE_AGE, "stale");

        require(u.nonce > lastNonce, "replay");
        lastNonce = u.nonce;

        if (u.score >= DE_RISK_THRESHOLD && !deRisked) {
            _checkCooldown();
            deRisked = true;
            lastRebalanceAt = block.timestamp;
            BulwarkVault(vault).rebalance(true);
            emit RiskDecision(u.score, u.evidenceHash, blobVersionedHash, true, u.timestamp);
        } else if (u.score < RE_RISK_THRESHOLD && deRisked) {
            _checkCooldown();
            deRisked = false;
            lastRebalanceAt = block.timestamp;
            BulwarkVault(vault).rebalance(false);
            emit RiskDecision(u.score, u.evidenceHash, blobVersionedHash, false, u.timestamp);
        } else {
            // Inside the hysteresis band (or already in the requested state): no action.
            emit RiskDecision(u.score, u.evidenceHash, blobVersionedHash, deRisked, u.timestamp);
        }
    }
}
