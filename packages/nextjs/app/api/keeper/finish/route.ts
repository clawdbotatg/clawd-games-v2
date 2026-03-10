import { NextRequest, NextResponse } from "next/server";
import { createPublicClient, createWalletClient, http } from "viem";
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
    const body = await request.json();
    const { commitRevealGameId, seed, moves, playerAddress, chainId, registryGameId } = body;

    if (
      commitRevealGameId === undefined ||
      !seed ||
      !moves ||
      !playerAddress ||
      !chainId ||
      registryGameId === undefined
    ) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const facilitatorKey = process.env.FACILITATOR_PRIVATE_KEY;
    if (!facilitatorKey) {
      return NextResponse.json({ error: "Facilitator not configured" }, { status: 500 });
    }

    const { chain, rpcUrl } = getChainConfig(chainId);
    const contracts = deployedContracts[chainId as keyof typeof deployedContracts];

    const commitRevealInfo = contracts?.CommitReveal;
    const gameTreasuryInfo = contracts?.GameTreasury;
    const gameRegistryInfo = contracts?.GameRegistry;

    if (!commitRevealInfo || !gameTreasuryInfo || !gameRegistryInfo) {
      return NextResponse.json({ error: "Contracts not found for this chain" }, { status: 500 });
    }

    const account = privateKeyToAccount(facilitatorKey as `0x${string}`);
    const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
    const walletClient = createWalletClient({ account, chain, transport: http(rpcUrl) });

    // 1. Verify seed matches on-chain
    const onchainSeed = (await publicClient.readContract({
      address: commitRevealInfo.address as `0x${string}`,
      abi: commitRevealInfo.abi,
      functionName: "getGameSeed",
      args: [BigInt(commitRevealGameId)],
    })) as `0x${string}`;

    if (onchainSeed.toLowerCase() !== seed.toLowerCase()) {
      return NextResponse.json({ error: "Seed mismatch" }, { status: 400 });
    }

    // 2. Fetch game info from registry
    const gameInfo = (await publicClient.readContract({
      address: gameRegistryInfo.address as `0x${string}`,
      abi: gameRegistryInfo.abi,
      functionName: "getGame",
      args: [BigInt(registryGameId)],
    })) as { id: bigint; name: string; token: `0x${string}`; url: string; owner: `0x${string}`; active: boolean };

    // 3. POST to game's /simulate endpoint
    let outcome: { score: number; payout: string } = { score: 0, payout: "0" };
    try {
      const simulateUrl = `${gameInfo.url}/simulate`;
      const simulateRes = await fetch(simulateUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seed, moves }),
      });
      if (simulateRes.ok) {
        outcome = await simulateRes.json();
      } else {
        console.warn("[Keeper Finish] Simulate endpoint returned non-OK, using fallback payout");
        // Fallback: simple score based on move count
        outcome = { score: moves.length, payout: String(moves.length * 1e16) };
      }
    } catch (err) {
      console.warn("[Keeper Finish] Could not reach simulate endpoint, using fallback:", err);
      outcome = { score: moves.length, payout: String(moves.length * 1e16) };
    }

    // 4. Calculate payout amount
    const payoutAmount = BigInt(outcome.payout);

    let txHash: string | undefined;
    if (payoutAmount > 0n) {
      // 5. Check treasury balance
      const balance = (await publicClient.readContract({
        address: gameTreasuryInfo.address as `0x${string}`,
        abi: gameTreasuryInfo.abi,
        functionName: "getBalance",
        args: [gameInfo.token],
      })) as bigint;

      if (balance < payoutAmount) {
        return NextResponse.json(
          { error: "Insufficient treasury balance", balance: balance.toString() },
          { status: 500 },
        );
      }

      // 6. Payout from treasury
      txHash = await walletClient.writeContract({
        address: gameTreasuryInfo.address as `0x${string}`,
        abi: gameTreasuryInfo.abi,
        functionName: "payout",
        args: [gameInfo.token, playerAddress as `0x${string}`, payoutAmount, BigInt(commitRevealGameId)],
      });

      await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });
      console.log("[Keeper Finish] Payout tx:", txHash);
    }

    return NextResponse.json({
      outcome,
      payout: payoutAmount.toString(),
      txHash,
    });
  } catch (error) {
    console.error("[Keeper Finish] Error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
