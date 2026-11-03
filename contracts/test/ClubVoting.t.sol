// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ClubVoting} from "../src/ClubVoting.sol";
import {IClubVoting} from "../src/interfaces/IClubVoting.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {CommunityProjects} from "../src/CommunityProjects.sol";
import {MockToken} from "../src/mocks/MockToken.sol";

contract WrongVotingReferences {
    address public governance;
    address public registry;

    constructor(address g, address r) {
        governance = g;
        registry = r;
    }
}

contract ClubVotingTest is Test {
    ClubGovernance internal g;
    ClubRegistry internal r;
    ClubVoting internal v;
    string internal constant URI = "https://example.org/consultation.json";
    bytes32 internal constant HASH = keccak256("public generic topic");

    function setUp() public {
        vm.warp(100);
        g = new ClubGovernance([address(1), address(2), address(3)]);
        r = g.registry();
        v = new ClubVoting(address(g));
        vm.prank(address(1));
        bytes32 id = g.proposeLinkVoting(address(v));
        execute(id);
    }

    function approve(bytes32 id) internal {
        vm.prank(address(1));
        g.approve(id);
        vm.prank(address(2));
        g.approve(id);
    }

    function execute(bytes32 id) internal {
        approve(id);
        g.execute(id);
    }

    function propose(uint8 days_) internal returns (bytes32) {
        vm.prank(address(1));
        return g.proposeOpenConsultation("Tema", URI, HASH, days_);
    }

    function open(uint8 days_) internal returns (uint256 id) {
        id = v.nextConsultationId();
        execute(propose(days_));
    }

    function add(address a) internal {
        vm.prank(address(1));
        bytes32 id = g.proposeAddMember(a);
        execute(id);
    }

    function remove(address a) internal {
        vm.prank(address(1));
        bytes32 id = g.proposeRemoveMember(a);
        execute(id);
    }

    function cast(uint256 id, address a, uint8 c) internal {
        vm.prank(a);
        v.vote(id, c);
    }

    function testHistoricalMembershipSameBlockAndReentry() public {
        assertEq(r.membershipRevision(), 3);
        assertEq(r.memberCountAt(0), 0);
        for (uint256 i; i <= 3; i++) {
            assertEq(r.memberCountAt(i), i);
        }
        assertFalse(r.isMemberAt(address(3), 2));
        bytes32 pending = propose(3);
        approve(pending);
        add(address(4));
        g.execute(pending);
        ClubVoting.Consultation memory c = v.getConsultation(1);
        assertEq(c.revision, 4);
        assertEq(c.electorate, 4);
        add(address(5));
        remove(address(4));
        assertTrue(v.isEligible(1, address(4)));
        assertFalse(v.isEligible(1, address(5)));
        cast(1, address(4), 1);
        add(address(4));
        vm.expectRevert(ClubVoting.AlreadyVoted.selector);
        cast(1, address(4), 2);
        assertEq(uint8(v.voteOf(1, address(4))), 1);
        vm.expectRevert(ClubVoting.Ineligible.selector);
        cast(1, address(5), 1);
        assertEq(r.memberCountAt(4), 4);
        assertTrue(r.isMemberAt(address(4), 4));
        assertFalse(r.isMemberAt(address(4), 6));
        vm.expectRevert(ClubRegistry.FutureRevision.selector);
        r.memberCountAt(99);
        vm.expectRevert(ClubRegistry.FutureRevision.selector);
        r.isMemberAt(address(9), 99);
        assertFalse(r.isMemberAt(address(9), r.membershipRevision()));
        remove(address(4));
        vm.warp(block.timestamp + 1 days);
        open(3);
        add(address(4));
        vm.expectRevert(ClubVoting.Ineligible.selector);
        cast(2, address(4), 1);
        assertEq(v.getConsultation(1).electorate, 4);
    }

    function testEligibleRemovedBeforeVotingAndGenerations() public {
        add(address(4));
        open(3);
        remove(address(4));
        cast(1, address(4), 3);
        for (uint256 i; i < 3; i++) {
            add(address(4));
            remove(address(4));
        }
        vm.expectRevert(ClubVoting.AlreadyVoted.selector);
        cast(1, address(4), 1);
        assertEq(v.getConsultation(1).abstain, 1);
        assertEq(r.memberCountAt(4), 4);
    }

    function testTimingCooldownRollbackAndIsolation() public {
        open(3);
        bytes32 pending = propose(14);
        approve(pending);
        vm.expectRevert(ClubVoting.Cooldown.selector);
        g.execute(pending);
        assertFalse(g.getOperation(pending).executed);
        assertEq(v.nextConsultationId(), 2);
        assertEq(v.lastOpenedAt(), 100);
        vm.warp(100 + 1 days - 1);
        vm.expectRevert(ClubVoting.Cooldown.selector);
        g.execute(pending);
        vm.warp(100 + 1 days);
        g.execute(pending);
        assertEq(v.getConsultation(2).closesAt, 100 + 15 days);
        cast(1, address(1), 1);
        cast(2, address(1), 2);
        assertEq(v.getConsultation(1).yes, 1);
        assertEq(v.getConsultation(2).no, 1);
        vm.warp(100 + 3 days - 1);
        cast(1, address(2), 3);
        assertEq(uint8(v.result(1)), uint8(ClubVoting.Result.Pending));
        vm.warp(100 + 3 days);
        vm.expectRevert(ClubVoting.Closed.selector);
        cast(1, address(3), 1);
        assertEq(uint8(v.result(1)), uint8(ClubVoting.Result.Favorable));
        assertEq(uint8(v.state(1)), uint8(ClubVoting.State.Closed));
        vm.warp(100 + 100 days);
        assertEq(uint8(v.result(1)), uint8(ClubVoting.Result.Favorable));
    }

    function testAccessValidationUnknownIdsAndNoEther() public {
        for (uint160 a = 1; a <= 5; a++) {
            vm.prank(address(a));
            vm.expectRevert(ClubVoting.OnlyLinkedGovernance.selector);
            v.openConsultation("Tema", URI, HASH, 3);
        }
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        g.proposeOpenConsultation("Tema", URI, HASH, 3);
        for (uint8 d; d < 16; d++) {
            if (d < 3 || d > 14) {
                vm.prank(address(1));
                vm.expectRevert(IClubVoting.InvalidDuration.selector);
                g.proposeOpenConsultation("Tema", URI, HASH, d);
            }
        }
        string[4] memory titles =
            [string(""), string(new bytes(121)), string("Tema"), string("Tema")];
        string[4] memory uris = [URI, URI, string(""), string(new bytes(257))];
        for (uint256 i; i < 4; i++) {
            vm.prank(address(1));
            vm.expectRevert(IClubVoting.InvalidContent.selector);
            g.proposeOpenConsultation(titles[i], uris[i], HASH, 3);
        }
        vm.prank(address(1));
        vm.expectRevert(IClubVoting.InvalidContent.selector);
        g.proposeOpenConsultation("Tema", URI, 0, 3);
        vm.expectRevert(ClubVoting.UnknownConsultation.selector);
        v.vote(0, 1);
        vm.expectRevert(ClubVoting.UnknownConsultation.selector);
        v.getConsultation(1);
        vm.expectRevert(ClubVoting.UnknownConsultation.selector);
        v.state(1);
        vm.expectRevert(ClubVoting.UnknownConsultation.selector);
        v.result(1);
        vm.expectRevert(ClubVoting.UnknownConsultation.selector);
        v.isEligible(1, address(1));
        vm.expectRevert(ClubVoting.UnknownConsultation.selector);
        v.voteOf(1, address(1));
        open(3);
        vm.expectRevert(ClubVoting.InvalidChoice.selector);
        cast(1, address(1), 0);
        vm.expectRevert(ClubVoting.InvalidChoice.selector);
        cast(1, address(1), 4);
        vm.expectRevert(ClubVoting.Ineligible.selector);
        cast(1, address(7), 1);
        vm.deal(address(this), 1 ether);
        (bool ok,) = address(v).call{value: 1}(abi.encodeCall(v.vote, (1, 1)));
        assertFalse(ok);
        (ok,) = address(v).call{value: 1}("");
        assertFalse(ok);
    }

    function testMetadataBoundariesAndEvents() public {
        string memory title = string(new bytes(120));
        string memory uri = string(new bytes(256));
        vm.prank(address(1));
        bytes32 id = g.proposeOpenConsultation(title, uri, HASH, 14);
        approve(id);
        vm.expectEmit(true, false, false, true, address(v));
        emit ClubVoting.ConsultationOpened(1, title, uri, HASH, 3, 3, 100, 100 + 14 days);
        g.execute(id);
        ClubVoting.Consultation memory c = v.getConsultation(1);
        assertEq(c.title, title);
        assertEq(c.uri, uri);
        assertEq(c.contentHash, HASH);
        vm.expectEmit(true, true, false, true, address(v));
        emit ClubVoting.VoteCast(1, address(1), 3);
        cast(1, address(1), 3);
        assertEq(uint8(v.voteOf(1, address(2))), 0);
        assertEq(uint8(v.voteOf(1, address(1))), 3);
    }

    function testLinkReferencesCompetitorsAndNoDeployerAuthority() public {
        ClubGovernance other = new ClubGovernance([address(1), address(2), address(3)]);
        ClubVoting candidate = new ClubVoting(address(other));
        ClubVoting competing = new ClubVoting(address(other));
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.VotingAlreadyLinked.selector);
        g.proposeLinkVoting(address(v));
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.InvalidVoting.selector);
        other.proposeLinkVoting(address(0));
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.InvalidVoting.selector);
        other.proposeLinkVoting(address(v));
        WrongVotingReferences wrong = new WrongVotingReferences(address(other), address(r));
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.InvalidVoting.selector);
        other.proposeLinkVoting(address(wrong));
        vm.prank(address(other));
        vm.expectRevert(ClubVoting.OnlyLinkedGovernance.selector);
        candidate.openConsultation("Tema", URI, HASH, 3);
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.VotingNotLinked.selector);
        other.proposeOpenConsultation("Tema", URI, HASH, 3);
        vm.prank(address(1));
        bytes32 a = other.proposeLinkVoting(address(candidate));
        vm.prank(address(1));
        bytes32 b = other.proposeLinkVoting(address(competing));
        vm.prank(address(1));
        other.approve(a);
        vm.prank(address(2));
        other.approve(a);
        other.execute(a);
        vm.prank(address(1));
        other.approve(b);
        vm.prank(address(2));
        other.approve(b);
        vm.expectRevert(ClubGovernance.VotingAlreadyLinked.selector);
        other.execute(b);
        assertFalse(other.getOperation(b).executed);
        vm.expectRevert(ClubVoting.InvalidGovernance.selector);
        new ClubVoting(address(0));
    }

    function testTypedDomainThresholdReplayExpiryAndVersion() public {
        bytes32 id = propose(3);
        ClubGovernance.Operation memory op = g.getOperation(id);
        ClubGovernance.VotingParameters memory p = g.getVotingParameters(id);
        assertEq(
            id,
            keccak256(
                abi.encode(
                    block.chainid, address(g), op.nonce, op.version, op.action, p, op.expiresAt
                )
            )
        );
        assertEq(op.approvals, 0);
        vm.prank(address(1));
        g.approve(id);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        g.execute(id);
        vm.prank(address(1));
        vm.expectRevert(ClubGovernance.AlreadyApproved.selector);
        g.approve(id);
        vm.prank(address(2));
        g.approve(id);
        vm.chainId(31338);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        g.execute(id);
        vm.chainId(op.chainId);
        g.execute(id);
        vm.expectRevert(ClubGovernance.AlreadyExecuted.selector);
        g.execute(id);
        bytes32 stale = propose(3);
        vm.prank(address(1));
        bytes32 change = g.proposeSetThreshold(3);
        execute(change);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        g.execute(stale);
        bytes32 three = propose(3);
        approve(three);
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        g.execute(three);
        vm.prank(address(3));
        g.approve(three);
        g.execute(three);
        bytes32 expired = propose(3);
        approve(expired);
        vm.prank(address(3));
        g.approve(expired);
        vm.warp(g.getOperation(expired).expiresAt);
        vm.expectRevert(ClubGovernance.OperationExpired.selector);
        g.execute(expired);
        assertEq(v.nextConsultationId(), 3);
    }

    function testNumericalTable() public {
        // N, yes, no, abstain, expected Result (enum: Pending=0).
        uint8[5][7] memory rows = [
            [6, 2, 1, 0, 2],
            [6, 1, 2, 0, 3],
            [5, 2, 0, 0, 1],
            [5, 1, 1, 1, 4],
            [5, 0, 0, 3, 4],
            [5, 1, 0, 2, 2],
            [6, 0, 0, 0, 1]
        ];
        for (uint256 row; row < rows.length; row++) {
            g = new ClubGovernance([address(1), address(2), address(3)]);
            r = g.registry();
            v = new ClubVoting(address(g));
            vm.prank(address(1));
            execute(g.proposeLinkVoting(address(v)));
            for (uint160 a = 4; a <= rows[row][0]; a++) {
                add(address(a));
            }
            open(3);
            uint160 voter = 1;
            for (uint8 choice = 1; choice <= 3; choice++) {
                for (uint256 n; n < rows[row][choice]; n++) {
                    cast(1, address(voter++), choice);
                }
            }
            assertEq(uint8(v.result(1)), 0);
            vm.warp(block.timestamp + 3 days);
            assertEq(uint8(v.result(1)), rows[row][4]);
        }
    }

    function testConsultationDoesNotChangeFundsPermissionsOrRefundsDuringPause() public {
        MockToken token = new MockToken();
        ClubTreasury t = new ClubTreasury(address(g), token);
        CommunityProjects projects = new CommunityProjects(address(g), token);
        vm.prank(address(1));
        execute(g.proposeLinkTreasury(address(t), address(token)));
        vm.prank(address(1));
        execute(g.proposeLinkProjects(address(projects), address(token)));
        add(address(4));
        vm.prank(address(1));
        execute(g.proposeCreateCategory(keccak256("Cancha")));
        token.mint(address(this), 100);
        token.approve(address(t), 100);
        t.deposit(100);
        vm.prank(address(1));
        execute(g.proposeAllocateBudget(keccak256("Cancha"), 50));
        vm.prank(address(1));
        execute(
            g.proposeGrantDelegate(address(4), keccak256("Cancha"), 10, block.timestamp + 10 days)
        );
        vm.prank(address(1));
        execute(g.proposeCreateProject(address(9), 100, block.timestamp + 1 days));
        token.mint(address(this), 10);
        token.approve(address(projects), 10);
        projects.contribute(1, 10);
        vm.prank(address(1));
        execute(g.proposeSetTreasuryPaused(true));
        vm.prank(address(1));
        execute(g.proposeSetProjectsPaused(true));
        open(3);
        cast(1, address(1), 1);
        cast(1, address(4), 1);
        assertEq(t.accountedFunds(), 100);
        assertEq(t.totalReserved(), 50);
        assertTrue(t.isDelegate(address(4), keccak256("Cancha")));
        vm.warp(block.timestamp + 3 days);
        assertEq(uint8(v.result(1)), 2);
        projects.claimRefund(1);
        assertEq(token.balanceOf(address(this)), 10);
        assertEq(token.balanceOf(address(t)), 100);
        assertEq(t.accountedFunds(), 100);
        assertEq(t.totalReserved(), 50);
        assertTrue(t.paused());
        assertTrue(projects.paused());
        assertEq(address(g.voting()), address(v));
        assertEq(g.threshold(), 2);
    }

    function testCouncilReplacementInvalidatesPendingButKeepsOpenedConsultation() public {
        add(address(4));
        open(3);
        bytes32 pending = propose(3);
        approve(pending);
        vm.prank(address(1));
        bytes32 replace = g.proposeReplaceCouncil(address(3), address(4));
        execute(replace);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        g.execute(pending);
        vm.prank(address(1));
        bytes32 leave = g.proposeRemoveMember(address(3));
        execute(leave);
        cast(1, address(3), 1);
        cast(1, address(4), 2);
        assertEq(v.getConsultation(1).electorate, 4);
        assertEq(v.getConsultation(1).yes, 1);
        assertEq(v.getConsultation(1).no, 1);
    }
}
