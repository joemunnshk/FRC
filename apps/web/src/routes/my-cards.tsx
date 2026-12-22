import { useState } from 'react'
import { createFileRoute, Link, notFound } from '@tanstack/react-router'
import { IS_APP, MEDIA_BASE } from '../lib/platform'
import { cards, headSrc, type Card } from '../lib/cards'
import { setMyCard, useMyCards, useMyCardsFailed, type MyCard, type MyList } from '../lib/myCards'
import { MY_CARDS_TITLE, usePageTitle } from '../lib/pageTitle'

/** The cards a person owns and wants. The website has no such page. */
export const Route = createFileRoute('/my-cards')({
  beforeLoad: () => {
    if (!IS_APP) throw notFound()
  },
  component: MyCardsPage,
})

const BY_ID = new Map(cards.map((c) => [c.id, c]))
const thumbSrc = (image: string) => `${MEDIA_BASE}cards/thumbs/${image.replace(/\.jpg$/, '.webp')}`
const SECTIONS: [MyList, string][] = [
  ['own', 'Cards I own'],
  ['want', 'Cards I want'],
]

function MyCardsPage() {
  usePageTitle(MY_CARDS_TITLE)
  const mine = useMyCards()
  const failed = useMyCardsFailed()
  return (
    <div className="new-page my-cards-page">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>
      <h1>My cards</h1>
      <p className="new-lede">
        {failed
          ? 'Your lists did not load. Close the app and open it again.'
          : mine?.length === 0
            ? 'Nothing saved yet. Open a card and tap “I own it” or “I want it”.'
            : 'Saved on this phone. Deleting the app deletes these lists.'}
      </p>
      {mine && SECTIONS.map(([list, title]) => {
        const entries = mine.filter((e) => e.list === list).sort((a, b) => b.at - a.at)
        if (!entries.length) return null
        const gone = entries.filter((e) => !BY_ID.has(e.id))
        return (
          <section key={list} className="new-day">
            <h2 className="new-date">
              {title}{' '}
              <span className="new-count">{entries.length}</span>
            </h2>
            {gone.length < entries.length && (
              <div className="card-grid">
                {entries.map((e) => BY_ID.get(e.id)).filter((c): c is Card => !!c).map((c) => <Tile key={c.id} card={c} />)}
              </div>
            )}
            {gone.map((e) => <Gone key={e.id} entry={e} />)}
          </section>
        )
      })}
    </div>
  )
}

function Tile({ card }: { card: Card }) {
  return (
    <Link to="/cards/$cardId/" params={{ cardId: card.id }} className="card-tile">
      <div className="tile-thumb">
        {card.image ? (
          <img src={thumbSrc(card.image)} alt={card.character} width={480} height={672} loading="lazy" decoding="async" />
        ) : (
          <span className="related-blank" aria-hidden="true">?</span>
        )}
      </div>
      <div className="card-tile-info">
        <div className="franchise">
          <span className="franchise-name">{card.franchise}</span>
          <span className="tile-year tabular">{card.year}</span>
        </div>
        <h2 className="tile-name">
          {headSrc(card) && <img className="head" src={headSrc(card)!} alt="" aria-hidden="true" width={34} height={34} loading="lazy" decoding="async" />}
          <span title={card.character}>{card.character}</span>
        </h2>
        <div className="tile-set" translate="no">{card.setInfo}</div>
      </div>
    </Link>
  )
}

/** A saved card whose entry has left the database, usually for an earlier first card. */
function Gone({ entry }: { entry: MyCard }) {
  const [error, setError] = useState(false)
  return (
    <div className="my-card-gone">
      <p>
        <strong>{entry.character}</strong>, {entry.year}. <span translate="no">{entry.setInfo}</span>
        <br />
        {error ? 'That did not save. Try again.' : 'This card is no longer listed in the database.'}
      </p>
      <button type="button" className="share-btn" onClick={async () => setError(!(await setMyCard(entry, null)))}>
        Remove
      </button>
    </div>
  )
}
