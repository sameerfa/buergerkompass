// "Add the app to your phone": who sees the bar, and that closing it is respected.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { ASK_AGAIN_MS, installWay, mayAsk } from "../apps/web/lib/install"

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
const base = { standalone: false, hasPrompt: false, userAgent: "", touchPoints: 0 }

test("offered only where installing works, and not inside the installed app", () => {
  assert.equal(installWay({ ...base, hasPrompt: true }), "prompt")
  assert.equal(installWay({ ...base, hasPrompt: true, standalone: true }), null)
  assert.equal(installWay({ ...base, userAgent: IPHONE, touchPoints: 5 }), "ios")
  assert.equal(installWay({ ...base, userAgent: IPHONE.replace(/ Version.*/, " Mobile/15E148 Instagram 300.0"), touchPoints: 5 }), null)
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15"
  assert.equal(installWay({ ...base, userAgent: mac, touchPoints: 5 }), "ios")
  assert.equal(installWay({ ...base, userAgent: mac }), null)
})

test("closed once: asked again after a month; closed twice: never again", () => {
  const now = Date.parse("2026-12-21T20:00:00Z")
  assert.equal(mayAsk(null, now), true)
  assert.equal(mayAsk({ times: 1, at: now }, now + ASK_AGAIN_MS - 1), false)
  assert.equal(mayAsk({ times: 1, at: now }, now + ASK_AGAIN_MS), true)
  assert.equal(mayAsk({ times: 2, at: now }, now + ASK_AGAIN_MS * 20), false)
})
