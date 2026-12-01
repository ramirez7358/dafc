// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {ClubEligibility} from "./ClubEligibility.sol";
import {ClubMembership} from "./ClubMembership.sol";

import {CalendarMonth} from "./libraries/CalendarMonth.sol";

interface IDuesTreasury {
    function collectMembershipFee(address payer, uint256 amount) external;
}

interface IAdmissionCouncil {
    function council(uint256 seat) external view returns (address);
}

/// @notice Institutional identities, calendar-month fees and historical eligibility.
contract ClubRegistry is ReentrancyGuard {
    error MonthlyFeesRequired();
    error FeesNotEnabled();
    error InvalidFeeConfiguration();
    error PeriodAlreadyPaid();
    error FutureRevision();
    error OnlySecretary();
    error AdmissionApprovalRequired();
    error AdmissionAlreadyApproved();
    event AdmissionApproved(address indexed account, address indexed secretary);
    event MonthlyFeesEnabled(address indexed treasury, uint256 fee, uint256 graceDays);
    event MembershipFeePaid(
        address indexed account,
        uint256 period,
        uint256 amount,
        uint256 paidUntil,
        uint256 graceUntil
    );
    uint256 public constant GRACE_PERIOD = 10 days;
    bool public monthlyFeesEnabled;
    uint256 public feesActivationRevision;
    address public duesTreasury;
    uint256 public monthlyFee;
    mapping(address => uint256) public paidPeriod;
    mapping(address => uint256) public paidUntil;
    mapping(address => bool) public admissionApproved;
    mapping(address => Checkpoint[]) private _paidHistory;
    mapping(uint256 => Checkpoint[]) private _periodCounts;
    mapping(uint256 => uint256) private _currentPeriodCounts;

    // The one-time activation is authorized by the council, never by an owner.
    function enableMonthlyFees(address treasury, uint256 fee) external onlyGovernance {
        if (monthlyFeesEnabled || treasury.code.length == 0 || fee == 0) {
            revert InvalidFeeConfiguration();
        }
        monthlyFeesEnabled = true;
        feesActivationRevision = ++membershipRevision;
        duesTreasury = treasury;
        monthlyFee = fee;
        emit MonthlyFeesEnabled(treasury, fee, 10);
    }

    function currentPeriod() external view returns (uint256 period, uint256 start, uint256 end) {
        return CalendarMonth.bounds(block.timestamp);
    }

    /// @return 0 non-member, 1 current, 2 grace, 3 overdue.
    function membershipStatus(address account) public view returns (uint8) {
        if (!isMember[account]) return 0;
        if (!monthlyFeesEnabled || block.timestamp < paidUntil[account]) return 1;
        return block.timestamp < paidUntil[account] + GRACE_PERIOD ? 2 : 3;
    }

    function isCurrent(address account) public view returns (bool) {
        uint8 status = membershipStatus(account);
        return status == 1 || status == 2;
    }

    function secretary() public view returns (address) {
        return IAdmissionCouncil(governance).council(1);
    }

    /// @notice Authorizes one admission. Registration and collection happen when that wallet pays.
    function approveAdmission(address account) external {
        if (msg.sender != secretary()) revert OnlySecretary();
        if (!monthlyFeesEnabled) revert FeesNotEnabled();
        if (account == address(0)) revert ZeroAddress();
        if (isMember[account]) revert AlreadyMember(account);
        if (admissionApproved[account]) revert AdmissionAlreadyApproved();
        admissionApproved[account] = true;
        emit AdmissionApproved(account, msg.sender);
    }

    function payMonthlyFee() external nonReentrant {
        if (!monthlyFeesEnabled) revert FeesNotEnabled();
        (uint256 period,, uint256 end) = CalendarMonth.bounds(block.timestamp);
        if (isMember[msg.sender] && paidPeriod[msg.sender] == period) revert PeriodAlreadyPaid();
        if (!isMember[msg.sender]) {
            if (!admissionApproved[msg.sender]) revert AdmissionApprovalRequired();
            delete admissionApproved[msg.sender];
            _addMember(msg.sender);
        } else {
            uint256 revision = ++membershipRevision;
            _changePeriodCount(paidPeriod[msg.sender], false, revision);
            paidPeriod[msg.sender] = period;
            paidUntil[msg.sender] = end;
            _paidHistory[msg.sender].push(Checkpoint(revision, period));
            _changePeriodCount(period, true, revision);
        }
        IDuesTreasury(duesTreasury).collectMembershipFee(msg.sender, monthlyFee);
        emit MembershipFeePaid(msg.sender, period, monthlyFee, end, end + GRACE_PERIOD);
    }

    function isEligibleAt(address account, uint256 revision, uint256 timestamp)
        external
        view
        returns (bool)
    {
        if (_lookup(_members[account], revision) != 1) return false;
        if (!monthlyFeesEnabled || revision < feesActivationRevision) return true;
        uint256 paid = _lookup(_paidHistory[account], revision);
        (uint256 period, uint256 start,) = CalendarMonth.bounds(timestamp);
        return paid == period || (paid + 1 == period && timestamp < start + GRACE_PERIOD);
    }

    function eligibleCountAt(uint256 revision, uint256 timestamp)
        external
        view
        returns (uint256 count)
    {
        if (!monthlyFeesEnabled || revision < feesActivationRevision) {
            return _lookup(_counts, revision);
        }
        (uint256 period, uint256 start,) = CalendarMonth.bounds(timestamp);
        count = _lookup(_periodCounts[period], revision);
        if (timestamp < start + GRACE_PERIOD) {
            count += _lookup(_periodCounts[period - 1], revision);
        }
    }

    function _changePeriodCount(uint256 period, bool add, uint256 revision) private {
        if (add) ++_currentPeriodCounts[period];
        else --_currentPeriodCounts[period];
        _periodCounts[period].push(Checkpoint(revision, _currentPeriodCounts[period]));
    }

    error OnlyGovernance();
    error ZeroAddress();
    error AlreadyMember(address account);
    error NotMember(address account);

    event MemberAdded(address indexed account, uint256 generation);
    event MemberRemoved(address indexed account, uint256 generation);

    address public immutable governance;
    ClubMembership public immutable membership;
    ClubEligibility public immutable eligibility;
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
        if (active) {
            (uint256 period,, uint256 end) = CalendarMonth.bounds(block.timestamp);
            paidPeriod[account] = period;
            paidUntil[account] = end;
            _paidHistory[account].push(Checkpoint(revision, period));
            _changePeriodCount(period, true, revision);
        } else {
            _changePeriodCount(paidPeriod[account], false, revision);
        }
    }

    constructor(address[3] memory founders) {
        governance = msg.sender;
        membership = new ClubMembership();
        eligibility = new ClubEligibility(address(this));
        for (uint256 i; i < 3; ++i) {
            _addMember(founders[i]);
        }
    }

    modifier onlyGovernance() {
        if (msg.sender != governance) revert OnlyGovernance();
        _;
    }

    function addMember(address account) external onlyGovernance nonReentrant {
        if (monthlyFeesEnabled) revert MonthlyFeesRequired();
        _addMember(account);
    }

    function removeMember(address account) external onlyGovernance nonReentrant {
        if (account == address(0)) revert ZeroAddress();
        if (!isMember[account]) revert NotMember(account);
        isMember[account] = false;
        _checkpoint(account, false);
        emit MemberRemoved(account, ++membershipGeneration[account]);
        membership.invalidate(account);
    }

    function _addMember(address account) private {
        if (account == address(0)) revert ZeroAddress();
        if (isMember[account]) revert AlreadyMember(account);
        isMember[account] = true;
        _checkpoint(account, true);
        emit MemberAdded(account, ++membershipGeneration[account]);
        membership.activate(account);
    }
}
