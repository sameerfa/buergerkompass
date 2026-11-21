"use client"

import * as React from "react"
import { ArrowLeft, ExternalLink, FileText, Loader2, Sparkles } from "lucide-react"
import type { DetailView, Localized } from "@workspace/shared-kernel"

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
import { Separator } from "@workspace/ui/components/separator"
import { StatusBadge } from "@/components/status-badge"
import { useApp } from "@/components/providers"

type SourceView = {
  url: string
  title: string | null
  summary: Localized | null
  text: string | null
  status: "ok" | "pdf" | "unavailable"
  verbatimOnly: boolean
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
            <DrawerHeader className="text-left!">
              <DrawerDescription>{t(view.kind)}</DrawerDescription>
              <DrawerTitle className="text-lg leading-snug">{view.title}</DrawerTitle>
              <div className="flex flex-wrap gap-2 pt-1">
                {view.status ? <StatusBadge tone={view.status.tone}>{t(view.status.label)}</StatusBadge> : null}
                {view.badges?.includes("grant") ? <StatusBadge tone="grant">{m.grantBadge}</StatusBadge> : null}
              </div>
            </DrawerHeader>

            <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto px-4 pb-2 text-sm">
              {view.action ? (
                <Button asChild className="min-h-11 w-full">
                  <a href={view.action.url} target="_blank" rel="noreferrer">
                    {t(view.action.label)}
                  </a>
                </Button>
              ) : null}

              {view.about ? (
                <section>
                  <h3 className="mb-1 font-semibold">{m.sheetAbout}</h3>
                  <p className="leading-relaxed">{t(view.about)}</p>
                </section>
              ) : null}

              {view.forYou ? (
                <section className="rounded-lg bg-act-bg p-3">
                  <h3 className="mb-1 font-semibold text-act">{m.sheetForYou}</h3>
                  <p className="leading-relaxed">{t(view.forYou)}</p>
                </section>
              ) : null}

              {view.aiDraft ? (
                <p className="flex gap-2 text-xs text-muted-foreground">
                  <Sparkles aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  {m.aiDraft}
                </p>
              ) : null}

              {view.facts.length ? (
                <section>
                  <h3 className="mb-1 font-semibold">{m.sheetFacts}</h3>
                  <dl className="divide-y">
                    {view.facts.map((f, i) => (
                      <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2">
                        <dt className="text-muted-foreground">{t(f.label)}</dt>
                        <dd>{t(f.value)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ) : null}

              <Separator />
              <section className="flex flex-col gap-2">
                <h3 className="font-semibold">{m.sheetMore}</h3>
                {link ? (
                  <>
                    {link.pdf ? null : (
                      <Button className="min-h-11 w-full justify-between" variant="secondary" onClick={() => openSource(view)}>
                        <span>
                          {m.sourceOpen} · {m.link[link.owner]}
                        </span>
                        <FileText aria-hidden />
                      </Button>
                    )}
                    {browserButton}
                  </>
                ) : (
                  <p className="text-muted-foreground">{m.sheetNoLink}</p>
                )}
                {view.sources[0]?.licence ? (
                  <p className="text-xs text-muted-foreground">
                    {m.source}: {view.sources.map((s) => s.licence).filter(Boolean).join("; ")}
                  </p>
                ) : null}
              </section>
            </div>

            <DrawerFooter>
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
