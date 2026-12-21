// Bürgerschaft decisions as the app shows them (session 33 protocol + two papers from ParlDok).
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { pdfText, readPaperText } from "../packages/domains/parliament/src/drucksache"
import { scopeFor } from "../packages/domains/parliament/src/places"
import { readProtocol, type ResultRow } from "../packages/domains/parliament/src/protocol"
import { ownersOf, toDecisionItem, type DecisionIn, type PaperIn } from "../packages/domains/parliament/src/view"

const P33 = "https://www.hamburgische-buergerschaft.de/x/33-vorl-beschlussprotokoll-25112026-data.pdf"
let rows33: ResultRow[] | null = null
async function decision(drs: string, paper: PaperIn = null): Promise<DecisionIn> {
  rows33 ??= await readProtocol(new Uint8Array(readFileSync("tests/fixtures/parliament/33-2026-11-25.pdf")))
  return {
    drucksache: drs,
    rows: rows33.filter((r) => r.drucksache === drs).map((r) => ({ ...r, protocolId: P33, session: 33, sittingOn: "2026-11-25" })),
    paper,
    reports: [],
  }
}
const me = { bezirk: "Hamburg-Nord", stadtteil: "Winterhude" }
const chips = (i: ReturnType<typeof toDecisionItem>, part = 0) => i.view.votes!.parts[part]!.votes.map((v) => `${v.name}:${v.vote ?? "-"}`).join(" ")

test("adopted motion: votes per faction in seat order, step and status", async () => {
  const i = toDecisionItem(await decision("23/5967"), me)
  assert.equal(i.step, "entschieden")
  assert.equal(chips(i), "SPD:y CDU:n GRÜNE:y Linke:y AfD:n")
  assert.equal(i.view.votes!.result.de, "Angenommen · Antrag von SPD und GRÜNE")
  assert.equal(i.view.status!.label.de, "Beschlossen")
  assert.match(i.sub.de, /^Bürgerschaft · Beschlossen · Nov\. 2026$/)
  assert.equal(i.scope, "city") // no places drafted yet: Hamburg-wide
})

test("rejected motion: the submitter voted for it, nothing changes", async () => {
  const i = toDecisionItem(await decision("23/5380"), me)
  assert.equal(chips(i), "SPD:n CDU:y GRÜNE:n Linke:n AfD:y")
  assert.match(i.view.next!.de, /ändert sich nichts/)
  assert.equal(i.view.forYou, undefined)
})

test("split vote: two parts, never the protocol's Ziffer labels", async () => {
  const pdf = readPaperText(await pdfText(new Uint8Array(readFileSync("tests/fixtures/parliament/drs-23-5974.pdf"))))
  const paper: PaperIn = {
    kind: pdf.kind, date: pdf.date, factions: pdf.factions, short: null, about: null, forYou: null, next: null,
    parts: [{ label: "Ziffer 1c", text: { de: "Die Bahnsanierung notfalls verschieben", en: "Postpone if needed" } }],
    places: ["Rahlstedt", "Tonndorf"], reviewed: false,
  }
  const i = toDecisionItem(await decision("23/5974", paper), me)
  assert.equal(i.view.votes!.parts.length, 2)
  assert.equal(i.view.votes!.parts[0]!.label, undefined) // no plain words drafted: the UI says "Teil 1"
  assert.equal(i.view.votes!.parts[1]!.label!.de, "Die Bahnsanierung notfalls verschieben")
  assert.equal(chips(i, 0), "SPD:y CDU:y GRÜNE:y Linke:a AfD:y") // unanimous, Linke abstained
  assert.equal(chips(i, 1), "SPD:y CDU:n GRÜNE:y Linke:a AfD:y")
  assert.equal(i.scope, "city") // Wandsbek, not the user's Bezirk
  assert.equal(toDecisionItem(await decision("23/5974", paper), { bezirk: "Wandsbek", stadtteil: "Rahlstedt" }).scope, "near")
  assert.equal(i.view.timeline!.at(-1)!.label.de, "Umsetzung durch den Senat")
})

test("a Senate report closes the loop", async () => {
  const d = await decision("23/5967")
  d.reports = [{ drucksache: "23/7000", sittingOn: "2027-12-15" }]
  const i = toDecisionItem(d, me)
  assert.equal(i.view.timeline!.at(-1)!.label.de, "Der Senat hat berichtet")
  // Filed → the motion, Decided → the minutes, reported → the Senate's paper.
  assert.deepEqual(
    i.view.timeline!.map((s) => [s.label.de, s.source?.id]),
    [["Eingebracht", "23/5967"], ["Entschieden", `protocol:${P33}|23/5967`], ["Der Senat hat berichtet", "23/7000"]]
  )
  assert.match(i.view.next!.de, /berichtet/)
})

test("owners and places", () => {
  assert.deepEqual(ownersOf("Antrag der SPD- und GRÜNEN Fraktion"), ["spd", "gruene"])
  assert.deepEqual(ownersOf("Antrag der Fraktion Die Linke"), ["linke"])
  assert.deepEqual(ownersOf("Senatsantrag"), [])
  assert.equal(scopeFor(["Winterhude"], me), "near")
  assert.equal(scopeFor(["Barmbek-Nord"], me), "bezirk")
  assert.equal(scopeFor(["Hamburg-Nord"], me), "bezirk")
  assert.equal(scopeFor([], me), "city")
})

test("badge from the data: request to the Senate, law, amendment, rejected, in committee", async () => {
  const { badgeOf } = await import("../packages/domains/parliament/src/view")
  assert.equal(badgeOf("angenommen", "Freiflächen auf Kampnagel erhalten und weiterentwickeln", "Der Senat wird ersucht,\n1. …").de, "Beschlossen: Bitte an den Senat")
  assert.equal(badgeOf("angenommen", "Drittes Gesetz zur Änderung des Zweitwohnungsteuergesetzes", null).de, "Gesetz beschlossen")
  assert.equal(badgeOf("angenommen", "Änderungsantrag zum Senatsentwurf des dritten Gesetzes", null).de, "Änderung beschlossen")
  assert.equal(badgeOf("angenommen", "Gesetzliche Grundlagen schaffen", "Der Senat wird ersucht").de, "Beschlossen: Bitte an den Senat")
  assert.equal(badgeOf("abgelehnt", "Plan B für die Köhlbrandquerung", "Der Senat wird ersucht").de, "Abgelehnt")
  assert.equal(badgeOf("ueberwiesen", "Soziale Gruppenarbeit stärken", null).de, "Im Ausschuss")
})
