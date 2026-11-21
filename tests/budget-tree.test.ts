// The net budget tree on Steuergeld: wrong here = a wrong "dein Anteil" for everyone.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { HH2027 } from "../packages/domains/budget/src/hh2027"
import { buildBudgetTree, type BudgetNode } from "../packages/domains/budget/src/tree"

const all = (n: BudgetNode): BudgetNode[] => [n, ...(n.children ?? []).flatMap(all)]
const find = (name: string) => buildBudgetTree().groups.flatMap(all).find((n) => n.name.de === name)

test("source data adds up to the city's total (22.35 bn € administrative costs, ±1 %)", () => {
  const costs = HH2027.flatMap(([, abs]) => abs.flatMap(([, pgs]) => pgs.map((p) => p[1]))).reduce((s, x) => s + x, 0)
  assert.ok(Math.abs(costs - 22350) / 22350 < 0.01, `costs ${costs}`)
})

test("every Einzelplan is placed in exactly one group", async () => {
  const { BUDGET_GROUPS } = await import("../packages/domains/budget/src/tree")
  const placed = BUDGET_GROUPS.flatMap((g) => g.epl)
  assert.equal(new Set(placed).size, placed.length)
  assert.deepEqual([...placed].sort(), HH2027.map(([n]) => n).sort())
})

test("net = costs − income, parents are the sum of their children", () => {
  const fire = find("Einsatzdienst und Gefahrenvorbeugung")!
  assert.equal(fire.net, 177.1)
  for (const n of buildBudgetTree().groups.flatMap(all)) {
    assert.ok(n.net > 0, `${n.name.de} must be positive`)
    if (n.children) assert.ok(Math.abs(n.costs - n.children.reduce((s, c) => s + c.costs, 0)) < 0.5, n.name.de)
  }
})

test("surplus items are kept out of the tree; tax revenue is no line at all", () => {
  const { surplus, groups } = buildBudgetTree()
  assert.ok(surplus.some((s) => s.name === "OWi im Straßenverkehr"))
  assert.ok(surplus.some((s) => s.name === "Justizkasse"))
  assert.ok(!surplus.some((s) => s.name === "Steuern und Finanzausgleich"))
  assert.ok(!groups.flatMap(all).some((n) => n.name.de === "OWi im Straßenverkehr"))
})

test("interest sits under pensions and central costs; groups sorted by net", () => {
  const { groups } = buildBudgetTree()
  assert.ok(groups.find((g) => g.id === "zentral")!.children!.some((c) => c.name.de === "Zinsen für Schulden"))
  for (let i = 1; i < groups.length; i++) assert.ok(groups[i - 1]!.net >= groups[i]!.net)
})
