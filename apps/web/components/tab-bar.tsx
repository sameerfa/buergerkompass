"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Euro, House, Landmark, MapPin, MessageCircle } from "lucide-react"

import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"

const TABS = [
  { key: "heute", icon: House },
  { key: "projekte", icon: MapPin },
  { key: "mitreden", icon: MessageCircle },
  { key: "steuergeld", icon: Euro },
  { key: "parteien", icon: Landmark },
] as const

export type TabKey = (typeof TABS)[number]["key"]

export function TabBar({ labels }: { labels: Record<TabKey, string> }) {
  const current = usePathname().split("/")[1] ?? ""

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background pb-[env(safe-area-inset-bottom)]">
      <Tabs value={current} className="mx-auto max-w-md">
        <TabsList variant="line" className="h-16! w-full justify-around">
          {TABS.map(({ key, icon: Icon }) => (
            <TabsTrigger key={key} value={key} asChild className="h-full min-h-11 flex-col gap-1 text-xs">
              <Link href={`/${key}`}>
                <Icon aria-hidden />
                {labels[key]}
              </Link>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </nav>
  )
}
