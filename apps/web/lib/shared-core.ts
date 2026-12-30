// Shared loads between visitors (pure, no server imports, so it can be tested). Wired to Vercel's
// runtime cache in lib/server/shared.ts.

export type SharedTag = "projects" | "papers" | "parliament" | "meetings" | "matters" | "streets" | "kinds" | "imprint"

/** The part of a runtime cache this needs (Vercel's getCache() has it). */
export type CacheLike = {
  get(key: string): Promise<unknown>
  set(key: string, value: unknown, opts: { ttl: number; tags: string[] }): Promise<void>
  expireTag(tags: string[]): Promise<void>
}

export const MEMORY_MS = 60 * 1000
export const FRESH_MS = 15 * 60 * 1000
const KEEP_S = 24 * 3600 + FRESH_MS / 1000

type Entry = { at: number; json: string }
type Held = { at: number; value: unknown; tag: SharedTag }

/** Timestamps come back from the database as Date; JSON makes them strings, this makes them Dates again. */
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/
export function revive(json: string): unknown {
  return JSON.parse(json, (_k, v) => (typeof v === "string" && ISO_TIME.test(v) ? new Date(v) : v))
}

/**
 * Two layers: this instance's memory for a minute, then the runtime cache (one per region, shared by
 * all instances) for a quarter of an hour. Only after both does a load reach the database.
 * Entries are kept a day longer than they are fresh: if a reload fails (database asleep, suspended or
 * down), the last good copy is served, so a missing database costs freshness, not the page.
 */
export function makeShared(cache: () => CacheLike | null, now: () => number = Date.now) {
  const memory = new Map<string, Held>()
  const loading = new Map<string, Promise<unknown>>()

  async function read(key: string): Promise<Entry | null> {
    try {
      const v = (await cache()?.get(key)) as Entry | null | undefined
      return v && typeof v.at === "number" && typeof v.json === "string" ? v : null
    } catch {
      return null
    }
  }

  async function write(key: string, tag: SharedTag, entry: Entry): Promise<void> {
    try {
      await cache()?.set(key, entry, { ttl: KEEP_S, tags: [tag] })
    } catch (e) {
      // Too big (2 MB per item) or the cache is paused: the memory layer still holds it.
      console.error(`[shared] ${key}:`, e instanceof Error ? e.message : e)
    }
  }

  async function shared<T>(key: string, tag: SharedTag, load: () => Promise<T>): Promise<T> {
    const t = now()
    const held = memory.get(key)
    if (held && t - held.at < MEMORY_MS) return held.value as T
    const pending = loading.get(key)
    if (pending) return pending as Promise<T>
    const run = (async () => {
      const stored = await read(key)
      if (stored && t - stored.at < FRESH_MS) {
        const value = revive(stored.json) as T
        memory.set(key, { at: t, value, tag })
        return value
      }
      try {
        const json = JSON.stringify(await load())
        const value = revive(json) as T
        memory.set(key, { at: now(), value, tag })
        await write(key, tag, { at: now(), json })
        return value
      } catch (e) {
        const stale = stored ? (revive(stored.json) as T) : held ? (held.value as T) : undefined
        if (stale === undefined) throw e
        console.error(`[shared] ${key}: load failed, serving the last good copy:`, e instanceof Error ? e.message : e)
        memory.set(key, { at: t, value: stale, tag })
        return stale
      }
    })()
    loading.set(key, run)
    try {
      return await run
    } finally {
      loading.delete(key)
    }
  }

  /** After an import changed data: the next visitor loads it fresh, on every instance (this one at once, others within a minute). */
  async function expire(tags: SharedTag[]): Promise<void> {
    for (const [k, h] of memory) if (tags.includes(h.tag)) memory.delete(k)
    try {
      await cache()?.expireTag(tags)
    } catch (e) {
      console.error("[shared] expire:", e instanceof Error ? e.message : e)
    }
  }

  return { shared, expire }
}
