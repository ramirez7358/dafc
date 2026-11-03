// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Restricted local mock custody. Direct transfers never fund a campaign.
contract CommunityProjects is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum State {
        Active,
        Funded,
        Failed,
        Disbursed
    }

    struct Project {
        address beneficiary;
        uint256 goal;
        uint256 deadline;
        uint256 raised;
        uint256 remaining;
        bool disbursed;
    }
    error OnlyGovernance();
    error InvalidReference();
    error InvalidProject();
    error InvalidGoal();
    error InvalidDeadline();
    error InvalidBeneficiary();
    error InvalidAmount();
    error InvalidState();
    error OverContribution();
    error NothingToRefund();
    error ProjectsPaused();
    error UnchangedPause();
    error UnexpectedTokenBalance();

    event ProjectCreated(
        uint256 indexed id, address indexed beneficiary, uint256 goal, uint256 deadline
    );
    event Contributed(uint256 indexed id, address indexed contributor, uint256 amount);
    event ProjectFunded(uint256 indexed id);
    event RefundClaimed(uint256 indexed id, address indexed contributor, uint256 amount);
    event ProjectDisbursed(
        uint256 indexed id, address indexed beneficiary, address indexed executor, uint256 amount
    );
    event PauseChanged(bool paused);

    address public immutable governance;
    IERC20 public immutable token;
    bool public paused;
    uint256 public nextProjectId = 1;
    uint256 public totalObligations;
    mapping(uint256 => Project) private _projects;
    mapping(uint256 => mapping(address => uint256)) public contributions;

    constructor(address governance_, IERC20 token_) {
        if (governance_.code.length == 0 || address(token_).code.length == 0) {
            revert InvalidReference();
        }
        governance = governance_;
        token = token_;
    }
    modifier onlyGovernance() {
        if (msg.sender != governance) revert OnlyGovernance();
        _;
    }
    modifier whenNotPaused() {
        if (paused) revert ProjectsPaused();
        _;
    }

    function createProject(address beneficiary, uint256 goal, uint256 deadline)
        external
        onlyGovernance
        nonReentrant
        whenNotPaused
        returns (uint256 id)
    {
        if (beneficiary == address(0) || beneficiary == address(this)) {
            revert InvalidBeneficiary();
        }
        if (goal == 0) revert InvalidGoal();
        if (deadline <= block.timestamp) revert InvalidDeadline();
        id = nextProjectId++;
        _projects[id] = Project(beneficiary, goal, deadline, 0, 0, false);
        emit ProjectCreated(id, beneficiary, goal, deadline);
    }

    function setPaused(bool value) external onlyGovernance nonReentrant {
        if (paused == value) revert UnchangedPause();
        paused = value;
        emit PauseChanged(value);
    }

    function getProject(uint256 id) external view returns (Project memory) {
        _known(id);
        return _projects[id];
    }

    function state(uint256 id) public view returns (State) {
        _known(id);
        Project storage p = _projects[id];
        if (p.disbursed) return State.Disbursed;
        if (p.raised == p.goal) return State.Funded;
        if (block.timestamp >= p.deadline) return State.Failed;
        return State.Active;
    }

    function externalSurplus() external view returns (uint256) {
        return token.balanceOf(address(this)) - totalObligations;
    }

    function contribute(uint256 id, uint256 amount) external nonReentrant whenNotPaused {
        if (state(id) != State.Active) revert InvalidState();
        if (amount == 0) revert InvalidAmount();
        Project storage p = _projects[id];
        if (amount > p.goal - p.raised) revert OverContribution();
        p.raised += amount;
        p.remaining += amount;
        contributions[id][msg.sender] += amount;
        totalObligations += amount;
        uint256 beforeBalance = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        if (token.balanceOf(address(this)) != beforeBalance + amount) {
            revert UnexpectedTokenBalance();
        }
        emit Contributed(id, msg.sender, amount);
        if (p.raised == p.goal) emit ProjectFunded(id);
    }

    function disburse(uint256 id) external nonReentrant whenNotPaused {
        if (state(id) != State.Funded) revert InvalidState();
        Project storage p = _projects[id];
        uint256 amount = p.remaining;
        p.disbursed = true;
        p.remaining = 0;
        totalObligations -= amount;
        _send(p.beneficiary, amount);
        emit ProjectDisbursed(id, p.beneficiary, msg.sender, amount);
    }

    function claimRefund(uint256 id) external nonReentrant {
        if (state(id) != State.Failed) revert InvalidState();
        uint256 amount = contributions[id][msg.sender];
        if (amount == 0) revert NothingToRefund();
        contributions[id][msg.sender] = 0;
        _projects[id].remaining -= amount;
        totalObligations -= amount;
        _send(msg.sender, amount);
        emit RefundClaimed(id, msg.sender, amount);
    }

    function _send(address recipient, uint256 amount) private {
        uint256 beforeBalance = token.balanceOf(address(this));
        uint256 beforeRecipient = token.balanceOf(recipient);
        token.safeTransfer(recipient, amount);
        if (
            token.balanceOf(address(this)) != beforeBalance - amount
                || token.balanceOf(recipient) != beforeRecipient + amount
        ) revert UnexpectedTokenBalance();
    }

    function _known(uint256 id) private view {
        if (id == 0 || id >= nextProjectId) revert InvalidProject();
    }
}
