import { createFileRoute } from '@tanstack/react-router'

/**
 * /franchise, /tcg, /pokemon (and the older /universe and /rookies).
 *
 * The gallery is drawn by the parent, _lists, and reads which list it is
 * from the path. Static routes win over this one, so /method and
 * /contribute are unaffected. No loader: a route with a loader is pending
 * on the client's first render, which cost the page its server-rendered
 * markup. The gallery rejects an unknown list name itself.
 */
export const Route = createFileRoute('/_lists/$list')({
  component: () => null,
})
