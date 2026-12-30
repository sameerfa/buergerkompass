import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { getMessages } from "@/lib/i18n"
import { CONTACT_EMAIL } from "@/lib/contact"
import { loadImprint } from "@/lib/server/imprint"

/**
 * Impressum in German (legally binding) and English, one under the other, whatever the app language.
 * The provider's details live in the database (ops.imprint).
 */
export default async function Page() {
  const { m } = await getMessages()
  const imprint = await loadImprint()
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
    imprint ? (
      <>
        {imprint.providers.map((p) => (
          <p key={p.name}>
            <span className="block font-semibold">{p.name}</span>
            <Lines lines={p.address} />
          </p>
        ))}
      </>
    ) : (
      <p className="border border-dashed p-3 text-muted-foreground">
        Angaben folgen. / Details to follow.
      </p>
    )
  const Editors = ({ lang, missing }: { lang: "de" | "en"; missing: string }) =>
    imprint?.editors.length ? (
      <>
        {imprint.editors.map((e) => (
          <p key={e.name}>
            <span className="block font-semibold">{e.name}</span>
            <Lines lines={e.address} />
            {imprint.editors.length > 1 && e.part ? (
              <span className="block text-sm text-muted-foreground">
                {lang === "de" ? "zuständig für" : "responsible for"}: {e.part[lang]}
              </span>
            ) : null}
          </p>
        ))}
      </>
    ) : (
      <p className="text-muted-foreground">{missing}</p>
    )
  const Contact = ({ mail, phone }: { mail: string; phone: string }) => (
    <p>
      <span className="block">
        {mail}: <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-2">{CONTACT_EMAIL}</a>
      </span>
      {imprint?.phone ? (
        <span className="block">
          {phone}: <a href={`tel:${imprint.phone.replace(/\s/g, "")}`} className="underline underline-offset-2">{imprint.phone}</a>
        </span>
      ) : null}
    </p>
  )

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col gap-4 px-5 py-6 leading-relaxed">
      <Button asChild variant="outline" className="min-h-11 self-start">
        <Link href="/">
          <ArrowLeft aria-hidden />
          {m.back}
        </Link>
      </Button>

      <article lang="de" className="flex flex-col gap-3">
        <h1 className="text-[2.375rem]">Impressum</h1>
        <h2 className="mt-4 text-2xl">Angaben gemäß § 5 DDG</h2>
        <Provider />
        <h2 className="mt-4 text-2xl">Kontakt</h2>
        <Contact mail="E-Mail" phone="Telefon" />
        <h2 className="mt-4 text-2xl">Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
        <Editors lang="de" missing="Angaben folgen." />
        <h2 className="mt-4 text-2xl">Über die Inhalte</h2>
        <p>
          Der Bürgerkompass ist ein unabhängiges, nicht kommerzielles Projekt in der Testphase. Er ist kein Angebot der Freien und Hansestadt Hamburg und
          keiner Partei. Die Inhalte stammen aus öffentlichen Quellen, etwa der Bürgerschaft, den Bezirksversammlungen und den offenen Daten der Stadt.
          Jede Angabe nennt ihre Quelle. Rechtlich verbindlich ist immer das Original.
        </p>
        <p>
          Kurzfassungen, die als „automatisch zusammengefasst“ markiert sind, schreibt eine KI aus den Originaltexten. Sie können Fehler enthalten.
          Wenn dir einer auffällt, schreib uns bitte.
        </p>
        <h2 className="mt-4 text-2xl">Haftung für Links</h2>
        <p>
          Wir verlinken auf Seiten Dritter, auf deren Inhalte wir keinen Einfluss haben. Für sie ist der jeweilige Anbieter verantwortlich. Wird uns
          ein rechtswidriger Inhalt bekannt, entfernen wir den Link.
        </p>
        <h2 className="mt-4 text-2xl">Datenschutz</h2>
        <p>
          Was die App mit Daten macht, steht in der{" "}
          <Link href="/datenschutz" className="underline underline-offset-2">
            Datenschutzerklärung
          </Link>
          .
        </p>
      </article>

      <hr className="my-4" />

      <article lang="en" className="flex flex-col gap-3">
        <h1 className="text-[2.375rem]">Legal notice</h1>
        <p className="text-sm text-muted-foreground">English translation for convenience. The German version is legally binding.</p>
        <h2 className="mt-4 text-2xl">Information pursuant to § 5 DDG</h2>
        <Provider />
        <h2 className="mt-4 text-2xl">Contact</h2>
        <Contact mail="Email" phone="Phone" />
        <h2 className="mt-4 text-2xl">Responsible for content pursuant to § 18 (2) MStV</h2>
        <Editors lang="en" missing="Details to follow." />
        <h2 className="mt-4 text-2xl">About the content</h2>
        <p>
          Bürgerkompass is an independent, non-commercial project in its test phase. It is not a service of the Free and Hanseatic City of Hamburg or of
          any party. The content comes from public sources such as the Hamburg Parliament, the district councils and the city’s open data. Every item
          names its source. The original is always the legally binding version.
        </p>
        <p>
          Summaries marked “automatically summarised” are written by AI from the original texts. They may contain errors. If you spot one, please
          write to us.
        </p>
        <h2 className="mt-4 text-2xl">Liability for links</h2>
        <p>
          We link to third-party pages whose content we do not control; their providers are responsible for it. If we learn of unlawful content, we
          remove the link.
        </p>
        <h2 className="mt-4 text-2xl">Privacy</h2>
        <p>
          What the app does with data is described in the{" "}
          <Link href="/datenschutz" className="underline underline-offset-2">
            privacy policy
          </Link>
          .
        </p>
      </article>
    </main>
  )
}
