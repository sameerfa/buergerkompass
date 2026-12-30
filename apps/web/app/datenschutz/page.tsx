import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { getMessages } from "@/lib/i18n"
import { CONTACT_EMAIL } from "@/lib/contact"
import { loadImprint } from "@/lib/server/imprint"

type Lang = "de" | "en"
/** One processing activity, in the usual pattern: description, purpose, legal basis, storage period, recipients. */
type Activity = { h: string; rows: [label: string, text: string][] }
type Block = { h: string; p: string[] }

const STAND = { de: "Stand: 30. Dezember 2026", en: "Last updated: 30 December 2026" }

const LABEL: Record<Lang, Record<"what" | "why" | "basis" | "keep" | "to", string>> = {
  de: { what: "Beschreibung", why: "Zweck", basis: "Rechtsgrundlage", keep: "Speicherdauer", to: "Empfänger und Drittlandübermittlung" },
  en: { what: "Description", why: "Purpose", basis: "Legal basis", keep: "Storage period", to: "Recipients and transfers to third countries" },
}

const VERCEL = "Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA"
const DPF = {
  de: "Da es sich um ein Unternehmen mit Sitz in den USA handelt, stützt sich ein möglicher Zugriff aus den USA auf den Angemessenheitsbeschluss der EU-Kommission zum EU-US Data Privacy Framework.",
  en: "As the provider is based in the USA, any access from the USA is based on the European Commission’s adequacy decision for the EU-US Data Privacy Framework.",
}

/**
 * Datenschutzerklärung (German, binding) and Privacy Policy (English). Formal, numbered, one pattern per
 * processing activity (as FragDenStaat and similar projects do it). Written from what the code actually
 * does (21.12.2026). When the app starts sending or storing something new, this page has to change with it.
 */
const INTRO: Record<Lang, Block[]> = {
  de: [
    {
      h: "2. Allgemeine Hinweise",
      p: [
        "Diese Datenschutzerklärung informiert Sie nach Art. 13 der Datenschutz-Grundverordnung (DSGVO) darüber, welche personenbezogenen Daten bei der Nutzung des Bürgerkompass verarbeitet werden.",
        "Der Bürgerkompass kann ohne Registrierung genutzt werden. Es gibt keine Nutzerkonten. Ein Cookie wird nur gesetzt, wenn Sie die Sprache umstellen (siehe 3.3). Daten werden nicht zu Werbezwecken verarbeitet oder weitergegeben. Eine automatisierte Entscheidungsfindung einschließlich Profiling (Art. 22 DSGVO) findet nicht statt.",
        "Ein Datenschutzbeauftragter ist nicht benannt, da hierzu keine gesetzliche Pflicht besteht.",
      ],
    },
  ],
  en: [
    {
      h: "2. General information",
      p: [
        "This privacy policy informs you under Art. 13 of the General Data Protection Regulation (GDPR) about which personal data are processed when you use Bürgerkompass.",
        "Bürgerkompass can be used without registration. There are no user accounts. A cookie is only set if you switch the language (see 3.3). No data are processed or passed on for advertising. There is no automated decision-making, including profiling (Art. 22 GDPR).",
        "No data protection officer has been appointed, as there is no legal obligation to do so.",
      ],
    },
  ],
}

const ACTIVITIES: Record<Lang, Activity[]> = {
  de: [
    {
      h: "3.1 Bereitstellung der App und Server-Protokolle",
      rows: [
        ["what", "Bei jedem Aufruf der App verarbeitet unser Hosting-Anbieter technisch erforderliche Daten: IP-Adresse, Datum und Uhrzeit, Browser und Betriebssystem sowie die aufgerufene Seite oder Schnittstelle samt ihren Parametern (bei uns etwa Straßenname, gerundeter Punkt oder die Kennungen beobachteter Vorgänge). Unser Server-Code läuft im Rechenzentrum des Anbieters in Frankfurt am Main. Die Datenbank liegt bei Neon (Databricks, Inc., USA), ebenfalls in Frankfurt am Main. Sie enthält öffentliche Daten der Stadt, die Zähler des Tagesquiz und unsere Angaben aus dem Impressum, keine Daten über Sie."],
        ["why", "Auslieferung der App, Gewährleistung von Stabilität und Sicherheit, Abwehr von Missbrauch."],
        ["basis", "Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse liegt im sicheren und störungsfreien Betrieb."],
        ["keep", "Die Protokolle werden vom Hosting-Anbieter nach höchstens einem Tag gelöscht. Wir werten sie nicht personenbezogen aus."],
        ["to", `${VERCEL}; Neon (Databricks, Inc., USA) als Datenbank-Anbieter. ${DPF.de}`],
      ],
    },
    {
      h: "3.2 Zuordnung Ihrer Adresse",
      rows: [
        ["what", "Wenn Sie Ihre Adresse eingeben, werden Straße und Hausnummer einmalig an unseren Server übermittelt, im Inhalt der Anfrage, nie in der Internetadresse. Dieser ermittelt anhand unserer Kopie der amtlichen Hauskoordinaten Bezirk, Stadtteil, Wahlkreise und Koordinaten. Ist eine Adresse in unserem Verzeichnis noch nicht enthalten, fragt der Server sie beim Landesbetrieb Geoinformation und Vermessung ab und übernimmt die amtlichen Daten dieser Adresse in das Verzeichnis, ohne Bezug zu Ihnen. Bei den Vorschlägen während der Eingabe wird nur der Straßenname übermittelt. Statt einer Adresse können Sie auch nur einen Bezirk wählen; dann werden weder Straße noch Hausnummer verarbeitet."],
        ["why", "Anzeige der Vorgänge, Beteiligungsmöglichkeiten und Abgeordneten in Ihrer Umgebung."],
        ["basis", "Art. 6 Abs. 1 lit. b und f DSGVO."],
        ["keep", "Wer eine Adresse gesucht hat, wird nicht gespeichert, auch nicht in den Protokollen. Das Ergebnis wird ausschließlich auf Ihrem Endgerät gespeichert (siehe 3.3). Spätere Anfragen enthalten nur einen auf etwa 100 Meter gerundeten Punkt, den Straßennamen sowie die Kennungen von Bezirk, Stadtteil und Wahlkreis, nie die Hausnummer."],
        ["to", "Landesbetrieb Geoinformation und Vermessung (LGV), Neuenfelder Straße 19, 21109 Hamburg, über api.hamburg.de. Keine Übermittlung in Drittländer außer über das Hosting (3.1)."],
      ],
    },
    {
      h: "3.3 Speicherung auf Ihrem Endgerät",
      rows: [
        ["what", "Im lokalen Speicher Ihres Browsers (localStorage) werden gespeichert: Ihr Ort (Ergebnis aus 3.2), die von Ihnen beobachteten Vorgänge, Datum und Anzahl Ihrer Besuche, Ihre Antworten im Tagesquiz des jeweiligen Tages, Ihre Eingaben im Steuerrechner und bei „Schätz mal“ geschlossene Hinweise sowie die zuletzt geladenen Inhalte, damit die App schneller startet. Stellen Sie die Sprache um, wird Ihre Wahl in einem Cookie („lang“, Gültigkeit ein Jahr) gespeichert. Diese Daten verlassen Ihr Gerät nur, soweit unter 3.2, 3.4 und 3.5 beschrieben."],
        ["why", "Bereitstellung der von Ihnen genutzten Funktionen."],
        ["basis", "§ 25 Abs. 2 Nr. 2 TDDDG (unbedingt erforderlich für den von Ihnen gewünschten Dienst) und Art. 6 Abs. 1 lit. f DSGVO."],
        ["keep", "Bis Sie die Website-Daten in Ihrem Browser löschen; das Cookie „lang“ höchstens ein Jahr. Ändern Sie im Profil Ihren Ort, wird der bisherige Ort ersetzt."],
        ["to", "Keine."],
      ],
    },
    {
      h: "3.4 Beobachten von Vorgängen",
      rows: [
        ["what", "Um anzuzeigen, ob es zu beobachteten Vorgängen Neuigkeiten gibt, übermittelt die App deren Kennungen an unseren Server."],
        ["why", "Benachrichtigung in der App über neue Schritte."],
        ["basis", "Art. 6 Abs. 1 lit. b und f DSGVO."],
        ["keep", "Die Kennungen werden auf dem Server nicht gespeichert. Ein Konto oder Profil entsteht nicht."],
        ["to", "Hosting (3.1)."],
      ],
    },
    {
      h: "3.5 Tagesquiz",
      rows: [
        ["what", "Beantworten Sie eine Quizfrage, übermittelt die App Ihre Antwort. Gespeichert wird je Frage nur, wie viele Antworten insgesamt und wie viele richtige Antworten eingegangen sind."],
        ["why", "Anzeige, wie viel Prozent der Nutzenden eine Frage richtig beantwortet haben."],
        ["basis", "Art. 6 Abs. 1 lit. f DSGVO."],
        ["keep", "Die Zählung enthält keine personenbezogenen Daten und wird unbefristet gespeichert."],
        ["to", "Hosting (3.1)."],
      ],
    },
    {
      h: "3.6 Reichweitenmessung",
      rows: [
        ["what", "Wir nutzen Vercel Web Analytics. Übermittelt wird nur der Pfad der aufgerufenen Seite ohne Zusätze, also nie eine Adresse oder Straße, sowie Angaben zu Gerätetyp, Browser und Herkunftsland. Geöffnete Detailansichten und Quellen werden als eigene Seiten gezählt, mit der Kennung des öffentlichen Vorgangs oder der öffentlichen Seite (etwa „/blatt/decisions/hamburg-mitte-123“ oder „/quelle/link/hamburg-de/…“). Öffnest du einen Link selbst im Browser, zählen wir das ebenso, nur mit der Zielseite (etwa „/raus/abgeordnetenwatch-de/hamburg“). Es werden keine Cookies gesetzt. Wiederholte Aufrufe am selben Tag werden über einen aus der Anfrage berechneten Wert erkannt, der nach 24 Stunden verworfen wird."],
        ["why", "Statistische Auswertung der Nutzung zur Verbesserung der App."],
        ["basis", "Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse liegt in der Verbesserung des Angebots."],
        ["keep", "Ausgewertet werden nur zusammengefasste Zahlen. Eine Wiedererkennung ist nur innerhalb von 24 Stunden möglich."],
        ["to", `${VERCEL}. ${DPF.de}`],
      ],
    },
    {
      h: "3.7 Kartendarstellung",
      rows: [
        ["what", "Auf Seiten mit Karte (Baustellen und Bebauungspläne) lädt Ihr Browser Kartenbilder von CARTO und einen Teil des Kartenprogramms von unpkg.com. Dabei erhalten diese Anbieter Ihre IP-Adresse und technische Angaben zur Anfrage. Ohne Kartenanzeige findet keine Übermittlung statt."],
        ["why", "Darstellung von Baustellen und Planungen auf einer Karte."],
        ["basis", "Art. 6 Abs. 1 lit. f DSGVO. Unser berechtigtes Interesse liegt in einer verständlichen räumlichen Darstellung."],
        ["keep", "Wir speichern keine Daten. Die Anbieter verarbeiten die Daten in eigener Verantwortung."],
        ["to", "CartoDB Inc. (CARTO), 307 Fifth Avenue, Floor 9, New York, NY 10016, USA; unpkg.com (Auslieferung von Open-Source-Software). Dabei kann eine Übermittlung in die USA stattfinden."],
      ],
    },
    {
      h: "3.8 Automatische Zusammenfassungen",
      rows: [
        ["what", "Kurzfassungen von Anträgen, Beschlüssen und Plänen werden mit einem KI-Dienst von OpenAI erstellt. Dafür werden ausschließlich öffentliche Dokumente der Stadt und der Parlamente übermittelt."],
        ["why", "Verständliche Darstellung öffentlicher Vorgänge."],
        ["basis", "Es werden keine personenbezogenen Daten der Nutzenden verarbeitet."],
        ["keep", "Entfällt."],
        ["to", "Keine Daten der Nutzenden."],
      ],
    },
    {
      h: "3.9 Kontakt per E-Mail",
      rows: [
        ["what", "Wenn Sie uns eine E-Mail schreiben, etwa über „Feedback und Kontakt“ oder „Stimmt hier was nicht?“, verarbeiten wir Ihre E-Mail-Adresse, Ihren Namen, sofern angegeben, und den Inhalt Ihrer Nachricht."],
        ["why", "Bearbeitung und Beantwortung Ihrer Anfrage sowie Verbesserung der App."],
        ["basis", "Art. 6 Abs. 1 lit. f DSGVO, bei Anfragen zur Zusammenarbeit Art. 6 Abs. 1 lit. b DSGVO."],
        ["keep", "Bis Ihre Anfrage abschließend bearbeitet ist, sofern keine gesetzlichen Aufbewahrungspflichten entgegenstehen."],
        ["to", "Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland (Gmail). Dabei kann eine Übermittlung an Google LLC in die USA stattfinden; diese stützt sich auf das EU-US Data Privacy Framework."],
      ],
    },
  ],
  en: [
    {
      h: "3.1 Providing the app and server logs",
      rows: [
        ["what", "With every request, our hosting provider processes technically necessary data: IP address, date and time, browser and operating system, and the page or interface requested including its parameters (for us e.g. street name, rounded point or the identifiers of followed matters). Our server code runs in the provider’s data centre in Frankfurt am Main. The database is hosted by Neon (Databricks, Inc., USA), also in Frankfurt am Main. It holds public city data, the daily quiz counters and our details from the legal notice, no data about you."],
        ["why", "Delivering the app, ensuring stability and security, preventing abuse."],
        ["basis", "Art. 6(1)(f) GDPR. Our legitimate interest lies in secure and reliable operation."],
        ["keep", "The hosting provider deletes the logs after one day at the latest. We do not evaluate them in relation to individuals."],
        ["to", `${VERCEL}; Neon (Databricks, Inc., USA) as database provider. ${DPF.en}`],
      ],
    },
    {
      h: "3.2 Matching your address",
      rows: [
        ["what", "When you enter your address, street and house number are sent once to our server, in the body of the request, never in the web address. It determines district, neighbourhood, constituencies and coordinates from our copy of the official house coordinates. If an address is not yet in our directory, the server queries it from the Landesbetrieb Geoinformation und Vermessung and adds the official data for that address to the directory, without any link to you. While you type, only the street name is sent for suggestions. Instead of an address you can also choose just a district; then neither street nor house number is processed."],
        ["why", "Showing matters, participation options and representatives near you."],
        ["basis", "Art. 6(1)(b) and (f) GDPR."],
        ["keep", "Who searched for an address is not stored, not even in the logs. The result is stored only on your device (see 3.3). Later requests contain only a point rounded to about 100 metres, the street name and the identifiers of district, neighbourhood and constituency, never the house number."],
        ["to", "Landesbetrieb Geoinformation und Vermessung (LGV), Neuenfelder Straße 19, 21109 Hamburg, via api.hamburg.de. No transfer to third countries other than via hosting (3.1)."],
      ],
    },
    {
      h: "3.3 Storage on your device",
      rows: [
        ["what", "Your browser’s local storage (localStorage) holds: your location (result of 3.2), the matters you follow, date and number of your visits, your answers in the daily quiz for that day, your entries in the tax calculator and in “Guess”, hints you have closed, and the content loaded last, so the app starts faster. If you switch the language, your choice is stored in a cookie (“lang”, valid for one year). These data leave your device only as described in 3.2, 3.4 and 3.5."],
        ["why", "Providing the features you use."],
        ["basis", "§ 25(2) no. 2 TDDDG (strictly necessary for the service you request) and Art. 6(1)(f) GDPR."],
        ["keep", "Until you clear this website’s data in your browser; the “lang” cookie for one year at most. Changing your location in the profile replaces the previous one."],
        ["to", "None."],
      ],
    },
    {
      h: "3.4 Following matters",
      rows: [
        ["what", "To show whether there is news on matters you follow, the app sends their identifiers to our server."],
        ["why", "In-app notice of new steps."],
        ["basis", "Art. 6(1)(b) and (f) GDPR."],
        ["keep", "The identifiers are not stored on the server. No account or profile is created."],
        ["to", "Hosting (3.1)."],
      ],
    },
    {
      h: "3.5 Daily quiz",
      rows: [
        ["what", "When you answer a quiz question, the app sends your answer. For each question we only store how many answers and how many correct answers were received."],
        ["why", "Showing what percentage of users answered a question correctly."],
        ["basis", "Art. 6(1)(f) GDPR."],
        ["keep", "The count contains no personal data and is kept indefinitely."],
        ["to", "Hosting (3.1)."],
      ],
    },
    {
      h: "3.6 Audience measurement",
      rows: [
        ["what", "We use Vercel Web Analytics. Only the path of the page requested is sent, without anything else, so never an address or street, plus device type, browser and country of origin. Opened detail views and sources are counted as pages of their own, with the identifier of the public matter or public page (e.g. “/blatt/decisions/hamburg-mitte-123” or “/quelle/link/hamburg-de/…”). When you open a link in your browser yourself, we count that too, with the target page only (e.g. “/raus/abgeordnetenwatch-de/hamburg”). No cookies are set. Repeat visits on the same day are recognised by a value computed from the request and discarded after 24 hours."],
        ["why", "Statistical analysis of use to improve the app."],
        ["basis", "Art. 6(1)(f) GDPR. Our legitimate interest lies in improving the service."],
        ["keep", "Only aggregated figures are evaluated. Recognition is only possible within 24 hours."],
        ["to", `${VERCEL}. ${DPF.en}`],
      ],
    },
    {
      h: "3.7 Maps",
      rows: [
        ["what", "On pages with a map (construction sites and development plans), your browser loads map images from CARTO and part of the map program from unpkg.com. These providers receive your IP address and technical details of the request. Without a map, no data are transferred."],
        ["why", "Showing construction sites and plans on a map."],
        ["basis", "Art. 6(1)(f) GDPR. Our legitimate interest lies in a clear spatial presentation."],
        ["keep", "We store no data. The providers process the data under their own responsibility."],
        ["to", "CartoDB Inc. (CARTO), 307 Fifth Avenue, Floor 9, New York, NY 10016, USA; unpkg.com (delivery of open-source software). Data may be transferred to the USA."],
      ],
    },
    {
      h: "3.8 Automatic summaries",
      rows: [
        ["what", "Summaries of motions, decisions and plans are created with an AI service by OpenAI. Only public documents of the city and the parliaments are sent for this."],
        ["why", "Making public matters easy to understand."],
        ["basis", "No personal data of users are processed."],
        ["keep", "Not applicable."],
        ["to", "No user data."],
      ],
    },
    {
      h: "3.9 Contact by email",
      rows: [
        ["what", "If you email us, e.g. via “Feedback and contact” or “Something wrong here?”, we process your email address, your name if given, and the content of your message."],
        ["why", "Handling and answering your enquiry and improving the app."],
        ["basis", "Art. 6(1)(f) GDPR; for enquiries about cooperation Art. 6(1)(b) GDPR."],
        ["keep", "Until your enquiry has been fully dealt with, unless statutory retention obligations apply."],
        ["to", "Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland (Gmail). Data may be transferred to Google LLC in the USA; this is based on the EU-US Data Privacy Framework."],
      ],
    },
  ],
}

const OUTRO: Record<Lang, Block[]> = {
  de: [
    { h: "4. Datensicherheit", p: ["Die Übertragung zwischen Ihrem Gerät und der App erfolgt verschlüsselt (TLS)."] },
    {
      h: "5. Ihre Rechte",
      p: [
        "Sie haben gegenüber uns folgende Rechte hinsichtlich der Sie betreffenden personenbezogenen Daten:",
        "Recht auf Auskunft (Art. 15 DSGVO) · Recht auf Berichtigung (Art. 16 DSGVO) · Recht auf Löschung (Art. 17 DSGVO) · Recht auf Einschränkung der Verarbeitung (Art. 18 DSGVO) · Recht auf Datenübertragbarkeit (Art. 20 DSGVO).",
        "Zur Ausübung Ihrer Rechte genügt eine Nachricht an die oben genannte E-Mail-Adresse.",
      ],
    },
    {
      h: "6. Widerspruchsrecht",
      p: [
        "Soweit wir Daten auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO verarbeiten, haben Sie das Recht, aus Gründen, die sich aus Ihrer besonderen Situation ergeben, jederzeit Widerspruch gegen diese Verarbeitung einzulegen (Art. 21 DSGVO). Wir verarbeiten die Daten dann nicht mehr, es sei denn, wir können zwingende schutzwürdige Gründe nachweisen, die Ihre Interessen überwiegen.",
      ],
    },
    {
      h: "7. Beschwerderecht",
      p: [
        "Sie haben das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO). Für uns zuständig ist: Der Hamburgische Beauftragte für Datenschutz und Informationsfreiheit, Ludwig-Erhard-Straße 22, 20459 Hamburg, mailbox@datenschutz.hamburg.de.",
      ],
    },
    { h: "8. Änderungen", p: ["Wir passen diese Datenschutzerklärung an, wenn sich die App oder die Rechtslage ändert. Es gilt die jeweils hier veröffentlichte Fassung."] },
  ],
  en: [
    { h: "4. Data security", p: ["Data between your device and the app are transmitted encrypted (TLS)."] },
    {
      h: "5. Your rights",
      p: [
        "You have the following rights regarding personal data concerning you:",
        "Right of access (Art. 15 GDPR) · right to rectification (Art. 16 GDPR) · right to erasure (Art. 17 GDPR) · right to restriction of processing (Art. 18 GDPR) · right to data portability (Art. 20 GDPR).",
        "To exercise your rights, a message to the email address above is sufficient.",
      ],
    },
    {
      h: "6. Right to object",
      p: [
        "Where we process data on the basis of Art. 6(1)(f) GDPR, you have the right to object at any time, on grounds relating to your particular situation (Art. 21 GDPR). We will then no longer process the data unless we can demonstrate compelling legitimate grounds that override your interests.",
      ],
    },
    {
      h: "7. Right to lodge a complaint",
      p: [
        "You have the right to lodge a complaint with a data protection supervisory authority (Art. 77 GDPR). The authority responsible for us is: Der Hamburgische Beauftragte für Datenschutz und Informationsfreiheit, Ludwig-Erhard-Straße 22, 20459 Hamburg, mailbox@datenschutz.hamburg.de.",
      ],
    },
    { h: "8. Changes", p: ["We update this privacy policy when the app or the law changes. The version published here applies."] },
  ],
}

export default async function Page() {
  const { m } = await getMessages()
  const imprint = await loadImprint()

  const Section = ({ b }: { b: Block }) => (
    <section className="flex flex-col gap-2">
      <h2 className="mt-4 text-2xl">{b.h}</h2>
      {b.p.map((t) => (
        <p key={t.slice(0, 48)}>{t}</p>
      ))}
    </section>
  )

  const Lang = ({ lang }: { lang: Lang }) => (
    <article lang={lang} className="flex flex-col gap-3">
      <h1 className="text-[2.375rem]">{lang === "de" ? "Datenschutzerklärung" : "Privacy policy"}</h1>
      {lang === "en" ? <p className="text-sm text-muted-foreground">English translation for convenience. The German version is legally binding.</p> : null}

      <section className="flex flex-col gap-2">
        <h2 className="mt-4 text-2xl">{lang === "de" ? "1. Verantwortliche" : "1. Controllers"}</h2>
        <p>{lang === "de" ? "Verantwortlich für die Datenverarbeitung im Sinne von Art. 4 Nr. 7 DSGVO sind:" : "The controllers within the meaning of Art. 4(7) GDPR are:"}</p>
        {imprint ? (
          imprint.providers.map((p) => (
            <p key={p.name}>
              <span className="block font-semibold">{p.name}</span>
              {p.address.map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
            </p>
          ))
        ) : (
          <p className="text-muted-foreground">{lang === "de" ? "Angaben folgen, siehe Impressum." : "Details to follow, see legal notice."}</p>
        )}
        <p>
          {lang === "de" ? "E-Mail" : "Email"}:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-2">
            {CONTACT_EMAIL}
          </a>
        </p>
      </section>

      {INTRO[lang].map((b) => (
        <Section key={b.h} b={b} />
      ))}

      <h2 className="mt-4 text-2xl">{lang === "de" ? "3. Verarbeitungen im Einzelnen" : "3. Processing in detail"}</h2>
      {ACTIVITIES[lang].map((a) => (
        <section key={a.h} className="flex flex-col gap-2">
          <h3 className="mt-2 text-xl">{a.h}</h3>
          <dl className="flex flex-col gap-2">
            {a.rows.map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm font-semibold text-muted-foreground">{LABEL[lang][k as keyof (typeof LABEL)["de"]]}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      {OUTRO[lang].map((b) => (
        <Section key={b.h} b={b} />
      ))}

      <p className="mt-2 text-sm text-muted-foreground">{STAND[lang]}</p>
    </article>
  )

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col gap-4 px-5 py-6 leading-relaxed">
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
