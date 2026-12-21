// "Was heißt das für dich?" is on every matter's page (design decision 17.12.2026), not only sometimes.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { DetailView } from "@workspace/shared-kernel"

import { forYouOf } from "../apps/web/lib/for-you"

const view = (o: Partial<DetailView>): DetailView => ({ ref: { domain: "decisions", id: "x" }, kind: { de: "", en: "" }, title: "x", facts: [], sources: [], ...o })

test("a written text with its step's heading", () => {
  const b = forYouOf(view({ forYou: { de: "Direkt ändert sich für dich nichts.", en: "x" }, step: "beratung" }))
  assert.equal(b?.label.de, "Was das für dich heißen würde")
  assert.equal(b?.fallback, false)
})

test("no text: the block is still there, honest and quieter", () => {
  const b = forYouOf(view({ step: "beratung" }))
  assert.ok(b)
  assert.equal(b.fallback, true)
  assert.match(b.text.de, /steht nicht in den Unterlagen/)
  const q = forYouOf(view({ facts: [{ label: { de: "Art", en: "Type" }, value: { de: "Anfrage", en: "Question" } }] }))
  assert.match(q!.text.de, /^Direkt ändert sich für dich nichts/)
  const done = forYouOf(view({ ref: { domain: "projects", id: "bs:1" }, step: "fertig" }))
  assert.equal(done?.label.de, "Was sich für dich geändert hat")
})

test("no block on pages that are not about a matter or a place", () => {
  assert.equal(forYouOf(view({ ref: { domain: "funding", id: "g" } })), null)
  assert.equal(forYouOf(view({ ref: { domain: "representation", id: "mp" } })), null)
})
