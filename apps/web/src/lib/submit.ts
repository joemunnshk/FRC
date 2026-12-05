/**
 * Where a contribution goes.
 *
 * The site is static files on GitHub Pages: there is no server here to catch
 * a form post, so it has to land on someone else's. Two ways are wired up and
 * the first one that is filled in wins.
 *
 *   TALLY_FORM_ID   — the chosen route. Tally takes photo uploads on its free
 *                     plan, which matters more here than anything else: a
 *                     correction with the card in someone's hand settles an
 *                     entry, a correction without one starts an argument. The
 *                     cost is that Tally can only be embedded, so the fields
 *                     wear Tally's styling inside FRC's page rather than FRC's.
 *
 *   SUBMIT_ENDPOINT — a plain form POST (Formspree, and anything that accepts
 *                     the same multipart body). This renders FRC's own form,
 *                     the one in ContributePage. Kept wired in case the embed
 *                     is swapped later for an email-backed form.
 *
 * With both empty the contribute route, the footer link, the line at the foot
 * of every entry and the sitemap entry all stay hidden. That is the right
 * default: a form that silently drops what people took the trouble to send is
 * worse than no form at all.
 */

/** Tally form id — the part after tally.so/r/ in the form's own URL. */
export const TALLY_FORM_ID: string = 'EqWoXN'

/** A plain POST endpoint, used only when there is no Tally id. */
export const SUBMIT_ENDPOINT: string = ''

export type SubmitMode = 'off' | 'tally' | 'post'

export const SUBMIT_MODE: SubmitMode = TALLY_FORM_ID ? 'tally' : SUBMIT_ENDPOINT ? 'post' : 'off'

/** Whether the contribute route and its entry points are shown at all. */
export const SUBMISSIONS_OPEN = SUBMIT_MODE !== 'off'

/**
 * The embed URL, with the entry being argued about carried across.
 *
 * Tally fills a hidden field from a query parameter of the same name, so the
 * form needs hidden fields named exactly: card, entry, kind, page. Anything
 * it does not recognise is ignored, so a missing one costs only the context.
 */
export function tallyEmbedUrl(params: Record<string, string | undefined>): string {
  const qs = new URLSearchParams({
    alignLeft: '1',
    hideTitle: '1',
    /* No transparentBackground. The form's own text is dark, set in Tally,
       and seen through to this page's near-black it was close to invisible:
       every question label was dark grey on black. On its own white panel it
       reads. */
    dynamicHeight: '1',
  })
  for (const [key, value] of Object.entries(params)) {
    if (value) qs.set(key, value)
  }
  return `https://tally.so/embed/${TALLY_FORM_ID}?${qs.toString()}`
}

/** The kinds of thing a visitor can send. */
export const SUBMIT_KINDS = [
  {
    id: 'correction',
    label: 'Something is wrong',
    blurb: 'A date, a card number, a price, a photograph, a claim about which came first.',
  },
  {
    id: 'missing',
    label: 'A card is missing',
    blurb: 'An entry here names the wrong card, or names no card when one exists.',
  },
  {
    id: 'request',
    label: 'Add a character',
    blurb: 'A character or a franchise that should be indexed and is not.',
  },
  {
    id: 'photo',
    label: 'I have the card',
    blurb: 'You own a copy and can photograph it, or you know where a scan lives.',
  },
] as const

export type SubmitKind = (typeof SUBMIT_KINDS)[number]['id']

/** Evidence is the whole point, so these three kinds will not send without it. */
export const NEEDS_EVIDENCE: readonly SubmitKind[] = ['correction', 'missing', 'request']
