// "Gib deine Adresse an" leads to the address field and back; a made-up link must not lead out of the app.
import assert from "node:assert/strict"
import { test } from "node:test"

import { returnTo, startFor } from "../apps/web/lib/return-to"

const back = (path: string) => returnTo(new URL(startFor(path), "https://x.de").search).path

test("comes back to the screen, and to an open sheet", () => {
  assert.equal(back("/parteien"), "/parteien")
  assert.equal(back("/projekte?blatt=decisions%2Fhamburg-nord%2Fx-1"), "/projekte?blatt=decisions%2Fhamburg-nord%2Fx-1")
})

test("without a target, or with one outside the app, it goes home", () => {
  assert.deepEqual(returnTo(""), { path: "/projekte", asked: false })
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/parteien/../x", "javascript:alert(1)", "/start"]) assert.equal(back(bad), "/projekte")
})
