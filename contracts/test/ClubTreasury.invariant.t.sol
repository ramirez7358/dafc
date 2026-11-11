// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {TreasuryFixture} from "./ClubTreasury.t.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubTreasury} from "../src/ClubTreasury.sol";
import {MockToken} from "../src/mocks/MockToken.sol";

/// @dev Expected results derive only from input history, never from Treasury balances.
contract TreasuryHandler is Test {
    // The handler is admitted as a contract wallet and accepts its institutional NFT.
    function onERC721Received(address, address, uint256, bytes calldata)
        external
        pure
        returns (bytes4)
    {
        return 0x150b7a02;
    }

    ClubGovernance public gov;
    ClubTreasury public treasury;
    MockToken public token;
    bytes32[3] public categories;
    uint256[3] public modelBudget;
    uint256 public payments;
    bool[3] public permitted;
    uint256 public deposits;
    uint256 public directTransfers;
    uint256 public recognized;
    uint256 public successfulReservations;
    uint256 public rejectedReservations;

    constructor(ClubGovernance gov_, ClubTreasury treasury_, MockToken token_) {
        gov = gov_;
        treasury = treasury_;
        token = token_;
        categories = [keccak256("Cancha"), keccak256("Equipamiento"), keccak256("Infraestructura")];
        token.approve(address(treasury), type(uint256).max);
    }

    function deposit(uint96 raw) external {
        uint256 amount = bound(raw, 1, 1_000_000e6);
        token.mint(address(this), amount);
        treasury.deposit(amount);
        deposits += amount;
    }

    function directTransfer(uint96 raw) external {
        uint256 amount = bound(raw, 1, 1_000_000e6);
        token.mint(address(this), amount);
        token.transfer(address(treasury), amount);
        directTransfers += amount;
    }

    function failedDeposit(uint96 raw) external {
        uint256 amount = bound(raw, 1, 1_000_000e6);
        token.mint(address(this), amount);
        token.approve(address(treasury), amount - 1);
        (bool ok,) = address(treasury).call(abi.encodeCall(treasury.deposit, (amount)));
        assertFalse(ok);
        token.approve(address(treasury), type(uint256).max);
    }

    /// @dev Both valid and invalid amounts; failed execution must preserve all accounting.
    function budgetAction(uint256 kind, uint256 category, uint256 other, uint96 raw, bool valid)
        external
    {
        kind %= 4;
        category %= 3;
        other %= 3;
        uint256 available;
        if (kind == 0) available = deposits + recognized - payments - modelReserved();
        else if (kind == 3) available = directTransfers - recognized;
        else available = modelBudget[category];
        uint256 amount = valid && available > 0 ? bound(raw, 1, available) : available + 1;
        if (kind == 2 && category == other) other = (other + 1) % 3;
        bytes32 id;
        vm.prank(address(11));
        if (kind == 0) {
            id = gov.proposeAllocateBudget(categories[category], amount);
        } else if (kind == 1) {
            id = gov.proposeReleaseBudget(categories[category], amount);
        } else if (kind == 2) {
            id = gov.proposeReallocateBudget(categories[category], categories[other], amount);
        } else {
            id = gov.proposeRecognizeSurplus(amount);
        }
        vm.prank(address(11));
        gov.approve(id);
        vm.prank(address(12));
        gov.approve(id);
        bool expected = amount <= available;
        try gov.execute(id) {
            assertTrue(expected);
            ++successfulReservations;
            if (kind == 0) {
                modelBudget[category] += amount;
            } else if (kind == 1) {
                modelBudget[category] -= amount;
            } else if (kind == 2) {
                modelBudget[category] -= amount;
                modelBudget[other] += amount;
            } else {
                recognized += amount;
            }
            (bool replay,) = address(gov).call(abi.encodeCall(gov.execute, (id)));
            assertFalse(replay);
        } catch {
            assertFalse(expected);
            assertFalse(gov.getOperation(id).executed);
            ++rejectedReservations;
        }
    }

    function unauthorizedAllocation(uint256 category, uint96 amount) external {
        (bool ok,) = address(treasury)
            .call(
                abi.encodeCall(treasury.allocateBudget, (categories[category % 3], uint256(amount)))
            );
        assertFalse(ok);
    }

    function delegation(uint256 category, bool grant) external {
        category %= 3;
        vm.prank(address(11));
        bytes32 id = grant
            ? gov.proposeGrantDelegate(
                address(this), categories[category], 100e6, block.timestamp + 30 days
            )
            : gov.proposeRevokeDelegate(address(this), categories[category]);
        vm.prank(address(11));
        gov.approve(id);
        vm.prank(address(12));
        gov.approve(id);
        gov.execute(id);
        permitted[category] = grant;
    }

    function pay(uint256 category, uint96 raw, bool valid) external {
        category %= 3;
        uint256 available = modelBudget[category] < 100e6 ? modelBudget[category] : 100e6;
        uint256 amount = valid && available > 0 ? bound(raw, 1, available) : available + 1;
        bool expected = permitted[category] && amount <= available;
        try treasury.pay(categories[category], address(999), amount) {
            assertTrue(expected);
            payments += amount;
            modelBudget[category] -= amount;
        } catch {
            assertFalse(expected);
        }
    }

    function modelReserved() public view returns (uint256) {
        return modelBudget[0] + modelBudget[1] + modelBudget[2];
    }
}

contract ClubTreasuryInvariantTest is StdInvariant, TreasuryFixture {
    TreasuryHandler internal handler;

    function setUp() public override {
        super.setUp();
        _create(keccak256("Infraestructura"));
        handler = new TreasuryHandler(gov, treasury, token);
        vm.prank(address(11));
        bytes32 id = gov.proposeAddMember(address(handler));
        _execute(id);
        bytes4[] memory selectors = new bytes4[](7);
        selectors[0] = handler.deposit.selector;
        selectors[1] = handler.directTransfer.selector;
        selectors[2] = handler.budgetAction.selector;
        selectors[3] = handler.failedDeposit.selector;
        selectors[4] = handler.unauthorizedAllocation.selector;
        selectors[5] = handler.delegation.selector;
        selectors[6] = handler.pay.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
        targetContract(address(handler));
    }

    function invariantConservationAndNoDoubleReservation() public view {
        uint256 a = handler.deposits() + handler.recognized() - handler.payments();
        uint256 b = handler.deposits() + handler.directTransfers() - handler.payments();
        uint256 r = handler.modelReserved();
        assertEq(treasury.accountedFunds(), a);
        assertEq(token.balanceOf(address(treasury)), b);
        assertEq(treasury.totalReserved(), r);
        assertEq(treasury.freeFunds(), a - r);
        assertEq(treasury.externalSurplus(), handler.directTransfers() - handler.recognized());
        assertLe(r, a);
        assertLe(a, b);
        uint256 sum;
        for (uint256 i; i < 3; ++i) {
            uint256 remaining = treasury.remainingBudget(handler.categories(i));
            assertEq(remaining, handler.modelBudget(i));
            sum += remaining;
        }
        assertEq(sum, r);
        assertEq(token.balanceOf(address(999)), handler.payments());
        for (uint256 i; i < 3; ++i) {
            assertEq(
                treasury.isDelegate(address(handler), handler.categories(i)), handler.permitted(i)
            );
        }
    }
}
