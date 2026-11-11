// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {Test} from "forge-std/Test.sol";
import {ClubMembership} from "../src/ClubMembership.sol";

contract MembershipHarness is ClubMembership {
    function move(address to, uint256 token) external {
        _update(to, token, address(0));
    }
}

contract ClubMembershipTest is Test {
    MembershipHarness m;
    address constant A = address(11);

    function setUp() public {
        m = new MembershipHarness();
    }

    function testIdentityValidityAndMetadata() public {
        uint256 id = m.activate(A);
        uint256 token = m.tokenOf(id);
        assertTrue(id != token);
        assertEq(m.controllerOf(id), A);
        assertEq(m.memberOfToken(token), id);
        assertTrue(m.locked(token));
        assertTrue(m.supportsInterface(0x80ac58cd));
        assertTrue(m.supportsInterface(0xb45a3c0e));
        assertTrue(m.supportsInterface(0x5b5e139f));
        assertFalse(m.supportsInterface(0xffffffff));
        assertEq(
            m.tokenURI(token),
            'data:application/json;utf8,{"name":"DAFC Carnet","description":"Non-transferable institutional membership. No proof of unique person or current voting rights."}'
        );
        m.invalidate(A);
        assertFalse(m.valid(id));
        assertEq(m.ownerOf(token), A);
        assertEq(m.activate(A), id);
        assertEq(m.balanceOf(A), 1);
        assertEq(m.nextMemberId(), 2);
        vm.expectRevert(ClubMembership.InvalidMembership.selector);
        m.activate(A);
    }

    function testAllTransferAndApprovalRoutesBlocked() public {
        uint256 token = m.tokenOf(m.activate(A));
        vm.startPrank(A);
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.transferFrom(A, address(12), token);
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.safeTransferFrom(A, address(12), token);
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.safeTransferFrom(A, address(12), token, "x");
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.approve(address(12), token);
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.setApprovalForAll(address(12), true);
        vm.stopPrank();
        vm.prank(address(12));
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.transferFrom(A, address(12), token);
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.move(address(12), token);
        vm.expectRevert(ClubMembership.Soulbound.selector);
        m.move(address(0), token);
        assertEq(m.getApproved(token), address(0));
        assertFalse(m.isApprovedForAll(A, address(12)));
    }

    function testUnauthorizedAndNonexistent() public {
        vm.prank(A);
        vm.expectRevert(ClubMembership.OnlyRegistry.selector);
        m.activate(A);
        vm.prank(A);
        vm.expectRevert(ClubMembership.OnlyRegistry.selector);
        m.invalidate(A);
        vm.expectRevert();
        m.locked(0);
        vm.expectRevert();
        m.tokenURI(0);
        vm.expectRevert(ClubMembership.InvalidMembership.selector);
        m.activate(address(0));
    }
}
