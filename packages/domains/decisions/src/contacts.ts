// "Wen kann ich dazu fragen?" for a matter of a Bezirksversammlung (These 12, Stufe 1).
// Who decides comes from the papers (a reply names the authority); the council and its last meeting from
// the sessions bv-hh lists for each paper. Your Bürgerschaft MPs only when a state authority decides.

import { bezirkSlug, formatDate, type ContactBlock, type Localized } from "@workspace/shared-kernel"

import { replierOf, rootOf, type VorgangRow } from "./vorgang"

type Row = VorgangRow & { sessions?: string[] | null }

/** "12.11.2026 · Regionalausschuss Barmbek-Uhlenhorst: …" → date and body. The newest across the papers. */
export function lastSession(rows: Row[]): { date: string; body: string } | null {
  let best: { date: string; body: string } | null = null
  for (const r of rows) {
    for (const s of r.sessions ?? []) {
      const m = s.match(/^(\d{2})\.(\d{2})\.(\d{4}) · (.+?):/)
      if (!m) continue
      const date = `${m[3]}-${m[2]}-${m[1]}`
      if (!best || date > best.date) best = { date, body: m[4]!.trim() }
    }
  }
  return best
}

/** Offices of the Bezirk itself decide within the Bezirk; anything else (police, state authorities, Senate) is a state matter. */
export function isBezirkOffice(who: string): boolean {
  return /Bezirksamt|Bezirksversammlung|Fachamt|Regionalausschuss|Hauptausschuss|Ausschuss/i.test(who)
}

export function contactsOf(group: Row[], opts: { title: string; status?: Localized }): ContactBlock {
  const sorted = [...group].sort((a, b) => (a.publishedAt?.getTime() ?? 0) - (b.publishedAt?.getTime() ?? 0))
  const bezirk = sorted.find((r) => r.bezirk)?.bezirk ?? null
  const bv = bezirk ? `Bezirksversammlung ${bezirk}` : "Bezirksversammlung"
  // The newest reply names who answered for the matter: that office decides or has the say.
  const reply = [...sorted].reverse().map((r) => ({ r, who: replierOf(r.title) })).find((x) => x.who)
  const replyDate = reply?.r.publishedAt?.toISOString().slice(0, 10)
  const decides: ContactBlock["decides"] = reply
    ? {
        who: { de: reply.who!, en: reply.who! },
        note: replyDate ? { de: `Laut Stellungnahme vom ${formatDate(replyDate).de}`, en: `According to the reply of ${formatDate(replyDate).en}` } : undefined,
      }
    : { who: { de: bv, en: bezirk ? `District council ${bezirk}` : "District council" } }
  const session = lastSession(sorted)
  const lead = sorted.find((r) => r.number) ?? sorted[0]!
  const stand = opts.status ? opts.status.de : null
  const last = sorted[sorted.length - 1]!
  const lastDate = last.publishedAt?.toISOString().slice(0, 10)
  return {
    decides,
    council: {
      name: bv,
      committee: session?.body,
      last: session?.date,
      calendar: bezirk ? `https://bv-hh.de/${bezirkSlug(bezirk)}/calendar` : "https://bv-hh.de",
    },
    askMps: Boolean(reply && !isBezirkOffice(reply.who!)),
    reference: [
      // The matter's number, not a reply's ("22-2783", not "22-2783.1").
      `Betrifft: ${lead.number ? `Drucksache ${rootOf(lead.number)}, ` : ""}${bv}`,
      opts.title,
      stand ? `Stand: ${stand}${lastDate ? ` (${formatDate(lastDate).de})` : ""}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
  }
}
