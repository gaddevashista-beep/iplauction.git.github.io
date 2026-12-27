CREATE TABLE "bids" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"player_id" integer NOT NULL,
	"team_code" text NOT NULL,
	"amount" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"is_wicketkeeper" boolean DEFAULT false NOT NULL,
	"is_overseas" boolean DEFAULT false NOT NULL,
	"base_price" integer NOT NULL,
	"rating" integer DEFAULT 50 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "room_players" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"player_id" integer NOT NULL,
	"team_code" text,
	"price" integer,
	"sold_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "room_teams" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_id" integer NOT NULL,
	"team_code" text NOT NULL,
	"is_ai" boolean DEFAULT true NOT NULL,
	"participant_token" text,
	"participant_name" text,
	"purse" integer DEFAULT 12000 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" varchar(8) NOT NULL,
	"mode" text NOT NULL,
	"status" text DEFAULT 'lobby' NOT NULL,
	"host_token" text NOT NULL,
	"pool_size" integer DEFAULT 0 NOT NULL,
	"player_order" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"current_index" integer DEFAULT 0 NOT NULL,
	"current_bid" integer,
	"current_bidder_team" text,
	"deadline" timestamp with time zone,
	"next_ai_bid_at" timestamp with time zone,
	"ai_caps" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"last_result" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rooms_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "bids" ADD CONSTRAINT "bids_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_players" ADD CONSTRAINT "room_players_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_players" ADD CONSTRAINT "room_players_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_teams" ADD CONSTRAINT "room_teams_room_id_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bids_room_idx" ON "bids" USING btree ("room_id");--> statement-breakpoint
CREATE INDEX "room_players_room_idx" ON "room_players" USING btree ("room_id");--> statement-breakpoint
CREATE UNIQUE INDEX "room_teams_room_team_idx" ON "room_teams" USING btree ("room_id","team_code");