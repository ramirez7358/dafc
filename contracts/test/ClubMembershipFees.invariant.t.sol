// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {Test} from "forge-std/Test.sol";
import {MembershipFeesFixture} from "./ClubMembershipFees.t.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {MockToken} from "../src/mocks/MockToken.sol";

contract FeesHandler is Test {
    ClubRegistry public registry;
    ClubTreasury public treasury;
    MockToken public token;
    uint256 public collected;
    uint256 public donations;

    constructor(ClubRegistry r, ClubTreasury t, MockToken tok) {
        registry = r;
        treasury = t;
        token = tok;
    }

    function approve(uint8 seed) external {
        address account = address(uint160(4 + seed % 6));
        if (registry.isMember(account) || registry.admissionApproved(account)) return;
        vm.prank(address(2));
        registry.approveAdmission(account);
    }

    function pay(uint8 seed) external {
        address account = address(uint160(4 + seed % 6));
        token.mint(account, 10e6);
        vm.startPrank(account);
        token.approve(address(treasury), 10e6);
        (uint256 period,,) = registry.currentPeriod();
        if (!registry.isMember(account) && !registry.admissionApproved(account)) {
            vm.expectRevert(ClubRegistry.AdmissionApprovalRequired.selector);
            registry.payMonthlyFee();
        } else if (registry.isMember(account) && registry.paidPeriod(account) == period) {
            vm.expectRevert(ClubRegistry.PeriodAlreadyPaid.selector);
            registry.payMonthlyFee();
        } else {
            registry.payMonthlyFee();
            collected += 10e6;
        }
        vm.stopPrank();
    }

    function donate(uint32 seed) external {
        uint256 value = uint256(seed) + 1;
        token.mint(address(this), value);
        token.approve(address(treasury), value);
        treasury.deposit(value);
        donations += value;
    }

    function advance(uint32 seed) external {
        vm.warp(block.timestamp + uint256(seed % 60 days));
    }
}

contract ClubMembershipFeesInvariantTest is MembershipFeesFixture {
    FeesHandler handler;

    function setUp() public override {
        super.setUp();
        handler = new FeesHandler(r, t, token);
        targetContract(address(handler));
    }

    function invariantConservationAndEligibleCount() public view {
        assertEq(t.accountedFunds(), handler.collected() + handler.donations());
        assertEq(token.balanceOf(address(t)), t.accountedFunds());
        assertEq(t.freeFunds(), t.accountedFunds());
        assertEq(t.totalReserved(), 0);
        assertEq(token.balanceOf(address(r)), 0);
        uint256 eligible;
        for (uint256 i = 1; i <= 9; ++i) {
            address account = address(uint160(i));
            if (r.isCurrent(account)) ++eligible;
            assertEq(
                r.isEligibleAt(account, r.membershipRevision(), block.timestamp),
                r.isCurrent(account)
            );
            assertLe(r.membershipGeneration(account), 1);
            if (r.isMember(account)) assertFalse(r.admissionApproved(account));
        }
        assertEq(r.eligibleCountAt(r.membershipRevision(), block.timestamp), eligible);
    }
}
