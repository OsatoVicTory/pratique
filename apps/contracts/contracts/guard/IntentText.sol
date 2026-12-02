// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IntentText
/// @notice Builds the exact texts a vault owner signs with their post-quantum
///         key: lowercase hex addresses, decimal numbers, fields joined by "|".
library IntentText {
    bytes16 private constant HEX = "0123456789abcdef";

    function hexAddress(address account) internal pure returns (bytes memory out) {
        out = new bytes(42);
        out[0] = "0";
        out[1] = "x";
        uint160 value = uint160(account);
        for (uint256 i = 41; i > 1; i--) {
            out[i] = HEX[value & 0xf];
            value >>= 4;
        }
    }

    function decimal(uint256 value) internal pure returns (bytes memory out) {
        if (value == 0) return "0";
        uint256 digits;
        for (uint256 v = value; v != 0; v /= 10) digits++;
        out = new bytes(digits);
        for (uint256 i = digits; i > 0; i--) {
            out[i - 1] = bytes1(uint8(48 + (value % 10)));
            value /= 10;
        }
    }

    function _head(bytes memory action, uint256 chainId, address vault) private pure returns (bytes memory) {
        return bytes.concat("pratique-v1|", action, "|", decimal(chainId), "|", hexAddress(vault), "|");
    }

    function _tail(uint256 nonce, uint256 expiry) private pure returns (bytes memory) {
        return bytes.concat(decimal(nonce), "|", decimal(expiry));
    }

    /// @notice `pratique-v1|add|<chainId>|<vault>|<dest>|<nonce>|<expiry>`
    function add(uint256 chainId, address vault, address dest, uint256 nonce, uint256 expiry)
        internal
        pure
        returns (bytes memory)
    {
        return bytes.concat(_head("add", chainId, vault), hexAddress(dest), "|", _tail(nonce, expiry));
    }

    /// @notice `pratique-v1|large|<chainId>|<vault>|<dest>|<token>|<amount>|<nonce>|<expiry>`
    function large(
        uint256 chainId,
        address vault,
        address dest,
        address token,
        uint256 amount,
        uint256 nonce,
        uint256 expiry
    ) internal pure returns (bytes memory) {
        return bytes.concat(
            _head("large", chainId, vault),
            hexAddress(dest),
            "|",
            hexAddress(token),
            "|",
            decimal(amount),
            "|",
            _tail(nonce, expiry)
        );
    }

    /// @notice `pratique-v1|raise|<chainId>|<vault>|<token>|<limit>|<nonce>|<expiry>`
    function raise(uint256 chainId, address vault, address token, uint256 limit, uint256 nonce, uint256 expiry)
        internal
        pure
        returns (bytes memory)
    {
        return bytes.concat(
            _head("raise", chainId, vault), hexAddress(token), "|", decimal(limit), "|", _tail(nonce, expiry)
        );
    }
}
