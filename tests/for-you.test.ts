// "Was heißt das für dich?" only where there is something to say (decision 23.12.2026).
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { DetailView } from "@workspace/shared-kernel"

import { forYouOf } from "../apps/web/lib/for-you"

const view = (o: Partial<DetailView>): DetailView => ({ ref: { domain: "decisions", id: "x" }, kind: { de: "", en: "" }, title: "x", facts: [], sources: [], ...o })
const text = (de: string) => ({ de, en: "x" })

test("a written text with its step's heading", () => {
  const b = forYouOf(view({ forYou: text("Auf der Straße gäbe es weniger Parkplätze."), step: "beratung" }))
  assert.equal(b?.label.de, "Was das für dich heißen würde")
})

test("nothing to say: no block, also for drafts that only say that nothing changes", () => {
  assert.equal(forYouOf(view({ step: "beratung" })), null)
  assert.equal(forYouOf(view({ step: "fragen", forYou: text("Direkt ändert sich für dich nichts. Die Antwort soll in spätere Entscheidungen einfließen.") })), null)
  assert.equal(forYouOf(view({ ref: { domain: "projects", id: "bs:1" }, step: "fertig" })), null)
})

test("no block on pages that are not about a matter or a place", () => {
  assert.equal(forYouOf(view({ ref: { domain: "funding", id: "g" }, forYou: text("Etwas.") })), null)
})
