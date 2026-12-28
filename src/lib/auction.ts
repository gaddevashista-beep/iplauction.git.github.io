import { db } from "@/db";
import {
  players,
  rooms,
  roomTeams,
  roomPlayers,
  bids,
  type PlayerRole,
  type RoomMode,
  type RoomStatus,
  type LastResult,
} from "@/db/schema";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { SEED_PLAYERS } from "./players-data";
import {
  TEAMS,
  TEAM_MAP,
  PURSE_LAKH,
  TIMER_MS,
  MAX_SQUAD,
  MIN_SQUAD,
  MAX_OVERSEAS,
  ROLE_ORDER,
  MAX_JUMP_LAKH,
  bidIncrement,
  nextBidAmount,
} from "./constants";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type RoomRow = typeof rooms.$inferSelect;
type TeamRow = typeof roomTeams.$inferSelect;
type PlayerRow = typeof players.$inferSelect;

export class AuctionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

// Short pause after a player is sold before the next timer effectively starts.
const INTERMISSION_MS = 3000;

// ---------------------------------------------------------------------------
// Public DTOs
// ---------------------------------------------------------------------------
export type PlayerDTO = {
  id: number;
  name: string;
  role: PlayerRole;
  isWicketkeeper: boolean;
  isOverseas: boolean;
  basePrice: number;
  rating: number;
};

export type TeamState = {
  code: string;
  isAi: boolean;
  participantName: string | null;
  purse: number;
  squadCount: number;
  overseasCount: number;
  isYou: boolean;
  isHost: boolean;
};

export type SoldRecord = {
  id: number;
  playerId: number;
  teamCode: string | null;
  price: number | null;
};

export type BidRecord = {
  id: number;
  playerId: number;
  teamCode: string;
  amount: number;
  createdAt: number;
};

export type RoomSnapshot = {
  code: string;
  mode: RoomMode;
  status: RoomStatus;
  isHost: boolean;
  yourTeam: string | null;
  serverTime: number;
  deadline: number | null;
  currentIndex: number;
  totalPlayers: number;
  currentPlayer: PlayerDTO | null;
  currentBid: number | null;
  currentBidderTeam: string | null;
  nextBid: number | null;
  lastResult: (LastResult & { playerName?: string }) | null;
  teams: TeamState[];
  sold: SoldRecord[];
  recentBids: BidRecord[];
  upcoming: PlayerDTO[];
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function toDTO(p: PlayerRow): PlayerDTO {
  return {
    id: p.id,
    name: p.name,
    role: p.role,
    isWicketkeeper: p.isWicketkeeper,
    isOverseas: p.isOverseas,
    basePrice: p.basePrice,
    rating: p.rating,
  };
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomCode(len = 6) {
  let s = "";
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
}

/** Expected market price (lakh) for a rating, piecewise-linear. */
const PRICE_CURVE: [number, number][] = [
  [40, 20],
  [50, 40],
  [60, 90],
  [65, 140],
  [70, 230],
  [75, 380],
  [80, 600],
  [85, 900],
  [88, 1150],
  [90, 1400],
  [92, 1650],
  [94, 1900],
  [96, 2200],
  [98, 2500],
  [100, 2800],
];

function expectedPrice(rating: number): number {
  if (rating <= PRICE_CURVE[0][0]) return PRICE_CURVE[0][1];
  for (let i = 1; i < PRICE_CURVE.length; i++) {
    const [r1, p1] = PRICE_CURVE[i];
    if (rating <= r1) {
      const [r0, p0] = PRICE_CURVE[i - 1];
      const t = (rating - r0) / (r1 - r0);
      return p0 + t * (p1 - p0);
    }
  }
  return PRICE_CURVE[PRICE_CURVE.length - 1][1];
}

// ---------------------------------------------------------------------------
// Seeding
// ---------------------------------------------------------------------------
let seededPromise: Promise<void> | null = null;

export async function ensurePlayersSeeded(): Promise<void> {
  if (!seededPromise) {
    seededPromise = (async () => {
      const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(players);
      if (Number(count) > 0) return;
      await db.insert(players).values(
        SEED_PLAYERS.map((p) => ({
          name: p.name,
          role: p.role,
          isWicketkeeper: p.isWicketkeeper,
          isOverseas: p.isOverseas,
          basePrice: p.basePrice,
          rating: p.rating,
          sortOrder: p.sortOrder,
        })),
      );
    })().catch((err) => {
      seededPromise = null;
      throw err;
    });
  }
  return seededPromise;
}

export async function getAllPlayers(): Promise<PlayerDTO[]> {
  await ensurePlayersSeeded();
  const rows = await db.select().from(players).orderBy(asc(players.sortOrder));
  return rows.map(toDTO);
}

// ---------------------------------------------------------------------------
// Squad bookkeeping
// ---------------------------------------------------------------------------
type SquadInfo = {
  count: number;
  overseas: number;
  wk: number;
  roles: Record<PlayerRole, number>;
};

function emptySquad(): SquadInfo {
  return { count: 0, overseas: 0, wk: 0, roles: { BATTER: 0, ALL_ROUNDER: 0, BOWLER: 0 } };
}

async function loadSquads(tx: Tx, roomId: number) {
  const rows = await tx
    .select({
      id: roomPlayers.id,
      playerId: roomPlayers.playerId,
      teamCode: roomPlayers.teamCode,
      price: roomPlayers.price,
      role: players.role,
      isOverseas: players.isOverseas,
      isWicketkeeper: players.isWicketkeeper,
    })
    .from(roomPlayers)
    .innerJoin(players, eq(roomPlayers.playerId, players.id))
    .where(eq(roomPlayers.roomId, roomId))
    .orderBy(asc(roomPlayers.id));

  const squads: Record<string, SquadInfo> = {};
  for (const t of TEAMS) squads[t.code] = emptySquad();
  const sold: SoldRecord[] = [];
  for (const r of rows) {
    sold.push({ id: r.id, playerId: r.playerId, teamCode: r.teamCode, price: r.price });
    if (r.teamCode && squads[r.teamCode]) {
      const s = squads[r.teamCode];
      s.count += 1;
      if (r.isOverseas) s.overseas += 1;
      if (r.isWicketkeeper) s.wk += 1;
      s.roles[r.role] += 1;
    }
  }
  return { squads, sold };
}

function canTeamBuy(team: TeamRow, squad: SquadInfo, player: PlayerRow, amount: number): string | null {
  if (team.purse < amount) return "Not enough purse left";
  if (squad.count >= MAX_SQUAD) return `Squad is full (${MAX_SQUAD} players)`;
  if (player.isOverseas && squad.overseas >= MAX_OVERSEAS) return `Overseas limit reached (${MAX_OVERSEAS})`;
  return null;
}

// ---------------------------------------------------------------------------
// AI valuation
// ---------------------------------------------------------------------------
const ROLE_TARGET: Record<PlayerRole, number> = { BATTER: 8, ALL_ROUNDER: 7, BOWLER: 8 };

function computeAiCaps(
  player: PlayerRow,
  teams: TeamRow[],
  squads: Record<string, SquadInfo>,
  remainingPlayers: number,
): Record<string, number> {
  const caps: Record<string, number> = {};
  const avgPurse = Math.max(1, teams.reduce((s, t) => s + t.purse, 0) / Math.max(1, teams.length));

  for (const team of teams) {
    if (!team.isAi) continue;
    const squad = squads[team.teamCode] ?? emptySquad();
    if (squad.count >= MAX_SQUAD) continue;
    if (player.isOverseas && squad.overseas >= MAX_OVERSEAS) continue;

    const needed = Math.max(0, MIN_SQUAD - squad.count);
    const reserve = Math.max(0, needed - 1) * 20;
    const available = team.purse - reserve;
    if (available < player.basePrice) continue;

    const desperate = needed > 0 && remainingPlayers <= needed * 3;

    // Interest roll – not every franchise chases every player.
    const r = player.rating;
    const interestP = r >= 85 ? 0.92 : r >= 75 ? 0.72 : r >= 65 ? 0.5 : 0.36;
    const roleCount = squad.roles[player.role];
    const target = ROLE_TARGET[player.role];
    if (!desperate) {
      if (roleCount >= target + 2) continue;
      if (Math.random() > interestP) continue;
    }

    let need = 1;
    if (roleCount >= target) need = 0.6;
    else if (roleCount <= target / 2) need = 1.15;
    if (player.isWicketkeeper && squad.wk < 2) need *= 1.15;
    if (player.isOverseas && squad.overseas >= MAX_OVERSEAS - 1) need *= 0.8;

    const ratio = team.purse / avgPurse;
    const purseFactor = Math.min(1.35, Math.max(0.5, 0.55 + 0.45 * ratio));
    const rnd = rand(0.6, 1.25);

    let cap = Math.round(expectedPrice(player.rating) * need * purseFactor * rnd);
    if (desperate) cap = Math.max(cap, Math.min(available, player.basePrice * 2));
    cap = Math.min(cap, available);
    if (cap >= player.basePrice) caps[team.teamCode] = cap;
  }
  return caps;
}

function aiDelayAfterBid(): number {
  // Mostly quick responses, occasionally a dramatic late bid.
  if (Math.random() < 0.1) return rand(5000, 8500);
  return rand(600, 2800);
}

/** AI occasionally jumps several increments when it has plenty of headroom. */
function aiBidAmount(minAmount: number, cap: number): number {
  const inc = bidIncrement(minAmount);
  const headroom = cap - minAmount;
  if (headroom >= inc * 6 && Math.random() < 0.6) {
    const steps = 1 + Math.floor(Math.random() * 4); // 1-4 extra increments
    return Math.min(cap, minAmount + inc * steps);
  }
  if (headroom >= inc * 3 && Math.random() < 0.4) {
    const steps = 1 + Math.floor(Math.random() * 2); // 1-2 extra increments
    return Math.min(cap, minAmount + inc * steps);
  }
  return minAmount;
}

// ---------------------------------------------------------------------------
// Room lifecycle
// ---------------------------------------------------------------------------
export const POOL_SIZES = [0, 100, 50] as const;

export async function createRoom(opts: {
  mode: RoomMode;
  name: string;
  teamCode: string;
  token: string;
  poolSize?: number;
}): Promise<{ code: string }> {
  await ensurePlayersSeeded();
  if (!TEAM_MAP[opts.teamCode]) throw new AuctionError("Unknown team");
  const name = opts.name.trim().slice(0, 24) || "Owner";
  const poolSize = (POOL_SIZES as readonly number[]).includes(opts.poolSize ?? 0) ? (opts.poolSize ?? 0) : 0;

  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    const existing = await db.select({ id: rooms.id }).from(rooms).where(eq(rooms.code, code));
    if (existing.length) continue;

    const result = await db.transaction(async (tx) => {
      const [room] = await tx
        .insert(rooms)
        .values({ code, mode: opts.mode, status: "lobby", hostToken: opts.token, poolSize })
        .returning();

      await tx.insert(roomTeams).values(
        TEAMS.map((t) => ({
          roomId: room.id,
          teamCode: t.code,
          isAi: t.code !== opts.teamCode,
          participantToken: t.code === opts.teamCode ? opts.token : null,
          participantName: t.code === opts.teamCode ? name : null,
          purse: PURSE_LAKH,
        })),
      );

      if (opts.mode === "ai") {
        await beginAuction(tx, room.id, poolSize);
      }
      return { code };
    });
    return result;
  }
  throw new AuctionError("Could not allocate a room code, please retry", 500);
}

export async function joinRoom(
  code: string,
  opts: { name: string; teamCode: string; token: string },
): Promise<void> {
  if (!TEAM_MAP[opts.teamCode]) throw new AuctionError("Unknown team");
  const name = opts.name.trim().slice(0, 24) || "Owner";

  await db.transaction(async (tx) => {
    const [room] = await tx.select().from(rooms).where(eq(rooms.code, code)).for("update");
    if (!room) throw new AuctionError("Room not found", 404);
    if (room.status !== "lobby") throw new AuctionError("The auction has already started");

    const teams = await tx.select().from(roomTeams).where(eq(roomTeams.roomId, room.id));
    const target = teams.find((t) => t.teamCode === opts.teamCode);
    if (!target) throw new AuctionError("Unknown team");
    if (!target.isAi && target.participantToken !== opts.token) {
      throw new AuctionError("That franchise is already taken");
    }

    // Release any team previously held by this participant.
    const previous = teams.find((t) => t.participantToken === opts.token && t.teamCode !== opts.teamCode);
    if (previous) {
      await tx
        .update(roomTeams)
        .set({ isAi: true, participantToken: null, participantName: null })
        .where(eq(roomTeams.id, previous.id));
    }

    await tx
      .update(roomTeams)
      .set({ isAi: false, participantToken: opts.token, participantName: name })
      .where(eq(roomTeams.id, target.id));
    await tx.update(rooms).set({ updatedAt: new Date() }).where(eq(rooms.id, room.id));
  });
}

export async function startRoom(code: string, token: string): Promise<void> {
  await db.transaction(async (tx) => {
    const [room] = await tx.select().from(rooms).where(eq(rooms.code, code)).for("update");
    if (!room) throw new AuctionError("Room not found", 404);
    if (room.hostToken !== token) throw new AuctionError("Only the host can start the auction", 403);
    if (room.status !== "lobby") return;
    await beginAuction(tx, room.id, room.poolSize);
  });
}

async function beginAuction(tx: Tx, roomId: number, poolSize: number) {
  let all = await tx.select().from(players);
  if (poolSize > 0 && poolSize < all.length) {
    // Smaller pools keep the highest-rated players (ties broken randomly).
    all = shuffle(all)
      .sort((a, b) => b.rating - a.rating)
      .slice(0, poolSize);
  }
  const marquee = shuffle(all.filter((p) => p.rating >= 94));
  const rest = all.filter((p) => p.rating < 94);
  const groups: PlayerRow[][] = [];
  for (const role of ROLE_ORDER) groups.push(shuffle(rest.filter((p) => p.role === role && p.basePrice >= 100)));
  for (const role of ROLE_ORDER) groups.push(shuffle(rest.filter((p) => p.role === role && p.basePrice < 100)));
  const order = [...marquee, ...groups.flat()].map((p) => p.id);

  const teams = await tx.select().from(roomTeams).where(eq(roomTeams.roomId, roomId));
  const { squads } = await loadSquads(tx, roomId);
  const first = all.find((p) => p.id === order[0])!;
  const now = Date.now();
  const caps = computeAiCaps(first, teams, squads, order.length);

  await tx
    .update(rooms)
    .set({
      status: "auction",
      playerOrder: order,
      currentIndex: 0,
      currentBid: null,
      currentBidderTeam: null,
      deadline: new Date(now + INTERMISSION_MS + TIMER_MS),
      nextAiBidAt: Object.keys(caps).length ? new Date(now + INTERMISSION_MS + rand(800, 4000)) : null,
      aiCaps: caps,
      lastResult: null,
      updatedAt: new Date(),
    })
    .where(eq(rooms.id, roomId));
}

// ---------------------------------------------------------------------------
// Tick: resolve expired timers and let the AI bid
// ---------------------------------------------------------------------------
async function getPlayerById(tx: Tx, id: number): Promise<PlayerRow | null> {
  const [p] = await tx.select().from(players).where(eq(players.id, id));
  return p ?? null;
}

async function tick(tx: Tx, room: RoomRow): Promise<RoomRow> {
  if (room.status !== "auction") return room;
  const now = Date.now();
  const deadline = room.deadline ? room.deadline.getTime() : 0;
  const currentId = room.playerOrder[room.currentIndex];
  if (!currentId) {
    await tx.update(rooms).set({ status: "finished", deadline: null }).where(eq(rooms.id, room.id));
    return { ...room, status: "finished", deadline: null };
  }

  // ---- 1. Hammer falls --------------------------------------------------
  if (now >= deadline) {
    const player = await getPlayerById(tx, currentId);
    const soldTo = room.currentBidderTeam;
    const price = room.currentBid;
    await tx.insert(roomPlayers).values({
      roomId: room.id,
      playerId: currentId,
      teamCode: soldTo,
      price: soldTo ? price : null,
    });
    if (soldTo && price) {
      await tx
        .update(roomTeams)
        .set({ purse: sql`${roomTeams.purse} - ${price}` })
        .where(and(eq(roomTeams.roomId, room.id), eq(roomTeams.teamCode, soldTo)));
    }
    const lastResult: LastResult = { playerId: currentId, teamCode: soldTo, price: soldTo ? price : null };

    const nextIndex = room.currentIndex + 1;
    if (nextIndex >= room.playerOrder.length) {
      const patch = {
        status: "finished" as RoomStatus,
        currentIndex: nextIndex,
        currentBid: null,
        currentBidderTeam: null,
        deadline: null,
        nextAiBidAt: null,
        aiCaps: {},
        lastResult,
        updatedAt: new Date(),
      };
      await tx.update(rooms).set(patch).where(eq(rooms.id, room.id));
      return { ...room, ...patch };
    }

    const nextPlayer = await getPlayerById(tx, room.playerOrder[nextIndex]);
    const teams = await tx.select().from(roomTeams).where(eq(roomTeams.roomId, room.id));
    const { squads } = await loadSquads(tx, room.id);
    const caps = nextPlayer
      ? computeAiCaps(nextPlayer, teams, squads, room.playerOrder.length - nextIndex)
      : {};
    const patch = {
      currentIndex: nextIndex,
      currentBid: null,
      currentBidderTeam: null,
      deadline: new Date(now + INTERMISSION_MS + TIMER_MS),
      nextAiBidAt: Object.keys(caps).length ? new Date(now + INTERMISSION_MS + rand(800, 4000)) : null,
      aiCaps: caps,
      lastResult,
      updatedAt: new Date(),
    };
    void player;
    await tx.update(rooms).set(patch).where(eq(rooms.id, room.id));
    return { ...room, ...patch };
  }

  // ---- 2. AI bidding ------------------------------------------------------
  const nextAi = room.nextAiBidAt ? room.nextAiBidAt.getTime() : null;
  if (nextAi !== null && now >= nextAi) {
    const player = await getPlayerById(tx, currentId);
    if (!player) return room;
    const amount = nextBidAmount(room.currentBid, player.basePrice);
    const teams = await tx.select().from(roomTeams).where(eq(roomTeams.roomId, room.id));
    const { squads } = await loadSquads(tx, room.id);

    const candidates = teams.filter((t) => {
      if (!t.isAi || t.teamCode === room.currentBidderTeam) return false;
      const cap = room.aiCaps[t.teamCode];
      if (!cap || cap < amount) return false;
      return canTeamBuy(t, squads[t.teamCode] ?? emptySquad(), player, amount) === null;
    });

    if (!candidates.length) {
      await tx.update(rooms).set({ nextAiBidAt: null }).where(eq(rooms.id, room.id));
      return { ...room, nextAiBidAt: null };
    }

    // Weighted pick – teams with more headroom bid more eagerly.
    const weights = candidates.map((t) => room.aiCaps[t.teamCode] - amount + 50);
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
    let chosen = candidates[0];
    for (let i = 0; i < candidates.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        chosen = candidates[i];
        break;
      }
    }

    const finalAmount = aiBidAmount(amount, Math.min(room.aiCaps[chosen.teamCode], chosen.purse));
    await tx.insert(bids).values({ roomId: room.id, playerId: currentId, teamCode: chosen.teamCode, amount: finalAmount });
    const patch = {
      currentBid: finalAmount,
      currentBidderTeam: chosen.teamCode,
      deadline: new Date(now + TIMER_MS),
      nextAiBidAt: new Date(now + aiDelayAfterBid()),
      updatedAt: new Date(),
    };
    await tx.update(rooms).set(patch).where(eq(rooms.id, room.id));
    return { ...room, ...patch };
  }

  return room;
}

// ---------------------------------------------------------------------------
// Human bid
// ---------------------------------------------------------------------------
export async function placeBid(code: string, token: string, requestedAmount?: number): Promise<void> {
  await db.transaction(async (tx) => {
    const [locked] = await tx.select().from(rooms).where(eq(rooms.code, code)).for("update");
    if (!locked) throw new AuctionError("Room not found", 404);
    const room = await tick(tx, locked);
    if (room.status !== "auction") throw new AuctionError("The auction is not live");

    const now = Date.now();
    if (!room.deadline || now >= room.deadline.getTime()) throw new AuctionError("Too late – the hammer has fallen");

    const [team] = await tx
      .select()
      .from(roomTeams)
      .where(and(eq(roomTeams.roomId, room.id), eq(roomTeams.participantToken, token)));
    if (!team || team.isAi) throw new AuctionError("You are not part of this auction", 403);
    if (team.teamCode === room.currentBidderTeam) throw new AuctionError("You already hold the highest bid");

    const currentId = room.playerOrder[room.currentIndex];
    const player = await getPlayerById(tx, currentId);
    if (!player) throw new AuctionError("No player on the block");

    const minAmount = nextBidAmount(room.currentBid, player.basePrice);
    let amount = minAmount;
    if (requestedAmount !== undefined) {
      if (!Number.isInteger(requestedAmount) || requestedAmount % 5 !== 0) throw new AuctionError("Bids must be in multiples of ₹5 lakh");
      if (requestedAmount < minAmount) throw new AuctionError("Bid is below the minimum next bid");
      if (requestedAmount > minAmount + MAX_JUMP_LAKH) throw new AuctionError("You can jump by at most ₹5 Cr in one bid");
      amount = requestedAmount;
    }
    const { squads } = await loadSquads(tx, room.id);
    const problem = canTeamBuy(team, squads[team.teamCode] ?? emptySquad(), player, amount);
    if (problem) throw new AuctionError(problem);

    await tx.insert(bids).values({ roomId: room.id, playerId: currentId, teamCode: team.teamCode, amount });
    await tx
      .update(rooms)
      .set({
        currentBid: amount,
        currentBidderTeam: team.teamCode,
        deadline: new Date(now + TIMER_MS),
        nextAiBidAt: new Date(now + rand(800, 4500)),
        updatedAt: new Date(),
      })
      .where(eq(rooms.id, room.id));
  });
}

// ---------------------------------------------------------------------------
// Snapshot (ticks first, then reads)
// ---------------------------------------------------------------------------
export async function getRoomSnapshot(code: string, token: string | null): Promise<RoomSnapshot> {
  return db.transaction(async (tx) => {
    const [locked] = await tx.select().from(rooms).where(eq(rooms.code, code)).for("update");
    if (!locked) throw new AuctionError("Room not found", 404);
    const room = await tick(tx, locked);

    const teamRows = await tx
      .select()
      .from(roomTeams)
      .where(eq(roomTeams.roomId, room.id));
    const { squads, sold } = await loadSquads(tx, room.id);

    const currentId = room.status === "auction" ? room.playerOrder[room.currentIndex] : undefined;
    const currentPlayer = currentId ? await getPlayerById(tx, currentId) : null;

    const upcoming: PlayerDTO[] = [];

    const bidRows = currentId
      ? await tx
          .select()
          .from(bids)
          .where(and(eq(bids.roomId, room.id), eq(bids.playerId, currentId)))
          .orderBy(desc(bids.id))
          .limit(12)
      : [];

    let lastResult: RoomSnapshot["lastResult"] = null;
    if (room.lastResult) {
      const p = await getPlayerById(tx, room.lastResult.playerId);
      lastResult = { ...room.lastResult, playerName: p?.name };
    }

    const yourTeamRow = token ? teamRows.find((t) => t.participantToken === token && !t.isAi) : undefined;
    const teamsOrdered = TEAMS.map((t) => teamRows.find((r) => r.teamCode === t.code)).filter((r): r is TeamRow => !!r);

    return {
      code: room.code,
      mode: room.mode,
      status: room.status,
      isHost: !!token && room.hostToken === token,
      yourTeam: yourTeamRow?.teamCode ?? null,
      serverTime: Date.now(),
      deadline: room.deadline ? room.deadline.getTime() : null,
      currentIndex: room.currentIndex,
      totalPlayers: room.playerOrder.length,
      currentPlayer: currentPlayer ? toDTO(currentPlayer) : null,
      currentBid: room.currentBid,
      currentBidderTeam: room.currentBidderTeam,
      nextBid: currentPlayer ? nextBidAmount(room.currentBid, currentPlayer.basePrice) : null,
      lastResult,
      teams: teamsOrdered.map((t) => ({
        code: t.teamCode,
        isAi: t.isAi,
        participantName: t.participantName,
        purse: t.purse,
        squadCount: squads[t.teamCode]?.count ?? 0,
        overseasCount: squads[t.teamCode]?.overseas ?? 0,
        isYou: !!yourTeamRow && yourTeamRow.teamCode === t.teamCode,
        isHost: !!t.participantToken && t.participantToken === room.hostToken,
      })),
      sold,
      recentBids: bidRows.map((b) => ({
        id: b.id,
        playerId: b.playerId,
        teamCode: b.teamCode,
        amount: b.amount,
        createdAt: b.createdAt.getTime(),
      })),
      upcoming,
    };
  });
}
