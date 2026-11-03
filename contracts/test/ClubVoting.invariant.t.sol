// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";
import {ClubVoting} from "../src/ClubVoting.sol";

/// @dev Independent event-free model of admission history and each wallet's vote.
contract VotingHandler is Test {
    ClubGovernance public g;
    ClubRegistry public r;
    ClubVoting public v;
    bool[8][] private history;

    struct Model {
        uint256 revision;
        uint256 electorate;
        uint256 openedAt;
        uint256 closesAt;
        uint256 yes;
        uint256 no;
        uint256 abstain;
    }
    Model[] private consultations;
    mapping(uint256 => mapping(uint256 => uint8)) private votes;
    uint256 private sampledRevision;
    uint256 private lastOpening;
    bytes32 private constant HASH = keccak256("Generic public consultation");

    constructor(ClubGovernance governance, ClubVoting voting) {
        g = governance;
        r = g.registry();
        v = voting;
        bool[8] memory initial;
        history.push(initial);
        for (uint256 i; i < 3; i++) {
            initial[i] = true;
            history.push(initial);
        }
    }

    function _execute(bytes32 id) private {
        vm.prank(address(1));
        g.approve(id);
        vm.prank(address(2));
        g.approve(id);
        g.execute(id);
    }

    function mutate(uint256 seed) external {
        uint256 i = 3 + seed % 5;
        bool[8] memory next = history[history.length - 1];
        vm.prank(address(1));
        bytes32 id = next[i]
            ? g.proposeRemoveMember(address(uint160(i + 1)))
            : g.proposeAddMember(address(uint160(i + 1)));
        _execute(id);
        next[i] = !next[i];
        history.push(next);
        sampledRevision = seed % history.length;
        assertHistory(sampledRevision);
    }

    function open(uint256 seed) external {
        uint8 days_ = uint8(3 + seed % 12);
        vm.prank(address(1));
        bytes32 id =
            g.proposeOpenConsultation("Tema", "https://example.org/topic.json", HASH, days_);
        vm.prank(address(1));
        g.approve(id);
        vm.prank(address(2));
        g.approve(id);
        bool expected = consultations.length == 0 || block.timestamp >= lastOpening + 1 days;
        try g.execute(id) {
            assertTrue(expected, "unexpected opening");
            uint256 count;
            for (uint256 i; i < 8; i++) {
                if (history[history.length - 1][i]) count++;
            }
            consultations.push(
                Model(
                    history.length - 1,
                    count,
                    block.timestamp,
                    block.timestamp + uint256(days_) * 1 days,
                    0,
                    0,
                    0
                )
            );
            lastOpening = block.timestamp;
        } catch {
            assertFalse(expected, "opening unexpectedly rejected");
            assertFalse(g.getOperation(id).executed);
        }
    }

    function cast(uint256 seed, uint256 who, uint8 rawChoice) external {
        if (consultations.length == 0) return;
        uint256 index = seed % consultations.length;
        uint256 i = who % 9; // includes a wallet that never joins
        uint8 choice = rawChoice % 5;
        Model storage m = consultations[index];
        bool expected = block.timestamp < m.closesAt && i < 8 && history[m.revision][i]
            && votes[index][i] == 0 && choice > 0 && choice < 4;
        vm.prank(address(uint160(i + 1)));
        try v.vote(index + 1, choice) {
            assertTrue(expected, "unexpected vote");
            votes[index][i] = choice;
            if (choice == 1) m.yes++;
            else if (choice == 2) m.no++;
            else m.abstain++;
        } catch {
            assertFalse(expected, "eligible vote unexpectedly rejected");
        }
    }

    function advance(uint256 delta) external {
        vm.warp(block.timestamp + delta % (4 days + 1));
    }

    function assertHistory(uint256 revision) public view {
        uint256 count;
        for (uint256 i; i < 8; i++) {
            assertEq(r.isMemberAt(address(uint160(i + 1)), revision), history[revision][i]);
            if (history[revision][i]) count++;
        }
        assertEq(r.memberCountAt(revision), count);
    }

    function assertModel() external view {
        assertEq(r.membershipRevision(), history.length - 1);
        assertHistory(0);
        assertHistory(sampledRevision);
        assertHistory(history.length - 1);
        assertEq(v.nextConsultationId(), consultations.length + 1);
        for (uint256 index; index < consultations.length; index++) {
            Model memory m = consultations[index];
            ClubVoting.Consultation memory c = v.getConsultation(index + 1);
            assertEq(c.revision, m.revision);
            assertEq(c.electorate, m.electorate);
            assertEq(c.openedAt, m.openedAt);
            assertEq(c.closesAt, m.closesAt);
            assertEq(c.title, "Tema");
            assertEq(c.uri, "https://example.org/topic.json");
            assertEq(c.contentHash, HASH);
            assertEq(c.yes, m.yes);
            assertEq(c.no, m.no);
            assertEq(c.abstain, m.abstain);
            assertLe(c.yes + c.no + c.abstain, m.electorate);
            uint8 expected;
            if (block.timestamp >= m.closesAt) {
                if ((m.yes + m.no + m.abstain) * 2 < m.electorate) expected = 1;
                else if (m.yes > m.no) expected = 2;
                else if (m.no > m.yes) expected = 3;
                else expected = 4;
            }
            assertEq(uint8(v.result(index + 1)), expected);
            for (uint256 i; i < 8; i++) {
                assertEq(uint8(v.voteOf(index + 1, address(uint160(i + 1)))), votes[index][i]);
                assertEq(v.isEligible(index + 1, address(uint160(i + 1))), history[m.revision][i]);
            }
        }
    }
}

contract ClubVotingInvariantTest is StdInvariant, Test {
    VotingHandler private handler;

    function setUp() public {
        ClubGovernance g = new ClubGovernance([address(1), address(2), address(3)]);
        ClubVoting v = new ClubVoting(address(g));
        vm.prank(address(1));
        bytes32 id = g.proposeLinkVoting(address(v));
        vm.prank(address(1));
        g.approve(id);
        vm.prank(address(2));
        g.approve(id);
        g.execute(id);
        handler = new VotingHandler(g, v);
        bytes4[] memory selectors = new bytes4[](4);
        selectors[0] = handler.mutate.selector;
        selectors[1] = handler.open.selector;
        selectors[2] = handler.cast.selector;
        selectors[3] = handler.advance.selector;
        targetSelector(FuzzSelector(address(handler), selectors));
        targetContract(address(handler));
    }

    function invariantHistoricalElectorateUniqueVotesImmutableConsultationsAndStableResults()
        public
        view
    {
        handler.assertModel();
    }
}
