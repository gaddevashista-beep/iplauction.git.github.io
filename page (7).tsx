import { SetupForm } from "@/components/SetupForm";

export const metadata = { title: "Play with AI – IPL Mega Auction" };

export default function PlayAiPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12">
      <div className="mb-8">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Solo mode</span>
        <h1 className="mt-2 text-4xl font-black">Play with AI</h1>
        <p className="mt-2 text-slate-400">
          You own one franchise, nine AI owners run the rest. Each team starts with ₹120 Cr. The hammer falls 15 seconds
          after the last bid.
        </p>
      </div>
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
        <SetupForm mode="ai" />
      </div>
    </main>
  );
}
