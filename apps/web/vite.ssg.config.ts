import { defineConfig, mergeConfig } from 'vite'
import base from './vite.config'

/**
 * The build that renders every page to HTML, for scripts/prerender.mjs.
 *
 * Known limit, written down because it cost an afternoon to find and will
 * cost another to rediscover. The browser does NOT adopt this markup: it
 * paints it, then React renders over the top. @tanstack/router-core decides
 * whether it is on a server from package export conditions, and the two
 * sides render different trees because of it. Forcing browser conditions
 * here makes the trees agree and makes the router hang under Node instead,
 * because it then waits on browser machinery that is not there.
 *
 * What that costs: React does the work it was always doing, one render, a
 * few hundred milliseconds later than it could. What it buys, and the reason
 * this exists: the page is real HTML. A reader with JavaScript off sees the
 * collection instead of a black screen, and a crawler sees 298 links from
 * the home page instead of an empty div.
 *
 * The proper fix is the router's own SSR integration rather than a hand-made
 * renderToString, which would also let the client skip the second render.
 */
export default mergeConfig(
  base,
  defineConfig({
    ssr: { target: 'node', noExternal: true },
    build: { copyPublicDir: false, ssr: 'src/entry-server.tsx', outDir: 'dist-ssr', emptyOutDir: true },
  }),
)
