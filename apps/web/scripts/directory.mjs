import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Plain anchors work without a router, a search index or JavaScript.
export function directory(dist, site, cards, esc) {
  const ordered = [...cards].sort((a,b) => a.character.localeCompare(b.character,'en') || a.year-b.year)
  const pages = []
  for (let i=0;i<ordered.length;i+=150) pages.push(ordered.slice(i,i+150))
  const paths = pages.map((_,i) => i ? '/directory/'+(i+1)+'/' : '/directory/')
  for (const [i, entries] of pages.entries()) {
    const url = paths[i]
    const title = 'Card directory · '+esc(entries[0].character)+' – '+esc(entries.at(-1).character)
    const nav = paths.map((path,j) => j===i ? `<strong aria-current="page">${j+1}</strong>` :
      `<a href="${path}">${j+1}</a>`).join(' ')
    const items = entries.map(c => `<li><a href="/cards/${c.id}/">${esc(c.character)}</a> · ${esc(c.franchise)} · ${esc(c.year)}</li>`).join('')
    mkdirSync(join(dist,url),{recursive:true})
    writeFileSync(join(dist,url,'index.html'),`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Fictional Rookie Cards</title>
<link rel="canonical" href="${site}${url}"><style>
body{background:#101010;color:#ddd;font:1rem/1.7 system-ui;max-width:65rem;margin:auto;padding:1rem}
h1{font:2.4rem Georgia,serif}a{color:white;text-underline-offset:4px}a:hover,strong{color:#ffcb73}
ul{columns:21rem;padding:0;list-style:none}li{break-inside:avoid;padding:.5em 0;border-bottom:1px solid #333}
nav>*{display:inline-block;padding:.4rem .65rem}nav{padding-block:1rem}</style>
<a href="/">← Fictional Rookie Cards</a><main><h1>${title}</h1><nav aria-label="Pages">${nav}</nav>
<ul>${items}</ul><nav aria-label="More pages">${nav}</nav></main></html>`)
  }
  return paths
}
