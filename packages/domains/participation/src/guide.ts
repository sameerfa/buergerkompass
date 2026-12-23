// "Wohin mit meinem Anliegen?": which official way fits which concern, what happens afterwards and how long
// it takes. Editorial, reviewed content (no AI), checked against the official pages on 16.12.2026.
// The app never submits anything itself; it names the right place and is honest about the outcome
// (thesen-hypothesen.md, These 12; beteiligungswege-missbrauchsschutz.md).

import type { DetailView, IconName, ListItem, Localized } from "@workspace/shared-kernel"

const same = (s: string): Localized => ({ de: s, en: s })
const KIND: Localized = { de: "Wohin mit meinem Anliegen?", en: "Where to take your concern" }
const CHECKED = "2026-12-16"

const LINKS = {
  meldeMichel: "https://www.hamburg.de/verkehr/melde-michel",
  service115: "https://www.hamburg.de/service/info/111290658/",
  fragDenMichel: "https://fdm-live.hamburg.de/chat",
  transparenzFaq: "https://www.hamburg.de/politik-und-verwaltung/behoerden/bjv/services/faqs-hmbtg-215608",
  transparenzportal: "https://transparenz.hamburg.de",
  eingabeBuergerschaft: "https://www.hamburg.de/service/info/11255943/",
  abgeordnetenwatch: "https://www.abgeordnetenwatch.de/hamburg",
  volksabstimmungen: "https://www.hamburg.de/politik-und-verwaltung/behoerden/behoerde-fuer-inneres-und-sport/volksabstimmungen-102484",
}

type Entry = {
  id: string
  /** The concern, in the user's words. */
  title: string
  /** Required, so the list can be scanned by its icons. */
  icon: IconName
  /** Where to go, short (list row). */
  where: Localized
  about: Localized
  facts: DetailView["facts"]
  action: DetailView["action"]
  official: string
}

function item(e: Entry): ListItem {
  const view: DetailView = {
    ref: { domain: "participation", id: `guide:${e.id}` },
    kind: KIND,
    title: e.title,
    about: e.about,
    action: e.action,
    facts: [...e.facts, { label: { de: "Geprüft", en: "Checked" }, value: same(new Date(CHECKED).toLocaleDateString("de-DE")) }],
    officialLink: { url: e.official, owner: "city", pdf: false },
    sources: [],
  }
  return { id: `guide:${e.id}`, view, sub: e.where, icon: e.icon, scope: "city" }
}

/**
 * The guide for a Bezirk. Order: from the most frequent, simplest concern to the biggest lever.
 * `bvPage` and `calendar` are the Bezirksversammlung's pages (see channelsFor).
 */
export function guideFor(bezirk: string, bvPage: string | undefined, calendar: string): ListItem[] {
  const bv = `Bezirksversammlung ${bezirk}`
  const entries: Entry[] = [
    {
      id: "kaputt",
      icon: "broken",
      title: "Etwas ist kaputt oder verschmutzt",
      where: { de: "Melde-Michel", en: "Melde-Michel" },
      about: {
        de: "Kaputte Laterne, Schlagloch, defekte Bank im Park oder am Spielplatz: Das meldest du online beim Melde-Michel, mit Foto und Ort. Sperrmüll und wilden Müll kümmert sich die Stadtreinigung.",
        en: "Broken street light, pothole, damaged bench or playground: report it online at the Melde-Michel, with a photo and location. Fly-tipping and bulky waste are handled by the city cleaning service.",
      },
      facts: [
        { label: { de: "Wer kümmert sich?", en: "Who takes care?" }, value: { de: "Die zuständige Stelle der Stadt, der Melde-Michel leitet weiter", en: "The responsible city office; the Melde-Michel forwards it" } },
        {
          label: { de: "Was passiert danach?", en: "What happens next?" },
          value: {
            de: "Die Meldung wird innerhalb von zwei Arbeitstagen geprüft. In 80 Prozent der Fälle kommt danach innerhalb von zehn Arbeitstagen eine Rückmeldung, wie es weitergeht.",
            en: "The report is checked within two working days. In 80 percent of cases you then hear within ten working days what will happen.",
          },
        },
        { label: { de: "Im Notfall", en: "Emergencies" }, value: { de: "Nicht über den Melde-Michel: Polizei 110, Feuerwehr 112", en: "Not via the Melde-Michel: police 110, fire brigade 112" } },
      ],
      action: { label: { de: "Zum Melde-Michel ↗", en: "Open Melde-Michel ↗" }, url: LINKS.meldeMichel },
      official: LINKS.meldeMichel,
    },
    {
      id: "zustaendig",
      icon: "unsure",
      title: "Ich weiß nicht, wer zuständig ist",
      where: { de: "Behördennummer 115", en: "Public service number 115" },
      about: {
        de: "Unter der 115 bekommst du Auskunft zu allen Leistungen der Hamburger Verwaltung, egal welche Behörde zuständig ist. Online hilft der Chat „Frag den Michel“.",
        en: "The 115 number answers questions about all Hamburg public services, whichever authority is responsible. Online, the “Frag den Michel” chat helps.",
      },
      facts: [
        { label: { de: "Wann erreichbar?", en: "When?" }, value: { de: "Montag bis Freitag, 7 bis 19 Uhr", en: "Monday to Friday, 7 am to 7 pm" } },
        { label: { de: "Was passiert danach?", en: "What happens next?" }, value: { de: "Du erfährst die zuständige Stelle und den Weg dorthin.", en: "You learn which office is responsible and how to reach it." } },
      ],
      action: { label: { de: "Chat „Frag den Michel“ ↗", en: "“Frag den Michel” chat ↗" }, url: LINKS.fragDenMichel },
      official: LINKS.service115,
    },
    {
      id: "wissen",
      icon: "search",
      title: "Ich will wissen, was die Behörde weiß",
      where: { de: "Transparenzgesetz", en: "Transparency Act" },
      about: {
        de: "Gutachten, Verträge, Senatsbeschlüsse: Vieles steht schon im Transparenzportal. Fehlt etwas, kannst du bei der zuständigen Behörde einen Antrag nach dem Hamburgischen Transparenzgesetz stellen, ohne Begründung.",
        en: "Expert reports, contracts, Senate decisions: much is already in the transparency portal. If something is missing, you can ask the responsible authority under Hamburg's Transparency Act, without giving a reason.",
      },
      facts: [
        { label: { de: "Wie?", en: "How?" }, value: { de: "Möglichst schriftlich, per Brief oder E-Mail. Beschreibe so genau wie möglich, was du suchst.", en: "Preferably in writing, by letter or email. Describe as precisely as you can what you are looking for." } },
        {
          label: { de: "Wie lange?", en: "How long?" },
          value: { de: "In der Regel binnen eines Monats, bei schwierigen Anfragen bis zu einen Monat länger.", en: "Usually within a month; complex requests can take up to a month longer." },
        },
        { label: { de: "Gut zu wissen", en: "Good to know" }, value: { de: "Einfache Auskünfte sind gebührenfrei. Manches darf die Behörde nicht herausgeben, das muss sie begründen.", en: "Simple information is free. Some information may not be released; the authority must explain why." } },
      ],
      action: { label: { de: "Im Transparenzportal suchen ↗", en: "Search the transparency portal ↗" }, url: LINKS.transparenzportal },
      official: LINKS.transparenzFaq,
    },
    {
      id: "unzufrieden",
      icon: "complaint",
      title: "Ich bin unzufrieden mit einer Behörde",
      where: { de: "Eingabe an die Bürgerschaft", en: "Petition to the Hamburg parliament" },
      about: {
        de: "Sprich zuerst die Behörde selbst an. Hast du einen Bescheid bekommen, steht darin, ob und bis wann du Widerspruch einlegen kannst; diese Frist gilt. Hilft das nicht, kannst du dich mit einer Eingabe an die Bürgerschaft wenden.",
        en: "First contact the authority itself. If you received a formal decision, it states whether and until when you can object; that deadline applies. If that doesn't help, you can send a petition to the Hamburg parliament.",
      },
      facts: [
        {
          label: { de: "Was passiert danach?", en: "What happens next?" },
          value: { de: "Der Eingabenausschuss der Bürgerschaft befasst sich mit deinem Anliegen und teilt dir das Ergebnis mit.", en: "The parliament's petitions committee deals with your concern and tells you the result." },
        },
        { label: { de: "Wer darf?", en: "Who can?" }, value: { de: "Alle, auch ohne deutsche Staatsangehörigkeit, allein oder gemeinsam mit anderen.", en: "Anyone, also without German citizenship, alone or together with others." } },
      ],
      action: { label: { de: "Zur Eingabe ↗", en: "Send a petition ↗" }, url: LINKS.eingabeBuergerschaft },
      official: LINKS.eingabeBuergerschaft,
    },
    {
      id: "viertel",
      icon: "idea",
      title: "Ich habe eine Idee für mein Viertel",
      where: same(bv),
      about: {
        de: `Für Spielplätze, Grünanlagen, Straßen im Bezirk und vieles mehr ist die ${bv} da. Du kannst ihr eine Eingabe schreiben, in der Fragestunde zu Beginn der Sitzung fragen oder Abgeordnete der Bezirksversammlung ansprechen. Sie können daraus einen Antrag machen.`,
        en: `The ${bv} deals with playgrounds, parks, local streets and much more. You can write to it, ask in the question time at the start of its meetings, or approach its members, who can turn your idea into a motion.`,
      },
      facts: [
        {
          label: { de: "Was passiert danach?", en: "What happens next?" },
          value: {
            de: "Die Bezirksversammlung kann beschließen oder eine Empfehlung an die zuständige Behörde geben. Ob der Bezirk selbst entscheiden darf, steht in der App an jedem Vorgang.",
            en: "The district council can decide or recommend to the responsible authority. Whether the district may decide itself is shown on each case in the app.",
          },
        },
        { label: { de: "Sitzungstermine", en: "Meeting dates" }, value: { de: "Im Sitzungskalender der Bezirksversammlung", en: "In the district council's meeting calendar" } },
      ],
      action: { label: { de: "Sitzungskalender ↗", en: "Meeting calendar ↗" }, url: calendar },
      official: bvPage ?? calendar,
    },
    {
      id: "stadt",
      icon: "parliament",
      title: "Ich will etwas für ganz Hamburg ändern",
      where: { de: "Bürgerschaft, Abgeordnete", en: "Parliament, MPs" },
      about: {
        de: "Für Landesthemen wie Schulen, Mieten oder den Nahverkehr ist die Bürgerschaft zuständig. Schreib den Abgeordneten deines Wahlkreises (zu finden unter „Parteien“) oder frag sie öffentlich auf abgeordnetenwatch.de. Der große Weg ist eine Volksinitiative.",
        en: "State matters such as schools, rents or public transport are for the Hamburg parliament. Write to the MPs of your constituency (see “Parties”) or ask them publicly on abgeordnetenwatch.de. The big lever is a citizens' initiative.",
      },
      facts: [
        { label: { de: "Was passiert danach?", en: "What happens next?" }, value: { de: "Abgeordnete müssen nicht antworten, die meisten tun es aber. Eine Antwort ist noch keine Entscheidung.", en: "MPs don't have to answer, but most do. An answer is not yet a decision." } },
        {
          label: { de: "Volksinitiative", en: "Citizens' initiative" },
          value: { de: "Braucht 10.000 Unterschriften. Danach muss sich die Bürgerschaft damit befassen; ein Volksentscheid ist erst nach weiteren Stufen möglich.", en: "Needs 10,000 signatures. The parliament then has to deal with it; a referendum is only possible after further stages." },
        },
      ],
      action: { label: { de: "Auf abgeordnetenwatch fragen ↗", en: "Ask on abgeordnetenwatch ↗" }, url: LINKS.abgeordnetenwatch },
      official: LINKS.volksabstimmungen,
    },
  ]
  return entries.map(item)
}
