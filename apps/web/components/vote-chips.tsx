"use client"

import { Check, Minus, X } from "lucide-react"

import type { Vote } from "@workspace/shared-kernel"
import { cn } from "@workspace/ui/lib/utils"

import { useApp } from "@/components/providers"

const ICON = { y: Check, n: X, a: Minus } as const

/**
 * One faction's vote, black and white on purpose: green/red would read as good/bad.
 * Filled = for, outlined = against, dashed = abstained, plain text = not recorded.
 */
export function VoteChip({ name, vote, mixed }: { name?: string; vote: Vote | null; mixed?: boolean }) {
  const { m } = useApp()
  const Icon = vote ? ICON[vote] : null
  const word = mixed ? m.voteMixed : vote ? m.vote[vote] : m.voteNone
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center gap-1 px-2 text-sm font-medium",
        mixed && "border border-dashed border-foreground/60",
        !mixed && vote === "y" && "bg-foreground text-background",
        !mixed && vote === "n" && "border border-foreground",
        !mixed && vote === "a" && "border border-dashed border-muted-foreground text-muted-foreground",
        !mixed && !vote && "text-muted-foreground"
      )}
    >
      {name ? <span translate="no">{name}</span> : null}
      {Icon && !mixed ? <Icon aria-hidden className="size-3" strokeWidth={3} /> : null}
      <span className={name ? "sr-only" : undefined}>{word}</span>
    </span>
  )
}
