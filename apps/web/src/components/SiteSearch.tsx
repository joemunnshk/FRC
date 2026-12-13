import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Card } from '../lib/cardBasics'

type CardsLib = typeof import('../lib/cards')

/** The card list, fetched the first time a search box is used, so pages
    that never search do not carry the whole collection. */
let libPromise: Promise<CardsLib> | null = null
const loadLib = () => (libPromise ??= import('../lib/cards'))

const thumbSrc = (image: string) =>
  `${import.meta.env.BASE_URL}cards/thumbs/${image.replace(/\.jpg$/, '.webp')}`

/** Names that start with what was typed come first, then names that hold
    it, then cards that match on set or franchise. */
function rank(card: Card, q: string): number {
  const name = card.character.toLowerCase()
  if (name.startsWith(q)) return 0
  if (name.split(/[\s-]+/).some((w) => w.startsWith(q))) return 1
  if (name.includes(q)) return 2
  return 3
}

/** The lists the gallery serves, as paths. */
const LIST_PATH = /^\/(?:(?:rookies|franchise|universe|tcg|pokemon)\/?)?$/

/** The search box: in the top bar, on a phone at the top and bottom of the
    page, and under the logo on the front page (Joe, 13 Dec). */
export function SiteSearch({
  id = 'site-search-input',
  placeholder = 'Search characters, sets',
  shortcut = true,
  suggest = true,
}: {
  id?: string
  placeholder?: string
  shortcut?: boolean
  /** Show matching cards in a list under the box as you type. */
  suggest?: boolean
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
  const form = useRef<HTMLFormElement>(null)
  const [lib, setLib] = useState<CardsLib | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const query = q.trim().toLowerCase()
  const matches = useMemo(() => {
    if (!suggest || !lib || query.length < 2) return { list: [] as Card[], total: 0 }
    const seen = new Set<string>()
    const all = lib.cards.filter((c) => {
      // Only the cards the lists show by default: stand-ins (the first
      // non-sticker, ordinary or starring card) appear when a switch is off.
      if (!c.categories.some((k) => k === 'rookies' || k === 'media' || k === 'tcg' || k === 'pokemon')) return false
      const key = c.id
      if (seen.has(key) || !lib.matchesSearch(c, query)) return false
      seen.add(key)
      return true
    })
    all.sort((a, b) => rank(a, query) - rank(b, query) || a.year - b.year)
    return { list: all.slice(0, 6), total: all.length }
  }, [suggest, lib, query])
  const showList = open && matches.list.length > 0

  useEffect(() => setActive(-1), [query])

  // Closes on a click anywhere outside the box and its list.
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!form.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])

  function wake() {
    if (!suggest) return
    setOpen(true)
    if (!lib) void loadLib().then(setLib)
  }

  function pick(card: Card) {
    setOpen(false)
    input.current?.blur()
    if (onList) {
      navigate({
        to: path,
        search: (prev: Record<string, unknown>) => ({ ...prev, card: card.id }),
        resetScroll: false,
      } as never)
    } else {
      navigate({ to: '/cards/$cardId/', params: { cardId: card.id } } as never)
    }
  }

  function onKey(e: React.KeyboardEvent) {
    if (!showList) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % matches.list.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? matches.list.length - 1 : i - 1))
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      pick(matches.list[active])
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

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
    setOpen(false)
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
    <form className={`topbar-search${showList ? ' has-suggest' : ''}`} role="search" onSubmit={submit} ref={form}>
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
        onChange={(e) => {
          setQ(e.target.value)
          wake()
        }}
        onFocus={wake}
        onKeyDown={onKey}
        role={suggest ? 'combobox' : undefined}
        aria-expanded={suggest ? showList : undefined}
        aria-controls={suggest ? `${id}-list` : undefined}
        aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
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
      {showList && (
        <div className="search-suggest" id={`${id}-list`} role="listbox" aria-label="Matching cards">
          <p className="search-suggest-head" aria-hidden="true">Cards</p>
          {matches.list.map((card, i) => (
            <button
              key={card.id}
              id={`${id}-opt-${i}`}
              type="button"
              role="option"
              aria-selected={i === active}
              className={`search-suggest-row${i === active ? ' is-active' : ''}`}
              onPointerEnter={() => setActive(i)}
              onClick={() => pick(card)}
            >
              <span className="search-suggest-thumb">
                {card.image ? <img src={thumbSrc(card.image)} alt="" loading="lazy" decoding="async" /> : null}
              </span>
              <span className="search-suggest-text">
                <span className="search-suggest-name">{card.character}</span>
                <span className="search-suggest-set">
                  {card.year} · {card.setInfo}
                </span>
                <span className="search-suggest-meta">{card.franchise}</span>
              </span>
            </button>
          ))}
          {matches.total > matches.list.length && (
            <button type="submit" className="search-suggest-all">
              See all {matches.total} matches
            </button>
          )}
        </div>
      )}
    </form>
  )
}
