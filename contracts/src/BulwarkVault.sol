// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {MockERC20} from "./MockERC20.sol";

/// @notice ERC-4626 vault for Bulwark. Deposit asset is a stablecoin (MockERC20);
/// it also holds a "risky" tokenized RWA (MockERC20 "TBOND").
///
/// NOTE: ERC4626 already inherits ERC20 (the vault share token), so we only need
/// to initialize the ERC20 name/symbol via its constructor.
///
/// Pricing is synthetic 1:1 between `asset` and `riskyToken`. In production the
/// vault would swap at market price on a DEX instead of minting/burning 1:1.
contract BulwarkVault is ERC4626 {
    IERC20 public immutable riskyToken;

    address public riskOracle;
    bool private _riskOracleSet;
    bool private _bootstrapped;

    modifier onlyRiskOracle() {
        require(msg.sender == riskOracle, "not oracle");
        _;
    }

    constructor(IERC20 asset_, IERC20 riskyToken_, string memory name_, string memory symbol_)
        ERC4626(asset_)
        ERC20(name_, symbol_)
    {
        riskyToken = riskyToken_;
    }

    /// @notice The risk oracle may be set exactly once (by anyone, but first-set wins).
    function setRiskOracle(address oracle_) external {
        require(!_riskOracleSet, "oracle already set");
        _riskOracleSet = true;
        riskOracle = oracle_;
    }

    /// @notice One-time demo bootstrap: mint the risky exposure + stable reserve
    ///         into the vault and mint matching shares to the caller, so the
    ///         vault's initial "risk-on" state is properly backed
    ///         (totalAssets() == totalSupply()). Production would fund the vault
    ///         through real deposits instead of minting tokens 1:1.
    function bootstrap(uint256 riskyAmount, uint256 assetAmount) external {
        require(!_bootstrapped, "already bootstrapped");
        _bootstrapped = true;

        MockERC20(address(riskyToken)).mint(address(this), riskyAmount);
        MockERC20(asset()).mint(address(this), assetAmount);
        _mint(msg.sender, riskyAmount + assetAmount);
    }

    /// @dev Synthetic 1:1 pricing: total assets = stable balance + risky balance.
    function totalAssets() public view override returns (uint256) {
        return IERC20(asset()).balanceOf(address(this)) + riskyToken.balanceOf(address(this));
    }

    /// @dev Called only by the risk oracle to move the portfolio between
    ///      de-risked (100% stable) and re-risked (70% risky / 30% stable) states.
    function rebalance(bool deRisk) external onlyRiskOracle {
        uint256 riskyBalance = riskyToken.balanceOf(address(this));

        if (deRisk) {
            // Full de-risk: "sell" ALL riskyToken for stable at 1:1.
            if (riskyBalance > 0) {
                MockERC20(address(riskyToken)).burn(riskyBalance);
                MockERC20(asset()).mint(address(this), riskyBalance);
            }
        } else {
            // Re-risk: target riskyToken == 70% of totalAssets().
            uint256 target = (totalAssets() * 70) / 100;
            if (riskyBalance < target) {
                uint256 diff = target - riskyBalance;
                MockERC20(address(riskyToken)).mint(address(this), diff);
                MockERC20(asset()).burn(diff);
            } else if (riskyBalance > target) {
                uint256 diff = riskyBalance - target;
                MockERC20(address(riskyToken)).burn(diff);
                MockERC20(asset()).mint(address(this), diff);
            }
        }
    }
}
