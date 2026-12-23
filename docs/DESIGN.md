# Design system

How Bürgerkompass looks and why. Read this before you touch anything people see. `tests/design-system.test.ts`
checks the mechanical rules on every PR; the rest is on you.

## The idea

**A compass and road signs.** The app answers one question: what is going on at my door? So the thing that
matters most is always a big figure (how far, how many days, how much money), and the look comes from the street:
asphalt, white, roadwork orange, condensed sign lettering. It is flat, square and direct.

It must never look like a generic AI-made page again. That means: no cream backgrounds, no serif headlines, no
rounded cards, no icons in pastel boxes, no pills, no shadows, no gradients.

It must also never look like a party. Red, green, blue, yellow, black-and-gold and purple all belong to someone in
Hamburg. Orange belongs to nobody in this app. Parties never get their colour, a bar or a rank; they get a figure.

## Colour

Defined once in `packages/ui/src/styles/globals.css`, light and dark. Use the Tailwind token, never a hex value.

- `background`, `card`, `foreground`, `muted-foreground`, `border`: cool greys, white, near-black.
- `asphalt` (with `asphalt-foreground`, `-muted`, `-line`): the dark field. Same in both modes. For "around you":
  home header with the compass, start screen, quiz, "what it means for you" in the sheet.
- `primary`: roadwork orange, `#ff6b1a`. Only as a **fill with dark text on it** (`text-primary-foreground`).
  Never as a text or link colour: it has 2.9:1 on white. It means "this one" or "act now": the needle and its place,
  the first deadline, the open budget block, the one main button, a "new" mark. If a screen has three orange things, two are wrong.
- `stack-1` … `stack-5`: only for the blocks on Steuergeld.
- `stage-*-dot`: only for map markers. Planned is a square, so colour is never the only signal.

## Type

Barlow for text (`font-sans`), Barlow Condensed 600 for headings, figures, chips and tabs (`font-heading`).
Files are in `apps/web/app/fonts`, loaded with `next/font/local`.

- Screen title 38 px (`text-[2.375rem]`, from `ScreenHeader`), section title 26 px (`text-[1.65rem]`).
- Lead figure 27 px, days left 56 px. Figures use `tabular-nums`.
- Row title 17 px semibold, line under it 15 px, body 16 to 17 px. Nothing under 14 px.
- People read this app through their browser's translation. "18. Dez." turns into "December 18th", a tab label into two lines.
  So: no fixed widths or heights around text, let it wrap (`min-w-0`, `wrap-anywhere`), a figure and its unit in separate
  block elements, `translate="no"` on figures, party and street names.
- German words are long: titles get `hyphens-auto`, headings `text-balance`.
- Sentence case. No all-caps labels, no letter-spacing.

## Shape and space

- Corners are square (`--radius` is 2 px, for controls). `rounded-full` only for real circles: map markers, timeline dots.
- No shadows. Things are separated by a hairline (`border-b`) or by a full-width field of colour, not by a box.
- Page padding is 20 px (`px-5`). Rows, fields and chip rows run to the screen edge with `-mx-5` and pad themselves with `px-5`.
- 36 px between sections (`gap-9`), 12 px inside one (`gap-3`).
- Everything you tap is at least 44 px high (`min-h-11`).

## Building blocks

Use these before you write anything new. All in `apps/web/components`.

- `ScreenHeader`: top of every screen. `field="asphalt"` only when the compass is in it (without one it is just a black bar),
  `field="orange"` for what you can act on, else plain. The profile button takes its colour from the field by itself.
- `ListRow`, `ListRows`, `MoreRows`, `InfiniteRows`: every list. The lead figure on the left comes from `lib/lead.ts`:
  distance, amount, party or date. What the figure says is not repeated in the line below. Above the title: the topic, always icon plus word. No chevron.
- `Section`: a titled block; longer explanations go in `hint`.
- `DaysLeft`: anything with a deadline. Its title opens the details, like every row. Lists of these are sorted with `soonestFirst` (`lib/days-left.ts`).
- `Compass`: the one drawing of our own. Direction and distance are real, and worked out on the phone. Papers appear only if their
  title names the street. Don't use it as decoration
  (the start screen shows it without an address, on purpose).
- `BudgetStack`: block height is the share of the money. Orange is the open block, or the biggest while none is open.
- Anything that unfolds shows it with an icon (plus and minus, or a turning chevron), whatever it contains.
- `TEXT_LINK`, `CHIP`, `CHIP_ROW` in `chip.ts`: underlined text actions and filter chips.
- `StatusBadge`: rare. `tone="act"` only for something new.
- `InstallBar`: the only thing that may sit above the tab bar, and only after a moment. It can be closed, and closing counts:
  asked once more after a month, then never. Don't add a second bar, popup or banner; if something new needs one, they share this place.
- `MapGuard`: around every map. Without WebGL a map throws; the screen has to survive that.
- Buttons, inputs, drawer, menus: the shadcn components in `packages/ui`, styled by the tokens. Don't handwrite controls.
  One filled button per view; everything else is `outline` or a text link.

## Icons and topics

Icons are part of the look, the repo owner wants them. One line icon (lucide) per topic, from `item-icon.tsx`: the same
subject has the same icon on the compass, in rows, chips, the topic grid on home and the sheet. Next to an icon there is
always its word (on the compass: the place). Icons are drawn in the text colour, straight on the ground: no tile, no pastel box,
no colour per topic. Also with icons: the tabs, facts in the sheet, the big links on Verstehen, the contact list.
Don't remove icons or topics to make a screen calmer.

Items without a topic can name their own icon (`ListItem.icon`, drawn by `NAMED_ICON`); in a hand-written list every entry has one.

## Detail page

Agreed with the repo owner on 23.12.2026. What a reader wants to know decides the page, not the official paper type:
a "Mitteilungsvorlage" can be a citizen's request, a traffic order or a report. `lib/page-type.ts` picks the type,
`lib/stand.ts` builds the steps, `tests/detail-page.test.ts` holds both to the rules below.

| Type | The question it answers | Steps, always in this order |
|---|---|---|
| Entscheidung | Does someone want something, and will it happen? | Gefordert, Beraten, Entschieden, Umgesetzt |
| Anliegen von Bürgern | What is the request, what came of it? | Eingereicht, Beraten, Antwort |
| Bebauungsplan | What may be built, can I have a say? | In Planung, Ausgelegt, Plan gilt |
| Baustelle | Where can't I get through, for how long? | none, the days left |
| Frage & Antwort | What was asked, what came out? | none, finished with the answer |
| Neue Regel vor Ort | What applies from now on? | none |
| Bericht | What are the main points? | none |

- The order of the steps never changes. A step that was skipped is left out, never ticked. A step counts as reached only
  when a document backs it. An authority's reply is a reply ("Rückmeldung"), not proof that something was done.
- On top of a decision stands where it stands ("Noch kein Ergebnis bekannt", "Beschlossen", "Abgelehnt"), on all others the type's name.
- Without a published result we never say "not decided yet": minutes appear weeks after a meeting and some results are unclear.
  We say that none is known.
- When the committee closed a citizens' request ("zurückgezogen / erledigt"), "Abgeschlossen" takes the place of an open "Antwort".
  Turned down, withdrawn or closed is over: no "Beobachten", unless it is discussed again or someone already follows it and wants to stop.
- The date is the last thing that happened: "zuletzt am …".
- "Wo steht es?" and the sources are one block. Folded: a bar and a sentence. Open: ticked circles from top to bottom, the date
  on the right, each paper opens its source. The state is shown nowhere else on the page.
- Headings are fixed per type ("Was ist das Anliegen?"), never written for one case.
- "Was heißt das für dich?" only when there is something concrete to say. No "nothing changes for you", no grey filler.
- At the bottom: "Frage stellen" and, only while something can still happen, "Beobachten". On a citizens' request
  "Eigenes Anliegen einreichen" comes first. The file number is only in the prepared message and in "Alle Details".
- Committee line-ups are council housekeeping and appear in no list.

## Order and words

- Our own details come first, other sites second: a title always opens the details in the app, a link out has its own
  words, an arrow, and comes last. People should know what something is before they leave.
- Decisions lead with what came out ("Gesetz beschlossen"), then the title. Who voted how is one tap further.
- Say "Bebauungsplan", not just "Plan", when every item is one.
- Sort by what matters to the reader: nearest first, soonest deadline first, their own share before the city's total.
- Titles in plain words, never only a file number or plan code when there is a plain title.
- All text lives in `lib/messages.ts`, German and English, du-form, short.

## Accessibility

- Text contrast at least 4.5:1, controls 3:1. Check both modes.
- Colour is never the only signal.
- Visible focus: `focus-visible:ring-[3px]`, inside full-width rows with `ring-inset`.
- Motion only explains something (the needle turning) and stops with `prefers-reduced-motion`.

## Before you open a PR

Look at the screen at 320, 390 and 1280 px wide, in light and dark, in German and English, with an address and with
only a Bezirk picked, and once with the browser translating the page. If you change a rule here, change this file in the same PR and say why.
