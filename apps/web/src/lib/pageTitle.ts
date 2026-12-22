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
export const NEW_TITLE = `Recently added | ${SITE}`
export const DAILY_TITLE = `Which came first? The daily rookie card game | ${SITE}`
export const MY_CARDS_TITLE = `My cards | ${SITE}`
export const TERMS_TITLE = `Terms of use | ${SITE}`
export const PRIVACY_TITLE = `Privacy policy | ${SITE}`
export const NOT_FOUND_TITLE = `Page not found | ${SITE}`

/* The four lists and their checklist views, as prerender.mjs names them.
   Before this, every list said HOME_TITLE once the app took over, so a
   bookmark of /pokemon was saved as the home page. */
const LIST_TITLES: Record<string, string> = {
  rookies: HOME_TITLE,
  universe: `Franchise firsts | ${SITE}`,
  tcg: `First cards of every trading card game | ${SITE}`,
  pokemon: `The first card of every Pokémon | ${SITE}`,
}

export function listTitle(tab: string, view: string) {
  if (view !== 'checklist') return LIST_TITLES[tab] ?? HOME_TITLE
  if (tab === 'rookies') return `Rookie cards checklist | ${SITE}`
  return (LIST_TITLES[tab] ?? HOME_TITLE).replace(' | ', ' checklist | ')
}

export const cardTitle = (character: string, year: number | string) =>
  `${character} (${year}) | ${SITE}`

/** Holds the tab's title for as long as the page is on screen. */
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title
  }, [title])
}

export const franchiseTitle = (name: string) => `${name} first cards: every character’s rookie card | ${SITE}`
export const FRANCHISES_TITLE = `Franchises | ${SITE}`
export const HISTORY_TITLE = `Before the first rookie card: the oldest playing cards | ${SITE}`
