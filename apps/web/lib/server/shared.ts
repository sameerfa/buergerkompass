import "server-only"

import { getCache } from "@vercel/functions"
import { streetMatcher, streetPoints } from "@workspace/area"
import type { Share } from "@workspace/decisions"
import { loadDecisions } from "@workspace/parliament"
import { projectRows } from "@workspace/projects"

import { makeShared, type CacheLike, type SharedTag } from "@/lib/shared-core"

export type { SharedTag } from "@/lib/shared-core"

/**
 * Data every visitor of a Bezirk (or the whole city) shares, read once (see lib/shared-core.ts):
 * memory for a minute, Vercel's runtime cache for 15 minutes, the last good copy for a day if the
 * database fails. Imports that change data drop the matching tag (expireShared).
 */
const { shared, expire } = makeShared(() => {
  try {
    return getCache({ namespace: "bk-shared" }) as unknown as CacheLike
  } catch {
    return null
  }
})

export { shared }
export const expireShared = (tags: SharedTag[]) => expire(tags)

// The shared loads themselves: each one the same for every visitor, so one read serves them all.


/** All project items city-wide (a few hundred rows); each visitor's distances are worked out in memory. */
export const sharedProjectRows = () => shared("projects:rows", "projects", projectRows)

/** The Bürgerschaft decisions of the last year, city-wide. */
export const sharedDecisions = () => shared("parliament:decisions", "parliament", loadDecisions)

/** The street matcher for map pins, built once per copy of the register this instance holds. */
const matchers = new WeakMap<object, ReturnType<typeof streetMatcher>>()
export async function sharedStreetIndex(): Promise<ReturnType<typeof streetMatcher>> {
  const rows = await shared("area:street-points", "streets", streetPoints)
  let m = matchers.get(rows)
  if (!m) {
    m = streetMatcher(rows)
    matchers.set(rows, m)
  }
  return m
}

/** What the bv-hh papers use to share a Bezirk's papers, matters, meetings and type labels. */
export const papersShare: Share = {
  get: (key, tag, load) => shared(key, tag, load),
  expire: (tags) => expireShared(tags),
}
