// Fetch each Pokémon's "<Name> (TCG)" wikitext from Bulbapedia into .audit/pokemon/bp/<no>.json.
// Uses the batch query API (50 titles per request), ~2 s between requests, cached.
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const dex = JSON.parse(fs.readFileSync(path.join(root, 'apps/web/src/data/pokedex.json'), 'utf8'));
const out = path.join(root, '.audit/pokemon/bp');
fs.mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const todo = dex.filter((p) => !fs.existsSync(path.join(out, `${p.no}.json`)));
const title = (p) => `${p.name} (TCG)`;
for (let i = 0; i < todo.length; i += 50) {
  const batch = todo.slice(i, i + 50);
  const url = 'https://bulbapedia.bulbagarden.net/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=' +
    encodeURIComponent(batch.map(title).join('|'));
  const r = await fetch(url, { headers: { 'User-Agent': 'FRC-research/1.0' } });
  const j = await r.json();
  const map = {};
  for (const n of j.query.normalized || []) map[n.to] = n.from;
  const redir = {};
  for (const n of j.query.redirects || []) redir[n.to] = map[n.from] || n.from;
  for (const pg of j.query.pages) {
    const orig = redir[pg.title] || map[pg.title] || pg.title;
    const p = batch.find((b) => title(b) === orig || title(b) === map[orig]);
    if (!p) { console.log('unmatched', pg.title); continue; }
    const wt = pg.revisions?.[0]?.slots?.main?.content;
    fs.writeFileSync(path.join(out, `${p.no}.json`), JSON.stringify({ no: p.no, name: p.name, page: pg.title, ...(wt ? { wikitext: wt } : { error: 'missing' }) }));
    if (!wt) console.log('miss', p.no, p.name);
  }
  console.log('batch', i / 50 + 1, 'of', Math.ceil(todo.length / 50));
  await sleep(2000);
}
console.log('done', fs.readdirSync(out).length);
