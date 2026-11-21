import type { Metadata, Viewport } from "next"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"

import "@workspace/ui/globals.css"
import { Toaster } from "@workspace/ui/components/sonner"
import { AppProviders } from "@/components/providers"
import { ThemeProvider } from "@/components/theme-provider"
import { getLang } from "@/lib/i18n"

// Font is a placeholder until the theme font is picked (PRD → MVP → Decisions and checks).
export const metadata: Metadata = {
  title: "Bürgerkompass",
  description: "Was in deiner Gegend in Hamburg passiert, einfach erklärt.",
  applicationName: "Bürgerkompass",
  appleWebApp: { capable: true, title: "Bürgerkompass", statusBarStyle: "default" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const lang = await getLang()

  return (
    <html
      lang={lang}
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable} font-sans antialiased`}
    >
      <body>
        <ThemeProvider>
          <AppProviders lang={lang}>{children}</AppProviders>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
