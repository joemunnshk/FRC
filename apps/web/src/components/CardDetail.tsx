import { franchiseLabel } from '../lib/franchiseLabel'
import { thumbSrc, photoSrc } from '../lib/cardImages'
import { Link, useNavigate } from '@tanstack/react-router'
import { cardFacts } from '../lib/cardFacts'
import { leadsFor } from '../lib/research'
import { mercariQuery } from '../lib/mercari'
import { useEffect, useMemo, useState } from 'react'
import {
  cardImages,
  cardStatus,
  CERT_LOOKUP,
  type Card,
  buyQuery,
  isJapaneseIssue,
  EBAY_SEARCH,
  EBAY_DISCLOSURE,
  MERCARI_SEARCH,
  dexArt,
  type Tab,
  headlinePrice,
} from '../lib/cardBasics'
import type { CardContext, CardRef } from '../lib/cardContext'
import type { CardDetail as CardDetailData } from '../lib/cardDetails'
import { getCardDisplay } from '../lib/cardDisplay'
import { SUBMISSIONS_OPEN } from '../lib/submit'
import { getUniverse } from '../lib/universes'
import { retryImage } from '../lib/retryImage'
import { PriceLadder } from './PriceLadder'
import { ShareButton } from './ShareButton'
import { goBackToList, savedList } from '../lib/backToList'

export interface CardDetailProps {
  /**
   * The prose may not be here yet. Everything above "The card" — the
   * photograph, the name, the set line, the open question, the price — is in
   * the list data the page already has, so it draws immediately; the
   * description and what follows it arrive with the separate prose chunk.
   *
   * This is what stops the overlay opening as an empty sheet and filling in
   * a beat later, which reads as a flicker and is what it was doing on a
   * cold load of a ?card= link.
   */
  card: Card & Partial<CardDetailData>
  /**
   * Set only when this is rendered inside the gallery's overlay. The page
   * navigates between cards; the overlay swaps the card under it without
   * leaving the grid, so the prev/next pager and the arrow keys have to ask
   * rather than assume.
   */
  onOpenCard?: (id: string) => void
  /** The other cards this entry points to. See lib/cardContext. */
  context: CardContext
}

/** The note's first sentence, for the closed summary of a long note. */
const firstSentence = (t: string) => {
  const m = t.match(/^.{20,220}?[.?!](?=\s)/)
  return m ? m[0] : `${t.slice(0, 160)}…`
}

export function CardDetail({ card, onOpenCard, context }: CardDetailProps) {
  const display = getCardDisplay(card)
  const facts = cardFacts(card)
  const leads = leadsFor(card)
  const universe = getUniverse(card.franchise)
  const navigate = useNavigate()
  /* Previous and next follow the list this card was opened from (saved by
     the list in sessionStorage), read after hydration so the prerendered
     page and the first client render agree. */
  const [fromTab, setFromTab] = useState<Tab | null>(null)
  useEffect(() => {
    const saved = savedList()
    if (!saved) return
    const first = new URL(saved.href, location.origin).pathname.split('/').filter(Boolean)[0]
    const tab: Record<string, Tab> = { franchise: 'universe', universe: 'universe', tcg: 'tcg', pokemon: 'pokemon', rookies: 'rookies' }
    setFromTab(first ? (tab[first] ?? null) : 'rookies')
  }, [])
  const place = (fromTab && context.lists?.[fromTab]) || context
  const { prev, next, position, total } = place

  /* Random on the card's own page, which is where a phone lands after
     tapping a card (the overlay, with its own Random, is desktop only).
     It rolls from the list the reader came from, with that list's hide
     boxes, and leaves out Pokémon unless that list was the Pokédex, the
     same as the list's Random. The collection is fetched on the tap, so
     the page itself still loads one small file. */
  async function openRandom() {
    const { cardsInTab, pokemonListTcg } = await import('../lib/cards')
    const saved = savedList()
    const q = saved ? new URL(saved.href, location.origin).searchParams : null
    const on = (k: string) => q?.get(k) === 'true'
    const hide = { stickers: on('cards'), oddballs: on('odd'), cameos: on('cameo') }
    const tab = fromTab ?? 'rookies'
    const list = tab === 'pokemon' && on('tcg') ? pokemonListTcg : cardsInTab(tab, hide)
    const pool = list.filter(
      (c) =>
        !c.virtual &&
        c.id !== card.id &&
        (tab === 'pokemon' || (c.franchise !== 'Pokémon' && !c.categories.includes('pokemon'))),
    )
    if (!pool.length) return
    const pick = pool[Math.floor(Math.random() * pool.length)]
    navigate({ to: '/cards/$cardId/', params: { cardId: pick.id } })
  }

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) return
      const to = e.key === 'ArrowLeft' ? prev : e.key === 'ArrowRight' ? next : undefined
      if (!to) return
      e.preventDefault()
      if (onOpenCard) onOpenCard(to.id)
      else navigate({ to: '/cards/$cardId/', params: { cardId: to.id } })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [prev, next, navigate])

  const pairs = context.pairs
  const dexEntry = context.dex ? { ...card, dex: context.dex } : undefined

  const price = headlinePrice(card)

  return (
    <div className="detail-page">
      <div className="detail-top">
      <Link
        to="/"
        className="back-link"
        viewTransition
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          if (goBackToList()) {
            e.preventDefault()
            return
          }
          const saved = savedList()
          if (saved && saved.href !== '/') {
            e.preventDefault()
            navigate({ href: saved.href })
          }
        }}
      >
        ← Back to all cards
      </Link>
      {!onOpenCard && (
        <button type="button" className="detail-random topbar-random" onClick={openRandom}>
          <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true">
            <rect x="0.75" y="0.75" width="14.5" height="14.5" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="4.6" cy="4.6" r="1.25" /><circle cx="11.4" cy="4.6" r="1.25" /><circle cx="8" cy="8" r="1.25" /><circle cx="4.6" cy="11.4" r="1.25" /><circle cx="11.4" cy="11.4" r="1.25" />
          </svg>
          <span className="topbar-random-text">Random FRC</span>
        </button>
      )}
      </div>

      <div className="detail-layout">
        {/* The "No card ever released" label that sat on the placeholder said
            what the hatched panel, the mark and the reason below it already
            say, all in one viewport. The gallery tile keeps its label, where
            it is the only explanation there is. */}
        {card.image ? (
          <CardPhotos card={card} />
        ) : dexEntry ? (
          /* A Pokémon whose first card is named but not yet photographed:
             its official artwork in black and white, the same placeholder
             as its tile, rather than a question mark that says nothing is
             known. */
          <div className="no-card-art dex-card-art">
            <img className="dex-art" src={dexArt(dexEntry)!} alt="" width={240} height={240} />
            <span className="dex-uncarded">Photograph still to come</span>
          </div>
        ) : (
          <div className="no-card-art">
            <strong>{card.character}</strong>
            {cardStatus(card) === 'named' ? (
              <span className="missing-set">{card.year} · {card.setInfo}</span>
            ) : (
              <span>{cardStatus(card) === 'none' ? 'No card ever released' : 'No card identified yet'}</span>
            )}
          </div>
        )}

        <div className="detail-info">
          <div className="year-line">
            <span className="year">{card.year}{card.estimatedYear ? '?' : ''}</span>
          </div>
          <h1>{display.title}</h1>
          {card.hook && <p className="detail-hook">{card.hook}</p>}
          {/* The universe leads, but the exact franchise is the more useful fact
              — Belle reads "Disney · Beauty and the Beast" — so keep both here. */}
          {(universe || SUBMISSIONS_OPEN) && (
            <div className="franchise-row">
              {universe && (
                <div className="franchise">
                  {franchiseLabel(universe)}
                  {card.franchise.trim() !== universe && ` · ${franchiseLabel(card.franchise.trim())}`}
                </div>
              )}
            </div>
          )}
          <div className="detail-actions">
            {price && (
              <p className="detail-price">
                <strong>{price.figure}</strong> {price.label}
              </p>
            )}
            <ShareButton
              path={`/cards/${card.id}/`}
              text={`${display.title}: ${card.categories.includes('related-only') ? 'related card' : card.estimatedYear ? 'provisional first card' : 'first card'}, ${card.year}.${card.hook ? ` ${card.hook}` : ''}`}
            />
          </div>
          {/* A set name is an identifier, not prose: "Gum Inc." and "No.006
              リザードン" have to survive a reader's auto-translate intact or
              the line stops naming the card it describes. */}
          <div className="meta" translate="no">
            {card.setInfo}
          </div>

          <div className="entry-links">
            {!card.image && cardStatus(card) === 'named' && SUBMISSIONS_OPEN && (
              <Link to="/contribute/" search={{ card: card.id, kind: 'photo' }}>Image wanted · Send a photo</Link>
            )}
            <Link to="/method/">What counts as a rookie card?</Link>
          </div>
          {facts.length > 1 && (
            <dl className="card-facts" translate="no">
              {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          )}
          {leads.length > 0 && (
            <Link className="research-action" to="/help/" search={{ card: card.id }}>
              Help solve {leads.length === 1 ? 'this question' : 'these questions'} →
            </Link>
          )}
          {card.noCardReason && <div className="no-card-note">{card.noCardReason}</div>}

          {card.mention && (
            <aside className="card-note">
              <span className="card-note-label">{card.mention.title}</span>
              <p>
                {card.mention.text}{' '}
                <a href={card.mention.url} target="_blank" rel="noreferrer">
                  {card.mention.link}
                </a>
              </p>
            </aside>
          )}

          {pairs.map((pair) => (
            <aside className="card-note" key={pair.card.id}>
              <span className="card-note-label">{pair.label}</span>
              <p>
                <Link to="/cards/$cardId/" params={{ cardId: pair.card.id }}>
                  {pair.card.setInfo}
                </Link>
              </p>
            </aside>
          ))}

          {card.description !== undefined && (
            <>
            <h2 className="field-label">The card</h2>
            {/* Most descriptions are a single block, but the longer ones —
                where a card's claim has to be set against a rival claim —
                were an unbroken wall. A blank line in the data now breaks
                the paragraph, and a description without one renders exactly
                as it did before. */}
            <div className="field-value">
              {card.description!.split('\n\n').map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            {card.funFacts && card.funFacts.length > 0 && (
              <>
                <h2 className="field-label">Notes</h2>
                <ul className="fact-list">
                  {card.funFacts!.map((fact, i) => (
                    <li key={i}>{fact}</li>
                  ))}
                </ul>
              </>
            )}

          {/* The research note follows the card's story rather than leading
              it: a reader meets the card first and the open question after.
              A long one sits closed behind its first sentence (UI review,
              12 Dec 2026). */}
          {card.note && (
            card.note.length > 280 ? (
              <details className="card-note card-note-long">
                <summary>
                  <span className="card-note-label">
                    {card.noteKind === 'info' ? 'Note' : 'Open question'}
                  </span>
                  <span className="card-note-lead">{firstSentence(card.note)}</span>
                </summary>
                <p>{card.note}</p>
              </details>
            ) : (
              <aside className="card-note">
                <span className="card-note-label">
                  {card.noteKind === 'info' ? 'Note' : 'Open question'}
                </span>
                <p>{card.note}</p>
              </aside>
            )
          )}

            <h2 className="field-label">{card.image ? 'Estimated value' : 'Collectibility'}</h2>
            {/* One row per grade: the median ungraded sale the list quotes,
                then each grade from the top. The prose that qualifies it
                follows. */}
            <PriceLadder card={card} graded={card.gradedPrices} />
            <div className="value-badge">{card.estimatedValue}</div>

            {/* Graded sales and the certified copy in the photograph. Only a
                minority of cards have either, so the whole block is optional
                rather than a row of empty columns on every page.

                It sits behind a disclosure now. The figure most readers want is
                the raw one above — what an ungraded copy sells for — and the
                grade ladder underneath it was answering a question they had not
                asked yet, in more numbers than the headline itself. Open it and
                it is all still here, in the same order. Native <details>, so it
                works without JavaScript and a keyboard opens it with Enter. */}
            {(card.exampleCert || card.psaPop) && (
              <details className="graded-detail">
                <summary>
                  <h2 className="field-label">Population and the copy shown</h2>
                  <span className="graded-summary-note">
                    {card.psaPop
                      ? `PSA pop ${card.psaPop.total.toLocaleString()}`
                      : 'the copy shown'}
                  </span>
                </summary>
                {/* What PSA has actually certified. It is not how many exist —
                    most copies of most cards were never sent in — so the line
                    says "graded", and carries the date, because these counts
                    only ever rise. */}
                {card.psaPop && (
                  <div className="pop-block">
                    <p className="pop-line">
                      PSA has graded <strong>{card.psaPop.total.toLocaleString()}</strong> of this
                      card.
                    </p>
                    <ul className="pop-ladder">
                      {Object.entries(card.psaPop.byGrade)
                        .sort((a, b) => Number(b[0]) - Number(a[0]))
                        .map(([grade, count]) => (
                          <li key={grade}>
                            <span className="pop-grade" translate="no">
                              {grade}
                            </span>
                            <span className="pop-count tabular">{count.toLocaleString()}</span>
                          </li>
                        ))}
                    </ul>
                    <p className="pop-asof">
                      PSA population report, read {card.psaPop.checked}.{' '}
                      <a href={card.psaPop.source} target="_blank" rel="noreferrer">
                        The report
                      </a>
                    </p>
                  </div>
                )}

                {card.exampleCert && (
                  <p className="cert-line">
                    The copy shown is{' '}
                    <span translate="no">
                      {card.exampleCert.grader} {card.exampleCert.grade}
                    </span>
                    {/* No cert number where the label could not be read; a link
                        that leads nowhere is worse than no link. */}
                    {card.exampleCert.cert ? (
                      <>
                        , cert{' '}
                        <span translate="no">
                          {CERT_LOOKUP[card.exampleCert.grader] ? (
                            <a
                              href={CERT_LOOKUP[card.exampleCert.grader]!(card.exampleCert.cert)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {card.exampleCert.cert}
                            </a>
                          ) : (
                            card.exampleCert.cert
                          )}
                        </span>
                      </>
                    ) : null}
                    .
                  </p>
                )}
              </details>
            )}

            {/* Somewhere to go next. The site values the card; the obvious
                question after that is where one is, and a search link answers it
                without this collection pretending to be a shop or vouching for
                any particular seller. Japanese issues barely appear on eBay, so
                those get Mercari too. */}
            {card.image && (
              <>
                <h2 className="field-label">Find one</h2>
                <p className="buy-row">
                  <a
                    className="buy-link"
                    href={EBAY_SEARCH(buyQuery(card), 'frc-card')}
                    target="_blank"
                    rel="sponsored noreferrer nofollow"
                  >
                    Search eBay
                  </a>
                  {isJapaneseIssue(card) && (
                    <a
                      className="buy-link"
                      href={MERCARI_SEARCH(mercariQuery(card))}
                      target="_blank"
                      rel="noreferrer nofollow"
                    >
                      Search Mercari Japan
                    </a>
                  )}
                </p>
                <p className="buy-disclosure">{EBAY_DISCLOSURE}</p>
              </>
            )}

            {card.credit && (
              <>
                <h2 className="field-label">Credit</h2>
                <p>
                  {card.credit.what}{' '}
                  <a href={card.credit.url} target="_blank" rel="noreferrer">
                    {card.credit.name}
                  </a>
                  {/* Only where the owner has said yes. Other credits name a
                      photograph's source without claiming leave to use it. */}
                  {card.credit.permission ? ', used with permission.' : '.'}
                </p>
              </>
            )}

            {card.sources && card.sources.length > 0 && (
              <>
                <h2 className="field-label">Sources</h2>
                <ul className="source-list">
                  {card.sources!.map((source) => (
                    <li key={source.url}>
                      <a href={source.url} target="_blank" rel="noreferrer">
                        {source.label.replace(' — ', ': ')}
                      </a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            </>
          )}
        </div>
      </div>

      {/* Where to go next from here: the other characters on this very card,
          then more first cards from the franchise, with a link to all of
          them. Card pages are where search engines land, and without this
          each one was a dead end (UI review, 12 Dec 2026). */}
      {context.sameCard.length > 0 && (
        <RelatedRow
          title={`Also on this card`}
          cards={context.sameCard}
          onOpenCard={onOpenCard}
        />
      )}
      {context.sameSet?.length > 0 && (
        <RelatedRow title="More from this set" cards={context.sameSet} onOpenCard={onOpenCard} />
      )}
      {context.related.length > 0 && (
        <RelatedRow
          title={`More first cards from ${franchiseLabel(context.franchise?.name ?? universe)}`}
          cards={context.related}
          onOpenCard={onOpenCard}
          more={context.franchise}
        />
      )}

      <nav className="card-pager" aria-label="Browse cards">
        {/* Inside the overlay these swap the card under it rather than
            navigating; on the card's own page they navigate. Modifier and
            middle clicks are left to the browser either way. */}
        {prev ? (
          <Link
            to="/cards/$cardId/"
            params={{ cardId: prev.id }}
            className="pager-link prev"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
              if (!onOpenCard) return
              e.preventDefault()
              onOpenCard(prev.id)
            }}
          >
            <span className="pager-dir">← Previous</span>
            <span className="pager-name">
              {prev.character} <span className="pager-year">{prev.year}</span>
            </span>
          </Link>
        ) : (
          <span />
        )}

        <span className="pager-position">
          {position} / {total}
        </span>

        {next ? (
          <Link
            to="/cards/$cardId/"
            params={{ cardId: next.id }}
            className="pager-link next"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
              if (!onOpenCard) return
              e.preventDefault()
              onOpenCard(next.id)
            }}
          >
            <span className="pager-dir">Next →</span>
            <span className="pager-name">
              {next.character} <span className="pager-year">{next.year}</span>
            </span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  )
}

/**
 * The card, and whatever else was photographed with it.
 *
 * Almost every entry has one picture, and for those this is exactly what was
 * here before: one <img>, priority-hinted, no controls, no extra bytes. The
 * controls appear only when there is somewhere to go.
 *
 * One <img> whose src changes, rather than a strip of them. It keeps the
 * view-transition-name that animates a tile into this page (which is bound to
 * `img:first-of-type`), it keeps the LCP hint on the one picture that is the
 * reason the page exists, and it means the eight supporting photographs of an
 * entry like the Digimon No.00 folder cost nothing until someone asks for the
 * second one.
 */
function CardPhotos({ card }: { card: Card }) {
  const photos = useMemo(() => cardImages(card), [card])
  const [at, setAt] = useState(0)

  /* A different card under the same component — the overlay's pager swaps it
     without unmounting — must start at its own first photograph, not at
     whatever index the last one was left on. */
  useEffect(() => setAt(0), [card.id])

  const show = Math.min(at, photos.length - 1)
  const photo = photos[show]
  const many = photos.length > 1
  const step = (by: number) => setAt((i) => (i + by + photos.length) % photos.length)

  /* Quarter turns, for reading a card printed sideways, a slab label, or the
     back. Each photograph starts upright: a turn belongs to the picture it was
     made on, not to the next one. */
  const [turn, setTurn] = useState(0)
  useEffect(() => setTurn(0), [card.id, show])

  return (
    <div className={`card-photos${many ? ' has-more' : ''}`}>
      {/* The frame stays still and the card turns inside it. A sideways card
          is scaled to the frame's width so none of it is cut off. Transform
          only, so nothing around it moves. */}
      <div className="photo-stage">
      <img
        style={turn ? { transform: `rotate(${turn * 90}deg)${turn % 2 ? ' scale(0.714)' : ''}` } : undefined}
        /* Every card file is 800x1120. A supporting photograph keeps the
           shape it was shot at and is letterboxed into the same frame by
           object-fit, so the box never changes size between pictures. */
        src={photoSrc(photo.file)}
        onError={retryImage}
        alt={show === 0 ? `${card.character}${card.categories.includes('related-only') ? '' : '’s first card'}: ${card.setInfo}` : `${card.character}: ${photo.caption}`}
        width={800}
        height={1120}
        /* The hint belongs to the first photograph only: it is the LCP
           candidate. The others are fetched when someone asks for them. */
        fetchPriority={show === 0 ? 'high' : 'auto'}
        decoding="async"
      />
        <button
          type="button"
          className="photo-rotate"
          onClick={() => setTurn((t) => t + 1)}
          aria-label="Rotate the card a quarter turn"
          title="Rotate"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M20 11a8 8 0 1 0-2.34 5.66" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            <path d="M20 4v7h-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {many && (
        <>
          {/* Arrow keys work while anything in here has focus, rather than
              window-wide: on a card page the window's arrows belong to the
              page, and on the overlay they would fight the card pager. */}
          <div
            className="photo-controls"
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                e.preventDefault()
                step(-1)
              }
              if (e.key === 'ArrowRight') {
                e.preventDefault()
                step(1)
              }
            }}
          >
            <button type="button" className="photo-step" onClick={() => step(-1)} aria-label="Previous photograph">
              ←
            </button>
            <div className="photo-dots" role="group" aria-label="Photographs">
              {photos.map((p, i) => (
                <button
                  key={p.file}
                  type="button"
                  className={`photo-dot${i === show ? ' on' : ''}`}
                  aria-current={i === show}
                  aria-label={`${i + 1}. ${p.caption}`}
                  onClick={() => setAt(i)}
                />
              ))}
            </div>
            <button type="button" className="photo-step" onClick={() => step(1)} aria-label="Next photograph">
              →
            </button>
          </div>
          {/* Every caption is laid out in the same cell and only the current
              one is shown, so the cell is as tall as this card's longest
              caption and the page under it never moves as you step through.
              A fixed two-line reserve was not enough: the Mickey Mouse
              entry's second caption runs to three lines and pushed the text
              under the photograph down 42px. */}
          <div className="photo-caption-cell">
            {photos.map((p, i) => (
              <p key={p.file} className="photo-caption photo-caption-ghost" aria-hidden="true">
                <span className="photo-count">
                  {i + 1}/{photos.length}
                </span>{' '}
                {p.caption}
              </p>
            ))}
            {/* role="status" so the caption is announced on change rather
                than silently replaced under a reader. */}
            <p className="photo-caption" role="status">
              <span className="photo-count">
                {show + 1}/{photos.length}
              </span>{' '}
              {photo.caption}
            </p>
          </div>
        </>
      )}
    </div>
  )
}


function RelatedRow({
  title,
  cards,
  onOpenCard,
  more,
}: {
  title: string
  cards: CardRef[]
  onOpenCard?: (id: string) => void
  more?: { name: string; slug: string; count: number }
}) {
  return (
    <section className="related-row" aria-label={title}>
      <div className="related-head">
        <h2 className="field-label">{title}</h2>
        {more && (
          <Link to="/franchise/$slug/" params={{ slug: more.slug }} className="related-all">
            All {more.count} →
          </Link>
        )}
      </div>
      <ul className="related-list">
        {cards.map((c) => (
          <li key={c.id}>
            <Link
              to="/cards/$cardId/"
              params={{ cardId: c.id }}
              className="related-card"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                if (!onOpenCard) return
                e.preventDefault()
                onOpenCard(c.id)
              }}
            >
              {c.image ? (
                <img src={thumbSrc(c.image)} alt="" loading="lazy" width={480} height={672} />
              ) : (
                <span className="related-blank" aria-hidden="true">?</span>
              )}
              <span className="related-name">{c.character}</span>
              <span className="related-year">{c.year}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
