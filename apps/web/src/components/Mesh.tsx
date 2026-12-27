import { useEffect, useRef } from 'react'

/* The mesh (Joe, 13 Dec 2026, after octagon.cards' octagon grid): the FRC
   eye, without the letters, tiled behind every page in faint outline and
   coloured along the brand ramp, blue on the left through yellow to red.
   Under a mouse the eyes near the pointer light up and fade with distance.
   One canvas fixed to the window, behind everything: the faint layer is
   painted once, two rows taller than the window, and slid with the scroll
   so the pattern moves with the page; each frame only the lit eyes round
   the pointer are drawn over it.

   With no mouse on the page, a light roams the mesh by itself, the way
   octagon.cards' grid does (Joe, 13 Dec): a point that wanders on a heading
   steered by three slow sine waves of different speeds, so its path never
   repeats, and that turns back towards the middle as it nears an edge. It
   fades in a second after the pointer leaves and hands straight back when it
   returns. It runs at 30 frames a second, stops while the tab is hidden, and
   never runs for anyone who asks for reduced motion. */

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
/* Resting outline. 0.06, down from 0.075, so the eyes contrast a little
   less with the page (Joe, 15 Dec). Colour, spacing and the lit eyes stay. */
const BASE = 0.06
/* Rows alternate, so the pattern repeats every two rows. */
const PERIOD = CELL_H * 2

/**
 * `scroll`: the pattern moves with the page (the layer behind the site).
 * Off for the copy in the header strip, which stays put like the header.
 */
export function Mesh({
  className = 'mesh',
  scroll = true,
  roam = scroll,
}: {
  className?: string
  scroll?: boolean
  /** The light that wanders by itself while no mouse is on the page. */
  roam?: boolean
}) {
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

    /* The roaming light, in px from the canvas's centre. */
    const rnd = Math.random
    const wander = {
      on: false,
      x: 0,
      y: 0,
      heading: rnd() * Math.PI * 2,
      clock: rnd() * 40,
      idle: 0,
      phases: [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28],
    }
    let pointerInside = false
    let last = 0
    let paintedY = -1
    const canRoam = roam && !still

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
      if (scroll) setPageTile()
      paint()
    }

    /* The faint layer behind the site repeats every two rows, so one strip
       of it becomes the page's own background, which the browser scrolls
       itself: on a phone the pattern then moves exactly with the finger,
       with no frame of lag (Joe, 13 Dec). The canvas draws only the lit
       eyes over it. */
    let tileUrl = ''
    function setPageTile() {
      const tile = document.createElement('canvas')
      tile.width = w * dpr
      tile.height = PERIOD * dpr
      const tctx = tile.getContext('2d')!
      tctx.drawImage(base, 0, 0)
      tile.toBlob((blob) => {
        if (!blob) return
        const old = tileUrl
        tileUrl = URL.createObjectURL(blob)
        const root = document.documentElement.style
        root.backgroundImage = `url(${tileUrl})`
        root.backgroundRepeat = 'repeat-y'
        root.backgroundSize = `${w}px ${PERIOD}px`
        root.backgroundPosition = '0 0'
        if (old) URL.revokeObjectURL(old)
      })
    }

    function paint() {
      ctx!.setTransform(1, 0, 0, 1, 0, 0)
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height)
      const shift = scroll ? -(window.scrollY % PERIOD) : 0
      paintedY = window.scrollY
      if (!scroll) ctx!.drawImage(base, 0, 0)
      if (glow < 0.01) return
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (const e of eyes) {
        const d = Math.hypot(e.x - at.x, e.y + shift - at.y)
        if (d > RADIUS) continue
        const k = (1 - d / RADIUS) ** 2 * glow
        drawEye(ctx!, e.x, e.y + shift, e.rgb, BASE + 0.8 * k, 1 + 0.7 * k)
      }
    }

    function step(dt: number) {
      wander.idle += dt
      /* A second's pause, then the light eases in over 1.6 seconds. */
      const e = Math.min(1, Math.max(0, (wander.idle - 1) / 1.6))
      const ramp = e * e * (3 - 2 * e)
      wander.clock += dt * ramp
      const n = wander.clock
      const [p0, p1, p2, p3] = wander.phases
      let turn = 0.45 * Math.sin(0.43 * n + p0) + 0.3 * Math.sin(0.27 * n + p1) + 0.18 * Math.sin(0.71 * n + p2)
      const mx = Math.max(w / 2 - 1.5 * CELL_W, CELL_W)
      const my = Math.max(h / 2 - 1.2 * CELL_H, CELL_H)
      const out = Math.hypot(wander.x / mx, wander.y / my) - 0.7
      if (out > 0) {
        const home = Math.atan2(-wander.y, -wander.x)
        turn += Math.atan2(Math.sin(home - wander.heading), Math.cos(home - wander.heading)) * Math.min(6 * out, 3)
      }
      wander.heading += turn * dt * ramp
      const speed = 1.1 * CELL_W * (0.8 + 0.2 * Math.sin(0.19 * n + p3)) * ramp
      wander.x += Math.cos(wander.heading) * speed * dt
      wander.y += Math.sin(wander.heading) * speed * dt
      want.x = w / 2 + wander.x
      want.y = h / 2 + wander.y
      wantGlow = 0.75 * ramp
    }

    function startRoam() {
      if (!canRoam || wander.on || pointerInside || document.hidden) return
      wander.on = true
      wander.idle = 0
      /* It sets off from wherever the light last was. */
      if (at.x > -999) {
        wander.x = at.x - w / 2
        wander.y = at.y - h / 2
      }
      last = 0
      wake()
    }

    const frameInterval = window.matchMedia('(pointer: coarse)').matches ? 64 : 31
    function tick(now: number) {
      frame = 0
      if (wander.on) {
        /* 30 frames a second is plenty for a drifting light. */
        if (last && now - last < frameInterval) {
          /* Between the light's steps, still follow a scroll every frame. */
          if (scroll && window.scrollY !== paintedY) paint()
          frame = requestAnimationFrame(tick)
          return
        }
        const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
        last = now
        step(dt)
      }
      const ease = still ? 1 : 0.2
      at.x += (want.x - at.x) * ease
      at.y += (want.y - at.y) * ease
      glow += (wantGlow - glow) * (still ? 1 : 0.12)
      paint()
      const moving =
        wander.on || Math.abs(want.x - at.x) > 0.5 || Math.abs(want.y - at.y) > 0.5 || Math.abs(wantGlow - glow) > 0.01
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
      /* The glow follows the pointer everywhere, over boxes too; the boxes
         that hold words (search, shortcuts, switches) are solid, so it only
         ever moves behind them (Joe, 13 Dec). */
      pointerInside = inside
      if (inside) wander.on = false
      if (inside) {
        if (glow < 0.01) {
          at.x = x
          at.y = y
        }
        want.x = x
        want.y = y
      }
      wantGlow = inside ? 1 : 0
      wake()
      if (!inside) startRoam()
    }

    let scrollFrame = 0
    function onScroll() {
      /* With nothing lit, the canvas is empty and the page's own background
         does the moving. */
      if (!scroll || frame || scrollFrame || glow < 0.01) return
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0
        paint()
      })
    }

    function onLeave() {
      pointerInside = false
      wantGlow = 0
      wake()
      startRoam()
    }

    function onVisibility() {
      if (document.hidden) {
        wander.on = false
      } else {
        startRoam()
      }
    }

    const ro = new ResizeObserver(layout)
    ro.observe(canvas)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    document.addEventListener('visibilitychange', onVisibility)
    /* No mouse yet (a phone, or a mouse that has not moved): roam. */
    startRoam()
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      ro.disconnect()
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      if (scrollFrame) cancelAnimationFrame(scrollFrame)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      if (frame) cancelAnimationFrame(frame)
      if (scroll) {
        const root = document.documentElement.style
        root.backgroundImage = ''
        root.backgroundRepeat = ''
        root.backgroundSize = ''
        root.backgroundPosition = ''
        if (tileUrl) URL.revokeObjectURL(tileUrl)
      }
    }
  }, [scroll, roam])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
