import { Link } from '@tanstack/react-router'

/**
 * Renders one of the two legal documents from its Markdown source.
 *
 * The Markdown files in the repository root are the originals and stay that
 * way: a legal document that exists in two places drifts, and the version a
 * reader is shown has to be the version that was written. This handles the
 * subset those two files use and nothing else, so there is no Markdown
 * library on the critical path of a site whose other pages are cards.
 */
export function LegalDoc({ source }: { source: string }) {
  return (
    <div className="method-page legal-page">
      <Link to="/" className="back-link">
        ← Back to all cards
      </Link>
      {render(source)}
    </div>
  )
}

/** Headings, paragraphs, lists, bold, links. Nothing else is used. */
function render(src: string) {
  const out: React.ReactNode[] = []
  let list: React.ReactNode[] = []
  const flush = () => {
    if (!list.length) return
    out.push(<ul key={`ul${out.length}`}>{list}</ul>)
    list = []
  }

  const blocks = src
    // The draft marker at the top is for whoever edits the file, not for a
    // reader, and an HTML comment would otherwise land in the page.
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')

  for (const line of blocks) {
    const text = line.trim()
    if (!text) {
      flush()
      continue
    }
    if (text.startsWith('- ')) {
      list.push(<li key={`li${out.length}-${list.length}`}>{inline(text.slice(2))}</li>)
      continue
    }
    flush()
    const heading = text.match(/^(#{1,3})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      const body = inline(heading[2])
      if (level === 1) out.push(<h1 key={out.length}>{body}</h1>)
      else if (level === 2) out.push(<h2 key={out.length}>{body}</h2>)
      else out.push(<h3 key={out.length}>{body}</h3>)
      continue
    }
    if (/^_.*_$/.test(text)) {
      out.push(
        <p className="legal-updated" key={out.length}>
          {inline(text.slice(1, -1))}
        </p>,
      )
      continue
    }
    out.push(<p key={out.length}>{inline(text)}</p>)
  }
  flush()
  return out
}

/** Bold and links, in one pass, because both appear mid-sentence. */
function inline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  const pattern = /\*\*(.+?)\*\*|\[(.+?)\]\((.+?)\)/g
  let at = 0
  let m: RegExpExecArray | null
  while ((m = pattern.exec(text))) {
    if (m.index > at) parts.push(text.slice(at, m.index))
    if (m[1] !== undefined) parts.push(<strong key={parts.length}>{m[1]}</strong>)
    else
      parts.push(
        <a key={parts.length} href={m[3]} target="_blank" rel="noreferrer">
          {m[2]}
        </a>,
      )
    at = m.index + m[0].length
  }
  if (at < text.length) parts.push(text.slice(at))
  return parts
}
