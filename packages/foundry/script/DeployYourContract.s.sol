// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "./DeployHelpers.s.sol";
import "../contracts/MockGameToken.sol";
import "../contracts/CommitReveal.sol";
import "../contracts/GameTreasury.sol";
import "../contracts/GameRegistry.sol";

contract DeployYourContract is ScaffoldETHDeploy {
    function run() external ScaffoldEthDeployerRunner {
        // 1. Deploy MockGameToken
        MockGameToken mockToken = new MockGameToken();
        deployments.push(Deployment("MockGameToken", address(mockToken)));
        console.log("MockGameToken deployed at:", address(mockToken));

        // 2. Deploy CommitReveal with deployer as facilitator
        CommitReveal commitReveal = new CommitReveal(deployer);
        deployments.push(Deployment("CommitReveal", address(commitReveal)));
        console.log("CommitReveal deployed at:", address(commitReveal));

        // 3. Deploy GameTreasury with deployer as owner
        GameTreasury treasury = new GameTreasury(deployer);
        deployments.push(Deployment("GameTreasury", address(treasury)));
        console.log("GameTreasury deployed at:", address(treasury));

        // 4. Deploy GameRegistry
        GameRegistry registry = new GameRegistry();
        deployments.push(Deployment("GameRegistry", address(registry)));
        console.log("GameRegistry deployed at:", address(registry));

        // On local chain (31337), set up test data
        if (block.chainid == 31337) {
            // Mint 1,000,000 tokens to deployer
            mockToken.mint(deployer, 1_000_000 ether);
            console.log("Minted 1,000,000 MGT to deployer");

            // Approve and deposit 100,000 tokens into treasury
            mockToken.approve(address(treasury), 100_000 ether);
            treasury.deposit(address(mockToken), 100_000 ether);
            console.log("Deposited 100,000 MGT into treasury");

            // Register example game: Lobster Runner
            registry.registerGame(
                "Lobster Runner",
                address(mockToken),
                "http://localhost:3002"
            );
            console.log("Registered game: Lobster Runner");
        }
    }
}
