# IPL Mega Auction

Play an IPL mega auction solo against 9 AI franchises, or with friends in a
private room (share a 6-character code; AI fills any unclaimed teams).

- 10 franchises, ₹120 crore purse each (12,000 lakh)
- 15-second hammer, reset on every valid bid
- Randomized auction order, squad/overseas limits, purse checks enforced
  server-side in transactions (no negative purse, no duplicate purchases)
- "Real-time" via 1-second polling of the room state endpoint, which also
  advances AI bids and the hammer — no WebSocket server needed, so it runs
  on Vercel serverless functions + hosted Postgres.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS 4 · Drizzle ORM · PostgreSQL (`pg`)

## Folder structure

```
src/
  app/
    layout.tsx          # root layout + nav
    globals.css
    page.tsx            # home
    play/ai/page.tsx
    play/friends/page.tsx
    room/[code]/page.tsx
    api/
      health/route.ts   # GET  DB liveness check -> {ok:true}
      players/route.ts  # GET  master player list (seeds on first call)
      rooms/
        route.ts        # POST create room
        [code]/
          state/route.ts  # GET  room snapshot (+ advances auction/AI)
          bid/route.ts    # POST place a bid
          join/route.ts   # POST claim a franchise in the lobby
          start/route.ts  # POST host starts the auction
  components/
    JoinByCode.tsx  SetupForm.tsx  TeamBadge.tsx  TeamPicker.tsx
    room/           # RoomClient, Lobby, AuctionBoard, Results, SquadList, TimerRing
  lib/              # auction.ts (game engine), constants.ts, players-data.ts, api.ts, identity.ts
  db/               # index.ts (lazy pg pool + drizzle), schema.ts
drizzle/            # generated SQL migrations (committed)
drizzle.config.ts   # reads DATABASE_URL from env
```

## Local development

```bash
npm install
cp .env.example .env.local   # then set DATABASE_URL (see below)
npm run db:migrate           # or: npm run db:push  (dev shortcut)
npm run dev                  # http://localhost:3000  (players seed themselves
                             #  on the first /api/players or room creation)
```

DB checks: `npm run typecheck`, `npm run lint`, `npm run build`.

## Database (hosted Postgres)

Create one free Postgres database — e.g. [Neon](https://neon.tech),
[Supabase](https://supabase.com), or Vercel Postgres/Neon storage — then:

1. Copy its connection string into `DATABASE_URL` (`.env.local` locally,
   Vercel env vars in production). Keep the provider's `?sslmode=require`
   if present; the app also auto-enables SSL for cloud hosts in production.
2. Initialize the schema **once** (from your machine or CI, with the same
   `DATABASE_URL` exported):

   ```bash
   npm run db:migrate     # applies drizzle/*.sql — preferred for production
   # or, for quick local prototyping only:
   npm run db:push
   ```

3. No manual player seeding is needed: the 215-player master list
   (`src/lib/players-data.ts`) is inserted automatically the first time the
   players endpoint / room creation touches an empty `players` table.

Tables: `players`, `rooms`, `room_teams`, `room_players`, `bids`
(see `src/db/schema.ts`).

## Deploying on Vercel

1. Import this repository in Vercel (root directory = repo root).
   Framework preset: **Next.js** (auto-detected; see `vercel.json`).
   Install command `npm install`, build command `npm run build`.
2. Add the environment variable **`DATABASE_URL`** (Settings → Environment
   Variables) for Production (and Preview if you want preview rooms to work,
   pointing at a preview/dev database — never share the production DB with
   untrusted previews if you care about its contents).
3. Create the database + run `npm run db:migrate` against your production
   `DATABASE_URL` **before** sharing the production URL (step 2 above).
   The build itself does **not** need a live database.
4. Deploy. Verify `GET /api/health` returns `{"ok":true}`, then open the
   site and play **Play with AI** — a room is created and the auction runs.

> Preview deployments without `DATABASE_URL` still build and render the
> static pages; room/bid APIs return a clear 500 until the variable is set.
