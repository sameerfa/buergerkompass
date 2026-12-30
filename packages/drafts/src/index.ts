// Plain-language drafts (ADR-006). Server-side only; runs at ingest, once per item and text version.
// Only public official text goes in, never user data. Never used for party positions, and never
// for DIPAS texts (CC BY-NC-ND: no derivatives).
import { createHash } from "node:crypto"
import { openai } from "@ai-sdk/openai"
import { generateText, Output } from "ai"
import { z } from "zod"
import type { Localized } from "@workspace/shared-kernel"

import { checkMatter, type MatterField, type MatterTexts } from "./checks"

/** The last model error, without secrets (shown by /api/eval/drafts so a broken key or quota is visible). */
export let lastDraftError: { at: string; where: string; message: string } | null = null

function noteError(where: string, e: unknown) {
  const message = (e instanceof Error ? e.message : String(e)).replace(/sk-[A-Za-z0-9_-]+/g, "sk-…").slice(0, 300)
  lastDraftError = { at: new Date().toISOString(), where, message }
  console.error(`[drafts] ${where} failed:`, message)
}

export function hasDrafts(): boolean {
  return Boolean(process.env.OPENAI_API_KEY)
}

export function textHash(...parts: (string | null | undefined)[]): string {
  return createHash("sha256").update(parts.map((p) => p ?? "").join("\u0000")).digest("hex").slice(0, 16)
}

const localized = z.object({ de: z.string(), en: z.string() })

const draftSchema = z.object({
  short: localized.describe("Friendly list title, max 45 characters, says what happens, e.g. 'Wartenaubrücke wird saniert'"),
  about: localized.describe("What it is, 1-2 short sentences"),
  forYou: localized.nullable().describe("What it means for people living nearby (closures, buses, dates), 1-2 sentences, or null if the text says nothing about that"),
})

export type Draft = z.infer<typeof draftSchema>

const SYSTEM = `You explain Hamburg city projects to residents like a friend would: plain words, short sentences, no officialese.
German uses "du". English is natural British English.
Only use facts from the given text. Never invent dates, numbers, places or reasons. If something is unclear, leave it out.
No marketing tone, no emojis, no exclamation marks.`

// gpt-5-mini was shut down by OpenAI on 11 Dec 2026. gpt-6-luna: cheapest current model with structured outputs.
// If the test set (/api/eval/drafts) shows it misses the guide, set OPENAI_MODEL=gpt-6.1-terra (official replacement).
const MODEL = () => process.env.OPENAI_MODEL || "gpt-6-luna"

/** Returns null without OPENAI_API_KEY or on any model error (the official text is shown instead). */
export async function draftProject(input: { kind: string; title: string; text: string }): Promise<Draft | null> {
  if (!hasDrafts()) return null
  try {
    const { output } = await generateText({
      model: openai(MODEL()),
      system: SYSTEM,
      prompt: `Type: ${input.kind}\nOfficial title: ${input.title}\nOfficial text:\n${input.text.slice(0, 4000)}`,
      output: Output.object({ schema: draftSchema }),
      maxRetries: 1,
    })
    return output
  } catch (e) {
    noteError("project", e)
    return null
  }
}

const paperSchema = z.object({
  short: localized,
  about: localized,
  forYou: localized
    .nullable()
    .describe("What it would concretely change for people living nearby, 1-2 sentences, or null"),
})

/** Bump when the paper prompt changes: older drafts are redone, newest papers first. */
export const PAPER_DRAFT_VERSION = 1

/** How the paper's step limits "forYou": a motion is only a wish, so never write it as if it happens. */
const FOR_YOU_RULE: Record<string, string> = {
  gefordert: `The paper only asks for something; nothing is decided. If you write "forYou", use the conditional ("Du könntest ...", "Für dich würde ... "; English "would"). Never write it as if it will happen.`,
  beratung: `The paper is being discussed; nothing is decided. If you write "forYou", use the conditional ("würde", "könnte"; English "would"). Never write it as if it will happen.`,
  entschieden: `The council has decided this, it is not carried out yet. If you write "forYou", say what is meant to change ("soll"; English "is meant to").`,
}

/**
 * Short title, one sentence and, where the text names something concrete for residents, "forYou".
 * From title and excerpt only. forYou is always null for questions, answers and plain updates.
 */
export async function draftPaper(input: {
  kind: string
  title: string
  excerpt: string
  step?: string
}): Promise<{ short: Localized; about: Localized; forYou: Localized | null } | null> {
  if (!hasDrafts()) return null
  const rule = input.step ? FOR_YOU_RULE[input.step] : undefined
  try {
    const { output } = await generateText({
      model: openai(MODEL()),
      system: SYSTEM,
      prompt: `This is a paper of a Hamburg district council (Bezirksversammlung). Type: ${input.kind}.
Write "short": a friendly title, max 50 characters. Write "about": one sentence saying what the paper wants or answers.
${
  rule
    ? `Write "forYou" only if the text names something concrete that residents nearby would notice (a new crossing, a closure, more benches, a bus stop, opening hours). Otherwise null. Do not repeat "about". ${rule}`
    : `Set "forYou" to null.`
}
Official title: ${input.title}
Excerpt: ${input.excerpt.slice(0, 1500)}`,
      output: Output.object({ schema: paperSchema }),
      maxRetries: 1,
    })
    return rule ? output : { ...output, forYou: null }
  } catch (e) {
    noteError("paper", e)
    return null
  }
}

/** Bump when the plan prompt changes: older plan drafts are redone. */
export const PLAN_DRAFT_VERSION = 1

const planSchema = z.object({
  short: localized.describe("What is meant to be built or kept, plus the place, max 50 characters, no colon"),
  about: localized.describe("What the plan is meant to allow, 1-2 sentences"),
  forYou: localized.nullable(),
  more: localized.nullable(),
})

export type PlanDraft = z.infer<typeof planSchema>

const PLAN_RULES = `This is the city's page about a Bebauungsplan (development plan) in Hamburg that is still being drawn up: nothing is decided and nothing is built yet.
Rules:
1. Only facts from the page. No invented numbers, heights, dates or reasons. Leave a field null rather than guess.
2. Nothing is decided: use "soll" for the plan's goals ("Hier sollen Wohnungen entstehen") and the conditional in "forYou" ("würde", "könnte").
3. Plain German with "du". Translate planning terms: "Kerngebiet (MK)" → "Gebiet für Büros und Geschäfte", "Gemeinbedarf" → "Flächen für Schulen, Kitas und soziale Einrichtungen", "allgemeines Wohngebiet" → "Wohngebiet", "§ 13a BauGB" → "beschleunigtes Verfahren". No abbreviations (BauGB, MK, WA, LIG, B-Plan).
4. Neutral: no judgement words, no exclamation marks, no emojis, no parties.
Fields:
- "short": max 50 characters, what and where, e.g. "Schulen und Büros am Rübenkamp", "Wohnungen statt Parkplatz an der Hufnerstraße". No colon, not the plan's number.
- "about": max two sentences, about 220 characters: what is meant to be built, kept or changed, and where.
- "forYou": what would concretely change for people nearby (new homes, buildings of a stated height, green space kept or lost, a playground, traffic), max two sentences, conditional. Null if the page says nothing concrete.
- "more": three to five sentences, max 650 characters, with details the other fields leave out: the area's borders in plain words, the procedure (e.g. "beschleunigtes Verfahren"), participation that already took place with its date and place, and which office answers questions. Phone numbers only as the page gives them. Null if there is nothing more.
English fields: the same content in natural British English.`

const PLAN_LIMITS: Record<"about" | "forYou" | "more", number> = { about: 260, forYou: 240, more: 700 }

/** Plain words for a Bebauungsplan in progress, from its page on hamburg.de. Fields that are still too long are cut to whole sentences or left out. */
export async function draftPlan(input: { name: string; text: string }): Promise<PlanDraft | null> {
  if (!hasDrafts()) return null
  try {
    const { output } = await generateText({
      model: openai(MODEL()),
      system: SYSTEM,
      prompt: `${PLAN_RULES}\n\nPlan: Bebauungsplan ${input.name}\nPage text:\n${input.text.slice(0, 9000)}`,
      output: Output.object({ schema: planSchema }),
      maxRetries: 1,
    })
    const fit = (f: "about" | "forYou" | "more"): Localized | null => {
      const v = output[f]
      if (!v) return null
      if (v.de.length <= PLAN_LIMITS[f]) return v
      const de = firstSentence(v.de)
      return de.length <= PLAN_LIMITS[f] ? { de, en: firstSentence(v.en) } : null
    }
    const about = fit("about")
    if (!about || !output.short.de.trim() || output.short.de.length > 60) return null
    return { short: output.short, about, forYou: fit("forYou"), more: fit("more") }
  } catch (e) {
    noteError("plan", e)
    return null
  }
}

const kindSchema = z.object({
  label: localized.describe("Plain name for this type of district council paper, max 35 characters"),
  explain: localized.describe("One sentence: what this type of paper is, for someone who has never heard of it"),
})

/** Plain label for an official paper type like "Mitteilungsvorlage Bezirksamt". */
export async function draftKind(kind: string): Promise<z.infer<typeof kindSchema> | null> {
  if (!hasDrafts()) return null
  try {
    const { output } = await generateText({
      model: openai(MODEL()),
      system: SYSTEM,
      prompt: `This is the official type of a paper in a Hamburg district council (Bezirksversammlung, ALLRIS system): "${kind}".
Give a plain name a resident understands and one sentence explaining what such a paper is. If unsure what it means, keep it general and don't guess details.`,
      output: Output.object({ schema: kindSchema }),
      maxRetries: 1,
    })
    return output
  } catch (e) {
    noteError("kind", e)
    return null
  }
}

const sourceSchema = z.object({
  summary: localized.describe("2-4 short sentences: what this page says that matters to a resident, plain words"),
})

/** "Kurz gesagt" for an official source page shown inside the app. Not used for DIPAS pages (no derivatives). */
export async function draftSourceSummary(input: { title: string; text: string }): Promise<Localized | null> {
  if (!hasDrafts()) return null
  try {
    const { output } = await generateText({
      model: openai(MODEL()),
      system: SYSTEM,
      prompt: `Summarise this official page for a Hamburg resident.\nTitle: ${input.title}\nText:\n${input.text.slice(0, 8000)}`,
      output: Output.object({ schema: sourceSchema }),
      maxRetries: 1,
    })
    return output.summary
  } catch (e) {
    noteError("source summary", e)
    return null
  }
}

/** Bump when the Bürgerschaft prompt changes: older drafts are redone. */
export const DECISION_DRAFT_VERSION = 2

const DECISION_RULES = `Rules (from the editorial guide, apply to every field):
1. Only facts from the paper. No invented places, dates, reasons or consequences.
2. Honest about the outcome. An adopted "Der Senat wird ersucht" is a REQUEST to the Senate, not a law: "Die Bürgerschaft bittet den Senat …". A rejected motion: "Der Antrag wollte …". A motion sent to a committee: nothing is decided yet.
3. Leave a field null rather than guess. Never cut a sentence off.
4. Neutral: no judgement words (endlich, umstritten, gerettet, leider), no exclamation marks, no emojis, no questions. No party names in the texts (the app shows who submitted it and how each faction voted). All parties treated alike.
5. Plain German with "du". No officialese or abbreviations (Drs., Drucksache, Petitum, ggf., gem.). Translate technical terms ("Korridorsanierung" → "Sanierung der ganzen Strecke").
6. Name who decides in full: "der Senat", "das Bundesverkehrsministerium", "die Deutsche Bahn". Never a bare "die", "sie" or "man" without a clear noun; whole sentences, no clipped colloquial phrases ("Entscheiden müssen die.").
7. Report what was voted on as it is worded ("soll prüfen", "soll sich einsetzen"); "verboten" or "abgelehnt" only if the paper says so.

Fields:
- "title": max 45 characters. What changes, plus the place if concrete. No party, no question, no colon, no "&". Adopted: "soll"/"sollen"; rejected or in committee: describe the wish neutrally.
  Good: "Offene Flächen auf Kampnagel sollen bleiben", "S4-Bau und Bahnsanierung abstimmen", "Notbrücke neben der Köhlbrandbrücke prüfen".
- "about": max two sentences, about 200 characters. What exactly, with place; then why, only with its origin ("laut Antrag").
- "forYou": what would concretely change in daily life (ways, buses and trains, closures, places to go), max two sentences, no dates, no parties. {FOR_YOU} Null for budgets, reports, procedure, staff, and whenever nothing concrete changes for residents.
- "next": one or two sentences: who acts next, how binding it is, and the report deadline if the paper sets one ("Bis 31. Dezember 2027 muss der Senat berichten.").
- "parts": for each label, one short phrase (max 60 characters) saying what that part asks for, so nobody needs "Ziffer 1c".
- "places": only Stadtteile or Bezirke the paper is concretely about (a building, a street, a line there), not places mentioned as background.
English fields: the same content in natural British English.`

/**
 * Plain words for a Bürgerschaft decision, from the paper's own text (reasons + Petitum) only,
 * by the editorial guide. Every text runs through the guide's checks with up to three tries;
 * a field that still fails is left out (title or about failing: no draft at all).
 */
export async function draftDecision(input: {
  title: string
  kind: string
  result: "angenommen" | "abgelehnt" | "ueberwiesen"
  /** The badge the app shows (from the data, not AI), so the texts don't repeat or contradict it. */
  badge: string
  reasons: string
  petitum: string
  partLabels: string[]
  places: readonly string[]
}): Promise<{ short: Localized; about: Localized; forYou: Localized | null; next: Localized | null; parts: { label: string; text: Localized }[]; places: string[] } | null> {
  if (!hasDrafts()) return null
  const schema = z.object({
    title: localized,
    about: localized,
    forYou: localized.nullable(),
    next: localized.nullable(),
    parts: z.array(z.object({ label: z.string(), text: localized })),
    places: z.array(z.enum(input.places as [string, ...string[]])),
  })
  type Out = z.infer<typeof schema>
  const forYouRule = {
    angenommen: `It was adopted: what is meant to change ("soll"; English "is meant to").`,
    abgelehnt: `It was rejected: set "forYou" to null.`,
    ueberwiesen: `Nothing is decided: conditional only ("würde"; English "would").`,
  }[input.result]
  const outcome = {
    angenommen: `The Bürgerschaft ADOPTED it. The app's badge says: "${input.badge}".`,
    abgelehnt: `The Bürgerschaft REJECTED it. Nothing changes because of it; "next" is null (the app says so itself).`,
    ueberwiesen: `The Bürgerschaft sent it to a committee; nothing is decided. "next" is null (the app explains the committee step itself).`,
  }[input.result]
  const prompt = `This is a paper of the Hamburg state parliament (Bürgerschaft). Type: ${input.kind}. ${outcome}
${DECISION_RULES.replace("{FOR_YOU}", forYouRule)}
${input.partLabels.length ? `It was voted on in parts. For each label write "parts" (same label, verbatim): ${input.partLabels.map((l) => `"${l}"`).join(", ")}. Labels refer to the numbered points of the Petitum ("Ziffer 1c" = point 1 c).` : `Return "parts" as an empty list.`}
Official title: ${input.title}
Text before the decision: ${input.reasons.slice(0, 4000)}
Petitum (what was voted on): ${input.petitum.slice(0, 3000)}`
  const step = input.result === "angenommen" ? "entschieden" : "beratung"
  const texts = (o: Out): MatterTexts => ({ title: o.title.de, badge: input.badge, about: o.about.de, forYou: o.forYou?.de ?? null, next: o.next?.de ?? null })
  const partIssues = (o: Out) => o.parts.filter((p) => p.text.de.length > 60 || /Ziffer|Punkt \d/.test(p.text.de)).map((p) => `part "${p.label}": höchstens 60 Zeichen, ohne „Ziffer“`)
  const ask = async (extra = "") =>
    (await generateText({ model: openai(MODEL()), system: SYSTEM, prompt: prompt + extra, output: Output.object({ schema }), maxRetries: 1 })).output as Out
  try {
    let out = await ask()
    if (input.result === "abgelehnt") out = { ...out, forYou: null, next: null }
    if (input.result === "ueberwiesen") out = { ...out, next: null }
    let issues = checkMatter(texts(out), step)
    delete issues.badge
    let extra = partIssues(out)
    for (let attempt = 0; attempt < 2 && (Object.keys(issues).length || extra.length); attempt++) {
      const list = [...Object.entries(issues).map(([f, w]) => `- "${f}": ${w!.join("; ")}`), ...extra.map((e) => `- ${e}`)].join("\n")
      out = await ask(`\n\nYour previous answer broke these rules. Write all fields again and fix them (count the characters):\n${list}\nPrevious answer: ${JSON.stringify(out)}`)
      if (input.result === "abgelehnt") out = { ...out, forYou: null, next: null }
      if (input.result === "ueberwiesen") out = { ...out, next: null }
      issues = checkMatter(texts(out), step)
      delete issues.badge
      extra = partIssues(out)
    }
    for (const f of ["about", "forYou", "next"] as const) {
      const v = out[f]
      if (!v || !issues[f]?.every((w) => /zu lang|mehr als zwei Sätze/.test(w))) continue
      out = { ...out, [f]: { de: firstSentence(v.de), en: firstSentence(v.en) } }
    }
    issues = checkMatter(texts(out), step)
    delete issues.badge
    if (issues.title?.length || issues.about?.length) {
      noteError("decision", new Error(`checks failed: ${JSON.stringify(issues)}`))
      return null
    }
    return {
      short: out.title,
      about: out.about,
      forYou: issues.forYou?.length ? null : out.forYou,
      next: issues.next?.length ? null : out.next,
      parts: out.parts.filter((p) => p.text.de.length <= 60 && !/Ziffer/.test(p.text.de)),
      places: out.places,
    }
  } catch (e) {
    noteError("decision", e)
    return null
  }
}

// ---------------------------------------------------------------------------------------------
// One draft per matter (Vorgang), by the editorial guide (claude/redaktionsleitfaden.md).

export { checkMatter, type MatterField, type MatterTexts } from "./checks"

/** Bump when the matter prompt or checks change: older drafts are redone, newest matters first. */
export const MATTER_DRAFT_VERSION = 9

export type MatterPaper = {
  number: string | null
  /** Plain type, e.g. "Antrag", "Empfehlung aus dem Ausschuss", "Stellungnahme: Polizei Hamburg". */
  kind: string
  date: string | null
  title: string
  /** Full text from the paper's page, or the feed excerpt when the page could not be read. */
  text: string
  /** What committees recorded about it. */
  sessions: string[]
  /** Recorded votes in the official wording ("2026-06-25 · Bezirksversammlung …: geändert beschlossen"). */
  results: string[]
}

export type MatterDraft = {
  /** Null when title or about failed twice: then nothing of this draft is used. */
  title: Localized | null
  badge: Localized | null
  about: Localized | null
  forYou: Localized | null
  next: Localized | null
  /** "Mehr dazu": details from the papers for those who want to know more. */
  more: Localized | null
  /** Fields left out because they failed the checks twice, with the reasons. */
  dropped: Partial<Record<MatterField, string[]>>
}

const MATTER_RULES = `Rules (from the editorial guide, apply to every field):
1. Only facts from the papers. No invented places, dates, reasons or consequences.
2. The NEWEST paper counts. If a committee changed the motion or an authority answered, describe that state, not the original wish.
3. Honest about the step: a motion "will"/"möchte", a recommendation "empfiehlt", a decision "soll"; a request to check something is a "Prüfauftrag" ("zuerst würde geprüft"). The district council (Bezirk) often can only ASK another authority (police, state authority): say so where it matters.
4. Leave a field null rather than guess. Never cut a sentence off.
5. Neutral: no judgement words (endlich, umstritten, gerettet, leider), no exclamation marks, no emojis, no questions. All parties treated alike.
6. Plain German with "du". No officialese or abbreviations (Drs., Drucksache, KUM, B-Plan, LSBG, FGÜ, BezVG, TOP, o.g., ggf.) and no technical terms copied from the paper (hochfrequentiert, in Rede stehend, Erforderlichkeit, Maßgabe, Beschlussempfehlung, Sachstand). Translate them ("Zebrastreifen" not "Fußgängerüberweg (FGÜ)").
7. Nothing twice: no party and no date in title, about or forYou (the app shows them elsewhere).
8. Who decides, precisely. Name the body exactly as the paper does, in plain words: "die Straßenverkehrsbehörde der Polizei" (in Hamburg the traffic authority is part of the police; only it can order Tempo 30, crossings or no-stopping zones), "das Bezirksamt", "die Behörde für Verkehr". Never just "die Stadt".
9. Report an authority's answer as it is worded. "hält für nicht nötig", "sieht keine Voraussetzung", "will prüfen", "stellt in Aussicht". Write "lehnt ab" or "abgelehnt" only if the paper says so. Nothing is ever "verboten" unless the paper says so.
10. "Hauptausschuss" decides for the district council between its sessions: write "die Bezirksversammlung" or "der Bezirk". "Regionalausschuss"/"Ausschuss" may stay as "der Ausschuss". A committee's vote is final only if its paper asks nobody else to vote. "Der Hauptausschuss folgt der Beschlussempfehlung" or "Die Bezirksversammlung schließt sich … an" at the end of a paper is a request: that vote is still to come. Until the council has voted, the badge names the committee ("Ausschuss empfiehlt …", "Ausschuss stimmt für …"), never a bare "beschlossen".
11. When the NEWEST paper is an authority's answer (Stellungnahme, Antwort, Mitteilung), "badge", "forYou" and "next" describe what follows from THAT answer, not the original wish. If the authority sees no need or no basis, forYou is "Vorerst ändert sich nichts." (plus what already applies there, if the answer says so); never describe the wished-for change as if it could still come.
13. Title and badge are shown on top of each other. The badge says where the matter stands; the title says WHAT it is about. Never repeat the badge's words in the title. The title names the concrete thing: which committee in full ("Stadtentwicklungsausschuss", "Verkehrsausschuss"), which person (for appointments, resignations, honours: the name as the paper gives it), which street or place.
  Good: title "Jana Richter verlässt den Verkehrsausschuss", badge "Neubesetzung beantragt". Bad: title "Rückzug von Jana Richter aus dem Ausschuss", badge "Rückzug aus Ausschuss beantragt" (repeats, and which committee?).
14. The title fits the step: never "beschlossen" or "soll" in the title while the matter is only asked for or being discussed.
15. Questions in a district council ("Anfrage gem. § 24/§ 27 BezVG") go to the Bezirksamt or a state authority, never to the Senat.
16. Invitations, requests for a report, hearings and questions: the title names WHO is asked and ABOUT WHAT, never only the procedure. "about" names the two or three core questions in plain words.
  Good: title "Feuerwehr zu Tempo 30 und Rettungswegen hören", about "Die Feuerwehr soll im Verkehrsausschuss erklären, was ihre Einsatzfahrten bremst und was sie bei Tempo 30 und Fahrradstraßen braucht. Laut Antrag sollen sichere Straßen und kurze Anfahrtszeiten zusammen geplant werden."
  Bad: title "Feuerwehr soll in Hamburg-Nord berichten" (about what? "soll" before any decision, the district says nothing), about "Dabei geht es um Verzögerungen und die Planung von Tempo 30" (whose delays?).
17. The reader lives in this district: never use the district's own name ("in Hamburg-Nord", "im Bezirk") as the place. Name the street, the neighbourhood (Stadtteil) or nothing.
18. "Recorded results" beat every other hint about the state. A vote of the Bezirksversammlung or the Hauptausschuss is the decision; the vote of any other committee is a step on the way unless rule 10 makes it final. "überwiesen": it goes to a committee. "zur Kenntnis genommen": there was no vote. "geändert beschlossen": it passed with changes; name the change only if the papers do. Say "abgelehnt" as plainly as "beschlossen". An authority's later answer is still the newest state.
19. Concrete words: every noun says whose and what ("Verzögerungen bei Einsatzfahrten", not "Verzögerungen"; "Parkplätze an der Kreuzung Mühlenkamp", not "Parkraum").

Fields:
- "title": max 45 characters. What changes, plus the place if the papers name a concrete one. No party, no question, no colon, no "&". "soll" only once decided.
  Good: "Holpriges Kopfsteinpflaster glätten", "Tempo 30 am Schulweg Poßmoorweg", "Zebrastreifen an der Fanny-Hensel-Schule". Bad: "Kopfstein glätten: Rad & Fuß schützen", "Volt will endlich das Pflaster loswerden".
- "badge": max 40 characters, no full stop. Where the matter stands, in CONTENT words: what the newest paper says or what was decided, never only the procedure.
  Good: "Behörde hält Tempo 30 für nicht nötig", "Ausschuss empfiehlt Lichtprüfung", "Prüfauftrag beschlossen" (only after the council's vote), "Bezirk lässt Halteverbote prüfen", "Bezirksamt plant den Zebrastreifen", "Feuerwehr wird in den Ausschuss eingeladen", "Gefordert", "Frage gestellt", "Beantwortet".
  If an authority sees no need for what was asked, say THAT, not its technical reason: "Behörde hält Tempo 30 für nicht nötig", not "Schulweg gilt nicht als hochfrequentiert".
  Bad: "Hauptausschuss folgt der Empfehlung" (says nothing), "Stellungnahme: Polizei Hamburg", "Info an die Politik", "Polizei sieht keine hohe Frequenz" (officialese).
- "about": max two sentences, about 200 characters. Sentence 1: what exactly, with place. Sentence 2 (optional): why, only with its origin ("laut Antrag", "laut Polizei"). No party, no date, no consequences for residents.
- "forYou": NEVER null, the app always shows it. What would concretely change in daily life nearby (ways, closures, parking, buses, noise, new crossings), naming streets only if the newest paper still names them. Max two sentences, no dates. {FOR_YOU}.
  When nothing changes directly in daily life (questions, invitations, reports, appointments, money lists, procedure, an authority that sees no need), say so in the first sentence: "Direkt ändert sich für dich nichts." Then, only if the papers say so, one sentence on what it is meant to lead to, in the conditional while undecided.
  Good: "Direkt ändert sich für dich nichts. Was die Feuerwehr berichtet, soll in spätere Entscheidungen über Tempo 30 und Fahrradstraßen einfließen." Good (question): "Direkt ändert sich für dich nichts. Die Antwort würde zeigen, wie viele Plätze es in den Kitas gibt."
- "next": one or two sentences: who acts next and how binding it is (request, check, recommendation). If the body that decides is not the district, say who it is. If an authority sees no need or nothing is planned, say so plainly.
  Example (traffic authority sees no need for Tempo 30): forYou "Vorerst ändert sich nichts." next "Tempo 30 kann nur die Straßenverkehrsbehörde der Polizei anordnen. Sie hält den Abschnitt für sicher und will die Lage weiter beobachten." Null if the papers give no hint.
- "more": "Mehr dazu" for readers who want details. Three to five plain sentences, max 650 characters, with facts from the papers that "about" leaves out: who brought it in (fractions by name are fine here, as the paper names them), what exactly is asked or proposed (points of the motion in plain words), the reasons the paper gives ("laut Antrag"), and when and where it is decided, if the papers say so. You may add ONE sentence on what the named committee or body generally does (e.g. "Der Stadtentwicklungsausschuss berät über Bebauungspläne und Bauvorhaben im Bezirk."), only if you are sure. Never repeat "about". Null if the papers give nothing more.
English fields: the same content in natural British English.`

const FOR_YOU_BY_STEP: Record<string, string> = {
  gefordert: `Nothing is decided: use the conditional ("würde", "könnte"; English "would"). If an authority has already said no, say that nothing changes for now`,
  beratung: `Nothing is decided: use the conditional ("würde", "könnte"; English "would"). If an authority has already said no, say that nothing changes for now`,
  entschieden: `It is decided, not yet done: "soll" (English "is meant to")`,
  umsetzung: `It is being carried out: plain present tense`,
  fertig: `It is done: past tense`,
}

const FOR_YOU_TURNED_DOWN = `The council rejected it or it was withdrawn: say that nothing changes, never describe the wish as if it could still come`
const FOR_YOU_CLOSED = `The committee closed it as "withdrawn or dealt with", without a vote: say what changed only if the papers say so, otherwise that nothing changes directly`

const matterSchema = z.object({
  title: localized,
  badge: localized,
  about: localized,
  // Never null: "Was heißt das für dich?" is shown on every matter (editorial guide, 17.12.2026).
  forYou: localized,
  next: localized.nullable(),
  more: localized.nullable(),
})

/** The first whole sentence. A full stop after a number ("bis zum 31. März", "Nr. 5") or an abbreviation is no sentence end. */
export function firstSentence(t: string): string {
  const months = "Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Quartal|Lebensjahr"
  const re = new RegExp(`(?<!\\b(?:z\\. ?B|bzw|ca|Nr|Str|St|Dr|u\\. ?a|d\\. ?h|usw|vgl|etc))(?<!\\d\\.)(?<!(?:^|\\s)\\p{L})\\.(?=\\s*$|\\s+(?!(?:${months})\\b)[A-ZÄÖÜ„])`, "gu")
  const m = re.exec(t)
  return m ? t.slice(0, m.index + 1) : t
}

function matterPrompt(input: { bezirk: string | null; step?: string; result?: string; papers: MatterPaper[] }): string {
  // Newest paper in full, older ones shorter: the newest one decides what is true now.
  const n = input.papers.length
  const body = input.papers
    .map((p, i) => {
      const max = i === n - 1 ? 7000 : 2500
      const head = `### Paper ${i + 1} of ${n}${i === n - 1 ? " (NEWEST)" : ""}: ${p.kind}${p.number ? `, ${p.number}` : ""}${p.date ? `, ${p.date}` : ""}`
      const sessions = p.sessions.length ? `\nRecorded in committee meetings:\n${p.sessions.slice(0, 4).join("\n")}` : ""
      const results = p.results.length ? `\nRecorded results (authoritative):\n${p.results.join("\n")}` : ""
      return `${head}\nOfficial title: ${p.title}\n${p.text.slice(0, max)}${sessions}${results}`
    })
    .join("\n\n")
  return `These papers of the Hamburg district council${input.bezirk ? ` ${input.bezirk}` : ""} (Bezirksversammlung) belong to ONE matter, oldest first.
${MATTER_RULES.replace("{FOR_YOU}", (input.result === "rejected" || input.result === "withdrawn" ? FOR_YOU_TURNED_DOWN : input.result === "closed" ? FOR_YOU_CLOSED : FOR_YOU_BY_STEP[input.step ?? ""]) ?? "Use the conditional unless the papers say it is decided")}

${body}`
}

/**
 * Title, badge, about, forYou and next for one matter. Every field runs through the guide's checks;
 * a failing draft gets one second try with the reasons, after which failing fields are left out
 * (if title or about fail, the whole draft is null and the paper's older texts stay).
 */
export async function draftMatter(input: { bezirk: string | null; step?: string; result?: string; voteReported?: boolean; papers: MatterPaper[] }): Promise<MatterDraft | null> {
  if (!hasDrafts() || !input.papers.length) return null
  const prompt = matterPrompt(input)
  const ask = async (extra = "") => {
    const { output } = await generateText({
      model: openai(MODEL()),
      system: SYSTEM,
      prompt: prompt + extra,
      output: Output.object({ schema: matterSchema }),
      maxRetries: 1,
    })
    return output as z.infer<typeof matterSchema>
  }
  const de = (o: z.infer<typeof matterSchema>): MatterTexts => ({ title: o.title.de, badge: o.badge.de, about: o.about.de, forYou: o.forYou.de, next: o.next?.de ?? null, more: o.more?.de ?? null })
  try {
    let out = await ask()
    let issues = checkMatter(de(out), input.step, input.bezirk, input)
    for (let attempt = 0; attempt < 2 && Object.keys(issues).length; attempt++) {
      const list = Object.entries(issues).map(([f, w]) => `- "${f}": ${w!.join("; ")}`).join("\n")
      out = await ask(`\n\nYour previous answer broke these rules. Write all fields again and fix them (count the characters):\n${list}\nPrevious answer: ${JSON.stringify(out)}`)
      issues = checkMatter(de(out), input.step, input.bezirk, input)
    }
    // Still too long: keep the first whole sentence of a text field rather than losing the draft (never a cut sentence).
    for (const f of ["about", "forYou", "next"] as const) {
      const why = issues[f]
      const v = out[f]
      if (!v || !why?.every((w) => /zu lang|mehr als zwei Sätze/.test(w))) continue
      const first = firstSentence
      out = { ...out, [f]: { de: first(v.de), en: first(v.en) } }
    }
    issues = checkMatter(de(out), input.step, input.bezirk, input)
    const bad = (f: MatterField) => Boolean(issues[f]?.length)
    if (bad("title") || bad("about")) return { title: null, badge: null, about: null, forYou: null, next: null, more: null, dropped: issues }
    return {
      title: out.title,
      badge: bad("badge") ? null : out.badge,
      about: out.about,
      forYou: bad("forYou") ? null : out.forYou,
      next: bad("next") ? null : out.next,
      more: bad("more") ? null : out.more,
      dropped: issues,
    }
  } catch (e) {
    noteError("matter", e)
    return null
  }
}
