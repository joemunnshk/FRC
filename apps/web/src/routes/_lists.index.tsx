import { createFileRoute } from '@tanstack/react-router'

/** Rookies, the home page. The gallery is drawn by the parent, _lists. */
export const Route = createFileRoute('/_lists/')({
  component: () => null,
})
