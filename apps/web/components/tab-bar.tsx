"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { BookOpen, House, MessageCircle } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

/** Three areas: what happens near you, where you can have a say, and background knowledge. */
const TABS = [
  { key: "projekte", icon: House, paths: ["projekte", "baustellen"] },
  { key: "mitreden", icon: MessageCircle, paths: ["mitreden"] },
  { key: "verstehen", icon: BookOpen, paths: ["verstehen", "parteien", "steuergeld"] },
] as const

export type TabKey = (typeof TABS)[number]["key"]

export function TabBar({ labels, label }: { labels: Record<TabKey, string>; label: string }) {
  const current = usePathname().split("/")[1] ?? ""

  return (
    <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-40 bg-card pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto grid min-h-16 max-w-md grid-cols-3">
        {TABS.map(({ key, icon: Icon, paths }) => {
          const on = (paths as readonly string[]).includes(current)
          return (
            <li key={key} className="min-w-0">
              <Link
                href={`/${key}`}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 border-t-4 px-1 text-center font-heading text-[17px] leading-[1.05] font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset",
                  on ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon aria-hidden className="size-[22px] shrink-0" strokeWidth={on ? 2.2 : 1.9} />
                <span className="line-clamp-2 max-w-full wrap-anywhere">{labels[key]}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
