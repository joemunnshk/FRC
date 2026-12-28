import { franchiseLabel } from '../lib/franchiseLabel'
import { thumbSrc } from '../lib/cardImages'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { SearchCard as Card } from '../lib/search'

import { suggestions } from '../lib/suggestionClient'
import type { Results } from '../lib/suggestionEngine'

const empty: Results = { list: [], total: 0, groups: [] }
type CardsLib = typeof import('../lib/suggestions')

// Gallery routes already have the catalogue, including Pokédex-only entries.
const loadLib = (gallery: boolean) => gallery ? import('../lib/cards') : import('../lib/suggestions')

/** The lists the gallery serves, as paths. */
export const LIST_PATH = /^\/(?:(?:rookies|franchise|universe|tcg|pokemon)\/?)?$/

/** Both forms stay mounted so the menu and keyboard shortcut can target the visible one. */
export function focusSiteSearch() {
  const phone = document.getElementById('site-search-m')
  const field = phone?.offsetWidth ? phone : document.getElementById('site-search-input')
  field?.focus()
}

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
  const inPokedex = path === '/pokemon/' || path === '/pokemon'
  const [q, setQ] = useState(onList ? urlQ : '')
  const input = useRef<HTMLInputElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const [lib, setLib] = useState<CardsLib | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const query = q.trim().toLowerCase()
  const [result, setResult] = useState<{ key:string; data: Results } | null>(null)
  const key = path + ':' + query
  const matches = result?.key === key ? result.data : empty
  useEffect(() => {
    if (!open || !suggest || !lib || query.length < 2 || (inPokedex && !lib.pokemonList.length)) return
    let current = true
    const timer = setTimeout(() => {
      void suggestions(lib, query, inPokedex).then(data => {
        if (current) setResult({ key, data })
      }).catch(() => { if (current) setResult(null) })
    }, 60)
    return () => { current = false; clearTimeout(timer) }
  }, [key, query, inPokedex, suggest, lib, open])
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
    if (!lib || (inPokedex && !lib.pokemonList.length)) void loadLib(onList).then(setLib).catch(() => {})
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
        const bar = document.querySelector<HTMLElement>('.archive-tools')
        const top = document.querySelector('.topbar')?.getBoundingClientRect().height ?? 76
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
      focusSiteSearch()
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
      const bar = document.querySelector<HTMLElement>('.archive-tools')
      const top = document.querySelector('.topbar')?.getBoundingClientRect().height ?? 76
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
        setTimeout(() => {
          const bar = document.querySelector<HTMLElement>('.archive-tools')
          const top = document.querySelector('.topbar')?.getBoundingClientRect().height ?? 76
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
              <span className="search-suggest-name">{franchiseLabel(g.name)}</span>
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
                  {card.year}{card.estimatedYear ? '?' : ''} · {card.setInfo}
                </span>
                <span className="search-suggest-meta">{franchiseLabel(card.franchise)}</span>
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
