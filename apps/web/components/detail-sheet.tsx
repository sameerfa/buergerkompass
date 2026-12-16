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
  type LucideIcon,
} from "lucide-react"
import { formatDate, TOPIC_LABEL, type ContactBlock, type DetailView, type Localized, type Stage, type TimelineStep } from "@workspace/shared-kernel"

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
import { TOPIC_ICON } from "@/components/item-icon"
import { StatusBadge } from "@/components/status-badge"
import { VoteChip } from "@/components/vote-chips"
import { useApp } from "@/components/providers"
import { useWatchList } from "@/lib/watch"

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

const STEPS: Stage[] = ["planned", "underway", "done"]
const STEP_FILL: Record<Stage, string> = {
  planned: "bg-stage-planned-dot",
  underway: "bg-stage-underway-dot",
  done: "bg-stage-done-dot",
}
const STEP_TEXT: Record<Stage, string> = {
  planned: "text-stage-planned",
  underway: "text-stage-underway",
  done: "text-stage-done",
}

function TopicTag({ topic }: { topic: keyof typeof TOPIC_ICON }) {
  const { t } = useApp()
  const Icon = TOPIC_ICON[topic]
  return (
    <span className="flex items-center gap-1.5 self-start rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
      <Icon aria-hidden className="size-3.5" strokeWidth={1.75} />
      {t(TOPIC_LABEL[topic].long)}
    </span>
  )
}

/** Where a project stands, as three steps instead of a sentence. */
function StageSteps({ stage }: { stage: Stage }) {
  const { m } = useApp()
  const at = STEPS.indexOf(stage)
  return (
    <div role="img" aria-label={m.stepsAria(m.legend[stage])} className="flex flex-col gap-1.5">
      <div className="flex gap-1.5">
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= at ? STEP_FILL[stage] : "bg-secondary"}`} />
        ))}
      </div>
      <div className="flex justify-between text-xs text-muted-foreground">
        {STEPS.map((s) => (
          <span key={s} className={s === stage ? `font-semibold ${STEP_TEXT[stage]}` : undefined}>
            {m.legend[s]}
          </span>
        ))}
      </div>
    </div>
  )
}

/** The item's real path: one row per step, the current one marked. Later steps say what can happen, not what will. */
/** How the Bürgerschaft voted: one row of factions per vote (or per part), in a fixed order. */
function Votes({ votes }: { votes: NonNullable<DetailView["votes"]> }) {
  const { m, t } = useApp()
  return (
    <section className="flex flex-col gap-2">
      <div>
        <h3 className="font-semibold">{m.votesTitle}</h3>
        <p className="text-muted-foreground">{t(votes.result)}</p>
      </div>
      {votes.parts.map((p, i) => (
        <div key={i} className={votes.parts.length > 1 ? "flex flex-col gap-1.5 rounded-xl border p-3" : "flex flex-col gap-1.5"}>
          {p.label ? <p className="leading-snug">{t(p.label)}</p> : votes.parts.length > 1 ? <p className="leading-snug">{m.votesPart(i + 1)}</p> : null}
          {votes.parts.length > 1 ? <p className="text-xs text-muted-foreground">{t(p.result)}</p> : null}
          <div className="flex flex-wrap gap-1.5">
            {p.votes.map((v) => (
              <VoteChip key={v.name} name={v.name} vote={v.vote} />
            ))}
          </div>
        </div>
      ))}
      {votes.members ? <p className="text-muted-foreground">{t(votes.members)}</p> : null}
      <p className="text-xs text-muted-foreground">{m.votesNote}</p>
    </section>
  )
}

function Timeline({ steps }: { steps: TimelineStep[] }) {
  const { m, t } = useApp()
  return (
    <section className="flex flex-col">
      <h3 className="mb-2 font-semibold">{m.timelineTitle}</h3>
      <ol className="flex flex-col">
        {steps.map((s, i) => (
          <li key={i} className="flex min-h-12 gap-3">
            <div className="flex w-5 shrink-0 flex-col items-center">
              {s.state === "done" ? (
                <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-stage-underway text-background">
                  <Check className="size-3" strokeWidth={3} />
                </span>
              ) : s.state === "now" ? (
                <span aria-hidden className="flex size-5 items-center justify-center rounded-full border-[3px] border-stage-underway bg-card">
                  <span className="size-1.5 rounded-full bg-stage-underway" />
                </span>
              ) : (
                <span aria-hidden className="size-5 rounded-full border-2 border-border bg-background" />
              )}
              {i < steps.length - 1 ? <span aria-hidden className="my-0.5 w-0.5 flex-1 bg-border" /> : null}
            </div>
            <div className="flex flex-col gap-0.5 pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={s.state === "later" ? "font-semibold text-muted-foreground" : "font-semibold"}>{t(s.label)}</span>
                {s.state === "now" ? (
                  <span className="rounded-full bg-stage-underway-bg px-2 py-0.5 text-xs font-semibold text-stage-underway">{m.timelineNow}</span>
                ) : null}
              </div>
              {s.text ? <span className="text-muted-foreground">{t(s.text)}</span> : null}
            </div>
          </li>
        ))}
      </ol>
      <p className="flex gap-1.5 text-xs text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        {m.timelineNote}
      </p>
    </section>
  )
}

/** "Wen kann ich dazu fragen?" (These 12): who decides, the council, your MPs where they're the right people, a reference to copy. */
function Contacts({ c }: { c: ContactBlock }) {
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
    <section className="flex flex-col gap-3 rounded-xl border p-3">
      <h3 className="flex items-center gap-2 font-semibold">
        <MessagesSquare aria-hidden className="size-4" />
        {m.askTitle}
      </h3>
      {c.decides ? (
        <div>
          <p className="text-xs text-muted-foreground">{m.askDecides}</p>
          <p className="font-medium">{t(c.decides.who)}</p>
          {c.decides.note ? <p className="text-xs text-muted-foreground">{t(c.decides.note)}</p> : null}
        </div>
      ) : null}
      {c.council ? (
        <div className="flex flex-col gap-1 border-t pt-3">
          <p className="text-xs text-muted-foreground">{m.askCouncil}</p>
          <p className="font-medium">{c.council.committee ?? c.council.name}</p>
          {c.council.last ? <p className="text-xs text-muted-foreground">{`${m.askLast} ${t(formatDate(c.council.last))}`}</p> : null}
          {c.council.next ? (
            <div className="mt-1 rounded-lg bg-stage-underway-bg p-2">
              <p className="text-xs font-semibold text-stage-underway">{c.council.next.onAgenda ? m.askOnAgenda : m.askNext}</p>
              <p className="font-medium">{c.council.next.body}</p>
              <p className="text-sm">
                {t(formatDate(c.council.next.date))}
                {c.council.next.time ? `, ${c.council.next.time} Uhr` : ""}
              </p>
              {c.council.next.place ? <p className="text-xs text-muted-foreground">{c.council.next.place}</p> : null}
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">{m.askQuestionTime}</p>
          <Button asChild variant="outline" className="mt-1 min-h-11 justify-between">
            <a href={c.council.next?.url ?? c.council.calendar} target="_blank" rel="noreferrer">
              {c.council.next ? m.askAgenda : m.askCalendar}
              <ExternalLink aria-hidden />
            </a>
          </Button>
        </div>
      ) : null}
      {c.askMps ? (
        <div className="flex flex-col gap-1 border-t pt-3">
          <p className="text-xs text-muted-foreground">{m.askMpsLabel}</p>
          {!wkBu ? (
            <p className="text-sm">{m.askMpsNoArea}</p>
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
          <p className="text-xs text-muted-foreground">{m.askMpsNote}</p>
          <Button asChild variant="outline" className="mt-1 min-h-11 justify-between">
            <a href="https://www.abgeordnetenwatch.de/hamburg" target="_blank" rel="noreferrer">
              {m.askPublic}
              <ExternalLink aria-hidden />
            </a>
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-1 border-t pt-3">
        <p className="text-xs text-muted-foreground">{m.askReference}</p>
        <pre className="whitespace-pre-wrap rounded-lg bg-muted p-2 font-mono text-xs leading-relaxed">{c.reference}</pre>
        <Button variant="secondary" className="min-h-11" onClick={copy}>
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
    <Button variant={on ? "secondary" : "outline"} className="min-h-11 w-full" onClick={() => toggle(view.ref.id, view.title, view.follow!.count)} aria-pressed={on}>
      {on ? <BellRing aria-hidden /> : <Bell aria-hidden />}
      {on ? m.followOn : m.followOff}
    </Button>
  )
}

/** The one bottom sheet (PRD): renders any DetailView; the official source opens inside it, the link out comes last. */
export function DetailSheet({ view, onClose }: { view: DetailView | null; onClose: () => void }) {
  const { m, t } = useApp()
  const [source, setSource] = React.useState<SourceView | "loading" | "error" | null>(null)

  React.useEffect(() => setSource(null), [view])

  async function openSource(v: DetailView) {
    setSource("loading")
    try {
      const res = await fetch(`/api/source?domain=${encodeURIComponent(v.ref.domain)}&id=${encodeURIComponent(v.ref.id)}`)
      setSource(res.ok ? ((await res.json()) as SourceView) : "error")
    } catch {
      setSource("error")
    }
  }

  const link = view?.officialLink
  const facts = view?.facts ?? []
  const tiles = facts.filter((f) => !DETAIL_ONLY.has(f.label.de) && t(f.value).length <= TILE_MAX_CHARS).slice(0, MAX_TILES)
  const rest = facts.filter((f) => !tiles.includes(f))
  const browserButton = link ? (
    <Button asChild variant="outline" className="min-h-11 w-full justify-between">
      <a href={link.url} target="_blank" rel="noreferrer">
        <span>
          {m.sourceBrowser}
          {link.pdf ? ` · ${m.pdf}` : ""}
        </span>
        <ExternalLink aria-hidden />
      </a>
    </Button>
  ) : null

  return (
    <Drawer open={Boolean(view)} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="mx-auto max-w-md">
        {view && source ? (
          <>
            <DrawerHeader className="text-left!">
              <Button variant="ghost" className="min-h-11 self-start px-2" onClick={() => setSource(null)}>
                <ArrowLeft aria-hidden />
                {m.back}
              </Button>
              <DrawerDescription>{link ? m.link[link.owner] : m.source}</DrawerDescription>
              <DrawerTitle className="text-lg leading-snug">
                {typeof source === "object" && source.title ? source.title : view.title}
              </DrawerTitle>
            </DrawerHeader>
            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto px-4 pb-2 text-sm">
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
                    <section className="rounded-lg bg-act-bg p-3">
                      <h3 className="mb-1 font-semibold text-act">{m.sourceShort}</h3>
                      <p className="leading-relaxed">{t(source.summary)}</p>
                      <p className="mt-2 flex gap-2 text-xs text-muted-foreground">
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
                        {source.verbatimOnly ? <p className="text-xs text-muted-foreground">{m.sourceVerbatim}</p> : null}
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
            <DrawerHeader className="gap-2 text-left!">
              {view.topics?.[0] ? <TopicTag topic={view.topics[0]} /> : null}
              {view.stage && !view.timeline ? <StageSteps stage={view.stage} /> : null}
              <DrawerDescription className="pt-1">{t(view.kind)}</DrawerDescription>
              <DrawerTitle className="text-2xl leading-tight">{view.title}</DrawerTitle>
              {view.status || view.badges?.length ? (
                <div className="flex flex-wrap gap-2">
                  {view.status ? <StatusBadge tone={view.status.tone}>{t(view.status.label)}</StatusBadge> : null}
                  {view.badges?.includes("grant") ? <StatusBadge tone="grant">{m.grantBadge}</StatusBadge> : null}
                </div>
              ) : null}
            </DrawerHeader>

            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto px-4 pb-2 text-sm">
              {view.action ? (
                <Button asChild className="min-h-11 w-full">
                  <a href={view.action.url} target="_blank" rel="noreferrer">
                    {t(view.action.label)}
                  </a>
                </Button>
              ) : null}

              {view.about ? <p className="text-base leading-relaxed">{t(view.about)}</p> : null}

              {tiles.length ? (
                <dl className="grid grid-cols-2 gap-2">
                  {tiles.map((f, i) => {
                    const Icon = FACT_ICON[f.label.de]
                    return (
                      <div key={i} className="flex flex-col gap-1 rounded-xl border bg-card p-3">
                        {Icon ? <Icon aria-hidden className="size-5 text-stage-underway" strokeWidth={1.75} /> : null}
                        <dt className="text-xs text-muted-foreground">{t(f.label)}</dt>
                        <dd className="font-semibold">{t(f.value)}</dd>
                      </div>
                    )
                  })}
                </dl>
              ) : null}

              {view.forYou ? (
                <section className="rounded-xl bg-stage-underway-bg p-3">
                  <h3 className="mb-0.5 text-sm font-semibold text-stage-underway">{view.forYouLabel ? t(view.forYouLabel) : m.sheetForYou}</h3>
                  <p className="text-base leading-relaxed">{t(view.forYou)}</p>
                </section>
              ) : null}

              {view.votes ? <Votes votes={view.votes} /> : null}

              {view.next ? (
                <section>
                  <h3 className="mb-0.5 font-semibold">{m.sheetNext}</h3>
                  <p className="text-base leading-relaxed">{t(view.next)}</p>
                </section>
              ) : null}

              {view.contacts ? <Contacts c={view.contacts} /> : null}

              <FollowButton view={view} />

              {view.timeline?.length ? <Timeline steps={view.timeline} /> : null}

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
                  {link && !link.pdf ? (
                    <Button className="min-h-11 w-full justify-between" variant="secondary" onClick={() => openSource(view)}>
                      <span>
                        {m.sourceOpen} · {m.link[link.owner]}
                      </span>
                      <FileText aria-hidden />
                    </Button>
                  ) : null}
                  {!link ? <p className="text-muted-foreground">{m.sheetNoLink}</p> : null}
                  {view.topics?.length ? (
                    <p className="text-xs text-muted-foreground">
                      {view.topics.map((k) => t(TOPIC_LABEL[k].long)).join(" · ")}: {m.topicAuto}
                    </p>
                  ) : null}
                  {view.sources[0]?.licence ? (
                    <p className="text-xs text-muted-foreground">
                      {m.source}: {view.sources.map((s) => s.licence).filter(Boolean).join("; ")}
                    </p>
                  ) : null}
                </CollapsibleContent>
              </Collapsible>

              {view.aiDraft ? (
                <p className="flex gap-2 text-xs text-muted-foreground">
                  <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  {m.aiDraft}
                </p>
              ) : null}
            </div>

            <DrawerFooter>
              {link ? (
                <Button asChild className="min-h-12 w-full">
                  <a href={link.url} target="_blank" rel="noreferrer">
                    {m.link[link.owner]}
                    {link.pdf ? ` · ${m.pdf}` : ""}
                    <ExternalLink aria-hidden />
                  </a>
                </Button>
              ) : null}
              <Button variant="ghost" className="min-h-11" onClick={onClose}>
                {m.sheetClose}
              </Button>
            </DrawerFooter>
          </>
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}
