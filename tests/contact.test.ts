// Feedback e-mails: right address, subject, and where the person was.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { CONTACT_EMAIL, mailto } from "../apps/web/lib/contact"

test("mailto: address, subject and context below the text", () => {
  const url = mailto("fehler", ["Vorgang: Tempo 30", null, "Bezirk: Hamburg-Nord"])
  assert.ok(url.startsWith(`mailto:${CONTACT_EMAIL}?subject=`))
  const q = new URLSearchParams(url.split("?")[1])
  assert.equal(q.get("subject"), "Bürgerkompass: Fehler gefunden")
  assert.match(q.get("body")!, /^Hallo Bürgerkompass-Team,\n\n\n\n––––\nVorgang: Tempo 30\nBezirk: Hamburg-Nord$/)
  assert.doesNotMatch(new URLSearchParams(mailto("idee").split("?")[1]).get("body")!, /––––/)
})
