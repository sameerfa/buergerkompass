// Tagesquiz counts: one anonymous tally per question (decision 17.12.2026: a share, no points, no ranking).

import { inArray, sql } from "drizzle-orm"
import { db } from "@workspace/db"

import { quizStats } from "./schema"

/** Below this many answers the share says little, so it is not shown. */
export const QUIZ_MIN_ANSWERS = 20

export type QuizShare = { question: string; total: number; pct: number | null }

export function shareOf(total: number, right: number): number | null {
  return total >= QUIZ_MIN_ANSWERS ? Math.round((right / total) * 100) : null
}

/** Counts one answer and returns the share after it. */
export async function countAnswer(question: string, right: boolean): Promise<QuizShare> {
  const [row] = await db()
    .insert(quizStats)
    .values({ question, total: 1, right: right ? 1 : 0 })
    .onConflictDoUpdate({
      target: quizStats.question,
      set: { total: sql`${quizStats.total} + 1`, right: sql`${quizStats.right} + ${right ? 1 : 0}` },
    })
    .returning()
  return { question, total: row!.total, pct: shareOf(row!.total, row!.right) }
}

export async function shares(questions: string[]): Promise<QuizShare[]> {
  if (!questions.length) return []
  const rows = await db().select().from(quizStats).where(inArray(quizStats.question, questions))
  return rows.map((r) => ({ question: r.question, total: r.total, pct: shareOf(r.total, r.right) }))
}
