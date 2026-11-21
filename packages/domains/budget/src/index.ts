// Budget domain: the 2027 draft budget split and a rough personal tax estimate.
// Pure functions, no database, no network: the salary never leaves the phone (runs in a client component).
import type { Localized } from "@workspace/shared-kernel"

export type BudgetArea = { key: string; name: Localized; bn: number; examples?: Localized }

/**
 * Senate draft budget 2027/28 (press release 24.06.2026), "Kosten 2027" per department, € bn.
 * Total Gesamtaufwand 2027: 23.661 bn; "Alles andere" is the calculated remainder.
 * Social affairs is "über 3,9 Mrd." and counted as 3.9.
 */
export const TOTAL_2027_BN = 23.661
const NAMED: BudgetArea[] = [
  { key: "schule", name: { de: "Schule, Familie, Berufsbildung", en: "Schools, family, vocational training" }, bn: 6.36 },
  { key: "soziales", name: { de: "Soziales", en: "Social affairs" }, bn: 3.9 },
  { key: "inneres", name: { de: "Inneres und Sport (Polizei, Feuerwehr)", en: "Interior and sport (police, fire service)" }, bn: 1.936 },
  { key: "wissenschaft", name: { de: "Wissenschaft, Forschung, Gleichstellung", en: "Science, research, equality" }, bn: 1.744 },
  { key: "verkehr", name: { de: "Verkehr und Mobilitätswende", en: "Transport" }, bn: 1.042 },
  { key: "justiz", name: { de: "Justiz und Verbraucherschutz", en: "Justice and consumer protection" }, bn: 0.871 },
  { key: "stadtentwicklung", name: { de: "Stadtentwicklung und Wohnen", en: "Urban development and housing" }, bn: 0.711 },
  { key: "wirtschaft", name: { de: "Wirtschaft, Arbeit, Innovation", en: "Economy, labour, innovation" }, bn: 0.55 },
  { key: "kultur", name: { de: "Kultur und Medien", en: "Culture and media" }, bn: 0.504 },
  { key: "umwelt", name: { de: "Umwelt, Klima, Energie", en: "Environment, climate, energy" }, bn: 0.403 },
]
const REST_BN = Math.round((TOTAL_2027_BN - NAMED.reduce((s, a) => s + a.bn, 0)) * 1000) / 1000

export const BUDGET_2027: BudgetArea[] = [
  ...NAMED.slice(0, 1),
  { key: "rest", name: { de: "Alles andere (Bezirke, Finanzen, Gesundheit …)", en: "Everything else (districts, finance, health …)" }, bn: REST_BN },
  ...NAMED.slice(1),
]

export const BUDGET_SOURCE = {
  label: { de: "Quelle: Haushaltsentwurf 2027 des Senats.", en: "Source: Senate draft budget 2027." } as Localized,
  url: "https://www.hamburg.de/politik-und-verwaltung/behoerden/finanzbehoerde/aktuelles/senat-beschliesst-haushaltsentwurf-2027-2028-1190658",
}

/** Income tax, tariff 2025 (§ 32a EStG), single assessment. */
export function incomeTax(zvE: number): { tax: number; zone: 0 | 1 | 2 | 3 | 4; k?: number } {
  const z = Math.floor(zvE)
  if (z <= 12096) return { tax: 0, zone: 0 }
  if (z <= 17443) {
    const y = (z - 12096) / 10000
    return { tax: Math.floor((932.3 * y + 1400) * y), zone: 1, k: y }
  }
  if (z <= 68480) {
    const k = (z - 17443) / 10000
    return { tax: Math.floor((176.64 * k + 2397) * k + 1015.13), zone: 2, k }
  }
  if (z <= 277825) return { tax: Math.floor(0.42 * z - 10911.92), zone: 3 }
  return { tax: Math.floor(0.45 * z - 19246.67), zone: 4 }
}

export const SOCIAL_RATE = 0.205
export const LUMP_SUMS = 1230 + 36
/** Hamburg is state and municipality: 42.5 % state share + 15 % municipal share of income tax. */
export const HAMBURG_SHARE = 0.575

export type TaxEstimate = {
  gross: number
  social: number
  zvE: number
  tax: number
  zone: 0 | 1 | 2 | 3 | 4
  k?: number
  hamburg: number
  perMonth: number
  byArea: { key: string; name: Localized; amount: number; share: number }[]
}

export function estimate(gross: number): TaxEstimate {
  const g = Math.max(0, gross)
  const social = g * SOCIAL_RATE
  const zvE = Math.max(0, g - social - LUMP_SUMS)
  const { tax, zone, k } = incomeTax(zvE)
  const hamburg = tax * HAMBURG_SHARE
  return {
    gross: g,
    social,
    zvE,
    tax,
    zone,
    k,
    hamburg,
    perMonth: hamburg / 12,
    byArea: BUDGET_2027.map((a) => ({ key: a.key, name: a.name, amount: (hamburg * a.bn) / TOTAL_2027_BN, share: a.bn / TOTAL_2027_BN })),
  }
}

/** "45.000", "45.000,50", "45000", "45,000.50" → 45000 (cents dropped). */
export function parseSalary(raw: string): number {
  let t = String(raw).replace(/[^0-9.,]/g, "")
  const dm = t.match(/[.,](\d{1,2})$/)
  if (dm) t = t.slice(0, t.length - dm[0].length)
  const n = parseInt(t.replace(/[.,]/g, ""), 10)
  return Number.isFinite(n) ? n : 0
}

export const CALC_ROUGH: Localized[] = [
  { de: "Sozialabgaben pauschal mit 20,5 %. In echt gibt es Beitragsbemessungsgrenzen und je Kasse leicht andere Sätze.", en: "Social contributions as a flat 20.5%. In reality there are contribution ceilings and slightly different rates per insurer." },
  { de: "Ohne Solidaritätszuschlag (bei normalem Einkommen ohnehin 0 €) und ohne Kirchensteuer.", en: "Without solidarity surcharge (zero for normal incomes anyway) and without church tax." },
  { de: "Hamburg zahlt in den Finanzkraftausgleich der Länder ein und behält real etwas weniger als 57,5 %.", en: "Hamburg pays into the equalisation between states and really keeps a bit less than 57.5%." },
  { de: "Der Haushalt wird aus allen Einnahmen bezahlt, nicht nur aus Einkommensteuer. Wir verteilen deinen Anteil so, wie der ganze Haushalt verteilt ist.", en: "The budget is paid from all revenue, not just income tax. We split your share the way the whole budget is split." },
  { de: "Steuertarif 2025, Haushalt 2027 (Entwurf). Sobald der Tarif 2027 feststeht, wird das angeglichen.", en: "Tax tariff 2025, budget 2027 (draft). Updated once the 2027 tariff is final." },
]

export { buildBudgetTree, BUDGET_GROUPS, type BudgetNode, type SurplusItem } from "./tree"
export { HH2027, HH2027_SOURCE, INTEREST_2027 } from "./hh2027"
