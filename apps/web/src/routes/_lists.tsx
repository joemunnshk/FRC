import { createFileRoute } from '@tanstack/react-router'
import { HomePage } from '../components/Gallery'
import { gallerySearch } from '../lib/gallerySearch'

/**
 * The four lists: Rookies at /, and /franchise, /tcg, /pokemon.
 *
 * One layout route without a path of its own holds the gallery, and the two
 * child routes below only say which addresses it answers. Rookies (/) and
 * the others (/$list) used to be separate routes, so moving between Rookies
 * and any other list unmounted the whole page and built it again: the
 * featured card changed, every picture reloaded and the page jumped. Under
 * one parent the gallery stays mounted and only the list changes (Joe,
 * 13 Dec).
 */
export const Route = createFileRoute('/_lists')({
  validateSearch: gallerySearch,
  component: HomePage,
})
