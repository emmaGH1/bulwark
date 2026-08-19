// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {MockERC20} from "../src/MockERC20.sol";
import {BulwarkVault} from "../src/BulwarkVault.sol";
import {RiskOracle} from "../src/RiskOracle.sol";

/// @dev Shared fixture + EIP-712 signing helper for all Bulwark tests.
abstract contract BulwarkBase is Test {
    MockERC20 internal usdc;
    MockERC20 internal tbond;
    BulwarkVault internal vault;
    RiskOracle internal oracle;

    uint256 internal constant AGENT_KEY = 0xA11CE;
    address internal agent;
    address internal alice;

    function setUp() public virtual {
        usdc = new MockERC20("USD Coin", "USDC");
        tbond = new MockERC20("Tokenized Bond", "TBOND");
        vault = new BulwarkVault(IERC20(address(usdc)), IERC20(address(tbond)), "Bulwark Vault Share", "bVLT");
        agent = vm.addr(AGENT_KEY);
        oracle = new RiskOracle(address(vault), agent, block.chainid);
        vault.setRiskOracle(address(oracle));
        alice = makeAddr("alice");
    }

    function _sign(RiskOracle.RiskUpdate memory u, uint256 key) internal view returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, oracle.hashRiskUpdate(u));
        return abi.encodePacked(r, s, v);
    }

    function _signAgent(RiskOracle.RiskUpdate memory u) internal view returns (bytes memory) {
        return _sign(u, AGENT_KEY);
    }

    function _update(RiskOracle.RiskUpdate memory u) internal {
        oracle.updateScore(u, bytes32(uint256(0xB10B)), _signAgent(u));
    }
}
