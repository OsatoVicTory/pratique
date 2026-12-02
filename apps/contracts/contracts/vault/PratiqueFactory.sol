// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {OwnerKeyCheck} from "../guard/OwnerKeyCheck.sol";
import {PratiqueVault} from "./PratiqueVault.sol";

/// @title PratiqueFactory
/// @notice Creates one vault per owner and pins the owner's registered,
///         possession-proven ML-DSA-87 key in it.
contract PratiqueFactory {
    uint64 public constant MIN_DELAY = 60;
    uint64 public constant MAX_DELAY = 30 days;

    /// @notice The fUSD ERC-20 the vaults accept besides QOR.
    address public immutable fusd;
    mapping(address => address) public vaultOf;

    event VaultCreated(address indexed owner, address vault);

    error VaultExists(address vault);
    error BadDelay();

    constructor(address fusd_) {
        fusd = fusd_;
    }

    function createVault(uint64 delay, uint256 dailyLimitQor, uint256 dailyLimitFusd) external returns (address vault) {
        if (vaultOf[msg.sender] != address(0)) revert VaultExists(vaultOf[msg.sender]);
        if (delay < MIN_DELAY || delay > MAX_DELAY) revert BadDelay();
        bytes32 keyHash = keccak256(OwnerKeyCheck.currentKey(msg.sender));
        vault = address(new PratiqueVault(msg.sender, keyHash, delay, dailyLimitQor, dailyLimitFusd, fusd));
        vaultOf[msg.sender] = vault;
        emit VaultCreated(msg.sender, vault);
    }
}
