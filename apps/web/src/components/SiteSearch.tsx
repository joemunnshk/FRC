import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

/** The lists the gallery serves, as paths. */
const LIST_PATH = /^\/(?:(?:rookies|franchise|universe|tcg|pokemon)\/?)?$/

/** The search box: in the top bar, on a phone at the top and bottom of the
    page, and under the logo on the front page (Joe, 13 Dec). */
export function SiteSearch({
  id = 'site-search-input',
  placeholder = 'Search characters, sets',
  shortcut = true,
}: {
  id?: string
  placeholder?: string
  shortcut?: boolean
}) {
  const navigate = useNavigate()
  const path = useRouterState({ select: (state) => state.location.pathname })
  const urlQ = useRouterState({
    select: (state) => {
      const q = (state.location.search as Record<string, unknown>).q
      return typeof q === 'string' ? q.slice(0, 100) : ''
    },
  })
  const onList = LIST_PATH.test(path)
  const [q, setQ] = useState(onList ? urlQ : '')
  const input = useRef<HTMLInputElement>(null)

  // Back, forward, a pasted link or Reset all filters changed the query.
  useEffect(() => {
    setQ(onList ? urlQ : '')
  }, [urlQ, onList])

  // On a list, the list filters as you type.
  useEffect(() => {
    if (!onList || q === urlQ) return
    const timer = setTimeout(() => {
      navigate({
        to: path,
        search: (prev: Record<string, unknown>) => ({ ...prev, q: q.trim() ? q.slice(0, 100) : undefined, card: undefined }),
        replace: true,
        resetScroll: false,
      } as never)
    }, 200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  // "/" jumps to the box, the way it does in every database UI.
  useEffect(() => {
    if (!shortcut) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) return
      if (el instanceof HTMLElement && el.isContentEditable) return
      e.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [shortcut])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    const query = q.trim().slice(0, 100)
    if (onList) {
      // Bring the results up under the bar.
      const grid = document.querySelector<HTMLElement>('.card-grid')
      const pin = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--toolbar-h')) || 0
      if (grid && grid.getBoundingClientRect().top > window.innerHeight * 0.6) {
        window.scrollTo({ top: grid.getBoundingClientRect().top + window.scrollY - pin - 90 })
      }
      input.current?.blur()
      return
    }
    if (!query) return
    void navigate({ to: '/', search: { q: query } } as never).then(() =>
      setTimeout(() => {
        // No Rookies match but another list has some: go to that list.
        if (!document.querySelector('a.card-tile')) {
          document.querySelector<HTMLButtonElement>('.empty-state button.reset-filters')?.click()
        }
        setTimeout(() => {
          const bar = document.querySelector<HTMLElement>('.toolbar')
          const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76
          if (bar) window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - top })
        }, 80)
      }, 60),
    )
  }

  return (
    <form className="topbar-search" role="search" onSubmit={submit}>
      <label className="sr-only" htmlFor={id}>
        Search the collection
      </label>
      <svg className="topbar-search-icon" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
        <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10.6 10.6 14 14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <input
        id={id}
        ref={input}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder={placeholder}
        value={q}
        maxLength={100}
        onChange={(e) => setQ(e.target.value)}
      />
      {q ? (
        <button
          type="button"
          className="topbar-search-clear"
          aria-label="Clear search"
          onClick={() => {
            setQ('')
            input.current?.focus()
          }}
        >
          <svg viewBox="0 0 16 16" width="10" height="10" aria-hidden="true">
            <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>
      ) : shortcut ? (
        /* A bare "/" read as decoration (Joe, 13 Dec): the word says it is a
           key to press, the way octagon.cards labels its own shortcut. */
        <span className="topbar-search-hint" aria-hidden="true" title="Press / to search">
          <span className="topbar-search-hint-label">Press</span>
          <kbd>/</kbd>
        </span>
      ) : null}
    </form>
  )
}
