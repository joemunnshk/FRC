import { useEffect, useRef } from 'react'

/* The mesh (Joe, 13 Dec 2026, after octagon.cards' octagon grid): the FRC
   eye, without the letters, tiled behind every page in faint outline and
   coloured along the brand ramp, blue on the left through yellow to red.
   Under a mouse the eyes near the pointer light up and fade with distance.
   One canvas fixed to the window, behind everything: the faint layer is
   painted once, two rows taller than the window, and slid with the scroll
   so the pattern moves with the page; each frame only the lit eyes round
   the pointer are drawn over it. Nothing runs while the page is still. */

const RAMP: [number, [number, number, number]][] = [
  [0, [13, 87, 251]],
  [0.12, [11, 130, 249]],
  [0.24, [73, 187, 244]],
  [0.38, [243, 245, 232]],
  [0.48, [253, 245, 214]],
  [0.62, [243, 195, 9]],
  [0.72, [247, 183, 13]],
  [0.86, [236, 120, 8]],
  [1, [212, 9, 11]],
]

function rampAt(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t))
  for (let i = 1; i < RAMP.length; i++) {
    const [p1, c1] = RAMP[i]
    const [p0, c0] = RAMP[i - 1]
    if (x <= p1) {
      const f = (x - p0) / (p1 - p0)
      return [0, 1, 2].map((k) => Math.round(c0[k] + (c1[k] - c0[k]) * f)) as [number, number, number]
    }
  }
  return RAMP[RAMP.length - 1][1]
}

/* The eye from the logo, 124 units wide and 58 high, centred on 0,0. */
function eyePath(): Path2D {
  const p = new Path2D()
  p.moveTo(-62, 0)
  p.quadraticCurveTo(0, -58, 62, 0)
  p.quadraticCurveTo(0, 58, -62, 0)
  p.closePath()
  p.moveTo(29, 0)
  p.arc(0, 0, 29, 0, Math.PI * 2)
  return p
}

const CELL_W = 74
const CELL_H = 46
const EYE_W = 50
const RADIUS = 230
const BASE = 0.075
/* Rows alternate, so the pattern repeats every two rows. */
const PERIOD = CELL_H * 2

/* Where the glow stays off, so text over the mesh stays easy to read: the
   hero's search box, its four shortcut buttons, and the Stickers, Oddballs,
   Cameos and No picture switches (Joe, 13 Dec). */
const QUIET = '.hero-search, .hero-links a, .hero-links button, .toolbar .tick-row'

/**
 * `scroll`: the pattern moves with the page (the layer behind the site).
 * Off for the copy in the header strip, which stays put like the header.
 */
export function Mesh({ className = 'mesh', scroll = true }: { className?: string; scroll?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const eye = eyePath()
    const scale = EYE_W / 124
    const base = document.createElement('canvas')
    const bctx = base.getContext('2d')!
    let w = 0
    let h = 0
    let dpr = 1
    let eyes: { x: number; y: number; rgb: string }[] = []
    const at = { x: -9999, y: -9999 }
    const want = { x: -9999, y: -9999 }
    let glow = 0
    let wantGlow = 0
    let frame = 0

    function drawEye(c: CanvasRenderingContext2D, x: number, y: number, rgb: string, a: number, lw: number) {
      c.save()
      c.translate(x, y)
      c.scale(scale, scale)
      c.strokeStyle = `rgba(${rgb},${a})`
      c.lineWidth = lw / scale
      c.stroke(eye)
      c.restore()
    }

    function layout() {
      const r = canvas!.getBoundingClientRect()
      w = Math.round(r.width)
      h = Math.round(r.height)
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas!.width = w * dpr
      canvas!.height = h * dpr
      base.width = w * dpr
      base.height = (h + PERIOD) * dpr
      eyes = []
      for (let row = 0, y = CELL_H / 2; y < h + PERIOD + CELL_H; row++, y += CELL_H) {
        for (let x = row % 2 ? CELL_W / 2 : 0; x < w + CELL_W; x += CELL_W) {
          eyes.push({ x, y, rgb: rampAt(x / w).join(',') })
        }
      }
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      bctx.clearRect(0, 0, w, h + PERIOD)
      for (const e of eyes) drawEye(bctx, e.x, e.y, e.rgb, BASE, 1)
      paint()
    }

    function paint() {
      ctx!.setTransform(1, 0, 0, 1, 0, 0)
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height)
      const shift = scroll ? -(window.scrollY % PERIOD) : 0
      ctx!.drawImage(base, 0, Math.round(shift * dpr))
      if (glow < 0.01) return
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (const e of eyes) {
        const d = Math.hypot(e.x - at.x, e.y + shift - at.y)
        if (d > RADIUS) continue
        const k = (1 - d / RADIUS) ** 2 * glow
        drawEye(ctx!, e.x, e.y + shift, e.rgb, BASE + 0.8 * k, 1 + 0.7 * k)
      }
    }

    function tick() {
      frame = 0
      const ease = still ? 1 : 0.2
      at.x += (want.x - at.x) * ease
      at.y += (want.y - at.y) * ease
      glow += (wantGlow - glow) * (still ? 1 : 0.12)
      paint()
      const moving = Math.abs(want.x - at.x) > 0.5 || Math.abs(want.y - at.y) > 0.5 || Math.abs(wantGlow - glow) > 0.01
      if (moving) frame = requestAnimationFrame(tick)
    }

    function wake() {
      if (!frame) frame = requestAnimationFrame(tick)
    }

    function onMove(ev: PointerEvent) {
      if (ev.pointerType !== 'mouse') return
      const r = canvas!.getBoundingClientRect()
      const x = ev.clientX - r.left
      const y = ev.clientY - r.top
      const inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height
      const quiet = (ev.target as Element | null)?.closest?.(QUIET)
      if (inside && !quiet) {
        if (glow < 0.01) {
          at.x = x
          at.y = y
        }
        want.x = x
        want.y = y
      }
      wantGlow = inside && !quiet ? 1 : 0
      wake()
    }

    let scrollFrame = 0
    function onScroll() {
      if (!scroll || frame || scrollFrame) return
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0
        paint()
      })
    }

    function onLeave() {
      wantGlow = 0
      wake()
    }

    const ro = new ResizeObserver(layout)
    ro.observe(canvas)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      if (scrollFrame) cancelAnimationFrame(scrollFrame)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [scroll])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
