import { Link } from '@tanstack/react-router'
import type { Card } from '../lib/cardBasics'
import { thumbSrc } from '../lib/cardImages'
import type { Lead } from '../lib/research'
import { SUBMISSIONS_OPEN } from '../lib/submit'
import { retryImage } from '../lib/retryImage'

export function ResearchComparison({ card, lead, answering }: { card: Card; lead: Lead; answering?: boolean }) {
  return (
    <article className="research-comparison">
      <div className="research-pick">
        {card.image && <img src={thumbSrc(card.image)} alt="" loading="lazy" onError={retryImage} />}
        <div>
          <small>Current pick · {card.year}{card.estimatedYear && '?'}</small>
          <h2><Link to="/cards/$cardId/" params={{ cardId: card.id }}>{card.character} ↗</Link></h2>
          <span>{card.franchise}</span>
          <p translate="no">{card.setInfo}</p>
        </div>
      </div>
      <div>
        <small>Earlier cards · What to check</small>
        {lead.context && <p>{lead.context}</p>}
        <p><strong>{lead.question}</strong></p>
        {!answering && SUBMISSIONS_OPEN && <Link className="research-action" to="/contribute/" search={{ card: card.id, kind: 'correction' }}>
          Send evidence →
        </Link>}
      </div>
    </article>
  )
}
