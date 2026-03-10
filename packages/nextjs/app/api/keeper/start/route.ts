import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { createPublicClient, createWalletClient, http, keccak256, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { foundry } from "viem/chains";
import deployedContracts from "~~/contracts/deployedContracts";

function getChainConfig(chainId: number) {
  switch (chainId) {
    case 31337:
      return { chain: foundry, rpcUrl: "http://127.0.0.1:8545" };
    default:
      throw new Error(`Unsupported chain: ${chainId}`);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { gameId, playerAddress, chainId } = await request.json();

    if (gameId === undefined || !playerAddress || !chainId) {
      return NextResponse.json({ error: "Missing required fields: gameId, playerAddress, chainId" }, { status: 400 });
    }

    const facilitatorKey = process.env.FACILITATOR_PRIVATE_KEY;
    if (!facilitatorKey) {
      return NextResponse.json({ error: "Facilitator not configured" }, { status: 500 });
    }

    const { chain, rpcUrl } = getChainConfig(chainId);
    const contracts = deployedContracts[chainId as keyof typeof deployedContracts];
    const commitRevealInfo = contracts?.CommitReveal;
    if (!commitRevealInfo) {
      return NextResponse.json({ error: "CommitReveal contract not found for this chain" }, { status: 500 });
    }

    const account = privateKeyToAccount(facilitatorKey as `0x${string}`);

    const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
    const walletClient = createWalletClient({ account, chain, transport: http(rpcUrl) });

    // 1. Generate random bytes32
    const randomBytes = crypto.randomBytes(32);
    const random = toHex(randomBytes, { size: 32 });
    const commitHash = keccak256(random);

    // 2. Call CommitReveal.commitGame(hash, player)
    const commitTx = await walletClient.writeContract({
      address: commitRevealInfo.address as `0x${string}`,
      abi: commitRevealInfo.abi,
      functionName: "commitGame",
      args: [commitHash, playerAddress as `0x${string}`],
    });

    await publicClient.waitForTransactionReceipt({ hash: commitTx });
    console.log("[Keeper Start] Committed game, tx:", commitTx);

    // 3. Get the game ID from the contract
    const nextGameId = (await publicClient.readContract({
      address: commitRevealInfo.address as `0x${string}`,
      abi: commitRevealInfo.abi,
      functionName: "nextGameId",
    })) as bigint;
    const commitRevealGameId = Number(nextGameId) - 1;

    // 4. Mine a block (on local chain) so we can reveal
    if (chainId === 31337) {
      await (publicClient as any).request({ method: "evm_mine", params: [] });
    }

    // 5. Reveal
    const revealTx = await walletClient.writeContract({
      address: commitRevealInfo.address as `0x${string}`,
      abi: commitRevealInfo.abi,
      functionName: "reveal",
      args: [BigInt(commitRevealGameId), random as `0x${string}`],
    });

    await publicClient.waitForTransactionReceipt({ hash: revealTx });
    console.log("[Keeper Start] Revealed game, tx:", revealTx);

    // 6. Get the seed
    const seed = (await publicClient.readContract({
      address: commitRevealInfo.address as `0x${string}`,
      abi: commitRevealInfo.abi,
      functionName: "getGameSeed",
      args: [BigInt(commitRevealGameId)],
    })) as `0x${string}`;

    console.log("[Keeper Start] Game started. ID:", commitRevealGameId, "Seed:", seed);

    return NextResponse.json({
      commitRevealGameId,
      seed,
    });
  } catch (error) {
    console.error("[Keeper Start] Error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
