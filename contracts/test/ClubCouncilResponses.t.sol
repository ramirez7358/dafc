// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubVoting} from "../src/ClubVoting.sol";

contract CouncilResponseBase is Test {
    ClubGovernance internal g;
    ClubVoting internal v;
    bytes32 internal constant HASH = keccak256("generic public sheet");
    bytes32 internal constant RESPONSE = keccak256("generic public rationale");
    string internal constant URI = "https://example.org/response.json";
    uint256 internal close;

    function setUp() public virtual {
        vm.warp(100);
        g = new ClubGovernance([address(1), address(2), address(3)]);
        v = new ClubVoting(address(g));
        vm.prank(address(1));
        bytes32 id = g.proposeLinkVoting(address(v));
        enact(id);
        vm.prank(address(1));
        id = g.proposeOpenConsultation("Public sheet", URI, HASH, 3);
        enact(id);
        close = v.getConsultation(1).closesAt;
        vm.warp(close);
    }

    function approvals(bytes32 id) internal {
        vm.prank(address(1));
        g.approve(id);
        vm.prank(address(2));
        g.approve(id);
    }

    function enact(bytes32 id) internal {
        approvals(id);
        g.execute(id);
    }

    function propose(uint8 decision, uint256 review, uint256 previous) internal returns (bytes32) {
        vm.prank(address(1));
        return g.proposeCouncilResponse(1, HASH, decision, URI, RESPONSE, review, previous);
    }
}

contract ClubCouncilResponsesTest is CouncilResponseBase {
    function testAuthorityThresholdPublicExecutionAndReplay() public {
        for (uint256 who = 4; who <= 9; who++) {
            vm.prank(address(uint160(who)));
            vm.expectRevert(ClubGovernance.NotCouncil.selector);
            g.proposeCouncilResponse(1, HASH, 1, URI, RESPONSE, 0, 0);
        }
        bytes32 id = propose(1, 0, 0);
        assertEq(g.getOperation(id).approvals, 0);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        g.execute(id);
        vm.prank(address(1));
        g.approve(id);
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.AlreadyApproved.selector);
        g.approve(id);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        g.execute(id);
        vm.prank(address(2));
        g.approve(id);
        vm.prank(address(999));
        g.execute(id);
        assertEq(g.latestResponseId(1), 1);
        ClubGovernance.CouncilResponse memory r = g.getCouncilResponse(1);
        assertEq(r.operationId, id);
        assertEq(r.recordedAt, close);
        assertEq(r.councilVersion, 1);
        assertEq(r.parameters.voting, address(v));
        assertEq(r.parameters.consultationContentHash, HASH);
        vm.expectRevert(ClubGovernance.AlreadyExecuted.selector);
        g.execute(id);
        ClubGovernance other = new ClubGovernance([address(1), address(2), address(3)]);
        vm.expectRevert(ClubGovernance.UnknownOperation.selector);
        other.execute(id);
    }

    function testThreeApprovalsAndCouncilChangeInheritHistory() public {
        enact(propose(1, 0, 0));
        bytes32 pending = propose(2, 0, 1);
        approvals(pending);
        vm.prank(address(1));
        bytes32 change = g.proposeSetThreshold(3);
        enact(change);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        g.execute(pending);
        bytes32 next = propose(3, close + 1 days, 1);
        approvals(next);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        g.execute(next);
        vm.prank(address(3));
        g.approve(next);
        g.execute(next);
        assertEq(g.getCouncilResponse(1).councilVersion, 1);
        assertEq(g.getCouncilResponse(2).councilVersion, 2);
        assertEq(g.getCouncilResponse(2).parameters.previousResponseId, 1);
        assertEq(v.getConsultation(1).closesAt, close);
    }

    function testBeforeCloseAndUnknownConsultationAndHash() public {
        vm.warp(close - 1);
        vm.expectRevert(ClubGovernance.ResponseBeforeClose.selector);
        propose(1, 0, 0);
        vm.warp(close);
        vm.startPrank(address(1));
        vm.expectRevert(ClubVoting.UnknownConsultation.selector);
        g.proposeCouncilResponse(2, HASH, 1, URI, RESPONSE, 0, 0);
        vm.expectRevert(ClubGovernance.InvalidResponse.selector);
        g.proposeCouncilResponse(1, bytes32(uint256(1)), 1, URI, RESPONSE, 0, 0);
        vm.stopPrank();
        bytes32 id = propose(1, 0, 0);
        approvals(id);
        vm.warp(close - 1);
        vm.expectRevert(ClubGovernance.ResponseBeforeClose.selector);
        g.execute(id);
        assertFalse(g.getOperation(id).executed);
        assertEq(g.nextResponseId(), 1);
        assertEq(g.latestResponseId(1), 0);
        vm.warp(close);
        g.execute(id);
    }

    function testInvalidContentDecisionAndUnknownViews() public {
        vm.startPrank(address(1));
        vm.expectRevert(ClubGovernance.InvalidResponse.selector);
        g.proposeCouncilResponse(1, HASH, 0, URI, RESPONSE, 0, 0);
        vm.expectRevert(ClubGovernance.InvalidResponse.selector);
        g.proposeCouncilResponse(1, HASH, 4, URI, RESPONSE, 0, 0);
        vm.expectRevert(ClubGovernance.InvalidResponse.selector);
        g.proposeCouncilResponse(1, HASH, 255, URI, RESPONSE, 0, 0);
        vm.expectRevert(ClubGovernance.InvalidResponse.selector);
        g.proposeCouncilResponse(1, HASH, 1, "", RESPONSE, 0, 0);
        vm.expectRevert(ClubGovernance.InvalidResponse.selector);
        g.proposeCouncilResponse(1, HASH, 1, string(new bytes(257)), RESPONSE, 0, 0);
        vm.expectRevert(ClubGovernance.InvalidResponse.selector);
        g.proposeCouncilResponse(1, HASH, 1, URI, bytes32(0), 0, 0);
        bytes32 id = g.proposeCouncilResponse(1, HASH, 1, string(new bytes(256)), RESPONSE, 0, 0);
        vm.stopPrank();
        enact(id);
        vm.expectRevert(ClubGovernance.UnknownResponse.selector);
        g.getCouncilResponse(0);
        vm.expectRevert(ClubGovernance.UnknownResponse.selector);
        g.getCouncilResponse(2);
        vm.expectRevert(ClubGovernance.UnknownOperation.selector);
        g.getResponseParameters(bytes32(0));
    }

    function testReviewExactBoundariesAndDelayedExecutionRollback() public {
        vm.expectRevert(ClubGovernance.InvalidReviewAt.selector);
        propose(1, close + 1, 0);
        vm.expectRevert(ClubGovernance.InvalidReviewAt.selector);
        propose(2, close + 1, 0);
        vm.expectRevert(ClubGovernance.InvalidReviewAt.selector);
        propose(3, close - 1, 0);
        vm.expectRevert(ClubGovernance.InvalidReviewAt.selector);
        propose(3, close, 0);
        vm.expectRevert(ClubGovernance.InvalidReviewAt.selector);
        propose(3, close + 30 days + 1, 0);
        bytes32 id = propose(3, close + 1, 0);
        approvals(id);
        vm.warp(close + 1);
        vm.expectRevert(ClubGovernance.InvalidReviewAt.selector);
        g.execute(id);
        assertFalse(g.getOperation(id).executed);
        assertEq(g.nextResponseId(), 1);
        assertEq(g.latestResponseId(1), 0);
        enact(propose(3, close + 1 + 30 days, 0));
        assertEq(g.getCouncilResponse(1).parameters.reviewAt, close + 1 + 30 days);
    }

    function testCompetingCorrectionsAndCrossConsultationPredecessor() public {
        enact(propose(1, 0, 0));
        bytes32 a = propose(2, 0, 1);
        bytes32 b = propose(1, 0, 1);
        approvals(a);
        approvals(b);
        g.execute(a);
        vm.expectRevert(ClubGovernance.StaleResponse.selector);
        g.execute(b);
        assertFalse(g.getOperation(b).executed);
        assertEq(g.nextResponseId(), 3);
        assertEq(g.latestResponseId(1), 2);
        assertEq(g.getCouncilResponse(1).parameters.decision, 1);
        vm.expectRevert(ClubGovernance.StaleResponse.selector);
        propose(1, 0, 0);
        vm.prank(address(1));
        bytes32 open = g.proposeOpenConsultation("Second", URI, HASH, 3);
        enact(open);
        vm.warp(v.getConsultation(2).closesAt);
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.StaleResponse.selector);
        g.proposeCouncilResponse(2, HASH, 1, URI, RESPONSE, 0, 2);
    }

    function testExpiryExactLateResponseAndNoAutomaticEffects() public {
        bytes32 id = propose(1, 0, 0);
        approvals(id);
        vm.warp(close + 7 days);
        assertEq(g.latestResponseId(1), 0);
        assertEq(g.nextResponseId(), 1);
        vm.expectRevert(ClubGovernance.OperationExpired.selector);
        g.execute(id);
        vm.warp(close + 7 days + 1);
        enact(propose(2, 0, 0));
        assertEq(g.getCouncilResponse(1).recordedAt, close + 7 days + 1);
    }

    function testUnlinkedVotingAndReplacementInvalidatePendingOnly() public {
        ClubGovernance fresh = new ClubGovernance([address(1), address(2), address(3)]);
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.InvalidVoting.selector);
        fresh.proposeCouncilResponse(1, HASH, 1, URI, RESPONSE, 0, 0);
        enact(propose(1, 0, 0));
        bytes32 pending = propose(2, 0, 1);
        approvals(pending);
        vm.prank(address(1));
        bytes32 add = g.proposeAddMember(address(4));
        enact(add);
        vm.prank(address(1));
        bytes32 replace = g.proposeReplaceCouncil(address(3), address(4));
        enact(replace);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        g.execute(pending);
        assertEq(g.latestResponseId(1), 1);
        assertEq(g.getCouncilResponse(1).councilVersion, 1);
        enact(propose(2, 0, 1));
        assertEq(g.getCouncilResponse(2).councilVersion, 2);
        assertEq(g.getCouncilResponse(2).parameters.previousResponseId, 1);
    }

    event CouncilResponseRecorded(
        uint256 indexed responseId,
        uint256 indexed consultationId,
        bytes32 indexed operationId,
        uint256 previousResponseId,
        uint8 decision,
        string uri,
        bytes32 contentHash,
        uint256 reviewAt,
        uint256 recordedAt,
        uint256 councilVersion,
        bytes32 consultationContentHash
    );

    function testRecordedEventCommitsCompleteAnchor() public {
        bytes32 id = propose(3, close + 30 days, 0);
        approvals(id);
        vm.expectEmit(true, true, true, true, address(g));
        emit CouncilResponseRecorded(1, 1, id, 0, 3, URI, RESPONSE, close + 30 days, close, 1, HASH);
        g.execute(id);
    }

    function testDomainCommitsEveryParameterAndNonce() public {
        bytes32 id = propose(3, close + 1 days, 0);
        ClubGovernance.Operation memory op = g.getOperation(id);
        ClubGovernance.ResponseParameters memory p = g.getResponseParameters(id);
        assertEq(id, digest(op, p, address(g), block.chainid));
        assertNotEq(id, digest(op, p, address(999), block.chainid));
        assertNotEq(id, digest(op, p, address(g), block.chainid + 1));
        assertNotEq(id, propose(3, close + 1 days, 0));
        op.nonce++;
        assertNotEq(id, digest(op, p, address(g), block.chainid));
        op = g.getOperation(id);
        op.version++;
        assertNotEq(id, digest(op, p, address(g), block.chainid));
        op = g.getOperation(id);
        op.expiresAt++;
        assertNotEq(id, digest(op, p, address(g), block.chainid));
        op = g.getOperation(id);
        op.action = ClubGovernance.Action.OpenConsultation;
        assertNotEq(id, digest(op, p, address(g), block.chainid));
        op = g.getOperation(id);
        for (uint256 i; i < 8; i++) {
            ClubGovernance.ResponseParameters memory changed = g.getResponseParameters(id);
            if (i == 0) changed.voting = address(999);
            if (i == 1) changed.consultationId++;
            if (i == 2) changed.consultationContentHash = RESPONSE;
            if (i == 3) changed.decision = 1;
            if (i == 4) changed.uri = "different";
            if (i == 5) changed.contentHash = HASH;
            if (i == 6) changed.reviewAt++;
            if (i == 7) changed.previousResponseId++;
            assertNotEq(id, digest(op, changed, address(g), block.chainid));
        }
    }

    function digest(
        ClubGovernance.Operation memory op,
        ClubGovernance.ResponseParameters memory p,
        address governance,
        uint256 chain
    ) internal pure returns (bytes32) {
        return keccak256(
            abi.encode(chain, governance, op.nonce, op.version, op.action, p, op.expiresAt)
        );
    }
}
