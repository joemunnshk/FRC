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

/** The lists the gallery serves, as paths. */
const LIST_PATH = /^\/(?:(?:rookies|franchise|universe|tcg|pokemon)\/?)?$/

/** The search box: in the top bar on a wide screen, under the logo on the
    front page, and in the pinned bar on a phone (Joe, 13 Dec; phone top
    field removed 15 Dec). */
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
    const none = { list: [] as Card[], total: 0, groups: [] as { name: string; count: number }[] }
    if (!suggest || !lib || query.length < 2) return none
    const scored: { card: Card; tier: number }[] = []
    const byUniverse = new Map<string, number>()
    for (const c of lib.cards) {
      // Only the cards the lists show by default: stand-ins (the first
      // non-sticker, ordinary or starring card) appear when a switch is off.
      if (!c.categories.some((k) => k === 'rookies' || k === 'media' || k === 'tcg' || k === 'pokemon')) continue
      const tier = lib.searchTier(c, query)
      if (tier < 0) continue
      scored.push({ card: c, tier })
      const u = lib.getUniverse(c.franchise)
      byUniverse.set(u, (byUniverse.get(u) ?? 0) + 1)
    }
    scored.sort((a, b) => a.tier - b.tier || lib.iconicScore(b.card) - lib.iconicScore(a.card) || a.card.year - b.card.year)
    /* A franchise whose name holds what was typed gets its own row on top,
       which opens that franchise's list: "marvel" wants Marvel, not the
       oldest card that mentions it. */
    const q = lib.normaliseQuery(query)
    const groups = [...byUniverse.entries()]
      .filter(([u]) => {
        const n = lib.normaliseQuery(u)
        return n.startsWith(q) || n.split(' ').some((w) => w.startsWith(q))
      })
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => ({ name, count }))
    // One row per character: a few have a card in two lists.
    const names = new Set<string>()
    const unique = scored.filter((x) => !names.has(x.card.character) && !!names.add(x.card.character))
    return { list: unique.slice(0, groups.length ? 5 : 6).map((x) => x.card), total: unique.length, groups }
  }, [suggest, lib, query])
  const showList = open && (matches.list.length > 0 || matches.groups.length > 0)
  const rows = matches.groups.length + matches.list.length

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

  function pickGroup(universe: string) {
    setOpen(false)
    setQ('')
    input.current?.blur()
    // Pokémon has no franchise filter, so a franchise opens on Rookies there.
    const to = onList && !path.startsWith('/pokemon') ? path : '/'
    navigate({ to, search: { universe } } as never).then(() =>
      setTimeout(() => {
        const bar = document.querySelector<HTMLElement>('.toolbar')
        const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76
        if (bar) window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - top })
      }, 60),
    )
  }

  function onKey(e: React.KeyboardEvent) {
    if (!showList) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => (i + 1) % rows)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (i <= 0 ? rows - 1 : i - 1))
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault()
      if (active < matches.groups.length) pickGroup(matches.groups[active].name)
      else pick(matches.list[active - matches.groups.length])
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
      /* Bring the list up under the bar, with or without words typed: an
         empty Enter is a reader asking to see the cards (Joe, 13 Dec). Only
         ever down, never back up past where they already are. */
      const bar = document.querySelector<HTMLElement>('.toolbar')
      const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76
      if (bar) {
        const target = bar.getBoundingClientRect().top + window.scrollY - top
        if (target > window.scrollY + 4) window.scrollTo({ top: target })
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
          {matches.groups.length > 0 && (
            <p className="search-suggest-head" aria-hidden="true">Franchises</p>
          )}
          {matches.groups.map((g, i) => (
            <button
              key={g.name}
              id={`${id}-opt-${i}`}
              type="button"
              role="option"
              aria-selected={i === active}
              className={`search-suggest-row search-suggest-group${i === active ? ' is-active' : ''}`}
              onPointerEnter={() => setActive(i)}
              onClick={() => pickGroup(g.name)}
            >
              <span className="search-suggest-name">{g.name}</span>
              <span className="search-suggest-set">{g.count} {g.count === 1 ? 'card' : 'cards'}</span>
            </button>
          ))}
          {matches.list.length > 0 && (
            <p className="search-suggest-head" aria-hidden="true">Cards</p>
          )}
          {matches.list.map((card, j) => {
            const i = j + matches.groups.length
            return (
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
            )
          })}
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
