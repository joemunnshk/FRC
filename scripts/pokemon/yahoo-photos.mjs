// Find a photo of a real copy for Pokémon entries without a picture, from Yahoo! Auctions closed
// (sold) listings. A listing qualifies only if its title has the Japanese name AND the exact card
// number, and isn't a lot. Candidates are saved for a visual check before anything is attached.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const A = '.audit/pokemon';
const cards = JSON.parse(fs.readFileSync('apps/web/src/data/cards.json', 'utf8'));
const dex = JSON.parse(fs.readFileSync('apps/web/src/data/pokedex.json', 'utf8'));
const csv = fs.readFileSync(`${A}/species_names.csv`, 'utf8').split('\n').map((l) => l.split(','));
const ja = {}; for (const [id, lang, name] of csv) if (lang === '1') ja[id] = name;
const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LOT = /まとめ|セット売|\d+枚|大量|lot|束|引退|コレクション売/i;
const out = fs.existsSync(`${A}/yahoo-matches.json`) ? JSON.parse(fs.readFileSync(`${A}/yahoo-matches.json`, 'utf8')) : {};
const targets = cards.filter((c) => c.categories.includes('pokemon') && !c.image && /\b\d{3}\/[\dA-Za-z-]+\b/.test(c.setInfo));
console.log('targets', targets.length);
for (const c of targets) {
  if (out[c.id]) continue;
  const d = dex.find((x) => fold(x.name) === fold(c.character));
  const name = ja[d.no]; const num = c.setInfo.match(/\b(\d{3}\/[\dA-Za-z-]+)\b/)[1];
  const file = `${A}/ya/${c.id}.html`;
  if (!fs.existsSync(file)) {
    const q = encodeURIComponent(`ポケモンカード ${name} ${num}`);
    try { execFileSync('curl', ['-s', '-m', '40', '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36', '-o', file, `https://auctions.yahoo.co.jp/closedsearch/closedsearch?p=${q}&n=50`]); } catch { continue; }
    await sleep(1500);
  }
  const t = fs.readFileSync(file, 'utf8');
  const items = [...t.matchAll(/href="https:\/\/auctions\.yahoo\.co\.jp\/jp\/auction\/(\w+)"[^>]*>(?:(?!<\/a>).)*?<img[^>]*src="([^"]+)" alt="([^"]*)"/gs)]
    .map((m) => ({ id: m[1], img: m[2].replace('https://auc-pctr.c.yimg.jp/i/', 'https://').replace(/\?.*$/, ''), title: m[3].replace(/&amp;/g, '&') }));
  const ok = items.filter((i) => i.title.includes(name) && i.title.replace(/\s/g, '').includes(num) && !LOT.test(i.title));
  out[c.id] = { name: c.character, ja: name, num, setInfo: c.setInfo, cands: ok.slice(0, 4) };
}
fs.writeFileSync(`${A}/yahoo-matches.json`, JSON.stringify(out, null, 1));
const v = Object.values(out);
console.log('with candidates', v.filter((x) => x.cands.length).length, 'of', v.length);
