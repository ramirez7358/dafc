// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {ProjectsFixture} from "./CommunityProjects.t.sol";
import {CommunityProjects} from "../src/CommunityProjects.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {MockToken} from "../src/mocks/MockToken.sol";

/// @dev Independent history: expected amounts/states never derive from vault reads.
contract ProjectsHandler is Test {
    CommunityProjects public projects;
    ClubGovernance public gov;
    ClubTreasury public treasury;
    MockToken public token;
    uint256 public deadline;
    uint256 public surplus;
    uint256 public treasuryDeposits;
    bool public paused;
    uint256[3] public raised;
    uint256[3] public refunded;
    uint256[3] public paid;
    uint256[3][3] public deposits;
    uint256[3][3] public refunds;
    uint256 public successfulContributions;
    uint256 public successfulRefunds;
    uint256 public successfulDisbursements;

    constructor(
        CommunityProjects p,
        ClubGovernance g,
        ClubTreasury t,
        MockToken coin,
        uint256 end
    ) {
        projects = p;
        gov = g;
        treasury = t;
        token = coin;
        deadline = end;
        coin.mint(address(this), 1_000_000);
        coin.approve(address(t), type(uint256).max);
        for (uint256 i; i < 3; ++i) {
            address actor = address(uint160(100 + i));
            coin.mint(actor, 10000);
            vm.prank(actor);
            coin.approve(address(p), type(uint256).max);
        }
    }

    function contribute(uint256 campaignSeed, uint256 actorSeed, uint256 amountSeed) external {
        uint256 c = campaignSeed % 3;
        uint256 a = actorSeed % 3;
        uint256 amount = bound(amountSeed, 0, 110);
        bool active = block.timestamp < deadline && raised[c] < 100;
        vm.prank(address(uint160(100 + a)));
        if (paused) {
            vm.expectRevert(CommunityProjects.ProjectsPaused.selector);
        } else if (!active) {
            vm.expectRevert(CommunityProjects.InvalidState.selector);
        } else if (amount == 0) {
            vm.expectRevert(CommunityProjects.InvalidAmount.selector);
        } else if (amount > 100 - raised[c]) {
            vm.expectRevert(CommunityProjects.OverContribution.selector);
        }
        projects.contribute(c + 1, amount);
        if (!paused && active && amount > 0 && amount <= 100 - raised[c]) {
            raised[c] += amount;
            deposits[c][a] += amount;
            ++successfulContributions;
        }
    }

    // A separate completion action gives successful campaigns ample representation.
    function complete(uint256 campaignSeed) external {
        uint256 c = campaignSeed % 3;
        if (paused || block.timestamp >= deadline || raised[c] == 100) return;
        uint256 amount = 100 - raised[c];
        vm.prank(address(100));
        projects.contribute(c + 1, amount);
        raised[c] += amount;
        deposits[c][0] += amount;
        ++successfulContributions;
    }

    function disburse(uint256 campaignSeed) external {
        uint256 c = campaignSeed % 3;
        bool eligible = raised[c] == 100 && paid[c] == 0;
        if (paused) vm.expectRevert(CommunityProjects.ProjectsPaused.selector);
        else if (!eligible) vm.expectRevert(CommunityProjects.InvalidState.selector);
        projects.disburse(c + 1);
        if (!paused && eligible) {
            paid[c] = 100;
            ++successfulDisbursements;
        }
    }

    function refund(uint256 campaignSeed, uint256 actorSeed) external {
        uint256 c = campaignSeed % 3;
        uint256 a = actorSeed % 3;
        bool failed = block.timestamp >= deadline && raised[c] < 100;
        uint256 amount = deposits[c][a] - refunds[c][a];
        vm.prank(address(uint160(100 + a)));
        if (!failed) vm.expectRevert(CommunityProjects.InvalidState.selector);
        else if (amount == 0) vm.expectRevert(CommunityProjects.NothingToRefund.selector);
        projects.claimRefund(c + 1);
        if (failed && amount > 0) {
            refunds[c][a] += amount;
            refunded[c] += amount;
            ++successfulRefunds;
        }
    }

    function advance(uint256 secondsSeed) external {
        vm.warp(block.timestamp + bound(secondsSeed, 0, 40));
    }

    function togglePause() external {
        vm.prank(address(11));
        bytes32 op = gov.proposeSetProjectsPaused(!paused);
        vm.prank(address(11));
        gov.approve(op);
        vm.prank(address(12));
        gov.approve(op);
        gov.execute(op);
        paused = !paused;
    }

    function directTransfer(uint256 amountSeed) external {
        uint256 amount = bound(amountSeed, 1, 100);
        token.transfer(address(projects), amount);
        surplus += amount;
    }

    function depositTreasury(uint256 amountSeed) external {
        uint256 amount = bound(amountSeed, 1, 100);
        treasury.deposit(amount);
        treasuryDeposits += amount;
    }

    function assertModel() external view {
        uint256 obligations;
        uint256 allPaid;
        for (uint256 c; c < 3; ++c) {
            CommunityProjects.Project memory p = projects.getProject(c + 1);
            uint256 remaining = raised[c] - refunded[c] - paid[c];
            assertEq(p.raised, raised[c]);
            assertEq(p.remaining, remaining);
            assertEq(p.goal, 100);
            assertEq(p.deadline, deadline);
            assertEq(p.beneficiary, address(90));
            assertEq(p.disbursed, paid[c] != 0);
            CommunityProjects.State expected = paid[c] > 0
                ? CommunityProjects.State.Disbursed
                : raised[c] == 100
                    ? CommunityProjects.State.Funded
                    : block.timestamp >= deadline
                        ? CommunityProjects.State.Failed
                        : CommunityProjects.State.Active;
            assertEq(uint256(projects.state(c + 1)), uint256(expected));
            uint256 contributionSum;
            for (uint256 a; a < 3; ++a) {
                assertEq(
                    projects.contributions(c + 1, address(uint160(100 + a))),
                    deposits[c][a] - refunds[c][a]
                );
                contributionSum += deposits[c][a];
            }
            assertEq(contributionSum, raised[c]);
            assertEq(raised[c], remaining + paid[c] + refunded[c]);
            obligations += remaining;
            allPaid += paid[c];
        }
        for (uint256 a; a < 3; ++a) {
            uint256 spent;
            for (uint256 c; c < 3; ++c) {
                spent += deposits[c][a] - refunds[c][a];
            }
            assertEq(token.balanceOf(address(uint160(100 + a))), 10000 - spent);
        }
        assertEq(projects.totalObligations(), obligations);
        assertEq(token.balanceOf(address(projects)), obligations + surplus);
        assertEq(projects.externalSurplus(), surplus);
        assertEq(token.balanceOf(address(90)), allPaid);
        assertEq(projects.paused(), paused);
        assertEq(token.balanceOf(address(treasury)), treasuryDeposits);
        assertEq(treasury.accountedFunds(), treasuryDeposits);
        assertEq(treasury.totalReserved(), 0);
        assertEq(token.balanceOf(address(this)), 1_000_000 - surplus - treasuryDeposits);
    }
}

contract CommunityProjectsInvariantTest is StdInvariant, ProjectsFixture {
    ProjectsHandler internal handler;

    function setUp() public override {
        super.setUp();
        uint256 deadline = block.timestamp + 200;
        for (uint256 i; i < 3; ++i) {
            _project(100, deadline);
        }
        handler = new ProjectsHandler(projects, gov, treasury, token, deadline);
        bytes4[] memory selectors = new bytes4[](8);
        selectors[0] = handler.contribute.selector;
        selectors[1] = handler.complete.selector;
        selectors[2] = handler.disburse.selector;
        selectors[3] = handler.refund.selector;
        selectors[4] = handler.advance.selector;
        selectors[5] = handler.togglePause.selector;
        selectors[6] = handler.directTransfer.selector;
        selectors[7] = handler.depositTreasury.selector;
        targetSelector(FuzzSelector(address(handler), selectors));
        targetContract(address(handler));
    }

    function invariant_ObligationsConservationIsolationAndNoDoubleCollection() public view {
        handler.assertModel();
    }

    function testHandlerExercisesSuccessAndFailure() public {
        handler.contribute(1, 1, 40);
        handler.complete(0);
        handler.disburse(0);
        for (uint256 i; i < 5; ++i) {
            handler.advance(40);
        }
        handler.togglePause();
        handler.refund(1, 1);
        handler.directTransfer(10);
        handler.depositTreasury(20);
        handler.assertModel();
        assertGt(handler.successfulContributions(), 0);
        assertGt(handler.successfulRefunds(), 0);
        assertGt(handler.successfulDisbursements(), 0);
    }
}
