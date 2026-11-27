import { eq, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { same, type DetailView, type ListItem, type Localized, type TopicKey as AppTopicKey } from "@workspace/shared-kernel"

import { PARTIES, partyKey, TOPIC_LABELS, TOPIC_ORDER, type PartyKey, type TopicKey } from "./positions"
import { mandates } from "./schema"

export { mandates } from "./schema"
export { PARTIES, TOPIC_LABELS, TOPIC_ORDER, partyKey, type PartyKey, type TopicKey } from "./positions"

type Row = typeof mandates.$inferSelect

export function toListItem(r: Row): ListItem {
  const direct = r.mandateWon === "constituency"
  const facts: DetailView["facts"] = [
    { label: { de: "Partei", en: "Party" }, value: same(r.party ?? "–") },
    ...(r.constituencyLabel ? [{ label: { de: "Wahlkreis", en: "Constituency" }, value: same(r.constituencyLabel) }] : []),
    {
      label: { de: "Wie gewählt?", en: "How elected?" },
      value: direct
        ? { de: "Direkt in deinem Wahlkreis", en: "Directly in your constituency" }
        : { de: "Über die Landesliste", en: "Via the party list" },
    },
    ...(r.listPosition ? [{ label: { de: "Listenplatz", en: "List position" }, value: same(String(r.listPosition)) }] : []),
  ]
  const view: DetailView = {
    ref: { domain: "representation", id: r.id },
    kind: { de: "Abgeordnete:r · Bürgerschaft", en: "MP · Hamburg parliament" },
    title: r.name,
    about: {
      de: `Vertritt deinen Wahlkreis in der Hamburgischen Bürgerschaft${r.party ? ` für die ${r.party}` : ""}.`,
      en: `Represents your constituency in the Hamburg parliament${r.party ? ` for the ${r.party}` : ""}.`,
    },
    forYou: {
      de: "Du kannst Abgeordneten öffentlich Fragen stellen, zum Beispiel über abgeordnetenwatch.de, oder ihnen direkt schreiben.",
      en: "You can ask MPs questions in public, for example via abgeordnetenwatch.de, or write to them directly.",
    },
    action: { label: { de: "Frag auf abgeordnetenwatch ↗", en: "Ask on abgeordnetenwatch ↗" }, url: "https://www.abgeordnetenwatch.de" },
    facts,
    officialLink: r.profileUrl ? { url: r.profileUrl, owner: "wikipedia", pdf: false } : undefined,
    sources: [{ url: "https://de.wikipedia.org/wiki/Liste_der_Mitglieder_der_Hamburgischen_B%C3%BCrgerschaft_(23._Wahlperiode)", fetchedAt: r.updatedAt.toISOString(), licence: "Wikipedia (Mitgliederliste)" }],
  }
  const how: Localized = direct ? { de: "direkt gewählt", en: "elected directly" } : { de: "über die Landesliste", en: "via the party list" }
  return {
    id: `mp:${r.id}`,
    view,
    sub: { de: [r.party, how.de].filter(Boolean).join(" · "), en: [r.party, how.en].filter(Boolean).join(" · ") },
    scope: "near",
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

export type PartyCard = { key: PartyKey; name: string; seats: number; mine: boolean; points: Localized[]; na: boolean }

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
        na: Boolean(pos.na),
        points: pos.de.map((de, i) => ({ de, en: pos.en[i] ?? de })),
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

export function topicSource(topic: TopicKey) {
  return { label: PARTIES.topics[topic].src, url: PARTIES.topics[topic].url, name: TOPIC_LABELS[topic] }
}
