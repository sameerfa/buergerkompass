# Working on Bürgerkompass

Every change reaches real users on merge, so these rules are what keeps main deployable. They apply
to everyone who works on this repo, by hand or through Claude. Follow them without being asked.
When you add a rule here, keep it generic: name roles (the repo owner), never people.

## Before you push

- Run `pnpm verify` (typecheck, lint, tests, build). Push only when it passes. If it fails, fix it;
  don't push "to see if CI agrees" and don't skip or weaken a check to make it pass.
- CI runs the same job (`checks`). A PR can't merge into main until it's green, and nothing deploys
  (preview or production) while it's red. If a PR is red, tell the user what failed in plain words
  and fix it before asking them to merge.
- Never push to main directly. One branch and one PR per change.
- If you merge PRs yourself: one at a time, and wait for the previous merge's checks on main to go
  green before the next one.

## Things that broke builds before

- No `next/font/google` or anything else that downloads at build time. Fonts live in
  `apps/web/app/fonts` and load with `next/font/local`. Google Fonts failing mid-build killed two
  production deploys.
- The build must work without a database: CI builds with no `DATABASE_URL`. Don't query the DB at
  module load or in static pages.

## Database

- Preview deploys share the production database. Migrations run only when main deploys
  (`packages/db/migrate.mjs`), so a PR never changes the live schema.
- Schema changes: edit the Drizzle schema, then `pnpm db:generate` to create the migration. Never
  hand-edit or delete files in `packages/db/drizzle/`.
- Migrations must be additive (new tables, new nullable columns). Renaming or dropping something
  the running app reads needs two releases; ask the repo owner first.
- Preview code still writes to the production DB through the background refresh. Changes to
  ingest/parsing code get extra care: run the matching tests and say in the PR which source it touches.

## Tests

- Tests live in `tests/*.test.ts` (node test runner via tsx). Add one when you fix a parser bug or
  change logic that decides what users see, so it can't come back. No tests that only restate the code.
