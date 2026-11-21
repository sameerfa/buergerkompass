import "server-only"

import { cookies } from "next/headers"
import type { Lang } from "@workspace/shared-kernel"

import { messagesFor, type Messages } from "./messages"

export const LANG_COOKIE = "lang"

export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get(LANG_COOKIE)?.value
  return value === "en" ? "en" : "de"
}

export async function getMessages(): Promise<{ lang: Lang; m: Messages }> {
  const lang = await getLang()
  return { lang, m: messagesFor(lang) }
}
