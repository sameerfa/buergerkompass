// Result sentences from the Bürgerschaft's "vorläufiges Beschlussprotokoll" (wording as in session 33, 25.11.2026).
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { factionList, parseOutcome } from "../packages/domains/parliament/src/outcome"

test("unanimous", () => {
  const o = parseOutcome("einstimmig angenommen")
  assert.equal(o.kind, "angenommen")
  assert.equal(o.unanimous, true)
  assert.deepEqual([o.yes, o.no, o.abstain], [[], [], []])
  assert.equal(o.understood, true)
})

test("unanimous with an abstention", () => {
  const o = parseOutcome("einstimmig bei Enthaltung der Linken angenommen")
  assert.equal(o.kind, "angenommen")
  assert.deepEqual(o.abstain, ["linke"])
  assert.equal(o.understood, true)
})

test("majority with yes and no lists, across PDF line breaks", () => {
  const o = parseOutcome("mehrheitlich mit den Stimmen der SPD,\nGRÜNEN und Linken gegen die Stimmen\nder CDU und AfD angenommen")
  assert.equal(o.kind, "angenommen")
  assert.deepEqual(o.yes, ["spd", "gruene", "linke"])
  assert.deepEqual(o.no, ["cdu", "afd"])
  assert.equal(o.understood, true)
})

test("rejected, with abstention", () => {
  const o = parseOutcome("mehrheitlich mit den Stimmen der SPD, GRÜNEN, CDU und Linken gegen die Stimmen der AfD abgelehnt")
  assert.equal(o.kind, "abgelehnt")
  // Rejected: the majority voted against the motion
  assert.deepEqual(o.yes, ["afd"])
  assert.deepEqual(o.no, ["spd", "gruene", "cdu", "linke"])
  const p = parseOutcome("mehrheitlich mit den Stimmen der SPD und GRÜNEN gegen die Stimmen der AfD bei Enthaltung der CDU und Linken abgelehnt")
  assert.deepEqual(p.no, ["spd", "gruene"])
  assert.deepEqual(p.abstain, ["cdu", "linke"])
  assert.equal(p.understood, true)
})

test("referral names the committee, joining a hyphenated line break", () => {
  const o = parseOutcome("überwiesen an den Haushalts-\nausschuss")
  assert.equal(o.kind, "ueberwiesen")
  assert.equal(o.committee, "Haushaltsausschuss")
})

test("other fixed results", () => {
  assert.equal(parseOutcome("Kenntnisnahme").kind, "kenntnis")
  assert.equal(parseOutcome("nicht behandelt wegen Zeitablaufs").kind, "nicht_behandelt")
  assert.equal(parseOutcome("debattiert").kind, "debattiert")
  assert.equal(parseOutcome("nicht gewählt").kind, "nicht_gewaehlt")
  assert.equal(parseOutcome("gewählt").kind, "gewaehlt")
})

test("roll call and amendments are flagged", () => {
  const o = parseOutcome("in namentlicher Abstimmung mehrheitlich mit den Stimmen der SPD und GRÜNEN gegen die Stimmen der CDU und AfD angenommen")
  assert.equal(o.rollCall, true)
  assert.deepEqual(o.yes, ["spd", "gruene"])
  assert.equal(parseOutcome("mit Änderungen und Ergänzungen aus Drs. 23/6075 einstimmig angenommen").amended, true)
})

test("unknown parts are not half-read", () => {
  assert.equal(parseOutcome("mehrheitlich mit den Stimmen der SPD und der Abgeordneten Müller angenommen").understood, false)
  assert.equal(parseOutcome("vertagt auf Antrag").understood, false)
  assert.equal(factionList("der SPD, Volt und CDU"), null)
})

test("more fixed results seen in sessions 29 and 32", () => {
  assert.equal(parseOutcome("zurückgenommen").kind, "zurueckgenommen")
  assert.equal(parseOutcome("Besprechung beantragt").kind, "besprechung")
  const e = parseOutcome("mehrheitlich mit den Stimmen der SPD und GRÜNEN gegen die Stimmen der CDU, Linken und AfD dem Senat Entlastung erteilt")
  assert.equal(e.kind, "entlastet")
  assert.deepEqual(e.no, ["cdu", "linke", "afd"])
  assert.equal(parseOutcome("Zustandekommen der Volkspetition einstimmig beschlossen").kind, "angenommen")
})

test("a single member named in a vote list", () => {
  const o = parseOutcome("mehrheitlich mit den Stimmen der SPD, GRÜNEN, CDU und AfD gegen die Stimmen der Linken und des Abg. Risch abgelehnt")
  assert.deepEqual(o.yes, ["linke", "abg:Risch"]) // rejected: the named minority voted for it
  assert.equal(o.understood, true)
})
