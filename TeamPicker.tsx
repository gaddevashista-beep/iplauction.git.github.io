"use client";

import { TEAMS } from "@/lib/constants";

export type TeamAvailability = Record<string, { takenBy: string | null; isYou: boolean }>;

export function TeamPicker({
  value,
  onChange,
  availability,
}: {
  value: string | null;
  onChange: (code: string) => void;
  availability?: TeamAvailability;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {TEAMS.map((team) => {
        const info = availability?.[team.code];
        const taken = !!info?.takenBy && !info.isYou;
        const selected = value === team.code;
        return (
          <button
            key={team.code}
            type="button"
            disabled={taken}
            onClick={() => onChange(team.code)}
            className={`group relative flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all ${
              selected
                ? "border-amber-400 bg-white/10 shadow-[0_0_0_3px_rgba(251,191,36,0.35)]"
                : taken
                  ? "cursor-not-allowed border-white/5 bg-white/[0.02] opacity-50"
                  : "border-white/10 bg-white/[0.04] hover:border-white/30 hover:bg-white/[0.08]"
            }`}
          >
            <span
              className="flex h-10 w-14 items-center justify-center rounded-lg text-sm font-black tracking-wide"
              style={{ background: team.primary, color: team.text, boxShadow: `inset 0 -3px 0 ${team.secondary}` }}
            >
              {team.code}
            </span>
            <span className="text-sm font-semibold leading-tight text-white">{team.name}</span>
            {info?.takenBy ? (
              <span className={`text-[11px] font-medium ${info.isYou ? "text-amber-300" : "text-rose-300"}`}>
                {info.isYou ? "You" : info.takenBy}
              </span>
            ) : (
              <span className="text-[11px] text-slate-400">{availability ? "Open" : ""}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
