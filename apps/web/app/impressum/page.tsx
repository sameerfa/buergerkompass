import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { getMessages } from "@/lib/i18n"
import { IMPRINT, imprintComplete } from "@/lib/imprint"

/**
 * Impressum in German (legally binding) and English, one under the other, whatever the app language.
 * The provider's details live in lib/imprint.ts.
 */
export default async function Page() {
  const { m } = await getMessages()
  const done = imprintComplete()
  const editor = IMPRINT.editor.name ? IMPRINT.editor : { name: IMPRINT.name, address: IMPRINT.address }
  const Lines = ({ lines }: { lines: string[] }) => (
    <>
      {lines.map((l) => (
        <span key={l} className="block">
          {l}
        </span>
      ))}
    </>
  )
  const Provider = () =>
    done ? (
      <p>
        <span className="block font-semibold">{IMPRINT.name}</span>
        <Lines lines={IMPRINT.address} />
      </p>
    ) : (
      <p className="rounded-xl border border-dashed p-3 text-muted-foreground">
        Angaben folgen. / Details to follow.
      </p>
    )
  const Contact = ({ mail, phone }: { mail: string; phone: string }) => (
    <p>
      <span className="block">
        {mail}: <a href={`mailto:${IMPRINT.email}`} className="underline underline-offset-2">{IMPRINT.email}</a>
      </span>
      {IMPRINT.phone ? (
        <span className="block">
          {phone}: <a href={`tel:${IMPRINT.phone.replace(/\s/g, "")}`} className="underline underline-offset-2">{IMPRINT.phone}</a>
        </span>
      ) : null}
    </p>
  )

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col gap-4 px-4 py-6 text-[15px] leading-relaxed">
      <Button asChild variant="outline" className="min-h-11 self-start">
        <Link href="/">
          <ArrowLeft aria-hidden />
          {m.back}
        </Link>
      </Button>

      <article lang="de" className="flex flex-col gap-3">
        <h1 className="text-2xl">Impressum</h1>
        <h2 className="mt-2 text-lg">Angaben gemäß § 5 DDG</h2>
        <Provider />
        <h2 className="mt-2 text-lg">Kontakt</h2>
        <Contact mail="E-Mail" phone="Telefon" />
        <h2 className="mt-2 text-lg">Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
        {done ? (
          <p>
            <span className="block">{editor.name}</span>
            <Lines lines={editor.address} />
          </p>
        ) : (
          <p className="text-muted-foreground">Angaben folgen.</p>
        )}
        <h2 className="mt-2 text-lg">Über die Inhalte</h2>
        <p>
          Der Bürgerkompass ist ein unabhängiges, nicht kommerzielles Projekt in der Testphase. Er ist kein Angebot der Freien und Hansestadt Hamburg und
          keiner Partei. Die Inhalte stammen aus öffentlichen Quellen, etwa der Bürgerschaft, den Bezirksversammlungen und den offenen Daten der Stadt.
          Jede Angabe nennt ihre Quelle. Rechtlich verbindlich ist immer das Original.
        </p>
        <p>
          Kurzfassungen, die als „automatisch zusammengefasst“ markiert sind, schreibt eine KI aus den Originaltexten. Sie können Fehler enthalten.
          Wenn dir einer auffällt, schreib uns bitte.
        </p>
        <h2 className="mt-2 text-lg">Haftung für Links</h2>
        <p>
          Wir verlinken auf Seiten Dritter, auf deren Inhalte wir keinen Einfluss haben. Für sie ist der jeweilige Anbieter verantwortlich. Wird uns
          ein rechtswidriger Inhalt bekannt, entfernen wir den Link.
        </p>
        <h2 className="mt-2 text-lg">{m.statsTitle}</h2>
        <p>
          Wir nutzen Vercel Web Analytics, um zu zählen, wie viele Menschen die App nutzen und welche Seiten sie aufrufen. Dabei werden keine Cookies
          gesetzt und keine Adresse, Straße oder IP-Adresse gespeichert.
        </p>
      </article>

      <hr className="my-4" />

      <article lang="en" className="flex flex-col gap-3">
        <h1 className="text-2xl">Legal notice</h1>
        <p className="text-sm text-muted-foreground">English translation for convenience. The German version is legally binding.</p>
        <h2 className="mt-2 text-lg">Information pursuant to § 5 DDG</h2>
        <Provider />
        <h2 className="mt-2 text-lg">Contact</h2>
        <Contact mail="Email" phone="Phone" />
        <h2 className="mt-2 text-lg">Responsible for content pursuant to § 18 (2) MStV</h2>
        {done ? (
          <p>
            <span className="block">{editor.name}</span>
            <Lines lines={editor.address} />
          </p>
        ) : (
          <p className="text-muted-foreground">Details to follow.</p>
        )}
        <h2 className="mt-2 text-lg">About the content</h2>
        <p>
          Bürgerkompass is an independent, non-commercial project in its test phase. It is not a service of the Free and Hanseatic City of Hamburg or of
          any party. The content comes from public sources such as the Hamburg Parliament, the district councils and the city’s open data. Every item
          names its source. The original is always the legally binding version.
        </p>
        <p>
          Summaries marked “automatically summarised” are written by AI from the original texts. They may contain errors. If you spot one, please
          write to us.
        </p>
        <h2 className="mt-2 text-lg">Liability for links</h2>
        <p>
          We link to third-party pages whose content we do not control; their providers are responsible for it. If we learn of unlawful content, we
          remove the link.
        </p>
        <h2 className="mt-2 text-lg">Statistics</h2>
        <p>
          We use Vercel Web Analytics to count how many people use the app and which pages they open. No cookies are set and no address, street or IP
          address is stored.
        </p>
      </article>
    </main>
  )
}
