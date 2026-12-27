import { useEffect, useRef, useState, type ReactNode } from 'react'

// Virtualise the expensive part of expanded grids. Keep the link and caption
// mounted for find-in-page, keyboard access and exact grid row heights.
const targets = new Map<Element, (visible: boolean) => void>()
let observer: IntersectionObserver | undefined
export function TileMedia({ children, expanded }: { children: ReactNode; expanded: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const el = box.current
    if (!expanded || !el || !window.IntersectionObserver) return
    observer ??= new IntersectionObserver(entries => {
      for (const entry of entries) targets.get(entry.target)?.(entry.isIntersecting)
    }, { rootMargin: '1200px 0px' })
    targets.set(el, setVisible)
    observer.observe(el)
    return () => {
      observer?.unobserve(el)
      targets.delete(el)
    }
  }, [expanded])
  return <div className="tile-thumb" ref={box}>{(!expanded || visible) && children}</div>
}
