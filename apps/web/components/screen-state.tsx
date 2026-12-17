"use client"

import { CloudOff } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useApp } from "@/components/providers"

export function ScreenSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <Skeleton className="h-6 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-16 w-full rounded-xl" />
    </div>
  )
}

export function ScreenError({ onRetry }: { onRetry: () => void }) {
  const { m } = useApp()
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl border p-4 text-sm">
      <p>{m.loadError}</p>
      <Button variant="outline" className="min-h-11" onClick={onRetry}>
        {m.retry}
      </Button>
    </div>
  )
}

export function StaleNote() {
  const { m } = useApp()
  return (
    <p className="flex items-center gap-2 rounded-lg bg-muted p-2 text-xs text-muted-foreground">
      <CloudOff aria-hidden className="size-4" />
      {m.offline}
    </p>
  )
}

export function Stand({ iso }: { iso: string | null | undefined }) {
  const { m, lang } = useApp()
  if (!iso) return null
  const d = new Date(iso).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" })
  return <p className="text-xs text-muted-foreground">{m.stand(d)}</p>
}

export function ScreenHeader({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h1 className="pr-14 text-[2rem] leading-tight">{title}</h1>
      {sub ? <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p> : null}
    </div>
  )
}
