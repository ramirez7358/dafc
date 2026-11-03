// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";

contract ClubGovernanceTest is Test {
    ClubGovernance internal gov;
    ClubRegistry internal registry;
    address internal president = address(11);
    address internal secretary = address(12);
    address internal vocal = address(13);
    address internal member = address(14);
    address internal outsider = address(15);

    function setUp() public {
        gov = new ClubGovernance([president, secretary, vocal]);
        registry = gov.registry();
    }

    function _addProposal(address account) internal returns (bytes32) {
        vm.prank(president);
        return gov.proposeAddMember(account);
    }

    function _approveTwo(bytes32 id) internal {
        vm.prank(president);
        gov.approve(id);
        vm.prank(secretary);
        gov.approve(id);
    }

    function _add(address account) internal {
        bytes32 id = _addProposal(account);
        _approveTwo(id);
        gov.execute(id);
    }

    function _removeProposal(address account) internal returns (bytes32) {
        vm.prank(president);
        return gov.proposeRemoveMember(account);
    }

    function testBootstrapAtomicAndNoDeployerPrivileges() public {
        assertEq(registry.governance(), address(gov));
        assertEq(gov.threshold(), 2);
        assertEq(gov.councilVersion(), 1);
        for (uint256 i; i < 3; ++i) {
            address account = gov.council(i);
            assertTrue(registry.isMember(account));
            assertTrue(gov.isCouncil(account));
            assertEq(registry.membershipGeneration(account), 1);
        }
        assertFalse(registry.isMember(address(this)));
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeAddMember(member);
        vm.expectRevert(ClubRegistry.OnlyGovernance.selector);
        registry.addMember(member);
        vm.expectRevert(ClubRegistry.OnlyGovernance.selector);
        registry.removeMember(president);
    }

    function testRejectInvalidFounders() public {
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        new ClubGovernance([address(0), secretary, vocal]);
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        new ClubGovernance([president, president, vocal]);
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        new ClubGovernance([president, secretary, president]);
    }

    function testTwoExplicitApprovalsAndPermissionlessExecution() public {
        bytes32 id = _addProposal(member);
        assertEq(gov.getOperation(id).approvals, 0);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(id);
        vm.prank(president);
        gov.approve(id);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(id);
        vm.prank(president);
        vm.expectRevert(ClubGovernance.AlreadyApproved.selector);
        gov.approve(id);
        assertEq(gov.getOperation(id).approvals, 1);
        vm.prank(secretary);
        gov.approve(id);
        vm.prank(outsider);
        gov.execute(id);
        assertTrue(registry.isMember(member));
        assertTrue(gov.getOperation(id).executed);
        vm.expectRevert(ClubGovernance.AlreadyExecuted.selector);
        gov.execute(id);
        vm.prank(vocal);
        vm.expectRevert(ClubGovernance.AlreadyExecuted.selector);
        gov.approve(id);
    }

    function testAllCouncilRolesHaveSameWeight() public {
        address[3] memory founders = [president, secretary, vocal];
        for (uint256 i; i < 3; ++i) {
            bytes32 id = _addProposal(address(uint160(100 + i)));
            vm.prank(founders[i]);
            gov.approve(id);
            vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
            gov.execute(id);
            vm.prank(founders[(i + 1) % 3]);
            gov.approve(id);
            gov.execute(id);
        }
    }

    function testUnauthorizedActionsAndUnknownOperations() public {
        _add(member);
        vm.startPrank(member);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeAddMember(outsider);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeRemoveMember(member);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeReplaceCouncil(president, member);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeSetThreshold(3);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.approve(bytes32(0));
        vm.expectRevert(ClubRegistry.OnlyGovernance.selector);
        registry.addMember(outsider);
        vm.stopPrank();
        vm.expectRevert(ClubGovernance.UnknownOperation.selector);
        gov.execute(bytes32(0));
        vm.expectRevert(ClubGovernance.UnknownOperation.selector);
        gov.getOperation(bytes32(0));
        vm.prank(vocal);
        vm.expectRevert(ClubGovernance.UnknownOperation.selector);
        gov.approve(bytes32(0));
    }

    function testInvalidMembershipAndCouncilRemoval() public {
        vm.startPrank(president);
        vm.expectRevert(ClubGovernance.InvalidMember.selector);
        gov.proposeAddMember(address(0));
        vm.expectRevert(ClubGovernance.InvalidMember.selector);
        gov.proposeAddMember(secretary);
        vm.expectRevert(ClubGovernance.InvalidMember.selector);
        gov.proposeRemoveMember(address(0));
        vm.expectRevert(ClubGovernance.InvalidMember.selector);
        gov.proposeRemoveMember(member);
        vm.expectRevert(ClubGovernance.CouncilMemberCannotLeave.selector);
        gov.proposeRemoveMember(president);
        vm.stopPrank();
    }

    function testReentryAdvancesGenerationAndInvalidatesPendingRemoval() public {
        _add(member);
        bytes32 stale = _removeProposal(member);
        bytes32 removal = _removeProposal(member);
        _approveTwo(stale);
        _approveTwo(removal);
        gov.execute(removal);
        assertFalse(registry.isMember(member));
        assertEq(registry.membershipGeneration(member), 2);
        _add(member);
        assertEq(registry.membershipGeneration(member), 3);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(stale);
        assertFalse(gov.getOperation(stale).executed);
    }

    function testStaleAddCannotReAddAfterExit() public {
        bytes32 stale = _addProposal(member);
        _approveTwo(stale);
        _add(member);
        bytes32 removal = _removeProposal(member);
        _approveTwo(removal);
        gov.execute(removal);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(stale);
    }

    function testExecutionRevalidatesMembership() public {
        bytes32 id = _addProposal(member);
        _approveTwo(id);
        _add(member);
        vm.expectRevert(ClubGovernance.InvalidMember.selector);
        gov.execute(id);
        assertFalse(gov.getOperation(id).executed);
        bytes32 removal = _removeProposal(member);
        _approveTwo(removal);
        bytes32 other = _removeProposal(member);
        _approveTwo(other);
        gov.execute(other);
        vm.expectRevert(ClubGovernance.InvalidMember.selector);
        gov.execute(removal);
    }

    function testExpiryAtExactBoundaryAndApproval() public {
        bytes32 id = _addProposal(member);
        _approveTwo(id);
        uint256 expiresAt = gov.getOperation(id).expiresAt;
        assertEq(expiresAt, block.timestamp + 7 days);
        vm.warp(expiresAt);
        vm.expectRevert(ClubGovernance.OperationExpired.selector);
        gov.execute(id);
        vm.prank(vocal);
        vm.expectRevert(ClubGovernance.OperationExpired.selector);
        gov.approve(id);
    }

    function testExecutionImmediatelyBeforeExpiry() public {
        bytes32 id = _addProposal(member);
        _approveTwo(id);
        vm.warp(gov.getOperation(id).expiresAt - 1);
        gov.execute(id);
        assertTrue(registry.isMember(member));
    }

    function testReplacementThenRemovalAndVersionInvalidation() public {
        _add(member);
        bytes32 pending = _addProposal(outsider);
        _approveTwo(pending);
        vm.prank(secretary);
        bytes32 replacement = gov.proposeReplaceCouncil(president, member);
        _approveTwo(replacement);
        gov.execute(replacement);
        assertFalse(gov.isCouncil(president));
        assertTrue(gov.isCouncil(member));
        assertEq(gov.council(0), member);
        assertTrue(registry.isMember(president));
        assertEq(gov.councilVersion(), 2);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(pending);
        vm.prank(vocal);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.approve(pending);
        vm.prank(president);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeAddMember(outsider);
        vm.prank(member);
        bytes32 removal = gov.proposeRemoveMember(president);
        vm.prank(member);
        gov.approve(removal);
        vm.prank(vocal);
        gov.approve(removal);
        gov.execute(removal);
        assertFalse(registry.isMember(president));
    }

    function testRejectInvalidReplacement() public {
        vm.startPrank(president);
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        gov.proposeReplaceCouncil(president, address(0));
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        gov.proposeReplaceCouncil(president, secretary);
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        gov.proposeReplaceCouncil(president, president);
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        gov.proposeReplaceCouncil(president, member);
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        gov.proposeReplaceCouncil(member, outsider);
        vm.stopPrank();
    }

    function testReplacementRevalidatesCandidateGeneration() public {
        _add(member);
        vm.prank(president);
        bytes32 id = gov.proposeReplaceCouncil(vocal, member);
        _approveTwo(id);
        bytes32 removal = _removeProposal(member);
        _approveTwo(removal);
        gov.execute(removal);
        vm.expectRevert(ClubGovernance.InvalidCouncil.selector);
        gov.execute(id);
        _add(member);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(id);
    }

    function testThresholdThreeRequiresAllAndInvalidatesPending() public {
        bytes32 old = _addProposal(member);
        _approveTwo(old);
        vm.prank(president);
        bytes32 change = gov.proposeSetThreshold(3);
        _approveTwo(change);
        gov.execute(change);
        assertEq(gov.threshold(), 3);
        assertEq(gov.councilVersion(), 2);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(old);
        bytes32 id = _addProposal(member);
        _approveTwo(id);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(id);
        vm.prank(vocal);
        gov.approve(id);
        gov.execute(id);
        vm.prank(vocal);
        bytes32 lower = gov.proposeSetThreshold(2);
        _approveTwo(lower);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(lower);
        vm.prank(vocal);
        gov.approve(lower);
        gov.execute(lower);
        assertEq(gov.threshold(), 2);
        assertEq(gov.councilVersion(), 3);
    }

    /// @dev A lost key is modelled by never sending from that account after setup.
    function testLostKeyCanBeReplacedAtTwoButBlocksRecoveryAtThree() public {
        _add(member);
        vm.prank(secretary);
        bytes32 replacement = gov.proposeReplaceCouncil(president, member);
        vm.prank(secretary);
        gov.approve(replacement);
        vm.prank(vocal);
        gov.approve(replacement);
        gov.execute(replacement);
        assertFalse(gov.isCouncil(president));
        assertTrue(gov.isCouncil(member));

        // Independent deployment: raise threshold before the president's key is lost.
        ClubGovernance strict = new ClubGovernance([president, secretary, vocal]);
        vm.prank(secretary);
        bytes32 change = strict.proposeSetThreshold(3);
        vm.prank(secretary);
        strict.approve(change);
        vm.prank(vocal);
        strict.approve(change);
        strict.execute(change);

        vm.prank(secretary);
        bytes32 lower = strict.proposeSetThreshold(2);
        vm.prank(secretary);
        strict.approve(lower);
        vm.prank(vocal);
        strict.approve(lower);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        strict.execute(lower);
        assertEq(strict.threshold(), 3);
        assertFalse(strict.getOperation(lower).executed);
        vm.warp(strict.getOperation(lower).expiresAt);
        vm.expectRevert(ClubGovernance.OperationExpired.selector);
        strict.execute(lower);
        assertEq(strict.threshold(), 3);
    }

    function testFuzzRejectInvalidThreshold(uint8 value) public {
        vm.assume(value != 3);
        vm.prank(president);
        vm.expectRevert(ClubGovernance.InvalidThreshold.selector);
        gov.proposeSetThreshold(value);
    }

    function testOperationDomainNonceAndImmutableParameters() public {
        bytes32 a = _addProposal(member);
        bytes32 b = _addProposal(member);
        assertTrue(a != b);
        ClubGovernance.Operation memory op = gov.getOperation(a);
        assertEq(op.nonce, 0);
        assertEq(gov.getOperation(b).nonce, 1);
        assertEq(
            a,
            keccak256(
                abi.encode(
                    block.chainid,
                    address(gov),
                    op.nonce,
                    op.version,
                    op.action,
                    op.account,
                    op.replacement,
                    op.newThreshold,
                    op.generation,
                    op.expiresAt
                )
            )
        );
        ClubGovernance other = new ClubGovernance([president, secretary, vocal]);
        vm.prank(president);
        assertTrue(other.proposeAddMember(member) != a);
        vm.expectRevert(ClubGovernance.UnknownOperation.selector);
        other.execute(a);
        _approveTwo(a);
        vm.chainId(block.chainid + 1);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(a);
    }

    function testFuzzMembershipRoundTrip(address account) public {
        vm.assume(account != address(0) && !gov.isCouncil(account));
        _add(account);
        assertEq(registry.membershipGeneration(account), 1);
        bytes32 id = _removeProposal(account);
        _approveTwo(id);
        gov.execute(id);
        assertFalse(registry.isMember(account));
        _add(account);
        assertTrue(registry.isMember(account));
        assertEq(registry.membershipGeneration(account), 3);
    }
}
