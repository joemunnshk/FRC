import { useState } from 'react'
import { setMyCard, useMyCards, useMyCardsFailed, type MyList } from '../lib/myCards'
import type { Card } from '../lib/cardBasics'

const CHOICES: [MyList, string][] = [
  ['own', 'I own it'],
  ['want', 'I want it'],
]

/** Puts a card on one of the app's two lists. Tapping the lit one takes it off. */
export function MyCardButtons({ card }: { card: Card }) {
  const mine = useMyCards()
  const unread = useMyCardsFailed()
  const [error, setError] = useState(false)
  const now = mine?.find((e) => e.id === card.id)?.list
  return (
    <div className="my-card-actions" role="group" aria-label="My cards">
      {CHOICES.map(([list, label]) => (
        <button
          key={list}
          type="button"
          className="share-btn my-card-btn"
          aria-pressed={now === list}
          disabled={!mine}
          onClick={async () => setError(!(await setMyCard(card, now === list ? null : list)))}
        >
          {label}
        </button>
      ))}
      {(error || unread) && (
        <p className="my-card-error" role="alert">
          {unread ? 'Your lists did not load. Close the app and open it again.' : 'That did not save. Try again.'}
        </p>
      )}
    </div>
  )
}
