// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockGameToken
 * @notice Simple freely-mintable ERC-20 for local testing
 */
contract MockGameToken is ERC20 {
    constructor() ERC20("Mock Game Token", "MGT") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
