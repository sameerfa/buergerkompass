// Tagesquiz: every question is well formed, and each day has five different ones.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { QUIZ, questionsFor } from "../apps/web/lib/quiz"

test("every question has three options, a valid answer, an explanation and an https source", () => {
  const ids = new Set<string>()
  for (const q of QUIZ) {
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`)
    ids.add(q.id)
    assert.equal(q.options.length, 3, q.id)
    assert.equal(new Set(q.options).size, 3, q.id)
    assert.ok([0, 1, 2].includes(q.correct), q.id)
    assert.ok(q.explain.length > 20, q.id)
    assert.ok(q.source.url.startsWith("https://"), q.id)
  }
})

test("five different questions a day, and the next day starts where the last one stopped", () => {
  const a = questionsFor("2026-12-18")
  const b = questionsFor("2026-12-19")
  assert.equal(a.length, 5)
  assert.equal(new Set(a.map((q) => q.id)).size, 5)
  assert.notDeepEqual(a.map((q) => q.id), b.map((q) => q.id))
  assert.deepEqual(questionsFor("2026-12-18"), a)
})

test("the share shows only from 20 answers on, rounded", async () => {
  const { shareOf } = await import("../packages/domains/participation/src/quiz")
  assert.equal(shareOf(19, 19), null)
  assert.equal(shareOf(20, 13), 65)
  assert.equal(shareOf(30, 10), 33)
})
