// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {MembershipFeesFixture} from "./ClubMembershipFees.t.sol";
import {ClubEligibility} from "../src/ClubEligibility.sol";

contract ClubEligibilityTest is MembershipFeesFixture {
    function testCurrentAndHistoricalRemainSeparate() public {
        ClubEligibility e = r.eligibility();
        assertFalse(e.hasValidMembership(ALICE));
        pay(ALICE);
        uint256 id = e.memberIdOf(ALICE);
        uint256 rev = r.membershipRevision();
        assertTrue(e.hasValidMembership(ALICE));
        assertTrue(e.canJoinNewVote(ALICE));
        vm.warp(DEC);
        assertEq(e.membershipStatus(ALICE), 2);
        vm.warp(DEC + 10 days);
        assertEq(e.membershipStatus(ALICE), 3);
        assertTrue(e.hasValidMembership(ALICE));
        assertFalse(e.canJoinNewVote(ALICE));
        vm.prank(address(g));
        r.removeMember(ALICE);
        assertFalse(e.hasValidMembership(ALICE));
        assertTrue(e.isEligibleAt(ALICE, rev, NOV));
        assertEq(e.eligibleCountAt(rev, NOV), 4);
        pay(ALICE);
        assertEq(e.memberIdOf(ALICE), id);
        assertTrue(e.canJoinNewVote(ALICE));
        assertEq(e.eligibleCountAt(rev, NOV), 4);
        assertFalse(e.isEligibleAt(address(5), rev, NOV));
        pay(address(5));
        assertFalse(e.isEligibleAt(address(5), rev, NOV));
    }

    function testFuzzHistoricalCountMatchesIndividuals(uint8 steps) public {
        uint256 count = bound(steps, 1, 30);
        uint256[] memory revisions = new uint256[](count);
        uint256[] memory dates = new uint256[](count);
        bool[6][] memory rolls = new bool[6][](count);
        for (uint256 j; j < count; ++j) {
            address a = address(uint160(4 + j % 3));
            if (j % 3 == 0 && r.isMember(a)) {
                vm.prank(address(g));
                r.removeMember(a);
            } else {
                vm.warp(block.timestamp + 31 days);
                pay(a);
            }
            revisions[j] = r.membershipRevision();
            dates[j] = block.timestamp;
            for (uint256 k; k < 6; ++k) {
                rolls[j][k] = r.isCurrent(address(uint160(k + 1)));
            }
        }
        for (uint256 j; j < count; ++j) {
            uint256 expected;
            for (uint256 k; k < 6; ++k) {
                bool eligible =
                    r.eligibility().isEligibleAt(address(uint160(k + 1)), revisions[j], dates[j]);
                assertEq(eligible, rolls[j][k]);
                if (eligible) ++expected;
            }
            assertEq(r.eligibility().eligibleCountAt(revisions[j], dates[j]), expected);
        }
    }
}
