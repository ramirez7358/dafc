// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IClubEligibility} from "./interfaces/IClubEligibility.sol";
import {ClubRegistry} from "./ClubRegistry.sol";
import {IClubVoting} from "./interfaces/IClubVoting.sol";

interface IVotingGovernance {
    function registry() external view returns (address);
    function voting() external view returns (address);
}

/// @notice Public, non-binding consultations. No custody or execution authority.
contract ClubVoting is IClubVoting {
    enum State {
        Open,
        Closed
    }
    // Pending is explicitly partial: even unanimous voting never closes early.
    enum Result {
        Pending,
        NoQuorum,
        Favorable,
        Unfavorable,
        Inconclusive
    }
    enum Choice {
        None,
        Yes,
        No,
        Abstain
    }

    struct Consultation {
        string title;
        string uri;
        bytes32 contentHash;
        uint256 revision;
        uint256 electorate;
        uint256 openedAt;
        uint256 closesAt;
        uint256 yes;
        uint256 no;
        uint256 abstain;
    }
    error InvalidGovernance();
    error OnlyLinkedGovernance();
    error UnknownConsultation();
    error Cooldown();
    error Closed();
    error Ineligible();
    error AlreadyVoted();
    error InvalidChoice();
    error EmptyElectorate();

    event ConsultationOpened(
        uint256 indexed id,
        string title,
        string uri,
        bytes32 contentHash,
        uint256 revision,
        uint256 electorate,
        uint256 openedAt,
        uint256 closesAt
    );
    event VoteCast(uint256 indexed id, address indexed account, uint8 choice);

    address public immutable governance;
    address public immutable registry;
    IClubEligibility public immutable eligibility;
    uint256 public constant OPENING_INTERVAL = 1 days;
    uint256 public nextConsultationId = 1;
    uint256 public lastOpenedAt;
    mapping(uint256 => Consultation) private _consultations;
    mapping(uint256 => mapping(uint256 => Choice)) private _votes;

    constructor(address governance_) {
        if (governance_.code.length == 0) revert InvalidGovernance();
        address registry_ = IVotingGovernance(governance_).registry();
        if (registry_.code.length == 0 || ClubRegistry(registry_).governance() != governance_) {
            revert InvalidGovernance();
        }
        governance = governance_;
        registry = registry_;
        eligibility = IClubEligibility(address(ClubRegistry(registry_).eligibility()));
    }

    function openConsultation(
        string calldata title,
        string calldata uri,
        bytes32 contentHash,
        uint8 durationDays
    ) external returns (uint256 id) {
        if (msg.sender != governance || IVotingGovernance(governance).voting() != address(this)) {
            revert OnlyLinkedGovernance();
        }
        if (
            bytes(title).length == 0 || bytes(title).length > 120 || bytes(uri).length == 0
                || bytes(uri).length > 256 || contentHash == 0
        ) revert InvalidContent();
        if (durationDays < 3 || durationDays > 14) revert InvalidDuration();
        if (nextConsultationId > 1 && block.timestamp < lastOpenedAt + OPENING_INTERVAL) {
            revert Cooldown();
        }
        uint256 revision = ClubRegistry(registry).membershipRevision();
        uint256 electorate = eligibility.eligibleCountAt(revision, block.timestamp);
        if (electorate == 0) revert EmptyElectorate();
        id = nextConsultationId++;
        uint256 closesAt = block.timestamp + uint256(durationDays) * 1 days;
        _consultations[id] = Consultation(
            title, uri, contentHash, revision, electorate, block.timestamp, closesAt, 0, 0, 0
        );
        lastOpenedAt = block.timestamp;
        emit ConsultationOpened(
            id, title, uri, contentHash, revision, electorate, block.timestamp, closesAt
        );
    }

    function vote(uint256 id, uint8 choice) external {
        Consultation storage c = _known(id);
        if (block.timestamp >= c.closesAt) revert Closed();
        if (choice < uint8(Choice.Yes) || choice > uint8(Choice.Abstain)) revert InvalidChoice();
        if (!eligibility.isEligibleAt(msg.sender, c.revision, c.openedAt)) {
            revert Ineligible();
        }
        uint256 memberId = eligibility.memberIdOf(msg.sender);
        if (_votes[id][memberId] != Choice.None) revert AlreadyVoted();
        _votes[id][memberId] = Choice(choice);
        if (choice == uint8(Choice.Yes)) ++c.yes;
        else if (choice == uint8(Choice.No)) ++c.no;
        else ++c.abstain;
        emit VoteCast(id, msg.sender, choice);
    }

    function getConsultation(uint256 id) external view returns (Consultation memory) {
        return _known(id);
    }

    function state(uint256 id) external view returns (State) {
        return block.timestamp < _known(id).closesAt ? State.Open : State.Closed;
    }

    function result(uint256 id) external view returns (Result) {
        Consultation storage c = _known(id);
        if (block.timestamp < c.closesAt) return Result.Pending;
        if (c.yes + c.no + c.abstain < c.electorate / 2 + c.electorate % 2) return Result.NoQuorum;
        if (c.yes > c.no) return Result.Favorable;
        if (c.no > c.yes) return Result.Unfavorable;
        return Result.Inconclusive;
    }

    function isEligible(uint256 id, address account) external view returns (bool) {
        Consultation storage c = _known(id);
        return eligibility.isEligibleAt(account, c.revision, c.openedAt);
    }

    function voteOf(uint256 id, address account) external view returns (Choice) {
        _known(id);
        return _votes[id][eligibility.memberIdOf(account)];
    }

    function _known(uint256 id) private view returns (Consultation storage c) {
        if (id == 0 || id >= nextConsultationId) revert UnknownConsultation();
        return _consultations[id];
    }
}
