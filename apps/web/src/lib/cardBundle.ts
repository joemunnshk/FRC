/**
 * Which card-data/<n>.json bundle holds a card.
 *
 * Cloudflare Pages refuses a site of more than 20,000 files, and one data
 * file per card took the build past that in December 2026. The build packs
 * them into 256 bundles of about twenty cards each instead. scripts/audit.js
 * has its own copy of this sum.
 */
export function cardBundle(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return h % 256
}
