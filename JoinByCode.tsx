"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function JoinByCode({ large = false }: { large?: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) return setError("Enter the 6-character room code");
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/rooms/${clean}/state`, { cache: "no-store" });
    if (!res.ok) {
      setError("Room not found. Check the code and try again.");
      setBusy(false);
      return;
    }
    router.push(`/room/${clean}`);
  }

  return (
    <div>
      <div className={`flex gap-2 rounded-xl border border-white/10 bg-white/5 p-1.5 ${large ? "" : ""}`}>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => e.key === "Enter" && go()}
          maxLength={8}
          placeholder="Have a room code? Enter it"
          className={`min-w-0 flex-1 bg-transparent px-3 font-mono uppercase tracking-[0.3em] text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-slate-500 focus:outline-none ${
            large ? "py-3 text-xl" : "py-2"
          }`}
        />
        <button
          type="button"
          onClick={go}
          disabled={busy}
          className="rounded-lg bg-white/10 px-4 font-bold text-white transition hover:bg-white/20 disabled:opacity-50"
        >
          {busy ? "…" : "Join"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-rose-300">{error}</p>}
    </div>
  );
}
