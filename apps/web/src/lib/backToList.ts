/**
 * "Back to all cards" returns to the exact list you left: same tab, same
 * filters, same scroll position, however many cards you stepped through
 * with Previous and Next on the way.
 *
 * Opening a card from the grid remembers the list's place in the browser
 * history. The back link then steps history back to that entry, so the
 * router's own scroll restoration puts the grid where it was. Arriving
 * from outside (a shared link, a search engine) there is nothing to go
 * back to, and the link is an ordinary link to the list.
 */
const KEY = 'frc-list-return'

interface Saved {
  idx: number
  href: string
}

const historyIndex = (): number | undefined => {
  const i = (window.history.state as { __TSR_index?: unknown } | null)?.__TSR_index
  return typeof i === 'number' ? i : undefined
}

export function rememberList(): void {
  const idx = historyIndex()
  if (idx === undefined) return
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ idx, href: location.pathname + location.search } satisfies Saved))
  } catch {
    /* private mode: the link falls back to a plain link */
  }
}

export function savedList(): Saved | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const s = JSON.parse(raw) as Saved
    return typeof s.idx === 'number' && typeof s.href === 'string' ? s : null
  } catch {
    return null
  }
}

/** Steps history back to the remembered list. False when that is not possible. */
export function goBackToList(): boolean {
  const saved = savedList()
  const cur = historyIndex()
  if (!saved || cur === undefined || saved.idx >= cur) return false
  window.history.go(saved.idx - cur)
  return true
}
