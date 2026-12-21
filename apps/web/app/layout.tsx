import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"

import "@workspace/ui/globals.css"
import { Toaster } from "@workspace/ui/components/sonner"
import { Analytics } from "@/components/analytics"
import { InstallCatcher } from "@/components/install"
import { AppProviders } from "@/components/providers"
import { ThemeProvider } from "@/components/theme-provider"
import { getLang } from "@/lib/i18n"

// Barlow for text, Barlow Condensed for headings, figures and labels: the lettering of road signs (docs/DESIGN.md).
// The files live in ./fonts (latin subset from Fontsource, OFL). Not next/font/google: that downloads
// from Google at build time, and when the download fails the whole deploy fails (it did, twice).
const display = localFont({
  src: [
    { path: "./fonts/barlow-condensed-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-condensed-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
  fallback: ["Arial Narrow", "system-ui", "sans-serif"],
})
const sans = localFont({
  src: [
    { path: "./fonts/barlow-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/barlow-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/barlow-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-body",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
})

export const metadata: Metadata = {
  title: "Bürgerkompass",
  description: "Was in deiner Gegend in Hamburg passiert, einfach erklärt.",
  applicationName: "Bürgerkompass",
  appleWebApp: { capable: true, title: "Bürgerkompass", statusBarStyle: "default" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f6" },
    { media: "(prefers-color-scheme: dark)", color: "#14181b" },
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
      className={`${display.variable} ${sans.variable} font-sans antialiased`}
    >
      <body>
        <InstallCatcher />
        <ThemeProvider>
          <AppProviders lang={lang}>{children}</AppProviders>
          <Toaster />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
