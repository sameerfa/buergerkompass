// The whole 2027 draft budget as a tree you can open: Bereich → Einzelplan → Aufgabenbereich → Produktgruppe.
// Everything is NET ("aus Steuern bezahlt"): costs minus fees, refunds and other income of the same group.
// Pure, no DB: the share per person is computed on the phone.
import type { Localized } from "@workspace/shared-kernel"

import { HH2027, INTEREST_2027, type EplRow } from "./hh2027"

export type BudgetNode = {
  id: string
  name: Localized
  /** Mio. € */
  costs: number
  /** Mio. €: fees, refunds (e.g. from the federal government) and other income */
  income: number
  /** Mio. €: costs − income, what taxes pay */
  net: number
  children: BudgetNode[] | null
}

export type SurplusItem = { name: string; area: Localized; costs: number; income: number }

/** The city's general revenue is what pays for everything else, so it's not a line in the tree. */
const REVENUE = new Set(["Steuern und Finanzausgleich", "Sonstige zentrale Erträge"])
/** Below this (Mio. €) a group counts as "nothing from taxes" and is left out. */
const MIN = 0.05

/** Plain-language top level: one or more Einzelpläne each. Order doesn't matter, the tree sorts by net. */
export const BUDGET_GROUPS: { key: string; name: Localized; epl: string[]; interest?: boolean }[] = [
  { key: "schule", name: { de: "Schule, Kita und Familie", en: "Schools, daycare and families" }, epl: ["Behörde für Schule, Familie und Berufsbildung"] },
  { key: "soziales", name: { de: "Soziales und Gesundheit", en: "Social affairs and health" }, epl: ["Behörde für Gesundheit, Soziales und Integration"] },
  { key: "zentral", name: { de: "Pensionen, Zinsen und zentrale Kosten", en: "Pensions, interest and central costs" }, epl: ["Allgemeine Finanzwirtschaft"], interest: true },
  { key: "inneres", name: { de: "Polizei, Feuerwehr und Sport", en: "Police, fire service and sport" }, epl: ["Behörde für Inneres und Sport"] },
  { key: "wissenschaft", name: { de: "Hochschulen und Forschung", en: "Universities and research" }, epl: ["Behörde für Wissenschaft, Forschung und Gleichstellung"] },
  { key: "verkehr", name: { de: "Verkehr", en: "Transport" }, epl: ["Behörde für Verkehr und Mobilitätswende"] },
  { key: "justiz", name: { de: "Justiz", en: "Justice" }, epl: ["Behörde für Justiz und Verbraucherschutz"] },
  { key: "wohnen", name: { de: "Wohnen und Stadtentwicklung", en: "Housing and urban development" }, epl: ["Behörde für Stadtentwicklung und Wohnen"] },
  { key: "kultur", name: { de: "Kultur", en: "Culture" }, epl: ["Behörde für Kultur und Medien (BKM)"] },
  { key: "finanzen", name: { de: "Finanzämter und Verwaltung", en: "Tax offices and administration" }, epl: ["Behörde für Finanzen und Bezirke"] },
  { key: "wirtschaft", name: { de: "Wirtschaft, Hafen und Arbeit", en: "Economy, port and jobs" }, epl: ["Behörde für Wirtschaft, Arbeit und Innovation"] },
  {
    key: "bezirke",
    name: { de: "Die 7 Bezirksämter", en: "The 7 district offices" },
    epl: ["Bezirksamt Hamburg-Mitte", "Bezirksamt Altona", "Bezirksamt Eimsbüttel", "Bezirksamt Hamburg-Nord", "Bezirksamt Wandsbek", "Bezirksamt Bergedorf", "Bezirksamt Harburg"],
  },
  { key: "umwelt", name: { de: "Umwelt und Klima", en: "Environment and climate" }, epl: ["Behörde für Umwelt, Klima, Energie und Agrarwirtschaft"] },
  {
    key: "parlament",
    name: { de: "Parlament, Senat und Kontrolle", en: "Parliament, senate and oversight" },
    epl: ["Bürgerschaft", "Verfassungsgericht", "Rechnungshof", "Der Hamburgische Beauftragte für Datenschutz und Informationsfreiheit", "Senat und Personalamt"],
  },
]

const same = (s: string): Localized => ({ de: s, en: s })
const round1 = (n: number) => Math.round(n * 10) / 10
const byNet = (a: BudgetNode, b: BudgetNode) => b.net - a.net

function branch(id: string, name: Localized, children: BudgetNode[]): BudgetNode {
  const costs = round1(children.reduce((s, c) => s + c.costs, 0))
  const income = round1(children.reduce((s, c) => s + c.income, 0))
  return { id, name, costs, income, net: round1(costs - income), children: children.sort(byNet) }
}

function leaf(id: string, name: string, costs: number, income: number): BudgetNode {
  return { id, name: same(name), costs, income, net: round1(costs - income), children: null }
}

/**
 * Builds the net tree. Groups whose income exceeds their costs (fines, court fees…) go to `surplus`
 * instead: they don't count towards anyone's share, and a negative bar would only confuse.
 */
export function buildBudgetTree(data: EplRow[] = HH2027, interest = INTEREST_2027): { groups: BudgetNode[]; surplus: SurplusItem[]; totalNet: number } {
  const byName = new Map(data.map(([name, abs]) => [name, abs]))
  const surplus: SurplusItem[] = []

  const groups = BUDGET_GROUPS.map((g) => {
    const epls = g.epl.map((eplName) => {
      const areas = (byName.get(eplName) ?? []).map(([abName, pgs]) => {
        const leaves: BudgetNode[] = []
        for (const [pgName, costs, income] of pgs) {
          if (REVENUE.has(pgName)) continue
          const net = costs - income
          if (net < -MIN) surplus.push({ name: pgName, area: g.name, costs, income })
          else if (net > MIN) leaves.push(leaf(`${g.key}/${eplName}/${abName}/${pgName}`, pgName, costs, income))
        }
        return branch(`${g.key}/${eplName}/${abName}`, same(abName), leaves)
      })
      return branch(`${g.key}/${eplName}`, same(eplName.replace(/^Behörde für /, "")), areas.filter((a) => a.net > MIN))
    })
    // One Einzelplan in a group: skip that level, it would only repeat the group's name.
    let children = epls.length === 1 ? (epls[0]!.children ?? []) : epls
    if (g.interest) children = [leaf(`${g.key}/zinsen`, "Zinsen für Schulden", interest, 0), ...children]
    return branch(g.key, g.name, children)
  }).sort(byNet)

  surplus.sort((a, b) => b.income - b.costs - (a.income - a.costs))
  return { groups, surplus, totalNet: round1(groups.reduce((s, g) => s + g.net, 0)) }
}
