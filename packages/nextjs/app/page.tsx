"use client";

import Link from "next/link";
import type { NextPage } from "next";
import { useScaffoldReadContract } from "~~/hooks/scaffold-eth";

const Home: NextPage = () => {
  const { data: gameCount } = useScaffoldReadContract({
    contractName: "GameRegistry",
    functionName: "getGameCount",
  });

  const count = gameCount ? Number(gameCount) : 0;

  return (
    <div className="flex flex-col items-center grow pt-10 px-4">
      <h1 className="text-4xl font-bold mb-2">🦞 ClawdGames</h1>
      <p className="text-lg text-base-content/70 mb-8">Play onchain games, win real tokens</p>

      {count === 0 ? (
        <div className="text-center py-20">
          <p className="text-xl text-base-content/50">No games registered yet.</p>
          <Link href="/register" className="btn btn-primary mt-4">
            Register a Game
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full max-w-5xl">
          {Array.from({ length: count }, (_, i) => (
            <GameCard key={i} gameId={i} />
          ))}
        </div>
      )}

      <div className="mt-10">
        <Link href="/register" className="btn btn-outline btn-sm">
          + Register a Game
        </Link>
      </div>
    </div>
  );
};

function GameCard({ gameId }: { gameId: number }) {
  const { data: game } = useScaffoldReadContract({
    contractName: "GameRegistry",
    functionName: "getGame",
    args: [BigInt(gameId)],
  });

  if (!game) {
    return (
      <div className="card bg-base-100 shadow-xl animate-pulse">
        <div className="card-body">
          <div className="h-6 bg-base-300 rounded w-3/4"></div>
          <div className="h-4 bg-base-300 rounded w-1/2 mt-2"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="card bg-base-100 shadow-xl hover:shadow-2xl transition-shadow">
      <div className="card-body">
        <h2 className="card-title">
          {game.name}
          {game.active ? (
            <span className="badge badge-success badge-sm">Live</span>
          ) : (
            <span className="badge badge-ghost badge-sm">Inactive</span>
          )}
        </h2>
        <p className="text-sm text-base-content/60 font-mono truncate">Token: {game.token}</p>
        <div className="card-actions justify-end mt-2">
          <Link href={`/game/${gameId}`} className="btn btn-primary btn-sm">
            ▶ Play
          </Link>
        </div>
      </div>
    </div>
  );
}

export default Home;
