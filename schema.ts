import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  varchar,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type PlayerRole = "BATTER" | "ALL_ROUNDER" | "BOWLER";
export type RoomMode = "ai" | "friends";
export type RoomStatus = "lobby" | "auction" | "finished";

export type LastResult = {
  playerId: number;
  teamCode: string | null;
  price: number | null;
} | null;

// Master list of players available in the auction. Prices are stored in lakh.
export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").$type<PlayerRole>().notNull(),
  isWicketkeeper: boolean("is_wicketkeeper").notNull().default(false),
  isOverseas: boolean("is_overseas").notNull().default(false),
  basePrice: integer("base_price").notNull(), // lakh
  rating: integer("rating").notNull().default(50),
  sortOrder: integer("sort_order").notNull().default(0),
});

// An auction room (both "play with AI" and "play with friends" use rooms).
export const rooms = pgTable("rooms", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 8 }).notNull().unique(),
  mode: text("mode").$type<RoomMode>().notNull(),
  status: text("status").$type<RoomStatus>().notNull().default("lobby"),
  hostToken: text("host_token").notNull(),
  poolSize: integer("pool_size").notNull().default(0), // 0 => full player list
  playerOrder: jsonb("player_order").$type<number[]>().notNull().default([]),
  currentIndex: integer("current_index").notNull().default(0),
  currentBid: integer("current_bid"), // lakh, null => no bids yet
  currentBidderTeam: text("current_bidder_team"),
  deadline: timestamp("deadline", { withTimezone: true }),
  nextAiBidAt: timestamp("next_ai_bid_at", { withTimezone: true }),
  aiCaps: jsonb("ai_caps").$type<Record<string, number>>().notNull().default({}),
  lastResult: jsonb("last_result").$type<LastResult>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// The 10 franchises inside a room. Unclaimed franchises are controlled by AI.
export const roomTeams = pgTable(
  "room_teams",
  {
    id: serial("id").primaryKey(),
    roomId: integer("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    teamCode: text("team_code").notNull(),
    isAi: boolean("is_ai").notNull().default(true),
    participantToken: text("participant_token"),
    participantName: text("participant_name"),
    purse: integer("purse").notNull().default(12000), // 120 crore in lakh
  },
  (t) => [uniqueIndex("room_teams_room_team_idx").on(t.roomId, t.teamCode)],
);

// Outcome of every player that has gone under the hammer in a room.
export const roomPlayers = pgTable(
  "room_players",
  {
    id: serial("id").primaryKey(),
    roomId: integer("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    playerId: integer("player_id")
      .notNull()
      .references(() => players.id),
    teamCode: text("team_code"), // null => unsold
    price: integer("price"), // lakh
    soldAt: timestamp("sold_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("room_players_room_idx").on(t.roomId)],
);

// Bid log, used for the live bid feed.
export const bids = pgTable(
  "bids",
  {
    id: serial("id").primaryKey(),
    roomId: integer("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    playerId: integer("player_id").notNull(),
    teamCode: text("team_code").notNull(),
    amount: integer("amount").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("bids_room_idx").on(t.roomId)],
);
