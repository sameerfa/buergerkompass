// Tagesquiz (Verstehen): five questions a day, no points, no ranking (decision 17.12.2026).
// First catalogue, written by us from public sources (bpb texts are CC BY-NC-ND: facts only, linked, never adapted).
// `reviewed: false` until someone has checked the question against its source; the card says so.

export type QuizQuestion = {
  id: string
  q: string
  options: [string, string, string]
  /** Index of the right option. */
  correct: 0 | 1 | 2
  explain: string
  source: { label: string; url: string }
  reviewed: boolean
}

const BPB_WAHL = "https://www.bpb.de/politik/hintergrund-aktuell/305677/buergerschaftswahl-in-hamburg"
const BPB_2015 = "https://www.bpb.de/kurz-knapp/hintergrund-aktuell/200892/sozialdemokraten-gewinnen-in-hamburg/"
const VOLK = "https://www.hamburg.de/politik-und-verwaltung/behoerden/behoerde-fuer-inneres-und-sport/volksabstimmungen-102484"

export const QUIZ: QuizQuestion[] = [
  { id: "sitze", q: "Wie viele Sitze hat die Hamburgische Bürgerschaft regulär?", options: ["99", "121", "150"], correct: 1, explain: "Die Bürgerschaft ist Hamburgs Landesparlament. 71 Sitze werden über die Wahlkreise vergeben, 50 über die Landeslisten.", source: { label: "bpb", url: BPB_WAHL }, reviewed: false },
  { id: "stimmen", q: "Wie viele Stimmen hast du bei der Bürgerschaftswahl?", options: ["2", "5", "10"], correct: 2, explain: "Fünf Stimmen für Kandidierende in deinem Wahlkreis und fünf für die landesweiten Listen.", source: { label: "bpb", url: BPB_2015 }, reviewed: false },
  { id: "alter", q: "Ab welchem Alter darfst du die Bürgerschaft wählen?", options: ["16", "18", "21"], correct: 0, explain: "Wählen dürfen Deutsche ab 16, die seit mindestens drei Monaten in Hamburg wohnen. Wählbar ist man ab 18.", source: { label: "bpb", url: BPB_WAHL }, reviewed: false },
  { id: "wahlkreise", q: "In wie viele Wahlkreise ist Hamburg eingeteilt?", options: ["7", "17", "23"], correct: 1, explain: "Jeder Wahlkreis schickt drei, vier oder fünf Abgeordnete in die Bürgerschaft, je nachdem wie viele Wahlberechtigte dort leben.", source: { label: "bpb", url: "https://www.bpb.de/themen/wahl-o-mat/hamburg-2025/558416/fakten-zur-hamburgischen-buergerschaftswahl-2025/" }, reviewed: false },
  { id: "periode", q: "Wie lange dauert eine Wahlperiode der Bürgerschaft?", options: ["4 Jahre", "5 Jahre", "6 Jahre"], correct: 1, explain: "Seit 2015 wird alle fünf Jahre gewählt, vorher alle vier.", source: { label: "abgeordnetenwatch", url: "https://www.abgeordnetenwatch.de/hamburg/wahl-2020/burgerschaftswahlrecht-hamburg-2020" }, reviewed: false },
  { id: "huerde", q: "Wie viel Prozent der Landesstimmen braucht eine Partei mindestens für die Bürgerschaft?", options: ["3 %", "5 %", "10 %"], correct: 1, explain: "Wer unter fünf Prozent bleibt, bekommt keine Sitze.", source: { label: "bpb", url: BPB_2015 }, reviewed: false },
  { id: "senat", q: "Wer ist in Hamburg die Landesregierung?", options: ["Die Bürgerschaft", "Der Senat", "Die Bezirksämter"], correct: 1, explain: "Der Senat regiert. Der Erste Bürgermeister ist das Gegenstück zu einem Ministerpräsidenten, die Bürgerschaft ist das Parlament.", source: { label: "hamburg.de", url: "https://www.hamburg.de/resource/blob/146404/7e96c3fd4e142866e95f55898f7512be/schulung-bezirksversammlungsmitglieder2014-data.pdf" }, reviewed: false },
  { id: "landesliste", q: "Wie viele der 121 Sitze werden über die Landeslisten vergeben?", options: ["21", "50", "71"], correct: 1, explain: "50 Sitze über die Landeslisten, 71 über die Wahlkreise. Wie viele Sitze eine Partei insgesamt bekommt, entscheiden die Landesstimmen.", source: { label: "bpb", url: BPB_WAHL }, reviewed: false },
  { id: "bezirke", q: "Wie viele Bezirke hat Hamburg?", options: ["5", "7", "12"], correct: 1, explain: "Hamburg-Mitte, Altona, Eimsbüttel, Hamburg-Nord, Wandsbek, Bergedorf und Harburg.", source: { label: "Statistikamt Nord", url: "https://www.wahlen-hamburg.de/Hamburger_Zukunftsentscheid_2025/VE_HH_2025_Glossar.pdf" }, reviewed: false },
  { id: "gemeinderat", q: "Ist eine Hamburger Bezirksversammlung ein Gemeinderat wie in anderen Städten?", options: ["Ja, mit eigenem Haushalt", "Nein, Hamburg trennt Land und Gemeinde nicht", "Nur in großen Bezirken"], correct: 1, explain: "In Hamburg werden staatliche und gemeindliche Aufgaben nicht getrennt. Die Bezirksämter erledigen Aufgaben, die ihnen übertragen werden.", source: { label: "hamburg.de", url: "https://www.hamburg.de/resource/blob/146404/7e96c3fd4e142866e95f55898f7512be/schulung-bezirksversammlungsmitglieder2014-data.pdf" }, reviewed: false },
  { id: "amtsleitung", q: "Wer wählt die Leitung eines Bezirksamts?", options: ["Die Bürger:innen direkt", "Die Bezirksversammlung", "Der Erste Bürgermeister"], correct: 1, explain: "Die Bezirksversammlung wählt die Bezirksamtsleitung und kann sie auch wieder abwählen.", source: { label: "Landeszentrale", url: "https://epub.sub.uni-hamburg.de/epub/volltexte/2025/180892/pdf/die_bezirksversammlung_in_der_hamburger_verwaltung_data.pdf" }, reviewed: false },
  { id: "streit", q: "Wer entscheidet, wenn Bezirksversammlung und Bezirksamtsleitung sich nicht einig sind?", options: ["Ein Gericht", "Der Senat", "Die Bürgerschaft"], correct: 1, explain: "Bei Meinungsverschiedenheiten entscheidet der Senat, so steht es im Bezirksverwaltungsgesetz.", source: { label: "Erläuterungen BezVG", url: "https://epub.sub.uni-hamburg.de/epub/volltexte/2012/14284/pdf/anm_3.pdf" }, reviewed: false },
  { id: "tempo30", q: "Wer ordnet in Hamburg Tempo 30 auf einer Straße an?", options: ["Die Bezirksversammlung", "Die Polizei als Straßenverkehrsbehörde", "Die Bürgerschaft"], correct: 1, explain: "Die Bezirksversammlung kann Tempo 30 beantragen. Anordnen muss es die Straßenverkehrsbehörde, in Hamburg die Polizei.", source: { label: "hamburg.de", url: "https://www.hamburg.de/politik-und-verwaltung/behoerden/bukea/aktuelles/pressemeldungen/2018-01-10-bue-tempo30-nachts-512924" }, reviewed: false },
  { id: "mitglied", q: "Wer darf Mitglied einer Bezirksversammlung werden?", options: ["Nur Parteimitglieder", "Wahlberechtigte, die im Bezirk wohnen", "Nur Beschäftigte des Bezirksamts"], correct: 1, explain: "Die Mitglieder werden von den Wahlberechtigten des Bezirks aus deren Mitte gewählt.", source: { label: "hamburg.de", url: "https://www.hamburg.de/politik-und-verwaltung/behoerden/finanzbehoerde/themen/bezirke-und-bezirksverwaltung" }, reviewed: false },
  { id: "ausschuss", q: "Wo werden Themen vorbereitet, bevor die Bezirksversammlung entscheidet?", options: ["In der Bürgerschaft", "In Ausschüssen", "Im Senat"], correct: 1, explain: "Die Bezirksversammlung bildet Ausschüsse für einzelne Themen, etwa Verkehr oder Bauen. Viele tagen öffentlich.", source: { label: "hamburg.de", url: "https://www.hamburg.de/barrierefrei/leichte-sprache/bezirke/bezirksversammlung-harburg-1133984" }, reviewed: false },
  { id: "volksini", q: "Wie viele Unterschriften braucht eine Volksinitiative in Hamburg?", options: ["1.000", "10.000", "100.000"], correct: 1, explain: "Mit 10.000 Unterschriften von Wahlberechtigten ist die Volksinitiative zustande gekommen und die Bürgerschaft muss sich damit befassen.", source: { label: "hamburg.de", url: VOLK }, reviewed: false },
  { id: "stufen", q: "In welcher Reihenfolge läuft die Volksgesetzgebung in Hamburg ab?", options: ["Volksentscheid, Volksbegehren, Volksinitiative", "Volksinitiative, Volksbegehren, Volksentscheid", "Volksbegehren, Volksinitiative, Volksentscheid"], correct: 1, explain: "Seit 1996 gibt es drei Stufen. Jede Stufe braucht mehr Unterstützung als die vorige.", source: { label: "Landeszentrale", url: "https://epub.sub.uni-hamburg.de/epub/volltexte/2007/54/pdf/direkte_buergerbeteiligungpropertysource.pdf" }, reviewed: false },
  { id: "begehren", q: "Wie viele Wahlberechtigte müssen ein Volksbegehren unterstützen?", options: ["Ein Hundertstel", "Ein Zwanzigstel", "Ein Viertel"], correct: 1, explain: "Ein Zwanzigstel, also 5 Prozent der Wahlberechtigten. Für die Unterschriften gibt es 21 Tage Zeit.", source: { label: "Hamburgische Verfassung, Art. 50", url: "https://www.anwalt24.de/gesetze/verf_hh/50" }, reviewed: false },
  { id: "haushalt", q: "Worüber kann es in Hamburg keine Volksinitiative geben?", options: ["Schulpolitik", "Den Haushalt und Abgaben", "Verkehr"], correct: 1, explain: "Haushaltsangelegenheiten, Abgaben und Tarife öffentlicher Unternehmen sind ausgeschlossen.", source: { label: "Volksabstimmungsgesetz", url: "https://epub.sub.uni-hamburg.de/epub/volltexte/2009/2394/pdf/volksabstimmungsg.pdf" }, reviewed: false },
  { id: "entscheid", q: "Was gilt mindestens, damit ein Volksentscheid erfolgreich ist?", options: ["Mehr Ja- als Nein-Stimmen", "Die Hälfte aller Wahlberechtigten stimmt zu", "Der Senat stimmt zu"], correct: 0, explain: "Die Ja-Stimmen müssen überwiegen. Findet der Entscheid nicht am Tag einer Wahl statt, muss außerdem ein Fünftel der Wahlberechtigten zustimmen.", source: { label: "Mehr Demokratie", url: "https://www.mehr-demokratie.de/fileadmin/pdf/2024/2024_12_09_Verfahren_VB_VE.pdf" }, reviewed: false },
  { id: "buergerbegehren", q: "Wie kannst du über eine Frage in deinem Bezirk direkt abstimmen lassen?", options: ["Mit einer Volksinitiative", "Mit einem Bürgerbegehren", "Mit einer Petition an den Bundestag"], correct: 1, explain: "Das Bürgerbegehren ist die Bezirksebene der direkten Demokratie, geregelt in § 32 Bezirksverwaltungsgesetz.", source: { label: "hamburg.de", url: "https://www.hamburg.de/service/suche/b__c3__bcrgerbegehren/" }, reviewed: false },
  { id: "referendum", q: "Kann auch die Bürgerschaft selbst einen Volksentscheid ansetzen?", options: ["Ja, als Bürgerschaftsreferendum", "Nein, nur das Volk", "Nur der Senat"], correct: 0, explain: "Die Bürgerschaft kann eine Frage selbst zur Abstimmung stellen.", source: { label: "hamburg.de", url: VOLK }, reviewed: false },
]

export const QUIZ_PER_DAY = 5

/** Today's five: a fixed rotation through the catalogue, so everyone gets the same questions on the same day. */
export function questionsFor(isoDay: string, all: QuizQuestion[] = QUIZ, n = QUIZ_PER_DAY): QuizQuestion[] {
  if (!all.length) return []
  const day = Math.floor(Date.parse(`${isoDay}T00:00:00Z`) / 86_400_000)
  const start = (day * n) % all.length
  return Array.from({ length: Math.min(n, all.length) }, (_, i) => all[(start + i) % all.length]!)
}
