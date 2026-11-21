// Party positions on 5 topics. Editorial, reviewed content: short paraphrases (not quotes) of the
// sources named per topic. Never AI-written (ADR-006). Order = seats in the Bürgerschaft.
import type { Localized } from "@workspace/shared-kernel"

export type PartyKey = "spd" | "cdu" | "gruene" | "linke" | "afd"
export type TopicKey = "wohnen" | "verkehr" | "bildung" | "klima" | "sicherheit" | "wirtschaft" | "migration" | "gesundheit"
type Position = { na?: boolean; de: string[]; en: string[] }
type Topic = { src: Localized; url: string } & Record<PartyKey, Position>

export const PARTIES: {
  order: PartyKey[]
  names: Record<PartyKey, string>
  seats: Record<PartyKey, number>
  topics: Record<TopicKey, Topic>
} = {
      order: ["spd", "cdu", "gruene", "linke", "afd"],
      names: { spd: "SPD", cdu: "CDU", gruene: "GRÜNE", linke: "Die Linke", afd: "AfD" },
      seats: { spd: 45, cdu: 26, gruene: 25, linke: 15, afd: 9 },
      topics: {
        wirtschaft: {
          src: { de: "Quelle: ZDFheute, Überblick über die Parteien zur Bürgerschaftswahl, Feb. 2025.", en: "Source: ZDFheute, overview of the parties for the Bürgerschaft election, Feb 2025." },
          url: "https://www.zdfheute.de/politik/deutschland/buergerschaftswahl-hamburg-2025-parteien-100.html",
          spd: { de: ["Hafen mit Landstrom für Schiffe fast abgasfrei machen.", "Mehr Weiterbildung und Fachkräfte, auch aus dem Ausland, in gute Arbeit bringen."], en: ["Make the port almost emission-free with shore power for ships.", "More further training, and get skilled workers, including from abroad, into good jobs."] },
          cdu: { de: ["Gegen den Fachkräftemangel: mehr duale Ausbildung und gezielte Zuwanderung von Fachkräften."], en: ["Against the skills shortage: more vocational training and targeted immigration of skilled workers."] },
          gruene: { de: ["Wirtschaft klimafreundlich umbauen, damit Hamburg innovativ und wettbewerbsfähig bleibt.", "Ausbildung attraktiver machen."], en: ["Rebuild the economy in a climate-friendly way so Hamburg stays innovative and competitive.", "Make apprenticeships more attractive."] },
          linke: { de: ["15 € Mindestlohn in städtischen Betrieben.", "Öffentliche Aufträge stärker an Tarifverträge binden."], en: ["€15 minimum wage in city-owned companies.", "Tie public contracts more closely to collective wage agreements."] },
          afd: { na: true, de: [], en: [] }
        },
        migration: {
          src: { de: "Quelle: ZDFheute, Überblick über die Parteien zur Bürgerschaftswahl, Feb. 2025.", en: "Source: ZDFheute, overview of the parties for the Bürgerschaft election, Feb 2025." },
          url: "https://www.zdfheute.de/politik/deutschland/buergerschaftswahl-hamburg-2025-parteien-100.html",
          spd: { de: ["Zuwanderung gezielt steuern, Straftäter ohne Bleiberecht häufiger abschieben.", "Zugewanderte schneller in Arbeit bringen."], en: ["Manage immigration in a targeted way, deport more offenders without a right to stay.", "Get newcomers into work faster."] },
          cdu: { de: ["Zuwanderung begrenzen und schneller abschieben.", "Weniger Leistungen für Asylbewerber."], en: ["Limit immigration and deport faster.", "Lower benefits for asylum seekers."] },
          gruene: { de: ["Ausländischen Fachkräften den Weg in den Arbeitsmarkt leichter machen."], en: ["Make it easier for skilled workers from abroad to get into the job market."] },
          linke: { de: ["Geflüchtete dezentral unterbringen, also verteilt über die Stadt."], en: ["House refugees in a decentralised way, spread across the city."] },
          afd: { de: ["Ausländer ausweisen, die zu einer Haftstrafe verurteilt werden.", "Ausreisepflichtige konsequent abschieben."], en: ["Expel foreigners sentenced to prison.", "Consistently deport people who are obliged to leave."] }
        },
        gesundheit: {
          src: { de: "Quelle: ZDFheute, Überblick über die Parteien zur Bürgerschaftswahl, Feb. 2025.", en: "Source: ZDFheute, overview of the parties for the Bürgerschaft election, Feb 2025." },
          url: "https://www.zdfheute.de/politik/deutschland/buergerschaftswahl-hamburg-2025-parteien-100.html",
          spd: { na: true, de: [], en: [] },
          cdu: { na: true, de: [], en: [] },
          gruene: { de: ["Mehr Gesundheitsangebote direkt im Stadtteil („Stadt der kurzen Wege“)."], en: ["More health services right in the neighbourhood (\"city of short distances\")."] },
          linke: { de: ["Städtische Gesundheitszentren in ärmeren Stadtteilen.", "Krankenhäuser zurück in öffentliche Hand."], en: ["City-run health centres in poorer neighbourhoods.", "Bring hospitals back into public ownership."] },
          afd: { na: true, de: [], en: [] }
        },
        bildung: {
          src: { de: "Quelle: ZDFheute, Überblick über die Parteien zur Bürgerschaftswahl, Feb. 2025.", en: "Source: ZDFheute, overview of the parties for the Bürgerschaft election, Feb 2025." },
          url: "https://www.zdfheute.de/politik/deutschland/buergerschaftswahl-hamburg-2025-parteien-100.html",
          spd: { de: ["Mehr Kitas und Ganztagsschulen, mehr Sprachförderung.", "Mehr komplett digitale Schulen, damit alle Kinder die gleichen Chancen haben."], en: ["More daycare and all-day schools, more language support.", "More fully digital schools so every child gets the same chances."] },
          cdu: { de: ["Kostenlose Kita ausbauen.", "Wer nach der 4. Klasse beim Lesen, Schreiben oder Rechnen das Minimum nicht schafft, wiederholt das Jahr."], en: ["Expand free daycare.", "Pupils who miss minimum reading, writing or maths standards after year 4 repeat the year."] },
          gruene: { de: ["Mehr Geld für die Ausbildung von Erzieher:innen, 6 Stunden Kita am Tag per Gesetz garantiert.", "Schulen nach sozialer Lage ausstatten: wo es schwerer ist, gibt es mehr."], en: ["More money to train daycare staff, 6 hours of daycare a day guaranteed by law.", "Fund schools by social need: harder areas get more."] },
          linke: { de: ["8 Stunden Kita für alle Kinder als Grundangebot.", "Gegen das gegliederte Schulsystem."], en: ["8 hours of daycare for every child as the baseline.", "Against the tiered school system."] },
          afd: { de: ["Mehr Leistung und Disziplin in der Schule.", "Kopftuchverbot in Schulen und anderen öffentlichen Einrichtungen."], en: ["More performance and discipline in schools.", "Ban headscarves in schools and other public institutions."] }
        },
        klima: {
          src: { de: "Quelle: ZDFheute, Überblick über die Parteien zur Bürgerschaftswahl, Feb. 2025.", en: "Source: ZDFheute, overview of the parties for the Bürgerschaft election, Feb 2025." },
          url: "https://www.zdfheute.de/politik/deutschland/buergerschaftswahl-hamburg-2025-parteien-100.html",
          spd: { de: ["Hamburg spätestens 2045 klimaneutral.", "Hafen fast ohne Abgase, vor allem durch mehr Landstrom für Schiffe."], en: ["Hamburg climate-neutral by 2045 at the latest.", "A port with almost no emissions, mainly via more shore power for ships."] },
          cdu: { na: true, de: [], en: [] },
          gruene: { de: ["Hamburg schon 2040 klimaneutral, Energiewende schneller machen.", "Klimaschutz sozial gestalten, damit er sich alle leisten können."], en: ["Hamburg climate-neutral by 2040, speed up the energy transition.", "Make climate measures socially fair so everyone can afford them."] },
          linke: { de: ["Hamburg spätestens 2035 klimaneutral.", "Bus und Bahn für alle kostenlos."], en: ["Hamburg climate-neutral by 2035 at the latest.", "Free buses and trains for everyone."] },
          afd: { na: true, de: [], en: [] }
        },
        sicherheit: {
          src: { de: "Quelle: ZDFheute, Überblick über die Parteien zur Bürgerschaftswahl, Feb. 2025.", en: "Source: ZDFheute, overview of the parties for the Bürgerschaft election, Feb 2025." },
          url: "https://www.zdfheute.de/politik/deutschland/buergerschaftswahl-hamburg-2025-parteien-100.html",
          spd: { de: ["Straftäter ohne Bleiberecht häufiger abschieben.", "Zuwanderung gezielt steuern."], en: ["Deport more offenders without a right to stay.", "Manage immigration in a targeted way."] },
          cdu: { de: ["Hamburg soll die sicherste Großstadt Deutschlands werden: mehr Polizei auf der Straße, mehr Befugnisse, Bezirkliche Ordnungsdienste wieder einführen.", "Videoüberwachung und Waffenverbotszonen an Kriminalitäts-Hotspots, schneller abschieben."], en: ["Make Hamburg Germany's safest big city: more police on the street, more powers, bring back district enforcement officers.", "Video surveillance and weapons-ban zones at crime hotspots, faster deportations."] },
          gruene: { na: true, de: [], en: [] },
          linke: { na: true, de: [], en: [] },
          afd: { de: ["Mehr Geld und Personal für die Polizei, konsequente Strafverfolgung.", "Strafmündigkeit ab 12, Ausländer mit Haftstrafe ausweisen."], en: ["More money and staff for the police, consistent prosecution.", "Criminal responsibility from age 12, expel foreigners sentenced to prison."] }
        },
        wohnen: {
          src: { de: "Quelle: MieterJournal, Dez. 2024. Gleiche Fragen an die Wohnungsbau-Fachleute aller Parteien.", en: "Source: MieterJournal, Dec 2024. Same questions to each party's housing expert." },
          url: "https://www.mieterjournal.de/buergerschaftswahl-2025/",
          spd: { de: ["Mietpreisbremse verlängern, Obergrenze für Mieterhöhungen auf 11 % senken, Indexmieten (steigen mit der Inflation) begrenzen.", "Weiter im Drittelmix bauen (je ein Drittel Sozial-, Miet- und Eigentumswohnungen), bei großen Projekten 50 % geförderte Wohnungen. Baukosten um ein Drittel senken."],
                 en: ["Extend the rent brake, lower the cap on rent rises to 11%, limit index-linked rents.", "Keep building with the one-third mix (social, rental and owned flats in equal parts), 50% subsidised flats in big projects. Cut building costs by a third."] },
          cdu: { de: ["Schneller bauen: weniger Bürokratie, digitale Genehmigungen, flexiblere Standards.", "Drittelmix lockern, Eigentum fördern („Hamburg-Geld“, günstigere Kredite, weniger Grunderwerbsteuer)."],
                 en: ["Build faster: less red tape, digital permits, more flexible standards.", "Loosen the one-third mix, help people buy homes (\"Hamburg-Geld\", cheaper loans, lower transfer tax)."] },
          gruene: { de: ["3.500 geförderte Wohnungen pro Jahr, später 5.000. Sozialbindung auf 40 Jahre verlängern.", "Gegen Mietwucher und Indexmieten, Lücken in der Mietpreisbremse schließen."],
                    en: ["3,500 subsidised flats a year, later 5,000. Keep them affordable for 40 years.", "Fight rent gouging and index-linked rents, close loopholes in the rent brake."] },
          linke: { de: ["Mietenstopp und Mietendeckel, Miete höchstens ein Drittel des Einkommens.", "5.000 Sozialwohnungen pro Jahr, Indexmieten abschaffen, Vergesellschaftung großer Konzerne prüfen."],
                   en: ["Rent freeze and rent cap, rent at most a third of income.", "5,000 social flats a year, scrap index-linked rents, look at socialising big landlords."] },
          afd: { de: ["Bauvorschriften abbauen, Mietmarkt deregulieren, gegen mehr Bebauung in bestehenden Vierteln.", "Eigentum über ein „Einheimischenmodell“ fördern, eigenes Hamburger Wohngeld, weniger Zuzug."],
                 en: ["Cut building rules, deregulate the rental market, against more building in existing neighbourhoods.", "Help locals buy via a \"locals-first\" model, own Hamburg housing benefit, less migration."] }
        },
        verkehr: {
          src: { de: "Quelle: t-online Hamburg, Vergleich der Wahlprogramme, Feb. 2025.", en: "Source: t-online Hamburg, comparison of the election programmes, Feb 2025." },
          url: "https://hamburg.t-online.de/region/hamburg/id_100610712/verkehr-hamburg-das-planen-spd-cdu-gruene-und-co-buergerschaftswahl.html",
          spd: { de: ["„Hamburg-Takt“: die meisten Verkehrsmittel alle 5 Minuten, mehr XpressBusse und hvv switch.", "Kein genereller Abbau von Fahrspuren und Parkplätzen, stattdessen ein „Masterplan Parken“."],
                 en: ["\"Hamburg-Takt\": most transport every 5 minutes, more express buses and hvv switch.", "No general removal of lanes and parking, a \"parking masterplan\" instead."] },
          cdu: { de: ["Weniger Stau durch bessere Baustellenplanung und smarte Ampeln. Hauptstraßen Tempo 50/60, Wohngebiete Tempo 30.", "Mehr Parkplätze und Ladesäulen, A20 bauen und A21 als Ostumfahrung."],
                 en: ["Less congestion via better roadworks planning and smart lights. Main roads 50/60 km/h, 30 in residential areas.", "More parking and charging points, build the A20 and the A21 as an eastern bypass."] },
          gruene: { de: ["Bis zu 80 % der Wege mit Bus, Bahn, Rad oder zu Fuß. Emissionsfreie Busse, mehr Angebote auf Abruf.", "Bessere Rad- und Fußwege, Parkgebühren nach Fahrzeuggröße."],
                    en: ["Up to 80% of trips by bus, train, bike or on foot. Zero-emission buses, more on-demand services.", "Better cycling and walking routes, parking fees by vehicle size."] },
          linke: { de: ["Klimaneutraler Verkehr bis spätestens 2035, Straßenbahn wieder einführen.", "Keine Preiserhöhungen im HVV, langfristig kostenloser Nahverkehr bis 2030."],
                   en: ["Climate-neutral transport by 2035 at the latest, bring back the tram.", "No HVV fare rises, free public transport by 2030 in the long run."] },
          afd: { de: ["Hauptverkehrsachsen erhalten, keine Radstreifen auf der Fahrbahn, gegen Straßenbahn.", "Gegen Fahrverbote und City-Maut, Parkplatzabbau stoppen. U4 nach Harburg schneller bauen."],
                 en: ["Keep main roads as they are, no bike lanes on the carriageway, against a tram.", "Against driving bans and a city toll, stop removing parking. Build the U4 to Harburg faster."] }
        }
      }
    }

export const TOPIC_LABELS: Record<TopicKey, Localized> = {
  wohnen: { de: "Wohnen", en: "Housing" },
  verkehr: { de: "Verkehr", en: "Transport" },
  bildung: { de: "Kita & Schule", en: "Daycare & school" },
  klima: { de: "Klima", en: "Climate" },
  sicherheit: { de: "Sicherheit", en: "Safety" },
  wirtschaft: { de: "Wirtschaft & Arbeit", en: "Economy & jobs" },
  migration: { de: "Migration", en: "Migration" },
  gesundheit: { de: "Gesundheit", en: "Health" },
}

export const TOPIC_ORDER: TopicKey[] = ["wohnen", "verkehr", "bildung", "klima", "sicherheit", "wirtschaft", "migration", "gesundheit"]

/** Fraction name as abgeordnetenwatch writes it → our key. */
export function partyKey(name: string | null): PartyKey | null {
  if (!name) return null
  const n = name.toLowerCase()
  if (n.startsWith("spd")) return "spd"
  if (n.startsWith("cdu")) return "cdu"
  if (n.includes("grüne") || n.includes("gruene")) return "gruene"
  if (n.includes("linke")) return "linke"
  if (n.startsWith("afd")) return "afd"
  return null
}
