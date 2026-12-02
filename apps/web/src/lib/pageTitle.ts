import { useEffect } from 'react'

/**
 * Page titles for client-side navigation.
 *
 * Every page ships a prerendered <title> written by scripts/prerender.mjs,
 * and that is what a crawler, a link preview and a cold load read. But once
 * the app took over, nothing updated document.title again: moving from a card
 * to the method page left the card's name in the tab, in the window list, and
 * in every history and bookmark entry made from then on.
 *
 * These are the same strings prerender.mjs writes. If one changes, change
 * both — the prerendered head is the one a crawler sees.
 */
const SITE = 'Fictional Rookie Cards'

export const HOME_TITLE = `${SITE} | The first card for every character`
export const METHOD_TITLE = `Definition of a rookie card | ${SITE}`
export const CONTRIBUTE_TITLE = `Send correction/suggestion | ${SITE}`
export const EGGS_TITLE = `What is hidden in here | ${SITE}`
export const TERMS_TITLE = `Terms of use | ${SITE}`
export const PRIVACY_TITLE = `Privacy policy | ${SITE}`
export const NOT_FOUND_TITLE = `Page not found | ${SITE}`

export const cardTitle = (character: string, year: number | string) =>
  `${character} (${year}) | ${SITE}`

/** Holds the tab's title for as long as the page is on screen. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title
  }, [title])
}
