import type { Metadata, Viewport } from "next"
import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google"

import "@workspace/ui/globals.css"
import { Toaster } from "@workspace/ui/components/sonner"
import { AppProviders } from "@/components/providers"
import { ThemeProvider } from "@/components/theme-provider"
import { getLang } from "@/lib/i18n"

// Theme fonts (PRD §7): Fraunces for headings, IBM Plex Sans for text, IBM Plex Mono for numbers and file references.
const heading = Fraunces({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-fraunces", display: "swap" })
const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-sans", display: "swap" })
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400"], variable: "--font-plex-mono", display: "swap" })

export const metadata: Metadata = {
  title: "Bürgerkompass",
  description: "Was in deiner Gegend in Hamburg passiert, einfach erklärt.",
  applicationName: "Bürgerkompass",
  appleWebApp: { capable: true, title: "Bürgerkompass", statusBarStyle: "default" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1713" },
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
      className={`${heading.variable} ${sans.variable} ${mono.variable} font-sans antialiased`}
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
