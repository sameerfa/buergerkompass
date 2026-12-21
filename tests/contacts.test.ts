// "Wen kann ich dazu fragen?" on a matter of a Bezirksversammlung (These 12, Stufe 1).
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { contactsOf, isBezirkOffice, isTrafficOrder, lastSession } from "../packages/domains/decisions/src/contacts"

const row = (o: Partial<Parameters<typeof contactsOf>[0][number]>) => ({
  id: o.id ?? "x",
  number: o.number ?? null,
  title: o.title ?? "",
  kind: o.kind ?? null,
  bezirk: o.bezirk ?? "Hamburg-Nord",
  excerpt: null,
  publishedAt: o.publishedAt ?? null,
  sessions: o.sessions ?? [],
})

test("a reply from the police: the police decides, ask your MPs too", () => {
  const g = [
    row({ id: "a", number: "22-1234", title: "Tempo 30 vor der Grundschule – Antrag der Fraktion X", kind: "Antrag", publishedAt: new Date("2026-09-01"), sessions: ["24.09.2026 · Regionalausschuss Barmbek-Uhlenhorst: beschlossen"] }),
    row({ id: "b", number: "22-1234.1", title: "Tempo 30 vor der Grundschule – Stellungnahme der Polizei Hamburg", kind: "Stellungnahme", publishedAt: new Date("2026-10-14"), sessions: ["12.11.2026 · Regionalausschuss Barmbek-Uhlenhorst: Kenntnis genommen"] }),
  ]
  const c = contactsOf(g, { title: "Tempo 30 vor der Grundschule", status: { de: "Polizei sieht keinen Grund für Tempo 30", en: "x" } })
  assert.equal(c.decides?.who.de, "Polizei Hamburg")
  assert.match(c.decides!.note!.de, /14\. Okt/)
  assert.equal(c.askMps, true)
  assert.equal(c.council?.committee, "Regionalausschuss Barmbek-Uhlenhorst")
  assert.equal(c.council?.last, "2026-11-12")
  assert.equal(c.council?.calendar, "https://bv-hh.de/hamburg-nord/calendar")
  assert.match(c.reference, /^Betrifft: Drucksache 22-1234, Bezirksversammlung Hamburg-Nord\nTempo 30 vor der Grundschule\nStand: Polizei sieht keinen Grund für Tempo 30/)
})

test("a matter of the Bezirk itself: the council, no Bürgerschaft MPs", () => {
  const g = [row({ number: "22-2000", title: "Neue Bänke im Stadtpark – Antrag", kind: "Antrag", publishedAt: new Date("2026-11-01") })]
  const c = contactsOf(g, { title: "Neue Bänke im Stadtpark" })
  assert.match(contactsOf([row({ number: "22-2783.1", title: "Bezirksreform – Info", publishedAt: new Date("2026-12-04") })], { title: "Bezirksreform" }).reference, /^Betrifft: Drucksache 22-2783, /)
  assert.equal(c.decides?.who.de, "Bezirksversammlung Hamburg-Nord")
  assert.equal(c.askMps, false)
  assert.equal(c.council?.last, undefined)
  const amt = contactsOf([...g, row({ number: "22-2000.1", title: "Neue Bänke – Stellungnahme des Bezirksamtes", publishedAt: new Date("2026-12-01") })], { title: "Neue Bänke im Stadtpark" })
  assert.equal(amt.askMps, false)
})

test("a traffic sign asked for, no reply yet: the police orders it, the council can only ask", () => {
  const g = [row({ number: "22-2066", title: "Kurze Beine, kurzer Bremsweg: Tempo 30 im Herzen Winterhudes – Antrag", kind: "Antrag", publishedAt: new Date("2026-09-01") })]
  const c = contactsOf(g, { title: "Tempo 30 im Herzen Winterhudes" })
  assert.equal(c.decides?.who.de, "Polizei Hamburg (Straßenverkehrsbehörde)")
  assert.match(c.decides!.note!.de, /Bezirksversammlung Hamburg-Nord kann sie beantragen/)
  assert.equal(c.askMps, true)
  assert.equal(isTrafficOrder("Neuer Zebrastreifen in der Von-Essen-Straße"), true)
  assert.equal(isTrafficOrder("Kopfsteinpflaster glätten"), false)
})

test("an invitation about Tempo 30 orders no sign: the council decides, not the police", () => {
  // 22-2899 Hamburg-Nord (Dec. 2026): the committee invites the fire brigade to report. Was shown as "Polizei entscheidet".
  const g = [
    row({ id: "a", number: "22-2899", title: "Schnell am Einsatzort, sicher auf der Straße - Was sagt die Feuerwehr zu Tempo 30, Fahrradstraßen und Rettungswegen? Antrag der GRÜNE-Fraktion", kind: "Antrag", publishedAt: new Date("2026-12-02") }),
    row({ id: "b", number: "22-2899.1", title: "Schnell am Einsatzort, sicher auf der Straße - Was sagt die Feuerwehr zu Tempo 30, Fahrradstraßen und Rettungswegen? Beschlussempfehlung des KUM", kind: "Beschlussempfehlung", publishedAt: new Date("2026-12-11") }),
  ]
  const c = contactsOf(g, { title: "Feuerwehr zu Tempo 30 und Rettungswegen hören" })
  assert.equal(c.decides?.who.de, "Bezirksversammlung Hamburg-Nord")
  assert.equal(c.askMps, false)
  assert.equal(isTrafficOrder("Referierendeneinladung: Vorstellung der neuen Richtlinien für Fußgängerüberwege"), false)
  // A question about a crossing asks, it doesn't order.
  assert.equal(contactsOf([row({ number: "22-3001", title: "Zebrastreifen am Mühlenkamp", kind: "Anfrage gem. § 24 BezVG" })], { title: "x" }).askMps, false)
})

test("helpers", () => {
  assert.equal(isBezirkOffice("Bezirksamt"), true)
  assert.equal(isBezirkOffice("Behörde für Verkehr und Mobilitätswende"), false)
  assert.deepEqual(lastSession([row({ sessions: ["01.02.2026 · Hauptausschuss: x", "05.03.2026 · Bezirksversammlung: y"] })]), { date: "2026-03-05", body: "Bezirksversammlung" })
})

test("next meeting: on the agenda first, else the committee that last dealt with it; no closed or cancelled ones", async () => {
  const { nextMeeting } = await import("../packages/domains/decisions/src/contacts")
  const mk = (id: string, date: string, title: string, agenda: string[] = []) => ({ id, bezirk: "Hamburg-Nord", date, time: "18:00", title, place: "Rathaus", agenda, readAt: null })
  const g = [row({ number: "22-2759", title: "Sichere Schulwege – Antrag", sessions: ["12.11.2026 · Regionalausschuss Barmbek-Uhlenhorst-Hohenfelde-Dulsberg: vertagt"] })]
  const ms = [
    mk("a", "2026-12-20", "Sitzung des Hauptausschusses"),
    mk("b", "2027-01-11", "Sitzung des Regionalausschusses Barmbek-Uhlenhorst-Hohenfelde-Dulsberg"),
    mk("c", "2027-01-14", "Sitzung der Bezirksversammlung", ["22-2759.1"]),
    mk("d", "2027-01-05", "Sitzung des Regionalausschusses Barmbek-Uhlenhorst-Hohenfelde-Dulsberg (nichtöffentlich)", ["22-2759"]),
  ]
  const n = nextMeeting(g, ms, "Regionalausschuss Barmbek-Uhlenhorst-Hohenfelde-Dulsberg")!
  assert.equal(n.url, "c")
  assert.equal(n.onAgenda, true)
  assert.equal(n.body, "Bezirksversammlung")
  const n2 = nextMeeting(g, ms.filter((m) => m.id !== "c"), "Regionalausschuss Barmbek-Uhlenhorst-Hohenfelde-Dulsberg")!
  assert.equal(n2.url, "b")
  assert.equal(n2.onAgenda, false)
  assert.equal(n2.body, "Regionalausschuss Barmbek-Uhlenhorst-Hohenfelde-Dulsberg")
  assert.equal(nextMeeting(g, [], null), null)
})
