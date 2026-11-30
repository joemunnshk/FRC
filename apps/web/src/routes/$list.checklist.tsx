import { createFileRoute, notFound } from '@tanstack/react-router'
import { listFromPath } from '../lib/cards'
import { HomePage, gallerySearch } from './index'

/** /universe/checklist, /tcg/checklist, /rookies/checklist. */
export const Route = createFileRoute('/$list/checklist')({
  validateSearch: gallerySearch,
  loader: ({ params }) => {
    if (!listFromPath(`/${params.list}/checklist`)) throw notFound()
  },
  component: HomePage,
})
