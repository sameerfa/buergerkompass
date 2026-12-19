import { desc, inArray, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import {
  bezirkSlug,
  formatDate,
  NEAR_RADIUS_M,
  same,

  type DetailView,
  type ListItem,
  type Localized,
} from "@workspace/shared-kernel"

import { guideFor } from "./guide"
import { hearings, surveys, volk } from "./schema"
import { initiativeDeadline, VOLK_PAGE } from "./volk"

export { hearings, surveys, volk } from "./schema"

type Row = typeof surveys.$inferSelect

function count(r: Row): Localized | undefined {
  if (r.contributions == null && r.comments == null) return undefined
  const c = r.contributions ?? 0
  const k = r.comments ?? 0
  return {
    de: `${c} ${c === 1 ? "Beitrag" : "Beiträge"}, ${k} ${k === 1 ? "Kommentar" : "Kommentare"}`,
    en: `${c} ${c === 1 ? "contribution" : "contributions"}, ${k} ${k === 1 ? "comment" : "comments"}`,
  }
}

export function toListItem(r: Row): ListItem {
  const live = r.status === "aktiv"
  const end = r.endsAt?.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })
  const start = r.startsAt?.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })
  const until: Localized | undefined = end
    ? live
      ? { de: `noch bis ${formatDate(end, "dayShort").de}`, en: `open until ${formatDate(end, "dayShort").en}` }
      : { de: `endete ${formatDate(end, "month").de}`, en: `ended ${formatDate(end, "month").en}` }
    : undefined
  const citywide = /gesamtstadt/i.test(r.districts ?? "")
  const where: Localized = citywide ? { de: "Stadtweit", en: "Citywide" } : same((r.districts ?? "").replace(/;\s*/g, ", ") || "Hamburg")
  const facts: DetailView["facts"] = [{ label: { de: "Wo?", en: "Where?" }, value: where }]
  if (start || end) {
    facts.push({
      label: { de: "Wie lange?", en: "How long?" },
      value: {
        de: [start && formatDate(start).de, end && formatDate(end).de].filter(Boolean).join(" – "),
        en: [start && formatDate(start).en, end && formatDate(end).en].filter(Boolean).join(" – "),
      },
    })
  }
  const c = count(r)
  if (c) facts.push({ label: { de: "Wie viele machen mit?", en: "How many take part?" }, value: c })
  if (r.responsible) facts.push({ label: { de: "Wer fragt?", en: "Who's asking?" }, value: same(r.responsible) })
  if (r.themes) facts.push({ label: { de: "Themen", en: "Topics" }, value: same(r.themes.replace(/;\s*/g, ", ")) })

  const view: DetailView = {
    ref: { domain: "participation", id: `dipas:${r.id}` },
    kind: { de: "Online-Umfrage der Stadt", en: "City online survey" },
    title: r.title,
    status: live
      ? { label: { de: "Läuft gerade", en: "Open now" }, tone: "open" }
      : { label: { de: "Beendet", en: "Ended" }, tone: "neutral" },
    // DIPAS text is shown as published, never rewritten (licence).
    about: r.description ? same(r.description) : undefined,
    forYou: live
      ? {
          de: "Du kannst online mitmachen, anonym und ohne Anmeldung. Deine Ideen landen direkt bei der Stadt.",
          en: "You can take part online, anonymously and without signing up. Your ideas go straight to the city.",
        }
      : undefined,
    action: live && r.link ? { label: { de: "Mitmachen ↗", en: "Take part ↗" }, url: r.link } : undefined,
    facts,
    officialLink: r.link ? { url: r.link, owner: "city", pdf: false } : undefined,
    sources: [{ url: "https://beteiligung.hamburg", fetchedAt: r.lastSeen.toISOString(), licence: "DIPAS, Freie und Hansestadt Hamburg" }],
  }
  return {
    id: `dipas:${r.id}`,
    view,
    sub: until ? { de: `${where.de} · ${until.de}`, en: `${where.en} · ${until.en}` } : where,
    point: r.lat != null && r.lon != null ? { lat: r.lat, lon: r.lon } : undefined,
    scope: citywide ? "city" : "bezirk",
    date: end,
    ongoing: live,
  }
}

/** Live surveys that concern you (citywide, your Bezirk, or within 1.5 km) and the last few that ended. */
export async function surveysFor(opts: { lat: number; lon: number; bezirk: string }) {
  const pt = sql`ST_SetSRID(ST_MakePoint(${opts.lon}, ${opts.lat}), 4326)::geography`
  const mine = sql`(
    ${surveys.districts} ilike '%gesamtstadt%'
    or ${surveys.districts} ilike ${"%" + opts.bezirk + "%"}
    or (${surveys.geom} is not null and ST_DWithin(${surveys.geom}::geography, ${pt}, ${NEAR_RADIUS_M}))
  )`
  const live = await db()
    .select()
    .from(surveys)
    .where(sql`${mine} and ${surveys.status} = 'aktiv'`)
    .orderBy(surveys.endsAt)
  const ended = await db()
    .select()
    .from(surveys)
    .where(sql`${mine} and ${surveys.status} <> 'aktiv' and ${surveys.endsAt} > now() - interval '2 years'`)
    .orderBy(desc(surveys.endsAt))
    .limit(4)
  return { live: live.map(toListItem), ended: ended.map(toListItem) }
}

type HearingRow = typeof hearings.$inferSelect

const berlinDay = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })
const berlinClock = (d: Date) => d.toLocaleTimeString("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" })
const span = (a?: string, b?: string): Localized => ({
  de: [a && formatDate(a).de, b && formatDate(b).de].filter(Boolean).join(" – "),
  en: [a && formatDate(a).en, b && formatDate(b).en].filter(Boolean).join(" – "),
})

const SOURCE: Record<string, { url: string; licence: string }> = {
  diplan: { url: "https://hh.beteiligung.diplanung.de", licence: "DiPlanBeteiligung, Freie und Hansestadt Hamburg" },
  uvp: { url: "https://www.uvp-verbund.de", licence: "UVP-Verbundportal der Länder" },
  anzeiger: { url: "https://www.luewu.de/amtlicher_anzeiger_hamburg/", licence: "Amtlicher Anzeiger, Freie und Hansestadt Hamburg" },
}

/** A deadline or date to have a say: shown with the official dates and text, never rewritten. */
export function hearingItem(r: HearingRow, near = false, now = new Date()): ListItem {
  const start = r.startsAt ? berlinDay(r.startsAt) : undefined
  const end = r.endsAt ? berlinDay(r.endsAt) : undefined
  const objection = r.objectionUntil ? berlinDay(r.objectionUntil) : undefined
  const lastDay = r.objectionUntil ?? r.endsAt
  const ended = !!lastDay && lastDay < now
  const upcoming = !!r.startsAt && r.startsAt > now
  const displayOver = !!r.endsAt && r.endsAt < now
  const short = (iso: string) => formatDate(iso, "dayShort")
  const where: Localized = same(r.bezirk ?? "Hamburg")
  const facts: DetailView["facts"] = [{ label: { de: "Wo?", en: "Where?" }, value: where }]
  const fromAnzeiger = r.source === "anzeiger"

  let kind: Localized
  let status: DetailView["status"]
  let forYou: Localized | undefined
  let action: DetailView["action"]
  let when: Localized | undefined

  if (r.kind === "plandiskussion") {
    const day = start!
    const time = r.hearingAt ? berlinClock(r.hearingAt) : null
    kind = { de: "Öffentliche Plandiskussion", en: "Public planning discussion" }
    facts.push({
      label: { de: "Wann?", en: "When?" },
      value: { de: `${formatDate(day).de}${time && time !== "00:00" ? `, ${time} Uhr` : ""}`, en: `${formatDate(day).en}${time && time !== "00:00" ? `, ${time}` : ""}` },
    })
    if (r.place) facts.push({ label: { de: "Treffpunkt", en: "Venue" }, value: same(r.place) })
    status = ended ? { label: { de: "Vorbei", en: "Past" }, tone: "neutral" } : { label: { de: `Termin ${short(day).de}`, en: `On ${short(day).en}` }, tone: "open" }
    forYou = ended
      ? undefined
      : {
          de: "Du kannst hingehen, dir die Planung erklären lassen, Fragen stellen und deine Meinung sagen. Das ist die frühe Beteiligung, bevor ein Entwurf feststeht.",
          en: "You can go, have the plans explained, ask questions and give your view. This is the early stage, before a draft is fixed.",
        }
    when = ended ? undefined : { de: `am ${short(day).de}`, en: `on ${short(day).en}` }
  } else if (r.kind === "planfeststellung") {
    kind = { de: "Großes Vorhaben mit Umweltprüfung", en: "Major project with environmental assessment" }
    if (start || end) facts.push({ label: { de: "Unterlagen liegen aus", en: "Documents on display" }, value: span(start, end) })
    facts.push({
      label: { de: "Bis wann Einwendungen?", en: "Objections until?" },
      value: objection
        ? formatDate(objection)
        : {
            de: "Die Frist steht in der amtlichen Bekanntmachung. Sie endet oft erst einige Wochen nach der Auslegung.",
            en: "The deadline is in the official notice. It often ends a few weeks after the display period.",
          },
    })
    status = ended
      ? { label: { de: "Beendet", en: "Ended" }, tone: "neutral" }
      : upcoming
        ? { label: { de: `Ab ${short(start!).de}`, en: `From ${short(start!).en}` }, tone: "neutral" }
        : displayOver && objection
          ? { label: { de: "Einwendungen möglich", en: "Objections open" }, tone: "open" }
          : { label: { de: "Unterlagen liegen aus", en: "Documents on display" }, tone: "open" }
    forYou = ended
      ? undefined
      : objection
        ? {
            de: `Wer betroffen ist, kann bis ${short(objection).de} Einwendungen erheben. Wie das geht, steht in der amtlichen Bekanntmachung.`,
            en: `Anyone affected can raise objections until ${short(objection).en}. The official notice explains how.`,
          }
        : {
            de: `Die Unterlagen zum Vorhaben liegen ${end ? `bis ${short(end).de} ` : ""}aus. Wer betroffen ist, kann Einwendungen erheben. Wie und bis wann, steht in der amtlichen Bekanntmachung.`,
            en: `The project documents are on display${end ? ` until ${short(end).en}` : ""}. Anyone affected can raise objections. How and until when is set out in the official notice.`,
          }
    when = ended
      ? undefined
      : upcoming
        ? { de: `ab ${short(start!).de}`, en: `from ${short(start!).en}` }
        : objection && displayOver
          ? { de: `Einwendungen bis ${short(objection).de}`, en: `objections until ${short(objection).en}` }
          : end
            ? { de: `liegt aus bis ${short(end).de}`, en: `on display until ${short(end).en}` }
            : undefined
  } else {
    kind = { de: "Bauleitplan im Entwurf", en: "Draft land-use plan" }
    if (start || end) facts.push({ label: { de: "Stellungnahme möglich", en: "Comments open" }, value: span(start, end) })
    status = ended
      ? { label: { de: "Beendet", en: "Ended" }, tone: "neutral" }
      : upcoming
        ? { label: { de: `Ab ${short(start!).de}`, en: `From ${short(start!).en}` }, tone: "neutral" }
        : { label: { de: "Stellungnahme möglich", en: "Comments open" }, tone: "open" }
    forYou = ended
      ? undefined
      : {
          de: `${upcoming ? "Sobald die Beteiligung startet, kannst" : "Du kannst"} du die Pläne online ansehen und ${end ? `bis ${short(end).de} ` : ""}eine Stellungnahme abgeben, online, per E-Mail oder schriftlich. Jede Stellungnahme, die rechtzeitig eingeht, wird geprüft.`,
          en: `${upcoming ? "Once it starts, you can" : "You can"} look at the plans online and send a comment${end ? ` until ${short(end).en}` : ""}, online, by email or in writing. Every comment that arrives in time is considered.`,
        }
    when = ended ? undefined : upcoming ? { de: `ab ${short(start!).de}`, en: `from ${short(start!).en}` } : end ? { de: `noch bis ${short(end).de}`, en: `open until ${short(end).en}` } : undefined
  }

  if (r.hearingAt && r.kind !== "plandiskussion") facts.push({ label: { de: "Erörterungstermin", en: "Public hearing" }, value: formatDate(berlinDay(r.hearingAt)) })
  if (r.responsible) facts.push({ label: { de: "Wer ist zuständig?", en: "Who is responsible?" }, value: same(r.responsible) })

  if (!ended) {
    if (r.source === "diplan") action = { label: { de: "Stellungnahme abgeben ↗", en: "Send a comment ↗" }, url: r.link }
    else if (r.notice) action = { label: { de: "Bekanntmachung lesen ↗", en: "Read the notice ↗" }, url: r.notice }
    else action = { label: { de: "Unterlagen ansehen ↗", en: "See the documents ↗" }, url: r.link }
  }
  const src = SOURCE[r.source] ?? SOURCE.diplan!
  const view: DetailView = {
    ref: { domain: "participation", id: r.id },
    kind,
    title: r.title,
    status,
    // Official text from the planning office or the authority, as published.
    about: r.about ? same(r.about) : undefined,
    forYou,
    action,
    facts,
    officialLink: { url: r.link, owner: "official", pdf: false },
    sources: [{ url: fromAnzeiger && r.notice ? r.notice : src.url, fetchedAt: r.lastSeen.toISOString(), licence: src.licence }],
  }
  return {
    id: r.id,
    view,
    sub: when ? { de: `${where.de} · ${when.de}`, en: `${where.en} · ${when.en}` } : where,
    point: r.lat != null && r.lon != null ? { lat: r.lat, lon: r.lon } : undefined,
    scope: near ? "near" : r.bezirk ? "bezirk" : "city",
    date: end,
    ongoing: !ended,
  }
}

/**
 * Running and upcoming dates to have a say in your Bezirk or near you, the soonest first.
 * The same plan can come from several sources; we show it once:
 *  - a plan open on DiPlanBeteiligung hides the Amtlicher Anzeiger's notice of the same plan;
 *  - a UVP project hides the Anzeiger's notice of a plan approval that started on the same day.
 */
export async function hearingsFor(opts: { lat: number; lon: number; bezirk: string }) {
  const pt = sql`ST_SetSRID(ST_MakePoint(${opts.lon}, ${opts.lat}), 4326)::geography`
  const near = sql<boolean>`coalesce(ST_DWithin(${hearings.geom}::geography, ${pt}, ${NEAR_RADIUS_M}), false)`
  const day = (c: unknown) => sql`(${c} at time zone 'Europe/Berlin')::date`
  const rows = await db()
    .select({ h: hearings, near })
    .from(hearings)
    .where(
      sql`coalesce(${hearings.objectionUntil}, ${hearings.endsAt}) >= now()
        and (${hearings.bezirk} = ${opts.bezirk} or ${near})
        and not (${hearings.source} = 'anzeiger' and ${hearings.kind} = 'auslegung' and exists (
          select 1 from participation.hearings d where d.source = 'diplan' and d.plan_key = ${hearings.planKey}))
        and not (${hearings.source} = 'anzeiger' and ${hearings.kind} = 'planfeststellung' and exists (
          select 1 from participation.hearings u where u.source = 'uvp' and ${day(sql`u.starts_at`)} = ${day(hearings.startsAt)}))`
    )
    .orderBy(sql`coalesce(case when ${hearings.kind} = 'plandiskussion' then ${hearings.hearingAt} end, ${hearings.objectionUntil}, ${hearings.endsAt})`)
  return rows.map((r) => hearingItem(r.h, r.near))
}

/** Bezirksversammlung pages (checked on hamburg.de, Nov 2026). */
const BV_PAGES: Record<string, string> = {
  "Hamburg-Mitte": "https://www.hamburg.de/politik-und-verwaltung/bezirke/mitte/bezirksversammlung",
  Altona: "https://www.hamburg.de/politik-und-verwaltung/bezirke/altona/bezirksversammlung",
  Eimsbüttel: "https://www.hamburg.de/politik-und-verwaltung/bezirke/bezirksamt-eimsbuettel/bezirksversammlung",
  "Hamburg-Nord": "https://www.hamburg.de/politik-und-verwaltung/bezirke/hamburg-nord/bezirksversammlung",
  Wandsbek: "https://www.hamburg.de/politik-und-verwaltung/bezirke/wandsbek/bezirksversammlung-wandsbek",
  Bergedorf: "https://www.hamburg.de/politik-und-verwaltung/bezirke/bergedorf/bezirksversammlung",
  Harburg: "https://www.hamburg.de/politik-und-verwaltung/bezirke/harburg/bezirksversammlung",
}

type VolkRow = typeof volk.$inferSelect

/**
 * Where the signature lists are. Initiators print their own lists (Volksinitiative), so this is the only way to
 * sign; editorial, checked 16.12.2026. Shown as "Listen bei den Initiatoren", never with campaign figures.
 */
const INITIATORS: Record<number, string> = {
  69: "https://www.vetorecht.de/vetorecht-in-hamburg/",
  70: "https://www.vetorecht.de/vetorecht-in-hamburg/",
}

/**
 * What each initiative wants, in the initiators' own terms (marked as such), so "Worum geht's?" is about
 * the cause, not about how a Volksinitiative works. Editorial, checked against the initiators' page.
 */
const AIMS: Record<number, { about: Localized; source: string }> = {
  69: {
    about: {
      de: "Die Initiatoren wollen, dass Wahlberechtigte gegen jedes Gesetz der Bürgerschaft Einspruch erheben können: Kommen in drei Monaten genug Unterschriften zusammen, soll ein Volksentscheid über das Gesetz folgen. Bisher geht das nur bei Änderungen der Verfassung und des Wahlrechts. Dafür soll die Landesverfassung geändert werden. So beschreiben es die Initiatoren.",
      en: "The initiators want eligible voters to be able to object to any law passed by the Bürgerschaft: if enough signatures come together within three months, a referendum on the law should follow. So far this is only possible for changes to the constitution and the electoral law. The state constitution would be changed for this. This is how the initiators describe it.",
    },
    source: "https://www.vetorecht.de/vetorecht-in-hamburg/",
  },
  70: {
    about: {
      de: "Die Initiatoren wollen eine von SPD, GRÜNEN und CDU geplante Änderung des Volksabstimmungsgesetzes verhindern, die es nach ihrer Darstellung schwerer machen würde, Volksentscheide zu gewinnen. Außerdem soll der Senat bei Volksabstimmungen neutral bleiben müssen wie bei Wahlen und nicht mit Steuergeld gegen eine Initiative werben dürfen. Dafür soll die Landesverfassung geändert werden. So beschreiben es die Initiatoren.",
      en: "The initiators want to stop a change to the referendum law planned by SPD, GREENS and CDU, which in their view would make referendums harder to win. They also want the Senate to stay neutral in referendums, as in elections, and not campaign against an initiative with tax money. The state constitution would be changed for this. This is how the initiators describe it.",
    },
    source: "https://www.vetorecht.de/vetorecht-in-hamburg/",
  },
}

const STAGE: Record<string, Localized> = {
  initiative: { de: "Volksinitiative", en: "Citizens' initiative" },
  begehren: { de: "Volksbegehren", en: "Petition for a referendum" },
  entscheid: { de: "Volksentscheid", en: "Referendum" },
}

/** A running Volksinitiative, Volksbegehren or Volksentscheid. Official facts only (volk.ts). */
export function volkItem(r: VolkRow, now = new Date()): ListItem {
  const today = now.toISOString().slice(0, 10)
  const short = (iso: string) => formatDate(iso, "dayShort")
  let status: DetailView["status"]
  let open = false
  let deadline: string | null = null
  const facts: DetailView["facts"] = [{ label: { de: "Stufe", en: "Stage" }, value: STAGE[r.stage] ?? same(r.stage) }]
  let about: Localized
  let forYou: Localized | undefined
  if (r.stage === "initiative") {
    deadline = r.initiativeTo ?? (r.initiativeFrom ? initiativeDeadline(r.initiativeFrom) : null)
    open = !r.initiativeTo && !!deadline && deadline >= today
    if (r.initiativeFrom) facts.push({ label: { de: "Beim Senat angezeigt", en: "Notified to the Senate" }, value: formatDate(r.initiativeFrom) })
    if (deadline)
      facts.push({
        label: r.initiativeTo ? { de: "Unterschriften gesammelt bis", en: "Signatures collected until" } : { de: "Unterschriften spätestens einreichen bis", en: "Signatures due at the latest" },
        value: formatDate(deadline),
      })
    status = open
      ? { label: { de: `Sammlung läuft, längstens bis ${short(deadline!).de}`, en: `Collecting, until ${short(deadline!).en} at the latest` }, tone: "open" }
      : { label: { de: "Sammlung beendet, Prüfung folgt", en: "Collection over, being checked" }, tone: "neutral" }
    about = {
      de: "Die Volksinitiative ist die erste Stufe der Volksgesetzgebung. Unterstützen mindestens 10.000 Wahlberechtigte sie mit ihrer Unterschrift, muss sich die Bürgerschaft damit befassen. Die Initiatoren dürfen ihr Anliegen in einem Ausschuss erläutern. Übernimmt die Bürgerschaft es nicht innerhalb von vier Monaten, können sie ein Volksbegehren beantragen.",
      en: "A citizens' initiative is the first stage of direct legislation. If at least 10,000 eligible voters sign it, the parliament has to deal with it, and the initiators may present it in a committee. If the parliament doesn't adopt it within four months, they can apply for a petition for a referendum.",
    }
    forYou = open
      ? {
          de: "Wenn du in Hamburg wahlberechtigt bist, kannst du unterschreiben. Die Unterschriftenlisten gibt es bei den Initiatoren; die App sammelt keine Unterschriften. Ob du das Anliegen unterstützt, entscheidest du.",
          en: "If you can vote in Hamburg, you can sign. The lists are available from the initiators; the app doesn't collect signatures. Whether you support the cause is up to you.",
        }
      : undefined
  } else if (r.stage === "begehren") {
    open = !!r.begehrenFrom && !!r.begehrenTo && r.begehrenFrom <= today && today <= r.begehrenTo
    deadline = r.begehrenTo
    if (r.begehrenFrom || r.begehrenTo)
      facts.push({ label: { de: "Eintragungsfrist", en: "Signing period" }, value: { de: [r.begehrenFrom && formatDate(r.begehrenFrom).de, r.begehrenTo && formatDate(r.begehrenTo).de].filter(Boolean).join(" – "), en: [r.begehrenFrom && formatDate(r.begehrenFrom).en, r.begehrenTo && formatDate(r.begehrenTo).en].filter(Boolean).join(" – ") } })
    status = open
      ? { label: { de: `Eintragung bis ${short(r.begehrenTo!).de}`, en: `Sign until ${short(r.begehrenTo!).en}` }, tone: "open" }
      : r.begehrenFrom && r.begehrenFrom > today
        ? { label: { de: `Eintragung ab ${short(r.begehrenFrom).de}`, en: `Signing from ${short(r.begehrenFrom).en}` }, tone: "neutral" }
        : { label: { de: "Eintragung beendet, Prüfung folgt", en: "Signing over, being checked" }, tone: "neutral" }
    about = {
      de: "Das Volksbegehren ist die zweite Stufe. Tragen sich genug Wahlberechtigte ein (ein Zwanzigstel), kann es zu einem Volksentscheid kommen, wenn die Bürgerschaft das Anliegen nicht vorher übernimmt.",
      en: "The petition for a referendum is the second stage. If enough eligible voters sign (one twentieth), a referendum can follow unless the parliament adopts the proposal first.",
    }
    forYou = open
      ? { de: "Wenn du in Hamburg wahlberechtigt bist, kannst du dich eintragen, in einer Eintragungsstelle oder per Briefeintragung. Wie, steht auf der Seite der Stadt.", en: "If you can vote in Hamburg, you can sign at a signing office or by post. The city's page explains how." }
      : undefined
  } else {
    open = !!r.entscheidOn && r.entscheidOn >= today
    deadline = r.entscheidOn
    if (r.entscheidOn) facts.push({ label: { de: "Abstimmungstag", en: "Voting day" }, value: formatDate(r.entscheidOn) })
    status = open
      ? { label: { de: `Abstimmung am ${short(r.entscheidOn!).de}`, en: `Vote on ${short(r.entscheidOn!).en}` }, tone: "open" }
      : { label: { de: "Abgestimmt", en: "Voted" }, tone: "neutral" }
    about = {
      de: "Beim Volksentscheid stimmen alle Wahlberechtigten über die Vorlage ab. Das Ergebnis bindet Bürgerschaft und Senat; die Bürgerschaft kann es nur unter engen Voraussetzungen wieder ändern.",
      en: "In a referendum, all eligible voters decide on the proposal. The result binds parliament and Senate; the parliament can change it only under strict conditions.",
    }
    forYou = open ? { de: "Wenn du in Hamburg wahlberechtigt bist, kannst du abstimmen, im Abstimmungslokal oder per Brief.", en: "If you can vote in Hamburg, you can vote in person or by post." } : undefined
  }
  if (r.remark) facts.push({ label: { de: "Vermerk des Landeswahlamts", en: "Note of the electoral office" }, value: same(r.remark) })
  facts.push({ label: { de: "Stand der amtlichen Übersicht", en: "Official overview as of" }, value: formatDate(r.stand) })
  // The cause first; how this stage works goes to "Alle Details".
  const aims = AIMS[r.no]
  if (aims) {
    facts.push({ label: { de: "Was ist das?", en: "What is this?" }, value: about })
    about = aims.about
  }
  const lists = INITIATORS[r.no]
  const view: DetailView = {
    ref: { domain: "participation", id: `volk:${r.no}` },
    kind: STAGE[r.stage] ?? same(r.stage),
    title: r.title,
    status,
    about,
    forYou,
    action: open && r.stage === "initiative" && lists ? { label: { de: "Unterschriftenlisten bei den Initiatoren ↗", en: "Signature lists from the initiators ↗" }, url: lists } : open ? { label: { de: "Mehr bei der Stadt ↗", en: "More from the city ↗" }, url: VOLK_PAGE } : undefined,
    facts,
    officialLink: { url: VOLK_PAGE, owner: "city", pdf: false },
    sources: [{ url: r.source, fetchedAt: r.lastSeen.toISOString(), licence: "Landeswahlamt Hamburg, Übersicht der Volksabstimmungen" }],
  }
  return {
    id: `volk:${r.no}`,
    view,
    sub: { de: `Ganz Hamburg · ${status!.label.de}`, en: `All Hamburg · ${status!.label.en}` },
    scope: "city",
    date: deadline ?? undefined,
    ongoing: open,
  }
}

/** Running procedures (open now) and the others still listed as current. */
export async function volkFor(now = new Date()): Promise<{ live: ListItem[]; other: ListItem[] }> {
  const rows = await db().select().from(volk).orderBy(volk.no)
  const items = rows.map((r) => volkItem(r, now))
  return { live: items.filter((i) => i.ongoing), other: items.filter((i) => !i.ongoing) }
}

/** "Wohin mit meinem Anliegen?" for your Bezirk (guide.ts). */
export function guide(bezirk: string): ListItem[] {
  return guideFor(bezirk, BV_PAGES[bezirk], `https://bv-hh.de/${bezirkSlug(bezirk)}/calendar`)
}

/** Ways to have a say without an online survey. Editorial, reviewed content (no AI). */
export function channelsFor(bezirk: string, stadtteil: string | null): ListItem[] {
  const bv = `Bezirksversammlung ${bezirk}`
  const page = BV_PAGES[bezirk]
  const calendar = `https://bv-hh.de/${bezirkSlug(bezirk)}/calendar`
  const mitte = bezirk === "Hamburg-Mitte"
  const out: ListItem[] = []

  const eingabe: DetailView = {
    ref: { domain: "participation", id: "ch:eingabe" },
    kind: { de: "So kannst du mitreden", en: "How to have a say" },
    title: "Eingabe an die Bezirksversammlung",
    about: {
      de: "Du schreibst der Bezirkspolitik dein Anliegen, deine Bitte oder Beschwerde. Die Politik muss sich damit befassen.",
      en: "You write to district politicians with your idea, request or complaint, and they have to deal with it.",
    },
    facts: [
      {
        label: { de: "Wie geht das?", en: "How does it work?" },
        value: mitte
          ? {
              de: "Per E-Mail an bezirksversammlung@hamburg-mitte.hamburg.de oder per Brief an Caffamacherreihe 1-3, 20355 Hamburg",
              en: "By email to bezirksversammlung@hamburg-mitte.hamburg.de or by post to Caffamacherreihe 1-3, 20355 Hamburg",
            }
          : {
              de: "Schriftlich an die Bezirksversammlung. Adresse und Online-Formular stehen auf der Seite des Bezirks.",
              en: "In writing to the district council. Address and online form are on the district's page.",
            },
      },
      { label: { de: "Wer hört zu?", en: "Who listens?" }, value: same(bv) },
    ],
    officialLink: mitte
      ? { url: "https://www.hamburg.de/politik-und-verwaltung/bezirke/mitte/bezirksversammlung/eingaben-online-67142", owner: "city", pdf: false }
      : page
        ? { url: page, owner: "city", pdf: false }
        : undefined,
    sources: [],
  }
  out.push({ id: "ch:eingabe", view: eingabe, sub: same(bv), scope: "bezirk" })

  const frage: DetailView = {
    ref: { domain: "participation", id: "ch:fragestunde" },
    kind: { de: "So kannst du mitreden", en: "How to have a say" },
    title: "Frage in der Sitzung stellen",
    about: {
      de: "Die Sitzungen der Bezirksversammlung sind öffentlich. Am Anfang gibt es eine Fragestunde, in der du den Fraktionen direkt Fragen zu Themen aus dem Bezirk stellen kannst.",
      en: "District council meetings are public. They start with a question time where you can ask the party groups directly about local issues.",
    },
    facts: [
      {
        label: { de: "Wie geht das?", en: "How does it work?" },
        value: { de: "Geh einfach hin. Die Termine stehen im Sitzungskalender.", en: "Just go. Dates are in the meeting calendar." },
      },
      { label: { de: "Wer hört zu?", en: "Who listens?" }, value: same(bv) },
    ],
    officialLink: { url: calendar, owner: "portal", pdf: false },
    sources: [],
  }
  out.push({ id: "ch:fragestunde", view: frage, sub: same(bv), scope: "bezirk" })

  if (mitte && stadtteil === "Hamm") {
    const beirat: DetailView = {
      ref: { domain: "participation", id: "ch:quartiersbeirat-osterbrook" },
      kind: { de: "So kannst du mitreden", en: "How to have a say" },
      title: "Quartiersbeirat Osterbrookviertel",
      about: {
        de: "Ein Beirat für das Viertel in Hamm-Süd. Leute aus dem Quartier treffen sich regelmäßig und reden mit, was dort passieren soll.",
        en: "A council for the Hamm-Süd neighbourhood. Locals meet regularly and have a say in what happens there.",
      },
      facts: [
        {
          label: { de: "Wie geht das?", en: "How does it work?" },
          value: {
            de: "Kontakt über das Bezirksamt Hamburg-Mitte oder die Geschäftsstelle freiRAUMschaffen, beide stehen auf der Seite der Stadt",
            en: "Contact via the Hamburg-Mitte district office or the freiRAUMschaffen office, both listed on the city's page",
          },
        },
        { label: { de: "Wer hört zu?", en: "Who listens?" }, value: { de: "Leute aus dem Viertel", en: "People from the neighbourhood" } },
      ],
      officialLink: {
        url: "https://www.hamburg.de/politik-und-verwaltung/bezirke/mitte/themen/planen-bauen-wohnen/hamburg-mitte-stadtteilentwicklung-68610",
        owner: "city",
        pdf: false,
      },
      sources: [],
    }
    out.push({ id: "ch:quartiersbeirat-osterbrook", view: beirat, sub: { de: "Hamm-Süd", en: "Hamm-Süd" }, scope: "near" })
  }
  return out
}

export type PlanHearing = {
  planKey: string
  kind: string
  /** Last day to comment (Auslegung) or the date of the meeting (Plandiskussion). */
  until: Date | null
  hearingAt: Date | null
  place: string | null
  link: string
}

/** Participation on Bebauungspläne (DiPlanBeteiligung, Amtlicher Anzeiger), by plan key, newest first, so a plan can say "Kann ich mitreden?". */
export async function planHearings(keys: string[]): Promise<Map<string, PlanHearing[]>> {
  const out = new Map<string, PlanHearing[]>()
  if (!keys.length) return out
  const rows = await db()
    .select()
    .from(hearings)
    .where(inArray(hearings.planKey, keys))
    .orderBy(sql`coalesce(${hearings.hearingAt}, ${hearings.objectionUntil}, ${hearings.endsAt}) desc nulls last`)
  for (const h of rows) {
    if (!h.planKey) continue
    const list = out.get(h.planKey) ?? []
    list.push({ planKey: h.planKey, kind: h.kind, until: h.objectionUntil ?? h.endsAt, hearingAt: h.hearingAt, place: h.place, link: h.link })
    out.set(h.planKey, list)
  }
  return out
}
