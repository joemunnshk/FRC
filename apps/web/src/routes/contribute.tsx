import { researchLeads } from '../lib/researchLeads'
import { ResearchComparison } from '../components/ResearchComparison'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { cards } from '../lib/cards'
import {
  NEEDS_EVIDENCE,
  SUBMIT_ENDPOINT,
  SUBMIT_KINDS,
  SUBMIT_MODE,
  SUBMISSIONS_OPEN,
  tallyEmbedUrl,
  type SubmitKind,
} from '../lib/submit'
import { CONTRIBUTE_TITLE, usePageTitle } from '../lib/pageTitle'

export const Route = createFileRoute('/contribute')({
  component: ContributePage,
  /* Both keys optional, and absent rather than undefined when they are not
     given: a `card: undefined` in the inferred type makes the key required
     at every call site, including the footer link that carries neither. */
  validateSearch: (search: Record<string, unknown>): { card?: string; kind?: string } => {
    const out: { card?: string; kind?: string } = {}
    if (typeof search.card === 'string') out.card = search.card
    if (typeof search.kind === 'string') out.kind = search.kind
    return out
  },
})

type Status = 'idle' | 'sending' | 'sent' | 'error'

/**
 * Where a visitor sends a correction, a missing card, or a photograph.
 *
 * Most of what is hard about this database is not the writing, it is finding
 * anyone who has held the object. Fifty-odd entries carry a "Still unresolved"
 * note precisely because the evidence ran out at a magazine scan or a dead
 * auction listing. The people who can close those are collectors who own the
 * thing, and until now the site gave them nowhere to say so.
 *
 * The rule the form enforces is the same one the database is held to: a
 * correction without evidence is not a correction. Three of the four kinds
 * will not send without a link or a photograph attached.
 */
function ContributePage() {
  usePageTitle(CONTRIBUTE_TITLE)
  const { card: cardId, kind: kindParam } = Route.useSearch()

  const prefilled = useMemo(() => cards.find((c) => c.id === cardId), [cardId])

  const comparison = prefilled && kindParam === 'correction'
    ? researchLeads(prefilled).find(lead => lead.topic === 'earlier')
    : undefined

  const [kind, setKind] = useState<SubmitKind>(() => {
    const match = SUBMIT_KINDS.find((k) => k.id === kindParam)
    if (match) return match.id
    return prefilled ? 'correction' : 'request'
  })
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState('')

  const needsEvidence = NEEDS_EVIDENCE.includes(kind)
  const aboutAnEntry = kind === 'correction' || kind === 'photo'

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (status === 'sending') return
    setStatus('sending')
    setError('')
    const form = e.currentTarget
    const body = new FormData(form)
    /* The subject is the only part of this a mail client shows in a list, so
       it carries the two things that decide whether it gets opened today. */
    body.set(
      '_subject',
      `FRC ${kind}${prefilled ? `: ${prefilled.character} (${prefilled.year})` : ''}`,
    )
    body.set('page', typeof window === 'undefined' ? '' : window.location.href)
    try {
      const res = await fetch(SUBMIT_ENDPOINT, {
        method: 'POST',
        body,
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error(String(res.status))
      setStatus('sent')
      form.reset()
    } catch {
      setStatus('error')
      setError('That did not send. Try again, or email the same thing instead.')
    }
  }

  if (!SUBMISSIONS_OPEN) {
    return (
      <div className="method-page">
        <Link to="/" className="back-link">
          ← Back to all cards
        </Link>
        <h1>Send correction/suggestion</h1>
        <p className="method-lede">Not open yet. Check back.</p>
      </div>
    )
  }

  return (
    <div className="method-page contribute-page">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>

      <h1>Send correction/suggestion</h1>

      {prefilled && comparison && kind === 'correction' ? (
        <>
          <ResearchComparison card={prefilled} lead={comparison} answering />
          <p className="method-lede">Include a source link or a photo with your answer.</p>
        </>
      ) : (
        <>
          <p className="method-lede">
            Have a scan, a dated checklist or a correction? Send it here. To see where a collector’s
            help would make a difference, browse <Link to="/help/">Help Solve These</Link>.
          </p>

          <p className="method-lede">
            One rule, the same one the database is held to: a correction without evidence is not a
            correction. A link to a listing, a scan, a page of a magazine, or a photograph of the card
            in your hand. Any of those will do. A claim on its own will not.
          </p>
        </>
      )}

      {SUBMIT_MODE === 'tally' ? (
        <TallyForm
          card={cardId}
          entry={prefilled ? `${prefilled.character}, ${prefilled.franchise} (${prefilled.year})` : undefined}
          kind={kindParam}
        />
      ) : status === 'sent' ? (
        <div className="contribute-sent" role="status">
          <h2>Sent.</h2>
          <p>
            It will be checked against the sources already on the entry before anything changes. If
            you left a name, it goes on the entry when the change lands.
          </p>
          <button type="button" className="contribute-again" onClick={() => setStatus('idle')}>
            Send another
          </button>
        </div>
      ) : (
        <form className="contribute-form" onSubmit={onSubmit}>
          <fieldset className="contribute-kinds">
            <legend>What is this about?</legend>
            {SUBMIT_KINDS.map((k) => (
              <label key={k.id} className={`kind-option${kind === k.id ? ' on' : ''}`}>
                <input
                  type="radio"
                  name="kind"
                  value={k.label}
                  checked={kind === k.id}
                  onChange={() => setKind(k.id)}
                />
                <span className="kind-label">{k.label}</span>
                <span className="kind-blurb">{k.blurb}</span>
              </label>
            ))}
          </fieldset>

          {aboutAnEntry ? (
            <label className="contribute-field">
              <span>Which entry</span>
              <input
                type="text"
                name="entry"
                defaultValue={
                  prefilled ? `${prefilled.character}, ${prefilled.franchise} (${prefilled.year})` : ''
                }
                placeholder="Pikachu, Pokémon (1996)"
                required
              />
            </label>
          ) : (
            <div className="contribute-pair">
              <label className="contribute-field">
                <span>Character</span>
                <input type="text" name="character" placeholder="Sam Drake" required />
              </label>
              <label className="contribute-field">
                <span>Franchise</span>
                <input type="text" name="franchise" placeholder="Uncharted" required />
              </label>
            </div>
          )}

          <label className="contribute-field">
            <span>{kind === 'correction' ? 'What is wrong' : 'What you know'}</span>
            <textarea
              name="claim"
              rows={3}
              placeholder={
                kind === 'correction'
                  ? 'The year is given as 1999. The set shipped in 1998.'
                  : 'The card, the set, the year, and anything printed on it.'
              }
              required
            />
          </label>

          {kind === 'correction' && (
            <label className="contribute-field">
              <span>What it should say</span>
              <textarea name="shouldSay" rows={2} placeholder="Bandai Carddass, 1998, card 4." />
            </label>
          )}

          <label className="contribute-field">
            <span>
              Evidence{' '}
              {needsEvidence ? (
                <em className="field-required">required</em>
              ) : (
                <em className="field-optional">optional</em>
              )}
            </span>
            <textarea
              name="evidence"
              rows={3}
              placeholder="Links to a listing, a scan, a wiki page, an auction record. One per line."
              required={needsEvidence}
            />
          </label>

          <label className="contribute-field">
            <span>
              Photograph <em className="field-optional">optional</em>
            </span>
            <input type="file" name="photo" accept="image/*,.pdf" />
            <span className="field-hint">
              A photo of the card in your hand beats every link. Front and back if you have both.
            </span>
          </label>

          <div className="contribute-pair">
            <label className="contribute-field">
              <span>
                Name or handle <em className="field-optional">optional</em>
              </span>
              <input type="text" name="credit" placeholder="How you want to be credited" />
            </label>
            <label className="contribute-field">
              <span>
                Email <em className="field-optional">optional</em>
              </span>
              <input
                type="email"
                name="email"
                placeholder="Only to come back to you about this"
              />
            </label>
          </div>

          {/* Bots fill every field they find; a human never sees this one. */}
          <input
            type="text"
            name="_gotcha"
            tabIndex={-1}
            autoComplete="off"
            className="is-hidden"
            aria-hidden="true"
          />

          <div className="contribute-submit">
            <button type="submit" disabled={status === 'sending'}>
              {status === 'sending' ? 'Sending…' : 'Send it'}
            </button>
            {status === 'error' && (
              <p className="contribute-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  )
}

/**
 * The Tally embed.
 *
 * An iframe of a fixed height would either cut the form off or leave a field
 * of empty page under it, so Tally's own widget script is loaded here — and
 * only here, on the one route that needs it, rather than on every page of the
 * site. It listens for the height the form posts out and sets the iframe to
 * match.
 *
 * If that script is blocked or fails, the iframe keeps the min-height below
 * and scrolls inside itself. Ugly, but the form still works, which is the
 * only thing that matters.
 */
function TallyForm({
  card,
  entry,
  kind,
}: {
  card?: string
  entry?: string
  kind?: string
}) {
  useEffect(() => {
    const SRC = 'https://tally.so/widgets/embed.js'
    const load = () => (window as unknown as { Tally?: { loadEmbeds: () => void } }).Tally?.loadEmbeds()
    if (document.querySelector(`script[src="${SRC}"]`)) {
      load()
      return
    }
    const script = document.createElement('script')
    script.src = SRC
    script.async = true
    script.onload = load
    document.body.appendChild(script)
  }, [])

  const page = typeof window === 'undefined' ? '' : window.location.href

  return (
    <div className="tally-wrap">
      <iframe
        data-tally-src={tallyEmbedUrl({ card, entry, kind, page })}
        loading="lazy"
        width="100%"
        /* The height Tally's script sets once the form has loaded, measured
           at 375px and at 1280px wide (it is 1555 at both). Starting at 600
           meant the form grew by 955px a moment after the page settled and
           shoved the note and the footer down the page. Starting at the
           height it will be means the script's resize changes nothing. If
           the script never runs, the form scrolls inside this box as before. */
        height="1555"
        frameBorder={0}
        marginHeight={0}
        marginWidth={0}
        title="Send correction/suggestion"
      />
      {/* The embed cannot be styled from here, so the one thing the page can
          still promise is said outside it. */}
      <p className="tally-foot">
        Nothing is published automatically. Every submission is checked against the sources already
        on the entry before anything changes.
      </p>
    </div>
  )
}
