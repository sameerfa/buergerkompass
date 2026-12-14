import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import "@workspace/ui/globals.css"
import { Toaster } from "@workspace/ui/components/sonner"
import { Analytics } from "@/components/analytics"
import { AppProviders } from "@/components/providers"
import { ThemeProvider } from "@/components/theme-provider"
import { getLang } from "@/lib/i18n"

// Theme fonts: Geist for headings and text, Geist Mono for numbers and file references.
const sans = Geist({ subsets: ["latin"], variable: "--font-geist-sans", display: "swap" })
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" })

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
      className={`${sans.variable} ${mono.variable} font-sans antialiased`}
    >
      <body>
        <ThemeProvider>
          <AppProviders lang={lang}>{children}</AppProviders>
          <Toaster />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
