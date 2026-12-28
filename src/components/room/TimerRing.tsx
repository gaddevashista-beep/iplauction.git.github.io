"use client";

import { TIMER_MS } from "@/lib/constants";

export function TimerRing({ remainingMs, paused }: { remainingMs: number; paused?: boolean }) {
  const clamped = Math.max(0, Math.min(TIMER_MS, remainingMs));
  const fraction = clamped / TIMER_MS;
  const seconds = Math.ceil(clamped / 1000);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const color = paused ? "#64748b" : fraction > 0.5 ? "#34d399" : fraction > 0.25 ? "#fbbf24" : "#f87171";

  return (
    <div className={`relative h-36 w-36 ${!paused && fraction <= 0.25 && clamped > 0 ? "animate-pulse" : ""}`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          style={{ transition: "stroke-dashoffset 0.1s linear, stroke 0.3s" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-black tabular-nums" style={{ color }}>
          {paused ? "—" : seconds}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">{paused ? "next up" : "seconds"}</span>
      </div>
    </div>
  );
}
