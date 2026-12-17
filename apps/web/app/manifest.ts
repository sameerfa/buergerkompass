import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bürgerkompass",
    short_name: "Bürgerkompass",
    description: "Was in deiner Gegend in Hamburg passiert, einfach erklärt.",
    start_url: "/projekte",
    display: "standalone",
    background_color: "#F6F1E7",
    theme_color: "#F6F1E7",
    lang: "de",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
