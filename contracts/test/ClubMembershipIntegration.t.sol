// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {MembershipFeesFixture} from "./ClubMembershipFees.t.sol";
import {ClubMembership} from "../src/ClubMembership.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";
import {IERC721Receiver} from "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract MembershipReceiver is IERC721Receiver {
    ClubRegistry r;
    bool reject;
    bool public reentryBlocked;

    constructor(ClubRegistry registry, bool reject_) {
        r = registry;
        reject = reject_;
    }

    function pay(IERC20 token, address treasury, uint256 fee) external {
        token.approve(treasury, fee);
        r.payMonthlyFee();
    }

    function onERC721Received(address, address, uint256 id, bytes calldata)
        external
        returns (bytes4)
    {
        require(!reject, "reject carnet");
        (bool ok,) = address(r).call(abi.encodeCall(r.payMonthlyFee, ()));
        reentryBlocked = !ok;
        require(r.isMember(address(this)), "incomplete registry");
        ClubMembership m = ClubMembership(msg.sender);
        require(m.valid(m.memberOfToken(id)), "incomplete identity");
        (ok,) = msg.sender.call(abi.encodeCall(m.transferFrom, (address(this), address(99), id)));
        require(!ok, "transfer escaped");
        return IERC721Receiver.onERC721Received.selector;
    }
}

contract ClubMembershipIntegrationTest is MembershipFeesFixture {
    function testAtomicAdmissionRenewalRemovalAndReentry() public {
        ClubMembership m = r.membership();
        assertEq(m.balanceOf(address(1)), 1);
        pay(ALICE);
        uint256 id = m.memberIdOf(ALICE);
        uint256 tokenId = m.tokenOf(id);
        uint256 next = m.nextTokenId();
        vm.warp(DEC + 10 days);
        assertEq(r.membershipStatus(ALICE), 3);
        assertEq(m.ownerOf(tokenId), ALICE);
        assertTrue(m.valid(id));
        pay(ALICE);
        assertTrue(r.isCurrent(ALICE));
        assertEq(m.nextTokenId(), next);
        vm.prank(address(g));
        r.removeMember(ALICE);
        assertFalse(m.valid(id));
        assertEq(m.ownerOf(tokenId), ALICE);
        pay(ALICE);
        assertTrue(m.valid(id));
        assertEq(m.memberIdOf(ALICE), id);
        assertEq(m.tokenOf(id), tokenId);
        assertEq(m.balanceOf(ALICE), 1);
        assertEq(m.nextTokenId(), next);
        assertEq(r.membershipGeneration(ALICE), 3);
    }

    function testPaymentFailureRollsBackIdentityAndMint() public {
        approveAdmission(ALICE);
        ClubMembership m = r.membership();
        uint256 next = m.nextMemberId();
        token.setMode(1);
        vm.prank(ALICE);
        vm.expectRevert();
        r.payMonthlyFee();
        assertEq(m.memberIdOf(ALICE), 0);
        assertEq(m.balanceOf(ALICE), 0);
        assertEq(m.nextMemberId(), next);
    }

    function testReceiverFailureRollsBackAndCallbackCannotReenter() public {
        MembershipReceiver bad = new MembershipReceiver(r, true);
        approveAdmission(address(bad));
        token.mint(address(bad), FEE);
        uint256 rev = r.membershipRevision();
        vm.expectRevert();
        bad.pay(token, address(t), FEE);
        assertEq(r.membershipRevision(), rev);
        assertEq(r.membership().memberIdOf(address(bad)), 0);
        assertEq(t.accountedFunds(), 0);
        assertEq(token.balanceOf(address(bad)), FEE);
        MembershipReceiver good = new MembershipReceiver(r, false);
        approveAdmission(address(good));
        token.mint(address(good), FEE);
        good.pay(token, address(t), FEE);
        assertTrue(good.reentryBlocked());
        assertEq(t.accountedFunds(), FEE);
    }
}
