# Turning the corrections form on

Everything on the site side is built. One value is missing: the Tally form id.

## 1. Make the form at tally.so

Create a form called **Send a correction**. Add these fields, in this order.
The names in `code` matter — Tally fills a hidden field from a URL parameter
of the same name, and the site sends those four.

| Field | Type | Notes |
|---|---|---|
| `kind` | Hidden | correction / missing / request / photo |
| `card` | Hidden | the entry's id, e.g. `pikachu-corocoro-1996` |
| `entry` | Hidden | readable version, e.g. `Pikachu — Pokémon (1996)` |
| `page` | Hidden | the page they came from |
| What is this about? | Multiple choice | Something is wrong · A card is missing · Add a character · I have the card |
| Which entry | Short answer | leave blank — `entry` fills it |
| Character | Short answer | only needed for "Add a character" |
| Franchise | Short answer | same |
| What is wrong / what you know | Long answer | **required** |
| What it should say | Long answer | |
| Evidence — links | Long answer | **required**. One per line |
| Photograph | File upload | images + PDF. Front and back if they have both |
| Name or handle | Short answer | how they want crediting |
| Email | Email | optional, only to come back to them |

Two things worth setting while you are in there:

- **Required on evidence.** It is the only rule that makes the form worth
  having. A claim with nothing behind it costs you more time than it saves.
- **Email on submit**, to whichever address you actually read.

Optionally use Tally's conditional logic so Character and Franchise only
appear when "Add a character" is picked. Not essential — the site already
tells people which fields matter.

## 2. Paste the id

The form's URL is `https://tally.so/r/XXXXXX`. Take the `XXXXXX`:

```
apps/web/src/lib/submit.ts

export const TALLY_FORM_ID: string = 'XXXXXX'
```

That one line switches on:

- the `/contribute` route
- **Send a correction** in the site footer
- **Something here wrong? Send a correction →** at the foot of every entry,
  which opens the form with that card already filled in
- the page's entry in the sitemap

Then `npm run build:web`, commit, push.

## If you want email instead later

`SUBMIT_ENDPOINT` in the same file takes a Formspree-style endpoint and
renders FRC's own form — the one already written in
`apps/web/src/routes/contribute.tsx`, in FRC's styling rather than Tally's.
Set that and clear `TALLY_FORM_ID` and the page swaps over. Nothing else
changes.
