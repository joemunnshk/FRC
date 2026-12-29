import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import './index.css'
import './archive.css'
import './eggs.css'
import { routeTree } from './routeTree.gen'

// In-app iPhone browsers such as Telegram can float navigation over the
// bottom of the web view. Telegram's BrowserWebContent.swift injects its
// proxy at document start but sends a Safari-style user agent.
const ua = navigator.userAgent
const embeddedPhone = /iPhone|iPod/.test(ua) && /AppleWebKit/.test(ua) &&
  ('TelegramWebviewProxy' in window || !/Safari\//.test(ua) || /Telegram/i.test(ua))
if (embeddedPhone && window.matchMedia('(display-mode: browser)').matches) {
  document.documentElement.style.setProperty('--phone-gap', 'max(18px, env(safe-area-inset-bottom, 0px))')
}

const router = createRouter({
  /* Every page is served at a trailing-slash address (that is where the
     prerendered files live and what the canonicals say), so links are built
     that way too. Without it each tile linked to /cards/x and paid a 308. */
  trailingSlash: 'always',
  routeTree,
  basepath: import.meta.env.BASE_URL,
  /* The pages arrive already rendered, so say so.
  
     Without this the router's <Matches> wraps itself in a <Suspense> on the
     client and renders a plain fragment on the server, which is a structural
     difference React cannot reconcile: it reported a mismatch and rebuilt
     every page from scratch, throwing away the markup this whole pipeline
     exists to produce. With it, both sides render the fragment. */
  ssr: {},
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

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
)

/* The pages are rendered to HTML at build time by entry-server.tsx, so there
   is already markup here to adopt. Hydrating keeps it; creating a root would
   throw it away and rebuild the page from nothing, which is the flash of
   empty screen this was meant to remove. The branch exists because `vite
   dev` serves the bare shell, where there is nothing to hydrate. */
if (root.hasChildNodes() && root.dataset.path === location.pathname && !location.search) {
  router.ssr = { manifest: undefined }
  await router.load()
  hydrateRoot(root, app)
} else {
  createRoot(root).render(app)
}
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('/offline.js').catch(() => {})
}
