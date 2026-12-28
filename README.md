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

1. Import this repository in Vercel with **Root Directory = `./`**
   (the repository root — this is what fixes Vercel's
   "Couldn't find any `pages` or `app` directory" error; the Next.js
   App Router code lives in `src/app/` under the root).
   Framework preset: **Next.js**. Leave the dashboard's install/build
   command overrides **off** — `vercel.json` sets them:
   `env -u npm_config_cache_dir … npm ci` and `… npm run build`.
   (The `env -u` only silences npm 11's harmless
   `Unknown env config "cache-dir"` warning caused by a variable
   Vercel's own build image injects; it changes nothing else.)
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

## Dependency notes

- `package.json` → `overrides` pins the `esbuild` nested under
  `@esbuild-kit/core-utils` (a `drizzle-kit` dependency) to `^0.25.12`.
  The transitive copy it otherwise installs (0.18.x) is flagged by
  `npm audit`; with the override, `npm audit` reports **0 vulnerabilities**.
  Do **not** run `npm audit fix --force` — npm's suggested fix downgrades
  `drizzle-kit` to 0.18.x, which would break the migration workflow.
- `allowScripts` in `package.json` explicitly **denies** `esbuild`'s
  postinstall (`"esbuild": false`, recorded via
  `npm install-scripts deny esbuild`). npm 11.19+/12 warns about — and
  npm 12 blocks — dependency install scripts not covered by
  `allowScripts`. esbuild's script only validates/copies the platform
  binary that already ships in the `@esbuild/<platform>` optional
  dependency, and both esbuild copies in this tree (0.25.12 via
  drizzle-kit, 0.28.2 via tsx) verified working (CLI, JS API,
  `drizzle-kit generate/migrate`) with the script blocked — so it is
  denied rather than approved, keeping install-time code execution at
  zero. If a future dependency genuinely needs its install script,
  approve just that package with `npm install-scripts approve <pkg>`.
- Remaining install-time deprecation notices are expected and cosmetic:
  the latest stable `drizzle-kit` (0.31.x) still depends on the deprecated
  `@esbuild-kit/*` loader packages, and ESLint 9.x is end-of-life
  (`eslint-config-next@16.4.6`'s plugins peer-support ESLint ≤ 9, so
  ESLint is pinned to the latest 9.x maintenance release, 9.39.5).
  Neither affects the production build or runtime.
