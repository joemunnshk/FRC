export function checkFileBudget(total) {
  if (total > 20000) throw new Error(`Too many files for Cloudflare Pages: ${total} of 20000`)
  if (total >= 18500) console.warn(`WARNING: Cloudflare Pages has ${20000 - total} file slots left (${total}/20000).`)
}
