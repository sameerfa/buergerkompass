"use client"

import * as React from "react"
import { Bug, CircleHelp, Handshake, Lightbulb, X } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { useApp } from "@/components/providers"
import { CONTACT_EMAIL, FEEDBACK_CARD_VISIT, mailto, type ContactKind } from "@/lib/contact"
import { readJson } from "@/lib/use-since"

const ICON: Record<ContactKind, typeof Bug> = { frage: CircleHelp, idee: Lightbulb, fehler: Bug, kooperation: Handshake }

/** Profil: "Feedback und Kontakt", four ways in, each a ready e-mail. */
export function ContactCard() {
  const { m, area } = useApp()
  const where = area ? `Bezirk: ${area.bezirk}${area.stadtteil ? `, ${area.stadtteil}` : ""}` : null
  const page = typeof window === "undefined" ? null : `Seite: ${window.location.pathname}`
  const kinds: ContactKind[] = ["frage", "idee", "fehler", "kooperation"]
  return (
    <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl">{m.contactTitle}</h2>
        <p className="text-sm text-muted-foreground">{m.contactSub}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {kinds.map((k) => {
          const Icon = ICON[k]
          return (
            <a
              key={k}
              href={mailto(k, k === "fehler" ? [where, page] : [])}
              className="flex min-h-14 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-primary" strokeWidth={1.75} />
              {m.contactKind[k]}
            </a>
          )
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        {m.contactMail} <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-2">{CONTACT_EMAIL}</a>
      </p>
    </section>
  )
}

/** At the end of every sheet: report a wrong text or fact, with the matter in the mail. */
export function ReportLink({ title, kind, url }: { title: string; kind: string; url?: string }) {
  const { m, area } = useApp()
  return (
    <a
      href={mailto("fehler", [`Vorgang: ${title}`, `Art: ${kind}`, url ? `Quelle: ${url}` : null, area ? `Bezirk: ${area.bezirk}` : null])}
      className="flex min-h-11 items-center gap-2 self-start text-sm text-muted-foreground underline-offset-4 hover:underline"
    >
      <Bug aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
      {m.reportWrong}
    </a>
  )
}

const CARD_KEY = "bk.feedbackCard"

/** Once, from the third visit on: "Du testest den Bürgerkompass. Was fehlt dir?" Gone for good once closed or used. */
export function FeedbackCard({ visit }: { visit: number }) {
  const { m } = useApp()
  const [closed, setClosed] = React.useState(() => readJson<boolean>(CARD_KEY) === true)
  if (closed || visit < FEEDBACK_CARD_VISIT) return null
  const close = () => {
    try {
      localStorage.setItem(CARD_KEY, "true")
    } catch {
      // private mode: it just shows again next time
    }
    setClosed(true)
  }
  return (
    <section className="relative flex flex-col gap-2 rounded-2xl border border-foreground/80 p-4 pr-12">
      <Button variant="ghost" size="icon" className="absolute top-1.5 right-1.5 size-11 rounded-full" aria-label={m.sheetClose} onClick={close}>
        <X aria-hidden />
      </Button>
      <h2 className="font-heading text-lg leading-snug">{m.feedbackCardTitle}</h2>
      <p className="text-sm text-muted-foreground">{m.feedbackCardText}</p>
      <Button asChild className="mt-1 min-h-11 self-start rounded-full" onClick={close}>
        <a href={mailto("idee")}>
          <Lightbulb aria-hidden />
          {m.feedbackCardButton}
        </a>
      </Button>
    </section>
  )
}
