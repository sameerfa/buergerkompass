---
name: change-ai-texts
description: Use when changing anything that decides what the AI writes in the app - prompts, models or fields in packages/drafts, the checks in checks.ts, or the test sets in draft-eval.ts.
---

# Change AI texts

Drafts go live without review, so a prompt change starts reaching residents within a day of the merge. Matters are redone 48 a night, so a big backlog takes several nights.

## 1. Read first

- `docs/projekt/redaktionsleitfaden.md`: what the texts must do. Its index says which parts are not built yet.
- `docs/threat-model.md`: what may never go into a prompt.

If the change goes against the guide, stop and ask the repo owner. The guide changes first, then the prompt.

## 2. Find real cases

Find at least three stored papers the change is about, one where the wording means the opposite of what it seems. Don't make them up. Can't reach the data? Say so in the PR.

## 3. Prefer a check over a prompt rule

If code can test the rule, add it to `packages/drafts/src/checks.ts` with a test in `tests/matter-drafts.test.ts` that fails without it. A prompt rule alone is a wish.

`checkMatter` only sees the German text, and only `draftMatter` and `draftDecision` use it.

## 4. Make old texts update

| Function | How old texts are redone |
|---|---|
| `draftMatter` | Raise `MATTER_DRAFT_VERSION` |
| `draftDecision` | Raise `DECISION_DRAFT_VERSION` |
| `draftPaper` | Raise `PAPER_DRAFT_VERSION` |
| `draftPlan` | Raise `PLAN_DRAFT_VERSION`. Takes up to 30 days: a plan is only looked at again when its page is due |
| `draftProject` | No version. Redone only when the source text changes |
| `draftKind` | No version. Written once per paper type |
| `draftSourceSummary` | No version. Redone when the page is read again after a week |

Changed a check in `checks.ts`? Raise `MATTER_DRAFT_VERSION` and `DECISION_DRAFT_VERSION` too.

Raising a version writes texts again and costs money. Say roughly how many in the PR. Texts marked `reviewed` stay as they are.

## 5. Run the test set

Only matters and Bürgerschaft decisions have one: `/api/eval/drafts` and `/api/eval/buergerschaft`.

- Open it on the PR's preview, not in production. It needs `OPENAI_API_KEY` there; `hasKey` in the answer shows whether it was set.
- The result is stored per version, and all previews share one database. Changed the prompt again? Raise the version again, or you see the old result.
- Compare `passed` and `misses` with the previous version. Never loosen an expectation to make it pass.

## 6. In the PR

- One example before and after, in German and English.
- Test-set result, old and new.
- Which real papers you checked, and what you could not check.
