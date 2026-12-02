// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IntentText} from "../guard/IntentText.sol";
import {OwnerKeyCheck} from "../guard/OwnerKeyCheck.sol";

interface IERC20Minimal {
    function transfer(address to, uint256 amount) external returns (bool);
}

/// @title PratiqueVault
/// @notice A personal vault for QOR and fUSD. Everyday sends with the
///         classical key go only to approved destinations and within a daily
///         limit. Adding a destination, a big send or a higher limit needs the
///         owner's post-quantum (ML-DSA-87) approval, checked on chain against
///         the key pinned when the vault was created; new destinations and
///         higher limits take effect only after a delay.
contract PratiqueVault {
    string public constant COSMOS_CHAIN_ID = "qorechain-diana";
    uint256 public constant MAX_LABEL_BYTES = 64;
    uint256 public constant MAX_SIGNATURE_LIFETIME = 1 hours;
    address public constant QOR = address(0);

    enum DestStatus {
        None,
        Added,
        Cancelled
    }

    struct Destination {
        string label;
        uint64 activeAt;
        DestStatus status;
    }

    struct Pending {
        uint256 value;
        uint64 activeAt;
    }

    struct PendingKey {
        bytes32 keyHash;
        uint64 activeAt;
    }

    address public immutable owner;
    address public immutable fusd;
    uint64 public immutable delay;
    bytes32 public ownerKeyHash;
    PendingKey public pendingKey;

    mapping(address => uint256) public dailyLimit;
    mapping(address => mapping(uint256 => uint256)) public spent;
    mapping(address => Destination) public dest;
    mapping(address => Pending) public pendingLimit;
    mapping(uint256 => bool) public usedNonce;

    event AddRequested(address indexed dest, string label, uint64 activeAt);
    event AddCancelled(address indexed dest);
    event Sent(address indexed token, address indexed dest, uint256 amount);
    event SentLarge(address indexed token, address indexed dest, uint256 amount);
    event LimitLowered(address indexed token, uint256 value);
    event RaiseRequested(address indexed token, uint256 value, uint64 activeAt);
    event LimitRaised(address indexed token, uint256 value);
    event RepinRequested(bytes32 keyHash, uint64 activeAt);
    event RepinCancelled();
    event KeyRepinned(bytes32 keyHash);
    event Deposited(address indexed from, uint256 amount);

    error NotOwner();
    error UnknownDest();
    error StillPending(uint64 activeAt);
    error AlreadyAdded();
    error BadDest();
    error OverDailyLimit(uint256 remaining);
    error BadToken();
    error NonceUsed();
    error Expired();
    error ExpiryTooFar();
    error NothingPending();
    error TooEarly(uint64 activeAt);
    error OwnerKeyChanged();
    error SameKey();
    error TextTooLong();
    error NotLower();
    error NotHigher();
    error TransferFailed();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(
        address owner_,
        bytes32 ownerKeyHash_,
        uint64 delay_,
        uint256 dailyLimitQor,
        uint256 dailyLimitFusd,
        address fusd_
    ) {
        owner = owner_;
        ownerKeyHash = ownerKeyHash_;
        delay = delay_;
        fusd = fusd_;
        dailyLimit[QOR] = dailyLimitQor;
        dailyLimit[fusd_] = dailyLimitFusd;
    }

    receive() external payable {
        emit Deposited(msg.sender, msg.value);
    }

    // ---- destinations ----

    function requestAdd(address to, string calldata label, uint256 nonce, uint64 expiry, bytes calldata sig)
        external
        onlyOwner
    {
        uint256 labelBytes = bytes(label).length;
        if (labelBytes == 0 || labelBytes > MAX_LABEL_BYTES) revert TextTooLong();
        if (to == address(0) || to == address(this)) revert BadDest();
        if (dest[to].status == DestStatus.Added) revert AlreadyAdded();
        _approve(IntentText.add(block.chainid, address(this), to, nonce, expiry), nonce, expiry, sig);
        uint64 activeAt = uint64(block.timestamp) + delay;
        dest[to] = Destination(label, activeAt, DestStatus.Added);
        emit AddRequested(to, label, activeAt);
    }

    /// @notice Cancels a destination that hasn't become active yet. Needs only the everyday key.
    function cancelAdd(address to) external onlyOwner {
        Destination storage d = dest[to];
        if (d.status != DestStatus.Added || block.timestamp >= d.activeAt) revert NothingPending();
        d.status = DestStatus.Cancelled;
        emit AddCancelled(to);
    }

    // ---- sends ----

    function send(address token, address to, uint256 amount) external onlyOwner {
        _requireActive(to);
        _requireToken(token);
        uint256 day = block.timestamp / 1 days;
        uint256 used = spent[token][day];
        uint256 limit = dailyLimit[token];
        if (used + amount > limit) revert OverDailyLimit(limit > used ? limit - used : 0);
        spent[token][day] = used + amount;
        emit Sent(token, to, amount);
        _transfer(token, to, amount);
    }

    function sendLarge(address token, address to, uint256 amount, uint256 nonce, uint64 expiry, bytes calldata sig)
        external
        onlyOwner
    {
        _requireActive(to);
        _requireToken(token);
        _approve(IntentText.large(block.chainid, address(this), to, token, amount, nonce, expiry), nonce, expiry, sig);
        emit SentLarge(token, to, amount);
        _transfer(token, to, amount);
    }

    // ---- limits ----

    /// @notice Lowers a daily limit at once. Making things safer needs only the everyday key.
    function lowerLimit(address token, uint256 value) external onlyOwner {
        _requireToken(token);
        if (value >= dailyLimit[token]) revert NotLower();
        dailyLimit[token] = value;
        delete pendingLimit[token];
        emit LimitLowered(token, value);
    }

    function requestRaise(address token, uint256 value, uint256 nonce, uint64 expiry, bytes calldata sig)
        external
        onlyOwner
    {
        _requireToken(token);
        if (value <= dailyLimit[token]) revert NotHigher();
        _approve(IntentText.raise(block.chainid, address(this), token, value, nonce, expiry), nonce, expiry, sig);
        uint64 activeAt = uint64(block.timestamp) + delay;
        pendingLimit[token] = Pending(value, activeAt);
        emit RaiseRequested(token, value, activeAt);
    }

    function applyRaise(address token) external onlyOwner {
        Pending memory p = pendingLimit[token];
        if (p.activeAt == 0) revert NothingPending();
        if (block.timestamp < p.activeAt) revert TooEarly(p.activeAt);
        dailyLimit[token] = p.value;
        delete pendingLimit[token];
        emit LimitRaised(token, p.value);
    }

    // ---- key rotation ----

    /// @notice Starts re-pinning to the owner's current (rotated) post-quantum key.
    function requestRepin() external onlyOwner {
        bytes32 current = keccak256(OwnerKeyCheck.currentKey(owner));
        if (current == ownerKeyHash) revert SameKey();
        uint64 activeAt = uint64(block.timestamp) + delay;
        pendingKey = PendingKey(current, activeAt);
        emit RepinRequested(current, activeAt);
    }

    function cancelRepin() external onlyOwner {
        if (pendingKey.activeAt == 0) revert NothingPending();
        delete pendingKey;
        emit RepinCancelled();
    }

    function applyRepin() external onlyOwner {
        PendingKey memory p = pendingKey;
        if (p.activeAt == 0) revert NothingPending();
        if (block.timestamp < p.activeAt) revert TooEarly(p.activeAt);
        if (keccak256(OwnerKeyCheck.currentKey(owner)) != p.keyHash) revert OwnerKeyChanged();
        ownerKeyHash = p.keyHash;
        delete pendingKey;
        emit KeyRepinned(p.keyHash);
    }

    // ---- views ----

    function isActive(address to) public view returns (bool) {
        Destination storage d = dest[to];
        return d.status == DestStatus.Added && block.timestamp >= d.activeAt;
    }

    function spentToday(address token) external view returns (uint256) {
        return spent[token][block.timestamp / 1 days];
    }

    function addText(address to, uint256 nonce, uint64 expiry) external view returns (bytes memory) {
        return IntentText.add(block.chainid, address(this), to, nonce, expiry);
    }

    function largeText(address token, address to, uint256 amount, uint256 nonce, uint64 expiry)
        external
        view
        returns (bytes memory)
    {
        return IntentText.large(block.chainid, address(this), to, token, amount, nonce, expiry);
    }

    function raiseText(address token, uint256 value, uint256 nonce, uint64 expiry) external view returns (bytes memory) {
        return IntentText.raise(block.chainid, address(this), token, value, nonce, expiry);
    }

    // ---- internals ----

    function _approve(bytes memory text, uint256 nonce, uint64 expiry, bytes calldata sig) private {
        if (block.timestamp > expiry) revert Expired();
        if (expiry > block.timestamp + MAX_SIGNATURE_LIFETIME) revert ExpiryTooFar();
        if (usedNonce[nonce]) revert NonceUsed();
        bytes32 keyHash = OwnerKeyCheck.check(owner, COSMOS_CHAIN_ID, text, sig);
        if (keyHash != ownerKeyHash) revert OwnerKeyChanged();
        usedNonce[nonce] = true;
    }

    function _requireActive(address to) private view {
        Destination storage d = dest[to];
        if (d.status != DestStatus.Added) revert UnknownDest();
        if (block.timestamp < d.activeAt) revert StillPending(d.activeAt);
    }

    function _requireToken(address token) private view {
        if (token != QOR && token != fusd) revert BadToken();
    }

    function _transfer(address token, address to, uint256 amount) private {
        if (token == QOR) {
            (bool ok,) = to.call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            (bool ok, bytes memory ret) = token.call(abi.encodeCall(IERC20Minimal.transfer, (to, amount)));
            if (!ok || (ret.length != 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
        }
    }
}
