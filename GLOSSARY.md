# Glossary

One word per thing, in code, docs and PRs. What residents read follows `docs/projekt/redaktionsleitfaden.md`, not this file.

## The app

| Word | Means | Don't mix up with |
|---|---|---|
| **Matter** (Vorgang) | Everything about one issue: motion, recommendation, decision, replies. Table `decisions.matters` | Paper: one document inside a matter |
| **Paper** (Drucksache) | One official document. Districts: `decisions.papers`, Bürgerschaft: `parliament.papers` | Matter |
| **Lead paper** | The paper a matter is stored under | The newest paper, which decides what is true now |
| **Step** | Where a matter stands: `fragen`, `gefordert`, `beratung`, `entschieden`, `umsetzung`, `fertig` | Stage |
| **Stage** | Where a building project stands: `planned`, `underway`, `done` | Step |
| **Phase** | The step a timeline entry belongs to on the detail page (`apps/web/lib/phase.ts`) | Step, which is for the whole matter |
| **Scope** | How far a screen looks: `bezirk` or `city`. On a single item also `near`: close to the address | Area key |
| **Area key** | An official area an address lies in, such as Bezirk or Wahlkreis | The rounded point (about 100 m) |
| **Stand** | Two uses: when a source was last read (`standOf`), and where a matter stands (`apps/web/lib/stand.ts`). Say which one you mean | Date of the last event ("zuletzt am …") |
| **Sheet** | The detail view that slides up from the bottom | Screen |

## AI texts

| Word | Means |
|---|---|
| **Draft** | A text the model wrote. Live at once, labelled "automatisch zusammengefasst" |
| **Reviewed** | A person approved the text. The nightly run leaves it alone |
| **Checks** | Automatic style rules in `packages/drafts/src/checks.ts`. They don't prove a text is true |
| **Test set** | Real cases with expected results, run once per prompt version. Not the same as `pnpm test` |
| **Draft version** | Number of a prompt. A higher number means older texts are written again |
| **Dropped** | Fields left out because they kept failing the checks |

## Hamburg politics

| Word | Means | Careful |
|---|---|---|
| **Bezirk** | One of Hamburg's seven districts | Not a municipality of its own |
| **Bezirksversammlung** | The elected district council | The Bezirksamt is the office that carries things out |
| **Hauptausschuss** | Often decides in place of the Bezirksversammlung | Never shown to residents: write "Bezirksversammlung" or "der Bezirk" |
| **Bürgerschaft** | Hamburg's state parliament | The Senat is the government |
| **Ersuchen** | The Bürgerschaft asks the Senat for something | A request, not a law |
| **Petitum** | The part of a paper that is voted on | The reasons before it |
| **Überwiesen** | Sent to a committee | Nothing is decided yet. Exception: "beschlossen / überwiesen" means it passed |
| **Zur Kenntnis genommen** | Noted | There was no vote |
| **Stellungnahme** | An authority's answer | "Sees no need" is not "abgelehnt" unless the paper says so |

Who decides what: `docs/projekt/wer-entscheidet-was.md`.
