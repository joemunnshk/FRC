import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { createMemoryHistory, createRouter, RouterProvider } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'

/* For prerender.mjs: what each card-data file carries, and the franchise
   pages to write. Computed here because the build script cannot import
   TypeScript, and this bundle can. */
export { cardPagePayload } from './lib/cardContext'
export { franchisePages } from './lib/franchises'
// For scripts/audit.js, which checks the shop searches every card gets.
export { buyQuery, shopName, EBAY_SEARCH } from './lib/cardBasics'

/**
 * The same app, rendered to HTML at build time.
 *
 * Without this the deployed pages were a <div id="root"></div> and a script
 * tag: with JavaScript off, or before 132KB of it arrives, every page on the
 * site was a black screen. A crawler that does not run JavaScript saw the
 * same thing. scripts/prerender.mjs calls this once per URL and writes the
 * result into the shell, and the browser hydrates it rather than building it
 * from nothing.
 *
 * The router is built per call. One router shared across 340 renders would
 * carry the previous page's matches into the next one.
 */
export async function render(url: string): Promise<string> {
  const router = createRouter({
  /* Every page is served at a trailing-slash address (that is where the
     prerendered files live and what the canonicals say), so links are built
     that way too. Without it each tile linked to /cards/x and paid a 308. */
  trailingSlash: 'always',
    routeTree,
    basepath: import.meta.env.BASE_URL,
    // Matches what main.tsx sets, so the two trees agree.
    ssr: {},
    history: createMemoryHistory({ initialEntries: [url] }),
  })
  /* Resolves the route's own loader and, because the router is built with
     autoCodeSplitting, the lazy component chunk as well. Without it every
     page renders as its pending state. */
  await router.load()
  return renderToString(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  )
}
export { cardBundle } from './lib/cardBundle'

export { headSrc } from './lib/cards'
export { picturesIn } from './lib/warmPage'
