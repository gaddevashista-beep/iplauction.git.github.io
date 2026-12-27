"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RoomSnapshot } from "@/lib/auction";
import type { PlayerMap } from "./RoomClient";
import { TimerRing } from "./TimerRing";
import { TeamBadge } from "@/components/TeamBadge";
import { SquadList } from "./SquadList";
import {
  formatMoney,
  getTeam,
  JUMP_OPTIONS,
  MAX_JUMP_LAKH,
  MAX_OVERSEAS,
  MAX_SQUAD,
  PURSE_LAKH,
  ROLE_LABEL,
  TIMER_MS,
} from "@/lib/constants";

type Tab = "bids" | "squad" | "all";

export function AuctionBoard({
  snap,
  token,
  players,
  refresh,
  serverNow,
}: {
  snap: RoomSnapshot;
  token: string;
  players: PlayerMap;
  refresh: () => Promise<void>;
  serverNow: () => number;
}) {
  const [now, setNow] = useState(() => serverNow());
  const [bidding, setBidding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("bids");
  const [openTeam, setOpenTeam] = useState<string | null>(null);
  const expiredFor = useRef<number | null>(null);

  // Local 100ms clock for the countdown.
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), 100);
    return () => clearInterval(id);
  }, [serverNow]);

  const remaining = snap.deadline ? snap.deadline - now : 0;
  const intermission = remaining > TIMER_MS; // short "SOLD" pause before the next clock starts
  const displayRemaining = Math.min(remaining, TIMER_MS);

  // When the clock hits zero, ask the server to drop the hammer right away.
  useEffect(() => {
    if (!snap.deadline) return;
    if (remaining <= 0 && expiredFor.current !== snap.deadline) {
      expiredFor.current = snap.deadline;
      void refresh();
    }
  }, [remaining, snap.deadline, refresh]);

  const player = snap.currentPlayer;
  const you = snap.teams.find((t) => t.isYou) ?? null;
  const leader = snap.currentBidderTeam ? snap.teams.find((t) => t.code === snap.currentBidderTeam) ?? null : null;
  const youLead = !!you && snap.currentBidderTeam === you.code;

  let disabledReason: string | null = null;
  if (!you) disabledReason = "You are spectating this auction";
  else if (intermission) disabledReason = "Next player coming up…";
  else if (youLead) disabledReason = "You hold the highest bid";
  else if (snap.nextBid !== null && you.purse < snap.nextBid) disabledReason = "Not enough purse for the next bid";
  else if (you.squadCount >= MAX_SQUAD) disabledReason = "Your squad is full";
  else if (player?.isOverseas && you.overseasCount >= MAX_OVERSEAS) disabledReason = "Overseas limit reached";
  else if (remaining <= 0) disabledReason = "Hammer is falling…";

  async function bid(amount?: number) {
    if (bidding || disabledReason) return;
    setBidding(true);
    try {
      const res = await fetch(`/api/rooms/${snap.code}/bid`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(amount ? { token, amount } : { token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || "Bid rejected");
        setTimeout(() => setNotice(null), 2500);
      }
      await refresh();
    } finally {
      setBidding(false);
    }
  }

  // Keyboard shortcut: press B or Space to bid.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === "b" || e.key === "B" || e.key === " ") && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        void bid();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.deadline, snap.currentBid, disabledReason, bidding]);

  const progress = snap.totalPlayers ? (snap.currentIndex / snap.totalPlayers) * 100 : 0;
  const lastResultTeam = getTeam(snap.lastResult?.teamCode);

  const purseRank = useMemo(() => [...snap.teams].sort((a, b) => b.purse - a.purse), [snap.teams]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      {/* Top bar */}
      <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Room</span>
          <span className="font-mono font-black tracking-[0.25em] text-amber-300">{snap.code}</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
            {snap.mode === "ai" ? "vs AI" : "Friends"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Player</span>
          <span className="font-bold">
            {Math.min(snap.currentIndex + 1, snap.totalPlayers)} / {snap.totalPlayers}
          </span>
        </div>
        <div className="h-1.5 min-w-[160px] flex-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
        {you ? (
          <div className="flex items-center gap-2">
            <span className="text-slate-400">You</span>
            <TeamBadge code={you.code} size="sm" />
            <span className="font-bold text-emerald-300">{formatMoney(you.purse)}</span>
            <span className="text-slate-400">left</span>
          </div>
        ) : (
          <span className="rounded-full bg-sky-500/20 px-3 py-0.5 text-xs font-bold text-sky-200">Spectating</span>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[270px_1fr_320px]">
        {/* Teams */}
        <aside className="order-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3 lg:order-1">
          <h3 className="px-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Franchise purses</h3>
          <ul className="mt-2 space-y-1.5">
            {purseRank.map((t) => {
              const info = getTeam(t.code)!;
              const leading = snap.currentBidderTeam === t.code;
              return (
                <li
                  key={t.code}
                  className={`rounded-xl border p-2 transition ${
                    leading
                      ? "border-amber-400/70 bg-amber-400/10 shadow-[0_0_20px_rgba(251,191,36,0.15)]"
                      : t.isYou
                        ? "border-white/20 bg-white/[0.06]"
                        : "border-white/5 bg-white/[0.02]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <TeamBadge code={t.code} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 truncate text-xs font-semibold">
                        {info.short}
                        {t.isYou && <span className="rounded bg-amber-400 px-1 text-[9px] font-black text-slate-900">YOU</span>}
                      </div>
                      <div className="truncate text-[10px] text-slate-400">{t.isAi ? "AI owner" : t.participantName}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold tabular-nums">{formatMoney(t.purse)}</div>
                      <div className="text-[10px] text-slate-400">
                        {t.squadCount}/{MAX_SQUAD} · ✈ {t.overseasCount}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${(t.purse / PURSE_LAKH) * 100}%`, background: info.primary }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Center: player on the block */}
        <section className="order-1 lg:order-2">
          <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.02] p-6 sm:p-8">
            {/* Sold / unsold overlay during intermission */}
            {intermission && snap.lastResult && (
              <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#070b16]/85 backdrop-blur-sm">
                <div className="animate-pop text-center">
                  {snap.lastResult.teamCode ? (
                    <>
                      <div className="text-5xl font-black uppercase tracking-tight text-emerald-400 sm:text-7xl">SOLD!</div>
                      <div className="mt-3 text-xl font-bold">{snap.lastResult.playerName}</div>
                      <div className="mt-2 flex items-center justify-center gap-3 text-lg">
                        <TeamBadge code={snap.lastResult.teamCode} size="lg" />
                        <span className="font-semibold">{lastResultTeam?.name}</span>
                      </div>
                      <div className="mt-2 text-3xl font-black text-amber-300">{formatMoney(snap.lastResult.price)}</div>
                    </>
                  ) : (
                    <>
                      <div className="text-5xl font-black uppercase tracking-tight text-rose-400 sm:text-7xl">UNSOLD</div>
                      <div className="mt-3 text-xl font-bold">{snap.lastResult.playerName}</div>
                      <div className="mt-1 text-slate-400">No franchise raised a paddle</div>
                    </>
                  )}
                </div>
              </div>
            )}

            {player && (
              <div key={player.id} className="animate-slide-up">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-200">
                        {ROLE_LABEL[player.role]}
                      </span>
                      {player.isWicketkeeper && (
                        <span className="rounded-full bg-sky-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-sky-200">
                          Wicketkeeper
                        </span>
                      )}
                      {player.isOverseas && (
                        <span className="rounded-full bg-violet-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-violet-200">
                          ✈ Overseas
                        </span>
                      )}
                      {player.rating >= 94 && (
                        <span className="rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-200">
                          ★ Marquee
                        </span>
                      )}
                    </div>
                    <h1 className="mt-3 text-4xl font-black leading-none tracking-tight sm:text-5xl">{player.name}</h1>
                    <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-400">
                      <span>
                        Base price <span className="font-bold text-slate-200">{formatMoney(player.basePrice)}</span>
                      </span>
                      <span>
                        Form rating <span className="font-bold text-slate-200">{player.rating}</span>
                      </span>
                    </div>
                  </div>
                  <TimerRing remainingMs={displayRemaining} paused={intermission} />
                </div>

                {/* Bid state */}
                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
                    <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Current bid</div>
                    <div className="mt-1 text-4xl font-black tabular-nums text-amber-300">
                      {snap.currentBid !== null ? formatMoney(snap.currentBid) : "—"}
                    </div>
                    <div className="mt-1 text-sm text-slate-400">
                      {snap.currentBid === null ? `Opens at ${formatMoney(player.basePrice)}` : `Next bid ${formatMoney(snap.nextBid)}`}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-black/30 p-5">
                    <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">Highest bidder</div>
                    {leader ? (
                      <div className="mt-2 flex items-center gap-3">
                        <TeamBadge code={leader.code} size="lg" />
                        <div>
                          <div className="font-bold leading-tight">{getTeam(leader.code)?.name}</div>
                          <div className="text-sm text-slate-400">
                            {leader.isAi ? "AI owner" : leader.participantName}
                            {leader.isYou && <span className="ml-2 rounded bg-amber-400 px-1.5 text-[10px] font-black text-slate-900">YOU</span>}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 text-lg font-semibold text-slate-500">No bids yet</div>
                    )}
                  </div>
                </div>

                {/* Bid button */}
                <div className="mt-6">
                  <button
                    type="button"
                    onClick={() => void bid()}
                    disabled={!!disabledReason || bidding}
                    className={`w-full rounded-2xl px-6 py-5 text-2xl font-black uppercase tracking-wider transition ${
                      disabledReason
                        ? youLead
                          ? "cursor-default bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
                          : "cursor-not-allowed bg-white/5 text-slate-500"
                        : "animate-glow bg-gradient-to-r from-amber-400 to-orange-500 text-slate-900 hover:brightness-110 active:scale-[0.99]"
                    }`}
                  >
                    {youLead ? "You're leading ✓" : bidding ? "Bidding…" : `Bid ${formatMoney(snap.nextBid)}`}
                  </button>
                  {you && !disabledReason && snap.nextBid !== null && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Jump bid</span>
                      {JUMP_OPTIONS.map((delta) => {
                        const base = snap.currentBid ?? player.basePrice;
                        const amount = base + delta;
                        if (amount <= (snap.nextBid ?? 0) || amount > you.purse || amount > (snap.nextBid ?? 0) + MAX_JUMP_LAKH) return null;
                        return (
                          <button
                            key={delta}
                            type="button"
                            onClick={() => void bid(amount)}
                            className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/20"
                          >
                            +{formatMoney(delta)} → {formatMoney(amount)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                    <span>{notice ? <span className="font-semibold text-rose-300">{notice}</span> : disabledReason ?? "Press B or Space to bid"}</span>
                    {you && (
                      <span>
                        Purse {formatMoney(you.purse)} · Squad {you.squadCount}/{MAX_SQUAD} · Overseas {you.overseasCount}/{MAX_OVERSEAS}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

        </section>

        {/* Right: bid feed & squads */}
        <aside className="order-3 flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <div className="flex gap-1 rounded-xl bg-black/30 p-1 text-xs font-bold">
            {(
              [
                ["bids", "Live bids"],
                ["squad", "My squad"],
                ["all", "All squads"],
              ] as [Tab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`flex-1 rounded-lg px-2 py-1.5 transition ${tab === key ? "bg-white/15 text-white" : "text-slate-400 hover:text-white"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-3 max-h-[70vh] overflow-y-auto scrollbar-thin">
            {tab === "bids" && (
              <ul className="space-y-1.5">
                {snap.recentBids.length === 0 && <li className="px-2 py-6 text-center text-sm text-slate-500">Waiting for the first paddle…</li>}
                {snap.recentBids.map((b, i) => {
                  const t = snap.teams.find((x) => x.code === b.teamCode);
                  return (
                    <li
                      key={b.id}
                      className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${i === 0 ? "animate-slide-up bg-amber-400/10" : "bg-white/[0.02]"}`}
                    >
                      <TeamBadge code={b.teamCode} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-xs text-slate-300">{t?.isAi ? getTeam(b.teamCode)?.short : t?.participantName}</span>
                      <span className="text-sm font-bold tabular-nums">{formatMoney(b.amount)}</span>
                    </li>
                  );
                })}
              </ul>
            )}

            {tab === "squad" &&
              (you ? (
                <SquadList teamCode={you.code} sold={snap.sold} players={players} purse={you.purse} />
              ) : (
                <p className="px-2 py-6 text-center text-sm text-slate-500">You are spectating.</p>
              ))}

            {tab === "all" && (
              <ul className="space-y-1.5">
                {snap.teams.map((t) => (
                  <li key={t.code} className="rounded-xl border border-white/5 bg-white/[0.02]">
                    <button
                      onClick={() => setOpenTeam(openTeam === t.code ? null : t.code)}
                      className="flex w-full items-center gap-2 px-2 py-2 text-left"
                    >
                      <TeamBadge code={t.code} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold">{getTeam(t.code)?.short}</span>
                      <span className="text-xs text-slate-400">
                        {t.squadCount} players · {formatMoney(t.purse)}
                      </span>
                      <span className="text-slate-500">{openTeam === t.code ? "▾" : "▸"}</span>
                    </button>
                    {openTeam === t.code && (
                      <div className="border-t border-white/5 p-2">
                        <SquadList teamCode={t.code} sold={snap.sold} players={players} purse={t.purse} compact />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
