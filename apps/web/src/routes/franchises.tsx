import { createFileRoute, Link } from '@tanstack/react-router'
import list from '../../node_modules/.tmp/franchise-index.json'
import { FRANCHISES_TITLE, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/franchises')({
  component: FranchisesIndex,
})

/** Every franchise with a page, A to Z, with how many characters each holds. */
function FranchisesIndex() {
  usePageTitle(FRANCHISES_TITLE)
  return (
    <div className="new-page franchise-index">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>
      <h1>Franchises</h1>
      <p className="new-lede">
        Every franchise with three or more characters in the collection. Each page shows every character’s first card, oldest first.
      </p>
      <ul className="franchise-list">
        {list.map((f) => (
          <li key={f.slug}>
            <Link to="/franchise/$slug/" params={{ slug: f.slug }}>
              {f.name} <span className="franchise-list-count">{f.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
