// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IClubMembership {
    function registry() external view returns (address);
    function memberIdOf(address account) external view returns (uint256);
    function controllerOf(uint256 memberId) external view returns (address);
    function tokenOf(uint256 memberId) external view returns (uint256);
    function memberOfToken(uint256 tokenId) external view returns (uint256);
    function valid(uint256 memberId) external view returns (bool);
    function activate(address account) external returns (uint256 memberId);
    function invalidate(address account) external;
}
