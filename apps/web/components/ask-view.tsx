"use client"

import * as React from "react"
import { ArrowLeft, Check, ChevronDown, Copy, ExternalLink, FileText, Loader2, Mail } from "lucide-react"
import { formatDate, type ContactBlock, type DetailView } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible"
import { DrawerDescription, DrawerHeader, DrawerTitle } from "@workspace/ui/components/drawer"
import { TEXT_LINK } from "@/components/chip"
import { InAppLink } from "@/components/in-app-link"
import { useApp } from "@/components/providers"
import { councilEmail, councilPage, messageLink } from "@/lib/contact"
import { pageTypeOf } from "@/lib/page-type"
import { startFor } from "@/lib/return-to"
import { trackOut } from "@/lib/track"

const WATCH = "https://www.abgeordnetenwatch.de/hamburg"

/** Your Bürgerschaft MPs, and the public way to ask them. */
function Mps() {
  const { m, area } = useApp()
  const [mps, setMps] = React.useState<{ name: string; party: string | null }[] | null>(null)
  const wkBu = area?.wkBu ?? null
  React.useEffect(() => {
    setMps(null)
    if (!wkBu) return
    let live = true
    fetch(`/api/mps?wkBu=${encodeURIComponent(wkBu)}`)
      .then((r) => (r.ok ? r.json() : { mps: [] }))
      .then((d: { mps: { name: string; party: string | null }[] }) => live && setMps(d.mps))
      .catch(() => live && setMps([]))
    return () => {
      live = false
    }
  }, [wkBu])
  return (
    <div className="flex flex-col gap-1">
      {!wkBu ? (
        // A full page load on purpose: the sheet is in the address, so coming back reopens it.
        <a href="/start" onClick={(e) => { e.currentTarget.href = startFor(window.location.pathname + window.location.search) }} className={TEXT_LINK}>
          {m.askMpsNoArea}
        </a>
      ) : mps === null ? (
        <p className="flex items-center gap-2 text-muted-foreground">
          <Loader2 aria-hidden className="size-4 animate-spin" />
          {m.loading}
        </p>
      ) : mps.length ? (
        <p className="font-medium">{mps.map((p) => `${p.name}${p.party ? ` (${p.party})` : ""}`).join(" · ")}</p>
      ) : (
        <p>{m.askMpsNone}</p>
      )}
      <p className="text-[15px] text-muted-foreground">{m.askMpsNote}</p>
      <Button asChild variant="outline" className="mt-1 min-h-11 justify-between">
        {/* A way out on purpose: you ask your question on that site. */}
        <a href={WATCH} target="_blank" rel="noreferrer" onClick={() => trackOut(WATCH)}>
          {m.askPublic}
          <ExternalLink aria-hidden />
        </a>
      </Button>
    </div>
  )
}

/**
 * "Frage stellen": one right place to ask, a message with the reference already in it, other ways folded. `own` is
 * "Eigenes Anliegen einreichen": the same way with an empty message. The app never sends anything itself.
 */
export function AskView({ view, contacts: c, own, onBack, onOpen }: { view: DetailView; contacts: ContactBlock; own: boolean; onBack: () => void; onOpen: (url: string, label?: string) => void }) {
  const { m, t } = useApp()
  const [reference] = c.reference.split("\n")
  const [text, setText] = React.useState(own ? m.askOwnDraft : m.askDraft(view.title, reference ?? ""))
  const [copied, setCopied] = React.useState(false)
  const council = c.council
  const mail = council ? councilEmail(council.name) : null
  const page = council ? councilPage(council.name) : null
  const decidesItself = !c.decides || c.decides.who.de === council?.name

  // Reports, questions and traffic orders: the council has the paper, but decides nothing about it.
  const type = pageTypeOf(view)
  const why = !council
    ? m.askWhyMps
    : type === "regel"
      ? m.askWhyRule
      : !decidesItself
        ? m.askWhyOther(t(c.decides!.who))
        : type === "entscheidung"
          ? m.askWhyCouncil
          : m.askWhyPaper

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  const copyButton = (
    <Button variant={mail ? "outline" : "default"} className="min-h-12" onClick={copy}>
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
      {copied ? m.askCopied : m.askCopyText}
    </Button>
  )

  return (
    <>
      <DrawerHeader className="px-5 text-left!">
        <Button variant="ghost" className="min-h-11 self-start px-2" onClick={onBack}>
          <ArrowLeft aria-hidden />
          {m.back}
        </Button>
        <DrawerTitle className="text-[2rem] text-balance hyphens-auto">{own ? m.askOwn : m.askOpen}</DrawerTitle>
        <DrawerDescription>{own ? m.askOwnWhy : t(view.heading) || view.title}</DrawerDescription>
      </DrawerHeader>
      <div className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto px-5 pb-6">
        <section className="flex flex-col gap-1 border-t pt-4">
          <p className="text-[15px] text-muted-foreground">{own ? m.askOwnTo : m.askBest}</p>
          <h3 className="text-[1.65rem] hyphens-auto">{council ? council.name : m.askMpsLabel}</h3>
          {own ? null : <p>{why}</p>}
          {council ? null : <Mps />}
        </section>
        <section className="flex flex-col gap-2">
          <label htmlFor="ask-message" className="font-semibold">
            {m.askMessage}
          </label>
          <textarea
            id="ask-message"
            rows={9}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-full border border-input bg-card p-3 text-base leading-relaxed outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          <p className="text-[15px] text-muted-foreground">{own ? m.askOwnHint : m.askRefHint}</p>
        </section>
        <div className="flex flex-col gap-2">
          {mail ? (
            <Button asChild className="min-h-12">
              <a href={messageLink(mail, own ? m.askOwnSubject : (reference ?? "").replace(/^Betrifft: /, "Frage zu "), text)}>
                <Mail aria-hidden />
                {m.askMail}
              </a>
            </Button>
          ) : null}
          {copyButton}
          {council && page && !mail ? (
            <InAppLink href={page} label={council.name} onOpen={onOpen} className={TEXT_LINK}>
              {m.askPage}
              <FileText aria-hidden className="size-4" />
            </InAppLink>
          ) : null}
        </div>
        {council ? (
          <Collapsible className="border-y">
            <CollapsibleTrigger className="group flex min-h-12 w-full items-center justify-between text-left font-medium">
              {m.askMore}
              <ChevronDown aria-hidden className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent className="flex flex-col gap-4 pb-4">
              <div className="flex flex-col gap-1">
                <p className="font-medium">{council.committee ?? council.name}</p>
                <p className="text-[15px] text-muted-foreground">{m.askQuestionTime}</p>
                {council.next ? <p className="text-[15px] text-muted-foreground">{`${m.askNext}: ${t(formatDate(council.next.date))}`}</p> : null}
                <InAppLink href={council.next?.url ?? council.calendar} label={council.committee ?? council.name} onOpen={onOpen} className={TEXT_LINK}>
                  {council.next ? m.askAgenda : m.askCalendar}
                  <FileText aria-hidden className="size-4" />
                </InAppLink>
              </div>
              {c.askMps ? (
                <div className="flex flex-col gap-1 border-t pt-4">
                  <p className="text-[15px] text-muted-foreground">{m.askMpsLabel}</p>
                  <Mps />
                </div>
              ) : null}
            </CollapsibleContent>
          </Collapsible>
        ) : null}
      </div>
    </>
  )
}
