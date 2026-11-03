// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubVoting} from "../src/ClubVoting.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {CommunityProjects} from "../src/CommunityProjects.sol";
import {MockToken} from "../src/mocks/MockToken.sol";

contract ResponsesHandler is Test {
    ClubGovernance public g;
    ClubVoting public v;
    ClubTreasury public t;
    CommunityProjects public projects;
    MockToken public token;
    bytes32 constant HASH = keccak256("public generic sheet");
    bytes32 constant CATEGORY = keccak256("equipment");
    uint256 public count;
    uint256 public version = 1;
    uint8 public threshold = 2;
    uint256[2] public latest;
    mapping(uint256 => bytes32) public frozen;
    mapping(uint256 => uint256) public modelConsultation;
    mapping(uint256 => uint256) public modelPrevious;
    mapping(uint256 => uint8) public requiredThreshold;
    uint256 public successes;
    uint256 public failures;

    constructor() {
        vm.warp(100);
        g = new ClubGovernance([address(1), address(2), address(3)]);
        token = new MockToken();
        t = new ClubTreasury(address(g), token);
        projects = new CommunityProjects(address(g), token);
        v = new ClubVoting(address(g));
        vm.prank(address(1));
        enact(g.proposeLinkTreasury(address(t), address(token)));
        vm.prank(address(1));
        enact(g.proposeLinkProjects(address(projects), address(token)));
        vm.prank(address(1));
        enact(g.proposeLinkVoting(address(v)));
        vm.prank(address(1));
        enact(g.proposeAddMember(address(4)));
        vm.prank(address(1));
        enact(g.proposeCreateCategory(CATEGORY));
        token.mint(address(this), 1000);
        token.approve(address(t), 1000);
        t.deposit(1000);
        vm.prank(address(1));
        enact(g.proposeAllocateBudget(CATEGORY, 400));
        vm.prank(address(1));
        enact(g.proposeGrantDelegate(address(4), CATEGORY, 10, block.timestamp + 100 days));
        vm.prank(address(1));
        enact(g.proposeCreateProject(address(8), 100, block.timestamp + 10));
        token.mint(address(9), 20);
        vm.startPrank(address(9));
        token.approve(address(projects), 20);
        projects.contribute(1, 20);
        vm.stopPrank();
        vm.prank(address(1));
        enact(g.proposeOpenConsultation("One", "https://example.org/1", HASH, 3));
        vm.warp(block.timestamp + 1 days);
        vm.prank(address(1));
        enact(g.proposeOpenConsultation("Two", "https://example.org/2", HASH, 3));
        vm.prank(address(1));
        v.vote(1, 1);
        vm.prank(address(2));
        v.vote(2, 2);
        vm.warp(block.timestamp + 3 days);
        vm.prank(address(1));
        enact(g.proposeSetTreasuryPaused(true));
        vm.prank(address(1));
        enact(g.proposeSetProjectsPaused(true));
    }

    function enact(bytes32 id) internal {
        vm.prank(address(1));
        g.approve(id);
        vm.prank(address(2));
        g.approve(id);
        if (threshold == 3) {
            vm.prank(address(3));
            g.approve(id);
        }
        g.execute(id);
    }

    function record(uint256 seed, uint8 decisionSeed, bool enough, bool stale) external {
        uint256 c = seed % 2;
        uint8 decision = decisionSeed % 3 + 1;
        uint256 previous = latest[c];
        uint256 review = decision == 3 ? block.timestamp + 1 days : 0;
        vm.prank(address(1));
        bytes32 id = g.proposeCouncilResponse(
            c + 1,
            HASH,
            decision,
            "https://example.org/r",
            keccak256(abi.encode(seed, count)),
            review,
            previous
        );
        vm.prank(address(1));
        g.approve(id);
        if (enough) {
            vm.prank(address(2));
            g.approve(id);
            if (threshold == 3) {
                vm.prank(address(3));
                g.approve(id);
            }
        }
        if (stale) vm.warp(block.timestamp + 7 days);
        if (!enough || stale) {
            vm.expectRevert(
                stale
                    ? ClubGovernance.OperationExpired.selector
                    : ClubGovernance.InsufficientApprovals.selector
            );
            g.execute(id);
            assertFalse(g.getOperation(id).executed);
            failures++;
        } else {
            ClubGovernance.ResponseParameters memory expected = ClubGovernance.ResponseParameters(
                address(v),
                c + 1,
                HASH,
                decision,
                "https://example.org/r",
                keccak256(abi.encode(seed, count)),
                review,
                previous
            );
            bytes32 expectedDigest = keccak256(
                abi.encode(ClubGovernance.CouncilResponse(expected, id, block.timestamp, version))
            );
            g.execute(id);
            count++;
            latest[c] = count;
            modelConsultation[count] = c + 1;
            modelPrevious[count] = previous;
            requiredThreshold[count] = threshold;
            frozen[count] = expectedDigest;
            successes++;
        }
    }

    function advance(uint32 seconds_) external {
        vm.warp(block.timestamp + uint256(seconds_) % 40 days);
    }

    function changeCouncilVersion() external {
        uint8 next = threshold == 2 ? 3 : 2;
        vm.prank(address(1));
        bytes32 id = g.proposeSetThreshold(next);
        enact(id);
        threshold = next;
        version++;
    }

    function check() external view {
        assertEq(g.nextResponseId(), count + 1);
        assertEq(g.councilVersion(), version);
        assertEq(g.threshold(), threshold);
        assertEq(g.latestResponseId(1), latest[0]);
        assertEq(g.latestResponseId(2), latest[1]);
        for (uint256 i = 1; i <= count; i++) {
            ClubGovernance.CouncilResponse memory r = g.getCouncilResponse(i);
            assertEq(keccak256(abi.encode(r)), frozen[i]);
            assertEq(r.parameters.consultationId, modelConsultation[i]);
            assertEq(r.parameters.previousResponseId, modelPrevious[i]);
            assertLt(r.parameters.previousResponseId, i);
            if (r.parameters.previousResponseId != 0) {
                assertEq(modelConsultation[r.parameters.previousResponseId], modelConsultation[i]);
            }
            ClubGovernance.Operation memory op = g.getOperation(r.operationId);
            assertTrue(op.executed);
            assertEq(op.approvals, requiredThreshold[i]);
            assertEq(uint8(op.action), 18);
            assertEq(op.version, r.councilVersion);
        }
        assertEq(token.balanceOf(address(t)), 1000);
        assertEq(t.accountedFunds(), 1000);
        assertEq(t.totalReserved(), 400);
        assertEq(t.remainingBudget(CATEGORY), 400);
        assertEq(token.balanceOf(address(projects)), 20);
        assertEq(projects.totalObligations(), 20);
        assertEq(projects.contributions(1, address(9)), 20);
        assertEq(t.delegationEpoch(address(4)), 0);
        (uint256 limit, uint256 expiry, uint256 generation, uint256 epoch) =
            t.delegations(address(4), CATEGORY);
        assertEq(limit, 10);
        assertEq(expiry, 100 + 100 days);
        assertEq(generation, 1);
        assertEq(epoch, 0);
        assertTrue(t.paused());
        assertTrue(projects.paused());
        assertEq(v.getConsultation(1).yes, 1);
        assertEq(v.getConsultation(2).no, 1);
        assertEq(g.registry().membershipRevision(), 4);
    }

    function proveRefund() external {
        vm.prank(address(9));
        projects.claimRefund(1);
        assertEq(token.balanceOf(address(9)), 20);
    }
}

contract ClubCouncilResponsesInvariantTest is StdInvariant, Test {
    ResponsesHandler internal handler;

    function setUp() public {
        handler = new ResponsesHandler();
        bytes4[] memory selectors = new bytes4[](3);
        selectors[0] = handler.record.selector;
        selectors[1] = handler.advance.selector;
        selectors[2] = handler.changeCouncilVersion.selector;
        targetSelector(FuzzSelector(address(handler), selectors));
        targetContract(address(handler));
    }

    function invariantHistoryAuthorityAndCustodyIsolation() public view {
        handler.check();
    }

    function testNonVacuousModelAndRefundDuringPause() public {
        handler.record(0, 0, true, false);
        handler.record(1, 2, true, false);
        handler.record(0, 1, false, false);
        handler.changeCouncilVersion();
        handler.record(0, 2, true, false);
        handler.record(1, 0, true, true);
        handler.check();
        assertEq(handler.successes(), 3);
        assertEq(handler.failures(), 2);
        handler.proveRefund();
    }
}
