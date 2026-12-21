// The legal notice never shows an invented provider: only filled-in details, or "Angaben folgen".
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { IMPRINT, imprintComplete } from "../apps/web/lib/imprint"

test("imprint: contact address set; complete only with name and postal address", () => {
  assert.equal(IMPRINT.email, "contact@buergerkompass.com")
  assert.equal(imprintComplete(), Boolean(IMPRINT.name.trim() && IMPRINT.address.length))
  for (const line of [IMPRINT.name, ...IMPRINT.address]) assert.doesNotMatch(line, /\[|\]|TODO|Musterstra/i)
})
