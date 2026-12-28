import { researchLeads } from '../lib/researchLeads'
import { ResearchComparison } from '../components/ResearchComparison'
import { createFileRoute, Link } from '@tanstack/react-router'
import { cards } from '../lib/cards'
import { usePageTitle } from '../lib/pageTitle'
import { topics } from '../lib/research'
import { SUBMISSIONS_OPEN } from '../lib/submit'

type Filters = { card?: string; q?: string; topic?: string; limit?: number }

export const Route = createFileRoute('/help')({
  component: HelpPage,
  validateSearch: (s): Filters => ({
    card: typeof s.card === 'string' ? s.card : undefined,
    q: typeof s.q === 'string' || typeof s.q === 'number' ? String(s.q) : undefined,
    topic: typeof s.topic === 'string' && Object.hasOwn(topics, s.topic) ? s.topic : undefined,
    limit: typeof s.limit === 'number' && Number.isInteger(s.limit) && s.limit > 0 ? s.limit : undefined,
  }),
})

const fold = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const entries = cards.flatMap(card => researchLeads(card).map(lead => ({
  card, ...lead,
  index: fold([card.character, card.franchise, card.year, card.setInfo, lead.question, lead.context].join(' ')),
}))).sort((a, b) => a.card.character.localeCompare(b.card.character, 'en'))
const step = 24

function HelpPage() {
  usePageTitle('Help Solve These | Fictional Rookie Cards')
  const { card: selected, q = '', topic, limit = step } = Route.useSearch()
  const navigate = Route.useNavigate()
  const words = fold(q).trim().split(/\s+/)
  const matches = entries.filter(item => (!selected || item.card.id === selected) && words.every(word => item.index.includes(word)))
  const results = matches.filter(item => !topic || item.topic === topic)
  return (
    <div className="new-page research-page">
      <Link to="/" className="back-link">← Back to all cards</Link>
      <h1>Help Solve These</h1>
      <p className="new-lede">A dated advert, a checklist or a photo of the back can settle which card came first. Pick a question and send what you’ve found.</p>
      {selected && <p>Showing questions for {matches[0]?.card.character ?? 'this entry'}. <Link className="research-action" to="/help/" search={{}}>Browse all questions</Link></p>}
      <input type="search" name="q" autoComplete="off" aria-label="Search research questions"
        placeholder="Search by character, franchise, set or year…" value={q}
        onChange={e => void navigate({ search: { q: e.target.value || undefined, topic }, replace: true, resetScroll: false })} />
      <nav className="research-tabs" aria-label="Research categories">
        {Object.entries({ '': 'All', ...topics }).map(([key, label]) => (
          <Link key={key} to="/help/" search={{ card: selected, q: q || undefined, topic: key || undefined }}
            resetScroll={false} data-selected={key === (topic || '')} activeOptions={{ exact: true }}>
            {label} <span>{key ? matches.filter(item => item.topic === key).length : matches.length}</span>
          </Link>
        ))}
      </nav>
      <div className="research-total" role="status">
        {results.length} {results.length === 1 ? 'question' : 'questions'}
        {(selected || topic || q) && <Link to="/help/" search={{}} resetScroll={false}>Clear filters</Link>}
      </div>
      {!results.length && <p>Try a shorter name or choose another category.</p>}
      {results.slice(0, limit).map(({ card, topic: category, question, context }) => category === 'earlier' ? (
        <ResearchComparison key={card.id + category} card={card} lead={{ topic: category, question, context }} />
      ) : (
        <article className="research-row" key={card.id + category}>
          <div>
            <small>{topics[category]}</small>
            <h2><Link to="/cards/$cardId/" params={{ cardId: card.id }}>{card.character} ↗</Link></h2>
            <span>{card.franchise} · {card.year}{card.estimatedYear && '?'}</span>
          </div>
          <div>
            <span translate="no">{card.setInfo}</span>
            <p>{question}</p>
            {context && <details><summary>What we know</summary><p>{context}</p></details>}
          </div>
          {SUBMISSIONS_OPEN && <Link className="research-action" to="/contribute/"
            search={{ card: card.id, kind: category === 'photos' ? 'photo' : 'correction' }}>
            {category === 'photos' ? 'Send photos' : 'Send evidence'} →
          </Link>}
        </article>
      ))}
      {limit < results.length && <button className="new-more" type="button"
        onClick={() => void navigate({ search: { card: selected, q: q || undefined, topic, limit: limit + step }, resetScroll: false })}>
        Show more questions
      </button>}
    </div>
  )
}
