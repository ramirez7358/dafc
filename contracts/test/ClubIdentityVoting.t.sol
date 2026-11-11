// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {BindingFixture} from "./ClubBindingProposals.t.sol";
import {ClubBindingProposals as Binding} from "../src/ClubBindingProposals.sol";
import {ClubVoting} from "../src/ClubVoting.sol";

contract ClubIdentityVotingTest is BindingFixture {
    function testConsultationIdentitySurvivesExitAndReentry() public {
        uint256 id = open();
        uint256 memberId = r.membership().memberIdOf(ALICE);
        vm.prank(address(g));
        r.removeMember(ALICE);
        (bool eligible, bool voted) = r.eligibility().consultationParticipation(id, ALICE);
        assertTrue(eligible);
        assertFalse(voted);
        vm.prank(ALICE);
        v.vote(id, 1);
        pay(ALICE);
        assertEq(r.membership().memberIdOf(ALICE), memberId);
        vm.prank(ALICE);
        vm.expectRevert(ClubVoting.AlreadyVoted.selector);
        v.vote(id, 2);
        (eligible, voted) = r.eligibility().consultationParticipation(id, ALICE);
        assertTrue(eligible);
        assertTrue(voted);
        assertEq(v.getConsultation(id).yes, 1);
    }

    function testBindingIdentityVoteAndEligibilityProjection() public {
        uint256 id = _open(0);
        _council(id);
        _members(id);
        uint256 memberId = r.membership().memberIdOf(ALICE);
        vm.prank(address(g));
        r.removeMember(ALICE);
        (bool eligible, bool voted) = r.eligibility().bindingParticipation(id, ALICE);
        assertTrue(eligible);
        assertFalse(voted);
        _vote(id, ALICE, 1);
        pay(ALICE);
        assertEq(r.membership().memberIdOf(ALICE), memberId);
        vm.expectRevert(Binding.AlreadyVoted.selector);
        _vote(id, ALICE, 2);
        (eligible, voted) = r.eligibility().bindingParticipation(id, ALICE);
        assertTrue(eligible);
        assertTrue(voted);
        assertEq(b.getRevision(id).yes, 1);
        assertEq(b.memberVoteOf(id, ALICE), 1);
    }
}
