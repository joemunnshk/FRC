import { createFileRoute, notFound } from '@tanstack/react-router'
import { listFromPath } from '../lib/cards'
import { HomePage, gallerySearch } from './index'

/**
 * /universe, /tcg, /rookies, /checklist.
 *
 * One dynamic segment rather than a file per list, because the component is
 * the same gallery in every case and reads which list it is from the path.
 * Static routes win over this one, so /method and /contribute are unaffected,
 * and /cards/<id> has two segments and matches its own route.
 *
 * A name that is not a list is a 404 rather than an empty gallery.
 */
export const Route = createFileRoute('/$list')({
  validateSearch: gallerySearch,
  loader: ({ params }) => {
    if (!listFromPath(`/${params.list}`)) throw notFound()
  },
  component: HomePage,
})
