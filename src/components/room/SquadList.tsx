"use client";

import type { SoldRecord } from "@/lib/auction";
import type { PlayerMap } from "./RoomClient";
import { formatMoney, PURSE_LAKH, ROLE_LABEL, ROLE_ORDER } from "@/lib/constants";

export function SquadList({
  teamCode,
  sold,
  players,
  purse,
  compact = false,
}: {
  teamCode: string;
  sold: SoldRecord[];
  players: PlayerMap;
  purse: number;
  compact?: boolean;
}) {
  const mine = sold.filter((s) => s.teamCode === teamCode);
  const spent = PURSE_LAKH - purse;
  const overseas = mine.filter((s) => players.get(s.playerId)?.isOverseas).length;

  if (mine.length === 0) {
    return <p className="px-2 py-6 text-center text-sm text-slate-500">No players bought yet.</p>;
  }

  return (
    <div>
      {!compact && (
        <div className="mb-2 grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-lg bg-black/30 p-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Players</div>
            <div className="font-bold">{mine.length}</div>
          </div>
          <div className="rounded-lg bg-black/30 p-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Spent</div>
            <div className="font-bold">{formatMoney(spent)}</div>
          </div>
          <div className="rounded-lg bg-black/30 p-2">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">Overseas</div>
            <div className="font-bold">{overseas}</div>
          </div>
        </div>
      )}
      {ROLE_ORDER.map((role) => {
        const group = mine
          .map((s) => ({ s, p: players.get(s.playerId) }))
          .filter((x) => x.p?.role === role)
          .sort((a, b) => (b.s.price ?? 0) - (a.s.price ?? 0));
        if (!group.length) return null;
        return (
          <div key={role} className="mb-2">
            <div className="px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
              {ROLE_LABEL[role]}s · {group.length}
            </div>
            <ul className="mt-1 space-y-0.5">
              {group.map(({ s, p }) => (
                <li key={s.id} className="flex items-center justify-between gap-2 rounded px-2 py-1 text-xs hover:bg-white/5">
                  <span className="truncate">
                    {p?.name}
                    {p?.isWicketkeeper && <span className="ml-1 text-sky-300">(wk)</span>}
                    {p?.isOverseas && <span className="ml-1 text-violet-300">✈</span>}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-amber-200">{formatMoney(s.price)}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
