"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BookOpen, House, MessageCircle } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

/** Three areas (design E): what happens near you, where you can have a say, and background knowledge. */
const TABS = [
  { key: "projekte", icon: House, paths: ["projekte", "baustellen"] },
  { key: "mitreden", icon: MessageCircle, paths: ["mitreden"] },
  { key: "verstehen", icon: BookOpen, paths: ["verstehen", "parteien", "steuergeld"] },
] as const

export type TabKey = (typeof TABS)[number]["key"]

export function TabBar({ labels }: { labels: Record<TabKey, string> }) {
  const current = usePathname().split("/")[1] ?? ""

  return (
    <nav aria-label="Hauptnavigation" className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid h-16 max-w-md grid-cols-3">
        {TABS.map(({ key, icon: Icon, paths }) => {
          const on = (paths as readonly string[]).includes(current)
          return (
            <li key={key}>
              <Link
                href={`/${key}`}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-full min-h-11 flex-col items-center justify-center gap-1 text-xs",
                  on ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon aria-hidden className="size-[22px]" strokeWidth={on ? 2.2 : 2} />
                {labels[key]}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
