import { SetupForm } from "@/components/SetupForm";
import { JoinByCode } from "@/components/JoinByCode";

export const metadata = { title: "Play with Friends – IPL Mega Auction" };

export default function PlayFriendsPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-sky-300">Multiplayer</span>
        <h1 className="mt-2 text-4xl font-black">Play with Friends</h1>
        <p className="mt-2 text-slate-400">
          Create a private room and share the code. Up to 10 friends can each own a franchise — any franchise left
          unclaimed is run by the AI so the auction always has 10 bidders.
        </p>
      </div>

      <div className="mb-8 rounded-2xl border border-sky-400/20 bg-sky-400/5 p-6">
        <h2 className="text-lg font-bold">Already have a code?</h2>
        <p className="mb-4 text-sm text-slate-400">Join a friend&apos;s room and pick your franchise in the lobby.</p>
        <JoinByCode large />
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
        <h2 className="mb-6 text-2xl font-black">Create a new room</h2>
        <SetupForm mode="friends" />
      </div>
    </main>
  );
}
