// When a screen waits for bv-hh and when it refreshes in the background (ensureFresh).
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { FRESH_MS, feedId, feedsDue, type FeedKey } from "../packages/domains/decisions/src/ingest"

const now = Date.parse("2026-12-21T12:00:00Z")
const ago = (ms: number) => new Date(now - ms)
const MIN = 60 * 1000

test("never-loaded feeds are fetched on the request, old ones only in the background", () => {
  const street: FeedKey = { kind: "street", value: "Sievekingdamm" }
  const quarter: FeedKey = { kind: "quarter", value: "Hamm" }
  const bezirk: FeedKey = { kind: "bezirk", value: "Hamburg-Mitte" }
  const runs = [
    { id: feedId(quarter), lastOkAt: ago(FRESH_MS + MIN), lastRunAt: ago(FRESH_MS + MIN) },
    { id: feedId(bezirk), lastOkAt: ago(10 * MIN), lastRunAt: ago(10 * MIN) },
  ]
  assert.deepEqual(feedsDue([street, quarter, bezirk], runs, now), { missing: [street], old: [quarter] })
})

test("a feed tried in the last 5 minutes is not tried again, even if it never loaded", () => {
  const street: FeedKey = { kind: "street", value: "Kaputtstraße" }
  const runs = [{ id: feedId(street), lastOkAt: null, lastRunAt: ago(2 * MIN) }]
  assert.deepEqual(feedsDue([street], runs, now), { missing: [], old: [] })
})
