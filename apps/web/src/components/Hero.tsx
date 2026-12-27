import { thumbSrc, photoSrc } from '../lib/cardImages'
import { Link } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cards } from '../lib/cards'
import { headlinePrice } from '../lib/cardBasics'
import { retryImage } from '../lib/retryImage'
import { LogoMark } from './Logo'
import { SiteSearch } from './SiteSearch'

/**
 * The front page's introduction, told through six of its most famous entries.
 *
 * The site's idea is easier to show than to state: before the film, the game
 * or the cartoon anyone remembers, there was a card, and it is usually not
 * the card they would guess. Mario is not the subject of his own first card.
 * Mickey's first card is a photograph of Walt Disney holding him up as a
 * doll. So the introduction is those cards, one at a time, in the order they
 * were printed, each with the single fact that makes it surprising.
 *
 * Every line below is taken from the entry it points at. None of it is
 * written for the hero and true only here.
 *
 * Motion is one moment, the change from one card to the next: a crossfade
 * between two cards already laid out in the same place. It rotates on its
 * own every few seconds, stops for good the moment a reader picks one,
 * pauses while a mouse or focus is inside it or the tab is hidden, and
 * never moves at all under prefers-reduced-motion.
 */
const SLIDES = [
  {
    id: 'mickey-mouse-1935-gum-inc',
    story: 'Mickey battles a storm in the first of 15 Spanish chocolate cards based on The Haunted House.',
    set: 'Evaristo Juncosa, Series B, #1. Spain, circa 1930.',
  },
  {
    id: 'superman-1940-leader-novelty-1',
    story: 'Two years after Action Comics #1, printed on the back of a one-cent box of candy.',
    set: 'Leader Novelty Superman, #1.',
  },
  {
    id: 'mcu-1966-donruss-ironman',
    story: 'Forty-two years older than the film that made him a star, from the 1966 set that also debuted Spider-Man and Captain America.',
    set: 'Donruss Marvel Super Heroes, #12.',
  },
  {
    id: 'star-wars-1977-topps',
    story: 'Card one of the first Star Wars set ever made, out weeks after the film.',
    set: 'Topps Star Wars Series 1, #1.',
  },
  {
    id: 'mario-1981-amada-donkey-kong-menko',
    story: 'He is not the subject of his own first card. He is Jumpman, mid-leap above the ape, on a menko made to be thrown at the floor.',
    set: 'Amada Donkey Kong menko. Japan.',
  },
  {
    id: 'yugioh-bandai-1998',
    story: 'Bandai made the first Yu-Gi-Oh! cards, not Konami. This set came out in 1998, the year before the game everyone knows.',
    set: 'Bandai Yu-Gi-Oh! 1st Generation, #9. Japan.',
  },
] as const

/** How long each card stays before the next, when nobody has touched it. */
/* 30% shorter than the 3.9s it was (Joe, 13 Dec). */
const DWELL_MS = 2730

/** The longest a change waits for its picture to decode before going anyway. */
const DECODE_CAP_MS = 600

export function Hero({ onRandom, heading, searching = false }: { onRandom?: () => void; heading?: string; searching?: boolean } = {}) {
  const slides = SLIDES.map((s) => ({ ...s, card: cards.find((c) => c.id === s.id)! })).filter(
    (s) => s.card,
  )
  const [at, setAt] = useState(0)
  /* Once a reader picks a card, the rotation is theirs to drive. Starting it
     again behind their back would take away the one they chose. */
  const [chosen, setChosen] = useState(false)
  const [paused, setPaused] = useState(false)
  const root = useRef<HTMLElement>(null)
  const imgs = useRef<(HTMLImageElement | null)[]>([])
  const pending = useRef(0)
  /* Which photographs have been asked for. All six are stacked in one frame,
     so loading="lazy" never held any back: the front page fetched six 800px
     photographs (about 1.1MB) to show one. Now it fetches the one on show and
     the next in line, and each change asks for the one after (UI review,
     12 Dec 2026). */
  const [wanted, setWanted] = useState<Set<number>>(() => new Set([0]))
  const atRef = useRef(0)
  atRef.current = at

  /* Every slide is in the page at once, stacked in the same place: six
     specimens in one grid cell and six photographs in one frame. Changing
     card is a crossfade between two that are already laid out, so it can
     never move anything around it, and the cell is always as tall as the
     tallest story, so the picker never shifts. The old version swapped in a
     new <img> on every change and animated it before its pixels had
     arrived: the fade ran on an empty box and the card simply popped in
     after it, which read as no animation at all. Now the change waits for
     the incoming picture to be decoded (capped, so a slow line delays it by
     at most a fraction of a second) and only then fades. */
  const show = useCallback(async (i: number) => {
    const token = ++pending.current
    const img = imgs.current[i]
    // Decoded off to the side, so the frame's copy is ready the moment its
    // src is set: the browser serves it from cache.
    const src = img?.dataset.src
    if (src) {
      const probe = new Image()
      probe.src = src
      await Promise.race([
        probe.decode().catch(() => undefined),
        new Promise((r) => window.setTimeout(r, DECODE_CAP_MS)),
      ])
    }
    if (token !== pending.current) return
    setWanted((w) => (w.has(i) ? w : new Set([...w, i])))
    setAt(i)
  }, [])

  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = root.current
    if (!el || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return
    if (!window.IntersectionObserver) return setVisible(true)
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!visible || chosen || paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let cancelled = false
    void imgs.current[at]?.decode().catch(() => {}).then(() => {
      if (!cancelled && !document.hidden) setWanted(w => new Set([...w, (at + 1) % slides.length]))
    })
    const timer = window.setInterval(() => {
      if (document.hidden) return
      void show((atRef.current + 1) % slides.length)
    }, DWELL_MS)
    return () => { cancelled = true; window.clearInterval(timer) }
  }, [at, visible, chosen, paused, slides.length, show])

  const card = slides[at].card

  return (
    <section
      ref={root}
      /* While a search is typed the introduction steps aside, so the results
         are the first thing under the box (Joe, 20 Dec). */
      className={searching ? 'hero is-searching' : 'hero'}
      aria-labelledby="hero-title"
      /* Hover pauses the rotation for a mouse only. A finger has no hover:
         on a phone pointerenter fires on the first touch and pointerleave
         never comes, so the rotation stopped for good the moment anyone
         scrolled past it with their thumb on the hero. */
      onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node)) setPaused(false)
      }}
    >
      {/* Laid out after octagon.cards (Joe, 13 Dec): on the left the name
          again, large, the line on what the site is, a search box and the
          shortcuts; on the right one panel holding the card, its story and
          the six to pick from. Shorter than the old stack by half. */}
      <div className="hero-intro">
        <div className="hero-lockup">
        <p className="hero-brand" aria-hidden="true">
          <LogoMark className="hero-brand-mark" />
          <span className="hero-brand-word">Fictional Rookie Cards</span>
        </p>
        {/* On the other lists the page's h1 names the list, for search
            engines and screen readers, and the line stays as it looks. */}
        {heading ? (
          <>
            <h1 className="sr-only">{heading}</h1>
            <p id="hero-title" className="hero-title">
              The definitive archive of every single Fictional Rookie Card.
            </p>
          </>
        ) : (
          <h1 id="hero-title" className="hero-title">
            The definitive archive of every single Fictional Rookie Card.
          </h1>
        )}
        <p className="hero-define">
          Athletes have rookie cards. So do Batman, Mario and Pikachu. A fictional rookie card is the first
          official card ever made of a character.
        </p>
        </div>
        <div className="hero-search">
          <SiteSearch id="site-search-hero" placeholder="Search characters, franchises, sets" shortcut={false} />
        </div>
        <nav className="hero-links" aria-label="Shortcuts">
          <Link to="/method/" className="hero-link">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="hero-link-icon"><path d="M3 2.5h7.5L13 5v8.5H3z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /><path d="M5.5 7h5M5.5 9.5h5M5.5 12h3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
            <span>Definition of an FRC</span>
            <span className="hero-link-arrow" aria-hidden="true">→</span>
          </Link>
          <Link to="/new/" className="hero-link">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="hero-link-icon"><path d="M8 2v3M8 11v3M2 8h3M11 8h3M3.8 3.8l2 2M10.2 10.2l2 2M3.8 12.2l2-2M10.2 5.8l2-2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
            <span>What&rsquo;s New</span>
            <span className="hero-link-arrow" aria-hidden="true">→</span>
          </Link>
          {onRandom && (
            <button type="button" className="hero-link" onClick={onRandom}>
              <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="hero-link-icon"><rect x="2.5" y="2.5" width="11" height="11" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.3" /><circle cx="5.6" cy="5.6" r="1" fill="currentColor" /><circle cx="10.4" cy="10.4" r="1" fill="currentColor" /><circle cx="8" cy="8" r="1" fill="currentColor" /></svg>
              <span>Random Card</span>
              <span className="hero-link-arrow" aria-hidden="true">→</span>
            </button>
          )}
          <Link to="/daily/" className="hero-link">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" className="hero-link-icon"><rect x="2" y="3" width="5" height="7.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.3" /><rect x="9" y="5.5" width="5" height="7.5" rx="1" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>
            <span>Daily Game</span>
            <span className="hero-link-arrow" aria-hidden="true">→</span>
          </Link>
        </nav>
      </div>

      <div className="hero-feature">
        <Link
          to="/cards/$cardId/"
          params={{ cardId: card.id }}
          className="hero-card"
          aria-label={`${card.character}'s first card, ${card.year}`}
          tabIndex={-1}
        >
          {slides.map((s, i) => (
            <img
              key={s.id}
              ref={(el) => {
                imgs.current[i] = el
              }}
              className={i === at ? 'is-on' : undefined}
              src={wanted.has(i) ? photoSrc(s.card.image) : undefined}
              data-src={photoSrc(s.card.image)}
              onError={retryImage}
              alt=""
              width={800}
              height={1120}
              /* The first is the largest thing on the front page, so it is
                 fetched first. The rest wait their turn behind it. */
              fetchPriority={i === 0 ? 'high' : 'low'}
              loading={i === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          ))}
        </Link>

        <div className="hero-feature-text">
          <div className="hero-stage">
            {slides.map((s, i) => (
              <div
                key={s.id}
                className={`hero-specimen${i === at ? ' is-on' : ''}`}
                aria-hidden={i === at ? undefined : true}
                inert={i === at ? undefined : true}
              >
                <p className="hero-year" aria-hidden="true">
                  <span className="tabular">{s.card.year}</span>
                </p>
                <h2 className="hero-name">
                  <Link to="/cards/$cardId/" params={{ cardId: s.card.id }}>
                    {s.card.character}
                  </Link>
                </h2>
                <p className="hero-story">{s.story}</p>
                <p className="hero-set">{s.set}</p>
                {headlinePrice(s.card) && (
                  <p className="hero-price">
                    <strong>{headlinePrice(s.card)!.figure}</strong> {headlinePrice(s.card)!.label}
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="hero-picker" role="group" aria-label="Six first cards">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className={`hero-pick${i === at ? ' on' : ''}`}
                aria-pressed={i === at}
                aria-label={`${s.card.character}, ${s.card.year}`}
                onClick={() => {
                  setChosen(true)
                  if (i !== at) void show(i)
                }}
              >
                <img
                  src={thumbSrc(s.card.image)}
                  alt=""
                  width={48}
                  height={67}
                  loading="lazy"
                  decoding="async"
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
