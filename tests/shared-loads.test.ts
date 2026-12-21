// Shared loads between visitors (apps/web/lib/shared-core.ts) and the projects a visitor sees from
// the shared rows (projectsFrom).
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { FRESH_MS, MEMORY_MS, makeShared, type CacheLike } from "../apps/web/lib/shared-core"
import { projectsFrom, type ProjectRow } from "../packages/domains/projects/src/index"

/** A runtime cache in a Map, with tags, like Vercel's. */
function fakeCache() {
  const store = new Map<string, { value: unknown; tags: string[] }>()
  const cache: CacheLike = {
    get: async (k) => store.get(k)?.value ?? null,
    set: async (k, value, o) => void store.set(k, { value, tags: o.tags }),
    expireTag: async (tags) => {
      for (const [k, e] of store) if (e.tags.some((t) => tags.includes(t))) store.delete(k)
    },
  }
  return { cache, store }
}

test("shared loads: one read serves everyone; a failing database serves the last good copy", async () => {
  let t = 1_000_000
  const { cache } = fakeCache()
  const { shared } = makeShared(() => cache, () => t)
  let reads = 0
  const load = async () => (reads++, [{ id: "a", firstSeen: new Date("2026-12-01T10:00:00.000Z") }])

  const first = await shared("k", "projects", load)
  assert.ok(first[0]!.firstSeen instanceof Date, "dates survive the cache")
  await shared("k", "projects", load)
  t += MEMORY_MS + 1 // another instance's view: memory gone, runtime cache still fresh
  await shared("k", "projects", load)
  assert.equal(reads, 1)

  t += FRESH_MS // stale now, and the database is down
  const stale = await shared("k", "projects", async () => {
    throw new Error("database suspended")
  })
  assert.equal(stale[0]!.id, "a")
})

test("shared loads: nothing stored and the database down is an error, not an empty page", async () => {
  const { cache } = fakeCache()
  const { shared } = makeShared(() => cache)
  await assert.rejects(shared("k", "papers", async () => Promise.reject(new Error("down"))))
})

test("shared loads: an import's expire makes the next visitor read fresh", async () => {
  const { cache } = fakeCache()
  const { shared, expire } = makeShared(() => cache)
  let n = 0
  await shared("p", "papers", async () => ++n)
  await expire(["papers"])
  assert.equal(await shared("p", "papers", async () => ++n), 2)
  // Other tags stay.
  await shared("q", "projects", async () => "x")
  await expire(["papers"])
  assert.equal(await shared("q", "projects", async () => "y"), "x")
})

const row = (id: string, o: Partial<ProjectRow> = {}): ProjectRow =>
  ({
    id,
    source: "baustelle",
    stage: "underway",
    title: id,
    org: null,
    startsOn: null,
    endsOn: null,
    link: null,
    bezirk: "Hamburg-Mitte",
    lat: 53.56,
    lon: 10.04,
    props: {},
    textHash: null,
    short: null,
    about: null,
    forYou: null,
    more: null,
    pageAt: null,
    reviewed: false,
    firstSeen: new Date(),
    lastSeen: new Date(),
    goneAt: null,
    ...o,
  }) as ProjectRow

test("projects from the shared rows: near by PostGIS distance, the Bezirk, or the city", () => {
  const rows = [row("near-other-bezirk", { bezirk: "Hamburg-Nord" }), row("far-own-bezirk"), row("far-other", { bezirk: "Altona" }), row("new-no-distance")]
  // Distances as PostGIS gives them (to the nearest edge of an area); the newest item has none yet.
  const dist = new Map([
    ["near-other-bezirk", 400],
    ["far-own-bezirk", 4000],
    ["far-other", 9000],
  ])
  const at = { lat: 53.56, lon: 10.04, bezirk: "Hamburg-Mitte" }
  const ids = (scope: "near" | "bezirk" | "city", exact = true) => projectsFrom(rows, { ...at, scope, exact }, dist).items.map((i) => i.id)
  assert.deepEqual(ids("bezirk"), ["near-other-bezirk", "far-own-bezirk", "new-no-distance"])
  assert.deepEqual(ids("near"), ["near-other-bezirk"])
  assert.deepEqual(ids("city"), ["near-other-bezirk", "far-own-bezirk", "far-other", "new-no-distance"])
  // Only a Bezirk picked: nothing is near, "near" falls back to the Bezirk, and no distances are shown.
  assert.deepEqual(ids("near", false), ["far-own-bezirk", "new-no-distance"])
  assert.equal(projectsFrom(rows, { ...at, scope: "bezirk", exact: false }, dist).items[0]?.distanceM, undefined)
})
