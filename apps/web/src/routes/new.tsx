import { useState } from 'react'
import { MEDIA_BASE } from '../lib/platform'
import { createFileRoute, Link } from '@tanstack/react-router'
import { cards, hasPicture, headSrc, type Card } from '../lib/cards'
import added from '../data/added.json'
import { NEW_TITLE, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/new')({
  component: NewPage,
})

/**
 * The characters most recently added to the collection, newest first.
 *
 * A returning visitor had no way to tell what had changed since last time:
 * every list sorts by year or price, so a card added today lands somewhere in
 * the middle. The dates come from added.json, which scripts/added-dates.py
 * builds from git history, so a card keeps the date it first appeared.
 *
 * Only characters are listed (the Rookies and Pokémon lists), and only those
 * with a photograph. Stand-ins and alternates are other cards for someone
 * already here, not news.
 */
const DATES = added as Record<string, string>
const STEP = 120

const thumbSrc = (image: string) =>
  `${MEDIA_BASE}cards/thumbs/${image.replace(/\.jpg$/, '.webp')}`

const fmt = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

const LIST: Card[] = cards
  .filter((c) => DATES[c.id] && hasPicture(c) && (c.categories || []).some((k) => k === 'rookies' || k === 'pokemon'))
  .sort((a, b) => DATES[b.id].localeCompare(DATES[a.id]) || a.character.localeCompare(b.character))

function NewPage() {
  usePageTitle(NEW_TITLE)
  const [shown, setShown] = useState(STEP)
  const visible = LIST.slice(0, shown)
  const groups: { day: string; items: Card[] }[] = []
  for (const c of visible) {
    const day = DATES[c.id]
    if (groups.at(-1)?.day !== day) groups.push({ day, items: [] })
    groups.at(-1)!.items.push(c)
  }

  return (
    <div className="new-page">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>
      <h1>Recently added</h1>
      <p className="new-lede">The characters most recently added to the collection, newest first.</p>
      {groups.map((g, gi) => (
        <section key={g.day} className="new-day">
          <h2 className="new-date">
            {fmt(g.day)} <span className="new-count">{g.items.length} {g.items.length === 1 ? 'card' : 'cards'}</span>
          </h2>
          <div className="card-grid">
            {g.items.map((card, i) => (
              <Link key={card.id} to="/cards/$cardId/" params={{ cardId: card.id }} className="card-tile">
                <div className="tile-thumb">
                  <img src={thumbSrc(card.image)} alt={card.character} width={480} height={672} loading={gi === 0 && i < 4 ? 'eager' : 'lazy'} decoding="async" />
                </div>
                <div className="card-tile-info">
                  <div className="franchise">
                    <span className="franchise-name">{card.franchise}</span>
                    <span className="tile-year tabular">{card.year}</span>
                  </div>
                  <h2 className="tile-name">
                    {headSrc(card) && (
                      <img className="head" src={headSrc(card)!} alt="" aria-hidden="true" width={28} height={28} loading="lazy" decoding="async" />
                    )}
                    <span title={card.character}>{card.character}</span>
                  </h2>
                  <div className="tile-set" translate="no">
                    {card.setInfo}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {shown < LIST.length && (
        <button type="button" className="new-more" onClick={() => setShown(shown + STEP)}>
          Show more
        </button>
      )}
    </div>
  )
}
