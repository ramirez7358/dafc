// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Wallet membership only; admission and identity checks happen off-chain.
contract ClubRegistry {
    error FutureRevision();
    error OnlyGovernance();
    error ZeroAddress();
    error AlreadyMember(address account);
    error NotMember(address account);

    event MemberAdded(address indexed account, uint256 generation);
    event MemberRemoved(address indexed account, uint256 generation);

    address public immutable governance;
    mapping(address => bool) public isMember;
    // Both exit and re-entry advance this value; old authorizations must never revive.
    mapping(address => uint256) public membershipGeneration;

    struct Checkpoint {
        uint256 revision;
        uint256 value;
    }
    uint256 public membershipRevision;
    uint256 private _memberCount;
    mapping(address => Checkpoint[]) private _members;
    Checkpoint[] private _counts;

    function isMemberAt(address account, uint256 revision) external view returns (bool) {
        return _lookup(_members[account], revision) == 1;
    }

    function memberCountAt(uint256 revision) external view returns (uint256) {
        return _lookup(_counts, revision);
    }

    function _lookup(Checkpoint[] storage history, uint256 revision)
        private
        view
        returns (uint256)
    {
        if (revision > membershipRevision) revert FutureRevision();
        uint256 low;
        uint256 high = history.length;
        while (low < high) {
            uint256 mid = low + (high - low) / 2;
            if (history[mid].revision > revision) high = mid;
            else low = mid + 1;
        }
        return low == 0 ? 0 : history[low - 1].value;
    }

    function _checkpoint(address account, bool active) private {
        uint256 revision = ++membershipRevision;
        if (active) ++_memberCount;
        else --_memberCount;
        _members[account].push(Checkpoint(revision, active ? 1 : 0));
        _counts.push(Checkpoint(revision, _memberCount));
    }

    constructor(address[3] memory founders) {
        governance = msg.sender;
        for (uint256 i; i < 3; ++i) {
            _addMember(founders[i]);
        }
    }

    modifier onlyGovernance() {
        if (msg.sender != governance) revert OnlyGovernance();
        _;
    }

    function addMember(address account) external onlyGovernance {
        _addMember(account);
    }

    function removeMember(address account) external onlyGovernance {
        if (account == address(0)) revert ZeroAddress();
        if (!isMember[account]) revert NotMember(account);
        isMember[account] = false;
        _checkpoint(account, false);
        emit MemberRemoved(account, ++membershipGeneration[account]);
    }

    function _addMember(address account) private {
        if (account == address(0)) revert ZeroAddress();
        if (isMember[account]) revert AlreadyMember(account);
        isMember[account] = true;
        _checkpoint(account, true);
        emit MemberAdded(account, ++membershipGeneration[account]);
    }
}
