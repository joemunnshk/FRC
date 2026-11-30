/**
 * Where a contribution goes.
 *
 * The site is static files on GitHub Pages: there is no server here to catch
 * a form post, so it has to land on someone else's. Paste a Formspree form
 * endpoint below and the whole contribute page switches on — the route, the
 * link in the footer, and the "Something wrong?" line at the foot of every
 * entry. Leave it empty and none of them render, which is the right default:
 * a form that silently drops what people took the trouble to send is worse
 * than no form at all.
 *
 * Formspree takes a plain multipart POST from any origin, which is what lets
 * the form be FRC's own rather than an embedded iframe in someone else's
 * styling. Any service that does the same works here — change this one line.
 */
export const SUBMIT_ENDPOINT: string = ''

/** Whether the contribute route and its entry points are shown at all. */
export const SUBMISSIONS_OPEN = SUBMIT_ENDPOINT !== ''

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
