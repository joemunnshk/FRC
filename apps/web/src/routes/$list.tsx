import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'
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
  /* Loaded lazily, like every other page's component. A static import of
     ./index put the whole gallery, and the collection with it, into the
     script every page loads, card pages included. */
  component: lazyRouteComponent(() => import('../components/Gallery'), 'HomePage'),
})
