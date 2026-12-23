import { AppHeader } from "@/components/app-header"
import { AreaGate } from "@/components/area-gate"
import { InstallBar } from "@/components/install"
import { TabBar } from "@/components/tab-bar"
import { getMessages } from "@/lib/i18n"

export default async function ScreensLayout({ children }: { children: React.ReactNode }) {
  const { m } = await getMessages()
  return (
    <div className="group/screen relative mx-auto flex min-h-svh max-w-md flex-col">
      <AppHeader />
      <main className="flex-1 px-5 pb-28">
        <AreaGate>{children}</AreaGate>
      </main>
      <InstallBar />
      <TabBar labels={m.tabs} label={m.mainNav} />
    </div>
  )
}
