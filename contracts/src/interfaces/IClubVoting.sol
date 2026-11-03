// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IClubVoting {
    error InvalidContent();
    error InvalidDuration();
    function governance() external view returns (address);
    function registry() external view returns (address);
    function openConsultation(
        string calldata title,
        string calldata uri,
        bytes32 contentHash,
        uint8 durationDays
    ) external returns (uint256);
}

/// @dev Read projection of the existing Voting ABI; no mutation or new authority.
interface IResponseVoting {
    struct Consultation {
        string title;
        string uri;
        bytes32 contentHash;
        uint256 revision;
        uint256 electorate;
        uint256 openedAt;
        uint256 closesAt;
        uint256 yes;
        uint256 no;
        uint256 abstain;
    }
    function getConsultation(uint256 id) external view returns (Consultation memory);
}
