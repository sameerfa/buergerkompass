# Bürgerkompass

What's happening around your Hamburg address, explained simply. Installable web app (Next.js on Vercel).
Product, architecture and MVP scope live in the PRD doc (tabs: PRD, MVP, Domain split, Architecture review, Design review).

## Run

```sh
pnpm install
pnpm dev        # http://localhost:3000
pnpm build && pnpm typecheck
```

Node ≥ 20, pnpm 9 (`corepack enable` picks the version from `package.json`).

## Layout

```
apps/web/                 Next.js app (App Router), PWA manifest, screens under app/(screens)/
packages/shared-kernel/   AreaKey, Scope, Stage, SourceRef, Localized, Ref, DetailView (the bottom-sheet contract)
packages/ui/              shadcn/ui components + theme tokens (globals.css)
```

Domain packages (area, projects, funding, budget, decisions, participation, representation) get added as each build step lands.

## UI rule: nothing handwritten

Components come from the shadcn CLI, never written by hand:

```sh
cd apps/web && pnpm dlx shadcn@latest add <component>       # shadcn/ui, lands in packages/ui
cd apps/web && pnpm dlx shadcn@latest add @uiarc/<component> # Arc (uiarc.dev), free tier
```

Map: mapcn (MapLibre, shadcn-style). Theme tokens (stage colours, action green) live in `packages/ui/src/styles/globals.css`; components use them as `bg-stage-planned-bg text-stage-planned` etc.

## Build order (PRD → MVP)

1. Skeleton ✅ 2. Area 3. Projekte 4. Decisions 5. Mitreden 6. Steuergeld 7. Parteien 8. Drafts + freshness 9. Check
