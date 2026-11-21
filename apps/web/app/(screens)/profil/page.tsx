import Link from "next/link"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { LanguageSwitch } from "@/components/language-switch"
import { getMessages } from "@/lib/i18n"

export default async function Page() {
  const { lang, m } = await getMessages()

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-lg font-bold">{m.profileTitle}</h1>
        <p className="text-sm text-muted-foreground">{m.profileSub}</p>
      </div>

      <Card>
        <CardHeader>
          <CardDescription>{m.addressLabel}</CardDescription>
          <CardTitle>{m.addressMissing}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">{m.addressSoon}</CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{m.language}</CardTitle>
        </CardHeader>
        <CardContent>
          <LanguageSwitch lang={lang} label={m.language} />
        </CardContent>
      </Card>

      <Button asChild variant="link" className="min-h-11 self-start px-0 underline">
        <Link href="/impressum">{m.impressum}</Link>
      </Button>
    </div>
  )
}
