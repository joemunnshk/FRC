/**
 * What differs between the website and the iPhone and Android apps.
 *
 * The apps are this same code, built with `vite build --mode app` and wrapped
 * by Capacitor (apps/mobile). Card data ships inside them, so browsing and
 * search work offline. The photographs are over 800MB, so the apps load them
 * from the website.
 */
export const IS_APP = import.meta.env.MODE === 'app'

const SITE = 'https://fictionalrookiecards.com'

/** Where the cards/ pictures live, with a trailing slash. */
export const MEDIA_BASE = IS_APP ? `${SITE}/` : import.meta.env.BASE_URL

/** The address other people can open. Inside the apps, location is localhost. */
export const publicOrigin = () => (IS_APP ? SITE : window.location.origin)

/** The current page's public address. */
export const publicHref = () =>
  `${publicOrigin()}${window.location.pathname}${window.location.search}`
