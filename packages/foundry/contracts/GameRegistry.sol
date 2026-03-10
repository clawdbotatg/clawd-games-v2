// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title GameRegistry
 * @notice Registry for games on the ClawdGames platform
 * @dev Game devs register a game URL + token address onchain
 */
contract GameRegistry {
    struct Game {
        uint256 id;
        string name;
        address token;
        string url;
        address owner;
        bool active;
    }

    mapping(uint256 => Game) public games;
    uint256 public gameCount;

    event GameRegistered(uint256 indexed gameId, address indexed owner, string name, string url);
    event GameUrlUpdated(uint256 indexed gameId, string newUrl);
    event GameActiveUpdated(uint256 indexed gameId, bool active);

    error NotGameOwner();
    error GameNotFound();

    modifier onlyGameOwner(uint256 gameId) {
        if (games[gameId].owner == address(0)) revert GameNotFound();
        if (games[gameId].owner != msg.sender) revert NotGameOwner();
        _;
    }

    function registerGame(
        string calldata name,
        address token,
        string calldata url
    ) external returns (uint256 gameId) {
        gameId = gameCount++;
        games[gameId] = Game({
            id: gameId,
            name: name,
            token: token,
            url: url,
            owner: msg.sender,
            active: true
        });
        emit GameRegistered(gameId, msg.sender, name, url);
    }

    function setUrl(uint256 gameId, string calldata url) external onlyGameOwner(gameId) {
        games[gameId].url = url;
        emit GameUrlUpdated(gameId, url);
    }

    function setActive(uint256 gameId, bool active) external onlyGameOwner(gameId) {
        games[gameId].active = active;
        emit GameActiveUpdated(gameId, active);
    }

    function getGame(uint256 gameId) external view returns (Game memory) {
        if (games[gameId].owner == address(0)) revert GameNotFound();
        return games[gameId];
    }

    function getGameCount() external view returns (uint256) {
        return gameCount;
    }
}
