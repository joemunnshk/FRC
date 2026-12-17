/**
 * Long jumps on a phone: Back to top and Down to footer.
 *
 * A smooth scroll from one end of the gallery to the other travels up to
 * 146,000px in about a second, and iPhone Safari has to draw every row it
 * passes, hundreds of thumbnails under the blurred bars and the mesh. That
 * ran it out of memory and it reloaded the page with "A problem repeatedly
 * occurred" (Joe, 17 Dec). So a long jump goes most of the way at once and
 * only the last screen is smooth: the reader still sees the page glide in,
 * and nothing in between is drawn.
 */
export function phoneJump(targetTop: number) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const max = document.documentElement.scrollHeight - window.innerHeight
  const target = Math.max(0, Math.min(targetTop, max))
  const screen = window.innerHeight
  const distance = target - window.scrollY
  if (!reduced && Math.abs(distance) > screen * 2) {
    window.scrollTo({ top: target - Math.sign(distance) * screen, behavior: 'auto' })
  }
  window.scrollTo({ top: target, behavior: reduced ? 'auto' : 'smooth' })
}

export const isPhone = () => window.matchMedia('(max-width: 640px)').matches
