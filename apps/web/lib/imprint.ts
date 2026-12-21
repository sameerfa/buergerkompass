// Impressum / Legal notice. Fill in the providers' details here; the pages show German (legally binding)
// and English. Until a name and address are filled, they say the details are still missing,
// never a made-up provider.

export type Person = { name: string; address: string[] }

/** Responsible for editorial content (§ 18 Abs. 2 MStV). With several people, each names their part (required by law). */
export type Editor = Person & { part: { de: string; en: string } }

export const IMPRINT = {
  /** Providers (Diensteanbieter): full names and postal addresses where they can be served (no P.O. box). */
  providers: [
    { name: "Tom Gottlob", address: ["Musterweg 1", "00000 Hamburg"] },
    { name: "Sameer Aman", address: ["Musterweg 1", "00000 Hamburg"] },
  ] as Person[],
  email: "buergerkompass@gmail.com",
  /** A second quick way to reach us (phone), optional. */
  phone: "",
  editors: [
    {
      name: "Tom Gottlob",
      address: ["Musterweg 1", "00000 Hamburg"],
      part: { de: "Redaktion, Texte und Tagesquiz", en: "editorial content, texts and daily quiz" },
    },
    {
      name: "Sameer Aman",
      address: ["Musterweg 1", "00000 Hamburg"],
      part: { de: "Daten, automatische Zusammenfassungen und Technik", en: "data, automatic summaries and technology" },
    },
  ] as Editor[],
}

export const imprintComplete = () => IMPRINT.providers.length > 0 && IMPRINT.providers.every((p) => p.name.trim() && p.address.length)
