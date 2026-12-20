import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { headSrc, type Card } from '../lib/cards'
import { dailyPairs, puzzleNumber } from '../lib/daily'
import { DAILY_TITLE, usePageTitle } from '../lib/pageTitle'
import { retryImage } from '../lib/retryImage'
import { ShareButton } from '../components/ShareButton'
import HOOKS from '../data/hooks.json'

export const Route = createFileRoute('/daily')({
  component: DailyPage,
})

const STORE = 'frc-daily'
const hooks = HOOKS as Record<string, string>
const photo = (card: Card) => `${import.meta.env.BASE_URL}cards/${card.image}`

/** Every gap in the game is at least three years. */
const gap = (p: { left: Card; right: Card }) => `${Math.abs(p.left.year - p.right.year)} years apart.`

/**
 * Which came first? Two characters, five times a day.
 *
 * The question shows only a face and a name. The card comes after the answer,
 * because a PSA or CGC label prints the year (Joe, 20 Dec 2026).
 */
function DailyPage() {
  usePageTitle(DAILY_TITLE)
  /* The date is the reader's, so the puzzle is drawn after the page loads. */
  const [puzzle, setPuzzle] = useState<number | null>(null)
  /* The character picked in each round so far. */
  const [picks, setPicks] = useState<string[]>([])
  const [round, setRound] = useState(0)
  const nextButton = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const n = puzzleNumber()
    setPuzzle(n)
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
      if (saved?.puzzle === n && Array.isArray(saved.picks)) {
        setPicks(saved.picks)
        setRound(saved.picks.length)
      }
    } catch {
      /* No storage: the game still plays, it just forgets. */
    }
  }, [])

  const pairs = useMemo(() => (puzzle === null ? [] : dailyPairs(puzzle)), [puzzle])
  const pair = pairs[round]
  const answered = picks.length > round
  const done = pairs.length > 0 && round >= pairs.length
  const right = pairs.map((p, i) => picks[i] === p.first)
  const score = right.filter(Boolean).length

  /* The two photographs, fetched while the reader thinks. */
  useEffect(() => {
    if (!pair) return
    for (const c of [pair.left, pair.right]) new Image().src = photo(c)
  }, [pair])

  function pick(id: string) {
    if (answered) return
    const all = [...picks, id]
    setPicks(all)
    try {
      localStorage.setItem(STORE, JSON.stringify({ puzzle, picks: all }))
    } catch {
      /* As above. */
    }
    requestAnimationFrame(() => nextButton.current?.focus({ preventScroll: true }))
  }

  function next() {
    setRound(round + 1)
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0 })
    })
  }

  return (
    <div className="new-page daily-page">
      <h1 ref={heading} tabIndex={-1}>
        Which came first?
      </h1>
      {done ? (
        <>
          <p className="daily-score">
            {score} out of {pairs.length}
          </p>
          <div className="daily-end">
            <ShareButton
              path="/daily/"
              label="Share your score"
              copyText
              text={`Which came first? #${puzzle}: ${score}/${pairs.length}\n${right.map((r) => (r ? '🟩' : '🟥')).join('')}`}
            />
            <p>Five new pairs tomorrow.</p>
          </div>
          <ol className="daily-results">
            {pairs.map((p, i) => {
              const [a, b] = p.left.id === p.first ? [p.left, p.right] : [p.right, p.left]
              return (
                <li key={a.id}>
                  <span className={right[i] ? 'daily-yes' : 'daily-no'}>{right[i] ? 'Right' : 'Wrong'}</span>
                  <span>
                    <Link to="/cards/$cardId/" params={{ cardId: a.id }}>{a.character}</Link> ({a.year}) came before{' '}
                    <Link to="/cards/$cardId/" params={{ cardId: b.id }}>{b.character}</Link> ({b.year})
                  </span>
                </li>
              )
            })}
          </ol>
        </>
      ) : (
        <>
          <p className="new-lede">Pick the character whose first card is older.</p>
          <div className="daily-pair">
            {pair &&
              [pair.left, pair.right].map((c) => (
                <Choice key={c.id} card={c} answered={answered} first={c.id === pair.first} picked={picks[round] === c.id} onPick={() => pick(c.id)} />
              ))}
          </div>
          <div className="daily-foot">
            <p aria-live="polite">
              {answered && pair ? (
                <>
                  <strong className={right[round] ? 'daily-yes' : 'daily-no'}>{right[round] ? 'Right.' : 'Wrong.'}</strong>{' '}
                  {gap(pair)} {hooks[pair.first] ?? ''}
                </>
              ) : pair ? (
                `Pair ${round + 1} of ${pairs.length}`
              ) : (
                ''
              )}
            </p>
            {answered && (
              <button ref={nextButton} type="button" className="daily-next" onClick={next}>
                {round + 1 === pairs.length ? 'See your score' : 'Next pair'}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function Choice({ card, answered, first, picked, onPick }: { card: Card; answered: boolean; first: boolean; picked: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      className={`daily-choice${answered ? (first ? ' is-first' : ' is-second') : ''}${picked ? ' is-picked' : ''}`}
      onClick={onPick}
      disabled={answered}
    >
      <span className="daily-picture">
        {answered ? (
          <img className="daily-card" src={photo(card)} onError={retryImage} alt={`${card.character}’s first card`} width={800} height={1120} />
        ) : (
          <img className="daily-face" src={headSrc(card) ?? undefined} alt="" width={160} height={160} />
        )}
      </span>
      <span className="daily-name">{card.character}</span>
      <span className="daily-year tabular">{answered ? card.year : ' '}</span>
    </button>
  )
}
