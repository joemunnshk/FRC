import { createFileRoute } from '@tanstack/react-router'
import { HomePage } from '../components/Gallery'
import { gallerySearch } from '../lib/gallerySearch'

/**
 * The home page: the Rookies gallery.
 *
 * The gallery itself is components/Gallery.tsx; the router's code-splitting
 * puts it in this route's own chunk. It used to live in this file, and
 * because /$list imported it from here, the gallery and the whole
 * collection it reads were in the script every page loads, card pages
 * included.
 */
export const Route = createFileRoute('/')({
  validateSearch: gallerySearch,
  component: HomePage,
})
