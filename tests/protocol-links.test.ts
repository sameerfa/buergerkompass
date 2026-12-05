// Finding protocol PDFs on the Bürgerschaft's "Protokolle" page.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { findProtocolLinks, parseProtocolUrl } from "../packages/domains/parliament/src/discover"

test("reads session and date from both file name styles", () => {
  assert.deepEqual(
    parseProtocolUrl("https://www.hamburgische-buergerschaft.de/resource/blob/1242672/763547e2/33-vorl-beschlussprotokoll-25112026-data.pdf"),
    { url: "https://www.hamburgische-buergerschaft.de/resource/blob/1242672/763547e2/33-vorl-beschlussprotokoll-25112026-data.pdf", session: 33, sittingOn: "2026-11-25" }
  )
  assert.equal(parseProtocolUrl("https://x/resource/blob/1/a/32-vorl-beschlussprotokoll-11-11-2026-data.pdf")?.sittingOn, "2026-11-11")
  assert.equal(parseProtocolUrl("https://x/resource/blob/1/a/tagesordnung-data.pdf"), null)
})

test("finds relative links once, newest session first", () => {
  const html = `
    <a href="/resource/blob/1237306/b721/32-vorl-beschlussprotokoll-11-11-2026-data.pdf">32. Sitzung</a>
    <a href="/resource/blob/1242672/7635/33-vorl-beschlussprotokoll-25112026-data.pdf">33. Sitzung</a>
    <a href="/resource/blob/1242672/7635/33-vorl-beschlussprotokoll-25112026-data.pdf">PDF</a>
    <a href="/resource/blob/9/9/sitzungskalender-2027-data.pdf">Kalender</a>`
  assert.deepEqual(findProtocolLinks(html).map((l) => [l.session, l.url.startsWith("https://www.hamburgische-buergerschaft.de/")]), [[33, true], [32, true]])
})
