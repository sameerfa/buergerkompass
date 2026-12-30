# Working on Bürgerkompass

Every change reaches real users on merge, so these rules are what keeps main deployable. They apply
to everyone who works on this repo, by hand or through Claude. Follow them without being asked.
When you add a rule here, keep it generic: name roles (the repo owner), never people.

## Project documents

- **This repo is written for the public.** Anyone can read every file, PR, comment and old version. Deleting something
  later doesn't take it back.
- `docs/projekt/` (index: `docs/projekt/README.md`) holds what explains how the app works: editorial rules, sources,
  who decides what, test sets. Read the ones that touch your change first. Put new ones there through a PR and add
  them to the index. If a document is also in a Claude project, the one in this repo counts.
- These never go into the repo, not in a PR or a commit message either: business model, financing and pricing ideas,
  market and competitor analysis, strategy and hypotheses, cost calculations, internal feedback, and notes from
  conversations with people outside the team. Keep them in the team's private storage.
- Never commit passwords, keys, access data or private contact details.
- Not sure whether something may be public? Leave it out and ask the repo owner first.
- `GLOSSARY.md`: which word means what. Use these words in code, docs and PRs.

## Who decides what

- The repo owner decides architecture. Everyone builds features on top of it, in small PRs that are easy to review.
- One feature per PR, at most 400 changed lines (`size` in CI; tests, fixtures, the lockfile and generated migrations
  don't count). Bigger: split it. Exception: the repo owner sets the label `large-ok`. Agents never set it unless the
  repo owner asks for it on that PR.
- Ask the repo owner before you build, not in the PR: a new package or dependency, a new table, a new outside service,
  a new pattern next to an existing one, or a refactor across several packages.
- Files in `.github/CODEOWNERS` need the repo owner's approval before merge. If a feature needs a change there, put
  that change in its own small PR first.

## AI and security

- Read `docs/threat-model.md` before you add or change an AI step, a site in `READER_HOSTS`, a public API route or
  anything that handles user data. Update it in the same PR.
- Never put user data (address, salary, followed matters, messages) into a prompt.
- Changing a prompt, a check or a test set: follow `.claude/skills/change-ai-texts/SKILL.md`.

## Before you push

- Run `pnpm verify` (typecheck, lint, tests, build). Push only when it passes. If it fails, fix it;
  don't push "to see if CI agrees" and don't skip or weaken a check to make it pass.
- CI runs the same job (`checks`) on every PR and push to main. Nothing deploys (preview or
  production) while it's red.
- GitHub blocks merging while `checks` or `size` is red or the repo owner's approval is missing where it's needed.
  It doesn't look at `deploy`. After every push, wait until `checks` on the PR's latest commit has finished and passed:
  `gh pr checks <number> --watch`, or where GraphQL is unavailable,
  `gh api repos/sameerfa/buergerkompass/commits/<sha>/check-runs --jq '.check_runs[] | select(.name=="checks") | .status + " " + (.conclusion // "")'`
  until it prints `completed success`. Pending is not green.
- Only then merge, or tell the user it's ready to merge. Never merge, or say it's ready, while
  `checks` is pending, failed or missing. If it failed, tell the user what failed in plain words,
  fix it, push, and wait again.
- Never push to main directly. One branch and one PR per change.
- Merge one PR at a time, and wait for `checks` and `deploy` on main to go green after each merge before the next.
  `deploy` waits for Vercel: green on main means the change is live, red means the site still runs the previous version.

## Commit identity

- Commit with an email linked to your GitHub account, best the private one GitHub gives you
  (`<id>+<login>@users.noreply.github.com`, under Settings → Emails).
- Agents keep the git identity their environment sets. Don't set `user.email` to an address found in a
  profile, memory, chat or file, and don't commit in someone's name.
- `checks` fails when GitHub can't match a commit in the PR to an account. Fix the email, rewrite those
  commits on your branch (`git rebase <base> --exec 'git commit --amend --no-edit --reset-author'`) and force-push the branch.

## Things that broke builds before

- No `next/font/google` or anything else that downloads at build time. Fonts live in
  `apps/web/app/fonts` and load with `next/font/local`. Google Fonts failing mid-build killed two
  production deploys.
- The build must work without a database: CI builds with no `DATABASE_URL`. Don't query the DB at
  module load or in static pages.

## Design

- Before changing anything people see, read `docs/DESIGN.md` and follow it. Reuse its building blocks
  (`ScreenHeader`, `ListRow`, `DaysLeft`, `Section` …) and colour tokens; no hex colours in components, no
  rounded cards, no shadows, no orange text.
- `tests/design-system.test.ts` enforces the mechanical part. If it fails, change the component, not the test.
  Changing a rule means changing `docs/DESIGN.md` in the same PR, with the reason, and the repo owner agrees first.

## Database

- Two databases (Neon branches): production uses `main`; every preview deploy uses the shared
  branch `preview`, a copy of production. Previews never read or write the production DB.
- Migrations run on deploy (`packages/db/migrate.mjs`): production when main deploys, previews on the
  `preview` branch (`MIGRATE_PREVIEW=1` on Vercel's preview environment). So a PR's migration is tried
  on `preview` first and reaches production only on merge.
- All PR previews share the `preview` branch, so one PR's migration is visible to the others. If it
  drifts (an abandoned PR's migration, test data), reset it from its parent `main` in Neon.
- Schema changes: edit the Drizzle schema, then `pnpm db:generate` to create the migration. Never
  hand-edit or delete files in `packages/db/drizzle/`.
- Migrations must be additive (new tables, new nullable columns). Renaming or dropping something
  the running app reads needs two releases; ask the repo owner first.
- Changes to ingest/parsing code get extra care: run the matching tests and say in the PR which
  source it touches. Production reruns the new parser on real data right after the merge.

## Tests

- Tests live in `tests/*.test.ts` (node test runner via tsx). Add one when you fix a parser bug or
  change logic that decides what users see, so it can't come back. No tests that only restate the code.
- Changes that decide what users are told (votes, status, dates, amounts): before writing the code, look
  through real stored records for cases where the source's wording means something else than it seems,
  above all the opposite. Add those as tests, from saved real pages rather than rebuilt ones, with the
  expected value taken from the source text.
- A test for a bug must fail without the fix. If the source is ambiguous, show nothing rather than a guess,
  and test that too.
- Say in the PR which real records you checked and what you could not check.
