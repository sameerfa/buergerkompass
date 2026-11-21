import type * as React from "react"
import type { Stage, StatusTone } from "@workspace/shared-kernel"

import { Badge } from "@workspace/ui/components/badge"

/** Stage and tone colours come from the theme tokens (packages/ui globals.css), nothing else. */
const TONE_CLASS: Record<StatusTone | Stage | "grant" | "near", string> = {
  planned: "border-transparent bg-stage-planned-bg text-stage-planned",
  underway: "border-transparent bg-stage-underway-bg text-stage-underway",
  done: "border-transparent bg-stage-done-bg text-stage-done",
  active: "border-transparent bg-stage-underway-bg text-stage-underway",
  ending: "border-transparent bg-stage-planned-bg text-stage-planned",
  open: "border-transparent bg-act-bg text-act",
  neutral: "border-transparent bg-stage-done-bg text-stage-done",
  grant: "border-transparent bg-act-bg text-act",
  near: "border-transparent bg-secondary text-secondary-foreground",
}

export function StatusBadge({ tone, children }: { tone: StatusTone | Stage | "grant" | "near"; children: React.ReactNode }) {
  return (
    <Badge variant="outline" className={`whitespace-normal text-xs ${TONE_CLASS[tone]}`}>
      {children}
    </Badge>
  )
}
