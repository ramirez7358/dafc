// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {ClubVoting} from "../src/ClubVoting.sol";
import {AdversarialToken} from "./ClubTreasury.t.sol";
import {CalendarMonth} from "../src/libraries/CalendarMonth.sol";

contract MembershipFeesFixture is Test {
    ClubGovernance g;
    ClubRegistry r;
    ClubTreasury t;
    ClubVoting v;
    AdversarialToken token;
    address constant ALICE = address(4);
    uint256 constant FEE = 10e6;
    bytes32 constant CAT = keccak256("Cancha");
    // 2026-11-01 and 2026-12-01 UTC.
    uint256 constant NOV = 1793491200;
    uint256 constant DEC = 1796083200;

    function setUp() public virtual {
        vm.warp(NOV);
        g = new ClubGovernance([address(1), address(2), address(3)]);
        r = g.registry();
        token = new AdversarialToken();
        t = new ClubTreasury(address(g), token);
        v = new ClubVoting(address(g));
        vm.prank(address(1));
        enact(g.proposeLinkTreasury(address(t), address(token)));
        vm.prank(address(1));
        enact(g.proposeLinkVoting(address(v)));
        vm.prank(address(1));
        enact(g.proposeEnableMonthlyFees(FEE));
        for (uint256 i = 1; i <= 6; ++i) {
            token.mint(address(uint160(i)), 1000e6);
            vm.prank(address(uint160(i)));
            token.approve(address(t), type(uint256).max);
        }
    }

    function enact(bytes32 id) internal {
        vm.prank(address(1));
        g.approve(id);
        vm.prank(address(2));
        g.approve(id);
        g.execute(id);
    }

    function approveAdmission(address who) internal {
        vm.prank(address(2));
        r.approveAdmission(who);
    }

    function pay(address who) internal {
        if (!r.isMember(who) && !r.admissionApproved(who)) approveAdmission(who);
        vm.prank(who);
        r.payMonthlyFee();
    }

    function open() internal returns (uint256 id) {
        id = v.nextConsultationId();
        vm.prank(address(1));
        enact(g.proposeOpenConsultation("Consulta", "https://example.test/a", keccak256("a"), 14));
    }
}

contract ClubMembershipFeesTest is MembershipFeesFixture {
    function testOnlySecretaryCanApproveAdmissionAndPaymentConsumesIt() public {
        vm.expectRevert(ClubRegistry.AdmissionApprovalRequired.selector);
        vm.prank(ALICE);
        r.payMonthlyFee();
        for (uint256 i = 1; i <= 4; ++i) {
            if (i == 2) continue;
            vm.expectRevert(ClubRegistry.OnlySecretary.selector);
            vm.prank(address(uint160(i)));
            r.approveAdmission(ALICE);
        }
        approveAdmission(ALICE);
        assertTrue(r.admissionApproved(ALICE));
        assertFalse(r.isMember(ALICE));
        assertEq(t.accountedFunds(), 0);
        pay(ALICE);
        assertFalse(r.admissionApproved(ALICE));

        vm.prank(address(1));
        enact(g.proposeRemoveMember(ALICE));
        vm.expectRevert(ClubRegistry.AdmissionApprovalRequired.selector);
        vm.prank(ALICE);
        r.payMonthlyFee();
    }

    function testSecretaryAuthorityFollowsCouncilSeat() public {
        pay(ALICE);
        vm.prank(address(1));
        enact(g.proposeReplaceCouncil(address(2), ALICE));
        assertEq(r.secretary(), ALICE);
        vm.expectRevert(ClubRegistry.OnlySecretary.selector);
        vm.prank(address(2));
        r.approveAdmission(address(5));
        vm.prank(ALICE);
        r.approveAdmission(address(5));
        assertTrue(r.admissionApproved(address(5)));
    }

    function testApprovedAdmissionAndAccounting() public {
        pay(ALICE);
        assertTrue(r.isMember(ALICE));
        assertTrue(r.isCurrent(ALICE));
        assertEq(r.membershipGeneration(ALICE), 1);
        assertEq(r.paidUntil(ALICE), DEC);
        assertEq(token.balanceOf(address(r)), 0);
        assertEq(token.balanceOf(address(t)), FEE);
        assertEq(t.accountedFunds(), FEE);
        assertEq(t.freeFunds(), FEE);
        assertEq(t.totalReserved(), 0);
        assertEq(t.externalSurplus(), 0);
        assertEq(r.eligibleCountAt(r.membershipRevision(), NOV), 4);
        vm.expectRevert(ClubRegistry.PeriodAlreadyPaid.selector);
        vm.prank(ALICE);
        r.payMonthlyFee();
        vm.prank(address(1));
        vm.expectRevert(ClubRegistry.MonthlyFeesRequired.selector);
        g.proposeAddMember(address(5));
        vm.prank(address(g));
        vm.expectRevert(ClubRegistry.MonthlyFeesRequired.selector);
        r.addMember(address(5));
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.InvalidMember.selector);
        g.proposeEnableMonthlyFees(FEE);
    }

    function testGraceAndArrearsExactBoundariesAndRecovery() public {
        pay(ALICE);
        vm.warp(DEC - 1);
        assertEq(r.membershipStatus(ALICE), 1);
        vm.warp(DEC);
        assertEq(r.membershipStatus(ALICE), 2);
        vm.warp(DEC + 10 days - 1);
        assertTrue(r.isCurrent(ALICE));
        vm.warp(DEC + 10 days);
        assertEq(r.membershipStatus(ALICE), 3);
        assertTrue(r.isMember(ALICE));
        pay(ALICE);
        assertEq(r.membershipStatus(ALICE), 1);
        assertEq(r.membershipGeneration(ALICE), 1);
        assertEq(t.accountedFunds(), 2 * FEE);
    }

    function testSnapshotCannotBeChangedByLaterPaymentsOrArrears() public {
        pay(ALICE);
        vm.warp(DEC + 9 days);
        uint256 id = open();
        assertEq(v.getConsultation(id).electorate, 4);
        vm.warp(DEC + 10 days);
        assertFalse(r.isCurrent(ALICE));
        pay(address(5));
        pay(ALICE);
        assertTrue(v.isEligible(id, ALICE));
        assertFalse(v.isEligible(id, address(5)));
        vm.prank(ALICE);
        v.vote(id, 1);
        vm.prank(ALICE);
        vm.expectRevert(ClubVoting.AlreadyVoted.selector);
        v.vote(id, 2);
        // Only renewed council members and wallets 4,5 enter the next electorate.
        pay(address(1));
        pay(address(2));
        vm.warp(DEC + 11 days);
        uint256 newer = open();
        assertEq(v.getConsultation(newer).electorate, 4);
        assertFalse(v.isEligible(newer, address(3)));
        assertEq(v.getConsultation(id).electorate, 4);
    }

    function testMoraBlocksCouncilAndPaymentButFeeWorksDuringPause() public {
        pay(ALICE);
        vm.prank(address(1));
        enact(g.proposeCreateCategory(CAT));
        vm.prank(address(1));
        enact(g.proposeAllocateBudget(CAT, FEE));
        vm.prank(address(1));
        enact(g.proposeGrantDelegate(ALICE, CAT, FEE, DEC + 30 days));
        vm.warp(DEC + 10 days);
        vm.prank(ALICE);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        t.pay(CAT, address(99), 1);
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.MembershipOverdue.selector);
        g.proposeSetThreshold(3);
        pay(address(1));
        pay(address(2));
        vm.prank(address(1));
        enact(g.proposeSetTreasuryPaused(true));
        pay(ALICE);
        assertTrue(t.isDelegate(ALICE, CAT));
        vm.prank(ALICE);
        vm.expectRevert(ClubTreasury.TreasuryPaused.selector);
        t.pay(CAT, address(99), 1);
        vm.prank(address(1));
        enact(g.proposeSetTreasuryPaused(false));
        vm.prank(ALICE);
        t.pay(CAT, address(99), 1);
        assertEq(t.totalReserved(), FEE - 1);
    }

    function testAlreadyApprovedOperationRevalidatesCouncilDues() public {
        vm.warp(DEC + 9 days);
        vm.prank(address(1));
        bytes32 op = g.proposeCreateCategory(CAT);
        vm.prank(address(1));
        g.approve(op);
        vm.prank(address(2));
        g.approve(op);
        vm.warp(DEC + 10 days);
        vm.expectRevert(ClubGovernance.MembershipOverdue.selector);
        g.execute(op);
        assertFalse(g.getOperation(op).executed);
        pay(address(1));
        pay(address(2));
        g.execute(op);
        assertTrue(t.categoryExists(CAT));
    }

    function testRemovalAndPaidReentryNeverRestoreDelegations() public {
        pay(ALICE);
        vm.prank(address(1));
        enact(g.proposeCreateCategory(CAT));
        vm.prank(address(1));
        enact(g.proposeGrantDelegate(ALICE, CAT, FEE, DEC + 30 days));
        uint256 id = open();
        vm.prank(address(1));
        enact(g.proposeRemoveMember(ALICE));
        pay(ALICE);
        assertEq(r.membershipGeneration(ALICE), 3);
        assertFalse(t.isDelegate(ALICE, CAT));
        assertTrue(v.isEligible(id, ALICE));
        assertEq(r.eligibleCountAt(r.membershipRevision(), NOV), 4);
    }

    function testTransferFailuresRollBackAllMembershipAndAccounting() public {
        approveAdmission(ALICE);
        for (uint256 mode = 1; mode <= 4; ++mode) {
            token.setMode(mode);
            uint256 rev = r.membershipRevision();
            vm.prank(ALICE);
            vm.expectRevert();
            r.payMonthlyFee();
            assertFalse(r.isMember(ALICE));
            assertEq(r.membershipRevision(), rev);
            assertTrue(r.admissionApproved(ALICE));
            assertEq(r.membershipGeneration(ALICE), 0);
            assertEq(t.accountedFunds(), 0);
            assertEq(token.balanceOf(address(t)), 0);
            assertEq(token.balanceOf(ALICE), 1000e6);
        }
    }

    function testInsufficientAllowanceAndBalanceAndUnauthorizedCollection() public {
        approveAdmission(ALICE);
        approveAdmission(address(99));
        vm.prank(ALICE);
        token.approve(address(t), 0);
        vm.prank(ALICE);
        vm.expectRevert();
        r.payMonthlyFee();
        assertFalse(r.isMember(ALICE));
        vm.prank(address(99));
        token.approve(address(t), FEE);
        vm.prank(address(99));
        vm.expectRevert();
        r.payMonthlyFee();
        vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
        t.collectMembershipFee(ALICE, FEE);
    }

    function testDonationsNeverRenewAndArrearsDoNotAccumulate() public {
        vm.prank(ALICE);
        t.deposit(FEE);
        assertFalse(r.isMember(ALICE));
        pay(ALICE);
        vm.warp(DEC + 400 days);
        pay(ALICE);
        assertEq(t.accountedFunds(), 3 * FEE);
        assertTrue(r.isCurrent(ALICE));
    }

    function testConsultationBeforeActivationRetainsLegacyElectorate() public {
        ClubGovernance legacy = new ClubGovernance([address(1), address(2), address(3)]);
        ClubRegistry oldRegistry = legacy.registry();
        ClubVoting oldVoting = new ClubVoting(address(legacy));
        ClubTreasury vault = new ClubTreasury(address(legacy), token);
        vm.prank(address(1));
        bytes32 op = legacy.proposeLinkVoting(address(oldVoting));
        vm.prank(address(1));
        legacy.approve(op);
        vm.prank(address(2));
        legacy.approve(op);
        legacy.execute(op);
        vm.warp(DEC + 11 days);
        vm.prank(address(1));
        op = legacy.proposeOpenConsultation(
            "Anterior", "https://example.test/old", keccak256("old"), 3
        );
        vm.prank(address(1));
        legacy.approve(op);
        vm.prank(address(2));
        legacy.approve(op);
        legacy.execute(op);
        vm.prank(address(1));
        op = legacy.proposeLinkTreasury(address(vault), address(token));
        vm.prank(address(1));
        legacy.approve(op);
        vm.prank(address(2));
        legacy.approve(op);
        legacy.execute(op);
        vm.prank(address(1));
        op = legacy.proposeEnableMonthlyFees(FEE);
        vm.prank(address(1));
        legacy.approve(op);
        vm.prank(address(2));
        legacy.approve(op);
        legacy.execute(op);
        assertFalse(oldRegistry.isCurrent(address(1)));
        assertTrue(oldVoting.isEligible(1, address(1)));
        assertEq(oldVoting.getConsultation(1).electorate, 3);
        vm.prank(address(1));
        oldVoting.vote(1, 1);
    }

    function testFeeCallbackCannotReenterAccounting() public {
        approveAdmission(ALICE);
        vm.prank(address(1));
        bytes32 op = g.proposeRecognizeSurplus(1);
        vm.prank(address(1));
        g.approve(op);
        vm.prank(address(2));
        g.approve(op);
        token.setCallback(g, op);
        token.setMode(5);
        vm.prank(ALICE);
        vm.expectRevert();
        r.payMonthlyFee();
        assertFalse(r.isMember(ALICE));
        assertFalse(g.getOperation(op).executed);
        assertEq(t.accountedFunds(), 0);
        assertEq(token.balanceOf(address(t)), 0);
    }

    function testCalendarLeapYearAndYearBoundary() public pure {
        (, uint256 start, uint256 end) = CalendarMonth.bounds(1707955200); // 2024-02-15
        assertEq(end - start, 29 days);
        (, start, end) = CalendarMonth.bounds(1739577600); // 2025-02-15
        assertEq(end - start, 28 days);
        (uint256 nov,, uint256 decStart) = CalendarMonth.bounds(NOV);
        assertEq(decStart, DEC);
        (uint256 dec,, uint256 janStart) = CalendarMonth.bounds(DEC);
        (uint256 jan,,) = CalendarMonth.bounds(janStart);
        assertEq(dec, nov + 1);
        assertEq(jan, dec + 1);
        assertEq(janStart - DEC, 31 days);
    }

    function testFuzzMonthlyAccounting(uint96 extra) public {
        uint256 donation = uint256(extra);
        token.mint(ALICE, donation);
        vm.prank(ALICE);
        t.deposit(donation + 1);
        pay(ALICE);
        assertEq(t.accountedFunds(), donation + 1 + FEE);
        assertEq(t.freeFunds(), token.balanceOf(address(t)));
        assertEq(t.externalSurplus(), 0);
        assertEq(t.totalReserved(), 0);
    }
}
