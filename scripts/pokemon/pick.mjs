// Pick the earliest Japanese card for every Pokémon from Bulbapedia's card lists.
// In:  .audit/pokemon/bp-cards.json, jp-set-dates.json, TCGdex clone (for scans)
// Out: .audit/pokemon/picks.json  (one row per Pokémon with confidence + reasons)
import fs from 'node:fs';
import path from 'node:path';
const A = '.audit/pokemon';
const bp = JSON.parse(fs.readFileSync(`${A}/bp-cards.json`, 'utf8'));
const dates = JSON.parse(fs.readFileSync(`${A}/jp-set-dates.json`, 'utf8'));
const dex = JSON.parse(fs.readFileSync('apps/web/src/data/pokedex.json', 'utf8'));
Object.assign(dates, {
  'Beginning Set': { date: '2010-10-29', approx: false, kind: 'deck', manual: true },
});
// ---- TCGdex sets, keyed by English/Indonesian name and by date
const root = `${A}/cards-database/data-asia`;
const tsets = [];
for (const serie of fs.readdirSync(root)) {
  const sd = path.join(root, serie);
  if (!fs.statSync(sd).isDirectory()) continue;
  for (const f of fs.readdirSync(sd)) {
    if (!f.endsWith('.ts')) continue;
    const src = fs.readFileSync(path.join(sd, f), 'utf8');
    const id = (src.match(/id:\s*'([^']+)'/) || [])[1];
    const ja = (src.match(/releaseDate:\s*\{[^}]*?ja:\s*'([^']+)'/s) || src.match(/releaseDate:\s*'([^']+)'/) || [])[1];
    const names = [...src.matchAll(/\b(?:en|id):\s*'([^']+)'/g)].map((m) => m[1].toLowerCase());
    const folder = f.replace(/\.ts$/, '');
    tsets.push({ serie, folder, id, date: ja, names, dir: path.join(sd, folder) });
  }
}
const tcgdexFor = (jpset, date, jpnum, dexNo) => {
  if (!jpnum) return null;
  const num = jpnum.split('/')[0].replace(/^0+(?=\d)/, '');
  const byName = tsets.filter((s) => s.names.includes((jpset || '').toLowerCase()));
  const pool = byName.length ? byName : tsets.filter((s) => s.date === date);
  for (const s of pool) {
    if (!fs.existsSync(s.dir)) continue;
    const files = fs.readdirSync(s.dir);
    const hit = files.find((f) => f.replace(/\.ts$/, '').replace(/^0+(?=\d)/, '') === num);
    if (!hit) continue;
    const src = fs.readFileSync(path.join(s.dir, hit), 'utf8');
    const ids = ((src.match(/dexId:\s*\[([^\]]*)\]/) || [])[1] || '').split(',').map((x) => parseInt(x, 10));
    if (!ids.includes(dexNo)) continue;
    const nameJa = (src.match(/name:\s*\{[^}]*?ja:\s*'([^']+)'/s) || [])[1];
    const illustrator = (src.match(/illustrator:\s*'([^']+)'/) || [])[1];
    return { nameJa, illustrator, serie: s.serie, set: s.folder, localId: hit.replace(/\.ts$/, ''), url: `https://assets.tcgdex.net/ja/${s.serie}/${s.folder}/${hit.replace(/\.ts$/, '')}/high.webp`, byName: !!byName.length };
  }
  return null;
};
const addDays0 = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const numOf = (s) => parseInt(String(s || '').split('/')[0].replace(/\D/g, '') || '9999', 10);
const setInfo = (r) => dates[r.jpset] || (r.jpsetlink && dates[r.jpsetlink]) || null;
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const promo = JSON.parse(fs.readFileSync(`${A}/promo-dates.json`, 'utf8'));
// earliest possible date for one release, plus how sure we are
function whenOf(r) {
  const si = r.info;
  if (!si) return { date: null, how: 'undated set' };
  if (si.kind !== 'promo') return { date: si.date, how: si.approx ? 'month only' : 'set date' };
  const pset = promo[r.jpset] || (r.jpsetlink && promo[r.jpsetlink]);
  const e = pset && r.jpnum && (pset[r.jpnum] || pset[Object.keys(pset).find((k) => k.split('/')[0] === r.jpnum.split('/')[0])]);
  if (e?.date) return { date: e.date, how: 'promo dated' };
  if (e?.floor || e?.ceil) {
    const f = e.floor ? addDays(e.floor, -60) : si.date;
    return { date: f, ceil: e.ceil, how: `undated promo, numbered between cards of ${e.floor || '?'} and ${e.ceil || '?'}` };
  }
  if (e?.section) return { date: e.section, how: 'promo section' };
  return { date: si.date, how: 'promo range start' };
}
const rows = [];
for (const p of bp) {
  const d = dex.find((x) => x.no === p.no);
  const rels = [];
  for (const c of p.cards) for (const r of c.releases) {
    if (!r.jpset) continue;
    const si = setInfo(r);
    rels.push({ card: c.label, raw: c.raw, ...r, info: si });
  }
  const row = { no: p.no, name: d.name, gen: d.gen, reasons: [] };
  if (!rels.length) { row.confidence = 'missing-jp'; row.enOnly = p.cards.slice(0, 3).map((c) => c.label); rows.push(row); continue; }
  for (const r of rels) r.when = whenOf(r);
  const firm = rels.filter((r) => r.info && !r.info.approx && (r.info.kind !== 'promo' || r.when.how === 'promo dated'));
  for (const r of firm) r.info = { ...r.info, date: r.when.date };
  firm.sort((a, b) => a.info.date.localeCompare(b.info.date) || numOf(a.jpnum) - numOf(b.jpnum));
  const best = firm[0];
  if (!best) { row.confidence = 'check-promo'; row.reasons.push('only promo/undated releases'); }
  const day = best?.info.date;
  const sameDay = best ? firm.filter((r) => r.info.date === day) : [];
  const setsThatDay = [...new Set(sameDay.map((r) => r.jpset))];
  // pick: prefer main/sub sets over decks on the same day, then lowest number
  let pick = best;
  if (setsThatDay.length > 1) {
    const mains = sameDay.filter((r) => ['main', 'sub'].includes(r.info.kind));
    const pool = mains.length ? mains : sameDay;
    pool.sort((a, b) => numOf(a.jpnum) - numOf(b.jpnum));
    pick = pool[0];
    const kinds = new Set(sameDay.map((r) => r.info.kind));
    if (kinds.has('deck') || kinds.has('other')) row.reasons.push(`same-day deck and set: ${setsThatDay.join(' / ')}`);
    else row.reasons.push(`twin sets same day: ${setsThatDay.join(' / ')}`);
  }
  // earlier-possible releases: promos, approximate or multi-date sets, undated sets
  const maybeEarlier = rels.filter((r) => {
    if (firm.includes(r)) return false;
    if (!day || !r.when.date) return true;
    return r.when.date <= day;
  });
  row.pick = pick && { card: pick.card, jpset: pick.jpset, jpsetlink: pick.jpsetlink, jpnum: pick.jpnum, jprarity: pick.jprarity, date: pick.info.date, kind: pick.info.kind, enset: pick.enset, ennum: pick.ennum };
  if (pick) row.scan = tcgdexFor(pick.jpset, pick.info.date, pick.jpnum, p.no);
  row.sameDay = sameDay.filter((r) => r !== pick).map((r) => `${r.card} — ${r.jpset} ${r.jpnum || ''}`);
  row.maybeEarlier = maybeEarlier.map((r) => `${r.card} — ${r.jpset} ${r.jpnum || ''} (${r.when.date || '?'}, ${r.when.how})`);
  if (pick && !pick.jpnum && sameDay.some((r) => r !== pick && r.jpset === pick.jpset && r.card !== pick.card)) row.reasons.push('unnumbered set with more than one card of this Pokémon');
  const deckIssue = row.reasons.some((x) => x.startsWith('unnumbered')) || row.reasons.some((x) => x.startsWith('same-day deck'));
  row.confidence = !pick ? 'check-promo' : maybeEarlier.length ? 'check-promo' : deckIssue ? 'check-tie' : (pick.info.kind === 'deck' || pick.info.kind === 'other') ? 'check-deck' : 'high';
  rows.push(row);
}
fs.writeFileSync(`${A}/picks.json`, JSON.stringify(rows, null, 1));
const byGen = {};
for (const r of rows) { byGen[r.gen] = byGen[r.gen] || {}; byGen[r.gen][r.confidence] = (byGen[r.gen][r.confidence] || 0) + 1; }
console.table(byGen);
console.log('scans', rows.filter((r) => r.scan).length, 'of', rows.filter((r) => r.pick).length);
