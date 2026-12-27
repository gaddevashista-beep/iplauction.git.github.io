import type { PlayerRole } from "@/db/schema";

export type TeamInfo = {
  code: string;
  name: string;
  short: string;
  primary: string; // main brand colour
  secondary: string; // accent colour
  text: string; // readable text colour on primary
};

export const TEAMS: TeamInfo[] = [
  { code: "CSK", name: "Chennai Super Kings", short: "Chennai", primary: "#F9CD05", secondary: "#0081E9", text: "#1a1a1a" },
  { code: "MI", name: "Mumbai Indians", short: "Mumbai", primary: "#004BA0", secondary: "#D1AB3E", text: "#ffffff" },
  { code: "RCB", name: "Royal Challengers Bengaluru", short: "Bengaluru", primary: "#D5152C", secondary: "#2B2A29", text: "#ffffff" },
  { code: "KKR", name: "Kolkata Knight Riders", short: "Kolkata", primary: "#3A225D", secondary: "#B3A123", text: "#ffffff" },
  { code: "SRH", name: "Sunrisers Hyderabad", short: "Hyderabad", primary: "#F26522", secondary: "#000000", text: "#ffffff" },
  { code: "DC", name: "Delhi Capitals", short: "Delhi", primary: "#0078BC", secondary: "#EF1B23", text: "#ffffff" },
  { code: "PBKS", name: "Punjab Kings", short: "Punjab", primary: "#DD1F2D", secondary: "#A7A9AC", text: "#ffffff" },
  { code: "RR", name: "Rajasthan Royals", short: "Rajasthan", primary: "#EA1A85", secondary: "#254AA5", text: "#ffffff" },
  { code: "GT", name: "Gujarat Titans", short: "Gujarat", primary: "#1B2133", secondary: "#C9A95C", text: "#ffffff" },
  { code: "LSG", name: "Lucknow Super Giants", short: "Lucknow", primary: "#00A8E0", secondary: "#A72056", text: "#ffffff" },
];

export const TEAM_MAP: Record<string, TeamInfo> = Object.fromEntries(TEAMS.map((t) => [t.code, t]));

export function getTeam(code: string | null | undefined): TeamInfo | null {
  if (!code) return null;
  return TEAM_MAP[code] ?? null;
}

// ---- Auction rules -------------------------------------------------------
export const PURSE_LAKH = 12000; // ₹120 crore
export const TIMER_SECONDS = 15;
export const TIMER_MS = TIMER_SECONDS * 1000;
export const MAX_SQUAD = 25;
export const MIN_SQUAD = 18;
export const MAX_OVERSEAS = 8;

/** IPL-style bid increments (all values in lakh). */
export function bidIncrement(currentBid: number): number {
  if (currentBid < 100) return 10;
  if (currentBid < 200) return 20;
  if (currentBid < 500) return 25;
  if (currentBid < 1000) return 50;
  return 100;
}

export function nextBidAmount(currentBid: number | null, basePrice: number): number {
  if (currentBid === null || currentBid === undefined) return basePrice;
  return currentBid + bidIncrement(currentBid);
}

/** Largest amount a single bid may exceed the minimum next bid by (lakh). */
export const MAX_JUMP_LAKH = 500;

/** Quick "jump" raises offered to human bidders (lakh above the current bid / base price). */
export const JUMP_OPTIONS = [25, 50, 100, 200];

// ---- Formatting ----------------------------------------------------------
export function formatMoney(lakh: number | null | undefined): string {
  if (lakh === null || lakh === undefined) return "—";
  if (lakh >= 100) {
    const cr = lakh / 100;
    const str = Number.isInteger(cr) ? cr.toString() : cr.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
    return `₹${str} Cr`;
  }
  return `₹${lakh} L`;
}

export const ROLE_LABEL: Record<PlayerRole, string> = {
  BATTER: "Batter",
  ALL_ROUNDER: "All-Rounder",
  BOWLER: "Bowler",
};

export const ROLE_ORDER: PlayerRole[] = ["BATTER", "ALL_ROUNDER", "BOWLER"];
