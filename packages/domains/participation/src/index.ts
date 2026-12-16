import { desc, sql } from "drizzle-orm"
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

import { hearings, surveys } from "./schema"

export { hearings, surveys } from "./schema"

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

/** A deadline to have a say: shown with the official dates and text, never rewritten. */
export function hearingItem(r: HearingRow, near = false, now = new Date()): ListItem {
  const diplan = r.source === "diplan"
  const start = r.startsAt ? berlinDay(r.startsAt) : undefined
  const end = r.endsAt ? berlinDay(r.endsAt) : undefined
  const upcoming = !!r.startsAt && r.startsAt > now
  const ended = !!r.endsAt && r.endsAt < now
  const where: Localized = same(r.bezirk ?? "Hamburg")
  const facts: DetailView["facts"] = [{ label: { de: "Wo?", en: "Where?" }, value: where }]
  if (start || end) {
    facts.push({
      label: diplan ? { de: "Stellungnahme möglich", en: "Comments open" } : { de: "Unterlagen liegen aus", en: "Documents on display" },
      value: {
        de: [start && formatDate(start).de, end && formatDate(end).de].filter(Boolean).join(" – "),
        en: [start && formatDate(start).en, end && formatDate(end).en].filter(Boolean).join(" – "),
      },
    })
  }
  if (!diplan) {
    facts.push({
      label: { de: "Bis wann Einwendungen?", en: "Objections until?" },
      value: {
        de: "Die Frist steht in der amtlichen Bekanntmachung. Sie endet oft erst einige Wochen nach der Auslegung.",
        en: "The deadline is in the official notice. It often ends a few weeks after the display period.",
      },
    })
  }
  if (r.hearingAt) {
    const h = berlinDay(r.hearingAt)
    facts.push({ label: { de: "Erörterungstermin", en: "Public hearing" }, value: formatDate(h) })
  }
  if (r.responsible) facts.push({ label: { de: "Wer ist zuständig?", en: "Who is responsible?" }, value: same(r.responsible) })

  const untilDe = end ? formatDate(end, "dayShort").de : ""
  const untilEn = end ? formatDate(end, "dayShort").en : ""
  const view: DetailView = {
    ref: { domain: "participation", id: r.id },
    kind: diplan
      ? { de: "Bauleitplan im Entwurf", en: "Draft land-use plan" }
      : { de: "Großes Vorhaben mit Umweltprüfung", en: "Major project with environmental assessment" },
    title: r.title,
    status: ended
      ? { label: { de: "Beendet", en: "Ended" }, tone: "neutral" }
      : upcoming
        ? { label: { de: `Ab ${formatDate(start!, "dayShort").de}`, en: `From ${formatDate(start!, "dayShort").en}` }, tone: "neutral" }
        : diplan
          ? { label: { de: "Stellungnahme möglich", en: "Comments open" }, tone: "open" }
          : { label: { de: "Unterlagen liegen aus", en: "Documents on display" }, tone: "open" },
    // Official text from the planning office or the authority, as published.
    about: r.about ? same(r.about) : undefined,
    forYou: ended
      ? undefined
      : diplan
        ? {
            de: `${upcoming ? "Sobald die Beteiligung startet, kannst" : "Du kannst"} du die Pläne online ansehen und ${end ? `bis ${untilDe} ` : ""}eine Stellungnahme abgeben, online, per E-Mail oder schriftlich. Jede Stellungnahme, die rechtzeitig eingeht, wird geprüft.`,
            en: `${upcoming ? "Once it starts, you can" : "You can"} look at the plans online and send a comment${end ? ` until ${untilEn}` : ""}, online, by email or in writing. Every comment that arrives in time is considered.`,
          }
        : {
            de: `Die Unterlagen zum Vorhaben liegen ${end ? `bis ${untilDe} ` : ""}aus. Wer betroffen ist, kann Einwendungen erheben. Wie und bis wann, steht in der amtlichen Bekanntmachung.`,
            en: `The project documents are on display${end ? ` until ${untilEn}` : ""}. Anyone affected can raise objections. How and until when is set out in the official notice.`,
          },
    action: ended
      ? undefined
      : diplan
        ? { label: { de: "Stellungnahme abgeben ↗", en: "Send a comment ↗" }, url: r.link }
        : { label: { de: r.notice ? "Bekanntmachung lesen ↗" : "Unterlagen ansehen ↗", en: r.notice ? "Read the notice ↗" : "See the documents ↗" }, url: r.notice ?? r.link },
    facts,
    officialLink: { url: r.link, owner: "official", pdf: false },
    sources: [
      diplan
        ? { url: "https://hh.beteiligung.diplanung.de", fetchedAt: r.lastSeen.toISOString(), licence: "DiPlanBeteiligung, Freie und Hansestadt Hamburg" }
        : { url: "https://www.uvp-verbund.de", fetchedAt: r.lastSeen.toISOString(), licence: "UVP-Verbundportal der Länder" },
    ],
  }
  const when: Localized | undefined = ended
    ? undefined
    : upcoming
      ? { de: `ab ${formatDate(start!, "dayShort").de}`, en: `from ${formatDate(start!, "dayShort").en}` }
      : end
        ? { de: `noch bis ${untilDe}`, en: `open until ${untilEn}` }
        : undefined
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

/** Running and upcoming deadlines in your Bezirk or near you, the soonest end first. */
export async function hearingsFor(opts: { lat: number; lon: number; bezirk: string }) {
  const pt = sql`ST_SetSRID(ST_MakePoint(${opts.lon}, ${opts.lat}), 4326)::geography`
  const near = sql<boolean>`coalesce(ST_DWithin(${hearings.geom}::geography, ${pt}, ${NEAR_RADIUS_M}), false)`
  const rows = await db()
    .select({ h: hearings, near })
    .from(hearings)
    .where(sql`${hearings.endsAt} >= now() and (${hearings.bezirk} = ${opts.bezirk} or ${near})`)
    .orderBy(hearings.endsAt)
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
