"use client"

import { ExternalLink, Sparkles } from "lucide-react"
import type { DetailView } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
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

/** The one bottom sheet (PRD): renders any DetailView; the official link always comes last. */
export function DetailSheet({ view, onClose }: { view: DetailView | null; onClose: () => void }) {
  const { m, t } = useApp()

  return (
    <Drawer open={Boolean(view)} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="mx-auto max-w-md">
        {view ? (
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
              <section>
                <h3 className="mb-1 font-semibold">{m.sheetMore}</h3>
                {view.officialLink ? (
                  <Button asChild variant="outline" className="min-h-11 w-full justify-between">
                    <a href={view.officialLink.url} target="_blank" rel="noreferrer">
                      <span>
                        {m.link[view.officialLink.owner]}
                        {view.officialLink.pdf ? ` · ${m.pdf}` : ""}
                      </span>
                      <ExternalLink aria-hidden />
                    </a>
                  </Button>
                ) : (
                  <p className="text-muted-foreground">{m.sheetNoLink}</p>
                )}
                {view.sources[0]?.licence ? (
                  <p className="mt-2 text-xs text-muted-foreground">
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
