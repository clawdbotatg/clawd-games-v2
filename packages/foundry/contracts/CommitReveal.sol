// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title CommitReveal
 * @notice Secure randomness generation via commit-reveal scheme for games
 * @notice Seed = keccak256(revealedRandom, blockhash(commitBlock))
 * @notice Neither facilitator nor player can predict the final seed
 */
contract CommitReveal {
    struct Game {
        bytes32 commitHash;
        uint256 commitBlock;
        address player;
        bytes32 seed;
        bool revealed;
    }

    mapping(uint256 => Game) public games;
    uint256 public nextGameId;

    address public facilitator;

    event GameCommitted(uint256 indexed gameId, address indexed player, bytes32 commitHash, uint256 commitBlock);
    event GameRevealed(uint256 indexed gameId, address indexed player, bytes32 seed);
    event FacilitatorChanged(address indexed oldFacilitator, address indexed newFacilitator);

    error NotFacilitator();
    error GameNotFound();
    error AlreadyRevealed();
    error InvalidReveal();
    error SameBlock();
    error BlockhashExpired();
    error NotRevealed();

    modifier onlyFacilitator() {
        if (msg.sender != facilitator) revert NotFacilitator();
        _;
    }

    constructor(address _facilitator) {
        facilitator = _facilitator;
    }

    function commitGame(bytes32 hash, address player) external onlyFacilitator returns (uint256 gameId) {
        gameId = nextGameId++;
        games[gameId] = Game({
            commitHash: hash,
            commitBlock: block.number,
            player: player,
            seed: bytes32(0),
            revealed: false
        });
        emit GameCommitted(gameId, player, hash, block.number);
    }

    function reveal(uint256 gameId, bytes32 random) external returns (bytes32 seed) {
        Game storage game = games[gameId];
        if (game.commitBlock == 0) revert GameNotFound();
        if (game.revealed) revert AlreadyRevealed();
        if (keccak256(abi.encodePacked(random)) != game.commitHash) revert InvalidReveal();
        if (block.number <= game.commitBlock) revert SameBlock();
        if (block.number > game.commitBlock + 256) revert BlockhashExpired();

        seed = keccak256(abi.encodePacked(random, blockhash(game.commitBlock)));
        game.seed = seed;
        game.revealed = true;

        emit GameRevealed(gameId, game.player, seed);
    }

    function getGameSeed(uint256 gameId) external view returns (bytes32) {
        if (!games[gameId].revealed) revert NotRevealed();
        return games[gameId].seed;
    }

    function isRevealed(uint256 gameId) external view returns (bool) {
        return games[gameId].revealed;
    }

    function setFacilitator(address newFacilitator) external onlyFacilitator {
        address old = facilitator;
        facilitator = newFacilitator;
        emit FacilitatorChanged(old, newFacilitator);
    }
}
