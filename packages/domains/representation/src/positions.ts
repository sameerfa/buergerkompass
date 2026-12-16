// Party positions on 8 topics, from each party's programme for the Bürgerschaftswahl 2025.
// Editorial, reviewed content (ADR-006): short paraphrases (not quotes) with the PDF page they come from,
// (or chapter, see Point) so anyone can check them. Read and paraphrased 16.12.2026. Order = seats in the Bürgerschaft.
import type { Localized } from "@workspace/shared-kernel"

export type PartyKey = "spd" | "cdu" | "gruene" | "linke" | "afd"
export type TopicKey = "wohnen" | "verkehr" | "bildung" | "klima" | "sicherheit" | "wirtschaft" | "migration" | "gesundheit"
/**
 * One point of a programme: paraphrase plus where it is. `page` is the PDF page as the viewer counts it;
 * `chapter` is used where pages couldn't be checked in the PDF itself (AfD: the site blocks the app's browser).
 */
export type Point = { de: string; en: string; page?: number; chapter?: string }
type Position = { na?: true; points: Point[] }
export type Programme = { title: string; url: string; /** The PDF opens at a page via #page=N. */ pageLinks: boolean }

const p = (page: number, de: string, en: string): Point => ({ de, en, page })
const ch = (chapter: string, de: string, en: string): Point => ({ de, en, chapter })

export const PARTIES: {
  order: PartyKey[]
  names: Record<PartyKey, string>
  seats: Record<PartyKey, number>
  programmes: Record<PartyKey, Programme>
  topics: Record<TopicKey, Record<PartyKey, Position>>
} = {
  order: ["spd", "cdu", "gruene", "linke", "afd"],
  names: { spd: "SPD", cdu: "CDU", gruene: "GRÜNE", linke: "Die Linke", afd: "AfD" },
  seats: { spd: 45, cdu: 26, gruene: 25, linke: 15, afd: 9 },
  programmes: {
    spd: {
      title: "Hamburg vereint. SPD-Regierungsprogramm 2025–2030",
      url: "https://www.spd-hamburg.de/fileadmin-hamburg/Dokumente/Programme_und_Koalitionsvertraege/SPDRegierungsprogramm2025.pdf",
      pageLinks: true,
    },
    cdu: {
      title: "Auf die Inhalte kommt es an. Wahlprogramm der CDU Hamburg 2025",
      url: "https://www.kas.de/documents/d/geschichte-der-cdu/cdu-hamburg-unser-wahlprogramm-zur-buergerschaftswahl-2025",
      pageLinks: true,
    },
    gruene: {
      title: "Gute Gründe für Grün. Regierungsprogramm der GRÜNEN Hamburg ab 2025",
      url: "https://www.gruene-hamburg.de/wp-content/uploads/2024/11/GRUENE_HH_Regierungsprogramm2025.pdf",
      pageLinks: true,
    },
    linke: {
      title: "Gemeinsam für die Vielen. Wahlprogramm der Linken Hamburg 2025",
      url: "https://cloud.die-linke-hh.de/index.php/s/Wahlprogramm",
      pageLinks: false,
    },
    afd: {
      title: "Hamburg wieder normal. Wahlprogramm der AfD Hamburg 2025",
      url: "https://afd-hamburg.de/wp-content/uploads/2024/12/Buergerschaftswahlprogramm-2025.pdf",
      pageLinks: true,
    },
  },
  topics: {
    wohnen: {
      spd: {
        points: [
          p(12, "Wieder 10.000 neue Wohnungen pro Jahr genehmigen. Im Bund: Kappungsgrenze für Mieterhöhungen auf 11 % senken, Umgehung der Mietpreisbremse (Indexmieten, möbliertes Wohnen) stoppen.", "Approve 10,000 new flats a year again. Federally: lower the cap on rent rises to 11%, stop ways around the rent brake (index-linked rents, furnished flats)."),
          p(13, "Baukosten so schnell wie möglich um etwa ein Drittel senken. Bei größeren Bauvorhaben bis zu 50 % geförderte Wohnungen.", "Cut building costs by about a third as fast as possible. Up to 50% subsidised flats in larger projects."),
        ],
      },
      cdu: {
        points: [
          p(45, "Drittelmix (je ein Drittel Sozial-, Miet- und Eigentumswohnungen) grundsätzlich behalten, aber regional lockern, wo es schon viele Sozialwohnungen gibt.", "Keep the one-third mix (social, rental, owned flats) in principle, but loosen it locally where there are already many social flats."),
          p(47, "„Hamburg-Geld“ und stark vergünstigte Kredite für Familien und Erstkäufer, damit mehr Menschen Eigentum erwerben.", "\"Hamburg-Geld\" and much cheaper loans for families and first-time buyers so more people can buy a home."),
        ],
      },
      gruene: {
        points: [
          p(28, "Zunächst 3.500, mittelfristig 5.000 geförderte und preisgedämpfte Neubauwohnungen pro Jahr.", "First 3,500, later 5,000 new subsidised and price-capped flats a year."),
          p(29, "Bindung geförderter Wohnungen auf 40 Jahre verlängern.", "Keep subsidised flats affordable for 40 years."),
          p(31, "Indexmieten abschaffen oder stark begrenzen, Schlupflöcher der Mietpreisbremse (z. B. möbliertes Wohnen) schließen.", "Scrap or strictly limit index-linked rents, close loopholes in the rent brake (e.g. furnished flats)."),
        ],
      },
      linke: {
        points: [
          p(3, "Mietendeckel, der überhöhte Mieten senkt. Miete höchstens ein Drittel des Nettoeinkommens, Indexmieten verbieten.", "A rent cap that lowers excessive rents. Rent at most a third of net income, ban index-linked rents."),
          p(3, "Mindestens 5.000 geförderte Neubauwohnungen pro Jahr, Sozialbindung dauerhaft wie in Wien.", "At least 5,000 new subsidised flats a year, permanently affordable as in Vienna."),
          p(4, "Große, profitorientierte Wohnungskonzerne vergesellschaften.", "Take large profit-driven housing companies into public ownership."),
        ],
      },
      afd: {
        points: [
          ch("3", "„Einheimischenmodell“: Grundstücke für den Wohnungsbau vergünstigt an Menschen aus Hamburg. Eigenes „Hamburger Wohngeld“.", "\"Locals model\": cheaper building land for people from Hamburg. A separate \"Hamburg housing benefit\"."),
          ch("3", "Gegen starke Nachverdichtung bestehender Wohngebiete. Keine Grunderwerbsteuer beim ersten eigenen Haus oder der ersten Wohnung.", "Against heavy densification of existing neighbourhoods. No property transfer tax on a first home."),
        ],
      },
    },
    verkehr: {
      spd: {
        points: [
          p(18, "Hamburg-Takt weiterentwickeln, mit der U5 als neuer U-Bahn-Linie. Rad- und Fußwege weiter ausbauen.", "Develop the Hamburg-Takt further, with the U5 as a new metro line. Keep expanding cycling and walking routes."),
          p(19, "Kein pauschaler Rückbau von Fahrspuren und Parkplätzen, stattdessen ein „Masterplan Parken“. Einfachere HVV-Tarife.", "No blanket removal of lanes and parking, a \"parking masterplan\" instead. Simpler HVV fares."),
          p(20, "A 26-Ost bauen (fertig bis 2033), um Hafenverkehr zu bündeln und Wohngebiete zu entlasten.", "Build the A 26 East (done by 2033) to bundle port traffic and relieve residential areas."),
        ],
      },
      cdu: {
        points: [
          p(37, "Tempo 50 als Regel auf Hauptstraßen, im Einzelfall 60. Tempo 30 vor Schulen, Kitas und in Wohnstraßen.", "50 km/h as the rule on main roads, 60 in some cases. 30 km/h outside schools, daycare and on residential streets."),
          p(39, "U5 planmäßig bauen, U4 bis Harburg und U1 bis Ulzburg-Süd verlängern. S- und U-Bahn mindestens alle 5 Minuten.", "Build the U5 on schedule, extend the U4 to Harburg and the U1 to Ulzburg-Süd. Metro and S-Bahn at least every 5 minutes."),
          p(35, "Parkplatzabbau stoppen und genug Parkplätze schaffen.", "Stop removing parking spaces and provide enough parking."),
        ],
      },
      gruene: {
        points: [
          p(23, "80 % der Wege mit Bus, Bahn, Rad oder zu Fuß. Dafür mehr und emissionsfreie Busse, Bahnausbau, Barrierefreiheit.", "80% of trips by bus, train, bike or on foot. For that: more and zero-emission buses, rail expansion, step-free access."),
          p(25, "Velorouten fertigstellen und neue planen. Parkgebühren nach Fahrzeuggröße staffeln, sobald der Bund es erlaubt.", "Finish the cycle routes and plan new ones. Parking fees by vehicle size once federal law allows it."),
        ],
      },
      linke: {
        points: [
          p(11, "Moderne Straßenbahn bauen, aus ihrer Sicht günstiger und schneller als die U5.", "Build a modern tram, in their view cheaper and faster than the U5."),
          p(11, "Keine weiteren Fahrpreiserhöhungen, schrittweise kostenloser Nahverkehr für alle bis 2030.", "No more fare rises, free public transport for everyone step by step by 2030."),
        ],
      },
      afd: {
        points: [
          ch("4", "U4 so schnell wie möglich bis Harburg verlängern. Gegen eine Straßenbahn.", "Extend the U4 to Harburg as fast as possible. Against a tram."),
          ch("4", "Parkplatzabbau beenden und umkehren. Keine Radstreifen anstelle von Fahrspuren, keine City-Maut.", "Stop and reverse the removal of parking. No bike lanes replacing car lanes, no city toll."),
        ],
      },
    },
    bildung: {
      spd: {
        points: [
          p(21, "Rechtsanspruch auf einen Kitaplatz und 5 beitragsfreie Stunden beibehalten.", "Keep the right to a daycare place and 5 free hours."),
          p(22, "Mit dem Startchancen-Programm den Anteil der Kinder, die Mindeststandards in Deutsch und Mathe verfehlen, langfristig halbieren.", "Use the Startchancen programme to halve, over time, the share of children missing minimum standards in German and maths."),
        ],
      },
      cdu: {
        points: [
          p(78, "Kostenlose Kita-Zeit von heute 5 Stunden perspektivisch ausweiten. Berufsbegleitende Ausbildung für Erzieher:innen, kein Schulgeld.", "Extend free daycare beyond today's 5 hours over time. Part-time training for daycare staff, no school fees."),
          p(54, "Verbindliche Mindeststandards in der Schule, mit individueller Förderung von der Vorschule bis zur Mittelstufe.", "Binding minimum standards in school, with individual support from pre-school to year 10."),
        ],
      },
      gruene: {
        points: [
          p(46, "Kostenloser Kita-Anspruch von 6 statt 5 Stunden, Kita-Gutschein schon bei der Geburt.", "Free daycare entitlement of 6 instead of 5 hours, daycare voucher issued at birth."),
          p(47, "Schulen mit vielen Kindern aus schwierigen Verhältnissen (Sozialindex 1 und 2) bekommen zusätzliche Mittel.", "Schools with many children from difficult backgrounds (social index 1 and 2) get extra resources."),
        ],
      },
      linke: {
        points: [
          p(14, "8 Stunden Kita als Grundbetreuung für jedes Kind.", "8 hours of daycare as the baseline for every child."),
          p(14, "„Eine Schule für Alle“ statt des gegliederten Schulsystems.", "\"One school for all\" instead of the tiered school system."),
        ],
      },
      afd: {
        points: [
          ch("5", "In Stadtteilschulen Kernfächer in leistungsstärkeren und -schwächeren Gruppen unterrichten. Noten ab Klasse 2 verbindlich, Förderschulen erhalten.", "Teach core subjects at district schools in stronger and weaker groups. Marks compulsory from year 2, keep special schools."),
          ch("5.8", "Kita-Besuch verpflichtend bei Rückstand in der deutschen Sprache.", "Daycare compulsory for children behind in German."),
        ],
      },
    },
    klima: {
      spd: {
        points: [
          p(28, "Klimaneutral so bald wie möglich, spätestens 2045. Bis 2030 70 % weniger CO₂ als 1990.", "Climate-neutral as soon as possible, by 2045 at the latest. 70% less CO₂ than 1990 by 2030."),
          p(8, "Landstrom im Hafen so ausbauen, dass die meisten Schiffe am Kai keine Abgase mehr ausstoßen.", "Expand shore power in the port so most ships at berth no longer emit exhaust."),
        ],
      },
      cdu: {
        points: [
          p(66, "Klimaziele vor allem über neue Technologien erreichen, nicht über Einschränkungen. Kritik am Hamburger Klimaschutzgesetz.", "Reach climate goals mainly through new technology, not restrictions. Critical of Hamburg's climate law."),
          p(69, "Städtisches Förderprogramm für Solaranlagen statt Pflicht, Solar auf allen geeigneten öffentlichen Gebäuden.", "City funding for solar panels instead of an obligation, solar on all suitable public buildings."),
        ],
      },
      gruene: {
        points: [p(5, "Hamburg bis 2040 klimaneutral.", "Hamburg climate-neutral by 2040.")],
      },
      linke: {
        points: [p(10, "Hamburg bis spätestens 2035 klimaneutral.", "Hamburg climate-neutral by 2035 at the latest.")],
      },
      afd: {
        points: [
          ch("6", "Gegen Klimapolitik über Verzicht und Verbote. Kohleausstieg rückgängig machen, verfügbare Kraftwerke wieder ans Netz.", "Against climate policy through restrictions and bans. Reverse the coal exit, put available power plants back on the grid."),
          ch("6", "Keine weiteren Windräder in Hamburg. Freie Wahl der Heizung, Atomausstieg halten sie für falsch.", "No more wind turbines in Hamburg. Free choice of heating; they consider the nuclear exit a mistake."),
        ],
      },
    },
    sicherheit: {
      spd: {
        points: [
          p(31, "Polizei in fünf Jahren um weitere 500 Stellen verstärken, Polizeizulage auf 180 € im Monat.", "500 more police posts in five years, police allowance raised to €180 a month."),
          p(32, "Mehr priorisierte Abschiebungen von Straftäter:innen über die Ermittlungsgruppe GERAS.", "More prioritised deportations of offenders through the GERAS task force."),
        ],
      },
      cdu: {
        points: [
          p(12, "Hamburg zur sichersten Großstadt Deutschlands machen, mit mehr Polizei auf der Straße.", "Make Hamburg Germany's safest big city, with more police on the street."),
          p(15, "Mehr Waffenverbotszonen und intelligente Videoüberwachung.", "More weapons-ban zones and smart video surveillance."),
          p(18, "Bezirklichen Ordnungsdienst wieder einführen, um die Polizei zu entlasten.", "Bring back district enforcement officers to free up the police."),
        ],
      },
      gruene: {
        points: [
          p(117, "Mehr Polizeipräsenz an Brennpunkten der Stadt.", "More police presence at the city's hotspots."),
          p(121, "Mehr Personal gegen organisierte Kriminalität. Privatbesitz halbautomatischer Waffen abschaffen.", "More staff against organised crime. End private ownership of semi-automatic weapons."),
        ],
      },
      linke: {
        points: [
          p(21, "Polizei streng auf Gefahrenabwehr und Strafverfolgung beschränken, ausgeweitete Befugnisse zurücknehmen.", "Limit the police strictly to preventing danger and prosecuting crime, roll back expanded powers."),
        ],
      },
      afd: {
        points: [
          ch("1", "Polizei finanziell, personell und technisch stärken, etwa mit Bodycams überall.", "Strengthen the police in funding, staff and equipment, e.g. bodycams everywhere."),
          ch("1", "Bezirklichen Ordnungsdienst wieder einführen.", "Bring back district enforcement officers."),
        ],
      },
    },
    wirtschaft: {
      spd: {
        points: [
          p(7, "Hafen weiter öffentlich finanzieren, nach dem 2023 beschlossenen Hafenentwicklungsplan.", "Keep funding the port publicly, following the 2023 port development plan."),
          p(10, "Wichtige öffentliche Aufträge nur an Firmen mit Tarifvertrag.", "Major public contracts only for companies with collective wage agreements."),
          p(11, "Fachkräfte aus dem Ausland schneller in passende Arbeit bringen, Abschlüsse schneller anerkennen.", "Get skilled workers from abroad into suitable jobs faster, recognise qualifications faster."),
        ],
      },
      cdu: {
        points: [
          p(28, "Universalhafen stärken, nationale Hafenstrategie, Bund soll mindestens 500 Mio. € pro Jahr für die Seehäfen zahlen.", "Strengthen the all-purpose port, a national port strategy, federal funding of at least €500m a year for seaports."),
          p(33, "Mehr Flächen für Industrie und Gewerbe bereitstellen.", "Provide more land for industry and business."),
        ],
      },
      gruene: {
        points: [
          p(94, "Transparenter Investitionsplan für Sanierung, Digitalisierung und ökologischen Umbau des Hafens.", "A transparent investment plan to repair, digitise and green the port."),
          p(95, "Niedrigeres Hafengeld für Schiffe, die schon emissionsarm fahren.", "Lower port fees for ships that already run low-emission."),
          p(105, "Fachkräfte gewinnen, unter anderem durch schnelle Anerkennung von Berufsabschlüssen.", "Attract skilled workers, among other things by recognising foreign qualifications quickly."),
        ],
      },
      linke: {
        points: [
          p(2, "Landesmindestlohn von 15 €.", "A state minimum wage of €15."),
          p(2, "Tariftreuegesetz: öffentliche Aufträge nur an tarifgebundene Unternehmen.", "A collective-wage law: public contracts only for companies bound by collective agreements."),
        ],
      },
      afd: {
        points: [
          ch("7", "Hafen als kritische Infrastruktur in städtischer Hand halten, private Investoren nur an einzelnen Terminals.", "Keep the port, as critical infrastructure, under city control; private investors only in individual terminals."),
          ch("7", "Pflichtmitgliedschaft in den Kammern abschaffen, Gewerbesteuer maßvoll senken.", "Abolish compulsory chamber membership, lower trade tax moderately."),
        ],
      },
    },
    migration: {
      spd: {
        points: [
          p(32, "Gezielte Zuwanderung von Arbeitskräften ausbauen, ungesteuerte Zuwanderung eindämmen.", "Expand targeted labour migration, curb unmanaged migration."),
          p(32, "Abschiebungen von Straftäter:innen weiter erhöhen.", "Further increase deportations of offenders."),
        ],
      },
      cdu: {
        points: [
          p(24, "Mehr und schnellere Abschiebungen, Abschiebegewahrsam für Menschen, die sich ihr entziehen.", "More and faster deportations, detention for people who evade them."),
          p(24, "Bezahlkarte für Geflüchtete, keine Sozialleistungen mehr für Ausreisepflichtige.", "Payment card for refugees, no more benefits for people obliged to leave."),
        ],
      },
      gruene: {
        points: [
          p(128, "Einwanderung von Fach- und Arbeitskräfte fördern, Einbürgerungskampagne für Hamburg.", "Encourage immigration of skilled and other workers, a naturalisation campaign for Hamburg."),
          p(129, "Ausländerbehörde soll Bleiberecht und Einbürgerung ermöglichen, wann immer es rechtlich geht.", "The immigration office should grant residence and naturalisation whenever the law allows."),
        ],
      },
      linke: {
        points: [
          p(19, "Kleine, dezentrale Unterkünfte für Geflüchtete statt Massenunterbringung.", "Small, decentralised housing for refugees instead of mass accommodation."),
          p(19, "Uneingeschränktes Grundrecht auf Asyl wiederherstellen.", "Restore the unrestricted right to asylum."),
        ],
      },
      afd: {
        points: [
          ch("2", "Alle Ausreisepflichtigen abschieben (Quote 100 %), deutlich mehr Plätze in Abschiebehaft.", "Deport everyone obliged to leave (100% rate), many more places in deportation detention."),
          ch("2", "Leistungen für Asylbewerber nur noch als Sachleistungen.", "Benefits for asylum seekers only in kind."),
          ch("1", "Ausländische Straftäter bei einer Haftstrafe ausweisen.", "Expel foreign offenders sentenced to prison."),
        ],
      },
    },
    gesundheit: {
      spd: {
        points: [
          p(37, "Krankenhäuser mit viel Geld aus dem Landeshaushalt modernisieren, Notfallversorgung über Integrierte Notfallzentren neu ordnen.", "Modernise hospitals with substantial state funding, reorganise emergency care through integrated emergency centres."),
          p(36, "Landespflegegeld für Pflegebedürftige mit wenig Geld, mehr Kurzzeitpflegeplätze.", "A state care allowance for people in care with little money, more short-term care places."),
        ],
      },
      cdu: {
        points: [
          p(72, "Haus- und Fachärzt:innen stärken statt neuer Gesundheitskioske. Ausreichend Geld für Krankenhäuser.", "Strengthen GPs and specialists instead of new health kiosks. Enough money for hospitals."),
          p(73, "Mehr Kurzzeit- und Entlastungspflegeplätze, mehr Beratung für pflegende Angehörige.", "More short-term and respite care places, more advice for family carers."),
        ],
      },
      gruene: {
        points: [
          p(67, "Gesundheits- und Primärversorgungszentren in den Stadtteilen stärken, mit Community Health Nurses.", "Strengthen local health and primary-care centres, with community health nurses."),
          p(65, "Mehr Sprachmittlung in Praxen und Krankenhäusern.", "More interpreting in surgeries and hospitals."),
        ],
      },
      linke: {
        points: [
          p(5, "Städtische Gesundheitszentren in ärmeren Stadtteilen, mit Haus- und Kinderärzt:innen und Beratung unter einem Dach.", "City-run health centres in poorer neighbourhoods, with GPs, paediatricians and advice under one roof."),
          p(6, "Krankenhäuser zurück in öffentliche Hand.", "Bring hospitals back into public ownership."),
        ],
      },
      afd: {
        points: [
          ch("8", "Pflegebedürftige aus dem Landeshaushalt finanziell entlasten, Heime stärker kontrollieren.", "Relieve people in care financially from the state budget, inspect care homes more closely."),
          ch("8", "Qualitätsprogramm für Krankenhäuser nach niederländischem Vorbild, öffentliche Hygieneberichte.", "A quality programme for hospitals on the Dutch model, public hygiene reports."),
        ],
      },
    },
  },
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

/** Where a point is, as shown next to it ("S. 12" / "Kap. 2"). */
export function pointRef(x: Point): Localized {
  return x.page ? { de: `S. ${x.page}`, en: `p. ${x.page}` } : { de: `Kap. ${x.chapter}`, en: `ch. ${x.chapter}` }
}

/** Link to a point's page in the programme (or to the programme, when the PDF can't open at a page). */
export function pointHref(party: PartyKey, x: Point): string {
  const prog = PARTIES.programmes[party]
  return prog.pageLinks && x.page ? `${prog.url}#page=${x.page}` : prog.url
}
