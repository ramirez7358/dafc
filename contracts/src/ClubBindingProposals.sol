// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IClubEligibility} from "./interfaces/IClubEligibility.sol";
import {ClubRegistry} from "./ClubRegistry.sol";

interface IBindingGovernance {
    function council(uint256 index) external view returns (address);
    function isCouncil(address account) external view returns (bool);
    function registry() external view returns (ClubRegistry);
}

interface IBindingTreasury {
    function categoryExists(bytes32 category) external view returns (bool);
    function payBinding(uint256 revisionId) external;
}

/// @notice Two ballots over a frozen mock payment and SHA-256 content commitment.
contract ClubBindingProposals {
    enum State {
        Unknown,
        Council,
        Publication,
        Members,
        Rejected,
        Cancelled,
        NoQuorum,
        Approved,
        Executed,
        Expired
    }

    struct Payment {
        bytes32 category;
        address recipient;
        uint256 amount;
    }

    struct Revision {
        uint256 proposalId;
        address author;
        bytes32 digest;
        Payment payment;
        State state;
        uint256 councilClosesAt;
        uint256 councilThreshold;
        uint256 councilYes;
        uint256 membersOpenedAt;
        uint256 membersClosesAt;
        uint256 membershipRevision;
        uint256 electorate;
        uint256 quorum;
        uint256 yes;
        uint256 no;
        uint256 abstain;
    }

    error Ineligible();
    error InvalidPayment();
    error InvalidDigest();
    error InvalidReference();
    error UnknownProposal();
    error ActiveRevision();
    error WrongState();
    error OutsideWindow();
    error AlreadyVoted();
    error InvalidChoice();
    error SmallCouncil();
    error EmptyElectorate();
    error OnlyTreasury();

    event RevisionOpened(
        uint256 indexed id,
        uint256 indexed proposalId,
        address indexed author,
        bytes32 digest,
        bytes32 category,
        address recipient,
        uint256 amount,
        uint256 closesAt
    );
    event CouncilVote(uint256 indexed id, address indexed voter, bool support);
    event MembersOpened(
        uint256 indexed id, bytes cid, uint256 electorate, uint256 quorum, uint256 closesAt
    );
    event MemberVote(uint256 indexed id, address indexed voter, uint8 choice);
    event StateChanged(uint256 indexed id, State state);

    uint256 public constant WINDOW = 7 days;
    IBindingGovernance public immutable governance;
    ClubRegistry public immutable registry;
    IClubEligibility public immutable eligibility;
    IBindingTreasury public immutable treasury;
    uint256 public nextProposalId = 1;
    uint256 public nextRevisionId = 1;
    mapping(uint256 => uint256) public latestRevision;
    mapping(uint256 => Revision) private _revisions;
    mapping(uint256 => mapping(address => bool)) public councilEligible;
    mapping(uint256 => mapping(address => uint8)) public councilVoteOf;
    mapping(uint256 => mapping(uint256 => uint8)) private _memberVotes;
    uint256 private _executing;

    constructor(IBindingGovernance governance_) {
        governance = governance_;
        registry = governance_.registry();
        eligibility = IClubEligibility(address(registry.eligibility()));
        treasury = IBindingTreasury(msg.sender);
    }

    modifier onlyCurrentCouncil() {
        if (!governance.isCouncil(msg.sender) || !registry.isCurrent(msg.sender)) {
            revert Ineligible();
        }
        _;
    }

    function openCouncil(uint256 proposalId, bytes32 digest, Payment calldata payment)
        external
        onlyCurrentCouncil
        returns (uint256 id)
    {
        if (digest == 0) revert InvalidDigest();
        if (
            payment.amount == 0 || payment.recipient == address(0)
                || payment.recipient == address(treasury)
                || !treasury.categoryExists(payment.category)
        ) revert InvalidPayment();
        if (proposalId == 0) {
            proposalId = nextProposalId++;
        } else {
            uint256 previous = latestRevision[proposalId];
            if (previous == 0) revert UnknownProposal();
            State state = _revisions[previous].state;
            if (
                state == State.Council || state == State.Publication || state == State.Members
                    || state == State.Approved
            ) revert ActiveRevision();
        }
        id = nextRevisionId++;
        uint256 count;
        for (uint256 i; i < 3; ++i) {
            address account = governance.council(i);
            if (registry.isCurrent(account)) {
                councilEligible[id][account] = true;
                ++count;
            }
        }
        if (count < 2) revert SmallCouncil();
        latestRevision[proposalId] = id;
        Revision storage r = _revisions[id];
        r.proposalId = proposalId;
        r.author = msg.sender;
        r.digest = digest;
        r.payment = payment;
        r.state = State.Council;
        r.councilClosesAt = block.timestamp + WINDOW;
        r.councilThreshold = count / 2 + 1;
        emit RevisionOpened(
            id,
            proposalId,
            msg.sender,
            digest,
            payment.category,
            payment.recipient,
            payment.amount,
            r.councilClosesAt
        );
    }

    function getRevision(uint256 id) external view returns (Revision memory) {
        return _revisions[id];
    }

    function voteCouncil(uint256 id, bool support) external {
        Revision storage r = _at(id, State.Council);
        if (block.timestamp >= r.councilClosesAt) revert OutsideWindow();
        if (!councilEligible[id][msg.sender]) revert Ineligible();
        if (councilVoteOf[id][msg.sender] != 0) revert AlreadyVoted();
        councilVoteOf[id][msg.sender] = support ? 1 : 2;
        if (support) ++r.councilYes;
        emit CouncilVote(id, msg.sender, support);
    }

    function cancel(uint256 id) external onlyCurrentCouncil {
        Revision storage r = _at(id, State.Council);
        if (msg.sender != r.author) revert Ineligible();
        if (block.timestamp >= r.councilClosesAt) revert OutsideWindow();
        _set(id, r, State.Cancelled);
    }

    function closeCouncil(uint256 id) external {
        Revision storage r = _at(id, State.Council);
        if (block.timestamp < r.councilClosesAt) revert OutsideWindow();
        _set(id, r, r.councilYes >= r.councilThreshold ? State.Publication : State.Rejected);
    }

    function openMembers(uint256 id, bytes calldata cid) external onlyCurrentCouncil {
        Revision storage r = _at(id, State.Publication);
        if (block.timestamp >= r.councilClosesAt + WINDOW) revert OutsideWindow();
        if (cid.length != 36 || keccak256(cid) != keccak256(_cid(r.digest))) {
            revert InvalidReference();
        }
        uint256 revision = registry.membershipRevision();
        uint256 count = eligibility.eligibleCountAt(revision, block.timestamp);
        if (count == 0) revert EmptyElectorate();
        r.membershipRevision = revision;
        r.electorate = count;
        r.quorum = count / 2 + count % 2;
        r.membersOpenedAt = block.timestamp;
        r.membersClosesAt = block.timestamp + WINDOW;
        _set(id, r, State.Members);
        emit MembersOpened(id, cid, count, r.quorum, r.membersClosesAt);
    }

    function contentReference(uint256 id) external view returns (bytes memory) {
        Revision storage r = _revisions[id];
        if (r.membersOpenedAt == 0) revert WrongState();
        return _cid(r.digest);
    }

    function voteMembers(uint256 id, uint8 choice) external {
        Revision storage r = _at(id, State.Members);
        if (block.timestamp >= r.membersClosesAt) revert OutsideWindow();
        if (choice < 1 || choice > 3) revert InvalidChoice();
        if (!eligibility.isEligibleAt(msg.sender, r.membershipRevision, r.membersOpenedAt)) {
            revert Ineligible();
        }
        uint256 memberId = eligibility.memberIdOf(msg.sender);
        if (_memberVotes[id][memberId] != 0) revert AlreadyVoted();
        _memberVotes[id][memberId] = choice;
        if (choice == 1) ++r.yes;
        else if (choice == 2) ++r.no;
        else ++r.abstain;
        emit MemberVote(id, msg.sender, choice);
    }

    function isMemberEligible(uint256 id, address account) external view returns (bool) {
        Revision storage r = _revisions[id];
        if (id == 0 || id >= nextRevisionId) revert UnknownProposal();
        return r.membersOpenedAt != 0
            && eligibility.isEligibleAt(account, r.membershipRevision, r.membersOpenedAt);
    }

    function memberVoteOf(uint256 id, address account) external view returns (uint8) {
        return _memberVotes[id][eligibility.memberIdOf(account)];
    }

    function closeMembers(uint256 id) external {
        Revision storage r = _at(id, State.Members);
        if (block.timestamp < r.membersClosesAt) revert OutsideWindow();
        if (r.yes + r.no + r.abstain < r.quorum) _set(id, r, State.NoQuorum);
        else _set(id, r, r.yes > r.no ? State.Approved : State.Rejected);
    }

    function expire(uint256 id) external {
        Revision storage r = _revisions[id];
        uint256 closesAt;
        if (r.state == State.Publication) closesAt = r.councilClosesAt;
        else if (r.state == State.Approved) closesAt = r.membersClosesAt;
        else revert WrongState();
        if (block.timestamp < closesAt + WINDOW) revert OutsideWindow();
        _set(id, r, State.Expired);
    }

    function execute(uint256 id) external {
        Revision storage r = _at(id, State.Approved);
        if (block.timestamp >= r.membersClosesAt + WINDOW) revert OutsideWindow();
        if (_executing != 0) revert WrongState();
        _executing = id;
        _set(id, r, State.Executed);
        treasury.payBinding(id);
        delete _executing;
    }

    function executingPayment(uint256 id) external view returns (Payment memory) {
        if (msg.sender != address(treasury)) revert OnlyTreasury();
        if (id == 0 || _executing != id) revert WrongState();
        return _revisions[id].payment;
    }

    function _cid(bytes32 digest) private pure returns (bytes memory) {
        return abi.encodePacked(hex"01551220", digest);
    }

    function _at(uint256 id, State expected) private view returns (Revision storage r) {
        r = _revisions[id];
        if (r.state != expected) revert WrongState();
    }

    function _set(uint256 id, Revision storage r, State state) private {
        r.state = state;
        emit StateChanged(id, state);
    }
}
