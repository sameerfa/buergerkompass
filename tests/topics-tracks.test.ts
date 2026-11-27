// Rules that sort papers and projects into topics and tracks. Wrong here = misleading at first glance.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { partiesOf, trackOf } from "../packages/domains/decisions/src/kinds"
import { topicsOf } from "../packages/shared-kernel/src/topics"

test("topics: compounds and typical council titles", () => {
  assert.deepEqual(topicsOf("Bewohnerparken in Winterhude?"), ["verkehr"])
  assert.deepEqual(topicsOf("Mehr Fahrradbügel am Mühlenkamp"), ["verkehr"])
  assert.deepEqual(topicsOf("Spielplatz im Stadtpark erneuern"), ["familie"])
  assert.deepEqual(topicsOf("Neue Straßenbäume Jarrestraße"), ["klima"])
  assert.deepEqual(topicsOf("Förderung der Stadtteilkultur"), ["leben"])
  assert.deepEqual(topicsOf("Bebauungsplan Barmbek-Nord 42"), ["wohnen"])
  assert.deepEqual(topicsOf("Folgeunterkunft für Geflüchtete in Langenhorn"), ["migration"])
  assert.deepEqual(topicsOf("Integrationskurse und Einbürgerung im Bezirk"), ["migration"])
  assert.deepEqual(topicsOf("Mehr Polizeipräsenz am Hansaplatz"), ["sicherheit"])
  assert.deepEqual(topicsOf("Zu wenige Hausarztpraxen in Billstedt"), ["gesundheit"])
})

test("topics: street names and 'Park' vs 'Parken' are not confused", () => {
  assert.ok(!topicsOf("Sitzbänke in der Parkstraße").includes("klima"))
  assert.ok(topicsOf("Neue Bänke im Park").includes("klima"))
  assert.ok(!topicsOf("Anwohnerparken").includes("klima"))
})

test("topics: at most two, empty when nothing fits", () => {
  assert.ok(topicsOf("Schulweg mit Tempo 30 und neuen Bäumen an der Kita").length <= 2)
  assert.deepEqual(topicsOf("Wahl der Schriftführung"), [])
})

test("track from paper type", () => {
  assert.equal(trackOf("Kleine Anfrage nach § 24 BezVG"), "frage")
  assert.equal(trackOf("Große Anfrage"), "frage")
  assert.equal(trackOf("Antwort auf Kleine Anfrage"), "antwort")
  assert.equal(trackOf("Antrag"), "antrag")
  assert.equal(trackOf("Interfraktioneller Antrag"), "antrag")
  assert.equal(trackOf("Beschlussempfehlung"), "empfehlung")
  assert.equal(trackOf("Beschlussvorlage Bezirksamt"), "vorlage")
  assert.equal(trackOf("Mitteilungsvorlage Bezirksamt (öffentlich)"), "info")
  assert.equal(trackOf("Eingabe"), "eingabe")
  assert.equal(trackOf(null), null)
})

test("parties only when named as submitters", () => {
  assert.deepEqual(partiesOf("Antrag der SPD-Fraktion"), ["SPD"])
  assert.deepEqual(partiesOf("Antrag der GRÜNEN Fraktion").sort(), ["Grüne"])
  assert.deepEqual(partiesOf("Antrag der Fraktionen von SPD und CDU").sort(), ["CDU", "SPD"])
  assert.deepEqual(partiesOf("Die SPD fordert seit Jahren mehr Radwege"), [])
})
