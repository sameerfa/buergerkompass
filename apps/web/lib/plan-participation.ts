// "Kann ich mitreden?" for a Bebauungsplan in progress, from the participation we already know
// (DiPlanBeteiligung, Amtlicher Anzeiger). Pure, so it can be tested.
import { formatDate, type DetailView, type ListItem, type Localized } from "@workspace/shared-kernel"
import { planKey } from "@workspace/shared-kernel/text-rules"

export type KnownHearing = { kind: string; until: Date | null; hearingAt: Date | null; place: string | null; link: string }

const day = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })

/**
 * The plan's key as the participation sources write it ("Barmbek-Nord 60" → "barmbeknord60"). From the plan's
 * readable name in the kind line ("Bebauungsplan · Eppendorf 21 (2. Änderung)"), so changes match the Anzeiger.
 */
export function keyOfPlan(i: ListItem): string | null {
  if (!i.id.startsWith("bp:")) return null
  const name = i.view.kind.de.match(/^Bebauungsplan · (.+)$/)?.[1] ?? i.id.slice(3)
  return planKey(name) || null
}

/**
 * Open now: comment until …, or a meeting coming up. Otherwise the last one we know, and that the next
 * step shows up in Mitreden. Never a guess about what the city will do.
 */
export function canJoin(hs: KnownHearing[], today: string): { answer: Localized; action?: DetailView["action"] } {
  const open = hs.find((h) => h.kind !== "plandiskussion" && h.until && day(h.until) >= today)
  if (open) {
    const d = formatDate(day(open.until!))
    return {
      answer: { de: `Ja, bis ${d.de}. Der Entwurf liegt öffentlich aus, du kannst dazu Stellung nehmen.`, en: `Yes, until ${d.en}. The draft is on public display and you can comment on it.` },
      action: { label: { de: `Jetzt mitreden, bis ${d.de}`, en: `Have your say, until ${d.en}` }, url: open.link },
    }
  }
  const meeting = hs.find((h) => h.kind === "plandiskussion" && h.hearingAt && day(h.hearingAt) >= today)
  if (meeting) {
    const d = formatDate(day(meeting.hearingAt!))
    const where = meeting.place ? `, ${meeting.place}` : ""
    return {
      answer: { de: `Ja: Öffentliche Plandiskussion am ${d.de}${where}. Dort kannst du Fragen stellen und Hinweise geben.`, en: `Yes: public planning meeting on ${d.en}${where}. You can ask questions and make suggestions there.` },
      action: { label: { de: `Zur Plandiskussion am ${d.de}`, en: `Planning meeting on ${d.en}` }, url: meeting.link },
    }
  }
  const last = hs.find((h) => (h.kind === "plandiskussion" ? h.hearingAt : h.until))
  if (last) {
    const d = formatDate(day((last.kind === "plandiskussion" ? last.hearingAt : last.until)!))
    const what = last.kind === "plandiskussion" ? { de: "eine öffentliche Plandiskussion", en: "a public planning meeting" } : { de: "die öffentliche Auslegung", en: "the public display" }
    return {
      answer: {
        de: `Gerade nicht. Zuletzt gab es ${what.de} (bis ${d.de}). Wenn wieder etwas offen ist, steht es in Mitreden.`,
        en: `Not right now. The last step was ${what.en} (until ${d.en}). When something opens again, it shows in Mitreden.`,
      },
    }
  }
  return {
    answer: {
      de: "Gerade ist keine Beteiligung offen. Sobald der Entwurf ausliegt oder eine Plandiskussion ansteht, zeigen wir es dir in Mitreden.",
      en: "Nothing is open right now. As soon as the draft goes on display or a planning meeting is set, it shows in Mitreden.",
    },
  }
}

/** Adds "Kann ich mitreden?" (and, when open, the button) to plans in progress. */
export function withCanJoin(i: ListItem, known: Map<string, KnownHearing[]>, today: string): ListItem {
  const key = keyOfPlan(i)
  if (!key || i.stage !== "planned") return i
  const { answer, action } = canJoin(known.get(key) ?? [], today)
  const fact = { label: { de: "Kann ich mitreden?", en: "Can I have a say?" }, value: answer }
  return { ...i, view: { ...i.view, facts: [fact, ...i.view.facts], ...(action ? { action } : {}) } }
}
