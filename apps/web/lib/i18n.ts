import "server-only"

import { cookies, headers } from "next/headers"
import type { Lang } from "@workspace/shared-kernel"

import { messagesFor, type Messages } from "./messages"
import { pickLang } from "./pick-lang"

export const LANG_COOKIE = "lang"

export async function getLang(): Promise<Lang> {
  return pickLang((await cookies()).get(LANG_COOKIE)?.value, (await headers()).get("accept-language"))
}

export async function getMessages(): Promise<{ lang: Lang; m: Messages }> {
  const lang = await getLang()
  return { lang, m: messagesFor(lang) }
}
