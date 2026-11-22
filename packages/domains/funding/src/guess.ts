// "Schätz mal": one guessing question a week, built from a real grant. Pure helpers (no DB), so they're testable.

/** ISO week key for a calendar date: "2026-11-21" → "2026-W47". */
export function isoWeek(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
  const day = (d.getUTCDay() + 6) % 7 // Monday = 0
  d.setUTCDate(d.getUTCDate() - day + 3) // Thursday of this week decides the year
  const year = d.getUTCFullYear()
  const firstThursday = new Date(Date.UTC(year, 0, 4, 12))
  firstThursday.setUTCDate(firstThursday.getUTCDate() - ((firstThursday.getUTCDay() + 6) % 7) + 3)
  const week = 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 86_400_000))
  return `${year}-W${String(week).padStart(2, "0")}`
}

/** Small stable hash (FNV-1a), so the same week and Bezirk always get the same question. */
export function seedOf(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Rounds to two significant digits: 12.345 → 12.000, 1.876 → 1.900. */
export function roundNice(n: number): number {
  if (n <= 0) return 0
  const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1)
  return Math.round(n / p) * p
}

/**
 * Three answers in rising order, the real one rounded among them. Where the real one sits
 * (low, middle, high) changes with the seed, so the middle isn't always right.
 */
export function guessOptions(amount: number, seed: number): { options: number[]; answer: number } {
  const patterns = [
    [1, 4, 16],
    [0.25, 1, 4],
    [1 / 16, 1 / 4, 1],
  ] as const
  const answer = seed % 3
  const pattern = patterns[answer]!
  const options = pattern.map((f) => roundNice(amount * f))
  return { options, answer }
}
