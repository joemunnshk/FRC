import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import './index.css'
import './eggs.css'
import { routeTree } from './routeTree.gen'

const router = createRouter({
  routeTree,
  basepath: import.meta.env.BASE_URL,
  /**
   * The gallery is 24,000px tall, so where a reader was in it is most of
   * where they were. Without this the browser's own restoration does not
   * apply — the router owns the navigation — and the scroll position simply
   * persisted: opening a card from halfway down the grid landed halfway down
   * the card page, and coming back landed wherever the card page had been.
   *
   * A new navigation now starts at the top and back returns to the pixel the
   * reader left, which is also what makes the gallery's URL state useful.
   */
  scrollRestoration: true,
  // Jumping is right for a restore: the reader is going back to where they
  // already were, not being shown a journey. prefers-reduced-motion aside,
  // smooth-scrolling 20,000px takes seconds.
  scrollRestorationBehavior: 'instant',
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
