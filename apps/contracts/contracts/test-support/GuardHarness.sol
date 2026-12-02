// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IntentText} from "../guard/IntentText.sol";
import {OwnerKeyCheck} from "../guard/OwnerKeyCheck.sol";

/// @title GuardHarness
/// @notice Exposes OwnerKeyCheck and IntentText to tests; never deployed.
contract GuardHarness {
    function check(address signer, string calldata cosmosChainId, bytes calldata text, bytes calldata signature)
        external
        view
        returns (bytes32)
    {
        return OwnerKeyCheck.check(signer, cosmosChainId, text, signature);
    }

    function addText(uint256 chainId, address vault, address dest, uint256 nonce, uint256 expiry)
        external
        pure
        returns (string memory)
    {
        return string(IntentText.add(chainId, vault, dest, nonce, expiry));
    }

    function largeText(
        uint256 chainId,
        address vault,
        address dest,
        address token,
        uint256 amount,
        uint256 nonce,
        uint256 expiry
    ) external pure returns (string memory) {
        return string(IntentText.large(chainId, vault, dest, token, amount, nonce, expiry));
    }

    function raiseText(uint256 chainId, address vault, address token, uint256 limit, uint256 nonce, uint256 expiry)
        external
        pure
        returns (string memory)
    {
        return string(IntentText.raise(chainId, vault, token, limit, nonce, expiry));
    }
}
