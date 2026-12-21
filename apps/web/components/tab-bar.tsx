"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@workspace/ui/lib/utils"

/** Three areas: what happens near you, where you can have a say, and background knowledge. Words, no icons. */
const TABS = [
  { key: "projekte", paths: ["projekte", "baustellen"] },
  { key: "mitreden", paths: ["mitreden"] },
  { key: "verstehen", paths: ["verstehen", "parteien", "steuergeld"] },
] as const

export type TabKey = (typeof TABS)[number]["key"]

export function TabBar({ labels }: { labels: Record<TabKey, string> }) {
  const current = usePathname().split("/")[1] ?? ""

  return (
    <nav aria-label="Hauptnavigation" className="fixed inset-x-0 bottom-0 z-40 bg-card pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid h-16 max-w-md grid-cols-3">
        {TABS.map(({ key, paths }) => {
          const on = (paths as readonly string[]).includes(current)
          return (
            <li key={key}>
              <Link
                href={`/${key}`}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-full items-center justify-center border-t-4 pb-1 font-heading text-[19px] font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset",
                  on ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground"
                )}
              >
                {labels[key]}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
