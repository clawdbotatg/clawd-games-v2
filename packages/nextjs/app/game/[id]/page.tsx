"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAccount } from "wagmi";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";
import { useTargetNetwork } from "~~/hooks/scaffold-eth";
import { initPlatformSDK } from "~~/lib/clawd-sdk";

type GameState = "idle" | "starting" | "playing" | "finishing" | "done";

interface Outcome {
  score: number;
  payout: string;
}

export default function GamePage() {
  const params = useParams();
  const router = useRouter();
  const gameId = Number(params.id);
  const { address } = useAccount();
  const { targetNetwork } = useTargetNetwork();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const [gameState, setGameState] = useState<GameState>("idle");
  const [seed, setSeed] = useState<string>("");
  const [commitRevealGameId, setCommitRevealGameId] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState<string>("");

  const { data: game } = useScaffoldReadContract({
    contractName: "GameRegistry",
    functionName: "getGame",
    args: [BigInt(gameId)],
  });

  // Handle finish callback from iframe
  const handleFinish = useCallback(
    async (moves: object[]) => {
      if (!address || commitRevealGameId === null) return;
      setGameState("finishing");
      setError("");

      try {
        const res = await fetch("/api/keeper/finish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commitRevealGameId,
            seed,
            moves,
            playerAddress: address,
            chainId: targetNetwork.id,
            registryGameId: gameId,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Finish failed");

        setOutcome(data.outcome);
        setGameState("done");
      } catch (err: any) {
        setError(err.message);
        setGameState("idle");
      }
    },
    [address, commitRevealGameId, seed, targetNetwork.id, gameId],
  );

  // Listen for finish messages from iframe
  useEffect(() => {
    if (gameState !== "playing" || !iframeRef.current || !game) return;

    const cleanup = initPlatformSDK(iframeRef.current, game.url, seed, handleFinish);
    return cleanup;
  }, [gameState, seed, game, handleFinish]);

  const handleStart = async () => {
    if (!address) {
      setError("Connect your wallet first");
      return;
    }
    setGameState("starting");
    setError("");

    try {
      const res = await fetch("/api/keeper/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gameId,
          playerAddress: address,
          chainId: targetNetwork.id,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Start failed");

      setSeed(data.seed);
      setCommitRevealGameId(data.commitRevealGameId);
      setGameState("playing");
    } catch (err: any) {
      setError(err.message);
      setGameState("idle");
    }
  };

  if (!game) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-68px)]">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-base-200 border-b border-base-300">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold">{game.name}</h2>
          {game.active ? (
            <span className="badge badge-success badge-sm">Live</span>
          ) : (
            <span className="badge badge-ghost badge-sm">Inactive</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {gameState === "idle" && (
            <button className="btn btn-primary btn-sm" onClick={handleStart} disabled={!address}>
              ▶ Play
            </button>
          )}
          {gameState === "starting" && (
            <button className="btn btn-primary btn-sm" disabled>
              <span className="loading loading-spinner loading-xs"></span>
              Starting...
            </button>
          )}
          {gameState === "playing" && <span className="badge badge-info">Playing...</span>}
          {gameState === "finishing" && (
            <span className="badge badge-warning">
              <span className="loading loading-spinner loading-xs mr-1"></span>
              Finishing...
            </span>
          )}
          <button className="btn btn-ghost btn-sm" onClick={() => router.push("/")}>
            ✕ Exit
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="alert alert-error mx-4 mt-2">
          <span>{error}</span>
          <button className="btn btn-ghost btn-xs" onClick={() => setError("")}>
            ✕
          </button>
        </div>
      )}

      {/* Game iframe */}
      <div className="flex-1 relative">
        {gameState === "idle" && (
          <div className="flex items-center justify-center h-full bg-base-300">
            <div className="text-center">
              <p className="text-6xl mb-4">🦞</p>
              <p className="text-xl font-bold mb-2">{game.name}</p>
              <p className="text-base-content/60 mb-4">Connect wallet and press Play to start</p>
              {!address && <p className="text-warning text-sm">⚠ Connect your wallet first</p>}
            </div>
          </div>
        )}

        {(gameState === "playing" || gameState === "finishing") && (
          <iframe
            ref={iframeRef}
            src={game.url}
            className="w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-popups"
            allow="gamepad"
          />
        )}
      </div>

      {/* Result Modal */}
      {gameState === "done" && outcome && (
        <div className="modal modal-open">
          <div className="modal-box">
            <h3 className="font-bold text-lg">🎉 Game Complete!</h3>
            <div className="py-4">
              <p className="text-lg">
                Score: <span className="font-bold">{outcome.score}</span>
              </p>
              <p className="text-lg">
                Payout: <span className="font-bold text-success">{outcome.payout} tokens</span>
              </p>
            </div>
            <div className="modal-action">
              <button
                className="btn btn-primary"
                onClick={() => {
                  setGameState("idle");
                  setOutcome(null);
                }}
              >
                Play Again
              </button>
              <button className="btn btn-ghost" onClick={() => router.push("/")}>
                Back to Games
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
