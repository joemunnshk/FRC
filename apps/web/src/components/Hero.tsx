import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { cards, TAB_LABELS, type Tab } from '../lib/cards'
import { thumbSrc } from '../lib/cardImages'
import { retryImage } from '../lib/retryImage'

const features = [
  [
    'star-wars-1977-topps',
    'Topps · Star Wars #1',
    'Luke opened the very first Star Wars set, just weeks after the film hit cinemas.',
  ],
  [
    'wolverine-1979-ping-pong',
    'Ping Pong · Super-Heróis #27',
    'This Brazilian gum sticker spells his name “Volverine.”',
  ],
  [
    'superman-1940-leader-novelty-1',
    'Leader Novelty · Superman #1',
    'His first card was printed on the back of a one-cent candy box.',
  ],
  [
    'pikachu-1996-club',
    'Bandai · Pokémon Club',
    'This Japanese sticker arrived in May 1996, months before the Pokémon trading card game.',
  ],
  [
    'sherlock-holmes-1902-ogdens-432',
    'Ogden’s · Guinea Gold #432',
    'The detective on this cigarette card is stage actor William Gillette.',
  ],
  [
    'harry-potter-2000-mystery-at-hogwarts',
    'Mattel · Mystery at Hogwarts',
    'Harry’s first card came inside a board game a year before his trading card game debuted.',
  ],
].flatMap(([id, issue, story]) => {
  const card = cards.find((c) => c.id === id)
  return card?.image ? [{ card, issue, story }] : []
})

function Spotlight({ pokemon }: { pokemon: boolean }) {
  const panel = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(() =>
    pokemon
      ? Math.max(
          0,
          features.findIndex((f) => f.card.franchise === 'Pokémon'),
        )
      : 0,
  )
  const [paused, setPaused] = useState(false)
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setPaused(motion.matches)
    sync()
    motion.addEventListener('change', sync)
    let inView = true
    const update = () => setVisible(inView && !document.hidden)
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      update()
    })
    if (panel.current) observer.observe(panel.current)
    document.addEventListener('visibilitychange', update)
    return () => {
      observer.disconnect()
      motion.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  useEffect(() => {
    if (!visible || paused || hover || focus || features.length < 2) return
    const timer = window.setTimeout(() => setIndex((index + 1) % features.length), 6000)
    return () => window.clearTimeout(timer)
  }, [visible, paused, hover, focus, index])

  if (!features.length) return null
  return (
    <div
      className="featured"
      ref={panel}
      role="region"
      aria-label="Featured rookies"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') setHover(true)
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
      }}
    >
      {features.map(({ card, issue, story }, i) => (
        <Link
          key={card.id}
          className="spotlight"
          inert={index !== i}
          aria-hidden={index !== i}
          to="/cards/$cardId/"
          params={{ cardId: card.id }}
        >
          <img
            width="159"
            height="222"
            fetchPriority={i === index ? 'high' : 'low'}
            onError={retryImage}
            src={thumbSrc(card.image)}
            alt=""
          />
          <div>
            <small>
              Featured rookie · {card.character === 'Sherlock Holmes' ? 'c. ' : ''}
              {card.year}
            </small>
            <strong>{card.character}</strong>
            <b>{issue}</b>
            <p>{story}</p>
          </div>
          <svg
            aria-hidden="true"
            width="17"
            height="17"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M3 17 17 3M4 3h13v13" />
          </svg>
        </Link>
      ))}
      <div className="feature-controls">
        <div className="feature-dots">
          {features.map(({ card }, i) => (
            <button
              key={card.id}
              type="button"
              aria-label={'Show ' + card.character}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label={paused ? 'Play rotation' : 'Pause rotation'}
          onClick={() => {
            if (paused) {
              setHover(false)
              setFocus(false)
            }
            setPaused(!paused)
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20">
            {paused ? <path d="M6 4l10 6-10 6Z" fill="currentColor" /> : <path d="M7 4v12m6-12v12" />}
          </svg>
        </button>
        <button
          type="button"
          aria-label="Previous rookie"
          onClick={() => setIndex((index + features.length - 1) % features.length)}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20">
            <path d="M13 4l-6 6 6 6" />
          </svg>
        </button>
        <button type="button" aria-label="Next rookie" onClick={() => setIndex((index + 1) % features.length)}>
          <svg aria-hidden="true" viewBox="0 0 20 20">
            <path d="M7 4l6 6-6 6" />
          </svg>
        </button>
      </div>
    </div>
  )
}

export function Hero({ tab }: { tab: Tab }) {
  return (
    <section className="archive-intro">
      <div>
        <h1>{tab === 'rookies' ? 'The rookie card archive' : TAB_LABELS[tab]}</h1>
        <p>Explore the first official trading cards of fictional characters.</p>
        <nav className="archive-links" aria-label="About the archive">
          <Link to="/method/">What counts as a rookie card?</Link>
          <Link to="/new/">What’s new</Link>
        </nav>
      </div>
      <Spotlight key={tab} pokemon={tab === 'pokemon'} />
    </section>
  )
}
