"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TeamPicker } from "./TeamPicker";
import { useIdentity } from "@/lib/identity";

export function SetupForm({ mode }: { mode: "ai" | "friends" }) {
  const router = useRouter();
  const { token, name, setName } = useIdentity();
  const [team, setTeam] = useState<string | null>(null);
  const [poolSize, setPoolSize] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const POOLS = [
    { size: 0, title: "Mega auction", players: "All 215 players", time: "≈ 90–120 min" },
    { size: 100, title: "Standard", players: "Top 100 players", time: "≈ 45–60 min" },
    { size: 50, title: "Quick fire", players: "Top 50 players", time: "≈ 20–30 min" },
  ];

  async function submit() {
    if (!token) return;
    if (!name.trim()) return setError("Enter your name first");
    if (!team) return setError("Pick a franchise to own");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, name: name.trim(), teamCode: team, token, poolSize }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not create room");
      router.push(`/room/${data.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create room");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <label className="mb-2 block text-sm font-semibold uppercase tracking-wider text-slate-400">Your name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          placeholder="e.g. Rohit"
          className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-lg text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30"
        />
      </div>

      <div>
        <label className="mb-3 block text-sm font-semibold uppercase tracking-wider text-slate-400">Choose your franchise</label>
        <TeamPicker value={team} onChange={setTeam} />
      </div>

      <div>
        <label className="mb-3 block text-sm font-semibold uppercase tracking-wider text-slate-400">Auction size</label>
        <div className="grid gap-3 sm:grid-cols-3">
          {POOLS.map((p) => (
            <button
              key={p.size}
              type="button"
              onClick={() => setPoolSize(p.size)}
              className={`rounded-xl border p-4 text-left transition ${
                poolSize === p.size
                  ? "border-amber-400 bg-white/10 shadow-[0_0_0_3px_rgba(251,191,36,0.35)]"
                  : "border-white/10 bg-white/[0.04] hover:border-white/30"
              }`}
            >
              <div className="font-bold text-white">{p.title}</div>
              <div className="text-sm text-slate-300">{p.players}</div>
              <div className="text-xs text-slate-500">{p.time}</div>
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">{error}</p>}

      <button
        type="button"
        onClick={submit}
        disabled={busy || !token}
        className="w-full rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-4 text-lg font-black uppercase tracking-wider text-slate-900 shadow-lg shadow-orange-500/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? "Setting up the auction…" : mode === "ai" ? "Enter the auction room" : "Create room"}
      </button>
    </div>
  );
}
