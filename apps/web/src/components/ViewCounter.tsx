import { useEffect, useState } from 'react'
import { IS_APP } from '../lib/platform'

/**
 * The site's page-view total, in the footer, for fun. Each page opened adds
 * one (functions/api/views.js). It renders nothing until a total arrives, so
 * a local build or an outage shows no counter rather than a broken one.
 */
let lastCounted = ''

export function ViewCounter({ path }: { path: string }) {
  const [views, setViews] = useState<number | null>(null)
  useEffect(() => {
    // The counter is for website pages, and its server refuses other origins.
    if (IS_APP) return
    // "/pokemon" and "/pokemon/" are one page, and one opening counts once.
    const page = path.replace(/\/+$/, '') || '/'
    if (page === lastCounted) return
    lastCounted = page
    fetch('/api/views', { method: 'POST' })
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { views?: unknown } | null) => {
        if (typeof body?.views === 'number') setViews(body.views)
      })
      .catch(() => {})
  }, [path])
  return views === null ? null : <span>{views.toLocaleString('en-GB')} page views</span>
}
