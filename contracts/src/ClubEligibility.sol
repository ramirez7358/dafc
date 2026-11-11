// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IClubMembership} from "./interfaces/IClubMembership.sol";
import {IClubEligibility} from "./interfaces/IClubEligibility.sol";

interface IEligibilityRegistry {
    function membership() external view returns (IClubMembership);
    function governance() external view returns (address);
    function isMember(address account) external view returns (bool);
    function isCurrent(address account) external view returns (bool);
    function membershipStatus(address account) external view returns (uint8);
    function isEligibleAt(address account, uint256 revision, uint256 timestamp)
        external
        view
        returns (bool);
    function eligibleCountAt(uint256 revision, uint256 timestamp) external view returns (uint256);
}

interface IEligibilityGovernance {
    function voting() external view returns (address);
    function treasury() external view returns (address);
}

interface IEligibilityTreasury {
    function bindingProposals() external view returns (address);
}

interface IEligibilityBallot {
    function isEligible(uint256 id, address account) external view returns (bool);
    function voteOf(uint256 id, address account) external view returns (uint8);
}

interface IEligibilityBinding {
    function isMemberEligible(uint256 id, address account) external view returns (bool);
    function memberVoteOf(uint256 id, address account) external view returns (uint8);
}

/// @notice Read-only projection. Registry checkpoints remain the sole electoral/economic source.
contract ClubEligibility is IClubEligibility {
    address public immutable registry;

    constructor(address registry_) {
        registry = registry_;
    }

    function memberIdOf(address account) public view returns (uint256) {
        return IEligibilityRegistry(registry).membership().memberIdOf(account);
    }

    function hasValidMembership(address account) public view returns (bool) {
        IEligibilityRegistry r = IEligibilityRegistry(registry);
        uint256 id = memberIdOf(account);
        return id != 0 && r.isMember(account) && r.membership().valid(id);
    }

    function membershipStatus(address account) external view returns (uint8) {
        return IEligibilityRegistry(registry).membershipStatus(account);
    }

    function canJoinNewVote(address account) external view returns (bool) {
        return hasValidMembership(account) && IEligibilityRegistry(registry).isCurrent(account);
    }

    function isEligibleAt(address account, uint256 revision, uint256 timestamp)
        external
        view
        returns (bool)
    {
        // Do not consult CURRENT NFT validity: exit/arrears cannot rewrite an open roll.
        return IEligibilityRegistry(registry).isEligibleAt(account, revision, timestamp);
    }

    function eligibleCountAt(uint256 revision, uint256 timestamp) external view returns (uint256) {
        return IEligibilityRegistry(registry).eligibleCountAt(revision, timestamp);
    }

    function consultationParticipation(uint256 id, address account)
        external
        view
        returns (bool eligible, bool voted)
    {
        address g = IEligibilityRegistry(registry).governance();
        IEligibilityBallot ballot = IEligibilityBallot(IEligibilityGovernance(g).voting());
        return (ballot.isEligible(id, account), ballot.voteOf(id, account) != 0);
    }

    function bindingParticipation(uint256 id, address account)
        external
        view
        returns (bool eligible, bool voted)
    {
        address g = IEligibilityRegistry(registry).governance();
        address t = IEligibilityGovernance(g).treasury();
        IEligibilityBinding ballot = IEligibilityBinding(IEligibilityTreasury(t).bindingProposals());
        return (ballot.isMemberEligible(id, account), ballot.memberVoteOf(id, account) != 0);
    }
}
