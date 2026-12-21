// "Wen kann ich dazu fragen?" for a matter of a Bezirksversammlung (These 12, Stufe 1).
// Who decides comes from the papers (a reply names the authority); the council and its last meeting from
// the sessions bv-hh lists for each paper. Your Bürgerschaft MPs only when a state authority decides.

import { bezirkSlug, formatDate, type ContactBlock, type Localized } from "@workspace/shared-kernel"

import { bodyKey, type Meeting } from "./meetings"
import { trackOf } from "./kinds"
import { leadOf, replierOf, rootOf, type VorgangRow } from "./vorgang"

type Row = VorgangRow & { sessions?: string[] | null }

/**
 * Traffic signs and signals (Tempo 30, crossings, lights, parking and turning rules) are ordered by the
 * Straßenverkehrsbehörde, in Hamburg the police (§ 45 StVO); a Bezirksversammlung can only ask for them.
 */
const TRAFFIC_ORDER =
  /tempo[\s-]?(30|20|10)|geschwindigkeit|zebrastreifen|fußgängerüberweg|querungshilfe|ampel|lichtsignal|halteverbot|parkverbot|einbahn|verkehrszeichen|abbiege|schulweg.*sicher/i

export function isTrafficOrder(title: string): boolean {
  return TRAFFIC_ORDER.test(title) && !ASKS_ONLY.test(title)
}

/**
 * Papers that only ask someone to explain or report ("Was sagt die Feuerwehr zu Tempo 30 …?", "Referierendeneinladung …
 * Fußgängerüberwege"): nobody orders a traffic sign here, the committee itself takes the step.
 */
const ASKS_ONLY = /was sagt|referierend|einladung|vorstellung|vorstellen|erläuterung|bericht(en|et)?\b|sachstand|anfrage/i

/** Whether the matter asks for a traffic sign: judged by its lead paper (a question or invitation never does). */
function asksForTrafficOrder(group: Row[]): boolean {
  const lead = leadOf(group)
  return trackOf(lead.kind) !== "frage" && isTrafficOrder(lead.title)
}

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

const PUBLIC = (m: Meeting) => !/nicht\s*öffentlich|nichtöffentlich|entfällt/i.test(m.title)
const bodyOf = (title: string) => title.replace(/^(?:ENTFÄLLT!?-?\s*)?Sitzung\s+(?:des|der)\s+/i, "").replace(/(Ausschuss|Regionalausschuss|Unterausschuss)es\b/g, "$1")

/**
 * The next public meeting for a matter: one whose agenda lists any of its Drucksachen (same root number), else
 * the next one of the committee that last dealt with it. `meetings` are upcoming ones of the Bezirk, soonest first.
 */
export function nextMeeting(group: Row[], meetings: Meeting[], lastBody: string | null): NonNullable<NonNullable<ContactBlock["council"]>["next"]> | null {
  const roots = new Set(group.map((r) => r.number).filter((n): n is string => Boolean(n)).map(rootOf))
  const pub = meetings.filter(PUBLIC)
  const onAgenda = pub.find((m) => m.agenda.some((n) => roots.has(rootOf(n))))
  const key = lastBody ? bodyKey(lastBody) : null
  const m = onAgenda ?? (key ? pub.find((x) => bodyKey(x.title) === key) : undefined)
  if (!m) return null
  return { date: m.date, time: m.time ?? undefined, body: bodyOf(m.title), place: m.place ?? undefined, url: m.id, onAgenda: Boolean(onAgenda) }
}

export function contactsOf(group: Row[], opts: { title: string; status?: Localized; meetings?: Meeting[] }): ContactBlock {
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
    : asksForTrafficOrder(sorted)
      ? {
          who: { de: "Polizei Hamburg (Straßenverkehrsbehörde)", en: "Hamburg Police (road traffic authority)" },
          note: {
            de: `Ordnet Verkehrszeichen an. Die ${bv} kann sie beantragen.`,
            en: `Orders traffic signs. The district council can ask for them.`,
          },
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
      next: nextMeeting(sorted, (opts.meetings ?? []).filter((m) => m.bezirk === bezirk), session?.body ?? null) ?? undefined,
    },
    askMps: reply ? !isBezirkOffice(reply.who!) : asksForTrafficOrder(sorted),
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
