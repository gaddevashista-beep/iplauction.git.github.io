"use client";

import { useState } from "react";
import type { RoomSnapshot } from "@/lib/auction";
import { TeamPicker, type TeamAvailability } from "@/components/TeamPicker";
import { TeamBadge } from "@/components/TeamBadge";
import { getTeam } from "@/lib/constants";

export function Lobby({
  snap,
  token,
  name,
  setName,
  refresh,
}: {
  snap: RoomSnapshot;
  token: string;
  name: string;
  setName: (v: string) => void;
  refresh: () => Promise<void>;
}) {
  // The user's explicit pick; falls back to the franchise the server says
  // they already own. Derived during render (no effect-sync needed).
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked ?? snap.yourTeam;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  const availability: TeamAvailability = Object.fromEntries(
    snap.teams.map((t) => [t.code, { takenBy: t.isAi ? null : t.participantName ?? "Taken", isYou: t.isYou }]),
  );
  const humans = snap.teams.filter((t) => !t.isAi);
  const needsJoin = !snap.yourTeam || snap.yourTeam !== selected;

  async function join() {
    if (!name.trim()) return setError("Enter your name");
    if (!selected) return setError("Pick a franchise");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/rooms/${snap.code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), teamCode: selected, token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not join");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join");
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/rooms/${snap.code}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start");
    } finally {
      setBusy(false);
    }
  }

  function copy(kind: "code" | "link") {
    const text = kind === "code" ? snap.code : `${window.location.origin}/room/${snap.code}`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(kind);
      setTimeout(() => setCopied(null), 1500);
    });
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-sky-300">Auction lobby</span>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">Waiting for owners to arrive</h1>
          <p className="mt-2 text-slate-400">
            Share the room code with your friends. Any franchise still unclaimed when the host starts will be run by AI.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Room code</div>
              <div className="font-mono text-4xl font-black tracking-[0.35em] text-amber-300">{snap.code}</div>
            </div>
            <div className="ml-auto flex gap-2">
              <button onClick={() => copy("code")} className="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/20">
                {copied === "code" ? "Copied!" : "Copy code"}
              </button>
              <button onClick={() => copy("link")} className="rounded-lg bg-sky-500/80 px-4 py-2 text-sm font-bold text-white hover:bg-sky-500">
                {copied === "link" ? "Copied!" : "Copy invite link"}
              </button>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <h2 className="text-lg font-bold">{snap.yourTeam ? "Your franchise" : "Pick your franchise"}</h2>
            <div className="mt-4">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-400">Your name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                placeholder="e.g. Virat"
                className="w-full max-w-sm rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div className="mt-5">
              <TeamPicker value={selected} onChange={setPicked} availability={availability} />
            </div>
            {error && <p className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm text-rose-200">{error}</p>}
            <div className="mt-5 flex flex-wrap gap-3">
              {needsJoin && (
                <button
                  onClick={join}
                  disabled={busy}
                  className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-3 font-black uppercase tracking-wider text-slate-900 disabled:opacity-60"
                >
                  {snap.yourTeam ? "Switch franchise" : "Join as owner"}
                </button>
              )}
              {snap.isHost && (
                <button
                  onClick={start}
                  disabled={busy || !snap.yourTeam}
                  className="rounded-xl bg-emerald-500 px-6 py-3 font-black uppercase tracking-wider text-white shadow-lg shadow-emerald-500/25 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Start auction ({humans.length} {humans.length === 1 ? "owner" : "owners"})
                </button>
              )}
            </div>
            {!snap.isHost && (
              <p className="mt-4 flex items-center gap-2 text-sm text-slate-400">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Waiting for the host to start the auction…
              </p>
            )}
          </div>
        </div>

        <aside className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Owners in the room</h3>
          <ul className="mt-4 space-y-2">
            {snap.teams.map((t) => {
              const team = getTeam(t.code)!;
              return (
                <li
                  key={t.code}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                    t.isAi ? "border-white/5 bg-white/[0.02]" : "border-white/10 bg-white/[0.06]"
                  }`}
                >
                  <TeamBadge code={t.code} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{team.short}</div>
                    <div className="truncate text-xs text-slate-400">
                      {t.isAi ? "AI owner" : t.participantName}
                      {t.isHost ? " · Host" : ""}
                      {t.isYou ? " · You" : ""}
                    </div>
                  </div>
                  <span className={`h-2 w-2 rounded-full ${t.isAi ? "bg-slate-600" : "bg-emerald-400"}`} />
                </li>
              );
            })}
          </ul>
          <div className="mt-5 rounded-xl border border-white/5 bg-black/20 p-3 text-xs text-slate-400">
            <div className="font-bold text-slate-300">Rules</div>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>₹120 Cr purse per franchise</li>
              <li>15 second clock, resets with every bid</li>
              <li>Max 25 players, max 8 overseas</li>
              <li>215 players across 7 sets</li>
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
