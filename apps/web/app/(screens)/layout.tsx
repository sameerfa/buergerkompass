import Link from "next/link"
import { CircleUser } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { AreaGate } from "@/components/area-gate"
import { TabBar } from "@/components/tab-bar"
import { getMessages } from "@/lib/i18n"

export default async function ScreensLayout({ children }: { children: React.ReactNode }) {
  const { m } = await getMessages()

  return (
    <div className="mx-auto flex min-h-svh max-w-md flex-col">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b bg-background px-4 py-2">
        <Link href="/projekte" className="min-w-0">
          <div className="font-semibold">{m.appName}</div>
          <div className="truncate text-xs text-muted-foreground">{m.tagline}</div>
        </Link>
        <Button asChild variant="outline" className="min-h-11">
          <Link href="/profil">
            <CircleUser aria-hidden />
            {m.profile}
          </Link>
        </Button>
      </header>
      <main className="flex-1 px-4 pt-4 pb-24">
        <AreaGate>{children}</AreaGate>
      </main>
      <TabBar labels={m.tabs} />
    </div>
  )
}
