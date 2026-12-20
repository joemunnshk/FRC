import { cards, type Card } from './cards'
import POOL_IDS from '../data/daily-pool.json'

/**
 * The daily game's five pairs.
 *
 * The same for everyone on the same date, worked out from the date alone. The
 * pool is a fixed list (src/data/daily-pool.json, well-known characters with a
 * face icon and a settled year) so that adding cards or changing fame scores
 * does not change a puzzle people have already shared.
 */
export interface Pair {
  left: Card
  right: Card
  /** The id of the one with the earlier card. */
  first: string
}

/** The years between the two cards, round by round: easy to hard. */
const GAPS: [number, number][] = [
  [30, 99],
  [18, 45],
  [10, 25],
  [6, 14],
  [3, 7],
]

const DAY = 86_400_000
const START = Date.UTC(2026, 11, 20)

/** Puzzle 1 is 20 December 2026, by the reader's own calendar. */
export function puzzleNumber(now = new Date()): number {
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - START) / DAY) + 1
}

function random(seed: number) {
  let a = (seed * 0x9e3779b1) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Days before the count of who has been used starts again. */
const BLOCK = 140

/**
 * Plays the days before this one too, because each round takes the characters
 * used least so far. A plain random draw showed Tanjiro every third day: few
 * characters are far enough from the rest to fill the widest gaps.
 */
export function dailyPairs(puzzle: number): Pair[] {
  const byId = new Map(cards.map((c) => [c.id, c]))
  const pool = (POOL_IDS as string[]).map((id) => byId.get(id)).filter((c): c is Card => !!c?.image)
  const day = Math.max(0, puzzle - 1)
  const block = Math.floor(day / BLOCK)
  const next = random(block + 1)
  const uses = new Array<number>(pool.length).fill(0)
  const lastDay = new Array<number>(pool.length).fill(-99)
  let pairs: Pair[] = []
  for (let d = block * BLOCK; d <= day; d++) {
    pairs = []
    for (const [min, max] of GAPS) {
      let best: [number, number] | null = null
      let bestScore = Infinity
      for (let a = 0; a < pool.length; a++) {
        if (lastDay[a] === d) continue
        for (let b = 0; b < pool.length; b++) {
          const gap = pool[b].year - pool[a].year
          if (gap < min || gap > max || lastDay[b] === d) continue
          const recent = (d - lastDay[a] < 5 ? 4 : 0) + (d - lastDay[b] < 5 ? 4 : 0)
          const score = uses[a] + uses[b] + recent + next() * 1.5
          if (score < bestScore) {
            bestScore = score
            best = [a, b]
          }
        }
      }
      if (!best) continue
      for (const i of best) {
        uses[i]++
        lastDay[i] = d
      }
      const [a, b] = [pool[best[0]], pool[best[1]]]
      const [left, right] = next() < 0.5 ? [a, b] : [b, a]
      pairs.push({ left, right, first: a.id })
    }
  }
  return pairs
}
