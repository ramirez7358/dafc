// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IClubEligibility {
    function registry() external view returns (address);
    function memberIdOf(address account) external view returns (uint256);
    function hasValidMembership(address account) external view returns (bool);
    function membershipStatus(address account) external view returns (uint8);
    function canJoinNewVote(address account) external view returns (bool);
    function isEligibleAt(address account, uint256 revision, uint256 timestamp)
        external
        view
        returns (bool);
    function eligibleCountAt(uint256 revision, uint256 timestamp) external view returns (uint256);
}
