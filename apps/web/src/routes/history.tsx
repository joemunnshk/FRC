import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import STOPS from '../data/timeline.json'
import { cards } from '../lib/cards'
import { HISTORY_TITLE, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/history')({
  component: HistoryPage,
})

type Credit = { what: string; name: string; url: string }
type Stop = {
  kind: 'old' | 'first'
  id?: string
  year: number
  date: string
  name: string
  text: string
  set?: string
  credit: Credit | null
  image?: string
  w?: number
  h?: number
  /** A card turned upright for the gallery: quarter turns back to how it was printed. */
  turn?: number
}

const stops = STOPS as Stop[]
const firstAt = stops.findIndex((s) => s.kind === 'first')

/* The line runs blue to red, as the site's own mark does. */
const RAMP = ['#0B82F9', '#49BBF4', '#F3F5E8', '#F3C309', '#F7B70D', '#EC7808', '#F0452F']
const firsts = stops.length - firstAt
const colour = (i: number) =>
  i < firstAt ? '#8c8a80' : RAMP[Math.min(RAMP.length - 1, Math.floor(((i - firstAt) / firsts) * RAMP.length))]

/* Every card in the collection, by the decade it came out. */
const decades = new Map<number, number>()
for (const c of cards) {
  if (typeof c.year !== 'number') continue
  const d = Math.floor(c.year / 10) * 10
  decades.set(d, (decades.get(d) ?? 0) + 1)
}
const decadeRows = [...decades].sort((a, b) => a[0] - b[0])
const busiest = decadeRows.reduce((a, b) => (b[1] > a[1] ? b : a))

/**
 * A thousand years of cards on one line (Joe, 22 Dec 2026): the oldest
 * cards that survive, none of them anyone's rookie card, then the first card
 * of the characters everyone knows. The data is src/data/timeline.json,
 * written by scripts/timeline.py.
 */
function HistoryPage() {
  usePageTitle(HISTORY_TITLE)
  const base = import.meta.env.BASE_URL
  const lineRef = useRef<HTMLElement>(null)
  const [year, setYear] = useState(stops[0].year)
  const [live, setLive] = useState(false)

  useEffect(() => {
    const line = lineRef.current
    if (!line) return
    const items = [...line.querySelectorAll<HTMLElement>('.tl-stop')]
    /* Pictures rise into place as they arrive. Without scripts they simply show. */
    setLive(true)
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && e.target.classList.add('is-in')),
      { rootMargin: '0px 0px -12% 0px' },
    )
    items.forEach((el) => io.observe(el))
    /* The big year behind the line counts between the stops either side of
       the middle of the window. */
    let frame = 0
    const update = () => {
      frame = 0
      const mid = window.innerHeight / 2
      let before: [number, number] | null = null
      let after: [number, number] | null = null
      for (const el of items) {
        const r = el.getBoundingClientRect()
        const y = r.top + r.height / 2
        const at = Number(el.dataset.year)
        if (y <= mid) before = [y, at]
        else {
          after = [y, at]
          break
        }
      }
      if (!before) setYear(stops[0].year)
      else if (!after) setYear(before[1])
      else {
        const t = Math.max(0, ((mid - before[0]) / (after[0] - before[0]) - 0.35) / 0.65)
        setYear(Math.round(before[1] + (after[1] - before[1]) * t))
      }
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    update()
    return () => {
      io.disconnect()
      removeEventListener('scroll', onScroll)
      removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  const fan = ['history/turfan-c1400.jpg', 'cards/don-quixote-1819-cartes-a-rire-knave-diamonds.jpg', 'cards/batman-1966-topps-psa.jpg', 'cards/lorcana-tfc-001.jpg']

  return (
    <div className={live ? 'timeline is-live' : 'timeline'}>
      <header className="tl-top">
        <div className="tl-fan" aria-hidden="true">
          {fan.map((src, i) => (
            <img key={src} src={`${base}${src}`} alt="" style={{ transform: `rotate(${[-24, -8, 8, 24][i]}deg)` }} />
          ))}
        </div>
        <h1>A thousand years of cards</h1>
        <p>
          The oldest cards that survive, then the first card of the characters everyone knows. Scroll down to see when,
          and how odd it usually was.
        </p>
      </header>

      <main className="tl-line" ref={lineRef}>
        <div className="tl-year tabular" aria-hidden="true">
          {year}
        </div>
        {stops.map((s, i) => (
          <div key={s.id ?? s.name} className="tl-group">
            {i === firstAt && (
              <section className="tl-turn">
                <h2>Then came the characters</h2>
                <p>
                  The cards above show suit signs, real people and allegories. In 1819 a character from a story appears
                  on a card, and every card from here on is a first.
                </p>
              </section>
            )}
            <article
              className={`tl-stop tl-${s.kind}`}
              data-year={s.year}
              style={{ '--k': colour(i), '--r': `${i % 2 ? -5 : 5}deg` } as React.CSSProperties}
            >
              <Picture stop={s} base={base} />
              <div className="tl-text">
                <p className="tl-date">{s.date}</p>
                <h2>{s.id ? <Link to="/cards/$cardId/" params={{ cardId: s.id }}>{s.name}</Link> : s.name}</h2>
                <p className="tl-hook">{s.text}</p>
                {(s.set || s.credit) && (
                  <p className="tl-small">
                    {s.set}
                    {s.set && s.credit && <br />}
                    {s.credit && (
                      <>
                        {s.credit.what}{' '}
                        <a href={s.credit.url} target="_blank" rel="noreferrer">
                          {s.credit.name}
                        </a>
                      </>
                    )}
                  </p>
                )}
              </div>
            </article>
          </div>
        ))}
      </main>

      <section className="tl-end">
        <h2>Then the {busiest[0]}s happened</h2>
        <p>
          Every card in the Fictional Rookie Cards archive, counted by the decade it came out. Some characters have more
          than one entry.
        </p>
        <div className="tl-bars">
          {decadeRows.map(([d, n], i) => (
            <div key={d}>
              <span>{d}s</span>
              <span style={{ '--k': i % 2 ? '#0B82F9' : '#0D57FB' } as React.CSSProperties}>
                <i style={{ width: `${(n / busiest[1]) * 84}%` }} />
                <b className="tabular">{n.toLocaleString('en-GB')}</b>
              </span>
            </div>
          ))}
        </div>
        <Link to="/" className="tl-cta">
          See every first card
        </Link>
      </section>
    </div>
  )
}

function Picture({ stop: s, base }: { stop: Stop; base: string }) {
  if (!s.image) {
    return (
      <div className="tl-pic">
        <span className="tl-none">No picture survives</span>
      </div>
    )
  }
  const img = (
    <img
      src={`${base}${s.image}`}
      width={s.w}
      height={s.h}
      loading="lazy"
      decoding="async"
      alt={s.kind === 'first' ? `First card of ${s.name}, ${s.year}` : s.name}
    />
  )
  const frame = (
    <span
      className={`tl-frame${s.turn ? ' is-turned' : ''}${s.kind === 'first' ? ' is-card' : ''}`}
      style={s.turn ? ({ '--turn': `${s.turn * 90}deg` } as React.CSSProperties) : { '--q': (s.w! / s.h!).toFixed(3) } as React.CSSProperties}
    >
      {img}
    </span>
  )
  return s.id ? (
    <Link to="/cards/$cardId/" params={{ cardId: s.id }} className="tl-pic" tabIndex={-1} aria-hidden="true">
      {frame}
    </Link>
  ) : (
    <div className="tl-pic">{frame}</div>
  )
}
