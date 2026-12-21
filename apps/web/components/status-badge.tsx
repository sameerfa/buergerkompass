import type * as React from "react"

import { Badge } from "@workspace/ui/components/badge"

/** A short mark on a row or in the sheet. "act" (orange) only for what is new or needs you; everything else is quiet. */
export function StatusBadge({ tone = "quiet", children }: { tone?: "act" | "quiet"; children: React.ReactNode }) {
  return (
    <Badge variant="outline" className={`self-start rounded-sm border-transparent text-xs whitespace-normal ${tone === "act" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
      {children}
    </Badge>
  )
}
