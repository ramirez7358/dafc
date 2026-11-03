// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {CommunityProjects} from "./CommunityProjects.sol";
import {ClubTreasury} from "./ClubTreasury.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {IClubVoting, IResponseVoting} from "./interfaces/IClubVoting.sol";

import {ClubRegistry} from "./ClubRegistry.sol";

/// @notice Closed action catalogue. No arbitrary calls, owner or privileged deployer.
contract ClubGovernance is ReentrancyGuard {
    enum Action {
        AddMember,
        RemoveMember,
        ReplaceCouncil,
        SetThreshold,
        LinkTreasury,
        CreateCategory,
        AllocateBudget,
        ReleaseBudget,
        ReallocateBudget,
        RecognizeSurplus,
        GrantDelegate,
        RevokeDelegate,
        SetTreasuryPaused,
        LinkProjects,
        CreateProject,
        SetProjectsPaused,
        LinkVoting,
        OpenConsultation,
        RecordCouncilResponse,
        EnableMonthlyFees
    }

    struct Operation {
        Action action;
        address account;
        address replacement;
        uint8 newThreshold;
        uint256 generation;
        uint256 nonce;
        uint256 version;
        uint256 chainId;
        uint256 expiresAt;
        uint8 approvals;
        bool executed;
    }

    struct TreasuryParameters {
        address module;
        address token;
        bytes32 category;
        bytes32 destination;
        uint256 amount;
    }

    struct DelegationParameters {
        address spender;
        bytes32 category;
        uint256 limit;
        uint256 expiresAt;
        uint256 generation;
        uint256 epoch;
        uint256 revision;
        bool paused;
    }
    mapping(bytes32 => DelegationParameters) public delegationParameters;
    event DelegationOperationProposed(bytes32 indexed id, DelegationParameters parameters);

    ClubTreasury public treasury;
    mapping(bytes32 => TreasuryParameters) public treasuryParameters;
    error InvalidTreasury();
    error TreasuryAlreadyLinked();
    error TreasuryNotLinked();
    event TreasuryLinked(address indexed treasury, address indexed token);
    event TreasuryOperationProposed(bytes32 indexed id, TreasuryParameters parameters);

    struct ProjectParameters {
        address module;
        address token;
        address beneficiary;
        uint256 goal;
        uint256 deadline;
        bool paused;
    }
    CommunityProjects public projects;
    mapping(bytes32 => ProjectParameters) public projectParameters;
    error InvalidProjects();
    error ProjectsAlreadyLinked();
    error ProjectsNotLinked();
    event ProjectsLinked(address indexed projects, address indexed token);
    event ProjectOperationProposed(bytes32 indexed id, ProjectParameters parameters);

    function proposeLinkProjects(address module, address expectedToken)
        external
        onlyCouncil
        returns (bytes32)
    {
        _validateProjectsLink(module, expectedToken);
        return _proposeProject(
            Action.LinkProjects, ProjectParameters(module, expectedToken, address(0), 0, 0, false)
        );
    }

    function proposeCreateProject(address beneficiary, uint256 goal, uint256 deadline)
        external
        onlyCouncil
        returns (bytes32)
    {
        if (beneficiary == address(0) || beneficiary == address(projects)) {
            revert CommunityProjects.InvalidBeneficiary();
        }
        if (goal == 0) revert CommunityProjects.InvalidGoal();
        if (deadline <= block.timestamp) revert CommunityProjects.InvalidDeadline();
        return _proposeProject(
            Action.CreateProject,
            ProjectParameters(address(projects), address(0), beneficiary, goal, deadline, false)
        );
    }

    function proposeSetProjectsPaused(bool value) external onlyCouncil returns (bytes32) {
        return _proposeProject(
            Action.SetProjectsPaused,
            ProjectParameters(address(projects), address(0), address(0), 0, 0, value)
        );
    }

    function _validateProjectsLink(address module, address expectedToken) private view {
        if (address(projects) != address(0)) revert ProjectsAlreadyLinked();
        if (module.code.length == 0 || expectedToken.code.length == 0) revert InvalidProjects();
        if (
            CommunityProjects(module).governance() != address(this)
                || address(CommunityProjects(module).token()) != expectedToken
        ) revert InvalidProjects();
    }

    function _proposeProject(Action action, ProjectParameters memory p)
        private
        returns (bytes32 id)
    {
        if (action != Action.LinkProjects && address(projects) == address(0)) {
            revert ProjectsNotLinked();
        }
        uint256 nonce = nextNonce++;
        uint256 expiresAt = block.timestamp + OPERATION_LIFETIME;
        id = keccak256(
            abi.encode(block.chainid, address(this), nonce, councilVersion, action, p, expiresAt)
        );
        _operations[id] = Operation(
            action,
            address(0),
            address(0),
            0,
            0,
            nonce,
            councilVersion,
            block.chainid,
            expiresAt,
            0,
            false
        );
        projectParameters[id] = p;
        emit OperationProposed(
            id, action, msg.sender, address(0), address(0), 0, 0, nonce, councilVersion, expiresAt
        );
        emit ProjectOperationProposed(id, p);
    }

    function _executeProject(Action action, ProjectParameters memory p) private {
        if (action == Action.LinkProjects) {
            _validateProjectsLink(p.module, p.token);
            projects = CommunityProjects(p.module);
            emit ProjectsLinked(p.module, p.token);
        } else {
            if (address(projects) == address(0) || p.module != address(projects)) {
                revert InvalidProjects();
            }
            if (action == Action.CreateProject) {
                projects.createProject(p.beneficiary, p.goal, p.deadline);
            } else {
                projects.setPaused(p.paused);
            }
        }
    }

    struct VotingParameters {
        address module;
        string title;
        string uri;
        bytes32 contentHash;
        uint8 durationDays;
    }
    IClubVoting public voting;
    mapping(bytes32 => VotingParameters) private _votingParameters;
    error InvalidVoting();
    error VotingAlreadyLinked();
    error VotingNotLinked();
    event VotingLinked(address indexed voting);
    event VotingOperationProposed(bytes32 indexed id, VotingParameters parameters);

    function getVotingParameters(bytes32 id) external view returns (VotingParameters memory) {
        _requireKnown(id);
        return _votingParameters[id];
    }

    function proposeLinkVoting(address module) external onlyCouncil returns (bytes32) {
        _validateVotingLink(module);
        return _proposeVoting(Action.LinkVoting, VotingParameters(module, "", "", 0, 0));
    }

    function proposeOpenConsultation(
        string calldata title,
        string calldata uri,
        bytes32 contentHash,
        uint8 durationDays
    ) external onlyCouncil returns (bytes32) {
        if (address(voting) == address(0)) revert VotingNotLinked();
        if (
            bytes(title).length == 0 || bytes(title).length > 120 || bytes(uri).length == 0
                || bytes(uri).length > 256 || contentHash == 0
        ) revert IClubVoting.InvalidContent();
        if (durationDays < 3 || durationDays > 14) revert IClubVoting.InvalidDuration();
        return _proposeVoting(
            Action.OpenConsultation,
            VotingParameters(address(voting), title, uri, contentHash, durationDays)
        );
    }

    function _validateVotingLink(address module) private view {
        if (address(voting) != address(0)) revert VotingAlreadyLinked();
        if (module.code.length == 0) revert InvalidVoting();
        if (
            IClubVoting(module).governance() != address(this)
                || IClubVoting(module).registry() != address(registry)
        ) {
            revert InvalidVoting();
        }
    }

    function _proposeVoting(Action action, VotingParameters memory p) private returns (bytes32 id) {
        uint256 nonce = nextNonce++;
        uint256 expiresAt = block.timestamp + OPERATION_LIFETIME;
        id = keccak256(
            abi.encode(block.chainid, address(this), nonce, councilVersion, action, p, expiresAt)
        );
        _operations[id] = Operation(
            action,
            address(0),
            address(0),
            0,
            0,
            nonce,
            councilVersion,
            block.chainid,
            expiresAt,
            0,
            false
        );
        _votingParameters[id] = p;
        emit OperationProposed(
            id, action, msg.sender, address(0), address(0), 0, 0, nonce, councilVersion, expiresAt
        );
        emit VotingOperationProposed(id, p);
    }

    function _executeVoting(Action action, VotingParameters memory p) private {
        if (action == Action.LinkVoting) {
            _validateVotingLink(p.module);
            voting = IClubVoting(p.module);
            emit VotingLinked(p.module);
        } else {
            if (address(voting) == address(0) || p.module != address(voting)) {
                revert InvalidVoting();
            }
            voting.openConsultation(p.title, p.uri, p.contentHash, p.durationDays);
        }
    }

    struct ResponseParameters {
        address voting;
        uint256 consultationId;
        bytes32 consultationContentHash;
        uint8 decision;
        string uri;
        bytes32 contentHash;
        uint256 reviewAt;
        uint256 previousResponseId;
    }

    struct CouncilResponse {
        ResponseParameters parameters;
        bytes32 operationId;
        uint256 recordedAt;
        uint256 councilVersion;
    }

    uint256 public nextResponseId = 1;
    mapping(uint256 => uint256) public latestResponseId;
    mapping(uint256 => CouncilResponse) private _responses;
    mapping(bytes32 => ResponseParameters) private _responseParameters;
    error InvalidResponse();
    error ResponseBeforeClose();
    error StaleResponse();
    error InvalidReviewAt();
    error UnknownResponse();
    event CouncilResponseOperationProposed(
        bytes32 indexed operationId, ResponseParameters parameters
    );
    event CouncilResponseRecorded(
        uint256 indexed responseId,
        uint256 indexed consultationId,
        bytes32 indexed operationId,
        uint256 previousResponseId,
        uint8 decision,
        string uri,
        bytes32 contentHash,
        uint256 reviewAt,
        uint256 recordedAt,
        uint256 councilVersion,
        bytes32 consultationContentHash
    );

    function getResponseParameters(bytes32 id) external view returns (ResponseParameters memory) {
        _requireKnown(id);
        return _responseParameters[id];
    }

    function getCouncilResponse(uint256 id) external view returns (CouncilResponse memory) {
        if (id == 0 || id >= nextResponseId) revert UnknownResponse();
        return _responses[id];
    }

    function proposeCouncilResponse(
        uint256 consultationId,
        bytes32 consultationContentHash,
        uint8 decision,
        string calldata uri,
        bytes32 contentHash,
        uint256 reviewAt,
        uint256 previousResponseId
    ) external onlyCouncil returns (bytes32 id) {
        ResponseParameters memory p = ResponseParameters(
            address(voting),
            consultationId,
            consultationContentHash,
            decision,
            uri,
            contentHash,
            reviewAt,
            previousResponseId
        );
        _validateResponse(p);
        uint256 nonce = nextNonce++;
        uint256 expiresAt = block.timestamp + OPERATION_LIFETIME;
        id = keccak256(
            abi.encode(
                block.chainid,
                address(this),
                nonce,
                councilVersion,
                Action.RecordCouncilResponse,
                p,
                expiresAt
            )
        );
        _operations[id] = Operation(
            Action.RecordCouncilResponse,
            address(0),
            address(0),
            0,
            0,
            nonce,
            councilVersion,
            block.chainid,
            expiresAt,
            0,
            false
        );
        _responseParameters[id] = p;
        emit OperationProposed(
            id,
            Action.RecordCouncilResponse,
            msg.sender,
            address(0),
            address(0),
            0,
            0,
            nonce,
            councilVersion,
            expiresAt
        );
        emit CouncilResponseOperationProposed(id, p);
    }

    function _validateResponse(ResponseParameters memory p) private view {
        if (address(voting) == address(0) || p.voting != address(voting)) revert InvalidVoting();
        IResponseVoting.Consultation memory c =
            IResponseVoting(p.voting).getConsultation(p.consultationId);
        if (block.timestamp < c.closesAt) revert ResponseBeforeClose();
        if (
            p.consultationContentHash != c.contentHash || p.decision < 1 || p.decision > 3
                || bytes(p.uri).length == 0 || bytes(p.uri).length > 256 || p.contentHash == 0
        ) revert InvalidResponse();
        if (latestResponseId[p.consultationId] != p.previousResponseId) revert StaleResponse();
        if (p.decision == 3) {
            if (p.reviewAt <= block.timestamp || p.reviewAt > block.timestamp + 30 days) {
                revert InvalidReviewAt();
            }
        } else if (p.reviewAt != 0) {
            revert InvalidReviewAt();
        }
    }

    function _recordResponse(bytes32 operationId, ResponseParameters memory p) private {
        _validateResponse(p);
        uint256 id = nextResponseId++;
        _responses[id] = CouncilResponse(p, operationId, block.timestamp, councilVersion);
        latestResponseId[p.consultationId] = id;
        emit CouncilResponseRecorded(
            id,
            p.consultationId,
            operationId,
            p.previousResponseId,
            p.decision,
            p.uri,
            p.contentHash,
            p.reviewAt,
            block.timestamp,
            councilVersion,
            p.consultationContentHash
        );
    }

    error MembershipOverdue();
    error NotCouncil();
    error InvalidCouncil();
    error InvalidThreshold();
    error InvalidMember();
    error CouncilMemberCannotLeave();
    error UnknownOperation();
    error StaleOperation();
    error OperationExpired();
    error AlreadyApproved();
    error AlreadyExecuted();
    error InsufficientApprovals();

    event OperationProposed(
        bytes32 indexed id,
        Action indexed action,
        address indexed proposer,
        address account,
        address replacement,
        uint8 newThreshold,
        uint256 generation,
        uint256 nonce,
        uint256 version,
        uint256 expiresAt
    );
    event OperationApproved(bytes32 indexed id, address indexed approver);
    event OperationExecuted(bytes32 indexed id, address indexed executor);
    event CouncilReplaced(address indexed previous, address indexed replacement, uint256 version);
    event ThresholdChanged(uint8 threshold, uint256 version);

    uint256 public constant OPERATION_LIFETIME = 7 days;
    ClubRegistry public immutable registry;
    address[3] public council;
    mapping(address => bool) public isCouncil;
    uint8 public threshold = 2;
    uint256 public councilVersion = 1;
    uint256 public nextNonce;
    mapping(bytes32 => Operation) private _operations;
    mapping(bytes32 => mapping(address => bool)) public hasApproved;

    constructor(address[3] memory founders) {
        for (uint256 i; i < 3; ++i) {
            address founder = founders[i];
            if (founder == address(0) || isCouncil[founder]) revert InvalidCouncil();
            council[i] = founder;
            isCouncil[founder] = true;
        }
        registry = new ClubRegistry(founders);
    }

    modifier onlyCouncil() {
        _requireCouncil();
        _;
    }

    function _requireCouncil() private view {
        if (!isCouncil[msg.sender]) revert NotCouncil();
        if (!_isCurrent(msg.sender)) revert MembershipOverdue();
    }

    function _isCurrent(address account) private view returns (bool) {
        return registry.isCurrent(account);
    }

    function proposeEnableMonthlyFees(uint256 fee) external onlyCouncil returns (bytes32) {
        if (address(treasury) == address(0) || registry.monthlyFeesEnabled() || fee == 0) {
            revert InvalidMember();
        }
        return _proposeTreasury(
            Action.EnableMonthlyFees,
            TreasuryParameters(address(treasury), address(treasury.token()), 0, 0, fee)
        );
    }

    function proposeAddMember(address account) external onlyCouncil returns (bytes32) {
        return _propose(Action.AddMember, account, address(0), 0);
    }

    function proposeRemoveMember(address account) external onlyCouncil returns (bytes32) {
        return _propose(Action.RemoveMember, account, address(0), 0);
    }

    function proposeReplaceCouncil(address previous, address replacement)
        external
        onlyCouncil
        returns (bytes32)
    {
        return _propose(Action.ReplaceCouncil, previous, replacement, 0);
    }

    function proposeSetThreshold(uint8 value) external onlyCouncil returns (bytes32) {
        return _propose(Action.SetThreshold, address(0), address(0), value);
    }

    function proposeLinkTreasury(address module, address expectedToken)
        external
        onlyCouncil
        returns (bytes32)
    {
        _validateLink(module, expectedToken);
        return
            _proposeTreasury(
                Action.LinkTreasury, TreasuryParameters(module, expectedToken, 0, 0, 0)
            );
    }

    function proposeCreateCategory(bytes32 category) external onlyCouncil returns (bytes32) {
        return _proposeTreasury(
            Action.CreateCategory, TreasuryParameters(address(treasury), address(0), category, 0, 0)
        );
    }

    function proposeAllocateBudget(bytes32 category, uint256 amount)
        external
        onlyCouncil
        returns (bytes32)
    {
        return _proposeTreasury(
            Action.AllocateBudget,
            TreasuryParameters(address(treasury), address(0), category, 0, amount)
        );
    }

    function proposeReleaseBudget(bytes32 category, uint256 amount)
        external
        onlyCouncil
        returns (bytes32)
    {
        return _proposeTreasury(
            Action.ReleaseBudget,
            TreasuryParameters(address(treasury), address(0), category, 0, amount)
        );
    }

    function proposeReallocateBudget(bytes32 source, bytes32 destination, uint256 amount)
        external
        onlyCouncil
        returns (bytes32)
    {
        return _proposeTreasury(
            Action.ReallocateBudget,
            TreasuryParameters(address(treasury), address(0), source, destination, amount)
        );
    }

    function proposeRecognizeSurplus(uint256 amount) external onlyCouncil returns (bytes32) {
        return _proposeTreasury(
            Action.RecognizeSurplus, TreasuryParameters(address(treasury), address(0), 0, 0, amount)
        );
    }

    function proposeGrantDelegate(
        address spender,
        bytes32 category,
        uint256 limit,
        uint256 expiresAt
    ) external onlyCouncil returns (bytes32) {
        if (!_isCurrent(spender) || isCouncil[spender]) {
            revert ClubTreasury.InvalidDelegate();
        }
        if (limit == 0) revert ClubTreasury.InvalidAmount();
        if (expiresAt <= block.timestamp) revert ClubTreasury.InvalidExpiry();
        return _proposeDelegation(Action.GrantDelegate, spender, category, limit, expiresAt, false);
    }

    function proposeRevokeDelegate(address spender, bytes32 category)
        external
        onlyCouncil
        returns (bytes32)
    {
        if (spender == address(0)) revert ClubTreasury.InvalidDelegate();
        return _proposeDelegation(Action.RevokeDelegate, spender, category, 0, 0, false);
    }

    function proposeSetTreasuryPaused(bool value) external onlyCouncil returns (bytes32) {
        return _proposeDelegation(Action.SetTreasuryPaused, address(0), 0, 0, 0, value);
    }

    function _proposeDelegation(
        Action action,
        address spender,
        bytes32 category,
        uint256 limit,
        uint256 expiry,
        bool paused_
    ) private returns (bytes32 id) {
        if (address(treasury) == address(0)) revert TreasuryNotLinked();
        if (action != Action.SetTreasuryPaused && !treasury.categoryExists(category)) {
            revert ClubTreasury.InvalidCategory();
        }
        DelegationParameters memory p = DelegationParameters(
            spender,
            category,
            limit,
            expiry,
            registry.membershipGeneration(spender),
            treasury.delegationEpoch(spender),
            treasury.delegationRevision(spender, category),
            paused_
        );
        uint256 nonce = nextNonce++;
        uint256 expiresAt = block.timestamp + OPERATION_LIFETIME;
        id = keccak256(
            abi.encode(block.chainid, address(this), nonce, councilVersion, action, p, expiresAt)
        );
        _operations[id] = Operation(
            action,
            spender,
            address(0),
            0,
            p.generation,
            nonce,
            councilVersion,
            block.chainid,
            expiresAt,
            0,
            false
        );
        delegationParameters[id] = p;
        emit OperationProposed(
            id,
            action,
            msg.sender,
            spender,
            address(0),
            0,
            p.generation,
            nonce,
            councilVersion,
            expiresAt
        );
        emit DelegationOperationProposed(id, p);
    }

    function _executeDelegation(Action action, DelegationParameters memory p) private {
        if (action == Action.GrantDelegate) {
            if (
                registry.membershipGeneration(p.spender) != p.generation
                    || treasury.delegationEpoch(p.spender) != p.epoch
                    || treasury.delegationRevision(p.spender, p.category) != p.revision
            ) revert StaleOperation();
            treasury.grantDelegate(p.spender, p.category, p.limit, p.expiresAt);
        } else if (action == Action.RevokeDelegate) {
            treasury.revokeDelegate(p.spender, p.category);
        } else {
            treasury.setPaused(p.paused);
        }
    }

    /// @dev Treasury payload is immutable and included in the operation domain hash.
    /// Balances/category existence are revalidated by Treasury at execution time.
    function _proposeTreasury(Action action, TreasuryParameters memory parameters)
        private
        returns (bytes32 id)
    {
        if (action != Action.LinkTreasury) {
            if (address(treasury) == address(0)) revert TreasuryNotLinked();
            if (
                action != Action.RecognizeSurplus && action != Action.EnableMonthlyFees
                    && parameters.category == 0
            ) {
                revert ClubTreasury.InvalidCategory();
            }
            if (action != Action.CreateCategory && parameters.amount == 0) {
                revert ClubTreasury.InvalidAmount();
            }
            if (
                action == Action.ReallocateBudget
                    && (parameters.destination == 0
                        || parameters.destination == parameters.category)
            ) revert ClubTreasury.InvalidCategory();
        }
        uint256 nonce = nextNonce++;
        uint256 expiresAt = block.timestamp + OPERATION_LIFETIME;
        id = keccak256(
            abi.encode(
                block.chainid, address(this), nonce, councilVersion, action, parameters, expiresAt
            )
        );
        _operations[id] = Operation(
            action,
            address(0),
            address(0),
            0,
            0,
            nonce,
            councilVersion,
            block.chainid,
            expiresAt,
            0,
            false
        );
        treasuryParameters[id] = parameters;
        emit OperationProposed(
            id, action, msg.sender, address(0), address(0), 0, 0, nonce, councilVersion, expiresAt
        );
        emit TreasuryOperationProposed(id, parameters);
    }

    function _validateLink(address module, address expectedToken) private view {
        if (address(treasury) != address(0)) revert TreasuryAlreadyLinked();
        if (module.code.length == 0 || expectedToken.code.length == 0) revert InvalidTreasury();
        if (
            ClubTreasury(module).governance() != address(this)
                || address(ClubTreasury(module).token()) != expectedToken
        ) revert InvalidTreasury();
    }

    function _executeTreasury(Action action, TreasuryParameters memory parameters) private {
        if (action == Action.LinkTreasury) {
            _validateLink(parameters.module, parameters.token);
            treasury = ClubTreasury(parameters.module);
            emit TreasuryLinked(parameters.module, parameters.token);
        } else {
            if (address(treasury) == address(0) || parameters.module != address(treasury)) {
                revert InvalidTreasury();
            }
            if (action == Action.CreateCategory) {
                treasury.createCategory(parameters.category);
            } else if (action == Action.AllocateBudget) {
                treasury.allocateBudget(parameters.category, parameters.amount);
            } else if (action == Action.ReleaseBudget) {
                treasury.releaseBudget(parameters.category, parameters.amount);
            } else if (action == Action.ReallocateBudget) {
                treasury.reallocateBudget(
                    parameters.category, parameters.destination, parameters.amount
                );
            } else if (action == Action.RecognizeSurplus) {
                treasury.recognizeSurplus(parameters.amount);
            }
        }
    }

    function getOperation(bytes32 id) external view returns (Operation memory) {
        _requireKnown(id);
        return _operations[id];
    }

    /// @dev Proposal creation does not count as approval.
    function approve(bytes32 id) external onlyCouncil {
        Operation storage op = _requirePending(id);
        if (hasApproved[id][msg.sender]) revert AlreadyApproved();
        hasApproved[id][msg.sender] = true;
        ++op.approvals;
        emit OperationApproved(id, msg.sender);
    }

    function execute(bytes32 id) external nonReentrant {
        Operation storage op = _requirePending(id);
        if (op.approvals < threshold) revert InsufficientApprovals();
        uint256 validApprovals;
        for (uint256 i; i < 3; ++i) {
            if (hasApproved[id][council[i]] && _isCurrent(council[i])) ++validApprovals;
        }
        if (validApprovals < threshold) revert MembershipOverdue();
        if (op.action == Action.EnableMonthlyFees) {
            op.executed = true;
            TreasuryParameters memory p = treasuryParameters[id];
            if (p.module != address(treasury)) revert InvalidTreasury();
            registry.enableMonthlyFees(p.module, p.amount);
            emit OperationExecuted(id, msg.sender);
            return;
        }
        if (op.action == Action.RecordCouncilResponse) {
            op.executed = true;
            _recordResponse(id, _responseParameters[id]);
            emit OperationExecuted(id, msg.sender);
            return;
        }
        if (op.action >= Action.LinkVoting) {
            op.executed = true;
            _executeVoting(op.action, _votingParameters[id]);
            emit OperationExecuted(id, msg.sender);
            return;
        }
        if (op.action >= Action.LinkProjects) {
            op.executed = true;
            _executeProject(op.action, projectParameters[id]);
            emit OperationExecuted(id, msg.sender);
            return;
        }
        if (op.action >= Action.GrantDelegate) {
            op.executed = true;
            _executeDelegation(op.action, delegationParameters[id]);
            emit OperationExecuted(id, msg.sender);
            return;
        }
        if (op.action >= Action.LinkTreasury) {
            op.executed = true;
            _executeTreasury(op.action, treasuryParameters[id]);
            emit OperationExecuted(id, msg.sender);
            return;
        }
        _validate(op.action, op.account, op.replacement, op.newThreshold);
        address subject = op.action == Action.ReplaceCouncil ? op.replacement : op.account;
        if (registry.membershipGeneration(subject) != op.generation) revert StaleOperation();
        op.executed = true;
        if (op.action == Action.AddMember) {
            registry.addMember(op.account);
        } else if (op.action == Action.RemoveMember) {
            registry.removeMember(op.account);
        } else if (op.action == Action.ReplaceCouncil) {
            if (address(treasury) != address(0)) treasury.invalidateDelegations(op.replacement);
            isCouncil[op.account] = false;
            isCouncil[op.replacement] = true;
            for (uint256 i; i < 3; ++i) {
                if (council[i] == op.account) {
                    council[i] = op.replacement;
                    break;
                }
            }
            emit CouncilReplaced(op.account, op.replacement, ++councilVersion);
        } else {
            threshold = op.newThreshold;
            emit ThresholdChanged(threshold, ++councilVersion);
        }
        emit OperationExecuted(id, msg.sender);
    }

    function _propose(Action action, address account, address replacement, uint8 value)
        private
        returns (bytes32 id)
    {
        _validate(action, account, replacement, value);
        uint256 nonce = nextNonce++;
        uint256 generation =
            registry.membershipGeneration(action == Action.ReplaceCouncil ? replacement : account);
        uint256 expiresAt = block.timestamp + OPERATION_LIFETIME;
        id = keccak256(
            abi.encode(
                block.chainid,
                address(this),
                nonce,
                councilVersion,
                action,
                account,
                replacement,
                value,
                generation,
                expiresAt
            )
        );
        _operations[id] = Operation(
            action,
            account,
            replacement,
            value,
            generation,
            nonce,
            councilVersion,
            block.chainid,
            expiresAt,
            0,
            false
        );
        emit OperationProposed(
            id,
            action,
            msg.sender,
            account,
            replacement,
            value,
            generation,
            nonce,
            councilVersion,
            expiresAt
        );
    }

    function _validate(Action action, address account, address replacement, uint8 value)
        private
        view
    {
        if (action == Action.SetThreshold) {
            if ((value != 2 && value != 3) || value == threshold) revert InvalidThreshold();
        } else if (action == Action.AddMember) {
            if (registry.monthlyFeesEnabled()) revert ClubRegistry.MonthlyFeesRequired();
            if (account == address(0) || registry.isMember(account)) revert InvalidMember();
        } else if (action == Action.RemoveMember) {
            if (account == address(0) || !registry.isMember(account)) revert InvalidMember();
            if (isCouncil[account]) revert CouncilMemberCannotLeave();
        } else {
            if (
                !isCouncil[account] || replacement == address(0) || isCouncil[replacement]
                    || !_isCurrent(replacement)
            ) revert InvalidCouncil();
        }
    }

    function _requireKnown(bytes32 id) private view {
        if (_operations[id].expiresAt == 0) revert UnknownOperation();
    }

    function _requirePending(bytes32 id) private view returns (Operation storage op) {
        _requireKnown(id);
        op = _operations[id];
        if (op.executed) revert AlreadyExecuted();
        if (op.version != councilVersion || op.chainId != block.chainid) revert StaleOperation();
        if (block.timestamp >= op.expiresAt) revert OperationExpired();
    }
}
