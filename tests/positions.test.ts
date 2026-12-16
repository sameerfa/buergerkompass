import { test } from "node:test"
import assert from "node:assert/strict"

import { PARTIES, pointHref, pointRef, TOPIC_ORDER } from "../packages/domains/representation/src/positions"

test("every party has at least one point per topic, each with a page or chapter", () => {
  for (const topic of TOPIC_ORDER) {
    for (const party of PARTIES.order) {
      const pos = PARTIES.topics[topic][party]
      assert.ok(pos.points.length > 0, `${topic}/${party} has no points`)
      for (const x of pos.points) {
        assert.ok((x.page ?? 0) > 0 || Boolean(x.chapter), `${topic}/${party}: no page or chapter`)
        assert.ok(x.de.length > 10 && x.en.length > 10, `${topic}/${party}: missing text`)
        assert.ok(x.de.length <= 220, `${topic}/${party}: point too long for a card`)
      }
    }
  }
})

test("pages link into the PDF where it can open at a page", () => {
  assert.equal(pointHref("spd", { de: "", en: "", page: 12 }), `${PARTIES.programmes.spd.url}#page=12`)
  assert.equal(pointHref("linke", { de: "", en: "", page: 3 }), PARTIES.programmes.linke.url)
  assert.equal(pointHref("afd", { de: "", en: "", chapter: "2" }), PARTIES.programmes.afd.url)
  assert.deepEqual(pointRef({ de: "", en: "", page: 12 }), { de: "S. 12", en: "p. 12" })
  assert.deepEqual(pointRef({ de: "", en: "", chapter: "5.8" }), { de: "Kap. 5.8", en: "ch. 5.8" })
})
