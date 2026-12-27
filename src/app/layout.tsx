import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "IPL Mega Auction – Play with AI or Friends",
  description:
    "Run your own IPL mega auction. 10 franchises, ₹120 crore purse each, 15-second hammer. Bid against smart AI or create a room and play with friends.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#070b16] text-slate-100 antialiased">
        <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.10),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(59,130,246,0.12),transparent_55%)]" />
        <header className="sticky top-0 z-40 border-b border-white/5 bg-[#070b16]/80 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-orange-500 text-lg shadow-lg shadow-orange-500/30">
                🏏
              </span>
              <span className="text-lg font-black tracking-tight">
                IPL <span className="text-amber-400">Mega Auction</span>
              </span>
            </Link>
            <nav className="flex items-center gap-2 text-sm font-semibold">
              <Link href="/play/ai" className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/5 hover:text-white">
                Play with AI
              </Link>
              <Link
                href="/play/friends"
                className="rounded-lg bg-white/10 px-3 py-1.5 text-white transition hover:bg-white/20"
              >
                Play with Friends
              </Link>
            </nav>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
