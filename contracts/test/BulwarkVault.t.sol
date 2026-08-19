// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {BulwarkBase} from "./BulwarkBase.t.sol";
import {BulwarkVault} from "../src/BulwarkVault.sol";

contract BulwarkVaultTest is BulwarkBase {
    // 1. Deposit/withdraw round-trip returns correct shares and assets.
    function test_depositWithdrawRoundTrip() public {
        uint256 amount = 1000e18;
        usdc.mint(alice, amount);

        vm.startPrank(alice);
        usdc.approve(address(vault), amount);
        uint256 shares = vault.deposit(amount, alice);
        // Empty vault => 1:1 shares.
        assertEq(shares, amount);
        uint256 assetsOut = vault.redeem(shares, alice, alice);
        vm.stopPrank();

        assertEq(assetsOut, amount);
        assertEq(usdc.balanceOf(alice), amount);
        assertEq(vault.balanceOf(alice), 0);
    }

    // 2. totalAssets() includes the riskyToken balance.
    function test_totalAssetsIncludesRisky() public {
        assertEq(vault.totalAssets(), 0);

        tbond.mint(address(vault), 100e18);
        assertEq(vault.totalAssets(), 100e18);

        usdc.mint(address(vault), 50e18);
        assertEq(vault.totalAssets(), 150e18);
    }

    // 3. rebalance(true) moves ALL riskyToken -> asset.
    function test_rebalanceDerisk() public {
        tbond.mint(address(vault), 100e18);
        usdc.mint(address(vault), 50e18);

        vm.prank(address(oracle));
        vault.rebalance(true);

        assertEq(tbond.balanceOf(address(vault)), 0);
        assertEq(usdc.balanceOf(address(vault)), 150e18);
        assertEq(vault.totalAssets(), 150e18);
    }

    // 4a. rebalance(false) mints risky up to 70% of totalAssets().
    function test_rebalanceReriskMintBranch() public {
        usdc.mint(address(vault), 100e18); // no risky yet

        vm.prank(address(oracle));
        vault.rebalance(false);

        assertEq(tbond.balanceOf(address(vault)), 70e18);
        assertEq(usdc.balanceOf(address(vault)), 30e18);
        assertEq(vault.totalAssets(), 100e18);
    }

    // 4b. rebalance(false) burns risky down to 70% of totalAssets().
    function test_rebalanceReriskBurnBranch() public {
        tbond.mint(address(vault), 90e18);
        usdc.mint(address(vault), 10e18); // risky is 90%, above target

        vm.prank(address(oracle));
        vault.rebalance(false);

        assertEq(tbond.balanceOf(address(vault)), 70e18);
        assertEq(usdc.balanceOf(address(vault)), 30e18);
        assertEq(vault.totalAssets(), 100e18);
    }

    // 5. rebalance reverts when called by a non-oracle.
    function test_rebalanceOnlyOracle() public {
        vm.expectRevert("not oracle");
        vault.rebalance(true);

        vm.prank(alice);
        vm.expectRevert("not oracle");
        vault.rebalance(false);
    }

    // 6. bootstrap seeds the vault and mints matching shares to the caller.
    function test_bootstrapSeedsShares() public {
        uint256 riskyAmount = 100e18;
        uint256 assetAmount = 50e18;

        vault.bootstrap(riskyAmount, assetAmount);

        assertEq(vault.totalAssets(), riskyAmount + assetAmount);
        assertEq(vault.totalSupply(), riskyAmount + assetAmount);
        assertEq(vault.balanceOf(address(this)), riskyAmount + assetAmount);
        assertEq(tbond.balanceOf(address(vault)), riskyAmount);
        assertEq(usdc.balanceOf(address(vault)), assetAmount);
    }

    // 7. bootstrap is one-time only.
    function test_bootstrapOnlyOnce() public {
        vault.bootstrap(10e18, 10e18);

        vm.expectRevert("already bootstrapped");
        vault.bootstrap(1e18, 1e18);
    }

    // 8. After bootstrap, an oracle-driven rebalance(true) de-risks cleanly.
    function test_bootstrapThenDerisk() public {
        uint256 riskyAmount = 100e18;
        uint256 assetAmount = 50e18;
        vault.bootstrap(riskyAmount, assetAmount);
        uint256 sharesBefore = vault.totalSupply();

        vm.prank(address(oracle));
        vault.rebalance(true);

        assertEq(tbond.balanceOf(address(vault)), 0);
        assertEq(usdc.balanceOf(address(vault)), riskyAmount + assetAmount);
        assertEq(vault.totalAssets(), riskyAmount + assetAmount);
        assertEq(vault.totalSupply(), sharesBefore);
    }

    // 9. After bootstrap + de-risk, the seed owner can withdraw their full value.
    function test_bootstrapThenWithdrawFullValue() public {
        uint256 riskyAmount = 100e18;
        uint256 assetAmount = 50e18;
        vault.bootstrap(riskyAmount, assetAmount);

        vm.prank(address(oracle));
        vault.rebalance(true);

        uint256 shares = vault.balanceOf(address(this));
        uint256 withdrawn = vault.redeem(shares, address(this), address(this));

        assertEq(vault.balanceOf(address(this)), 0);
        assertApproxEqAbs(withdrawn, riskyAmount + assetAmount, 1);
    }
}
