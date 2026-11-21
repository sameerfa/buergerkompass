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

const shortSchema = z.object({ short: localized, about: localized })

/** Short title + one sentence for a council paper, from its title and excerpt only. */
export async function draftPaper(input: { kind: string; title: string; excerpt: string }): Promise<{ short: Localized; about: Localized } | null> {
  if (!hasDrafts()) return null
  try {
    const { output } = await generateText({
      model: openai(MODEL()),
      system: SYSTEM,
      prompt: `This is a paper of a Hamburg district council (Bezirksversammlung). Type: ${input.kind}.
Write "short": a friendly title, max 50 characters. Write "about": one sentence saying what the paper wants or answers.
Official title: ${input.title}
Excerpt: ${input.excerpt.slice(0, 1500)}`,
      output: Output.object({ schema: shortSchema }),
      maxRetries: 1,
    })
    return output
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
