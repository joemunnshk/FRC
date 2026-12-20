import { useEffect, useRef, useState } from 'react'

/**
 * Shares a page: the phone's own share sheet where there is a finger to use
 * it, a copied link everywhere else.
 */
export function ShareButton({
  path,
  text,
  label = 'Share',
  copyText = false,
}: {
  path: string
  text: string
  label?: string
  /** Copy the text as well as the link, for a result made to be pasted. */
  copyText?: boolean
}) {
  const [said, setSaid] = useState('')
  const timer = useRef(0)
  useEffect(() => {
    setSaid('')
    return () => window.clearTimeout(timer.current)
  }, [path, text])

  async function share() {
    const url = `${window.location.origin}${path}`
    if (typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text, url })
      } catch {
        /* Closing the share sheet rejects. Nothing to say about it. */
      }
      return
    }
    try {
      await navigator.clipboard.writeText(copyText ? `${text}\n${url}` : url)
      setSaid(copyText ? 'Copied' : 'Link copied')
    } catch {
      setSaid('Couldn’t copy')
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setSaid(''), 2000)
  }

  return (
    <button type="button" className="share-btn" onClick={share}>
      <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 10V2M5 4.7L8 1.8l3 2.9M4.5 7H3v7h10V7h-1.5" />
      </svg>
      <span aria-live="polite">{said || label}</span>
    </button>
  )
}
