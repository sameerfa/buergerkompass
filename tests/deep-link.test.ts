// A reloaded or shared ?blatt= / ?quelle= link names exactly what was open, so it can be reopened.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { Ref } from "@workspace/shared-kernel"

import { decodeOpened, encodeOpened, openedIn } from "../apps/web/lib/deep-link"

test("every kind of item survives the address bar", () => {
  const refs: Ref[] = [
    { domain: "decisions", id: "https://bv-hh.de/hamburg-nord/documents/parkplatzsuche-in-eppendorf-erleichtern" },
    { domain: "decisions", id: "https://ris.example.org/vo020.asp?VOLFDNR=42" }, // not bv-hh: kept whole
    { domain: "parliament", id: "23/5967" },
    { domain: "parliament", id: "protocol:https://www.hamburgische-buergerschaft.de/x/33-data.pdf|23/5967" },
    { domain: "projects", id: "bp:Eppendorf 21" },
    { domain: "participation", id: "volk:70" },
  ]
  for (const ref of refs) {
    const q = new URLSearchParams({ blatt: encodeOpened(ref) }).toString()
    assert.deepEqual(openedIn(`?${q}`), { kind: "blatt", ref }, ref.id)
  }
  assert.equal(encodeOpened(refs[0]!), "decisions/hamburg-nord/parkplatzsuche-in-eppendorf-erleichtern")
  const link = "https://www.spd-hamburg.de/programm.pdf#page=12"
  assert.deepEqual(openedIn(`?${new URLSearchParams({ quelle: encodeOpened(link) })}`), { kind: "quelle", url: link })
})

test("anything else opens nothing", () => {
  for (const v of [null, "", "decisions", "nope/1", "link/javascript:alert(1)", "link/http://x.de", "decisions/Hamburg Nord/x", "decisions/a/b/c"]) {
    assert.equal(decodeOpened("blatt", v), null, String(v))
  }
})
