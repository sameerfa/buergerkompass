// Keeps the look from drifting back (docs/DESIGN.md): the rules a machine can check, on every PR.
//   pnpm test
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

const ROOT = join(import.meta.dirname, "..", "apps", "web")
const files = ["app", "components"].flatMap((d) =>
  readdirSync(join(ROOT, d), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join(d, f))
)

const RULES: { not: RegExp; why: string; except?: RegExp }[] = [
  { not: /(?<![\w-])(?:text|decoration|fill-current|stroke)-primary(?!-foreground)(?![\w-])/, why: "orange is a fill, never a text colour: use text-foreground" },
  { not: /(?<![\w-])rounded-(?:md|lg|xl|2xl|3xl|4xl)(?![\w-])/, why: "corners are square: drop the class" },
  { not: /(?<![\w-])(?:drop-)?shadow(?:-(?:xs|sm|md|lg|xl|2xl))?(?=[\s"'`])/, why: "no shadows: separate with border-b or a field of colour" },
  { not: /(?<![\w-])bg-(?:linear|radial|conic|gradient)-/, why: "no gradients" },
  { not: /(?<![\w-])(?:uppercase|tracking-(?:wide|wider|widest))(?![\w-])/, why: "sentence case, no spaced-out labels" },
  { not: /(?<![\w&-])#[0-9a-fA-F]{6}\b/, why: "colours come from the tokens in globals.css", except: /app\/(?:layout|manifest)\.tsx?$/ },
  { not: /(?<![\w-])(?:bg|text|border|fill|stroke)-(?:red|orange|amber|yellow|green|emerald|teal|blue|indigo|violet|purple|pink|stone|zinc|slate|gray|neutral)-\d/, why: "colours come from the tokens in globals.css" },
]

test("components follow docs/DESIGN.md", () => {
  const found: string[] = []
  for (const f of files) {
    readFileSync(join(ROOT, f), "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (/^\s*(?:\/\/|\*|\/\*)/.test(line)) return
        for (const r of RULES) {
          const hit = r.except?.test(f) ? null : line.match(r.not)
          if (hit) found.push(`apps/web/${f}:${i + 1}  "${hit[0]}"  ${r.why}`)
        }
      })
  }
  assert.deepEqual(found, [], `See docs/DESIGN.md:\n${found.join("\n")}`)
})
