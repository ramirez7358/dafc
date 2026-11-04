// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

import {ClubRegistry} from "./ClubRegistry.sol";

import {ClubBindingProposals, IBindingGovernance} from "./ClubBindingProposals.sol";

interface ITreasuryAuthority {
    function registry() external view returns (ClubRegistry);
    function isCouncil(address account) external view returns (bool);
}

/// @notice Local mock custody: R <= A <= B, free = A-R, external surplus = B-A.
/// @dev Exact-transfer, non-rebasing mock ERC20; only budgeted payments.
contract ClubTreasury is ReentrancyGuard {
    using SafeERC20 for IERC20;

    error OnlyGovernance();
    error InvalidReference();
    error InvalidAmount();
    error InvalidCategory();
    error CategoryAlreadyExists();
    error InsufficientFreeFunds();
    error InsufficientBudget();
    error InsufficientSurplus();
    error UnexpectedTokenBalance();

    event Deposited(address indexed contributor, uint256 amount);
    event CategoryCreated(bytes32 indexed category);
    event BudgetAllocated(bytes32 indexed category, uint256 amount);
    event BudgetReleased(bytes32 indexed category, uint256 amount);
    event BudgetReallocated(bytes32 indexed source, bytes32 indexed destination, uint256 amount);
    event SurplusRecognized(uint256 amount);

    error TreasuryPaused();
    error InvalidDelegate();
    error InvalidExpiry();
    error UnauthorizedPayment();
    error LimitExceeded();
    error InvalidRecipient();
    error UnchangedPause();
    event DelegateGranted(
        address indexed spender,
        bytes32 indexed category,
        uint256 limit,
        uint256 expiresAt,
        uint256 generation,
        uint256 epoch
    );
    event DelegateRevoked(address indexed spender, bytes32 indexed category);
    event DelegationsInvalidated(address indexed spender, uint256 epoch);
    event PaymentExecuted(
        address indexed spender, bytes32 indexed category, address indexed recipient, uint256 amount
    );
    event PauseChanged(bool paused);

    struct Delegation {
        uint256 limit;
        uint256 expiresAt;
        uint256 generation;
        uint256 epoch;
    }
    mapping(address => mapping(bytes32 => Delegation)) public delegations;
    mapping(address => uint256) public delegationEpoch;
    mapping(address => mapping(bytes32 => uint256)) public delegationRevision;
    bool public paused;

    address public immutable governance;
    IERC20 public immutable token;
    ClubBindingProposals public immutable bindingProposals;
    uint256 public accountedFunds;
    uint256 public totalReserved;
    mapping(bytes32 => bool) public categoryExists;
    mapping(bytes32 => uint256) public remainingBudget;

    constructor(address governance_, IERC20 token_) {
        if (governance_.code.length == 0 || address(token_).code.length == 0) {
            revert InvalidReference();
        }
        governance = governance_;
        token = token_;
        bindingProposals = new ClubBindingProposals(IBindingGovernance(governance_));
    }

    modifier onlyGovernance() {
        if (msg.sender != governance) revert OnlyGovernance();
        _;
    }

    modifier whenActive() {
        if (paused) revert TreasuryPaused();
        _;
    }

    function setPaused(bool value) external onlyGovernance nonReentrant {
        if (paused == value) revert UnchangedPause();
        paused = value;
        emit PauseChanged(value);
    }

    function grantDelegate(address spender, bytes32 category, uint256 limit, uint256 expiresAt)
        external
        onlyGovernance
        nonReentrant
        whenActive
    {
        _category(category);
        _positive(limit);
        ITreasuryAuthority authority = ITreasuryAuthority(governance);
        if (!authority.registry().isCurrent(spender) || authority.isCouncil(spender)) {
            revert InvalidDelegate();
        }
        if (expiresAt <= block.timestamp) revert InvalidExpiry();
        uint256 generation = authority.registry().membershipGeneration(spender);
        delegations[spender][category] =
            Delegation(limit, expiresAt, generation, delegationEpoch[spender]);
        ++delegationRevision[spender][category];
        emit DelegateGranted(
            spender, category, limit, expiresAt, generation, delegationEpoch[spender]
        );
    }

    function revokeDelegate(address spender, bytes32 category)
        external
        onlyGovernance
        nonReentrant
    {
        _category(category);
        if (spender == address(0)) revert InvalidDelegate();
        delete delegations[spender][category];
        ++delegationRevision[spender][category];
        emit DelegateRevoked(spender, category);
    }

    /// @dev O(1) invalidation of every category before council admission, including expired grants.
    function invalidateDelegations(address spender) external onlyGovernance nonReentrant {
        emit DelegationsInvalidated(spender, ++delegationEpoch[spender]);
    }

    function isDelegate(address spender, bytes32 category) public view returns (bool) {
        Delegation memory d = delegations[spender][category];
        ITreasuryAuthority authority = ITreasuryAuthority(governance);
        ClubRegistry registry = authority.registry();
        return d.limit != 0 && block.timestamp < d.expiresAt && registry.isCurrent(spender)
            && !authority.isCouncil(spender)
            && d.generation == registry.membershipGeneration(spender)
            && d.epoch == delegationEpoch[spender];
    }

    function pay(bytes32 category, address recipient, uint256 amount)
        external
        nonReentrant
        whenActive
    {
        _category(category);
        _positive(amount);
        if (recipient == address(0) || recipient == address(this)) revert InvalidRecipient();
        if (!isDelegate(msg.sender, category)) revert UnauthorizedPayment();
        if (amount > delegations[msg.sender][category].limit) revert LimitExceeded();
        _pay(category, recipient, amount);
    }

    function payBinding(uint256 revisionId) external nonReentrant whenActive {
        if (msg.sender != address(bindingProposals)) revert UnauthorizedPayment();
        ClubBindingProposals.Payment memory payment = bindingProposals.executingPayment(revisionId);
        _category(payment.category);
        _pay(payment.category, payment.recipient, payment.amount);
    }

    function _pay(bytes32 category, address recipient, uint256 amount) private {
        if (amount > remainingBudget[category] || amount > accountedFunds) {
            revert InsufficientBudget();
        }
        uint256 beforeBalance = token.balanceOf(address(this));
        uint256 recipientBalance = token.balanceOf(recipient);
        if (amount > beforeBalance) revert InsufficientBudget();
        remainingBudget[category] -= amount;
        totalReserved -= amount;
        accountedFunds -= amount;
        token.safeTransfer(recipient, amount);
        if (
            token.balanceOf(address(this)) != beforeBalance - amount
                || token.balanceOf(recipient) != recipientBalance + amount
        ) revert UnexpectedTokenBalance();
        emit PaymentExecuted(msg.sender, category, recipient, amount);
    }

    function freeFunds() public view returns (uint256) {
        return accountedFunds - totalReserved;
    }

    function externalSurplus() public view returns (uint256) {
        return token.balanceOf(address(this)) - accountedFunds;
    }

    /// @notice Fees remain payable during pause so the council can regularize.
    function collectMembershipFee(address payer, uint256 amount) external nonReentrant {
        if (msg.sender != address(ITreasuryAuthority(governance).registry())) {
            revert OnlyGovernance();
        }
        _positive(amount);
        uint256 beforeBalance = token.balanceOf(address(this));
        token.safeTransferFrom(payer, address(this), amount);
        if (token.balanceOf(address(this)) != beforeBalance + amount) {
            revert UnexpectedTokenBalance();
        }
        accountedFunds += amount;
        emit Deposited(payer, amount);
    }

    function deposit(uint256 amount) external nonReentrant whenActive {
        _positive(amount);
        uint256 beforeBalance = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        if (token.balanceOf(address(this)) != beforeBalance + amount) {
            revert UnexpectedTokenBalance();
        }
        accountedFunds += amount;
        emit Deposited(msg.sender, amount);
    }

    function createCategory(bytes32 category) external onlyGovernance nonReentrant {
        if (category == bytes32(0)) revert InvalidCategory();
        if (categoryExists[category]) revert CategoryAlreadyExists();
        categoryExists[category] = true;
        emit CategoryCreated(category);
    }

    function allocateBudget(bytes32 category, uint256 amount)
        external
        onlyGovernance
        nonReentrant
        whenActive
    {
        _category(category);
        _positive(amount);
        if (amount > freeFunds()) revert InsufficientFreeFunds();
        remainingBudget[category] += amount;
        totalReserved += amount;
        emit BudgetAllocated(category, amount);
    }

    function releaseBudget(bytes32 category, uint256 amount) external onlyGovernance nonReentrant {
        _category(category);
        _positive(amount);
        if (amount > remainingBudget[category]) revert InsufficientBudget();
        remainingBudget[category] -= amount;
        totalReserved -= amount;
        emit BudgetReleased(category, amount);
    }

    function reallocateBudget(bytes32 source, bytes32 destination, uint256 amount)
        external
        onlyGovernance
        nonReentrant
    {
        if (paused) revert TreasuryPaused();
        _category(source);
        _category(destination);
        if (source == destination) revert InvalidCategory();
        _positive(amount);
        if (amount > remainingBudget[source]) revert InsufficientBudget();
        remainingBudget[source] -= amount;
        remainingBudget[destination] += amount;
        emit BudgetReallocated(source, destination, amount);
    }

    function recognizeSurplus(uint256 amount) external onlyGovernance nonReentrant {
        _positive(amount);
        if (amount > externalSurplus()) revert InsufficientSurplus();
        accountedFunds += amount;
        emit SurplusRecognized(amount);
    }

    function _category(bytes32 category) private view {
        if (!categoryExists[category]) revert InvalidCategory();
    }

    function _positive(uint256 amount) private pure {
        if (amount == 0) revert InvalidAmount();
    }
}
