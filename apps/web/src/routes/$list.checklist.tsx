import { createFileRoute } from '@tanstack/react-router'
import { HomePage, gallerySearch } from './index'

/** /universe/checklist, /tcg/checklist, /pokemon/checklist, /rookies/checklist. */
export const Route = createFileRoute('/$list/checklist')({
  validateSearch: gallerySearch,
  component: HomePage,
})
