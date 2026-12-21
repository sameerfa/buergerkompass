import { preconnect } from "react-dom"

import { AppHeader } from "@/components/app-header"
import { AreaGate } from "@/components/area-gate"
import { TabBar } from "@/components/tab-bar"
import { getMessages } from "@/lib/i18n"

export default async function ScreensLayout({ children }: { children: React.ReactNode }) {
  const { m } = await getMessages()
  // The small map on the home screen (and the Baustellen map) loads its style, tiles and worker from these hosts.
  // Opening the connections now saves a round trip or two once the screen data is in.
  preconnect("https://basemaps.cartocdn.com", { crossOrigin: "anonymous" })
  preconnect("https://tiles.basemaps.cartocdn.com", { crossOrigin: "anonymous" })
  preconnect("https://unpkg.com", { crossOrigin: "anonymous" })

  return (
    <div className="relative mx-auto flex min-h-svh max-w-md flex-col">
      <AppHeader />
      <main className="flex-1 px-4 pt-4 pb-24">
        <AreaGate>{children}</AreaGate>
      </main>
      <TabBar labels={m.tabs} />
    </div>
  )
}
