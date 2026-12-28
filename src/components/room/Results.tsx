"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { RoomSnapshot } from "@/lib/auction";
import type { PlayerMap } from "./RoomClient";
import { TeamBadge } from "@/components/TeamBadge";
import { SquadList } from "./SquadList";
import { formatMoney, getTeam, PURSE_LAKH } from "@/lib/constants";

export function Results({ snap, players }: { snap: RoomSnapshot; players: PlayerMap }) {
  const stats = useMemo(() => {
    const soldOnly = snap.sold.filter((s) => s.teamCode && s.price);
    const top = [...soldOnly].sort((a, b) => (b.price ?? 0) - (a.price ?? 0)).slice(0, 5);
    const unsold = snap.sold.filter((s) => !s.teamCode);
    const total = soldOnly.reduce((sum, s) => sum + (s.price ?? 0), 0);
    const byStrength = [...snap.teams]
      .map((t) => {
        const squad = snap.sold.filter((s) => s.teamCode === t.code);
        const rating = squad.reduce((sum, s) => sum + (players.get(s.playerId)?.rating ?? 0), 0);
        return { ...t, squadRating: rating, count: squad.length };
      })
      .sort((a, b) => b.squadRating - a.squadRating);
    return { top, unsold, total, byStrength };
  }, [snap, players]);

  const you = snap.teams.find((t) => t.isYou);
  const yourRank = you ? stats.byStrength.findIndex((t) => t.code === you.code) + 1 : null;

  return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      <div className="text-center">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Auction complete</span>
        <h1 className="mt-2 text-4xl font-black sm:text-5xl">The hammer has fallen for the last time</h1>
        <p className="mt-3 text-slate-400">
          {stats.unsold.length === snap.sold.length ? "" : `${snap.sold.length - stats.unsold.length} players sold`} ·{" "}
          {formatMoney(stats.total)} spent · {stats.unsold.length} unsold
        </p>
        {you && yourRank && (
          <div className="mx-auto mt-6 inline-flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-6 py-3">
            <TeamBadge code={you.code} size="lg" />
            <div className="text-left">
              <div className="text-sm text-slate-300">Your squad strength ranks</div>
              <div className="text-2xl font-black text-amber-300">#{yourRank} of 10</div>
            </div>
          </div>
        )}
      </div>

      {/* Top buys */}
      <section className="mt-10">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Most expensive buys</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-5">
          {stats.top.map((s, i) => (
            <div key={s.id} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">#{i + 1}</div>
              <div className="mt-1 truncate font-bold">{players.get(s.playerId)?.name}</div>
              <div className="mt-2 flex items-center justify-between">
                <TeamBadge code={s.teamCode} size="sm" />
                <span className="font-black text-amber-300">{formatMoney(s.price)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Squads */}
      <section className="mt-10">
        <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Final squads (ranked by squad strength)</h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {stats.byStrength.map((t, i) => {
            const info = getTeam(t.code)!;
            return (
              <div
                key={t.code}
                className={`rounded-2xl border bg-white/[0.03] ${t.isYou ? "border-amber-400/60" : "border-white/10"}`}
              >
                <div className="flex items-center gap-3 rounded-t-2xl p-4" style={{ background: `${info.primary}22` }}>
                  <div className="text-2xl font-black text-slate-500">#{i + 1}</div>
                  <TeamBadge code={t.code} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-bold">{info.name}</div>
                    <div className="text-xs text-slate-400">
                      {t.isAi ? "AI owner" : t.participantName}
                      {t.isYou ? " (you)" : ""} · {t.count} players
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <div className="font-bold text-emerald-300">{formatMoney(t.purse)} left</div>
                    <div className="text-slate-400">spent {formatMoney(PURSE_LAKH - t.purse)}</div>
                  </div>
                </div>
                <div className="p-3">
                  <SquadList teamCode={t.code} sold={snap.sold} players={players} purse={t.purse} compact />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {stats.unsold.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Unsold ({stats.unsold.length})</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {stats.unsold.map((s) => (
              <span key={s.id} className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs text-slate-300">
                {players.get(s.playerId)?.name}
              </span>
            ))}
          </div>
        </section>
      )}

      <div className="mt-12 flex flex-wrap justify-center gap-3">
        <Link href="/play/ai" className="rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-6 py-3 font-black uppercase tracking-wider text-slate-900">
          Play again vs AI
        </Link>
        <Link href="/play/friends" className="rounded-xl bg-white/10 px-6 py-3 font-black uppercase tracking-wider text-white hover:bg-white/20">
          New room with friends
        </Link>
      </div>
    </main>
  );
}
