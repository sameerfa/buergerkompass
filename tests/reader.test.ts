// The in-app reader: it only fetches sites we link to ourselves, and opens long texts at the part that matters.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { BEZIRKE } from "@workspace/shared-kernel"
import { HH2027_SOURCE } from "@workspace/budget"

import { PAGE_BREAK, pageOf, pdfParagraphs, readerAllowed, windowOf } from "../apps/web/lib/reader"
import { QUIZ } from "../apps/web/lib/quiz"
import { programmeFor } from "../packages/domains/decisions/src/programmes"
import { PARTIES, TOPIC_ORDER } from "../packages/domains/representation/src/positions"
import { topicSource } from "../packages/domains/representation/src/index"

test("the server never fetches a site we don't link to", () => {
  assert.ok(readerAllowed("https://www.hamburg.de/politik/bezirke"))
  assert.ok(readerAllowed("https://bv-hh.de/altona/documents/12"))
  assert.ok(readerAllowed("https://nord.spd-hamburg.de/programm.pdf#page=3"))
  for (const bad of [
    "http://www.hamburg.de/x", // not https
    "https://evilhamburg.de/x", // only looks alike
    "https://hamburg.de.evil.com/x",
    "https://www.hamburg.de:8443/x", // port
    "https://user:pw@www.hamburg.de/x",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/x",
    "javascript:alert(1)",
    "not a url",
  ]) {
    assert.equal(readerAllowed(bad), false, bad)
  }
})

test("every source the app links to opens in the reader", () => {
  const urls = [
    HH2027_SOURCE.url,
    ...QUIZ.map((q) => q.source.url),
    ...Object.values(PARTIES.programmes).map((p) => p.url),
    ...TOPIC_ORDER.map((k) => topicSource(k).url).filter((u): u is string => Boolean(u)),
    ...["SPD", "CDU", "Grüne", "Linke", "AfD", "FDP", "Volt"].flatMap((p) => BEZIRKE.map((b) => programmeFor(p, b)?.url)).filter((u): u is string => Boolean(u)),
  ]
  for (const u of urls) assert.ok(readerAllowed(u), `not on READER_HOSTS: ${u}`)
})

test("PDF lines become paragraphs; a new one after a sentence", () => {
  assert.equal(pdfParagraphs("Die Bürgerschaft\nmöge beschließen:\nDer Senat wird er-\nsucht, zu prüfen."), "Die Bürgerschaft möge beschließen:\nDer Senat wird ersucht, zu prüfen.")
})

test("a programme opens at its page, the minutes at the Drucksache", () => {
  const pdf = ["Inhalt", "Wohnen: mehr Sozialwohnungen", "Verkehr: Radwege", "TOP 12 Drucksache 23/5967 angenommen"].join(PAGE_BREAK)
  const atPage = windowOf(pdf, { page: pageOf("https://x.de/p.pdf#page=3") })
  assert.equal(atPage.from, 3)
  assert.match(atPage.text, /^## Seite 3\nVerkehr/)
  const atItem = windowOf(pdf, { focus: "23/5967" })
  assert.equal(atItem.from, 4)
  assert.match(atItem.text, /^## Seite 4\nTOP 12/)
  assert.match(windowOf(pdf).text, /^## Seite 1\nInhalt/) // nothing given: from the start
  assert.match(windowOf("Einleitung\nAbschnitt 23/5967 hier", { focus: "23/5967" }).text, /^Abschnitt/)
})
