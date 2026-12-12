// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Small allowlisted target used to demonstrate sponsored calls.
contract DemoAction {
    event ActionRecorded(address indexed user, bytes32 indexed memo, uint256 count);
    mapping(address => uint256) public actionCount;

    function record(address user, bytes32 memo) external {
        require(user != address(0), "zero user");
        uint256 count = ++actionCount[user];
        emit ActionRecorded(user, memo, count);
    }
}
