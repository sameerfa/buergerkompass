// "Schätz mal" (Verstehen): one guessing question a week, about money or about politics. Pure, so it can be tested.
import { isoWeek, roundNice, seedOf } from "@workspace/funding/guess"
import { TOPICS, type ListItem, type TopicKey } from "@workspace/shared-kernel"

/** A real grant from the Bezirksamt: how much was it? */
export type GrantGuess = { kind: "grant"; week: string; item: ListItem; amount: number; year: number | null; options: number[]; answer: number }
/** How many motions on one topic the Bezirksversammlung saw in the last 12 months. */
export type MotionsGuess = { kind: "motions"; week: string; topic: TopicKey; bezirk: string; amount: number; options: number[]; answer: number }
export type Guess = GrantGuess | MotionsGuess

/** A topic needs at least this many motions, so the three answers stay apart. */
export const MOTIONS_MIN = 8

/** Three counts in rising order, the real one (rounded) among them; where it sits changes with the seed. */
export function countOptions(n: number, seed: number): { options: number[]; answer: number } {
  const patterns = [
    [1, 2, 4],
    [0.5, 1, 2],
    [0.25, 0.5, 1],
  ] as const
  const answer = seed % 3
  return { options: patterns[answer]!.map((f) => Math.max(1, roundNice(n * f))), answer }
}

/** One topic with enough motions, the same for everyone in the Bezirk that week. */
export function motionsGuess(counts: Partial<Record<TopicKey, number>>, bezirk: string, today: string): MotionsGuess | null {
  const week = isoWeek(today)
  const topics = TOPICS.filter((t) => (counts[t] ?? 0) >= MOTIONS_MIN)
  if (!topics.length) return null
  const seed = seedOf(`${week}:${bezirk}:motions`)
  const topic = topics[seed % topics.length]!
  const amount = counts[topic]!
  return { kind: "motions", week, topic, bezirk, amount, ...countOptions(amount, seed) }
}

/** Not only money (feedback 21.12.2026): odd weeks a grant, even weeks motions, the other one when a week has no data. */
export function pickGuess(week: string, grant: GrantGuess | null, motions: MotionsGuess | null): Guess | null {
  const odd = Number(week.split("-W")[1]) % 2 === 1
  return odd ? (grant ?? motions) : (motions ?? grant)
}
