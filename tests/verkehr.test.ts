// Roadworks from the police traffic reports (wfs_verkehrsinformation): parsing and wording.
// Examples are real reports, among them the Dorotheenstraße closures Bauweiser does not list.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { baustellenOf } from "../apps/web/lib/baustellen"
import { isBau } from "../apps/web/lib/overview"
import { hamburgDate, isRoadworks, parseMeldung, reportKey, roadworksTexts } from "../packages/domains/projects/src/verkehr"

test("report parts belong to one site", () => {
  assert.equal(reportKey("LMS/r_LMS/1001227_LMS-TH/58.1"), "1001227")
  assert.equal(reportKey("LMS/r_LMS/1001227_LMS-TH/58.2"), "1001227")
  assert.equal(reportKey("LMS/638635.1"), "638635")
  assert.equal(reportKey(undefined), null)
})

test("only construction work, not accidents or 'open again'", () => {
  const works = { status: "BAUSTELLE", art: "ConstructionWorks", description: "Hamburg, Dorotheenstraße\nzwischen Poßmoorweg und Poelchaukamp\nin beiden Richtungen gesperrt, Bauarbeiten, bis 16.10.2026 16:00 Uhr" }
  assert.equal(isRoadworks(works), true)
  assert.equal(isRoadworks({ status: "SCHLECHTE_FAHRBEDINGUNG", art: "Conditions", description: "Hamburg, Dorotheenstraße\nzwischen Poßmoorweg und Poelchaukamp\nin beiden Richtungen wieder offen" }), false)
  assert.equal(isRoadworks({ status: "UNFALL", art: "Accident", description: "Hamburg, Dorotheenstraße\ngesperrt, Unfall, Polizei ist vor Ort" }), false)
  assert.equal(isRoadworks({ status: "WARTUNG", art: "MaintenanceWorks", art_detail: "roadworks", description: "Hamburg, Cäcilienstraße\nzwischen Dorotheenstraße und Sierichstraße\nBaustelle beseitigt" }), false)
  assert.equal(isRoadworks({ status: "WARTUNG", art: "MaintenanceWorks", art_detail: "roadworks", description: "Hamburg, Maria-Louisen-Straße\nFahrbahnverengung, Bauarbeiten" }), true)
})

test("dates are Hamburg days (the service sends UTC without a zone)", () => {
  assert.equal(hamburgDate("2027-01-11T22:59:00"), "2027-01-11")
  assert.equal(hamburgDate("2026-12-31T23:30:00"), "2027-01-01")
  assert.equal(hamburgDate(undefined), null)
})

test("street, direction, section and limits from the report", () => {
  const m = parseMeldung("Hamburg, Dorotheenstraße in Richtung Norden\nzwischen Poelchaukamp und Poßmoorweg\ngesperrt, Bauarbeiten, bis 04.12.2026 17:00 Uhr")
  assert.equal(m.road, "Dorotheenstraße")
  assert.equal(m.direction, "in Richtung Norden")
  assert.equal(m.section, "zwischen Poelchaukamp und Poßmoorweg")
  assert.deepEqual(m.limits, ["gesperrt"])
  const t = roadworksTexts(m)
  assert.equal(t.title.de, "Dorotheenstraße gesperrt")
  assert.equal(t.about.de, "Bauarbeiten zwischen Poelchaukamp und Poßmoorweg (Dorotheenstraße).")
  assert.equal(t.forYou?.de, "Die Straße ist in Richtung Norden gesperrt.")

  const b5 = parseMeldung("B5 Hamburg, Barmbeker Straße\nzwischen Dorotheenstraße und Winterhuder Marktplatz\nin beiden Richtungen Fahrbahn auf einen Fahrstreifen verengt, Bauarbeiten")
  assert.equal(b5.road, "Barmbeker Straße")
  assert.equal(roadworksTexts(b5).title.de, "Barmbeker Straße: Fahrbahn verengt")

  const inward = parseMeldung("Hamburg, Kuehnstraße, stadteinwärts\nzwischen Schöneberger Straße und Jenfelder Allee\ngesperrt, Bauarbeiten, bis voraussichtlich 30.06.2027")
  assert.equal(inward.road, "Kuehnstraße")
  assert.equal(roadworksTexts(inward).forYou?.de, "Die Straße ist stadteinwärts gesperrt.")
})

test("no dates in the texts; jargon in plain words; extra lines kept", () => {
  const m = parseMeldung(
    "Hamburg, Gustav-Adolf-Straße\nzwischen Tratzigerstraße und Rechteck\nhalbseitig gesperrt, Blockabfertigung, vorübergehende Regelung durch provisorische Ampelanlagen, Bauarbeiten, bis voraussichtlich 15.09.2027"
  )
  const t = roadworksTexts(m)
  assert.equal(t.title.de, "Gustav-Adolf-Straße halbseitig gesperrt")
  assert.equal(t.forYou?.de, "Die Straße ist halbseitig gesperrt. Autos fahren abwechselnd an der Baustelle vorbei. Eine Baustellenampel regelt den Verkehr.")
  const oneWay = roadworksTexts(parseMeldung("Hamburg, Haakestraße\nzwischen Thörlstraße und Niemannstraße\ngesperrt, Bauarbeiten, bis voraussichtlich 11.01.2027\nEinbahnstraßenregelung Richtung Westen"))
  assert.equal(oneWay.forYou?.de, "Die Straße ist gesperrt. Einbahnstraßenregelung Richtung Westen.")
  for (const s of [t.title.de, t.about.de, t.forYou!.de, oneWay.forYou!.de]) assert.doesNotMatch(s, /\d{2}\.\d{2}\.\d{4}/)
})

test("a report without a street still gets a title from its section", () => {
  const t = roadworksTexts(parseMeldung("Hamburg\nzwischen Veddeler Damm und Ellerholzdamm\ngesperrt, Bauarbeiten, bis 28.02.2027 23:59 Uhr"))
  assert.equal(t.title.de, "Bauarbeiten zwischen Veddeler Damm und Ellerholzdamm")
})

test("police roadworks count as construction: Baustellen page and home, not 'Wird beraten'", () => {
  const vm = { id: "vm:1032747", view: { ref: { domain: "projects", id: "vm:1032747" }, kind: { de: "", en: "" }, title: "Dorotheenstraße gesperrt", facts: [], sources: [] }, step: "umsetzung", distanceM: 100, scope: "near" } as unknown as ListItem
  assert.equal(isBau(vm), true)
  assert.deepEqual(baustellenOf({ items: [vm], papers: [], nextUp: [], stand: null }).works.map((i) => i.id), ["vm:1032747"])
})
