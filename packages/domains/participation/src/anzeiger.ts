// Amtlicher Anzeiger (Teil II des Hamburgischen Gesetz- und Verordnungsblatts), published twice a week by
// Lütcke & Wulff for the Behörde für Justiz und Verbraucherschutz: the legally binding notices. We read it
// for what the other sources don't have:
//  - "Öffentliche Plandiskussion" (BauGB § 3 Abs. 1): the early public meeting on a plan, with date and place;
//  - land-use plans and plan approvals that are not (yet) on DiPlanBeteiligung or the UVP portal.
// Each issue page has an HTML table of contents; only issues with a relevant notice are read as PDF.
// Text rules (dates, line breaks, umlauts) come from the shared library in shared-kernel/text-rules.

import { deadlineAfter, latestRange, foldGerman, germanDates, joinLines, planKey, timeOf } from "@workspace/shared-kernel/text-rules"

import { bezirkOf, type Hearing, type HearingKind } from "./hearings"

export const ANZEIGER_INDEX = "https://www.luewu.de/amtlicher_anzeiger_hamburg/"

export type Issue = { url: string; label: string }
export type IssueToc = { pdf: string; number: number; year: number; rows: { title: string; page: number }[] }

function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
}

/** Issue pages linked from the overview (newest first). */
export function parseIndex(html: string): Issue[] {
  const out: Issue[] = []
  const seen = new Set<string>()
  for (const m of html.matchAll(/<a href="(https:\/\/www\.luewu\.de\/aanz\/[^"]+)"[^>]*>(?:<span[^>]*>([^<]*)<\/span>)?/g)) {
    if (seen.has(m[1]!)) continue
    seen.add(m[1]!)
    out.push({ url: m[1]!, label: decode(m[2] ?? "").trim() })
  }
  return out
}

/** The issue's PDF and its table of contents. The number and year come from the PDF's file name. */
export function parseIssue(html: string): IssueToc | null {
  const pdf = html.match(/href="(https:\/\/www\.luewu\.de\/wp-content\/uploads\/[^"]*AANZ_HH_(\d{4})-(\d+)\.pdf)"/)
  if (!pdf) return null
  const rows: IssueToc["rows"] = []
  for (const tr of html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const cells = [...tr[1]!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => decode(c[1]!.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim())
    const page = cells.at(-1)?.match(/^Seite\s+(\d+)/)
    const title = cells.length >= 2 ? cells[cells.length - 2]! : ""
    if (page && title) rows.push({ title, page: Number(page[1]) })
  }
  return { pdf: pdf[1]!, year: Number(pdf[2]), number: Number(pdf[3]), rows }
}

/** Table-of-contents titles worth reading: participation on plans and plan approvals. */
export function isRelevant(title: string): boolean {
  if (/Vorprüfung|Erschließungsanlage|Ausschreibung/i.test(title)) return false
  return /Plandiskussion|Beteiligung der Öffentlichkeit|Öffentliche Auslegung|Auslegung (?:des|der|eines|einer)|Veröffentlichung im Internet|Planfeststellung/i.test(title)
}

export function kindOf(title: string): HearingKind {
  if (/Plandiskussion|§\s*3\s*Abs(?:atz|\.)?\s*1\b/i.test(title)) return "plandiskussion"
  if (/Planfeststell/i.test(title)) return "planfeststellung"
  return "auslegung"
}

/** "… des Bebauungsplans Langenhorn 76 „Diekmoor“ sowie …" → "Langenhorn 76 „Diekmoor“". */
export function planNameOf(title: string): string | null {
  const m = title.match(/Bebauungsplan(?:s|es)?(?:[- ]Entwurfs?)?\s+((?:\p{Lu}[\p{L}-]*\s*)+\d+(?:\s*\/\s*(?:\p{Lu}[\p{L}-]*\s*)+\d+)*)(\s*„[^“]+“)?/u)
  return m ? `${m[1]!.trim()}${m[2] ?? ""}`.replace(/\s+/g, " ") : null
}

const squash = (s: string) => foldGerman(s).replace(/[^\p{L}\d]/gu, "")

/**
 * The notice that starts with this table-of-contents title. Notices end with "Amtl. Anz. S. 1540"; page
 * heads and lost hyphens don't matter because we compare letters and digits only.
 */
export function noticeText(pdfText: string, title: string): string | null {
  // "(Amtl. Anz. S. 1912)" inside a notice is a reference to an earlier one, not its end (Anzeiger 83/2026).
  const parts = pdfText.split(/(?<!\(\s*)Amtl\.?\s*Anz\.?\s*S\.?\s*\d+(?!\s*\))/)
  const want = squash(title).slice(0, 60)
  for (const p of parts) {
    const head = squash(p).slice(0, 600)
    const at = head.indexOf(want)
    // The heading sits at the start of a notice; a later mention is a reference, not the notice.
    if (at >= 0 && at < 250) return p
  }
  return null
}

/** Date and time in Hamburg → Date ("2026-12-03", "18:00"). */
export function berlinTime(iso: string, time = "00:00"): Date {
  for (const off of ["+01:00", "+02:00"]) {
    const d = new Date(`${iso}T${time}:00${off}`)
    if (d.toLocaleString("sv-SE", { timeZone: "Europe/Berlin" }).startsWith(`${iso} ${time}`)) return d
  }
  return new Date(`${iso}T${time}:00+01:00`)
}

/**
 * A line of the issue's printed table of contents ("Gewässerschau 2026 im Bezirk Eimsbüttel 1349"): ends with a
 * page number, not with a date. The first notice of an issue starts right after it (Anzeiger 80/2026).
 */
export function isTocLine(line: string): boolean {
  const l = line.trim()
  if (!/\s\d{3,4}$/.test(l)) return false
  return !/(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+\d{4}$|\d{1,2}\.\d{1,2}\.\d{4}$/.test(l)
}

/** One relevant notice → a Hearing; null if the text doesn't give the dates we need (then we show nothing). */
export function readNotice(opts: { issue: IssueToc; issueUrl: string; title: string; page: number; text: string }): Hearing | null {
  const { issue, title, text } = opts
  const t = joinLines(text)
  // Who signed and which Bezirk: never from the issue's table of contents above the first notice.
  const body = joinLines(text.split("\n").filter((l) => !isTocLine(l)).join("\n"))
  const kind = kindOf(title)
  const plan = planNameOf(title) ?? planNameOf(t.slice(0, 400))
  // Signed "Das Bezirksamt Hamburg-Nord"; plans of the Senate are signed by a Behörde (citywide).
  const signer = [...body.matchAll(/Das Bezirksamt\s+([\p{L}-]+)/gu)].at(-1)
  // Senate plans name the Bezirk in the area description: "(Bezirk Hamburg-Mitte, Ortsteile …)".
  // Prefer "(Bezirk X, Ortsteil …)" in the area description over any other mention (a neighbouring Bezirk).
  const B = "(Hamburg-Mitte|Altona|Eimsbüttel|Hamburg-Nord|Wandsbek|Bergedorf|Harburg)"
  const named =
    body.match(new RegExp(`\\(Bezirk\\s+${B}\\b`, "u"))?.[1] ??
    body.match(new RegExp(`\\bBezirk\\s+${B},\\s+Ortsteil`, "u"))?.[1] ??
    body.match(new RegExp(`\\bBezirk\\s+${B}\\b`, "u"))?.[1]
  const bezirk = bezirkOf(signer ? `Bezirksamt ${signer[1]}` : null) ?? bezirkOf(named ? `Bezirksamt ${named}` : null)
  const base = {
    id: `anzeiger:${issue.year}-${issue.number}-${opts.page}-${planKey(plan ?? title).slice(0, 40)}`,
    source: "anzeiger" as const,
    kind,
    title: plan ? plan : title.replace(/\s+gemäß\s+§.*$/, ""),
    about: null,
    responsible: signer ? `Bezirksamt ${signer[1]}` : null,
    link: opts.issueUrl,
    notice: issue.pdf,
    planKey: plan ? planKey(plan) : null,
    bezirk,
    lat: null,
    lon: null,
    bbox: null,
  }

  if (kind === "plandiskussion") {
    const at = t.search(/findet\s+am/i)
    if (at < 0) return null
    const tail = t.slice(at, at + 400)
    const day = germanDates(tail)[0]?.iso
    if (!day) return null
    const time = timeOf(tail) ?? "00:00"
    const place = tail.match(/Uhr,?\s+(?:in|im)\s+(?:der\s+|dem\s+|den\s+)?(.+?),?\s+statt\b/)?.[1]?.trim() ?? null
    const when = berlinTime(day, time)
    return { ...base, startsAt: when, endsAt: berlinTime(day, "23:59"), hearingAt: when, place, objectionUntil: null }
  }

  const range = latestRange(t)
  if (!range) return null
  const until = kind === "planfeststellung" ? deadlineAfter(t, /Einwendungen/i) : null
  return {
    ...base,
    startsAt: berlinTime(range.from),
    endsAt: berlinTime(range.to, "23:59"),
    hearingAt: null,
    place: null,
    objectionUntil: until ? berlinTime(until, "23:59") : null,
  }
}
