// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {IERC5192} from "./interfaces/IERC5192.sol";
import {IClubMembership} from "./interfaces/IClubMembership.sol";

/// @notice Permanent institutional identity; validity is separate from NFT ownership and dues.
contract ClubMembership is ERC721, IERC5192, IClubMembership {
    error OnlyRegistry();
    error Soulbound();
    error InvalidMembership();
    event MembershipIssued(
        uint256 indexed memberId, uint256 indexed tokenId, address indexed account
    );
    event MembershipValidityChanged(uint256 indexed memberId, address indexed account, bool valid);

    address public immutable registry;
    uint256 public nextMemberId = 1;
    // Separate namespaces: token IDs are never used as institutional or generation IDs.
    uint256 public nextTokenId = 1_000_001;
    mapping(address => uint256) public memberIdOf;
    mapping(uint256 => address) public controllerOf;
    mapping(uint256 => uint256) public tokenOf;
    mapping(uint256 => uint256) public memberOfToken;
    mapping(uint256 => bool) public valid;

    constructor() ERC721("DAFC Carnet", "DAFCC") {
        registry = msg.sender;
    }

    modifier onlyRegistry() {
        if (msg.sender != registry) revert OnlyRegistry();
        _;
    }

    function activate(address account) external onlyRegistry returns (uint256 memberId) {
        if (account == address(0)) revert InvalidMembership();
        memberId = memberIdOf[account];
        if (memberId == 0) {
            memberId = nextMemberId++;
            uint256 tokenId = nextTokenId++;
            memberIdOf[account] = memberId;
            controllerOf[memberId] = account;
            tokenOf[memberId] = tokenId;
            memberOfToken[tokenId] = memberId;
            valid[memberId] = true;
            // State is complete before the receiver callback; Registry guards admission.
            _safeMint(account, tokenId);
            emit Locked(tokenId);
            emit MembershipIssued(memberId, tokenId, account);
        } else {
            if (valid[memberId]) revert InvalidMembership();
            valid[memberId] = true;
        }
        emit MembershipValidityChanged(memberId, account, true);
    }

    function invalidate(address account) external onlyRegistry {
        uint256 memberId = memberIdOf[account];
        if (!valid[memberId]) revert InvalidMembership();
        valid[memberId] = false;
        emit MembershipValidityChanged(memberId, account, false);
    }

    function locked(uint256 tokenId) external view returns (bool) {
        _requireOwned(tokenId);
        return true;
    }

    function supportsInterface(bytes4 id) public view override returns (bool) {
        return id == type(IERC5192).interfaceId || id == type(IClubMembership).interfaceId
            || super.supportsInterface(id);
    }

    function approve(address, uint256) public pure override {
        revert Soulbound();
    }

    function setApprovalForAll(address, bool) public pure override {
        revert Soulbound();
    }

    // All ERC721 transfer routes, internal transfers and burns pass through this hook.
    function _update(address to, uint256 tokenId, address auth)
        internal
        override
        returns (address)
    {
        if (to == address(0) || _ownerOf(tokenId) != address(0)) {
            revert Soulbound();
        }
        return super._update(to, tokenId, auth);
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        return 'data:application/json;utf8,{"name":"DAFC Carnet","description":"Non-transferable institutional membership. No proof of unique person or current voting rights."}';
    }
}
