"use client"

import * as React from "react"
import {
  ArrowLeft,
  Bell,
  BellRing,
  Building,
  Check,
  Bus,
  CalendarDays,
  ChevronDown,
  Clock,
  Copy,
  Euro,
  ExternalLink,
  FileText,
  Info,
  Landmark,
  Loader2,
  MapPin,
  MessagesSquare,
  Navigation,
  Sparkles,
  Users,
  X,
  type LucideIcon,
} from "lucide-react"
import { formatDate, TOPIC_LABEL, type ContactBlock, type DetailView, type Localized, type Ref, type Stage, type TimelineStep } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible"
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@workspace/ui/components/drawer"
import { TEXT_LINK } from "@/components/chip"
import { ReportLink } from "@/components/feedback"
import { TOPIC_ICON } from "@/components/item-icon"
import { StatusBadge } from "@/components/status-badge"
import { VoteChip } from "@/components/vote-chips"
import { useApp } from "@/components/providers"
import { forYouOf } from "@/lib/for-you"
import { barOf } from "@/lib/step-bar"
import { startFor } from "@/lib/return-to"
import { showSheetInUrl, trackOut, trackView } from "@/lib/track"
import { InAppLink } from "@/components/in-app-link"
import { useWatchList } from "@/lib/watch"

/** A document to read inside the sheet. The server looks up its URL from the ref. */
/** A document to read inside the sheet: an item's source by ref (the server looks up its URL), or a plain link. */
export type Doc = { ref?: Ref; url?: string; title: string | null }

const sameRef = (a: Ref | undefined, b: Ref) => Boolean(a) && a!.domain === b.domain && a!.id === b.id
const sourceUrl = (d: Doc) =>
  d.ref ? `/api/source?domain=${encodeURIComponent(d.ref.domain)}&id=${encodeURIComponent(d.ref.id)}` : `/api/source?url=${encodeURIComponent(d.url ?? "")}`

type SourceView = {
  url: string
  title: string | null
  summary: Localized | null
  text: string | null
  status: "ok" | "pdf" | "unavailable"
  verbatimOnly: boolean
}

/** Icons for the fact tiles, keyed by the German label the domains use. Facts without one still show, just without an icon. */
const FACT_ICON: Record<string, LucideIcon> = {
  "Wann?": CalendarDays,
  "Wie lange?": Clock,
  "Für welchen Zeitraum?": Clock,
  "Wie weit weg?": Navigation,
  "Wo?": MapPin,
  "Wahlkreis": MapPin,
  "Bus und Bahn?": Bus,
  "Wer macht das?": Building,
  "Wer zahlt?": Building,
  "Wer bekommt es?": Building,
  "Welcher Bezirk?": Building,
  "Wie viel Geld?": Euro,
  "Art": FileText,
  "Wie viele machen mit?": Users,
  "Partei": Landmark,
  "Wer hat's eingebracht?": Users,
  "Wer entscheidet?": Landmark,
  "Wer antwortet?": Landmark,
}
/** Facts that belong in "Alle Details" even when short: references and explanations, not things to see at a glance. */
const DETAIL_ONLY = new Set([
  "Offizieller Titel",
  "Offizieller Name",
  "Offizielle Bezeichnung",
  "Nummer im Bezirk",
  "Name des Plans",
  "Warum du das siehst",
  "Was ist das?",
  "Gut zu wissen",
])
const MAX_TILES = 4
const TILE_MAX_CHARS = 40

/** Where the matter stands, on the same four steps as the cards on the home screen. */
function StandBar({ filled }: { filled: number }) {
  const { m } = useApp()
  const labels = [m.step.gefordert, m.step.beratung, m.step.entschieden, m.stepDone]
  return (
    <section role="img" aria-label={m.standAria(labels[filled - 1]!, filled)} className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-1">
        {labels.map((l, i) => (
          <span key={l} className={i < filled ? "h-2 bg-foreground" : "h-2 bg-border"} />
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1 text-sm text-muted-foreground">
        {labels.map((l, i) => (
          <span key={l} className={i === filled - 1 ? "font-semibold text-foreground" : undefined}>
            {l}
          </span>
        ))}
      </div>
    </section>
  )
}

/** The next public meeting that deals with the matter: date, body, place. */
function NextMeeting({ next, onOpen }: { next: NonNullable<NonNullable<ContactBlock["council"]>["next"]>; onOpen: (url: string, label?: string) => void }) {
  const { m, t } = useApp()
  return (
    <InAppLink href={next.url} label={next.body} onOpen={onOpen} className="flex items-center gap-3 border-y py-3.5">
      <CalendarDays aria-hidden className="size-6 shrink-0" strokeWidth={1.75} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">
          {next.onAgenda ? m.askOnAgenda : m.askNext}: {next.body}
        </span>
        <span className="text-sm text-muted-foreground">
          {t(formatDate(next.date))}
          {next.time ? `, ${next.time} Uhr` : ""}
          {next.place ? ` · ${next.place}` : ""}
        </span>
      </span>
      <FileText aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </InAppLink>
  )
}

/** The item's real path: one row per step, the current one marked. Later steps say what can happen, not what will. */
/** How the Bürgerschaft voted: one row of factions per vote (or per part), in a fixed order. */
function Votes({ votes }: { votes: NonNullable<DetailView["votes"]> }) {
  const { m, t } = useApp()
  return (
    <section className="flex flex-col gap-2">
      <div>
        <h3 className="text-[1.65rem]">{m.votesTitle}</h3>
        <p className="text-muted-foreground">{t(votes.result)}</p>
      </div>
      {votes.parts.map((p, i) => (
        <div key={i} className={votes.parts.length > 1 ? "flex flex-col gap-1.5 border-t pt-3" : "flex flex-col gap-1.5"}>
          {p.label ? <p className="leading-snug">{t(p.label)}</p> : votes.parts.length > 1 ? <p className="leading-snug">{m.votesPart(i + 1)}</p> : null}
          {votes.parts.length > 1 ? <p className="text-sm text-muted-foreground">{t(p.result)}</p> : null}
          <div className="flex flex-wrap gap-1.5">
            {p.votes.map((v) => (
              <VoteChip key={v.name} name={v.name} vote={v.vote} />
            ))}
          </div>
        </div>
      ))}
      {votes.members ? <p className="text-muted-foreground">{t(votes.members)}</p> : null}
      <p className="text-sm text-muted-foreground">{m.votesNote}</p>
    </section>
  )
}

function Timeline({ steps, onOpen }: { steps: TimelineStep[]; onOpen: (s: TimelineStep) => void }) {
  const { m, t } = useApp()
  return (
    <section className="flex flex-col">
      <h3 className="mb-3 text-[1.65rem]">{m.timelineTitle}</h3>
      <ol className="flex flex-col">
        {steps.map((s, i) => (
          <li key={i} className="flex min-h-12 gap-3">
            <div className="flex w-5 shrink-0 flex-col items-center">
              {s.state === "done" ? (
                <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-foreground text-background">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              ) : s.state === "now" ? (
                <span aria-hidden className="flex size-5 items-center justify-center rounded-full border-[3px] border-foreground bg-card">
                  <span className="size-1.5 rounded-full bg-foreground" />
                </span>
              ) : (
                <span aria-hidden className="size-5 rounded-full border-2 border-border bg-background" />
              )}
              {i < steps.length - 1 ? <span aria-hidden className="my-0.5 w-0.5 flex-1 bg-border" /> : null}
            </div>
            <div className="flex flex-col gap-0.5 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                {/* A step backed by a document opens it here in the sheet ("Gefordert" → the motion, "Entschieden" → the minutes). */}
                {s.source ? (
                  <button
                    type="button"
                    onClick={() => onOpen(s)}
                    aria-label={m.stepSourceAria(t(s.label))}
                    className="-my-1 flex min-h-8 items-center gap-1 font-semibold underline decoration-muted-foreground/60 underline-offset-4 hover:decoration-foreground"
                  >
                    {t(s.label)}
                    <FileText aria-hidden className="size-3.5 text-muted-foreground" />
                  </button>
                ) : (
                  <span className={s.state === "later" ? "font-semibold text-muted-foreground" : "font-semibold"}>{t(s.label)}</span>
                )}
                {s.state === "now" ? (
                  <span className="bg-primary px-2 py-0.5 text-sm font-semibold text-primary-foreground">{m.timelineNow}</span>
                ) : null}
              </div>
              {s.text ? <span className="text-muted-foreground">{t(s.text)}</span> : null}
            </div>
          </li>
        ))}
      </ol>
      <p className="flex gap-1.5 text-sm text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        {m.timelineNote}
      </p>
    </section>
  )
}

/** "Wen kann ich dazu fragen?" (These 12): who decides, the council, your MPs where they're the right people, a reference to copy. */
function Contacts({ c, onOpen }: { c: ContactBlock; onOpen: (url: string, label?: string) => void }) {
  const { m, t, area } = useApp()
  const [mps, setMps] = React.useState<{ name: string; party: string | null }[] | null>(null)
  const [copied, setCopied] = React.useState(false)
  const wkBu = area?.wkBu ?? null

  React.useEffect(() => {
    setMps(null)
    if (!c.askMps || !wkBu) return
    let live = true
    fetch(`/api/mps?wkBu=${encodeURIComponent(wkBu)}`)
      .then((r) => (r.ok ? r.json() : { mps: [] }))
      .then((d: { mps: { name: string; party: string | null }[] }) => live && setMps(d.mps))
      .catch(() => live && setMps([]))
    return () => {
      live = false
    }
  }, [c.askMps, wkBu])

  async function copy() {
    try {
      await navigator.clipboard.writeText(c.reference)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <section className="flex flex-col gap-3 bg-secondary p-4">
      <h3 className="text-[1.65rem]">{m.askTitle}</h3>
      {c.decides ? (
        <div>
          <p className="text-sm text-muted-foreground">{m.askDecides}</p>
          <p className="font-medium">{t(c.decides.who)}</p>
          {c.decides.note ? <p className="text-sm text-muted-foreground">{t(c.decides.note)}</p> : null}
        </div>
      ) : null}
      {c.council ? (
        <div className="flex flex-col gap-1 border-t pt-3">
          <p className="text-sm text-muted-foreground">{m.askCouncil}</p>
          <p className="font-medium">{c.council.committee ?? c.council.name}</p>
          {c.council.last ? <p className="text-sm text-muted-foreground">{`${m.askLast} ${t(formatDate(c.council.last))}`}</p> : null}
          <p className="text-sm text-muted-foreground">{m.askQuestionTime}</p>
          <Button asChild variant="outline" className="mt-1 min-h-11 justify-between">
            <InAppLink href={c.council.next?.url ?? c.council.calendar} label={c.council.committee ?? c.council.name} onOpen={onOpen}>
              {c.council.next ? m.askAgenda : m.askCalendar}
              <FileText aria-hidden />
            </InAppLink>
          </Button>
        </div>
      ) : null}
      {c.askMps ? (
        <div className="flex flex-col gap-1 border-t pt-3">
          <p className="text-sm text-muted-foreground">{m.askMpsLabel}</p>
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
            <p className="text-sm">{m.askMpsNone}</p>
          )}
          <p className="text-sm text-muted-foreground">{m.askMpsNote}</p>
          <Button asChild variant="outline" className="mt-1 min-h-11 justify-between">
            {/* A way out on purpose: you ask your question on that site. */}
            <a href="https://www.abgeordnetenwatch.de/hamburg" target="_blank" rel="noreferrer" onClick={() => trackOut("https://www.abgeordnetenwatch.de/hamburg")}>
              {m.askPublic}
              <ExternalLink aria-hidden />
            </a>
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-1 border-t pt-3">
        <p className="text-sm text-muted-foreground">{m.askReference}</p>
        <pre className="whitespace-pre-wrap bg-background p-3 font-sans text-[15px]">{c.reference}</pre>
        <Button variant="outline" className="min-h-11" onClick={copy}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? m.askCopied : m.askCopy}
        </Button>
      </div>
    </section>
  )
}

/** "Beobachten": follow a matter on this device; new replies or decisions then show under Profil. */
function FollowButton({ view }: { view: DetailView }) {
  const { m } = useApp()
  const { isWatched, toggle } = useWatchList()
  if (!view.follow) return null
  const on = isWatched(view.ref.id)
  return (
    <Button variant={on ? "secondary" : "default"} className="min-h-12 flex-1" onClick={() => toggle(view.ref.id, view.title, view.follow!.count)} aria-pressed={on}>
      {on ? <BellRing aria-hidden /> : <Bell aria-hidden />}
      {on ? m.followOn : m.followOff}
    </Button>
  )
}

/** The one bottom sheet (PRD): renders any DetailView; the official source opens inside it, the link out comes last. */
/** `failed`: the full view of a slim card (view.partial) could not be loaded, e.g. offline. `doc`: a source opened on its own. */
export function DetailSheet({ view, doc: standalone, failed = false, onClose }: { view: DetailView | null; doc: Doc | null; failed?: boolean; onClose: () => void }) {
  const { m, t } = useApp()
  // The document being read: one of the sheet's (its own source, a timeline step) or one opened on its own.
  const [doc, setDoc] = React.useState<Doc | null>(null)
  const [source, setSource] = React.useState<SourceView | "loading" | "error" | null>(null)
  const loadId = React.useRef(0)

  const showDoc = React.useCallback(async (d: Doc) => {
    const id = ++loadId.current
    setDoc(d)
    setSource("loading")
    trackView("quelle", d.ref ?? d.url ?? "")
    try {
      const res = await fetch(sourceUrl(d))
      const next = res.ok ? ((await res.json()) as SourceView) : "error"
      if (id === loadId.current) setSource(next)
    } catch {
      if (id === loadId.current) setSource("error")
    }
  }, [])

  // Every sheet that opens counts as a page view of its own (see lib/track.ts). Keyed by the item, so a slim
  // card that is swapped for its full view (view.partial) neither counts twice nor closes an open source.
  const viewKey = view ? `${view.ref.domain}|${view.ref.id}` : null
  React.useEffect(() => {
    loadId.current++
    setDoc(null)
    setSource(null)
    if (view) trackView("blatt", view.ref)
    else if (standalone) void showDoc(standalone)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- by the item's key, not the view object (see above)
  }, [viewKey, standalone, showDoc])

  const backToSheet = () => {
    loadId.current++
    setDoc(null)
    setSource(null)
    if (view) showSheetInUrl(view.ref)
  }
  /** A link inside the sheet (meeting, agenda): read here, "Zurück" leads back to the sheet. */
  const readHere = (url: string, label?: string) => void showDoc({ url, title: label ?? null })

  const link = view?.officialLink
  const facts = view?.facts ?? []
  const bar = view ? barOf(view.step, view.stage) : null
  const tiles = facts.filter((f) => !DETAIL_ONLY.has(f.label.de) && t(f.value).length <= TILE_MAX_CHARS).slice(0, MAX_TILES)
  const rest = facts.filter((f) => !tiles.includes(f))
  // Always there on a matter's page; while the full view still loads, only a real text, never the fallback.
  const forYou = view && !(view.partial && !view.forYou) ? forYouOf(view) : null
  // The sheet's own source: its official link, labelled by owner. Any other document: the URL the server returned.
  const ownDoc = Boolean(view && doc && sameRef(doc.ref, view.ref))
  const docUrl = typeof source === "object" && source ? source.url : ownDoc ? link?.url : undefined
  const docPdf = typeof source === "object" && source ? source.status === "pdf" : ownDoc && Boolean(link?.pdf)
  const browserButton = docUrl ? (
    <Button asChild variant="outline" className="min-h-11 w-full justify-between">
      <a href={docUrl} target="_blank" rel="noreferrer" onClick={() => trackOut(docUrl)}>
        <span>
          {m.sourceBrowser}
          {docPdf ? ` · ${m.pdf}` : ""}
        </span>
        <ExternalLink aria-hidden />
      </a>
    </Button>
  ) : null

  return (
    <Drawer open={Boolean(view || standalone)} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="mx-auto max-w-md bg-card">
        {doc && source ? (
          <>
            <DrawerHeader className="px-5 text-left!">
              {view ? (
                <Button variant="ghost" className="min-h-11 self-start px-2" onClick={backToSheet}>
                  <ArrowLeft aria-hidden />
                  {m.back}
                </Button>
              ) : null}
              <DrawerDescription>{ownDoc && link ? m.link[link.owner] : m.source}</DrawerDescription>
              <DrawerTitle className="text-lg leading-snug">
                {typeof source === "object" && source.title ? source.title : (doc.title ?? view?.title ?? m.source)}
              </DrawerTitle>
            </DrawerHeader>
            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto px-5 pb-4">
              {source === "loading" ? (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 aria-hidden className="size-4 animate-spin" />
                  {m.loading}
                </p>
              ) : source === "error" || source.status === "unavailable" ? (
                <p className="text-muted-foreground">{m.sourceNone}</p>
              ) : source.status === "pdf" ? (
                <p className="flex items-center gap-2 text-muted-foreground">
                  <FileText aria-hidden className="size-4" />
                  {m.sourcePdf}
                </p>
              ) : (
                <>
                  {source.summary ? (
                    <section className="bg-secondary p-4">
                      <h3 className="mb-1 text-xl">{m.sourceShort}</h3>
                      <p className="leading-relaxed">{t(source.summary)}</p>
                      <p className="mt-2 flex gap-2 text-sm text-muted-foreground">
                        <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                        {m.aiDraft}
                      </p>
                    </section>
                  ) : null}
                  {source.text ? (
                    <Collapsible defaultOpen={!source.summary}>
                      <CollapsibleTrigger asChild>
                        <Button variant="ghost" className="min-h-11 w-full justify-start px-0 font-semibold">
                          {m.sourceText}
                        </Button>
                      </CollapsibleTrigger>
                      <CollapsibleContent className="flex flex-col gap-2 leading-relaxed">
                        {source.verbatimOnly ? <p className="text-sm text-muted-foreground">{m.sourceVerbatim}</p> : null}
                        {source.text.split("\n").map((line, i) =>
                          line.startsWith("## ") ? (
                            <h4 key={i} className="pt-2 font-semibold">
                              {line.slice(3)}
                            </h4>
                          ) : (
                            <p key={i}>{line}</p>
                          )
                        )}
                      </CollapsibleContent>
                    </Collapsible>
                  ) : null}
                </>
              )}
              {browserButton}
            </div>
            <DrawerFooter>
              <Button variant="ghost" className="min-h-11" onClick={onClose}>
                {m.sheetClose}
              </Button>
            </DrawerFooter>
          </>
        ) : view ? (
          <>
            <DrawerHeader className="relative gap-2 px-5 pr-14 text-left!">
              <Button variant="ghost" size="icon" aria-label={m.sheetClose} onClick={onClose} className="absolute top-2 right-2 size-11">
                <X aria-hidden />
              </Button>
              {view.status ? <p className="font-semibold text-muted-foreground">{t(view.status.label)}</p> : null}
              <DrawerTitle className="text-[2rem] text-balance hyphens-auto">{t(view.heading) || view.title}</DrawerTitle>
              <DrawerDescription>
                {t(view.kind)}
              </DrawerDescription>
              {view.topics?.length ? (
                <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                  {view.topics.map((k) => {
                    const Icon = TOPIC_ICON[k]
                    return (
                      <li key={k} className="flex items-center gap-1.5 font-medium">
                        <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.9} />
                        {t(TOPIC_LABEL[k].long)}
                      </li>
                    )
                  })}
                </ul>
              ) : null}
              {view.badges?.includes("grant") ? <StatusBadge>{m.grantBadge}</StatusBadge> : null}
            </DrawerHeader>

            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto px-5 pb-4">
              {view.partial ? (
                <p className="flex items-center gap-2 text-muted-foreground" aria-live="polite">
                  {failed ? null : <Loader2 aria-hidden className="size-4 animate-spin" />}
                  {failed ? m.sheetDetailsFailed : m.loading}
                </p>
              ) : null}
              {view.action ? (
                <Button asChild className="min-h-11 w-full">
                  <a href={view.action.url} target="_blank" rel="noreferrer" onClick={() => trackOut(view.action!.url)}>
                    {t(view.action.label)}
                  </a>
                </Button>
              ) : null}

              {view.about ? (
                <section className="flex flex-col gap-1">
                  <h3 className="text-[1.65rem]">{m.sheetAbout}</h3>
                  <p className="text-[17px] leading-relaxed">{t(view.about)}</p>
                  {view.more ? (
                    <details className="group mt-1">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
                        <span className="group-open:hidden">{m.moreOpen}</span>
                        <span className="hidden group-open:inline">{m.moreClose}</span>
                      </summary>
                      <p className="text-[17px] leading-relaxed text-foreground/85">{t(view.more)}</p>
                    </details>
                  ) : null}
                </section>
              ) : null}

              {tiles.length ? (
                <dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-y py-4">
                  {tiles.map((f, i) => {
                    const Icon = FACT_ICON[f.label.de]
                    return (
                      <div key={i} className="flex min-w-0 flex-col gap-1.5">
                        {Icon ? <Icon aria-hidden className="size-6 shrink-0" strokeWidth={1.75} /> : null}
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <dt className="text-[15px] leading-snug text-muted-foreground">{t(f.label)}</dt>
                          <dd className="font-heading text-xl leading-tight font-semibold wrap-break-word hyphens-auto">{t(f.value)}</dd>
                        </div>
                      </div>
                    )
                  })}
                </dl>
              ) : null}

              {forYou ? (
                <section className="-mx-5 bg-asphalt px-5 py-5 text-asphalt-foreground">
                  <h3 className="mb-2 text-[1.65rem]">{t(forYou.label)}</h3>
                  <p className={forYou.fallback ? "text-[17px] leading-relaxed text-asphalt-muted" : "text-[17px] leading-relaxed"}>{t(forYou.text)}</p>
                </section>
              ) : null}

              {bar ? <StandBar filled={bar} /> : null}

              {view.contacts?.council?.next ? <NextMeeting next={view.contacts.council.next} onOpen={readHere} /> : null}

              {view.votes ? <Votes votes={view.votes} /> : null}

              {view.next ? (
                <section>
                  <h3 className="mb-1 text-[1.65rem]">{m.sheetNext}</h3>
                  <p className="text-[17px] leading-relaxed">{t(view.next)}</p>
                </section>
              ) : null}

              {view.contacts ? <Contacts c={view.contacts} onOpen={readHere} /> : null}

              {view.timeline?.length ? (
                <Timeline steps={view.timeline} onOpen={(s) => s.source && void showDoc({ ref: s.source, title: `${t(s.label)}${s.text ? ` · ${t(s.text)}` : ""}` })} />
              ) : null}

              {/* Transparency stays complete, but on demand: every remaining fact, the source and its licence. */}
              <Collapsible className="border-y">
                <CollapsibleTrigger className="group flex min-h-12 w-full items-center justify-between text-left font-medium">
                  {m.sheetDetails}
                  <ChevronDown aria-hidden className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="flex flex-col gap-3 pb-3">
                  {rest.length ? (
                    <dl className="divide-y">
                      {rest.map((f, i) => (
                        <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2">
                          <dt className="text-muted-foreground">{t(f.label)}</dt>
                          <dd>{t(f.value)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {!link ? <p className="text-muted-foreground">{m.sheetNoLink}</p> : null}
                  {view.topics?.length ? (
                    <p className="text-sm text-muted-foreground">
                      {view.topics.map((k) => t(TOPIC_LABEL[k].long)).join(" · ")}: {m.topicAuto}
                    </p>
                  ) : null}
                  {view.sources[0]?.licence ? (
                    <p className="text-sm text-muted-foreground">
                      {m.source}: {view.sources.map((s) => s.licence).filter(Boolean).join("; ")}
                    </p>
                  ) : null}
                </CollapsibleContent>
              </Collapsible>

              {view.aiDraft ? (
                <p className="flex gap-2 text-sm text-muted-foreground">
                  <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  {m.aiDraft}
                </p>
              ) : null}
              <ReportLink title={view.title} kind={t(view.kind)} url={link?.url} />
            </div>

            {view.follow || link ? (
              <DrawerFooter className="flex-row gap-2 border-t">
                <FollowButton view={view} />
                {/* PDFs too: the reader shows their text; the browser is one more tap, at the bottom of the reader. */}
                {link ? (
                  <Button variant={view.follow ? "outline" : "default"} className={view.follow ? "min-h-12" : "min-h-12 flex-1"} onClick={() => void showDoc({ ref: view.ref, title: view.title })}>
                    {m.sheetSource}
                  </Button>
                ) : null}
              </DrawerFooter>
            ) : null}
          </>
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}
