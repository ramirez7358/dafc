// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TreasuryFixture} from "./ClubTreasury.t.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {CommunityProjects} from "../src/CommunityProjects.sol";
import {MockToken} from "../src/mocks/MockToken.sol";

contract CampaignToken is MockToken {
    uint256 public mode;
    address public callback;
    bytes public data;

    function configure(uint256 m, address c, bytes memory d) external {
        mode = m;
        callback = c;
        data = d;
    }

    function _callback() private {
        (bool ok, bytes memory result) = callback.call(data);
        if (!ok) {
            assembly { revert(add(result, 32), mload(result)) }
        }
    }

    function transferFrom(address from, address to, uint256 amount) public override returns (bool) {
        if (mode == 2) revert("mock failure");
        if (mode == 3) return true;
        super.transferFrom(from, to, mode == 4 ? amount - 1 : amount);
        if (mode == 5) _callback();
        return mode != 1;
    }

    function transfer(address to, uint256 amount) public override returns (bool) {
        if (mode == 2) revert("mock failure");
        if (mode == 3) return true;
        super.transfer(to, mode == 4 ? amount - 1 : amount);
        if (mode == 5) _callback();
        return mode != 1;
    }
}

contract ProjectsFixture is TreasuryFixture {
    CommunityProjects internal projects;
    address internal constant ALICE = address(21);
    address internal constant BOB = address(22);
    address internal constant BENEFICIARY = address(90);

    function setUp() public virtual override {
        super.setUp();
        projects = new CommunityProjects(address(gov), token);
        vm.prank(address(11));
        bytes32 id = gov.proposeLinkProjects(address(projects), address(token));
        _execute(id);
        token.mint(ALICE, 10000);
        token.mint(BOB, 10000);
        vm.prank(ALICE);
        token.approve(address(projects), type(uint256).max);
        vm.prank(BOB);
        token.approve(address(projects), type(uint256).max);
    }

    function _project(uint256 goal, uint256 deadline) internal returns (uint256 id) {
        id = projects.nextProjectId();
        vm.prank(address(11));
        bytes32 op = gov.proposeCreateProject(BENEFICIARY, goal, deadline);
        _execute(op);
    }

    function _contribute(uint256 id, address who, uint256 amount) internal {
        vm.prank(who);
        projects.contribute(id, amount);
    }

    function _pauseProjects(bool value) internal {
        vm.prank(address(11));
        bytes32 op = gov.proposeSetProjectsPaused(value);
        _execute(op);
    }

    function _approveProjectOp(bytes32 op) internal {
        vm.prank(address(11));
        gov.approve(op);
        vm.prank(address(12));
        gov.approve(op);
    }
}

contract CommunityProjectsTest is ProjectsFixture {
    event ProjectCreated(
        uint256 indexed id, address indexed beneficiary, uint256 goal, uint256 deadline
    );
    event Contributed(uint256 indexed id, address indexed contributor, uint256 amount);
    event ProjectFunded(uint256 indexed id);
    event RefundClaimed(uint256 indexed id, address indexed contributor, uint256 amount);
    event ProjectDisbursed(
        uint256 indexed id, address indexed beneficiary, address indexed executor, uint256 amount
    );

    function testSuccessEarlyExactGoalEventsAndPublicFixedDisbursement() public {
        uint256 deadline = block.timestamp + 100;
        vm.prank(address(11));
        bytes32 create = gov.proposeCreateProject(BENEFICIARY, 100, deadline);
        _approveProjectOp(create);
        vm.expectEmit(true, true, false, true, address(projects));
        emit ProjectCreated(1, BENEFICIARY, 100, deadline);
        gov.execute(create);
        uint256 id = 1;
        assertFalse(gov.registry().isMember(ALICE));
        vm.expectEmit(true, true, false, true, address(projects));
        emit Contributed(id, ALICE, 40);
        _contribute(id, ALICE, 40);
        vm.expectRevert(CommunityProjects.OverContribution.selector);
        _contribute(id, BOB, 61);
        vm.expectEmit(true, false, false, true, address(projects));
        emit ProjectFunded(id);
        _contribute(id, BOB, 60);
        assertEq(uint256(projects.state(id)), uint256(CommunityProjects.State.Funded));
        vm.expectRevert(CommunityProjects.InvalidState.selector);
        _contribute(id, ALICE, 1);
        vm.expectRevert(CommunityProjects.InvalidState.selector);
        projects.claimRefund(id);
        vm.warp(deadline + 1);
        vm.expectEmit(true, true, true, true, address(projects));
        emit ProjectDisbursed(id, BENEFICIARY, address(99), 100);
        vm.prank(address(99));
        projects.disburse(id);
        assertEq(token.balanceOf(BENEFICIARY), 100);
        assertEq(token.balanceOf(address(99)), 0);
        assertEq(projects.totalObligations(), 0);
        assertEq(uint256(projects.state(id)), uint256(CommunityProjects.State.Disbursed));
        vm.expectRevert(CommunityProjects.InvalidState.selector);
        projects.disburse(id);
        vm.expectRevert(CommunityProjects.InvalidState.selector);
        vm.prank(ALICE);
        projects.claimRefund(id);
    }

    function testExactDeadlineFailureMultipleContributionsAndFormerMemberRefund() public {
        vm.prank(address(11));
        bytes32 op = gov.proposeAddMember(ALICE);
        _execute(op);
        uint256 deadline = block.timestamp + 100;
        uint256 id = _project(100, deadline);
        _contribute(id, ALICE, 20);
        _contribute(id, ALICE, 30);
        _contribute(id, BOB, 10);
        assertEq(projects.contributions(id, ALICE), 50);
        vm.prank(address(11));
        op = gov.proposeRemoveMember(ALICE);
        _execute(op);
        vm.expectRevert(CommunityProjects.InvalidState.selector);
        vm.prank(ALICE);
        projects.claimRefund(id);
        vm.warp(deadline - 1);
        _contribute(id, BOB, 1);
        vm.warp(deadline);
        vm.expectRevert(CommunityProjects.InvalidState.selector);
        _contribute(id, BOB, 39);
        vm.expectRevert(CommunityProjects.InvalidState.selector);
        projects.disburse(id);
        vm.expectRevert(CommunityProjects.NothingToRefund.selector);
        projects.claimRefund(id);
        vm.expectEmit(true, true, false, true, address(projects));
        emit RefundClaimed(id, ALICE, 50);
        vm.prank(ALICE);
        projects.claimRefund(id);
        vm.expectRevert(CommunityProjects.NothingToRefund.selector);
        vm.prank(ALICE);
        projects.claimRefund(id);
        assertEq(projects.totalObligations(), 11);
        vm.prank(BOB);
        projects.claimRefund(id);
        assertEq(token.balanceOf(ALICE), 10000);
        assertEq(token.balanceOf(BOB), 10000);
        assertEq(projects.getProject(id).raised, 61);
        assertEq(projects.getProject(id).remaining, 0);
    }

    function testLastSecondSuccessSurvivesDeadline() public {
        uint256 deadline = block.timestamp + 100;
        uint256 id = _project(1, deadline);
        vm.warp(deadline - 1);
        _contribute(id, ALICE, 1);
        vm.warp(deadline);
        projects.disburse(id);
        assertEq(token.balanceOf(BENEFICIARY), 1);
    }

    function testTwoCampaignsAndTreasuryIsolationBothDirections() public {
        uint256 deadline = block.timestamp + 100;
        uint256 first = _project(100, deadline);
        uint256 second = _project(200, deadline);
        _contribute(first, ALICE, 100);
        _contribute(second, BOB, 70);
        token.transfer(address(projects), 30);
        assertEq(projects.externalSurplus(), 30);
        assertEq(projects.getProject(second).raised, 70);
        vm.expectRevert(ClubTreasury.InsufficientSurplus.selector);
        vm.prank(address(gov));
        treasury.recognizeSurplus(1);
        vm.expectRevert(ClubTreasury.InsufficientFreeFunds.selector);
        vm.prank(address(gov));
        treasury.allocateBudget(CANCHA, 1);
        treasury.deposit(500);
        _allocate(CANCHA, 500);
        vm.prank(address(11));
        bytes32 op = gov.proposeAddMember(ALICE);
        _execute(op);
        vm.prank(address(11));
        op = gov.proposeGrantDelegate(ALICE, CANCHA, 500, deadline + 100);
        _execute(op);
        projects.disburse(first);
        assertEq(projects.totalObligations(), 70);
        assertEq(token.balanceOf(address(projects)), 100);
        _state(500, 500, 0);
        vm.expectRevert(CommunityProjects.InvalidState.selector);
        projects.disburse(second);
        vm.prank(ALICE);
        treasury.pay(CANCHA, BENEFICIARY, 500);
        assertEq(token.balanceOf(address(projects)), 100);
        assertEq(projects.getProject(second).remaining, 70);
        vm.warp(deadline);
        vm.prank(BOB);
        projects.claimRefund(second);
        _state(0, 0, 0);
        assertEq(token.balanceOf(address(projects)), 30);
        assertEq(projects.externalSurplus(), 30);
        assertEq(projects.totalObligations(), 0);
    }

    function testPauseKeepsRefundsAndTimeRunningAndIsIndependent() public {
        uint256 deadline = block.timestamp + 100;
        uint256 failed = _project(100, deadline);
        uint256 funded = _project(10, deadline);
        _contribute(failed, ALICE, 20);
        _contribute(funded, BOB, 10);
        _pauseProjects(true);
        vm.expectRevert(CommunityProjects.ProjectsPaused.selector);
        _contribute(failed, BOB, 1);
        vm.expectRevert(CommunityProjects.ProjectsPaused.selector);
        projects.disburse(funded);
        vm.prank(address(11));
        bytes32 op = gov.proposeCreateProject(BENEFICIARY, 1, deadline);
        _approveProjectOp(op);
        vm.expectRevert(CommunityProjects.ProjectsPaused.selector);
        gov.execute(op);
        assertFalse(gov.getOperation(op).executed);
        treasury.deposit(1);
        vm.warp(deadline);
        vm.prank(ALICE);
        projects.claimRefund(failed);
        _pauseProjects(false);
        vm.expectRevert(CommunityProjects.InvalidDeadline.selector);
        gov.execute(op);
        vm.prank(address(11));
        op = gov.proposeSetTreasuryPaused(true);
        _execute(op);
        projects.disburse(funded);
        uint256 next = _project(1, deadline + 100);
        _contribute(next, ALICE, 1);
        assertTrue(treasury.paused());
        assertFalse(projects.paused());
    }

    function testValidationAndUnauthorizedCalls() public {
        vm.expectRevert(CommunityProjects.InvalidReference.selector);
        new CommunityProjects(address(0), token);
        vm.expectRevert(CommunityProjects.OnlyGovernance.selector);
        projects.createProject(BENEFICIARY, 1, block.timestamp + 1);
        vm.expectRevert(CommunityProjects.OnlyGovernance.selector);
        projects.setPaused(true);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeCreateProject(BENEFICIARY, 1, block.timestamp + 1);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeSetProjectsPaused(true);
        vm.startPrank(address(11));
        vm.expectRevert(CommunityProjects.InvalidBeneficiary.selector);
        gov.proposeCreateProject(address(0), 1, block.timestamp + 1);
        vm.expectRevert(CommunityProjects.InvalidBeneficiary.selector);
        gov.proposeCreateProject(address(projects), 1, block.timestamp + 1);
        vm.expectRevert(CommunityProjects.InvalidGoal.selector);
        gov.proposeCreateProject(BENEFICIARY, 0, block.timestamp + 1);
        vm.expectRevert(CommunityProjects.InvalidDeadline.selector);
        gov.proposeCreateProject(BENEFICIARY, 1, block.timestamp);
        vm.stopPrank();
        vm.startPrank(address(gov));
        vm.expectRevert(CommunityProjects.InvalidBeneficiary.selector);
        projects.createProject(address(0), 1, block.timestamp + 1);
        vm.expectRevert(CommunityProjects.InvalidGoal.selector);
        projects.createProject(BENEFICIARY, 0, block.timestamp + 1);
        vm.expectRevert(CommunityProjects.InvalidDeadline.selector);
        projects.createProject(BENEFICIARY, 1, block.timestamp);
        vm.expectRevert(CommunityProjects.UnchangedPause.selector);
        projects.setPaused(false);
        vm.stopPrank();
        vm.expectRevert(CommunityProjects.InvalidProject.selector);
        projects.state(0);
        vm.expectRevert(CommunityProjects.InvalidProject.selector);
        projects.getProject(1);
        uint256 id = _project(100, block.timestamp + 100);
        vm.expectRevert(CommunityProjects.InvalidAmount.selector);
        _contribute(id, ALICE, 0);
        vm.expectRevert(); // no allowance
        projects.contribute(id, 1);
        vm.prank(ALICE);
        token.approve(address(projects), 20000);
        uint256 large = _project(20000, block.timestamp + 100);
        vm.expectRevert(); // insufficient balance
        _contribute(large, ALICE, 10001);
        assertEq(projects.totalObligations(), 0);
    }

    function testGovernancePayloadThresholdReplayExpiryAndVersion() public {
        uint256 deadline = block.timestamp + 30 days;
        vm.prank(address(11));
        bytes32 op = gov.proposeCreateProject(BENEFICIARY, 100, deadline);
        ClubGovernance.Operation memory o = gov.getOperation(op);
        ClubGovernance.ProjectParameters memory p = ClubGovernance.ProjectParameters(
            address(projects), address(0), BENEFICIARY, 100, deadline, false
        );
        assertEq(
            op,
            keccak256(
                abi.encode(
                    block.chainid, address(gov), o.nonce, o.version, o.action, p, o.expiresAt
                )
            )
        );
        vm.prank(address(11));
        gov.approve(op);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(op);
        vm.prank(address(12));
        gov.approve(op);
        vm.prank(BOB);
        gov.execute(op);
        vm.expectRevert(ClubGovernance.AlreadyExecuted.selector);
        gov.execute(op);
        vm.prank(address(11));
        bytes32 expired = gov.proposeCreateProject(BENEFICIARY, 100, deadline);
        _approveProjectOp(expired);
        vm.warp(gov.getOperation(expired).expiresAt);
        vm.expectRevert(ClubGovernance.OperationExpired.selector);
        gov.execute(expired);
        vm.prank(address(11));
        bytes32 stale = gov.proposeSetProjectsPaused(true);
        _approveProjectOp(stale);
        vm.prank(address(11));
        bytes32 threshold = gov.proposeSetThreshold(3);
        _execute(threshold);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(stale);
        vm.prank(address(11));
        bytes32 pause = gov.proposeSetProjectsPaused(true);
        _approveProjectOp(pause);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(pause);
        vm.prank(address(13));
        gov.approve(pause);
        gov.execute(pause);
        assertTrue(projects.paused());
    }

    function testLinkValidationCompetingLinksAndMissingModule() public {
        ClubGovernance fresh = new ClubGovernance([address(11), address(12), address(13)]);
        CommunityProjects module = new CommunityProjects(address(fresh), token);
        vm.startPrank(address(11));
        vm.expectRevert(ClubGovernance.ProjectsNotLinked.selector);
        fresh.proposeSetProjectsPaused(true);
        vm.expectRevert(ClubGovernance.InvalidProjects.selector);
        fresh.proposeLinkProjects(address(0), address(token));
        vm.expectRevert(ClubGovernance.InvalidProjects.selector);
        fresh.proposeLinkProjects(address(projects), address(token));
        vm.expectRevert(ClubGovernance.InvalidProjects.selector);
        fresh.proposeLinkProjects(address(module), address(treasury));
        bytes32 first = fresh.proposeLinkProjects(address(module), address(token));
        bytes32 second = fresh.proposeLinkProjects(address(module), address(token));
        vm.stopPrank();
        gov = fresh;
        _approveProjectOp(first);
        _approveProjectOp(second);
        gov.execute(first);
        vm.expectRevert(ClubGovernance.ProjectsAlreadyLinked.selector);
        gov.execute(second);
        assertFalse(gov.getOperation(second).executed);
        vm.prank(address(11));
        vm.expectRevert(ClubGovernance.ProjectsAlreadyLinked.selector);
        gov.proposeLinkProjects(address(module), address(token));
    }

    function testTokenFailuresAndReentrancyRollbackAllMoneyPaths() public {
        CampaignToken bad = new CampaignToken();
        CommunityProjects vault = new CommunityProjects(address(gov), bad);
        vm.startPrank(address(gov));
        uint256 success = vault.createProject(BENEFICIARY, 10, block.timestamp + 100);
        uint256 failed = vault.createProject(BENEFICIARY, 100, block.timestamp + 100);
        vm.stopPrank();
        bad.mint(address(this), 100);
        bad.approve(address(vault), 100);
        for (uint256 mode = 1; mode <= 5; ++mode) {
            bad.configure(mode, address(vault), abi.encodeCall(vault.contribute, (success, 1)));
            vm.expectRevert();
            vault.contribute(success, 10);
            assertEq(vault.totalObligations(), 0);
            assertEq(vault.contributions(success, address(this)), 0);
            assertEq(vault.getProject(success).raised, 0);
            assertEq(bad.balanceOf(address(this)), 100);
            assertEq(bad.balanceOf(address(vault)), 0);
            assertEq(bad.allowance(address(this), address(vault)), 100);
        }
        bad.configure(0, address(0), "");
        vault.contribute(success, 10);
        vault.contribute(failed, 20);
        vm.warp(block.timestamp + 100);
        for (uint256 mode = 1; mode <= 5; ++mode) {
            bad.configure(mode, address(vault), abi.encodeCall(vault.disburse, (success)));
            vm.expectRevert();
            vault.disburse(success);
            bad.configure(mode, address(vault), abi.encodeCall(vault.claimRefund, (failed)));
            vm.expectRevert();
            vault.claimRefund(failed);
            assertEq(vault.totalObligations(), 30);
            assertEq(vault.getProject(success).remaining, 10);
            assertFalse(vault.getProject(success).disbursed);
            assertEq(vault.contributions(failed, address(this)), 20);
            assertEq(bad.balanceOf(address(vault)), 30);
            assertEq(bad.balanceOf(BENEFICIARY), 0);
            assertEq(bad.balanceOf(address(this)), 70);
        }
        bad.configure(0, address(0), "");
        vault.disburse(success);
        vault.claimRefund(failed);
        assertEq(vault.totalObligations(), 0);
        assertEq(bad.balanceOf(address(this)), 90);
    }

    function testCallbackCannotExecutePauseDuringContributionOrDisbursementOrRefund() public {
        gov = new ClubGovernance([address(11), address(12), address(13)]);
        CampaignToken bad = new CampaignToken();
        projects = new CommunityProjects(address(gov), bad);
        vm.prank(address(11));
        bytes32 link = gov.proposeLinkProjects(address(projects), address(bad));
        _execute(link);
        uint256 id = _project(10, block.timestamp + 100);
        uint256 failed = _project(100, block.timestamp + 100);
        vm.prank(address(11));
        bytes32 pause = gov.proposeSetProjectsPaused(true);
        _approveProjectOp(pause);
        bad.mint(address(this), 100);
        bad.approve(address(projects), 100);
        bad.configure(5, address(gov), abi.encodeCall(gov.execute, (pause)));
        vm.expectRevert(bytes4(keccak256("ReentrancyGuardReentrantCall()")));
        projects.contribute(id, 10);
        assertFalse(gov.getOperation(pause).executed);
        assertEq(projects.totalObligations(), 0);
        bad.configure(0, address(0), "");
        projects.contribute(id, 10);
        projects.contribute(failed, 20);
        bad.configure(5, address(gov), abi.encodeCall(gov.execute, (pause)));
        vm.expectRevert(bytes4(keccak256("ReentrancyGuardReentrantCall()")));
        projects.disburse(id);
        vm.warp(block.timestamp + 100);
        vm.expectRevert(bytes4(keccak256("ReentrancyGuardReentrantCall()")));
        projects.claimRefund(failed);
        assertFalse(gov.getOperation(pause).executed);
        assertFalse(projects.paused());
        assertEq(projects.totalObligations(), 30);
        assertEq(bad.balanceOf(address(projects)), 30);
    }

    function testFuzzExactGoalAndRefundConservation(uint96 rawGoal, uint96 rawPartial) public {
        uint256 goal = bound(rawGoal, 2, 10000);
        uint256 portion = bound(rawPartial, 1, goal - 1);
        uint256 deadline = block.timestamp + 100;
        uint256 funded = _project(goal, deadline);
        uint256 failed = _project(goal, deadline);
        _contribute(funded, ALICE, portion);
        _contribute(funded, BOB, goal - portion);
        _contribute(failed, BOB, portion);
        projects.disburse(funded);
        assertEq(projects.totalObligations(), portion);
        vm.warp(deadline);
        vm.prank(BOB);
        projects.claimRefund(failed);
        assertEq(projects.totalObligations(), 0);
        assertEq(token.balanceOf(address(projects)), 0);
        assertEq(token.balanceOf(BENEFICIARY), goal);
    }
}
