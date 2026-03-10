// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title GameTreasury
 * @notice Holds game tokens (ERC-20). Owner pays out winners. Anyone can deposit.
 */
contract GameTreasury is Ownable {
    using SafeERC20 for IERC20;

    event Deposit(address indexed from, address indexed token, uint256 amount);
    event Payout(address indexed to, address indexed token, uint256 amount, uint256 indexed gameId);

    error InsufficientBalance();

    constructor(address _owner) Ownable(_owner) {}

    function deposit(address token, uint256 amount) external {
        IERC20(token).safeTransferFrom(msg.sender, address(this), amount);
        emit Deposit(msg.sender, token, amount);
    }

    function payout(
        address token,
        address to,
        uint256 amount,
        uint256 gameId
    ) external onlyOwner {
        uint256 bal = IERC20(token).balanceOf(address(this));
        if (bal < amount) revert InsufficientBalance();
        IERC20(token).safeTransfer(to, amount);
        emit Payout(to, token, amount, gameId);
    }

    function getBalance(address token) external view returns (uint256) {
        return IERC20(token).balanceOf(address(this));
    }
}
