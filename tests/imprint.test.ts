// The legal notice shows complete details or "Angaben folgen", never half of them.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { imprintProblem } from "../apps/web/lib/imprint"

const person = (name: string) => ({ name, address: ["Musterweg 1", "20095 Hamburg"] })
const part = { de: "Texte", en: "texts" }

test("imprint: shown only with name, postal address and, for several editors, each one's part", () => {
  const ok = { providers: [person("A"), person("B")], editors: [{ ...person("A"), part }, { ...person("B"), part }], phone: null }
  assert.equal(imprintProblem(ok), null)
  assert.equal(imprintProblem({ ...ok, editors: [person("A")] }), null)

  assert.ok(imprintProblem(undefined))
  assert.ok(imprintProblem({ ...ok, providers: [] }))
  assert.ok(imprintProblem({ ...ok, providers: [person("A"), { name: "B", address: [] }] }))
  assert.ok(imprintProblem({ ...ok, editors: [{ ...person("A"), part }, person("B")] }))
})
