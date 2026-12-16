import { eq, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { same, type DetailView, type ListItem, type Localized, type TopicKey as AppTopicKey } from "@workspace/shared-kernel"

import { PARTIES, pointHref, pointRef, partyKey, TOPIC_LABELS, TOPIC_ORDER, type PartyKey, type TopicKey } from "./positions"
import { HANDBOOK_STAND, HANDBOOK_URL } from "./handbook"
import { mandates } from "./schema"

export { mandates } from "./schema"
export { PARTIES, TOPIC_LABELS, TOPIC_ORDER, pointHref, pointRef, partyKey, type PartyKey, type TopicKey } from "./positions"

type Row = typeof mandates.$inferSelect

const WIKI_LIST = "https://de.wikipedia.org/wiki/Liste_der_Mitglieder_der_Hamburgischen_B%C3%BCrgerschaft_(23._Wahlperiode)"

export function toListItem(r: Row): ListItem {
  const direct = r.mandateWon === "constituency"
  const handbook = r.source === "handbook"
  const facts: DetailView["facts"] = [
    { label: { de: "Partei", en: "Party" }, value: same(r.party ?? "–") },
    ...(r.constituencyLabel ? [{ label: { de: "Wahlkreis", en: "Constituency" }, value: same(r.constituencyLabel) }] : []),
    {
      label: { de: "Wie gewählt?", en: "How elected?" },
      value: direct
        ? { de: "Direkt in deinem Wahlkreis", en: "Directly in your constituency" }
        : { de: "Über die Landesliste für ganz Hamburg", en: "Via the party list for all of Hamburg" },
    },
    ...(r.listPosition ? [{ label: { de: "Listenplatz", en: "List position" }, value: same(String(r.listPosition)) }] : []),
    ...(r.note && /nachgerückt/i.test(r.note) ? [{ label: { de: "Hinweis", en: "Note" }, value: { de: "Nachgerückt für ein ausgeschiedenes Mitglied", en: "Took over a seat that became vacant" } }] : []),
    { label: { de: "Quelle", en: "Source" }, value: handbook ? { de: `Handbuch der Hamburgischen Bürgerschaft, Stand ${HANDBOOK_STAND}`, en: `Handbook of the Hamburg parliament, as of ${HANDBOOK_STAND}` } : same("Wikipedia (Mitgliederliste)") },
  ]
  const view: DetailView = {
    ref: { domain: "representation", id: r.id },
    kind: { de: "Abgeordnete:r · Bürgerschaft", en: "MP · Hamburg parliament" },
    title: r.name,
    about: direct
      ? { de: `Vertritt deinen Wahlkreis in der Hamburgischen Bürgerschaft${r.party ? ` für die ${r.party}` : ""}.`, en: `Represents your constituency in the Hamburg parliament${r.party ? ` for the ${r.party}` : ""}.` }
      : { de: `Vertritt ganz Hamburg in der Bürgerschaft${r.party ? ` für die ${r.party}` : ""}, gewählt über die Landesliste.`, en: `Represents all of Hamburg in the parliament${r.party ? ` for the ${r.party}` : ""}, elected via the party list.` },
    forYou: {
      de: "Du kannst Abgeordneten öffentlich Fragen stellen, zum Beispiel über abgeordnetenwatch.de, oder ihnen direkt schreiben.",
      en: "You can ask MPs questions in public, for example via abgeordnetenwatch.de, or write to them directly.",
    },
    action: { label: { de: "Frag auf abgeordnetenwatch ↗", en: "Ask on abgeordnetenwatch ↗" }, url: "https://www.abgeordnetenwatch.de" },
    facts,
    officialLink: handbook ? { url: HANDBOOK_URL, owner: "official", pdf: true } : r.profileUrl ? { url: r.profileUrl, owner: "wikipedia", pdf: false } : undefined,
    sources: [
      handbook
        ? { url: HANDBOOK_URL, fetchedAt: r.updatedAt.toISOString(), licence: `Handbuch „Abgeordnete und Gremien“, Stand ${HANDBOOK_STAND}` }
        : { url: WIKI_LIST, fetchedAt: r.updatedAt.toISOString(), licence: "Wikipedia (Mitgliederliste)" },
    ],
  }
  const how: Localized = direct ? { de: "direkt gewählt", en: "elected directly" } : { de: "Landesliste", en: "party list" }
  return {
    id: `mp:${r.id}`,
    view,
    sub: { de: [r.party, how.de].filter(Boolean).join(" · "), en: [r.party, how.en].filter(Boolean).join(" · ") },
    scope: direct ? "near" : "city",
    party: r.party,
  }
}

/** Your Bürgerschaft MPs: the seats won in your constituency (falls back to everyone listed there). */
export async function mpsFor(wkBu: string | null): Promise<ListItem[]> {
  if (!wkBu) return []
  const rows = await db().select().from(mandates).where(eq(mandates.constituencyNo, wkBu))
  const direct = rows.filter((r) => r.mandateWon === "constituency")
  return (direct.length ? direct : rows).map(toListItem)
}

/** Notes that mean the member doesn't hold the seat now (Senate member, given up, not accepted). */
const NOT_SITTING = /ruht|niedergelegt|nicht angenommen|Mandat nicht|ausgeschieden|verstorben/i

/**
 * The people to ask about a state matter: the sitting MPs elected in your Wahlkreis, alphabetical by
 * surname (a fixed, neutral order), with their party. Names only, contact via abgeordnetenwatch.
 */
export async function contactMps(wkBu: string | null): Promise<{ name: string; party: string | null }[]> {
  if (!wkBu) return []
  const rows = await db().select().from(mandates).where(eq(mandates.constituencyNo, wkBu))
  const surname = (n: string) => n.replace(/^(Dr\.|Prof\.)\s+/g, "").split(" ").at(-1) ?? n
  return rows
    .filter((r) => r.mandateWon === "constituency" && !(r.note && NOT_SITTING.test(r.note)))
    .map((r) => ({ name: r.name, party: r.party }))
    .sort((a, b) => surname(a.name).localeCompare(surname(b.name), "de"))
}

/** Members elected via the Landeslisten: they represent all of Hamburg. Grouped by party (seat order), then list position. */
export async function listMps(): Promise<ListItem[]> {
  const rows = await db().select().from(mandates).where(eq(mandates.mandateWon, "list"))
  const order = PARTIES.order as readonly string[]
  const rank = (p: string | null) => {
    const k = partyKey(p)
    const i = k ? order.indexOf(k) : -1
    return i < 0 ? 99 : i
  }
  return rows.sort((a, b) => rank(a.party) - rank(b.party) || (a.listPosition ?? 999) - (b.listPosition ?? 999)).map(toListItem)
}

export async function seatsByParty(): Promise<Record<PartyKey, number>> {
  const rows = await db()
    .select({ party: mandates.party, n: sql<number>`count(*)::int` })
    .from(mandates)
    .groupBy(mandates.party)
  const out = { ...PARTIES.seats }
  // Only trust the live count once the whole parliament (121 seats) is loaded.
  if (rows.reduce((s, r) => s + r.n, 0) >= 100) {
    for (const k of PARTIES.order) out[k] = 0
    for (const r of rows) {
      const k = partyKey(r.party)
      if (k) out[k] += r.n
    }
  }
  return out
}

export type PartyPoint = { text: Localized; ref: Localized; href: string }
export type PartyCard = {
  key: PartyKey
  name: string
  seats: number
  mine: boolean
  points: PartyPoint[]
  na: boolean
  programme: { title: string; url: string }
}

export function partyCards(topic: TopicKey, seats: Record<PartyKey, number>, myParties: Set<PartyKey>): PartyCard[] {
  const t = PARTIES.topics[topic]
  return [...PARTIES.order]
    .sort((a, b) => seats[b] - seats[a])
    .map((k) => {
      const pos = t[k]
      return {
        key: k,
        name: PARTIES.names[k],
        seats: seats[k],
        mine: myParties.has(k),
        na: Boolean(pos.na) || !pos.points.length,
        points: pos.points.map((x) => ({ text: { de: x.de, en: x.en }, ref: pointRef(x), href: pointHref(k, x) })),
        programme: { title: PARTIES.programmes[k].title, url: PARTIES.programmes[k].url },
      }
    })
}

/**
 * The party topics (one per source) mapped onto the app's topics, so Parteien and Projekte
 * speak the same language. Several party topics could share one app topic; today each has its own.
 */
export const APP_TOPIC: Record<TopicKey, AppTopicKey> = {
  wohnen: "wohnen",
  verkehr: "verkehr",
  bildung: "familie",
  klima: "klima",
  wirtschaft: "geld",
  sicherheit: "sicherheit",
  migration: "migration",
  gesundheit: "gesundheit",
}

/** Every topic comes from the same source: the parties' own programmes, page given per point. */
export function topicSource(topic: TopicKey) {
  return {
    label: {
      de: "Quelle: Wahlprogramme der Parteien zur Bürgerschaftswahl 2025, kurz zusammengefasst. Seitenzahl oder Kapitel führen zur Stelle im Programm.",
      en: "Source: the parties' programmes for the 2025 Bürgerschaft election, briefly summarised. The page or chapter leads to the passage.",
    } as Localized,
    url: null,
    name: TOPIC_LABELS[topic],
  }
}
