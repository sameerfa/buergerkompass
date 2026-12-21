import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { getMessages } from "@/lib/i18n"
import { IMPRINT, imprintComplete } from "@/lib/imprint"

type Part = { h: string; p: string[] }
type Section = { de: Part; en: Part }

/**
 * Datenschutzerklärung in German (binding) and English. Written from what the code actually does
 * (21.12.2026): no account, one language cookie, the address stays on the device. When the app starts sending
 * or storing something new, this page has to change with it.
 */
const SECTIONS: Section[] = [
  {
    de: {
      h: "Kurz gesagt",
      p: [
        "Du brauchst kein Konto. Ein Cookie setzen wir nur, wenn du die Sprache umstellst. Deine Adresse bleibt auf deinem Gerät. Unser Server erfährt nur einen auf etwa 100 Meter gerundeten Punkt, deinen Straßennamen (ohne Hausnummer) und deinen Bezirk, damit er dir zeigen kann, was in deiner Nähe passiert. Wir verkaufen keine Daten und zeigen keine Werbung.",
      ],
    },
    en: {
      h: "In short",
      p: [
        "You don’t need an account. We only set a cookie if you switch the language. Your address stays on your device. Our server only learns a point rounded to about 100 metres, your street name (without house number) and your district, so it can show you what is happening near you. We don’t sell data and show no ads.",
      ],
    },
  },
  {
    de: {
      h: "Hosting und Server-Protokolle",
      p: [
        "Die App läuft bei Vercel Inc. (USA), unser Server-Code in Vercels Rechenzentrum in Frankfurt. Bei jedem Aufruf verarbeitet Vercel technisch nötige Daten wie IP-Adresse, Zeitpunkt, Browser und die aufgerufene Seite oder Schnittstelle samt ihren Parametern (bei uns etwa Straßenname, gerundeter Punkt oder die Kennungen beobachteter Vorgänge), um die App auszuliefern und vor Missbrauch zu schützen. Die Datenbank liegt bei Neon (Databricks, USA), ebenfalls in Frankfurt. Sie enthält öffentliche Daten der Stadt und die Zähler des Tagesquiz, nichts über dich. Rechtsgrundlage ist unser berechtigtes Interesse an einem sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO). Weil beide Anbieter US-Unternehmen sind, stützt sich ein möglicher Zugriff aus den USA auf das EU-US Data Privacy Framework.",
      ],
    },
    en: {
      h: "Hosting and server logs",
      p: [
        "The app runs on Vercel Inc. (USA), our server code in Vercel’s data centre in Frankfurt. With every request Vercel processes technically necessary data such as IP address, time, browser and the page or interface called including its parameters (for us e.g. street name, rounded point or the identifiers of followed items), to deliver the app and protect it from abuse. The database is hosted by Neon (Databricks, USA), also in Frankfurt. It holds public city data and the daily quiz counters, nothing about you. Legal basis: our legitimate interest in secure operation (Art. 6(1)(f) GDPR). Because both providers are US companies, any access from the USA is based on the EU-US Data Privacy Framework.",
      ],
    },
  },
  {
    de: {
      h: "Deine Adresse",
      p: [
        "Wenn du deine Adresse eingibst, schicken wir Straße und Hausnummer einmal an unseren Server, im Inhalt der Anfrage, nie in der Internetadresse. Er sucht sie in unserer Kopie der amtlichen Adressdaten der Stadt Hamburg (Landesbetrieb Geoinformation und Vermessung) und gibt Bezirk, Stadtteil, Wahlkreise und Koordinaten zurück. Fehlt die Adresse in unserer Kopie, fragt der Server einmal bei der Stadt nach (api.hamburg.de). Dabei erfährt die Stadt Straße und Hausnummer, aber nichts über dich, und wir übernehmen den amtlichen Hauseintrag in unsere Kopie. Wer gesucht hat, wird nicht gespeichert, auch nicht in unseren Protokollen. Bei den Straßenvorschlägen während des Tippens geht nur der Straßenname an den Server, keine Hausnummer.",
        "Das Ergebnis speichern wir nur auf deinem Gerät. Spätere Anfragen enthalten nur den gerundeten Punkt, den Straßennamen und die Kennungen von Bezirk, Stadtteil und Wahlkreis, nie die Hausnummer. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b und f DSGVO: Ohne Ort kann die App nicht zeigen, was bei dir passiert.",
      ],
    },
    en: {
      h: "Your address",
      p: [
        "When you enter your address, we send street and house number to our server once, in the body of the request, never in the web address. It looks them up in our copy of the City of Hamburg’s official address data (Landesbetrieb Geoinformation und Vermessung) and returns district, neighbourhood, constituencies and coordinates. If the address is missing from our copy, the server asks the city once (api.hamburg.de). The city then learns street and house number but nothing about you, and we add the official house entry to our copy. Who searched is not stored, not even in our logs. While you type, only the street name is sent for suggestions, never the house number.",
        "We store the result on your device only. Later requests contain only the rounded point, the street name and the identifiers of your district, neighbourhood and constituency, never the house number. Legal basis: Art. 6(1)(b) and (f) GDPR; without a location the app can’t show what is happening near you.",
      ],
    },
  },
  {
    de: {
      h: "Was auf deinem Gerät gespeichert wird",
      p: [
        "Im Speicher deines Browsers (localStorage) liegen: dein Ort, die Vorgänge, die du beobachtest, der Tag deines letzten Besuchs und die Zahl deiner Besuche, deine Quiz-Antworten des Tages, deine Eingaben im Steuerrechner und bei „Schätz mal“, Hinweise, die du geschlossen hast, und die zuletzt geladenen Inhalte, damit die App schneller startet. Stellst du die Sprache um, merken wir uns deine Wahl in einem Cookie („lang“, ein Jahr gültig). Das alles dient nur dazu, dass die App so funktioniert, wie du sie nutzt (§ 25 Abs. 2 Nr. 2 TDDDG).",
        "Du löschst alles, indem du die Website-Daten in deinem Browser löschst. Änderst du im Profil den Ort, wird der alte Ort ersetzt.",
      ],
    },
    en: {
      h: "What is stored on your device",
      p: [
        "Your browser’s storage (localStorage) holds: your location, the items you follow, the day of your last visit and how many visits you made, today’s quiz answers, your entries in the tax calculator and in “Guess”, hints you have closed, and the content loaded last, so the app starts faster. If you switch the language, we remember your choice in a cookie (“lang”, valid for one year). All of this only serves to make the app work the way you use it (§ 25(2) no. 2 TDDDG).",
        "You delete all of it by clearing this website’s data in your browser. Changing your location in the profile replaces the old one.",
      ],
    },
  },
  {
    de: {
      h: "Beobachten und Tagesquiz",
      p: [
        "Damit „Beobachten“ zeigen kann, ob es Neues gibt, schickt die App die Kennungen der beobachteten Vorgänge an den Server. Ein Konto oder Profil entsteht dabei nicht.",
        "Beim Tagesquiz schickt die App deine Antwort, damit wir zeigen können, wie viel Prozent die Antwort wussten. Wir zählen je Frage nur, wie viele geantwortet haben und wie viele richtig lagen, ohne irgendetwas über dich.",
      ],
    },
    en: {
      h: "Following and daily quiz",
      p: [
        "So that “Follow” can show whether there is news, the app sends the identifiers of the items you follow to the server. No account or profile is created.",
        "In the daily quiz the app sends your answer so we can show what percentage knew it. Per question we only count how many answered and how many were right, nothing about you.",
      ],
    },
  },
  {
    de: {
      h: "Statistik",
      p: [
        "Wir nutzen Vercel Web Analytics, um zu zählen, wie viele Menschen die App nutzen und welche Seiten sie aufrufen. Es werden keine Cookies gesetzt. Übertragen wird nur der Pfad der Seite, ohne Zusätze, also nie eine Adresse oder Straße. Wiederholte Aufrufe am selben Tag erkennt Vercel über einen Wert, der aus der Anfrage berechnet und nach 24 Stunden verworfen wird. Rechtsgrundlage ist unser berechtigtes Interesse, die App zu verbessern (Art. 6 Abs. 1 lit. f DSGVO).",
      ],
    },
    en: {
      h: "Statistics",
      p: [
        "We use Vercel Web Analytics to count how many people use the app and which pages they open. No cookies are set. Only the page path is sent, without anything else, so never an address or street. Vercel recognises repeat visits on the same day by a value computed from the request and discarded after 24 hours. Legal basis: our legitimate interest in improving the app (Art. 6(1)(f) GDPR).",
      ],
    },
  },
  {
    de: {
      h: "Karten",
      p: [
        "Wo die App eine Karte zeigt (bei Baustellen und Bebauungsplänen), lädt dein Gerät die Kartenbilder von CARTO (basemaps.cartocdn.com) und einen Teil des Kartenprogramms von unpkg.com. Dabei erhalten diese Anbieter deine IP-Adresse, wie bei jedem Abruf im Internet. Ohne Karte findet dieser Abruf nicht statt.",
      ],
    },
    en: {
      h: "Maps",
      p: [
        "Where the app shows a map (construction sites and development plans), your device loads map images from CARTO (basemaps.cartocdn.com) and part of the map program from unpkg.com. These providers receive your IP address, as with any request on the internet. Without a map there is no such request.",
      ],
    },
  },
  {
    de: {
      h: "Automatische Zusammenfassungen",
      p: [
        "Kurzfassungen von Anträgen, Beschlüssen und Plänen schreibt eine KI von OpenAI. Sie bekommt dafür nur öffentliche Dokumente der Stadt und der Parlamente, niemals Daten über dich.",
      ],
    },
    en: {
      h: "Automatic summaries",
      p: [
        "Short versions of motions, decisions and plans are written by an AI from OpenAI. It only receives public documents of the city and the parliaments, never any data about you.",
      ],
    },
  },
  {
    de: {
      h: "Wenn du uns schreibst",
      p: [
        "Schreibst du uns eine E-Mail, etwa über „Feedback und Kontakt“ oder „Stimmt hier was nicht?“, nutzen wir deine Adresse und deine Nachricht nur, um zu antworten und die App zu verbessern. Das Postfach liegt bei Google (Gmail). Wir löschen Nachrichten, wenn sie erledigt sind und keine Pflicht zur Aufbewahrung besteht (Art. 6 Abs. 1 lit. f DSGVO).",
      ],
    },
    en: {
      h: "If you write to us",
      p: [
        "If you email us, e.g. via “Feedback and contact” or “Something wrong here?”, we use your address and message only to reply and to improve the app. The mailbox is hosted by Google (Gmail). We delete messages once they are dealt with and there is no duty to keep them (Art. 6(1)(f) GDPR).",
      ],
    },
  },
  {
    de: {
      h: "Deine Rechte",
      p: [
        "Du hast das Recht auf Auskunft, Berichtigung, Löschung und Einschränkung der Verarbeitung, auf Datenübertragbarkeit und darauf, einer Verarbeitung aus berechtigtem Interesse zu widersprechen (Art. 15 bis 21 DSGVO). Schreib uns dafür einfach. Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren, in Hamburg beim Hamburgischen Beauftragten für Datenschutz und Informationsfreiheit.",
      ],
    },
    en: {
      h: "Your rights",
      p: [
        "You have the right of access, rectification, erasure and restriction of processing, to data portability, and to object to processing based on legitimate interest (Art. 15–21 GDPR). Just write to us. You can also complain to a data protection authority; in Hamburg that is the Hamburg Commissioner for Data Protection and Freedom of Information.",
      ],
    },
  },
]

export default async function Page() {
  const { m } = await getMessages()
  const done = imprintComplete()
  const Controller = ({ missing }: { missing: string }) => (
    <p>
      {done ? (
        IMPRINT.providers.map((p) => (
          <span key={p.name} className="mb-1 block">
            <span className="block font-semibold">{p.name}</span>
            {p.address.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </span>
        ))
      ) : (
        <span className="block text-muted-foreground">{missing}</span>
      )}
      <a href={`mailto:${IMPRINT.email}`} className="mt-1 block underline underline-offset-2">
        {IMPRINT.email}
      </a>
    </p>
  )
  const Lang = ({ lang }: { lang: "de" | "en" }) => (
    <article lang={lang} className="flex flex-col gap-3">
      <h1 className="text-2xl">{lang === "de" ? "Datenschutz" : "Privacy"}</h1>
      {lang === "en" ? <p className="text-sm text-muted-foreground">English translation for convenience. The German version is legally binding.</p> : null}
      <h2 className="mt-2 text-lg">{lang === "de" ? "Verantwortlich" : "Controller"}</h2>
      <Controller missing={lang === "de" ? "Angaben folgen, siehe Impressum." : "Details to follow, see legal notice."} />
      {SECTIONS.map((s) => (
        <section key={s.de.h} className="flex flex-col gap-2">
          <h2 className="mt-2 text-lg">{s[lang].h}</h2>
          {s[lang].p.map((t) => (
            <p key={t.slice(0, 40)}>{t}</p>
          ))}
        </section>
      ))}
      <p className="text-sm text-muted-foreground">{lang === "de" ? "Stand: Dezember 2026" : "As of December 2026"}</p>
    </article>
  )

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col gap-4 px-4 py-6 text-[15px] leading-relaxed">
      <Button asChild variant="outline" className="min-h-11 self-start">
        <Link href="/">
          <ArrowLeft aria-hidden />
          {m.back}
        </Link>
      </Button>
      <Lang lang="de" />
      <hr className="my-4" />
      <Lang lang="en" />
    </main>
  )
}
