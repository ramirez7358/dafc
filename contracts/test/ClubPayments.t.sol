// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {TreasuryFixture} from "./ClubTreasury.t.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {MockToken} from "../src/mocks/MockToken.sol";

contract PaymentToken is MockToken {
    uint256 public mode;
    ClubTreasury public vault;
    bytes32 public category;
    ClubGovernance public gov;
    bytes32 public operation;

    function configure(uint256 m, ClubTreasury v, bytes32 c, ClubGovernance g, bytes32 op)
        external
    {
        mode = m;
        vault = v;
        category = c;
        gov = g;
        operation = op;
    }

    function transfer(address to, uint256 amount) public override returns (bool) {
        if (mode == 1) {
            super.transfer(to, amount);
            return false;
        }
        if (mode == 2) revert("mock failure");
        if (mode == 3) return true;
        if (mode == 4) return super.transfer(to, amount - 1);
        super.transfer(to, amount);
        if (mode == 5) vault.pay(category, to, 1);
        if (mode == 6) gov.execute(operation);
        return true;
    }
}

contract ClubPaymentsTest is TreasuryFixture {
    address constant SPENDER = address(21);
    address constant SPORT = address(22);
    address constant RECIPIENT = address(90);
    event PaymentExecuted(
        address indexed spender, bytes32 indexed category, address indexed recipient, uint256 amount
    );
    event DelegateGranted(
        address indexed spender,
        bytes32 indexed category,
        uint256 limit,
        uint256 expiresAt,
        uint256 generation,
        uint256 epoch
    );
    event DelegateRevoked(address indexed spender, bytes32 indexed category);
    event PauseChanged(bool paused);

    function setUp() public override {
        super.setUp();
        _add(SPENDER);
        _add(SPORT);
        treasury.deposit(1000);
        _allocate(CANCHA, 600);
        _allocate(EQUIPO, 400);
    }

    function _add(address a) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeAddMember(a);
        _execute(id);
    }

    function _grant(address a, bytes32 c, uint256 limit, uint256 expiry) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeGrantDelegate(a, c, limit, expiry);
        _execute(id);
    }

    function _revoke(address a, bytes32 c) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeRevokeDelegate(a, c);
        _execute(id);
    }

    function _pause(bool value) internal {
        vm.prank(address(11));
        bytes32 id = gov.proposeSetTreasuryPaused(value);
        _execute(id);
    }

    function _pay(address a, bytes32 c, uint256 amount) internal {
        vm.prank(a);
        treasury.pay(c, RECIPIENT, amount);
    }

    function _approve(bytes32 id) internal {
        vm.prank(address(11));
        gov.approve(id);
        vm.prank(address(12));
        gov.approve(id);
    }

    function testDemoCanchaEquipamientoMultiplePaymentsAndExhaustion() public {
        _grant(SPENDER, CANCHA, 200, block.timestamp + 30 days);
        _grant(SPORT, EQUIPO, 400, block.timestamp + 30 days);
        vm.expectEmit(true, true, true, true, address(treasury));
        emit PaymentExecuted(SPENDER, CANCHA, RECIPIENT, 200);
        _pay(SPENDER, CANCHA, 200);
        vm.expectRevert(ClubTreasury.LimitExceeded.selector);
        _pay(SPENDER, CANCHA, 201);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, EQUIPO, 1);
        _pay(SPENDER, CANCHA, 200);
        _pay(SPENDER, CANCHA, 200);
        vm.expectRevert(ClubTreasury.InsufficientBudget.selector);
        _pay(SPENDER, CANCHA, 1);
        _pay(SPORT, EQUIPO, 400);
        _state(0, 0, 0);
        assertEq(token.balanceOf(RECIPIENT), 1000);
        vm.expectRevert(ClubTreasury.InsufficientBudget.selector);
        vm.prank(address(gov));
        treasury.releaseBudget(CANCHA, 1);
        vm.expectRevert(ClubTreasury.InsufficientBudget.selector);
        vm.prank(address(gov));
        treasury.reallocateBudget(EQUIPO, CANCHA, 1);
        vm.expectRevert(ClubTreasury.InsufficientFreeFunds.selector);
        vm.prank(address(gov));
        treasury.allocateBudget(CANCHA, 1);
        _revoke(SPENDER, CANCHA);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, CANCHA, 1);
    }

    /// @dev Accepted trust limit: a majority and an eligible delegate can collude.
    function testColludingMajorityAndDelegateCanPayCouncilBeneficiary() public {
        _grant(SPENDER, CANCHA, 200, block.timestamp + 1 days);
        address beneficiary = address(11);
        assertFalse(treasury.isDelegate(beneficiary, CANCHA));
        vm.prank(SPENDER);
        treasury.pay(CANCHA, beneficiary, 200);
        assertEq(token.balanceOf(beneficiary), 200);
        assertEq(treasury.remainingBudget(CANCHA), 400);
        _state(800, 800, 0);
        // Funds and authority remain bounded; the contract cannot judge the purchase.
    }

    function testInvalidPaymentsAndNoImplicitAuthority() public {
        _grant(SPENDER, CANCHA, 200, block.timestamp + 1 days);
        vm.startPrank(SPENDER);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        treasury.pay(CANCHA, RECIPIENT, 0);
        vm.expectRevert(ClubTreasury.InvalidRecipient.selector);
        treasury.pay(CANCHA, address(0), 1);
        vm.expectRevert(ClubTreasury.InvalidRecipient.selector);
        treasury.pay(CANCHA, address(treasury), 1);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        treasury.pay(bytes32(uint256(9)), RECIPIENT, 1);
        vm.stopPrank();
        address[4] memory actors = [address(11), address(12), SPORT, address(99)];
        for (uint256 i; i < actors.length; ++i) {
            vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
            _pay(actors[i], CANCHA, 1);
        }
        _state(1000, 1000, 0);
    }

    function testExpiryExactReplacementAndRevocationEvents() public {
        uint256 expiry = block.timestamp + 100;
        vm.expectEmit(true, true, false, true, address(treasury));
        emit DelegateGranted(SPENDER, CANCHA, 200, expiry, 1, 0);
        vm.prank(address(gov));
        treasury.grantDelegate(SPENDER, CANCHA, 200, expiry);
        _grant(SPENDER, CANCHA, 20, expiry);
        vm.expectRevert(ClubTreasury.LimitExceeded.selector);
        _pay(SPENDER, CANCHA, 21);
        vm.warp(expiry - 1);
        _pay(SPENDER, CANCHA, 20);
        vm.warp(expiry);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, CANCHA, 1);
        _grant(SPENDER, CANCHA, 20, expiry + 100);
        vm.expectEmit(true, true, false, true, address(treasury));
        emit DelegateRevoked(SPENDER, CANCHA);
        vm.prank(address(gov));
        treasury.revokeDelegate(SPENDER, CANCHA);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, CANCHA, 1);
    }

    function testExitReentryInvalidatesGrantAndPendingProposal() public {
        _grant(SPENDER, CANCHA, 200, block.timestamp + 30 days);
        vm.prank(address(11));
        bytes32 pending = gov.proposeGrantDelegate(SPENDER, EQUIPO, 100, block.timestamp + 30 days);
        _approve(pending);
        vm.prank(address(11));
        bytes32 remove = gov.proposeRemoveMember(SPENDER);
        _execute(remove);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, CANCHA, 1);
        _add(SPENDER);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, CANCHA, 1);
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(pending);
        assertFalse(gov.getOperation(pending).executed);
        _grant(SPENDER, CANCHA, 100, block.timestamp + 30 days);
        _pay(SPENDER, CANCHA, 100);
    }

    function testCouncilAdmissionInvalidatesEveryCategoryPermanently() public {
        _grant(SPENDER, CANCHA, 100, block.timestamp + 30 days);
        _grant(SPENDER, EQUIPO, 100, block.timestamp + 30 days);
        vm.prank(address(11));
        bytes32 id = gov.proposeReplaceCouncil(address(13), SPENDER);
        _execute(id);
        assertEq(treasury.delegationEpoch(SPENDER), 1);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, CANCHA, 1);
        vm.prank(address(11));
        vm.expectRevert(ClubTreasury.InvalidDelegate.selector);
        gov.proposeGrantDelegate(SPENDER, CANCHA, 100, block.timestamp + 30 days);
        vm.prank(address(11));
        id = gov.proposeReplaceCouncil(SPENDER, address(13));
        _execute(id);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, CANCHA, 1);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, EQUIPO, 1);
        _grant(SPENDER, CANCHA, 100, block.timestamp + 30 days);
        _pay(SPENDER, CANCHA, 100);
    }

    function testPendingGrantCannotUndoRevocationOrReplacement() public {
        for (uint256 i; i < 2; ++i) {
            vm.prank(address(11));
            bytes32 old = gov.proposeGrantDelegate(SPENDER, CANCHA, 500, block.timestamp + 30 days);
            _approve(old);
            if (i == 0) _revoke(SPENDER, CANCHA);
            else _grant(SPENDER, CANCHA, 10, block.timestamp + 30 days);
            vm.expectRevert(ClubGovernance.StaleOperation.selector);
            gov.execute(old);
            assertFalse(gov.getOperation(old).executed);
        }
    }

    function testNoSelfExpansionAndThresholdForGrantsAndPause() public {
        _grant(SPENDER, CANCHA, 10, block.timestamp + 30 days);
        vm.startPrank(SPENDER);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeAllocateBudget(CANCHA, 1);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeGrantDelegate(SPENDER, CANCHA, 1000, block.timestamp + 30 days);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeRevokeDelegate(SPORT, EQUIPO);
        vm.expectRevert(ClubGovernance.NotCouncil.selector);
        gov.proposeSetTreasuryPaused(false);
        vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
        treasury.grantDelegate(SPENDER, EQUIPO, 100, block.timestamp + 30 days);
        vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
        treasury.revokeDelegate(SPORT, EQUIPO);
        vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
        treasury.invalidateDelegations(SPORT);
        vm.expectRevert(ClubTreasury.OnlyGovernance.selector);
        treasury.setPaused(true);
        vm.stopPrank();
        for (uint256 i; i < 2; ++i) {
            vm.prank(address(11));
            bytes32 id = i == 0
                ? gov.proposeGrantDelegate(SPORT, EQUIPO, 10, block.timestamp + 30 days)
                : gov.proposeSetTreasuryPaused(true);
            vm.prank(address(11));
            gov.approve(id);
            vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
            gov.execute(id);
            vm.prank(address(12));
            gov.approve(id);
            gov.execute(id);
            vm.expectRevert(ClubGovernance.AlreadyExecuted.selector);
            gov.execute(id);
        }
    }

    function testPauseBlocksExpansionAllowsReductionsAndTimeKeepsRunning() public {
        uint256 expiry = block.timestamp + 100;
        _grant(SPENDER, CANCHA, 100, expiry);
        vm.prank(address(11));
        bytes32 grant = gov.proposeGrantDelegate(SPORT, EQUIPO, 100, expiry + 1000);
        _approve(grant);
        _pause(true);
        vm.expectRevert(ClubTreasury.TreasuryPaused.selector);
        treasury.deposit(1);
        vm.expectRevert(ClubTreasury.TreasuryPaused.selector);
        _pay(SPENDER, CANCHA, 1);
        vm.expectRevert(ClubTreasury.TreasuryPaused.selector);
        vm.prank(address(gov));
        treasury.allocateBudget(CANCHA, 1);
        vm.expectRevert(ClubTreasury.TreasuryPaused.selector);
        vm.prank(address(gov));
        treasury.reallocateBudget(CANCHA, EQUIPO, 1);
        vm.expectRevert(ClubTreasury.TreasuryPaused.selector);
        gov.execute(grant);
        assertFalse(gov.getOperation(grant).executed);
        _release(CANCHA, 100);
        _revoke(SPORT, EQUIPO);
        _add(address(23));
        token.transfer(address(treasury), 10);
        _recognize(10);
        _state(1010, 900, 0);
        vm.warp(expiry);
        vm.prank(address(11));
        bytes32 resume = gov.proposeSetTreasuryPaused(false);
        vm.prank(address(11));
        gov.approve(resume);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(resume);
        vm.prank(address(12));
        gov.approve(resume);
        vm.expectEmit(false, false, false, true, address(treasury));
        emit PauseChanged(false);
        gov.execute(resume);
        vm.expectRevert(ClubTreasury.UnauthorizedPayment.selector);
        _pay(SPENDER, CANCHA, 1);
        treasury.deposit(1);
        _grant(SPENDER, CANCHA, 100, expiry + 1000);
        _pay(SPENDER, CANCHA, 100);
    }

    function testInvalidGrantsAndExecutionExpiry() public {
        vm.startPrank(address(11));
        vm.expectRevert(ClubTreasury.InvalidDelegate.selector);
        gov.proposeGrantDelegate(address(0), CANCHA, 1, block.timestamp + 1);
        vm.expectRevert(ClubTreasury.InvalidDelegate.selector);
        gov.proposeGrantDelegate(address(13), CANCHA, 1, block.timestamp + 1);
        vm.expectRevert(ClubTreasury.InvalidDelegate.selector);
        gov.proposeGrantDelegate(address(99), CANCHA, 1, block.timestamp + 1);
        vm.expectRevert(ClubTreasury.InvalidAmount.selector);
        gov.proposeGrantDelegate(SPENDER, CANCHA, 0, block.timestamp + 1);
        vm.expectRevert(ClubTreasury.InvalidExpiry.selector);
        gov.proposeGrantDelegate(SPENDER, CANCHA, 1, block.timestamp);
        vm.expectRevert(ClubTreasury.InvalidCategory.selector);
        gov.proposeGrantDelegate(SPENDER, 0, 1, block.timestamp + 1);
        bytes32 id = gov.proposeGrantDelegate(SPENDER, CANCHA, 1, block.timestamp + 1);
        vm.stopPrank();
        _approve(id);
        vm.warp(block.timestamp + 1);
        vm.expectRevert(ClubTreasury.InvalidExpiry.selector);
        gov.execute(id);
        assertFalse(gov.getOperation(id).executed);
    }

    function testDelegationPayloadHashAndThreeApprovalResume() public {
        vm.prank(address(11));
        bytes32 id = gov.proposeGrantDelegate(SPENDER, CANCHA, 100, block.timestamp + 30 days);
        ClubGovernance.Operation memory op = gov.getOperation(id);
        ClubGovernance.DelegationParameters memory p = ClubGovernance.DelegationParameters(
            SPENDER, CANCHA, 100, block.timestamp + 30 days, 1, 0, 0, false
        );
        assertEq(
            id,
            keccak256(
                abi.encode(
                    block.chainid, address(gov), op.nonce, op.version, op.action, p, op.expiresAt
                )
            )
        );
        _pause(true);
        vm.prank(address(11));
        bytes32 threshold = gov.proposeSetThreshold(3);
        _execute(threshold);
        vm.prank(address(11));
        bytes32 resume = gov.proposeSetTreasuryPaused(false);
        _approve(resume);
        vm.expectRevert(ClubGovernance.InsufficientApprovals.selector);
        gov.execute(resume);
        vm.prank(address(13));
        gov.approve(resume);
        gov.execute(resume);
        assertFalse(treasury.paused());
        vm.expectRevert(ClubGovernance.StaleOperation.selector);
        gov.execute(id);
    }

    function testFuzzPaymentsConserveFunds(uint96 rawLimit, uint96 rawAmount) public {
        uint256 limit = bound(rawLimit, 1, 600);
        uint256 amount = bound(rawAmount, 1, limit);
        _grant(SPENDER, CANCHA, limit, block.timestamp + 30 days);
        _pay(SPENDER, CANCHA, amount);
        _state(1000 - amount, 1000 - amount, 0);
        assertEq(treasury.remainingBudget(CANCHA), 600 - amount);
        assertEq(token.balanceOf(RECIPIENT), amount);
        if (amount < 600) _release(CANCHA, 600 - amount);
        _state(1000 - amount, 400, 0);
    }

    function testOutgoingFailuresAndReentrancyRollback() public {
        PaymentToken bad = new PaymentToken();
        ClubTreasury vault = new ClubTreasury(address(gov), bad);
        bad.mint(address(this), 100);
        bad.approve(address(vault), 100);
        vault.deposit(100);
        vm.startPrank(address(gov));
        vault.createCategory(CANCHA);
        vault.allocateBudget(CANCHA, 100);
        vault.grantDelegate(SPENDER, CANCHA, 100, block.timestamp + 30 days);
        vm.stopPrank();
        // The linked-vault callback is exercised separately below.
        vm.prank(address(11));
        bytes32 op = gov.proposeSetTreasuryPaused(true);
        _approve(op);
        // Modes 1-5 cover false, revert, no transfer, short transfer and nested payment.
        for (uint256 mode = 1; mode <= 5; ++mode) {
            bad.configure(mode, vault, CANCHA, gov, op);
            vm.prank(SPENDER);
            vm.expectRevert();
            vault.pay(CANCHA, RECIPIENT, 10);
            assertEq(vault.accountedFunds(), 100);
            assertEq(vault.totalReserved(), 100);
            assertEq(vault.remainingBudget(CANCHA), 100);
            assertEq(bad.balanceOf(address(vault)), 100);
            assertEq(bad.balanceOf(RECIPIENT), 0);
        }
        bad.configure(0, vault, CANCHA, gov, op);
        vm.prank(SPENDER);
        vault.pay(CANCHA, RECIPIENT, 10);
        assertEq(vault.accountedFunds(), 90);
        assertEq(bad.balanceOf(RECIPIENT), 10);
    }

    function testCallbackCannotExecuteGovernanceMutationDuringPayment() public {
        gov = new ClubGovernance([address(11), address(12), address(13)]);
        PaymentToken bad = new PaymentToken();
        treasury = new ClubTreasury(address(gov), bad);
        vm.prank(address(11));
        bytes32 id = gov.proposeLinkTreasury(address(treasury), address(bad));
        _execute(id);
        _add(SPENDER);
        _create(CANCHA);
        bad.mint(address(this), 100);
        bad.approve(address(treasury), 100);
        treasury.deposit(100);
        _allocate(CANCHA, 100);
        _grant(SPENDER, CANCHA, 100, block.timestamp + 30 days);
        vm.prank(address(11));
        id = gov.proposeSetTreasuryPaused(true);
        _approve(id);
        bad.configure(6, treasury, CANCHA, gov, id);
        vm.expectRevert(bytes4(keccak256("ReentrancyGuardReentrantCall()")));
        _pay(SPENDER, CANCHA, 10);
        assertFalse(gov.getOperation(id).executed);
        assertFalse(treasury.paused());
        assertEq(treasury.accountedFunds(), 100);
        assertEq(treasury.totalReserved(), 100);
        assertEq(treasury.remainingBudget(CANCHA), 100);
        assertEq(bad.balanceOf(address(treasury)), 100);
        assertEq(bad.balanceOf(RECIPIENT), 0);
    }
}
