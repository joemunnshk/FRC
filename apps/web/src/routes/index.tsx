import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router'
import { gallerySearch } from '../lib/gallerySearch'

/**
 * The home page: the Rookies gallery.
 *
 * The gallery itself is components/Gallery.tsx, loaded only when a list is
 * shown. It used to live in this file, and because the route table imports
 * every route file, the gallery and the whole collection it reads were in
 * the script every page loads, card pages included.
 */
export const Route = createFileRoute('/')({
  validateSearch: gallerySearch,
  component: lazyRouteComponent(() => import('../components/Gallery'), 'HomePage'),
})
