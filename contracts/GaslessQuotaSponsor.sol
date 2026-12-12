// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title GaslessQuotaSponsor
/// @notice EIP-712 relayed calls with on-chain per-user quota enforcement.
/// @dev The relayer (msg.sender) pays the transaction gas. This contract is a
///      generic relayer policy layer; it is NOT a Pharos-native payer hook.
contract GaslessQuotaSponsor {
    error NotOwner();
    error ZeroAddress();
    error InvalidSignature();
    error Expired();
    error InvalidNonce();
    error AlreadyActive();
    error NotActive();
    error QuotaExceeded();
    error TargetNotAllowed();
    error TargetCallFailed(bytes reason);
    error InvalidQuota();

    event UserActivated(address indexed user, uint256 quota);
    event QuotaUpdated(address indexed user, uint256 remaining);
    event TargetPermissionUpdated(address indexed target, bool allowed);
    event SponsoredCall(address indexed user, address indexed target, uint256 indexed nonce, uint256 remaining, bytes32 dataHash);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    address public owner;
    uint256 public maxQuota;
    mapping(address => bool) public allowedTarget;
    mapping(address => uint256) public remainingQuota;
    mapping(address => uint256) public activationNonce;
    mapping(address => uint256) public executionNonce;
    mapping(address => bool) public isActive;

    bytes32 private constant DOMAIN_TYPEHASH =
        keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)");
    bytes32 private constant ACTIVATE_TYPEHASH =
        keccak256("Activate(address user,uint256 quota,uint256 nonce,uint256 deadline)");
    bytes32 private constant EXECUTE_TYPEHASH =
        keccak256("Execute(address user,address target,bytes32 dataHash,uint256 nonce,uint256 deadline)");

    bytes32 private immutable INITIAL_DOMAIN_SEPARATOR;
    uint256 private immutable INITIAL_CHAIN_ID;

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(uint256 initialMaxQuota) {
        if (initialMaxQuota == 0) revert InvalidQuota();
        owner = msg.sender;
        maxQuota = initialMaxQuota;
        INITIAL_CHAIN_ID = block.chainid;
        INITIAL_DOMAIN_SEPARATOR = _buildDomainSeparator();
        emit OwnershipTransferred(address(0), msg.sender);
    }

    function domainSeparator() public view returns (bytes32) {
        return block.chainid == INITIAL_CHAIN_ID ? INITIAL_DOMAIN_SEPARATOR : _buildDomainSeparator();
    }

    function _buildDomainSeparator() private view returns (bytes32) {
        return keccak256(abi.encode(
            DOMAIN_TYPEHASH,
            keccak256(bytes("369HZ Gasless Sponsor")),
            keccak256(bytes("1")),
            block.chainid,
            address(this)
        ));
    }

    function setMaxQuota(uint256 newMaxQuota) external onlyOwner {
        if (newMaxQuota == 0) revert InvalidQuota();
        maxQuota = newMaxQuota;
    }

    function setAllowedTarget(address target, bool allowed) external onlyOwner {
        if (target == address(0)) revert ZeroAddress();
        allowedTarget[target] = allowed;
        emit TargetPermissionUpdated(target, allowed);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// @notice A user signs once to activate. Any relayer can submit and pay gas.
    function activateWithSig(
        address user,
        uint256 quota,
        uint256 deadline,
        bytes calldata signature
    ) external {
        if (block.timestamp > deadline) revert Expired();
        if (isActive[user]) revert AlreadyActive();
        if (user == address(0) || quota == 0 || quota > maxQuota) revert InvalidQuota();

        uint256 nonce = activationNonce[user];
        bytes32 structHash = keccak256(abi.encode(ACTIVATE_TYPEHASH, user, quota, nonce, deadline));
        address signer = _recover(_hashTypedData(structHash), signature);
        if (signer != user) revert InvalidSignature();

        activationNonce[user] = nonce + 1;
        isActive[user] = true;
        remainingQuota[user] = quota;
        emit UserActivated(user, quota);
    }

    /// @notice Executes an allowlisted call using a user's EIP-712 authorization.
    /// @dev Quota and nonce are updated before the external call; a revert rolls
    ///      both updates back. No native token value can be forwarded.
    function execute(
        address user,
        address target,
        bytes calldata data,
        uint256 deadline,
        bytes calldata signature
    ) external returns (bytes memory result) {
        if (block.timestamp > deadline) revert Expired();
        if (!isActive[user]) revert NotActive();
        if (!allowedTarget[target]) revert TargetNotAllowed();

        uint256 nonce = executionNonce[user];
        bytes32 structHash = keccak256(abi.encode(
            EXECUTE_TYPEHASH, user, target, keccak256(data), nonce, deadline
        ));
        if (_recover(_hashTypedData(structHash), signature) != user) revert InvalidSignature();

        uint256 remaining = remainingQuota[user];
        if (remaining == 0) revert QuotaExceeded();

        executionNonce[user] = nonce + 1;
        remainingQuota[user] = remaining - 1;

        (bool ok, bytes memory returned) = target.call(data);
        if (!ok) revert TargetCallFailed(returned);

        emit SponsoredCall(user, target, nonce, remaining - 1, keccak256(data));
        return returned;
    }

    function _hashTypedData(bytes32 structHash) private view returns (bytes32) {
        return keccak256(abi.encodePacked("\x19\x01", domainSeparator(), structHash));
    }

    function _recover(bytes32 digest, bytes calldata signature) private pure returns (address) {
        if (signature.length != 65) revert InvalidSignature();
        bytes32 r; bytes32 s; uint8 v;
        assembly {
            r := calldataload(signature.offset)
            s := calldataload(add(signature.offset, 32))
            v := byte(0, calldataload(add(signature.offset, 64)))
        }
        if (uint256(s) > 0x7fffffffffffffffffffffffffffffff5d576e7357a4501ddfe92f46681b20a0) {
            revert InvalidSignature();
        }
        if (v < 27) v += 27;
        if (v != 27 && v != 28) revert InvalidSignature();
        address signer = ecrecover(digest, v, r, s);
        if (signer == address(0)) revert InvalidSignature();
        return signer;
    }
}
