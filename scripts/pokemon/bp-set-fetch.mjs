// For Japanese sets not in the expansion list (decks, promos), fetch "<set> (TCG)" from Bulbapedia
// and take the infobox release/period date. Adds to .audit/pokemon/jp-set-dates.json as kind deck/promo.
import fs from 'node:fs';
const datesFile = '.audit/pokemon/jp-set-dates.json';
const dates = JSON.parse(fs.readFileSync(datesFile, 'utf8'));
const unk = JSON.parse(fs.readFileSync('.audit/pokemon/unmapped-sets.json', 'utf8'));
const M = { January:1, February:2, March:3, April:4, May:5, June:6, July:7, August:8, September:9, October:10, November:11, December:12 };
const pad = (n) => String(n).padStart(2, '0');
const firstDate = (s) => {
  const all = [...s.matchAll(/(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+(\d{1,2})(?!\d))?,?\s+(\d{4})/g)]
    .map((m) => ({ iso: `${m[3]}-${pad(M[m[1]])}-${pad(m[2] || 1)}`, approx: !m[2] }));
  all.sort((a, b) => a.iso.localeCompare(b.iso));
  return all[0] ? { ...all[0], multi: all.length > 1, end: all.length > 1 ? all[all.length - 1].iso : undefined } : null;
};
const titles = [...new Set(Object.entries(unk).filter(([k]) => !dates[k]).flatMap(([k, v]) => [k, v.link].filter(Boolean)))];
const got = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < titles.length; i += 5) {
  const b = titles.slice(i, i + 5);
  const url = 'https://bulbapedia.bulbagarden.net/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=' + encodeURIComponent(b.map((t) => `${t} (TCG)`).join('|'));
  const j = await (await fetch(url, { headers: { 'User-Agent': 'FRC-research/1.0' } })).json();
  const back = {};
  for (const n of j.query.normalized || []) back[n.to] = n.from;
  for (const n of j.query.redirects || []) back[n.to] = back[n.from] || n.from;
  for (const p of j.query.pages) {
    const t = p.revisions?.[0]?.slots?.main?.content; if (!t) continue;
    const orig = (back[p.title] || p.title).replace(/ \(TCG\)$/, '');
    const fields = [...t.matchAll(/\|\s*(\w*release\w*|period)\s*=([^\n]*)/gi)].map((m) => [m[1].toLowerCase(), m[2]]);
    const pick = fields.find(([k]) => /^j[ap]/.test(k)) || fields.find(([k]) => k === 'release') || fields.find(([k]) => k === 'period') || fields.find(([k]) => !/^en/.test(k));
    const box = pick ? pick[1] : '';
    const d = firstDate(box) || null;
    const kind = /TCGPromoInfobox/.test(t) ? 'promo' : /DeckInfobox/.test(t) ? 'deck' : 'other';
    got[orig] = d ? { date: d.iso, approx: d.approx, kind, ...(d.multi ? { end: d.end, multi: true } : {}) } : { kind, nodate: true };
  }
  await sleep(1000);
}
let added = 0, missing = [];
for (const [k, v] of Object.entries(unk)) {
  const r = (got[k] && !got[k].nodate && got[k]) || (v.link && got[v.link] && !got[v.link].nodate && { ...got[v.link], via: v.link });
  if (r) { dates[k] = r; added++; } else missing.push(`${v.n} ${k}${v.link ? ' -> ' + v.link : ''}`);
}
fs.writeFileSync(datesFile, JSON.stringify(dates, null, 1));
console.log('added', added, 'still missing', missing.length); console.log(missing.slice(0, 80).join('\n'));
