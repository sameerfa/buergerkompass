import "server-only"

import { cookies } from "next/headers"
import type { Lang } from "@workspace/shared-kernel"

export const LANG_COOKIE = "lang"

export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get(LANG_COOKIE)?.value
  return value === "en" ? "en" : "de"
}

// Voice: du-form, short, friendly (PRD → Design review).
const messages = {
  de: {
    appName: "Bürgerkompass",
    tagline: "Was in deiner Gegend passiert, einfach erklärt.",
    tabs: { projekte: "Projekte", mitreden: "Mitreden", steuergeld: "Steuergeld", parteien: "Parteien" },
    profile: "Profil",
    profileTitle: "Dein Profil",
    profileSub: "Einmal einrichten, dann passt alles zu deiner Adresse.",
    addressLabel: "Adresse",
    addressMissing: "Noch keine Adresse",
    addressSoon: "Die Adresssuche kommt im nächsten Schritt.",
    language: "Sprache",
    impressum: "Impressum",
    impressumTbd: "Kommt bald. Hier stehen dann Anbieter, Kontakt und Verantwortliche.",
    back: "Zurück",
    soonTitle: "Hier wird gerade gebaut",
    soon: {
      projekte: "Bald siehst du hier, was rund um deine Adresse geplant, im Bau oder fertig ist.",
      mitreden: "Bald findest du hier Umfragen, Pläne zum Mitreden und wie du dich einbringen kannst.",
      steuergeld: "Bald siehst du hier, wohin dein Steuergeld ungefähr geht.",
      parteien: "Bald findest du hier deine Abgeordneten und was die Parteien zu deinen Themen sagen.",
    },
  },
  en: {
    appName: "Bürgerkompass",
    tagline: "What's happening around you, explained simply.",
    tabs: { projekte: "Projects", mitreden: "Have a say", steuergeld: "Tax money", parteien: "Parties" },
    profile: "Profile",
    profileTitle: "Your profile",
    profileSub: "Set it up once and everything fits your address.",
    addressLabel: "Address",
    addressMissing: "No address yet",
    addressSoon: "Address search comes in the next step.",
    language: "Language",
    impressum: "Legal notice",
    impressumTbd: "Coming soon. Provider, contact and responsible person will go here.",
    back: "Back",
    soonTitle: "Under construction",
    soon: {
      projekte: "Soon you'll see what's planned, being built or done around your address.",
      mitreden: "Soon you'll find surveys, plans open for comment and ways to get involved.",
      steuergeld: "Soon you'll see roughly where your tax money goes.",
      parteien: "Soon you'll find your MPs and what the parties say about your topics.",
    },
  },
} as const

export type Messages = (typeof messages)[Lang]

export async function getMessages(): Promise<{ lang: Lang; m: Messages }> {
  const lang = await getLang()
  return { lang, m: messages[lang] }
}
