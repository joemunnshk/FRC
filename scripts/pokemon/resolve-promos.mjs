// For queued "check-promo" rows, read each possibly-earlier promo's own Bulbapedia card page and take
// the date given in its Release information for that exact promo number.
// Out: .audit/pokemon/promo-resolutions.json { no: { verdict, promo?, date?, evidence? } }
import fs from 'node:fs';
const A = '.audit/pokemon', C = `${A}/bpcard`;
fs.mkdirSync(C, { recursive: true });
const picks = JSON.parse(fs.readFileSync(`${A}/picks.json`, 'utf8'));
const M = { January:1, February:2, March:3, April:4, May:5, June:6, July:7, August:8, September:9, October:10, November:11, December:12 };
const pad = (n) => String(n).padStart(2, '0');
const datesIn = (s) => [...s.matchAll(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?!\d),?\s+(\d{4})/g)].map((m) => `${m[3]}-${pad(M[m[1]])}-${pad(m[2])}`);
const ranges = (s) => [...s.matchAll(/(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+(\d{1,2})(?!\d))?,?\s+(\d{4})/g)].map((m) => {
  const ym = `${m[3]}-${pad(M[m[1]])}`;
  return m[2] ? { lo: `${ym}-${pad(m[2])}`, hi: `${ym}-${pad(m[2])}` } : { lo: `${ym}-01`, hi: `${ym}-31`, month: true };
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rows = picks.filter((r) => r.gen !== 'I' && r.gen !== 'II' && r.confidence === 'check-promo' && r.pick);
const items = [];
for (const r of rows) for (const s of r.maybeEarlier) {
  const [label, rest] = s.split(' — ');
  const num = (rest.match(/(\S+\/\S+)/) || [])[1];
  items.push({ no: r.no, label, num, rest });
}
const titles = [...new Set(items.map((i) => i.label))].filter((t) => !fs.existsSync(`${C}/${encodeURIComponent(t)}.txt`));
for (let i = 0; i < titles.length; i += 20) {
  const b = titles.slice(i, i + 20);
  const url = 'https://bulbapedia.bulbagarden.net/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=' + encodeURIComponent(b.join('|'));
  const j = await (await fetch(url, { headers: { 'User-Agent': 'FRC-research/1.0' } })).json();
  const back = {};
  for (const n of j.query.normalized || []) back[n.to] = n.from;
  for (const n of j.query.redirects || []) back[n.to] = back[n.from] || n.from;
  const got = new Set();
  for (const p of j.query.pages) {
    const t = p.revisions?.[0]?.slots?.main?.content; if (!t) continue;
    const orig = back[p.title] || p.title; got.add(orig);
    fs.writeFileSync(`${C}/${encodeURIComponent(orig)}.txt`, t);
  }
  for (const t of b) if (!got.has(t)) fs.writeFileSync(`${C}/${encodeURIComponent(t)}.txt`, '');
  await sleep(1200);
}
const res = {};
for (const r of rows) {
  const mine = items.filter((i) => i.no === r.no);
  let earliest = null, unresolved = [];
  for (const it of mine) {
    const t = fs.readFileSync(`${C}/${encodeURIComponent(it.label)}.txt`, 'utf8');
    const ri = t.split(/==\s*Release information\s*==/)[1]?.split(/\n==[^=]/)[0] || '';
    if (!ri) { unresolved.push(it.label + ' ' + (it.num || '')); continue; }
    it.num = it.num || '\u0000';
    const plain = ri.replace(/\{\{[^{}|]*\|[^{}|]*\|([^{}]*)\}\}/g, '$1').replace(/\{\{[^{}|]*\|([^{}]*)\}\}/g, '$1').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/''+/g, '');
    // the paragraph that names this promo number; its earliest full date is when the card first came out
    const setName = it.rest.replace(/\s+\S+\/\S+.*$/, '').replace(/\s*\(.*$/, '').trim();
    const paras = plain.split(/\n\s*\n/);
    let sentences = paras.filter((s) => s.includes(it.num));
    if (!sentences.flatMap(datesIn).length) sentences = paras.flatMap((p) => p.split(/(?<=\.)\s+/)).filter((s) => s.includes(it.num) || (setName && s.includes(setName)) || /^In Japan/.test(s));
    const ds = sentences.flatMap(datesIn).sort();
    if (!ds.length) {
      // month-only: settle only when the whole month is clearly before or after the candidate's day
      const rg = sentences.flatMap(ranges).filter((x) => x.month).sort((a, b) => a.lo.localeCompare(b.lo));
      if (rg.length && rg[0].lo > r.pick.date) continue; // later: fine
      if (rg.length && rg[0].hi < r.pick.date) {
        if (!earliest || rg[0].lo < earliest.date) earliest = { date: rg[0].lo, month: true, promo: it.label, num: it.num, evidence: sentences.find((s) => ranges(s).some((x) => x.lo === rg[0].lo)).slice(0, 400) };
        continue;
      }
      unresolved.push(it.label + ' ' + it.num); continue;
    }
    if (!earliest || ds[0] < earliest.date) earliest = { date: ds[0], promo: it.label, num: it.num, evidence: sentences.find((s) => datesIn(s).includes(ds[0])).slice(0, 400) };
  }
  const day = r.pick.date;
  if (earliest && earliest.date === day) res[r.no] = { verdict: 'same-day-promo', ...earliest, unresolved };
  else if (earliest && earliest.date < day) res[r.no] = { verdict: 'promo-first', ...earliest, unresolved };
  else if (!unresolved.length) res[r.no] = { verdict: 'pick-stands', checked: mine.length, earliestPromo: earliest };
  else res[r.no] = { verdict: 'still-open', unresolved, earliestPromo: earliest };
}
fs.writeFileSync(`${A}/promo-resolutions.json`, JSON.stringify(res, null, 1));
const cnt = {}; for (const v of Object.values(res)) cnt[v.verdict] = (cnt[v.verdict] || 0) + 1;
console.log(rows.length, cnt);
