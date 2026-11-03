// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";

contract ClubRegistryTest is Test {
    ClubRegistry internal registry;
    address internal member = address(4);

    function setUp() public {
        registry = new ClubRegistry([address(1), address(2), address(3)]);
    }

    function testRejectZeroDuplicateAndInconsistentChanges() public {
        vm.expectRevert(ClubRegistry.ZeroAddress.selector);
        registry.addMember(address(0));
        vm.expectRevert(ClubRegistry.ZeroAddress.selector);
        registry.removeMember(address(0));
        vm.expectRevert(abi.encodeWithSelector(ClubRegistry.AlreadyMember.selector, address(1)));
        registry.addMember(address(1));
        vm.expectRevert(abi.encodeWithSelector(ClubRegistry.NotMember.selector, member));
        registry.removeMember(member);
        registry.addMember(member);
        registry.removeMember(member);
        vm.expectRevert(abi.encodeWithSelector(ClubRegistry.NotMember.selector, member));
        registry.removeMember(member);
        assertEq(registry.membershipGeneration(member), 2);
    }

    function testMembershipEventsAndReentry() public {
        vm.expectEmit(true, false, false, true, address(registry));
        emit ClubRegistry.MemberAdded(member, 1);
        registry.addMember(member);
        vm.expectEmit(true, false, false, true, address(registry));
        emit ClubRegistry.MemberRemoved(member, 2);
        registry.removeMember(member);
        vm.expectEmit(true, false, false, true, address(registry));
        emit ClubRegistry.MemberAdded(member, 3);
        registry.addMember(member);
    }

    function testRejectInvalidBootstrap() public {
        vm.expectRevert(ClubRegistry.ZeroAddress.selector);
        new ClubRegistry([address(1), address(0), address(3)]);
        vm.expectRevert(abi.encodeWithSelector(ClubRegistry.AlreadyMember.selector, address(1)));
        new ClubRegistry([address(1), address(2), address(1)]);
    }

    function testUnauthorizedCannotChangeGeneration() public {
        vm.startPrank(member);
        vm.expectRevert(ClubRegistry.OnlyGovernance.selector);
        registry.addMember(member);
        vm.expectRevert(ClubRegistry.OnlyGovernance.selector);
        registry.removeMember(address(1));
        vm.stopPrank();
        assertEq(registry.membershipGeneration(member), 0);
        assertEq(registry.membershipGeneration(address(1)), 1);
    }

    function testFuzzHistorySearchAndFailedMutationRollback(uint8 raw) public {
        uint256 mutations = bound(raw, 1, 96);
        for (uint256 i; i < mutations; i++) {
            if (i % 2 == 0) registry.addMember(member);
            else registry.removeMember(member);
        }
        assertEq(registry.membershipRevision(), 3 + mutations);
        for (uint256 revision; revision <= 3 + mutations; revision++) {
            bool active = revision > 3 && revision % 2 == 0;
            assertEq(registry.isMemberAt(member, revision), active);
            uint256 founders = revision < 3 ? revision : 3;
            assertEq(registry.memberCountAt(revision), founders + (active ? 1 : 0));
        }
        uint256 before = registry.membershipRevision();
        vm.expectRevert(abi.encodeWithSelector(ClubRegistry.AlreadyMember.selector, address(1)));
        registry.addMember(address(1));
        assertEq(registry.membershipRevision(), before);
    }
}
