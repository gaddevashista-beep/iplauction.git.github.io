import Link from "next/link";
import { JoinByCode } from "@/components/JoinByCode";
import { TEAMS } from "@/lib/constants";

export default function HomePage() {
  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-50"
          style={{ backgroundImage: "url(/images/hero.jpg)" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070b16]/40 via-[#070b16]/70 to-[#070b16]" />
        <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-20 text-center sm:pt-28">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-1 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
            ₹120 Cr purse · 10 franchises · 15s hammer
          </span>
          <h1 className="mx-auto mt-6 max-w-4xl text-5xl font-black leading-[1.05] tracking-tight sm:text-7xl">
            Build your dream XI at the <span className="text-shimmer">Mega Auction</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-300">
            215 players. 10 IPL franchises. One paddle. Outbid nine ruthless AI owners or create a private room and
            go to war with your friends — every player stays on the block for just 15 seconds.
          </p>

          <div className="mx-auto mt-12 grid max-w-4xl gap-6 sm:grid-cols-2">
            <Link
              href="/play/ai"
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-left transition hover:border-amber-400/50 hover:bg-white/[0.08]"
            >
              <div className="absolute -right-6 -top-6 text-[120px] opacity-10 transition group-hover:opacity-20">🤖</div>
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Solo mode</div>
              <h2 className="mt-2 text-3xl font-black">Play with AI</h2>
              <p className="mt-3 text-slate-300">
                Pick a franchise and take on nine AI-controlled owners who scout, value and fight for every player.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 font-bold text-amber-300">
                Start auction <span className="transition group-hover:translate-x-1">→</span>
              </span>
            </Link>

            <Link
              href="/play/friends"
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-left transition hover:border-sky-400/50 hover:bg-white/[0.08]"
            >
              <div className="absolute -right-6 -top-6 text-[120px] opacity-10 transition group-hover:opacity-20">👥</div>
              <div className="text-xs font-bold uppercase tracking-[0.2em] text-sky-300">Multiplayer</div>
              <h2 className="mt-2 text-3xl font-black">Play with Friends</h2>
              <p className="mt-3 text-slate-300">
                Create a private room, share the code, and let up to 10 friends each own a franchise. AI fills the rest.
              </p>
              <span className="mt-6 inline-flex items-center gap-2 font-bold text-sky-300">
                Create a room <span className="transition group-hover:translate-x-1">→</span>
              </span>
            </Link>
          </div>

          <div className="mx-auto mt-8 max-w-md">
            <JoinByCode />
          </div>
        </div>
      </section>

      {/* Teams strip */}
      <section className="mx-auto max-w-7xl px-4 pb-16">
        <h3 className="text-center text-xs font-bold uppercase tracking-[0.25em] text-slate-400">The ten franchises</h3>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {TEAMS.map((t) => (
            <div
              key={t.code}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
            >
              <span
                className="flex h-10 w-12 shrink-0 items-center justify-center rounded-lg text-xs font-black"
                style={{ background: t.primary, color: t.text, boxShadow: `inset 0 -3px 0 ${t.secondary}` }}
              >
                {t.code}
              </span>
              <span className="text-sm font-semibold leading-tight text-slate-200">{t.name}</span>
            </div>
          ))}
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          {[
            { icon: "⏱️", title: "15-second hammer", text: "Every bid resets the clock. No bid in 15 seconds and the player is sold — or goes unsold." },
            { icon: "💰", title: "₹120 crore purse", text: "Squads of up to 25 with a maximum of 8 overseas players. Spend wisely, the bowlers come late." },
            { icon: "🧠", title: "Smart AI owners", text: "AI franchises value players by form and squad needs, so bidding wars feel like the real thing." },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
              <div className="text-3xl">{f.icon}</div>
              <h4 className="mt-3 text-lg font-bold">{f.title}</h4>
              <p className="mt-1 text-sm text-slate-400">{f.text}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
