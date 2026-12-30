# Bürgerkompass

What's happening around your Hamburg address, explained simply. Installable web app (Next.js on Vercel, free plan).
Product, architecture and MVP scope live in the PRD doc (tabs: PRD, MVP, Domain split, Architecture review, Design review).

## Run locally

```sh
pnpm install
cp .env.example apps/web/.env.local   # fill DATABASE_URL at least
pnpm db:migrate                        # creates PostGIS + all tables
pnpm dev                               # http://localhost:3000
```

No city data yet? Open the app once (the first screen visit loads its sources), call the daily tick (`curl -H "Authorization: Bearer $CRON_SECRET" localhost:3000/api/cron/daily`)
or, against a **local** Postgres only, load the fixture for Sievekingdamm 3 (Hamm): `pnpm seed:dev`.

Checks: `pnpm typecheck`, `pnpm test` (parsers for every outside format), `pnpm build`.

## How it works

- **Onboarding**: the address is looked up once (`POST /api/address/resolve`): our own table first, the city's
  address service on a miss, cached after. The phone keeps the result (localStorage); screens only send the point
  rounded to ~100 m plus area keys (ADR-004).
- **Screens** read `GET /api/screens/{projekte,mitreden,steuergeld,parteien}`, cached at Vercel's edge per rounded point.
  The tax estimate runs on the phone; the salary never leaves it.
- **Data** comes in once a day via Vercel Cron → `/api/cron/daily` (ADR-003), and on demand: a screen request whose
  sources are missing or too old refreshes them after the response (`after()`), so a fresh deployment fills itself on
  the first visit. Council papers (bv-hh) refresh when older than an hour. Every source logs its last run in `ops.source_runs`; the screens show "Stand".
- **Drafts** (ADR-006): with `OPENAI_API_KEY`, construction sites and council papers get plain-language drafts at
  ingest, labelled "automatisch zusammengefasst". Never for DIPAS texts (licence) or party positions.

## Legal notice

The names, addresses and phone number in the Impressum and privacy policy live in the database (`ops.imprint`, one row
with id `current`), not in this repo. Without a complete row both pages say "Angaben folgen". To change them, edit that
row in Neon's SQL editor; the site picks it up within about 15 minutes. Never put them in code, a migration, a test or a PR.

## Layout

```
apps/web/                    Next.js app: screens in app/(screens)/, onboarding in app/start/, API in app/api/
packages/shared-kernel/      AreaKey, Scope, Stage, Localized, DetailView (the bottom-sheet contract), ListItem
packages/db/                 Postgres client, migrations (drizzle/), ingest helpers (http, ops)
packages/drafts/             OpenAI plain-language drafts (server-only)
packages/domains/
  area/                      addresses, streets, Bezirk polygons (api.hamburg.de, dl-de/by-2.0)
  projects/                  construction sites + development plans (api.hamburg.de)
  decisions/                 district council papers (bv-hh.de RSS), stored via the OParl Paper shape (oparl.ts)
  participation/             DIPAS surveys + ways to have a say
  funding/                   grants (Transparenzportal, CC0)
  budget/                    2027 draft budget + tax estimate (pure, no DB)
  representation/            MPs (abgeordnetenwatch, CC0) + party positions (editorial)
packages/ui/                 shadcn/ui + mapcn components and theme tokens (globals.css)
fixtures/hamm/               local-dev seed from the prototype
tests/                       parser regression tests
```

Each domain: `schema.ts` (its own Postgres schema), `ingest.ts` (source adapters), `index.ts` (public API, `toListItem`/DetailView).
After changing a schema: `pnpm db:generate`, commit the new file in `packages/db/drizzle/`.

## UI rule: nothing handwritten

Components come from the shadcn CLI, never written by hand:

```sh
cd apps/web && pnpm dlx shadcn@latest add <component>        # shadcn/ui → packages/ui
cd apps/web && pnpm dlx shadcn@latest add @uiarc/<component>  # Arc (uiarc.dev), free tier
```

Map: mapcn (MapLibre + CARTO tiles, no key). Theme tokens (stage colours, action green) live in
`packages/ui/src/styles/globals.css`; use them as `bg-stage-planned-bg text-stage-planned` etc.

## Build order (PRD → MVP)

1. Skeleton ✅ 2. Area ✅ 3. Projekte ✅ 4. Decisions ✅ 5. Mitreden ✅ 6. Steuergeld ✅ 7. Parteien ✅
8. Drafts + freshness ✅ 9. Check against live data (needs the deployed app: the city APIs aren't reachable from the dev sandbox)
