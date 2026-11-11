// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {Test} from "forge-std/Test.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";
import {ClubMembership} from "../src/ClubMembership.sol";

contract MembershipIdentityHandler is Test {
    ClubRegistry public r;
    mapping(address => bool) public active;
    mapping(address => uint256) public identity;
    uint256 public issued = 3;

    constructor() {
        r = new ClubRegistry([address(1), address(2), address(3)]);
    }

    function toggle(uint8 seed) external {
        address a = address(uint160(4 + seed % 8));
        if (active[a]) {
            r.removeMember(a);
            active[a] = false;
        } else {
            r.addMember(a);
            active[a] = true;
            if (identity[a] == 0) identity[a] = ++issued;
        }
    }

    function transfer(uint8 seed) external {
        address a = address(uint160(4 + seed % 8));
        if (identity[a] == 0) return;
        ClubMembership m = r.membership();
        uint256 token = m.tokenOf(identity[a]);
        vm.prank(a);
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.safeTransferFrom(a, address(99), token);
    }
}

contract ClubMembershipInvariantTest is Test {
    MembershipIdentityHandler h;

    function setUp() public {
        h = new MembershipIdentityHandler();
        targetContract(address(h));
    }

    function invariantStableIdentityOwnershipAndValidity() public view {
        ClubMembership m = h.r().membership();
        assertEq(m.nextMemberId(), h.issued() + 1);
        for (uint256 i = 4; i < 12; ++i) {
            address a = address(uint160(i));
            uint256 id = h.identity(a);
            assertEq(m.memberIdOf(a), id);
            assertEq(h.r().isMember(a), h.active(a));
            assertEq(m.valid(id), h.active(a));
            assertEq(m.balanceOf(a), id == 0 ? 0 : 1);
            if (id != 0) {
                assertEq(m.ownerOf(m.tokenOf(id)), a);
                assertEq(m.controllerOf(id), a);
                assertEq(m.memberOfToken(m.tokenOf(id)), id);
                assertTrue(m.locked(m.tokenOf(id)));
            }
        }
    }
}
