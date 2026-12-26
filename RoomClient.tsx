"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { PlayerDTO, RoomSnapshot } from "@/lib/auction";
import { useIdentity } from "@/lib/identity";
import { Lobby } from "./Lobby";
import { AuctionBoard } from "./AuctionBoard";
import { Results } from "./Results";

export type PlayerMap = Map<number, PlayerDTO>;

export function RoomClient({ code }: { code: string }) {
  const { token, name, setName } = useIdentity();
  const [snap, setSnap] = useState<RoomSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [players, setPlayers] = useState<PlayerMap>(new Map());
  const offsetRef = useRef(0);
  const inflight = useRef(false);

  const refresh = useCallback(async () => {
    if (!token || inflight.current) return;
    inflight.current = true;
    try {
      const res = await fetch(`/api/rooms/${code}/state?token=${encodeURIComponent(token)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not load room");
        return;
      }
      offsetRef.current = data.serverTime - Date.now();
      setSnap(data as RoomSnapshot);
      setError(null);
    } catch {
      /* transient network error – retry on next poll */
    } finally {
      inflight.current = false;
    }
  }, [code, token]);

  // Poll the server once a second (the server advances the auction on every poll).
  useEffect(() => {
    if (!token) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const loop = async () => {
      if (!active) return;
      await refresh();
      if (!active) return;
      timer = setTimeout(loop, 1000);
    };
    loop();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [token, refresh]);

  // Load the player master list once.
  useEffect(() => {
    fetch("/api/players", { cache: "force-cache" })
      .then((r) => r.json())
      .then((d: { players: PlayerDTO[] }) => setPlayers(new Map(d.players.map((p) => [p.id, p]))))
      .catch(() => {});
  }, []);

  const serverNow = useCallback(() => Date.now() + offsetRef.current, []);

  const content = useMemo(() => {
    if (error) {
      return (
        <main className="mx-auto max-w-lg px-4 py-24 text-center">
          <div className="text-6xl">🏟️</div>
          <h1 className="mt-4 text-2xl font-black">{error}</h1>
          <p className="mt-2 text-slate-400">The room code might be wrong or the room may have expired.</p>
          <Link href="/" className="mt-6 inline-block rounded-xl bg-amber-400 px-6 py-3 font-bold text-slate-900">
            Back to home
          </Link>
        </main>
      );
    }
    if (!snap || !token) {
      return (
        <main className="flex min-h-[60vh] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-white/10 border-t-amber-400" />
            <p className="mt-4 text-slate-400">Entering the auction hall…</p>
          </div>
        </main>
      );
    }
    if (snap.status === "lobby") {
      return <Lobby snap={snap} token={token} name={name} setName={setName} refresh={refresh} />;
    }
    if (snap.status === "finished") {
      return <Results snap={snap} players={players} />;
    }
    return <AuctionBoard snap={snap} token={token} players={players} refresh={refresh} serverNow={serverNow} />;
  }, [error, snap, token, name, setName, refresh, players, serverNow]);

  return content;
}
