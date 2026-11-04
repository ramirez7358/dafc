// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MembershipFeesFixture} from "./ClubMembershipFees.t.sol";
import {ClubBindingProposals as Binding} from "../src/ClubBindingProposals.sol";
import {AdversarialToken} from "./ClubTreasury.t.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";

contract BindingFixture is MembershipFeesFixture {
    Binding b;
    address constant RECIPIENT = address(8);
    bytes32 constant DIGEST = 0xf449646e49976ed7f73ffd49152c7f720223163149013c1941112ea4a9569784;
    uint256 constant WINDOW = 7 days;

    function setUp() public virtual override {
        super.setUp();
        b = t.bindingProposals();
        vm.prank(address(1));
        enact(g.proposeCreateCategory(CAT));
        pay(ALICE);
        pay(address(5));
        vm.prank(address(1));
        enact(g.proposeAllocateBudget(CAT, FEE));
    }

    function _open(uint256 proposal) internal returns (uint256) {
        vm.prank(address(1));
        return b.openCouncil(proposal, DIGEST, Binding.Payment(CAT, RECIPIENT, FEE));
    }

    function _council(uint256 id) internal {
        vm.prank(address(1));
        b.voteCouncil(id, true);
        vm.prank(address(2));
        b.voteCouncil(id, true);
        vm.warp(b.getRevision(id).councilClosesAt);
        b.closeCouncil(id);
    }

    function _members(uint256 id) internal {
        vm.prank(address(1));
        b.openMembers(id, abi.encodePacked(hex"01551220", DIGEST));
    }

    function _vote(uint256 id, address account, uint8 choice) internal {
        vm.prank(account);
        b.voteMembers(id, choice);
    }

    function _close(uint256 id) internal {
        vm.warp(b.getRevision(id).membersClosesAt);
        b.closeMembers(id);
    }
}

contract ClubBindingProposalsTest is BindingFixture {
    function testCouncilHistoryCancellationAndReplacement() public {
        vm.expectRevert(Binding.Ineligible.selector);
        b.openCouncil(0, DIGEST, Binding.Payment(CAT, RECIPIENT, FEE));
        uint256 first = _open(0);
        vm.expectRevert(Binding.ActiveRevision.selector);
        _open(1);
        vm.prank(address(2));
        vm.expectRevert(Binding.Ineligible.selector);
        b.cancel(first);
        vm.prank(address(1));
        b.cancel(first);
        uint256 second = _open(1);
        vm.prank(address(1));
        vm.expectRevert(Binding.WrongState.selector);
        b.voteCouncil(first, true);
        vm.prank(address(1));
        enact(g.proposeReplaceCouncil(address(3), ALICE));
        vm.prank(ALICE);
        vm.expectRevert(Binding.Ineligible.selector);
        b.voteCouncil(second, true);
        vm.prank(address(3));
        b.voteCouncil(second, true);
        vm.prank(address(3));
        vm.expectRevert(Binding.AlreadyVoted.selector);
        b.voteCouncil(second, false);
        vm.warp(b.getRevision(second).councilClosesAt);
        vm.prank(address(1));
        vm.expectRevert(Binding.OutsideWindow.selector);
        b.voteCouncil(second, true);
        b.closeCouncil(second);
        assertEq(uint256(b.getRevision(second).state), uint256(Binding.State.Rejected));
    }

    function testMoraAndHistoricalMemberSnapshot() public {
        vm.warp(DEC + 3 days);
        uint256 id = _open(0);
        _council(id);
        pay(address(1));
        vm.expectRevert(Binding.SmallCouncil.selector);
        _open(0);
        pay(address(2));
        pay(ALICE);
        _members(id);
        Binding.Revision memory snap = b.getRevision(id);
        assertEq(snap.electorate, 3);
        assertEq(snap.quorum, 2);
        pay(address(5));
        pay(address(6));
        vm.prank(address(1));
        enact(g.proposeRemoveMember(ALICE));
        _vote(id, ALICE, 1);
        vm.expectRevert(Binding.Ineligible.selector);
        _vote(id, address(5), 1);
        vm.expectRevert(Binding.Ineligible.selector);
        _vote(id, address(6), 1);
        _vote(id, address(2), 3);
        vm.expectRevert(Binding.AlreadyVoted.selector);
        _vote(id, ALICE, 2);
        _close(id);
        assertEq(uint256(b.getRevision(id).state), uint256(Binding.State.Approved));
    }

    function testReferenceRejectsAlteredBytesAndCodecAndRetries() public {
        uint256 id = _open(0);
        vm.expectRevert(Binding.OutsideWindow.selector);
        b.closeCouncil(id);
        _council(id);
        vm.expectRevert(Binding.Ineligible.selector);
        b.openMembers(id, abi.encodePacked(hex"01551220", DIGEST));
        bytes32 normalized = sha256("# Cancha\n");
        vm.startPrank(address(1));
        vm.expectRevert(Binding.InvalidReference.selector);
        b.openMembers(id, abi.encodePacked(hex"01551220", normalized));
        vm.expectRevert(Binding.InvalidReference.selector);
        b.openMembers(id, abi.encodePacked(hex"01701220", DIGEST));
        vm.stopPrank();
        _members(id);
        assertEq(b.contentReference(id), abi.encodePacked(hex"01551220", DIGEST));
    }

    function testPublicationDeadlineFromScheduledClose() public {
        uint256 id = _open(0);
        _council(id);
        vm.expectRevert(Binding.OutsideWindow.selector);
        b.expire(id);
        vm.warp(b.getRevision(id).councilClosesAt + WINDOW);
        vm.expectRevert(Binding.OutsideWindow.selector);
        _members(id);
        b.expire(id);
        _open(1);
    }

    function testFuzzOddQuorumAndMajority(uint8 yes, uint8 no, uint8 abstain) public {
        yes = uint8(bound(yes, 0, 5));
        no = uint8(bound(no, 0, 5 - yes));
        abstain = uint8(bound(abstain, 0, 5 - yes - no));
        uint256 id = _open(0);
        _council(id);
        _members(id);
        assertEq(b.getRevision(id).quorum, 3);
        for (uint256 i; i < yes + no + abstain; ++i) {
            _vote(id, address(uint160(i + 1)), i < yes ? 1 : i < yes + no ? 2 : 3);
        }
        _close(id);
        Binding.State expected = yes + no + abstain < 3
            ? Binding.State.NoQuorum
            : yes > no ? Binding.State.Approved : Binding.State.Rejected;
        assertEq(uint256(b.getRevision(id).state), uint256(expected));
    }

    function testExecutionRollbackRetryAndReplay() public {
        uint256 id = _open(0);
        vm.expectRevert(Binding.WrongState.selector);
        b.execute(id);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        t.payBinding(id);
        vm.prank(address(b));
        vm.expectRevert(Binding.WrongState.selector);
        t.payBinding(id);
        _council(id);
        _members(id);
        _vote(id, address(1), 1);
        _vote(id, address(2), 2);
        _vote(id, address(3), 1);
        _close(id);
        vm.prank(address(1));
        enact(g.proposeSetTreasuryPaused(true));
        vm.expectRevert(ClubTreasury.TreasuryPaused.selector);
        b.execute(id);
        vm.prank(address(1));
        enact(g.proposeSetTreasuryPaused(false));
        vm.prank(address(1));
        enact(g.proposeReleaseBudget(CAT, FEE));
        vm.expectRevert(ClubTreasury.InsufficientBudget.selector);
        b.execute(id);
        assertEq(uint256(b.getRevision(id).state), uint256(Binding.State.Approved));
        vm.prank(address(1));
        enact(g.proposeAllocateBudget(CAT, FEE));
        uint256 accounted = t.accountedFunds();
        vm.warp(b.getRevision(id).membersClosesAt + WINDOW - 1);
        b.execute(id);
        vm.expectRevert(Binding.WrongState.selector);
        b.execute(id);
        assertEq(t.accountedFunds(), accounted - FEE);
        assertEq(t.totalReserved(), 0);
        assertEq(t.remainingBudget(CAT), 0);
        assertEq(token.balanceOf(RECIPIENT), FEE);
    }

    function testLateCloseKeepsResultAndExecutionDeadline() public {
        uint256 id = _open(0);
        _council(id);
        _members(id);
        _vote(id, address(1), 1);
        _vote(id, address(2), 1);
        _vote(id, address(3), 3);
        vm.warp(b.getRevision(id).membersClosesAt + WINDOW);
        b.closeMembers(id);
        assertEq(uint256(b.getRevision(id).state), uint256(Binding.State.Approved));
        vm.expectRevert(Binding.OutsideWindow.selector);
        b.execute(id);
        b.expire(id);
        _open(1);
    }
}

contract BindingCallbackToken is AdversarialToken {
    bool public blockedReplay;
    bool public blockedDirect;

    function transfer(address to, uint256 amount) public override returns (bool) {
        ClubTreasury vault = ClubTreasury(msg.sender);
        (bool replay,) =
            address(vault.bindingProposals()).call(abi.encodeCall(Binding.execute, (1)));
        (bool direct,) = address(vault).call(abi.encodeCall(ClubTreasury.payBinding, (1)));
        blockedReplay = !replay;
        blockedDirect = !direct;
        return super.transfer(to, amount);
    }
}

contract ClubBindingInvariantTest is BindingFixture {
    function setUp() public override {
        super.setUp();
        BindingCallbackToken callback = new BindingCallbackToken();
        vm.etch(address(token), address(callback).code);
        uint256 id = _open(0);
        _council(id);
        _members(id);
        _vote(id, address(1), 1);
        _vote(id, address(2), 1);
        _vote(id, address(3), 3);
        _close(id);
        bytes4[] memory selectors = new bytes4[](2);
        selectors[0] = this.attemptExecution.selector;
        selectors[1] = this.attemptDirect.selector;
        targetSelector(FuzzSelector(address(this), selectors));
        targetContract(address(this));
    }

    function attemptExecution(address caller) external {
        vm.prank(caller);
        try b.execute(1) {} catch {}
    }

    function attemptDirect(uint256 id) external {
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        t.payBinding(id);
    }

    function invariant_ExactPaymentOnceAndImmutable() public view {
        Binding.Revision memory revision = b.getRevision(1);
        assertEq(revision.digest, DIGEST);
        assertEq(revision.payment.category, CAT);
        assertEq(revision.payment.recipient, RECIPIENT);
        assertEq(revision.payment.amount, FEE);
        bool executed = revision.state == Binding.State.Executed;
        assertTrue(executed || revision.state == Binding.State.Approved);
        assertEq(token.balanceOf(RECIPIENT), executed ? FEE : 0);
        assertEq(t.remainingBudget(CAT), executed ? 0 : FEE);
        assertEq(t.totalReserved(), executed ? 0 : FEE);
        assertEq(t.accountedFunds(), executed ? FEE : 2 * FEE);
        if (executed) {
            assertTrue(BindingCallbackToken(address(token)).blockedReplay());
            assertTrue(BindingCallbackToken(address(token)).blockedDirect());
        }
    }
}
