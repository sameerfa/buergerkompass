import { AppHeader } from "@/components/app-header"
import { AreaGate } from "@/components/area-gate"
import { TabBar } from "@/components/tab-bar"
import { getMessages } from "@/lib/i18n"

export default async function ScreensLayout({ children }: { children: React.ReactNode }) {
  const { m } = await getMessages()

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
