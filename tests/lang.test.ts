// Which language the app starts in.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { pickLang } from "../apps/web/lib/pick-lang"

test("the app starts in the phone's language, a choice made in the app wins", () => {
  assert.equal(pickLang(undefined, "en-US,en;q=0.9"), "en")
  assert.equal(pickLang(undefined, "de-DE,de;q=0.9,en;q=0.8"), "de")
  assert.equal(pickLang(undefined, "en-GB;q=0.7,de;q=0.9"), "de")
  assert.equal(pickLang(undefined, "tr-TR,tr;q=0.9"), "en")
  assert.equal(pickLang(undefined, null), "de")
  assert.equal(pickLang("de", "en-US,en;q=0.9"), "de")
})
