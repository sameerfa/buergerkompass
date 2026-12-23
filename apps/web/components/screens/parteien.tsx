"use client"

import * as React from "react"
import Link from "next/link"
import { ChevronDown, ChevronRight, ExternalLink, FileText } from "lucide-react"
import { formatDate, TOPIC_LABEL, viewOf, type ListItem, type Localized, type TopicKey, type Vote } from "@workspace/shared-kernel"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible"
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"
import { CHIP, CHIP_ROW, TEXT_LINK } from "@/components/chip"
import { TOPIC_ICON } from "@/components/item-icon"
import { ListRows, Section } from "@/components/list-row"
import { InAppLink } from "@/components/in-app-link"
import { useApp } from "@/components/providers"
import { VoteChip } from "@/components/vote-chips"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote } from "@/components/screen-state"
import { startFor } from "@/lib/return-to"
import { trackOut } from "@/lib/track"
import { areaQuery, useScreen } from "@/lib/use-screen"

type PartyPoint = { text: Localized; ref: Localized; href: string }
type PartyCardData = { key: string; name: string; seats: number; mine: boolean; points: PartyPoint[]; na: boolean; programme: { title: string; url: string } }
type Block = { key: string; label: Localized; source: { label: Localized; url: string | null }; cards: PartyCardData[] }
type Group = { key: TopicKey; blocks: Block[] }
type Activity = { party: string; antraege: number; anfragen: number; items: ListItem[] }
type Programme = { url: string; note?: "city" | "overview" } | null
type BezirkData = { name: string; since: string | null; parties: string[]; topics: Partial<Record<TopicKey, Activity[]>>; programmes: Record<string, Programme> }
type FactionVote = Vote | "mixed" | null
type VoteRow = { item: ListItem; votes: Record<string, FactionVote>; own: string[] }
type Data = { mps: ListItem[]; mpsList?: ListItem[]; topics: Group[]; bezirk: BezirkData | null; votes: Partial<Record<TopicKey, VoteRow[]>> | null }
type Nearby = { topicCounts: Partial<Record<string, number>> }

const ASK_URL = "https://www.abgeordnetenwatch.de"
export function ParteienScreen() {
  const { area, m, t } = useApp()
  const a = area!
  const wk = a.wkBu
  const { data, error, loading, stale, reload } = useScreen<Data>(`/api/screens/parteien?${areaQuery(a)}`)
  // The home overview carries the topic counts, so this is a small request.
  const nearby = useScreen<Nearby>(`/api/screens/projekte/overview?${areaQuery(a, { scope: "bezirk" })}`)
  const [topic, setTopic] = React.useState<TopicKey>("wohnen")
  const current = data?.topics.find((g) => g.key === topic) ?? data?.topics[0]
  const nearbyCount = current
    ? (nearby.data?.topicCounts?.[current.key] ?? 0)
    : 0

  return (
    <div className="flex flex-col gap-9">
      <ScreenHeader title={m.partiesTitle} />
      {stale ? <StaleNote /> : null}
      {loading && !data ? <ScreenSkeleton /> : null}
      {error ? <ScreenError onRetry={reload} /> : null}

      {data ? (
        <>
          <Section title={m.mpsTitle} sub={m.mpsSub(wk)}>
            {data.mps.length ? <ListRows items={data.mps} /> : wk ? <p className="text-muted-foreground">{m.mpsNone}</p> : <Link href={startFor("/parteien")} className={TEXT_LINK}>{m.askMpsNoArea}</Link>}
            {data.mpsList?.length ? <ListMps items={data.mpsList} /> : null}
            <a
              href={ASK_URL}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackOut(ASK_URL)}
              className={TEXT_LINK}
            >
              {m.askMps}
              <ExternalLink aria-hidden className="size-4" />
            </a>
          </Section>

          <Section title={m.topicsTitle} hint={m.topicsSub}>
            <div className={CHIP_ROW}>
              <ToggleGroup
                type="single"
                value={current?.key}
                aria-label={m.topicAria}
                onValueChange={(v) => v && setTopic(v as TopicKey)}
                spacing={2}
                className="flex-none"
              >
                {data.topics.map((g) => {
                  const Icon = TOPIC_ICON[g.key]
                  return (
                    <ToggleGroupItem key={g.key} value={g.key} className={CHIP} aria-label={t(TOPIC_LABEL[g.key].long)}>
                      <Icon aria-hidden className="size-[18px]" />
                      {t(TOPIC_LABEL[g.key].short)}
                    </ToggleGroupItem>
                  )
                })}
              </ToggleGroup>
            </div>

            {current && nearbyCount > 0 ? (
              <Link
                href={`/projekte?thema=${current.key}`}
                className={TEXT_LINK}
              >
                {m.nearbyTopic(nearbyCount, t(TOPIC_LABEL[current.key].short))}
              </Link>
            ) : null}

            {current?.blocks.map((b) => (
              <PartyBlock key={b.key} block={b} titled={current.blocks.length > 1} />
            ))}

            {current && data.votes?.[current.key]?.length ? <VotesBlock rows={data.votes[current.key]!} /> : null}

            {current && data.bezirk && data.bezirk.parties.length ? <BezirkBlock bezirk={data.bezirk} topic={current.key} /> : null}
          </Section>
        </>
      ) : null}
    </div>
  )
}

/** One source topic: a neutral block per party, ordered by seats, first point visible, the rest on tap. */
function PartyBlock({ block, titled }: { block: Block; titled: boolean }) {
  const { t } = useApp()

  return (
    <div className="flex flex-col gap-2">
      {titled ? <h3 className="pt-3 text-2xl">{t(block.label)}</h3> : null}
      <div className="-mx-5 border-t">
        {block.cards.map((c) => (
          <PartyCard key={c.key} card={c} />
        ))}
      </div>
      {block.source.url ? (
        <InAppLink href={block.source.url} label={t(block.source.label)} className="flex min-h-11 items-center gap-1 text-sm text-muted-foreground underline">
          {t(block.source.label)}
          <FileText aria-hidden className="size-3" />
        </InAppLink>
      ) : (
        <p className="py-2 text-sm text-muted-foreground">{t(block.source.label)}</p>
      )}
    </div>
  )
}

function PartyCard({ card: c }: { card: PartyCardData }) {
  const { m, t } = useApp()
  const [open, setOpen] = React.useState(false)
  const [first, ...rest] = c.points

  return (
    <article className="flex gap-3 border-b px-5 py-4">
      {/* Seats as a plain figure, the same for every party: no party colours, no bars, nothing that reads as a preference. */}
      <p role="img" aria-label={m.seatsAria(c.name, c.seats)} className="max-w-24 min-w-19 shrink-0 font-heading leading-none font-semibold tabular-nums">
        <span className="block text-[1.7rem] leading-none">{c.seats}</span>
        <span className="text-[17px] font-medium text-muted-foreground">{m.seats}</span>
      </p>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div>
          <h4 translate="no" className="text-xl leading-tight font-semibold">{c.name}</h4>
          {c.mine ? <p className="text-[15px] text-muted-foreground">{m.yourMp}</p> : null}
        </div>
        {c.na || !first ? (
          <p className="text-muted-foreground">{m.naParty}</p>
        ) : (
          <>
            <PointText point={first} />
            {open ? rest.map((p) => <PointText key={p.text.de} point={p} />) : null}
            {rest.length ? (
              <button type="button" className={TEXT_LINK} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
                {open ? m.fewerPoints : m.morePoints(rest.length)}
              </button>
            ) : null}
          </>
        )}
        <InAppLink href={c.programme.url} label={c.programme.title} className="flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-2">
          {m.programmeOf(c.programme.title)}
        </InAppLink>
      </div>
    </article>
  )
}

/** One point with the page it comes from, so it can be checked in the programme. */
function PointText({ point }: { point: PartyPoint }) {
  const { m, t } = useApp()
  return (
    <p className="leading-relaxed">
      {t(point.text)}{" "}
      {/* Opens the programme in the reader at that page ("#page=12"). */}
      <InAppLink href={point.href} label={t(point.ref)} className="text-sm whitespace-nowrap text-muted-foreground underline" aria-label={m.refAria(t(point.ref))}>
        {t(point.ref)}
      </InAppLink>
    </p>
  )
}

/**
 * What the factions in the user's Bezirk brought in on this topic. Every faction gets a row,
 * zeros included, in the same order as above; counts are never ranked or coloured.
 */
function BezirkBlock({ bezirk: b, topic }: { bezirk: BezirkData; topic: TopicKey }) {
  const { m, t } = useApp()
  const rows = b.topics[topic] ?? []
  const any = rows.some((r) => r.antraege + r.anfragen > 0)

  return (
    <div className="flex flex-col gap-2 pt-2">
      <p className="bg-secondary px-3 py-2.5 text-[15px]">{m.levelNote}</p>
      <h3 className="pt-3 text-2xl">{m.bezirkTitle(b.name)}</h3>
      {b.since ? <p className="-mt-1.5 text-sm text-muted-foreground">{m.bezirkSince(t(formatDate(b.since, "month")))}</p> : null}
      {!any ? <p className="text-sm text-muted-foreground">{m.bezirkNone(t(TOPIC_LABEL[topic].short))}</p> : null}
      {b.parties.map((p) => (
        <BezirkPartyRow
          key={p}
          party={p}
          bezirk={b.name}
          activity={rows.find((r) => r.party === p) ?? { party: p, antraege: 0, anfragen: 0, items: [] }}
          programme={b.programmes[p] ?? null}
        />
      ))}
      <p className="text-sm leading-relaxed text-muted-foreground">{m.bezirkCaveat}</p>
    </div>
  )
}

function BezirkPartyRow({ party, bezirk, activity: a, programme }: { party: string; bezirk: string; activity: Activity; programme: Programme }) {
  const { m } = useApp()
  const [open, setOpen] = React.useState(false)
  const label = programme?.note === "city" ? m.programmeCity : programme?.note === "overview" ? m.programmeOverview : m.programme

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <article className="flex flex-col gap-1 border-b py-3">
        <div className="flex items-center gap-3">
          <h4 className="min-w-20 font-semibold">{party}</h4>
          <span className="flex-1 text-[15px]">{m.bezirkCounts(a.antraege, a.anfragen)}</span>
          {a.items.length ? (
            <CollapsibleTrigger className="flex min-h-11 items-center gap-1 font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
              {open ? m.bezirkHide : m.bezirkShow}
              <ChevronDown aria-hidden className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />
            </CollapsibleTrigger>
          ) : null}
        </div>
        {programme ? (
          <InAppLink href={programme.url} label={label} className="flex min-h-11 items-center gap-1.5 self-start text-[15px] underline underline-offset-4">
            <FileText aria-hidden className="size-4" />
            {label}
          </InAppLink>
        ) : (
          <p className="text-sm text-muted-foreground">{m.programmeMissing(bezirk)}</p>
        )}
        <CollapsibleContent className="flex flex-col gap-1 pt-1">
          {a.antraege + a.anfragen > a.items.length ? <p className="text-sm text-muted-foreground">{m.bezirkLatest(a.items.length)}</p> : null}
          <ListRows items={a.items} />
        </CollapsibleContent>
      </article>
    </Collapsible>
  )
}

const FACTIONS = [
  { key: "spd", name: "SPD" },
  { key: "cdu", name: "CDU" },
  { key: "gruene", name: "GRÜNE" },
  { key: "linke", name: "Linke" },
  { key: "afd", name: "AfD" },
]

/** Rows before "Alle anzeigen". */
const VOTES_FIRST = 4

/**
 * Bürgerschaft decisions on this topic: what came out, then the title. How every faction voted is one tap away in the
 * sheet; picking one faction shows its vote in each row. No counts or shares, the same for every faction.
 */
function VotesBlock({ rows }: { rows: VoteRow[] }) {
  const { m, t, openSheet } = useApp()
  const [pick, setPick] = React.useState<string>("all")
  const [all, setAll] = React.useState(false)
  const faction = FACTIONS.find((f) => f.key === pick)
  return (
    <div className="flex flex-col gap-2 pt-2">
      <h3 className="pt-3 text-2xl">{m.votesBlockTitle}</h3>
      <p className="-mt-1.5 text-[15px] text-muted-foreground">{m.votesHow}</p>
      <ToggleGroup
        type="single"
        value={pick}
        onValueChange={(v) => v && setPick(v)}
        // Two even rows at every width, so no party ends up alone on a line.
        className="grid w-full grid-cols-3 gap-1.5"
        aria-label={m.votesPick}
      >
        <ToggleGroupItem value="all" className="h-11 min-w-0 border border-input bg-card px-3 font-heading text-[17px] font-semibold data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background">
          {m.votesAll}
        </ToggleGroupItem>
        {FACTIONS.map((f) => (
          <ToggleGroupItem key={f.key} value={f.key} className="h-11 min-w-0 border border-input bg-card px-3 font-heading text-[17px] font-semibold data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background">
            {f.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <ul className="divide-y border-y">
        {(all ? rows : rows.slice(0, VOTES_FIRST)).map((r) => (
          <li key={r.item.id}>
            <button type="button" className="flex min-h-14 w-full flex-col gap-1 py-3 text-left" onClick={() => openSheet(viewOf(r.item))}>
              {r.item.view.status ? <span className="font-heading text-xl leading-tight font-semibold">{t(r.item.view.status.label)}</span> : null}
              <span className="line-clamp-4 text-[17px] leading-[1.25] font-semibold hyphens-auto">{r.item.short ? t(r.item.short) : r.item.view.title}</span>
              {r.item.date ? <span className="text-[15px] text-muted-foreground">{t(formatDate(r.item.date))}</span> : null}
              {faction ? (
                <span className="flex flex-wrap items-center gap-1.5">
                  <VoteChip vote={r.votes[faction.key] === "mixed" ? null : (r.votes[faction.key] as Vote | null)} mixed={r.votes[faction.key] === "mixed"} />
                  {r.own.includes(faction.key) ? <span className="border px-2 py-0.5 text-sm text-muted-foreground">{m.votesOwn}</span> : null}
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
      {!all && rows.length > VOTES_FIRST ? (
        <button type="button" className={TEXT_LINK} onClick={() => setAll(true)}>
          {m.showAll(rows.length)}
        </button>
      ) : null}
      <p className="text-sm text-muted-foreground">{m.votesNote}</p>
    </div>
  )
}

/** Members elected via the party lists: collapsed under the constituency MPs, they represent all of Hamburg too. */
function ListMps({ items }: { items: ListItem[] }) {
  const { m } = useApp()
  const [open, setOpen] = React.useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex min-h-11 w-full items-center gap-1 text-left font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
        {open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronRight aria-hidden className="size-4" />}
        {m.mpsList(items.length)}
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-2 pt-1">
        <p className="text-sm text-muted-foreground">{m.mpsListHint}</p>
        <ListRows items={items} />
      </CollapsibleContent>
    </Collapsible>
  )
}
