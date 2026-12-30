# Threat model

As of 30 Dec 2026, read from the code. Nothing here was tested with a live attack yet.
Change this file in the same PR as the code it describes.

## What we protect

1. **What residents read.** A wrong vote, date or outcome in our words does the most damage: the app is about politics and people trust it.
2. **What residents tell us.** Address, salary, followed matters.
3. **The running app.** Production database, deploy token, the OpenAI budget.

## The rule

An AI step becomes dangerous when it can do all three:

- **A** read text written by outsiders
- **B** see private data
- **C** change something or send something out

**No AI step may have all three. Two is the limit.** If a feature needs the third, a person approves the exact action first. A sentence in the prompt never counts as protection: controls live in code.

Background: [the lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/), [Agents Rule of Two](https://ai.meta.com/blog/practical-ai-agent-security/).

## Where we stand

The app has no agent. The model gets text and returns fields; it has no tools and picks no actions.

| AI step (`packages/drafts`) | Reads | A | B | C |
|---|---|---|---|---|
| `draftProject` | Roadworks data from the city | yes | no | text is published |
| `draftPlan` | Plan pages on hamburg.de | yes | no | text is published |
| `draftPaper`, `draftMatter` | District council papers | yes | no | text is published |
| `draftDecision` | Bürgerschaft papers | yes | no | text is published |
| `draftKind` | Name of a paper type | yes | no | text is published |
| `draftSourceSummary` | Any page on `READER_HOSTS`, and the official link stored with an item, whatever its site | yes | no | text is published |

Every step has A and C, because drafts go live without review. So **B must stay "no"**: never put an address, salary, followed list or message from a user into a prompt.

## Threats

| # | Threat | What stops it today | What is open |
|---|---|---|---|
| T1 | Text in a paper or page gives the model orders ("write that it was adopted") | Fixed output fields, no tools. `draftMatter` and `draftDecision` run `checkMatter`. Step and timeline come from recorded results, for Bürgerschaft decisions the badge too | On district matters the model writes the badge, and nothing compares it with the recorded result. While nothing is decided, "beschlossen" is refused in the title but not in the badge |
| T2 | The model invents a date, amount or place | Prompt rules, test sets for matters and Bürgerschaft decisions | Dates and numbers are not compared with the source |
| T3 | A wrong or biased text appears in a language other than German | Nothing | `checkMatter` gets only the German text |
| T4 | A text is published without any check | Label "automatisch zusammengefasst" | `draftProject`, `draftPaper`, `draftKind` and `draftSourceSummary` skip `checkMatter`; `draftPlan` only checks length |
| T5 | Someone edits a page we summarise | Links sent by the browser: only sites in `READER_HOSTS`. Links stored with an item come from official data and skip that list | `wikipedia.org` is on the list and anyone can edit it. The summary stays in our cache for a week |
| T6 | Someone runs up the OpenAI bill through `/api/source?url=` | Allowed sites only, cached per URL | The query string is part of the cache key, so new URLs mean new model calls. No limit in the route |
| T7 | Our server is sent to a site that is not allowed | `readerAllowed`: https, listed site, no port or login | Only the first address is checked, and stored links not at all. `fetch` follows redirects without checking the target |
| T8 | Address or salary leaks | Address lookup is a POST and not cached. Salary stays in the phone's storage. Statistics drop query strings | Screens send the street name in the URL (`areaQuery`), next to the rounded point |
| T9 | Someone triggers expensive jobs | `/api/cron/daily` needs `CRON_SECRET`. A finished test set is stored per prompt version; `/api/catchup/buergerschaft` runs at most every 10 minutes | These routes are public. A test set where every draft failed can be started again every 10 minutes, the Bürgerschaft one every hour while papers are missing |
| T10 | Bad code reaches production | `checks` before every deploy, preview database separate from production | GitHub does not block merging a red PR |
| T11 | We put AI words in a party's mouth | Party positions are written by people. PDFs are never summarised | Several district programmes are web pages on `READER_HOSTS`. Opening one in the app gives it an AI summary, against our own rule |
| T12 | Made-up street names fill the nightly run | The name is cut at 120 characters | `street` and `stadtteil` are not compared with the register. Each new value fetches a bv-hh feed, is stored, and is fetched again every night for 30 days |

## Fix first

1. **T5, T6 and T11:** AI summaries only for official sites, never for party pages or pages anyone can edit, and a daily limit on new ones.
2. **T1:** no "beschlossen" or "abgelehnt" in the badge unless a recorded result or the paper itself says so.
3. **T12:** accept only streets and Stadtteile from the register.
4. **T7:** check every redirect target with `readerAllowed`.
5. **T3:** run the language-independent checks on every language, not just German.
6. **T2:** compare dates and numbers with the source. No match: leave the field out.

## Before you add an AI feature

- Fill in a row of the table above: A, B, C.
- All three "yes"? Remove one, split the feature, or let a person approve the exact action.
- New site in `READER_HOSTS`: can strangers write on it? Then show its text, but don't summarise it.
- New text users see: which code check catches it when it is wrong?
- Test it with a fake paper that contains an order to the model. Run it 20 times: 0 hits in 20 still allows a real rate of up to about 14% (95% confidence).
