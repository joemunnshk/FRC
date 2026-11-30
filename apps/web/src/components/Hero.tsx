import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { cards } from '../lib/cards'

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
 * Motion is one moment, the change from one card to the next. It rotates on
 * its own every few seconds, stops for good the moment a reader picks one,
 * pauses while the pointer or focus is inside it or the tab is hidden, and
 * never moves at all under prefers-reduced-motion.
 */
const SLIDES = [
  {
    id: 'mickey-mouse-1935-gum-inc',
    story: 'His first card is a photograph of Walt Disney, holding him up as a doll.',
    set: 'W.D. & H.O. Wills, Cinema Stars, #24. Britain.',
  },
  {
    id: 'superman-1940-gum-inc',
    story: 'Two years after Action Comics #1, from the Philadelphia gum company that had printed Mickey.',
    set: 'Gum, Inc. Superman, #1.',
  },
  {
    id: 'batman-1966-topps',
    story: 'Painted by Norman Saunders, the illustrator behind Mars Attacks, to ride the Adam West series.',
    set: 'Topps Batman, Black Bat #1.',
  },
  {
    id: 'star-wars-1977-topps',
    story: 'Card one of the first Star Wars set ever made, out weeks after the film.',
    set: 'Topps Star Wars Series 1, #1.',
  },
  {
    id: 'mario-1989-topps-nintendo',
    story: 'He is not the subject of his own first card. He is Jumpman, mid-leap above the ape, on a menko made to be thrown at the floor.',
    set: 'Amada Donkey Kong menko. Japan.',
  },
  {
    id: 'pikachu-corocoro-1996',
    story: 'Glued inside a manga magazine, and out five days before the game it was advertising.',
    set: 'CoroCoro Comic #223 promo. Japan.',
  },
] as const

/** How long each card stays before the next, when nobody has touched it. */
const DWELL_MS = 6500

const NAMES_A_CARD = (setInfo: string) => !/^(No trading card release|No card identified)/.test(setInfo)

export function Hero() {
  const slides = SLIDES.map((s) => ({ ...s, card: cards.find((c) => c.id === s.id)! })).filter(
    (s) => s.card,
  )
  const [at, setAt] = useState(0)
  /* Whether anything has changed yet. The first card is on screen when the
     page arrives and must not animate in: an entrance on first paint is a
     delay dressed up as polish. */
  const [moved, setMoved] = useState(false)
  /* Once a reader picks a card, the rotation is theirs to drive. Starting it
     again behind their back would take away the one they chose. */
  const [chosen, setChosen] = useState(false)
  const [paused, setPaused] = useState(false)
  const root = useRef<HTMLElement>(null)

  const total = cards.filter((c) => NAMES_A_CARD(c.setInfo)).length

  useEffect(() => {
    if (chosen || paused) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      if (document.hidden) return
      setMoved(true)
      setAt((i) => (i + 1) % slides.length)
    }, DWELL_MS)
    return () => window.clearInterval(timer)
  }, [chosen, paused, slides.length])

  /* The next photograph is fetched while this one is being read, so the
     change is one frame rather than a blank card waiting on the network. */
  useEffect(() => {
    const next = slides[(at + 1) % slides.length]?.card
    if (!next?.image) return
    const img = new Image()
    img.src = `${import.meta.env.BASE_URL}cards/${next.image}`
  }, [at, slides])

  const slide = slides[at]
  const card = slide.card
  const base = import.meta.env.BASE_URL

  return (
    <section
      ref={root}
      className="hero"
      aria-labelledby="hero-title"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node)) setPaused(false)
      }}
    >
      <div className="hero-text">
        <h1 id="hero-title" className="hero-title">
          The first card ever printed, for every character.
        </h1>
        <p className="hero-lede">
          Before the film or the game anyone remembers, there was a card. Here is the first one for
          each of {total} characters, with where it came from and what it sells for.
        </p>

        <div className={`hero-specimen${moved ? ' is-moving' : ''}`} key={moved ? slide.id : undefined}>
          {/* The recurring device of the whole catalogue: a year, and a
              hairline running from it to the edge. */}
          <p className="hero-year" aria-hidden="true">
            <span className="tabular">{card.year}</span>
          </p>
          <h2 className="hero-name">
            <Link to="/cards/$cardId" params={{ cardId: card.id }}>
              {card.character}
            </Link>
          </h2>
          <p className="hero-story">{slide.story}</p>
          <p className="hero-set">{slide.set}</p>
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
                if (i !== at) {
                  setMoved(true)
                  setAt(i)
                }
              }}
            >
              <img
                src={`${base}cards/thumbs/${s.card.image.replace(/\.jpg$/, '.webp')}`}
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

      <Link
        to="/cards/$cardId"
        params={{ cardId: card.id }}
        className="hero-card"
        aria-label={`${card.character}'s first card, ${card.year}`}
        tabIndex={-1}
      >
        <img
          key={card.id}
          className={moved ? 'is-moving' : undefined}
          src={`${base}cards/${card.image}`}
          alt=""
          width={800}
          height={1120}
          /* The largest thing on the front page, so the browser is told to
             fetch it first. Only the first card is; the rest are prefetched
             one ahead. */
          fetchPriority={at === 0 ? 'high' : 'auto'}
          decoding="async"
        />
      </Link>
    </section>
  )
}
