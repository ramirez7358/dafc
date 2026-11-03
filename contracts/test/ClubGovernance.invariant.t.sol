// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {ClubGovernance} from "../src/ClubGovernance.sol";
import {ClubRegistry} from "../src/ClubRegistry.sol";

/// @dev Independent bounded model; calls only public APIs with realistic senders.
contract GovernanceHandler is Test {
    ClubGovernance public gov;
    address[8] public accounts;
    mapping(address => bool) public modelMember;
    mapping(address => bool) public modelCouncil;
    mapping(address => uint256) public modelGeneration;
    mapping(bytes32 => uint256) public executions;
    bytes32[] public ids;
    uint8 public modelThreshold = 2;
    uint256 public modelVersion = 1;
    bool public unauthorizedExecution;

    constructor(ClubGovernance governance) {
        gov = governance;
        for (uint256 i; i < 8; ++i) {
            address account = address(uint160(11 + i));
            accounts[i] = account;
            if (i < 3) {
                modelMember[account] = true;
                modelCouncil[account] = true;
                modelGeneration[account] = 1;
            }
        }
    }

    function propose(uint256 kind, uint256 who, uint256 other) external {
        address sender = gov.council(who % 3);
        address account = accounts[who % 8];
        vm.prank(sender);
        if (kind % 4 == 0) {
            try gov.proposeAddMember(account) returns (bytes32 id) {
                ids.push(id);
            } catch {}
        } else if (kind % 4 == 1) {
            try gov.proposeRemoveMember(account) returns (bytes32 id) {
                ids.push(id);
            } catch {}
        } else if (kind % 4 == 2) {
            try gov.proposeReplaceCouncil(sender, accounts[other % 8]) returns (bytes32 id) {
                ids.push(id);
            } catch {}
        } else {
            try gov.proposeSetThreshold(uint8(2 + other % 2)) returns (bytes32 id) {
                ids.push(id);
            } catch {}
        }
    }

    function approve(uint256 operation, uint256 sender) external {
        if (ids.length == 0) return;
        // Includes non-council members, repeat approvals, old and expired operations.
        vm.prank(accounts[sender % 8]);
        try gov.approve(ids[operation % ids.length]) {} catch {}
    }

    function execute(uint256 operation) external {
        if (ids.length == 0) return;
        bytes32 id = ids[operation % ids.length];
        ClubGovernance.Operation memory op = gov.getOperation(id);
        try gov.execute(id) {
            ++executions[id];
            if (
                op.executed || op.version != modelVersion || op.approvals < modelThreshold
                    || block.timestamp >= op.expiresAt
            ) unauthorizedExecution = true;
            if (op.action == ClubGovernance.Action.AddMember) {
                modelMember[op.account] = true;
                ++modelGeneration[op.account];
            } else if (op.action == ClubGovernance.Action.RemoveMember) {
                modelMember[op.account] = false;
                ++modelGeneration[op.account];
            } else if (op.action == ClubGovernance.Action.ReplaceCouncil) {
                modelCouncil[op.account] = false;
                modelCouncil[op.replacement] = true;
                ++modelVersion;
            } else {
                modelThreshold = op.newThreshold;
                ++modelVersion;
            }
        } catch {}
    }

    /// @dev Also generates successful multi-action traces instead of only reverts.
    function approvedAction(uint256 kind, uint256 who, uint256 other) external {
        this.propose(kind, who, other);
        if (ids.length == 0) return;
        bytes32 id = ids[ids.length - 1];
        for (uint256 i; i < 3; ++i) {
            vm.prank(gov.council(i));
            try gov.approve(id) {} catch {}
        }
        this.execute(ids.length - 1);
    }

    function advanceTime(uint32 secondsForward) external {
        vm.warp(block.timestamp + uint256(secondsForward % 8 days));
    }

    function operationCount() external view returns (uint256) {
        return ids.length;
    }
}

contract ClubGovernanceInvariantTest is StdInvariant, Test {
    ClubGovernance internal gov;
    ClubRegistry internal registry;
    GovernanceHandler internal handler;

    function setUp() public {
        gov = new ClubGovernance([address(11), address(12), address(13)]);
        registry = gov.registry();
        handler = new GovernanceHandler(gov);
        bytes4[] memory selectors = new bytes4[](5);
        selectors[0] = handler.propose.selector;
        selectors[1] = handler.approve.selector;
        selectors[2] = handler.execute.selector;
        selectors[3] = handler.approvedAction.selector;
        selectors[4] = handler.advanceTime.selector;
        targetSelector(FuzzSelector({addr: address(handler), selectors: selectors}));
        targetContract(address(handler));
    }

    function invariantCouncilAlwaysThreeDistinctActiveMembersAndValidThreshold() public view {
        uint256 count;
        for (uint256 i; i < 8; ++i) {
            address account = handler.accounts(i);
            if (gov.isCouncil(account)) {
                ++count;
                assertTrue(registry.isMember(account));
            }
            assertEq(gov.isCouncil(account), handler.modelCouncil(account));
            assertEq(registry.isMember(account), handler.modelMember(account));
            assertEq(registry.membershipGeneration(account), handler.modelGeneration(account));
        }
        assertEq(count, 3);
        for (uint256 i; i < 3; ++i) {
            assertTrue(gov.isCouncil(gov.council(i)));
            for (uint256 j; j < i; ++j) {
                assertTrue(gov.council(i) != gov.council(j));
            }
        }
        assertTrue(gov.threshold() == 2 || gov.threshold() == 3);
        assertEq(gov.threshold(), handler.modelThreshold());
        assertEq(gov.councilVersion(), handler.modelVersion());
        assertEq(registry.governance(), address(gov));
    }

    function invariantApprovalsAreDistinctAndExecutionAuthorizedAndUnique() public view {
        assertFalse(handler.unauthorizedExecution());
        for (uint256 i; i < handler.operationCount(); ++i) {
            bytes32 id = handler.ids(i);
            ClubGovernance.Operation memory op = gov.getOperation(id);
            uint256 approvals;
            for (uint256 j; j < 8; ++j) {
                if (gov.hasApproved(id, handler.accounts(j))) ++approvals;
            }
            assertEq(op.approvals, approvals);
            assertLe(approvals, 3);
            assertLe(handler.executions(id), 1);
            assertEq(op.executed, handler.executions(id) == 1);
        }
    }
}
