// Date individual promo cards from Bulbapedia promo set pages.
// Out: .audit/pokemon/promo-dates.json { "<set>": { "<num>": { date, est } } }
import fs from 'node:fs';
const A = '.audit/pokemon';
const dates = JSON.parse(fs.readFileSync(`${A}/jp-set-dates.json`, 'utf8'));
const bp = JSON.parse(fs.readFileSync(`${A}/bp-cards.json`, 'utf8'));
const M = { January:1, February:2, March:3, April:4, May:5, June:6, July:7, August:8, September:9, October:10, November:11, December:12 };
const pad = (n) => String(n).padStart(2, '0');
const allDates = (s) => [...s.matchAll(/(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+(\d{1,2})(?!\d))?(?:[–-]\w*\s*\d*)?,?\s+(\d{4})/g)]
  .map((m) => `${m[3]}-${pad(M[m[1]])}-${pad(m[2] || 1)}`).sort();
const used = new Set();
for (const p of bp) for (const c of p.cards) for (const r of c.releases) {
  const si = dates[r.jpset] || (r.jpsetlink && dates[r.jpsetlink]);
  if (si && (si.kind === 'promo' || si.end)) used.add(dates[r.jpset] ? r.jpset : r.jpsetlink);
}
const titles = [...used];
console.log('promo/ranged sets', titles.length);
const out = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < titles.length; i += 5) {
  const b = titles.slice(i, i + 5);
  const url = 'https://bulbapedia.bulbagarden.net/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=' + encodeURIComponent(b.map((t) => `${t} (TCG)`).join('|'));
  const j = await (await fetch(url, { headers: { 'User-Agent': 'FRC-research/1.0' } })).json();
  const back = {};
  for (const n of j.query.normalized || []) back[n.to] = n.from;
  for (const n of j.query.redirects || []) back[n.to] = back[n.from] || n.from;
  for (const pg of j.query.pages) {
    const t = pg.revisions?.[0]?.slots?.main?.content; if (!t) continue;
    const name = (back[pg.title] || pg.title).replace(/ \(TCG\)$/, '');
    const entries = [];
    let lastSectionDate = null;
    for (const line of t.split('\n')) {
      const h = line.match(/^=+\s*(.+?)\s*=+$/);
      if (h) { const d = allDates(h[1]); if (d.length) lastSectionDate = d[0]; const y = h[1].match(/^(\d{4})$/); if (y) lastSectionDate = `${y[1]}-01-01`; continue; }
      const m = line.match(/^\{\{Setlist\/\w*entry\|([^|]*)\|(.*)\}\}\s*$/i);
      if (!m) continue;
      const num = m[1].trim();
      const ds = allDates(m[2]);
      entries.push({ num, n: parseInt(num.replace(/\D/g, '') || '0', 10), text: m[2].replace(/\{\{TCG ID\|[^}]*\}\}/g, '').slice(-200), first: ds[0] || null, single: ds.length === 1, section: lastSectionDate, names: m[2] });
    }
    // numbered promos run roughly in order: bound each card by its dated neighbours (median of 5, so a
    // later reissue date on one neighbour can't drag the bound)
    const sorted = [...entries].sort((a, b) => a.n - b.n);
    const dated = sorted.filter((e) => e.first && e.n);
    const med = (xs) => { const s = [...xs].sort(); return s.length ? s[Math.floor(s.length / 2)] : null; };
    const res = {};
    for (const e of sorted) {
      const lower = med(dated.filter((x) => x.n < e.n).slice(-5).map((x) => x.first));
      const upper = med(dated.filter((x) => x.n > e.n).slice(0, 5).map((x) => x.first));
      res[e.num || e.names.slice(0, 60)] = { date: e.first, floor: lower, ceil: upper, section: e.section, text: e.text };
    }
    out[name] = res;
  }
  await sleep(1000);
}
fs.writeFileSync(`${A}/promo-dates.json`, JSON.stringify(out, null, 1));
console.log(Object.entries(out).map(([k, v]) => `${k}: ${Object.keys(v).length}`).join('\n'));
