// Second pass for entries still without a picture: broader Yahoo! Auctions queries
// (two phrasings), up to 6 new candidates each, downloaded for a visual check.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const A = '.audit/pokemon';
const cards = JSON.parse(fs.readFileSync('apps/web/src/data/cards.json', 'utf8'));
const dex = JSON.parse(fs.readFileSync('apps/web/src/data/pokedex.json', 'utf8'));
const csv = fs.readFileSync(`${A}/species_names.csv`, 'utf8').split('\n').map((l) => l.split(','));
const ja = {}; for (const [id, lang, name] of csv) if (lang === '1') ja[id] = name;
const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LOT = /まとめ|セット売|\d+枚|大量|lot|束|引退|コレクション売|PSA|BGS|ARS|鑑定/i;
const prev = JSON.parse(fs.readFileSync(`${A}/yahoo-matches.json`, 'utf8'));
const out = {};
const targets = cards.filter((c) => c.categories.includes('pokemon') && !c.image && /\b\d{3}\/[\dA-Za-z-]+\b/.test(c.setInfo));
for (const c of targets) {
  const d = dex.find((x) => fold(x.name) === fold(c.character)); if (!d) continue;
  const name = ja[d.no]; const num = c.setInfo.match(/\b(\d{3}\/[\dA-Za-z-]+)\b/)[1];
  const seen = new Set((prev[c.id]?.cands || []).map((x) => x.id));
  const items = [];
  for (const [qi, q] of [`${name} ${num}`, `ポケカ ${name} ${num.split('/')[0]}`].entries()) {
    const file = `${A}/ya2/${c.id}-${qi}.html`;
    if (!fs.existsSync(file)) {
      try { execFileSync('curl', ['-s', '-m', '40', '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36', '-o', file, `https://auctions.yahoo.co.jp/closedsearch/closedsearch?p=${encodeURIComponent(q)}&n=50`]); } catch { continue; }
      await sleep(1500);
    }
    const t = fs.readFileSync(file, 'utf8');
    items.push(...[...t.matchAll(/href="https:\/\/auctions\.yahoo\.co\.jp\/jp\/auction\/(\w+)"[^>]*>(?:(?!<\/a>).)*?<img[^>]*src="([^"]+)" alt="([^"]*)"/gs)]
      .map((m) => ({ id: m[1], img: m[2].replace('https://auc-pctr.c.yimg.jp/i/', 'https://').replace(/\?.*$/, ''), title: m[3].replace(/&amp;/g, '&') })));
  }
  const [n0, tot] = num.split('/');
  const re = new RegExp(`(?<!\\d)${n0}\\s*/\\s*${tot}(?![\\dA-Za-z])`);
  const ok = []; for (const i of items) if (i.title.includes(name) && re.test(i.title) && !LOT.test(i.title) && !seen.has(i.id) && !ok.some((o) => o.id === i.id)) ok.push(i);
  out[c.id] = { name: c.character, ja: name, num, setInfo: c.setInfo, cands: ok.slice(0, 6) };
  for (const [i, cd] of ok.slice(0, 6).entries()) { const f = `${A}/ya-img/${c.id}--b${i}.jpg`; if (!fs.existsSync(f)) try { execFileSync('curl', ['-sf', '-m', '40', '-A', 'Mozilla/5.0', '-o', f, cd.img]); } catch {} }
}
fs.writeFileSync(`${A}/yahoo-matches2.json`, JSON.stringify(out, null, 1));
console.log('targets', targets.length, 'with new candidates', Object.values(out).filter((x) => x.cands.length).length);
