import { createFileRoute, Link } from '@tanstack/react-router'
import { EGGS } from '../lib/eggs'
import { EGGS_TITLE, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/eggs')({
  component: EggsPage,
})

/**
 * What is hidden in the gallery, and how to set it off.
 *
 * Writing them down is not the contradiction it sounds like. Nobody was ever
 * going to type "unnumbered" into a card database by accident, so the ones
 * that were never found were simply wasted. The page is linked from the
 * footer and nowhere else: you still have to go looking.
 *
 * The list is built from the same array the gallery runs on, so an egg
 * cannot be added without appearing here, and cannot be renamed in one place
 * and not the other.
 */
function EggsPage() {
  usePageTitle(EGGS_TITLE)
  const listed = EGGS.filter((e) => !e.secret)

  return (
    <div className="method-page">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>

      <h1>What is hidden in here</h1>

      <p className="method-lede">
        There are {EGGS.length} of these. Type one into the search box and press Enter, or just type
        it with nothing focused and wait a moment. Each lasts a second or two and changes nothing:
        the cards underneath stay exactly as they were, and nothing navigates unless the line says
        it does.
      </p>

      <p className="method-lede">
        Enter is what keeps them out of the way. The gallery filters as you type, so pressing Enter
        has never done anything else, which means searching for Marvel or Pokémon finds Marvel and
        Pokémon rather than setting off an animation every time.
      </p>

      <ul className="egg-list">
        {listed.map((egg) => (
          <li key={egg.cls + egg.keys[0]}>
            <h2>{egg.name}</h2>
            <p className="egg-what">{egg.what}</p>
            <p className="egg-keys">
              {egg.keys.map((k) => (
                <code key={k}>{k}</code>
              ))}
            </p>
          </li>
        ))}
      </ul>

      <p className="egg-foot">
        {EGGS.length - listed.length === 1
          ? 'One more is not on this list.'
          : `${EGGS.length - listed.length} more are not on this list.`}
      </p>
    </div>
  )
}
