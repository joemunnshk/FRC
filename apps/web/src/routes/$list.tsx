import { createFileRoute } from '@tanstack/react-router'
import { HomePage } from '../components/Gallery'
import { gallerySearch } from '../lib/gallerySearch'

/**
 * /universe, /tcg, /pokemon, /rookies, /checklist.
 *
 * One dynamic segment rather than a file per list, because the component is
 * the same gallery in every case and reads which list it is from the path.
 * Static routes win over this one, so /method and /contribute are unaffected,
 * and /cards/<id> has two segments and matches its own route.
 *
 * No loader. It had one, to turn an unknown list name into a 404, and that
 * one line cost the whole page its server-rendered markup: a route with a
 * loader is pending on the client's first render, so React hydrated an empty
 * match against a fully rendered one, threw a mismatch and rebuilt all 106
 * tiles from scratch. The home page had no loader and hydrated cleanly, which
 * is what gave it away. The component rejects an unknown name instead.
 */
export const Route = createFileRoute('/$list')({
  validateSearch: gallerySearch,
  /* The router's code-splitting moves a route's component, and what it
     imports, into the route's own chunk. That only works for a component
     defined outside a route file: importing it from ./index, as this did,
     dragged that whole route file (and the collection) into the script
     every page loads. A lazyRouteComponent() wrapper instead broke the
     build-time render, which cannot wait for a second lazy layer. */
  component: HomePage,
})
