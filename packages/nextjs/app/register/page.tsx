"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AddressInput } from "@scaffold-ui/components";
import type { NextPage } from "next";
import { useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

const RegisterPage: NextPage = () => {
  const router = useRouter();
  const [name, setName] = useState("");
  const [tokenAddress, setTokenAddress] = useState("");
  const [gameUrl, setGameUrl] = useState("");

  const { writeContractAsync, isMining } = useScaffoldWriteContract("GameRegistry");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !tokenAddress || !gameUrl) return;

    try {
      await writeContractAsync({
        functionName: "registerGame",
        args: [name, tokenAddress as `0x${string}`, gameUrl],
      });
      router.push("/");
    } catch (err) {
      console.error("Failed to register game:", err);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-68px)] px-4">
      <div className="card bg-base-100 shadow-xl w-full max-w-lg">
        <div className="card-body">
          <h2 className="card-title text-2xl mb-4">🎮 Register a Game</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="form-control">
              <label className="label">
                <span className="label-text font-medium">Game Name</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Lobster Runner"
                className="input input-bordered w-full"
                value={name}
                onChange={e => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-control">
              <label className="label">
                <span className="label-text font-medium">Token Address</span>
              </label>
              <AddressInput value={tokenAddress} onChange={setTokenAddress} placeholder="0x..." />
            </div>

            <div className="form-control">
              <label className="label">
                <span className="label-text font-medium">Game URL</span>
              </label>
              <input
                type="url"
                placeholder="https://your-game.com"
                className="input input-bordered w-full"
                value={gameUrl}
                onChange={e => setGameUrl(e.target.value)}
                required
              />
              <label className="label">
                <span className="label-text-alt text-base-content/50">The URL that will be loaded in an iframe</span>
              </label>
            </div>

            <div className="card-actions justify-end mt-4">
              <button type="button" className="btn btn-ghost" onClick={() => router.push("/")}>
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isMining || !name || !tokenAddress || !gameUrl}
              >
                {isMining ? (
                  <>
                    <span className="loading loading-spinner loading-xs"></span>
                    Registering...
                  </>
                ) : (
                  "Register Game"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
