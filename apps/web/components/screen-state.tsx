"use client"

import { CloudOff } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import { useApp } from "@/components/providers"

/** Placeholder rows, in the shape of the list that is about to come. */
export function ScreenSkeleton() {
  return (
    <div className="flex flex-col gap-5 pt-5" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="grid grid-cols-[76px_1fr] gap-3">
          <Skeleton className="h-7 w-12" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ScreenError({ onRetry }: { onRetry: () => void }) {
  const { m } = useApp()
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-5">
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
    <p className="flex items-center gap-2 bg-muted px-3 py-2 text-sm text-muted-foreground">
      <CloudOff aria-hidden className="size-4 shrink-0" />
      {m.offline}
    </p>
  )
}

export function Stand({ iso }: { iso: string | null | undefined }) {
  const { m, lang } = useApp()
  if (!iso) return null
  const d = new Date(iso).toLocaleDateString(lang === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" })
  return <p className="text-sm text-muted-foreground">{m.stand(d)}</p>
}

/**
 * The top of a screen. `field` fills it edge to edge: "asphalt" for what is around you, "orange" for what you can act on.
 * The field is also what the profile button's colour follows (app-header.tsx).
 * Children sit inside the field (the compass, the first deadline).
 */
export function ScreenHeader({ title, sub, field, children }: { title: string; sub?: string; field?: "asphalt" | "orange"; children?: React.ReactNode }) {
  return (
    <header
      data-field={field}
      className={cn(
        "-mx-5 px-5 pt-6",
        field === "asphalt" && "bg-asphalt text-asphalt-foreground",
        field === "orange" && "bg-primary text-primary-foreground"
      )}
    >
      <h1 className="pr-12 text-[2.375rem] text-balance hyphens-auto">{title}</h1>
      {sub ? <p className={cn("mt-2", field ? undefined : "text-muted-foreground")}>{sub}</p> : null}
      {children}
    </header>
  )
}
