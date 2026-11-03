// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {MockToken} from "../src/mocks/MockToken.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IERC20Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";

contract AdversarialToken is MockToken {
    uint256 public mode;
    ClubGovernance public callbackGovernance;
    bytes32 public callbackId;

    function setCallback(ClubGovernance governance, bytes32 id) external {
        callbackGovernance = governance;
        callbackId = id;
    }
    error TokenFailure();

    function setMode(uint256 value) external {
        mode = value;
    }

    function transferFrom(address from, address to, uint256 amount) public override returns (bool) {
        if (mode == 1) {
            super.transferFrom(from, to, amount);
            return false;
        }
        if (mode == 2) revert TokenFailure();
        if (mode == 5) {
            super.transferFrom(from, to, amount);
            callbackGovernance.execute(callbackId);
            return true;
        }
        if (mode == 3) return true;
        if (mode == 4) return super.transferFrom(from, to, amount - 1);
        return super.transferFrom(from, to, amount);
    }
}

contract TreasuryFixture is Test {
    ClubGovernance internal gov;
    ClubTreasury internal treasury;
    MockToken internal token;
    bytes32 internal constant CANCHA = keccak256("Cancha");
    bytes32 internal constant EQUIPO = keccak256("Equipamiento");

    function setUp() public virtual {
        gov = new ClubGovernance([address(11), address(12), address(13)]);
        token = new MockToken();
        treasury = new ClubTreasury(address(gov), token);
        vm.prank(address(11));
        bytes32 id = gov.proposeLinkTreasury(address(treasury), address(token));
        _execute(id);
        _create(CANCHA);
        _create(EQUIPO);
        token.mint(address(this), 1_000_000e6);
        token.approve(address(treasury), type(uint256).max);
    }

    function _execute(bytes32 id) internal {
        vm.prank(address(11));
        gov.approve(id);
        vm.prank(address(12));
        gov.approve(id);
        gov.execute(id);
    }

    function _create(bytes32 category) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeCreateCategory(category);
        _execute(id);
    }

    function _allocate(bytes32 category, uint256 amount) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeAllocateBudget(category, amount);
        _execute(id);
    }

    function _release(bytes32 category, uint256 amount) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeReleaseBudget(category, amount);
        _execute(id);
    }

    function _move(bytes32 source, bytes32 destination, uint256 amount) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeReallocateBudget(source, destination, amount);
        _execute(id);
    }

    function _recognize(uint256 amount) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeRecognizeSurplus(amount);
        _execute(id);
    }

    function _state(uint256 a, uint256 r, uint256 e) internal view {
        assertEq(treasury.accountedFunds(), a);
        assertEq(treasury.totalReserved(), r);
        assertEq(treasury.freeFunds(), a - r);
        assertEq(treasury.externalSurplus(), e);
        assertEq(token.balanceOf(address(treasury)), a + e);
        assertEq(treasury.remainingBudget(CANCHA) + treasury.remainingBudget(EQUIPO), r);
    }
}

contract ClubTreasuryTest is TreasuryFixture {
    event Deposited(address indexed contributor, uint256 amount);
    event BudgetAllocated(bytes32 indexed category, uint256 amount);
    event BudgetReleased(bytes32 indexed category, uint256 amount);
    event BudgetReallocated(bytes32 indexed source, bytes32 indexed destination, uint256 amount);
    event SurplusRecognized(uint256 amount);

    function testDepositsAndReservationEvents() public {
        assertEq(token.decimals(), 6);
        vm.expectEmit(true, false, false, true, address(treasury));
        emit Deposited(address(this), 100e6);
        treasury.deposit(100e6);
        token.mint(address(99), 50e6);
        vm.startPrank(address(99));
        token.approve(address(treasury), 50e6);
        treasury.deposit(50e6);
        vm.stopPrank();
        vm.expectEmit(true, false, false, true, address(treasury));
        emit BudgetAllocated(CANCHA, 100e6);
        vm.prank(address(gov));
        treasury.allocateBudget(CANCHA, 100e6);
        _allocate(EQUIPO, 50e6);
        _state(150e6, 150e6, 0);
        vm.expectEmit(true, true, false, true, address(treasury));
        emit BudgetReallocated(CANCHA, EQUIPO, 40e6);
        vm.prank(address(gov));
        treasury.reallocateBudget(CANCHA, EQUIPO, 40e6);
        assertEq(treasury.remainingBudget(EQUIPO), 90e6);
        vm.expectEmit(true, false, false, true, address(treasury));
        emit BudgetReleased(EQUIPO, 90e6);
        vm.prank(address(gov));
        treasury.releaseBudget(EQUIPO, 90e6);
        _state(150e6, 60e6, 0);
    }

    function testAllowanceBalanceAndZeroDepositRollback() public {
        token.approve(address(treasury), 0);
        vm.expectRevert(
            abi.encodeWithSelector(
                IERC20Errors.ERC20InsufficientAllowance.selector, address(treasury), 0, 1
            )
        );
        treasury.deposit(1);
        token.approve(address(treasury), type(uint256).max);
        uint256 balance = token.balanceOf(address(this));
        vm.expectRevert(
            abi.encodeWithSelector(
                IERC20Errors.ERC20InsufficientBalance.selector, address(this), balance, balance + 1
            )
        );
        treasury.deposit(balance + 1);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        treasury.deposit(0);
        _state(0, 0, 0);
    }

    function testTokenFailuresAndInexactTransfersRollbackBalancesAllowanceAndAccounting() public {
        AdversarialToken bad = new AdversarialToken();
        ClubTreasury vault = new ClubTreasury(address(gov), bad);
        bad.mint(address(this), 100);
        bad.approve(address(vault), 100);
        for (uint256 mode = 1; mode <= 4; ++mode) {
            bad.setMode(mode);
            if (mode == 1) {
                vm.expectRevert(
                    abi.encodeWithSelector(
                        SafeERC20.SafeERC20FailedOperation.selector, address(bad)
                    )
                );
            } else if (mode == 2) {
                vm.expectRevert(AdversarialToken.TokenFailure.selector);
            } else {
                vm.expectRevert(ClubTreasury.UnexpectedTokenBalance.selector);
            }
            vault.deposit(10);
            assertEq(vault.accountedFunds(), 0);
            assertEq(vault.totalReserved(), 0);
            assertEq(bad.balanceOf(address(vault)), 0);
            assertEq(bad.balanceOf(address(this)), 100);
            assertEq(bad.allowance(address(this), address(vault)), 100);
        }
    }

    function testDirectTransferRequiresThresholdRecognition() public {
        token.transfer(address(treasury), 100);
        _state(0, 0, 100);
        vm.prank(address(11));
        bytes32 id = gov.proposeAllocateBudget(CANCHA, 1);
        vm.prank(address(11));
        gov.approve(id);
        vm.prank(address(12));
        gov.approve(id);
        vm.expectRevert(ClubTreasury.InsufficientFreeFunds.selector);
        gov.execute(id);
        assertFalse(gov.getOperation(id).executed);
        vm.expectEmit(false, false, false, true, address(treasury));
        emit SurplusRecognized(40);
        vm.prank(address(gov));
        treasury.recognizeSurplus(40);
        gov.execute(id);
        _state(40, 1, 60);
        _recognize(60);
        _state(100, 1, 0);
        vm.prank(address(11));
        id = gov.proposeRecognizeSurplus(1);
        vm.prank(address(11));
        gov.approve(id);
        vm.prank(address(12));
        gov.approve(id);
        vm.expectRevert(ClubTreasury.InsufficientSurplus.selector);
        gov.execute(id);
        _state(100, 1, 0);
    }

    function testNoImplicitAuthorityForAnyTreasuryMutation() public {
        address[4] memory actors = [address(this), address(11), address(14), address(99)];
        for (uint256 i; i < actors.length; ++i) {
            vm.startPrank(actors[i]);
            vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
            treasury.createCategory(bytes32(uint256(1)));
            vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
            treasury.allocateBudget(CANCHA, 1);
            vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
            treasury.releaseBudget(CANCHA, 1);
            vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
            treasury.reallocateBudget(CANCHA, EQUIPO, 1);
            vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
            treasury.recognizeSurplus(1);
            vm.stopPrank();
        }
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeAllocateBudget(CANCHA, 1);
        treasury.deposit(10);
        vm.prank(address(11));
        bytes32 id = gov.proposeAllocateBudget(CANCHA, 10);
        vm.prank(address(11));
        gov.approve(id);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(id);
        vm.prank(address(12));
        gov.approve(id);
        vm.prank(address(99));
        gov.execute(id);
        vm.expectRevert(ClubGovernance.AlreadyExecuted.selector);
        gov.execute(id);
        _state(10, 10, 0);
    }

    function testInvalidCategoriesAmountsAndOverReservation() public {
        treasury.deposit(100);
        _allocate(CANCHA, 80);
        _allocate(EQUIPO, 20);
        vm.startPrank(address(gov));
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        treasury.createCategory(0);
        vm.expectRevert(ClubTreasury.CategoryAlreadyExists.selector);
        treasury.createCategory(CANCHA);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        treasury.allocateBudget(bytes32(uint256(9)), 1);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        treasury.releaseBudget(0, 1);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        treasury.reallocateBudget(CANCHA, 0, 1);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        treasury.reallocateBudget(CANCHA, CANCHA, 1);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        treasury.allocateBudget(CANCHA, 0);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        treasury.releaseBudget(CANCHA, 0);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        treasury.reallocateBudget(CANCHA, EQUIPO, 0);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        treasury.recognizeSurplus(0);
        vm.expectRevert(ClubTreasury.InsufficientFreeFunds.selector);
        treasury.allocateBudget(CANCHA, 1);
        vm.expectRevert(ClubTreasury.InsufficientBudget.selector);
        treasury.releaseBudget(CANCHA, 81);
        vm.expectRevert(ClubTreasury.InsufficientBudget.selector);
        treasury.reallocateBudget(CANCHA, EQUIPO, 81);
        vm.stopPrank();
        _state(100, 100, 0);
        _move(CANCHA, EQUIPO, 80);
        vm.prank(address(gov));
        vm.expectRevert(ClubTreasury.InsufficientBudget.selector);
        treasury.releaseBudget(CANCHA, 1);
        _release(EQUIPO, 100);
        _allocate(CANCHA, 100);
        _state(100, 100, 0);
    }

    function testLinkValidationAndSingleUseAtExecution() public {
        ClubGovernance fresh = new ClubGovernance([address(11), address(12), address(13)]);
        ClubTreasury vault = new ClubTreasury(address(fresh), token);
        vm.startPrank(address(11));
        vm.expectRevert(ClubGovernance.TreasuryNotLinked.selector);
        fresh.proposeAllocateBudget(CANCHA, 1);
        vm.expectRevert(ClubGovernance.InvalidTreasury.selector);
        fresh.proposeLinkTreasury(address(0), address(token));
        vm.expectRevert(ClubGovernance.InvalidTreasury.selector);
        fresh.proposeLinkTreasury(address(treasury), address(token));
        vm.expectRevert(ClubGovernance.InvalidTreasury.selector);
        fresh.proposeLinkTreasury(address(vault), address(gov));
        bytes32 a = fresh.proposeLinkTreasury(address(vault), address(token));
        bytes32 b = fresh.proposeLinkTreasury(address(vault), address(token));
        fresh.approve(a);
        fresh.approve(b);
        vm.stopPrank();
        vm.startPrank(address(12));
        fresh.approve(a);
        fresh.approve(b);
        vm.stopPrank();
        fresh.execute(a);
        vm.expectRevert(ClubGovernance.TreasuryAlreadyLinked.selector);
        fresh.execute(b);
        assertFalse(fresh.getOperation(b).executed);
        vm.prank(address(11));
        vm.expectRevert(ClubGovernance.TreasuryAlreadyLinked.selector);
        fresh.proposeLinkTreasury(address(vault), address(token));
        vm.expectRevert(ClubTreasury.InvalidReference.selector);
        new ClubTreasury(address(0), token);
        vm.expectRevert(ClubTreasury.InvalidReference.selector);
        new ClubTreasury(address(gov), IERC20(address(1)));
    }

    function testTreasuryOperationsExpireAndInvalidateWithCouncilVersion() public {
        treasury.deposit(100);
        vm.prank(address(11));
        bytes32 old = gov.proposeAllocateBudget(CANCHA, 10);
        vm.prank(address(11));
        gov.approve(old);
        vm.prank(address(12));
        gov.approve(old);
        vm.prank(address(11));
        bytes32 change = gov.proposeSetThreshold(3);
        _execute(change);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(old);
        vm.prank(address(11));
        bytes32 expired = gov.proposeAllocateBudget(CANCHA, 10);
        vm.prank(address(11));
        gov.approve(expired);
        vm.prank(address(12));
        gov.approve(expired);
        vm.prank(address(13));
        gov.approve(expired);
        vm.warp(gov.getOperation(expired).expiresAt);
        vm.expectRevert(ClubGovernance.OperationExpired.selector);
        gov.execute(expired);
        _state(100, 0, 0);
    }

    function testTreasuryPayloadHashAndRevalidation() public {
        treasury.deposit(100);
        vm.prank(address(11));
        bytes32 id = gov.proposeAllocateBudget(CANCHA, 80);
        ClubGovernance.Operation memory op = gov.getOperation(id);
        ClubGovernance.TreasuryParameters memory params =
            ClubGovernance.TreasuryParameters(address(treasury), address(0), CANCHA, 0, 80);
        assertEq(
            id,
            keccak256(
                abi.encode(
                    block.chainid,
                    address(gov),
                    op.nonce,
                    op.version,
                    op.action,
                    params,
                    op.expiresAt
                )
            )
        );
        vm.prank(address(11));
        gov.approve(id);
        vm.prank(address(12));
        gov.approve(id);
        _allocate(EQUIPO, 100);
        vm.expectRevert(ClubTreasury.InsufficientFreeFunds.selector);
        gov.execute(id);
        assertFalse(gov.getOperation(id).executed);
        _state(100, 100, 0);
        _release(EQUIPO, 80);
        gov.execute(id);
        _state(100, 100, 0);
    }

    function testDepositCannotReenterRecognitionAndDoubleCountIncomingTokens() public {
        ClubGovernance fresh = new ClubGovernance([address(11), address(12), address(13)]);
        AdversarialToken bad = new AdversarialToken();
        ClubTreasury vault = new ClubTreasury(address(fresh), bad);
        vm.prank(address(11));
        bytes32 link = fresh.proposeLinkTreasury(address(vault), address(bad));
        vm.prank(address(11));
        fresh.approve(link);
        vm.prank(address(12));
        fresh.approve(link);
        fresh.execute(link);
        vm.prank(address(11));
        bytes32 recognition = fresh.proposeRecognizeSurplus(10);
        vm.prank(address(11));
        fresh.approve(recognition);
        vm.prank(address(12));
        fresh.approve(recognition);
        bad.setCallback(fresh, recognition);
        bad.setMode(5);
        bad.mint(address(this), 10);
        bad.approve(address(vault), 10);
        vm.expectRevert(bytes4(keccak256("ReentrancyGuardReentrantCall()")));
        vault.deposit(10);
        assertEq(vault.accountedFunds(), 0);
        assertEq(bad.balanceOf(address(vault)), 0);
        assertEq(bad.allowance(address(this), address(vault)), 10);
        assertFalse(fresh.getOperation(recognition).executed);
        bad.setMode(0);
        vault.deposit(10);
        vm.expectRevert(ClubTreasury.InsufficientSurplus.selector);
        fresh.execute(recognition);
        assertEq(vault.accountedFunds(), 10);
        assertEq(vault.externalSurplus(), 0);
    }

    function testInvalidProposalParametersAndUnauthorizedProposalActions() public {
        vm.startPrank(address(11));
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        gov.proposeCreateCategory(0);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        gov.proposeAllocateBudget(0, 1);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        gov.proposeAllocateBudget(CANCHA, 0);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        gov.proposeReleaseBudget(CANCHA, 0);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        gov.proposeRecognizeSurplus(0);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        gov.proposeReallocateBudget(CANCHA, CANCHA, 1);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        gov.proposeReallocateBudget(CANCHA, 0, 1);
        vm.stopPrank();
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeLinkTreasury(address(treasury), address(token));
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeCreateCategory(CANCHA);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeReleaseBudget(CANCHA, 1);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeReallocateBudget(CANCHA, EQUIPO, 1);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeRecognizeSurplus(1);
    }

    function testFuzzConservation(
        uint96 depositAmount,
        uint96 directAmount,
        uint96 allocation,
        uint96 movement
    ) public {
        uint256 d = bound(depositAmount, 1, 500_000e6);
        uint256 e = bound(directAmount, 1, 500_000e6);
        uint256 r = bound(allocation, 1, d);
        uint256 m = bound(movement, 1, r);
        treasury.deposit(d);
        token.transfer(address(treasury), e);
        _allocate(CANCHA, r);
        _move(CANCHA, EQUIPO, m);
        _state(d, r, e);
        _release(EQUIPO, m);
        _state(d, r - m, e);
        _recognize(e);
        _state(d + e, r - m, 0);
        _allocate(EQUIPO, d + e - r + m);
        _state(d + e, d + e, 0);
    }
}
