// Plain-language drafts (ADR-006). Server-side only; runs at ingest, once per item and text version.
// Only public official text goes in, never user data. Never used for party positions, and never
// for DIPAS texts (CC BY-NC-ND: no derivatives).
import { createHash } from "node:crypto"
import { openai } from "@ai-sdk/openai"
import { generateText, Output } from "ai"
import { z } from "zod"
import type { Localized } from "@workspace/shared-kernel"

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

const MODEL = () => process.env.OPENAI_MODEL || "gpt-5-mini"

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
    console.error("[drafts] project draft failed:", e instanceof Error ? e.message : e)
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
    console.error("[drafts] paper draft failed:", e instanceof Error ? e.message : e)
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
    console.error("[drafts] kind draft failed:", e instanceof Error ? e.message : e)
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
    console.error("[drafts] source summary failed:", e instanceof Error ? e.message : e)
    return null
  }
}

/** Bump when the Bürgerschaft prompt changes: older drafts are redone. */
export const DECISION_DRAFT_VERSION = 1

/**
 * Plain words for a Bürgerschaft decision, from the paper's own text (reasons + Petitum) only.
 * `places` must come from the given list; `parts` explains each separately voted part by its protocol label.
 */
export async function draftDecision(input: {
  title: string
  kind: string
  result: "angenommen" | "abgelehnt" | "ueberwiesen"
  reasons: string
  petitum: string
  partLabels: string[]
  places: readonly string[]
}): Promise<{ short: Localized; about: Localized; forYou: Localized | null; next: Localized | null; parts: { label: string; text: Localized }[]; places: string[] } | null> {
  if (!hasDrafts()) return null
  const schema = z.object({
    short: localized.describe("Friendly title, max 60 characters"),
    about: localized.describe("1-2 sentences: what this is about and what the paper wants"),
    forYou: localized.nullable().describe("1-2 sentences on what would concretely change for residents, or null"),
    next: localized.nullable().describe("1-2 sentences: what happens now, from the Petitum (who has to do what, report deadline), or null"),
    parts: z.array(z.object({ label: z.string(), text: localized.describe("One short sentence: what this part asks for") })),
    places: z.array(z.enum(input.places as [string, ...string[]])).describe("Hamburg Bezirke/Stadtteile the paper concretely concerns; empty if city-wide"),
  })
  const rule = {
    angenommen: `The Bürgerschaft ADOPTED it. "forYou": what is meant to change ("soll"; English "is meant to"), only if concrete. "next": who has to do what now, as the Petitum says. Most adopted motions only ASK the Senate ("Der Senat wird ersucht"): say it is a request, not a law, and give the report deadline if there is one.`,
    abgelehnt: `The Bürgerschaft REJECTED it. Nothing changes because of it. Set "forYou" and "next" to null. Describe what it wanted in "about".`,
    ueberwiesen: `The Bürgerschaft sent it to a committee; nothing is decided. "forYou" only in the conditional ("würde"; English "would"). Set "next" to null.`,
  }[input.result]
  try {
    const { output } = await generateText({
      model: openai(MODEL()),
      system: SYSTEM,
      prompt: `This is a paper of the Hamburg state parliament (Bürgerschaft). Type: ${input.kind}. ${rule}
Use only facts from the text. No party opinions, no judgement.
${input.partLabels.length ? `It was voted on in parts. For each label write "parts" (same label, verbatim): ${input.partLabels.map((l) => `"${l}"`).join(", ")}. Labels refer to the numbered points of the Petitum ("Ziffer 1c" = point 1 c).` : `Return "parts" as an empty list.`}
"places": only Stadtteile or Bezirke the paper is concretely about (a building, a street, a project there), not places mentioned as background.
Official title: ${input.title}
Text before the decision: ${input.reasons.slice(0, 4000)}
Petitum (what was voted on): ${input.petitum.slice(0, 3000)}`,
      output: Output.object({ schema }),
      maxRetries: 1,
    })
    const out = output as z.infer<typeof schema>
    return input.result === "abgelehnt" ? { ...out, forYou: null, next: null } : input.result === "ueberwiesen" ? { ...out, next: null } : out
  } catch (e) {
    console.error("[drafts] decision draft failed:", e instanceof Error ? e.message : e)
    return null
  }
}
