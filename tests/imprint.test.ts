// The legal notice never shows an invented provider: only filled-in details, or "Angaben folgen".
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { IMPRINT, imprintComplete } from "../apps/web/lib/imprint"

test("imprint: contact address set; complete only with name and postal address", () => {
  assert.equal(IMPRINT.email, "buergerkompass@gmail.com")
  assert.equal(imprintComplete(), IMPRINT.providers.every((p) => p.name.trim() && p.address.length))
  for (const p of [...IMPRINT.providers, ...IMPRINT.editors]) for (const line of [p.name, ...p.address]) assert.doesNotMatch(line, /\[|\]|TODO|Musterstra/i)
  // § 18 Abs. 2 MStV: with several responsible people, each one's part must be stated.
  if (IMPRINT.editors.length > 1) for (const e of IMPRINT.editors) assert.ok(e.part.de.trim() && e.part.en.trim())
})
