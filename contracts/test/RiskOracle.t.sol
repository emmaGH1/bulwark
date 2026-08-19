// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {BulwarkBase} from "./BulwarkBase.t.sol";
import {RiskOracle} from "../src/RiskOracle.sol";
import {BulwarkVault} from "../src/BulwarkVault.sol";

contract RiskOracleTest is BulwarkBase {
    function _riskUpdate(uint8 score, uint64 ts, uint256 nonce)
        internal
        pure
        returns (RiskOracle.RiskUpdate memory)
    {
        return RiskOracle.RiskUpdate({
            score: score,
            timestamp: ts,
            evidenceHash: keccak256("evidence"),
            nonce: nonce
        });
    }

    // 6. updateScore accepts a valid signature from the agent.
    function test_updateScoreValidSignature() public {
        RiskOracle.RiskUpdate memory u = _riskUpdate(60, uint64(block.timestamp), 1);
        bytes memory sig = _signAgent(u);

        vm.expectEmit(true, true, false, true, address(oracle));
        emit RiskOracle.RiskDecision(60, u.evidenceHash, bytes32(uint256(0xB10B)), false, u.timestamp);
        oracle.updateScore(u, bytes32(uint256(0xB10B)), sig);

        assertEq(oracle.lastNonce(), 1);
        assertFalse(oracle.deRisked());
    }

    // 7a. wrong signer reverts.
    function test_updateScoreWrongSigner() public {
        RiskOracle.RiskUpdate memory u = _riskUpdate(60, uint64(block.timestamp), 1);
        bytes memory sig = _sign(u, 0xB0B); // not the agent

        vm.expectRevert("unauthorized");
        oracle.updateScore(u, bytes32(0), sig);
    }

    // 7b. tampered score reverts (signature no longer matches struct).
    function test_updateScoreTamperedScore() public {
        RiskOracle.RiskUpdate memory signed = _riskUpdate(60, uint64(block.timestamp), 1);
        bytes memory sig = _signAgent(signed);

        RiskOracle.RiskUpdate memory tampered = _riskUpdate(71, uint64(block.timestamp), 1);
        vm.expectRevert("unauthorized");
        oracle.updateScore(tampered, bytes32(0), sig);
    }

    // 7c. replayed nonce reverts.
    function test_updateScoreReplayNonce() public {
        RiskOracle.RiskUpdate memory u = _riskUpdate(60, uint64(block.timestamp), 1);
        bytes memory sig = _signAgent(u);
        oracle.updateScore(u, bytes32(0), sig);

        vm.expectRevert("replay");
        oracle.updateScore(u, bytes32(0), sig);
    }

    // 7d. stale timestamp reverts (too old, and too far in the future).
    function test_updateScoreStale() public {
        vm.warp(2 days);

        RiskOracle.RiskUpdate memory tooOld =
            _riskUpdate(60, uint64(block.timestamp - oracle.MAX_SCORE_AGE() - 1), 1);
        bytes memory sigOld = _signAgent(tooOld);
        vm.expectRevert("stale");
        oracle.updateScore(tooOld, bytes32(0), sigOld);

        RiskOracle.RiskUpdate memory future = _riskUpdate(60, uint64(block.timestamp + 1), 1);
        bytes memory sigFuture = _signAgent(future);
        vm.expectRevert("stale");
        oracle.updateScore(future, bytes32(0), sigFuture);
    }

    // 8. Hysteresis: 69 -> 71 -> 69 -> 71 within cooldown => exactly ONE de-risk.
    function test_hysteresisNoThrash() public {
        // Expect exactly one de-risk (rebalance(true)) call across the sequence.
        vm.expectCall(
            address(vault),
            abi.encodeWithSelector(BulwarkVault.rebalance.selector, true),
            1
        );

        _update(_riskUpdate(69, uint64(block.timestamp), 1)); // band: no action
        _update(_riskUpdate(71, uint64(block.timestamp), 2)); // de-risk (rebalance #1)
        _update(_riskUpdate(69, uint64(block.timestamp), 3)); // band: no action
        _update(_riskUpdate(71, uint64(block.timestamp), 4)); // already deRisked: no action

        assertTrue(oracle.deRisked());
    }

    // 9. Cooldown: right after a de-risk, a re-risk score reverts "cooldown".
    function test_cooldownBlocksReRisk() public {
        _update(_riskUpdate(71, uint64(block.timestamp), 1)); // de-risk now
        assertTrue(oracle.deRisked());

        RiskOracle.RiskUpdate memory u = _riskUpdate(49, uint64(block.timestamp), 2);
        bytes memory sig = _signAgent(u);
        vm.expectRevert("cooldown");
        oracle.updateScore(u, bytes32(0), sig);
    }

    // 10. Always-withdrawable: user can withdraw all assets after a de-risk event.
    function test_withdrawableAfterDeRisk() public {
        usdc.mint(alice, 1000e18);
        vm.startPrank(alice);
        usdc.approve(address(vault), 1000e18);
        uint256 shares = vault.deposit(1000e18, alice);
        vm.stopPrank();

        tbond.mint(address(vault), 100e18); // RWA exposure appears

        _update(_riskUpdate(71, uint64(block.timestamp), 1)); // de-risk
        assertTrue(oracle.deRisked());
        assertEq(tbond.balanceOf(address(vault)), 0);

        vm.startPrank(alice);
        uint256 withdrawn = vault.redeem(shares, alice, alice);
        vm.stopPrank();

        // Redeeming ALL shares returns full value minus 1 wei (ERC-4626 `+1`
        // inflation offset rounds down). Alice gets her principal plus the gain.
        assertEq(vault.balanceOf(alice), 0);
        assertEq(usdc.balanceOf(alice), withdrawn);
        assertApproxEqAbs(withdrawn, 1100e18, 1);
    }
}
