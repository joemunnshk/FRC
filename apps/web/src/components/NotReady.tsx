import { Link } from '@tanstack/react-router'

/** A page that exists as a route but is not finished enough to publish. */
export function NotReady({ what }: { what: string }) {
  return (
    <div className="not-found">
      <h1>{what}</h1>
      <p className="not-found-note">Not published yet.</p>
      <Link to="/" className="not-found-link">
        Back to all cards
      </Link>
    </div>
  )
}
