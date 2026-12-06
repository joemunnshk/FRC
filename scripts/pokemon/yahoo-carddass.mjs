// Yahoo! Auctions sold-listing photos for the Gen 1 Bandai Carddass entries (Carddass No. = Pokédex No.).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const A = '.audit/pokemon';
const cards = JSON.parse(fs.readFileSync('apps/web/src/data/cards.json', 'utf8'));
const csv = fs.readFileSync(`${A}/species_names.csv`, 'utf8').split('\n').map((l) => l.split(','));
const ja = {}; for (const [id, lang, name] of csv) if (lang === '1') ja[id] = name;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BAD = /FILE|トップサン|topsun|シールダス|1997|1998|パート[3-9]|第[3-9]弾|ポケモンキッズ|まとめ|セット売|\d+枚|大量|lot|束|引退|復刻|20th|25th|2016|2017|2021|アニバーサリー|記念|コンプ|フルコンプ/i;
const out = {};
for (const c of cards.filter((x) => x.categories.includes('pokemon') && !x.image && /Carddass Part [12] #(\d+)/.test(x.setInfo))) {
  const no = +(c.setInfo.match(/Pokédex #(\d+)/) || c.setInfo.match(/#(\d+)/))[1]; const name = ja[no]; const n3 = String(no).padStart(3, '0');
  const file = `${A}/yac/${no}.html`;
  if (!fs.existsSync(file)) {
    const q = encodeURIComponent(`カードダス ポケモン ${name} ${n3}`);
    try { execFileSync('curl', ['-s', '-m', '40', '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36', '-o', file, `https://auctions.yahoo.co.jp/closedsearch/closedsearch?p=${q}&n=50`]); } catch { continue; }
    await sleep(1500);
  }
  const t = fs.readFileSync(file, 'utf8');
  const items = [...t.matchAll(/href="https:\/\/auctions\.yahoo\.co\.jp\/jp\/auction\/(\w+)"[^>]*>(?:(?!<\/a>).)*?<img[^>]*src="([^"]+)" alt="([^"]*)"/gs)]
    .map((m) => ({ id: m[1], img: m[2].replace('https://auc-pctr.c.yimg.jp/i/', 'https://').replace(/\?.*$/, ''), title: m[3].replace(/&amp;/g, '&') }));
  const base = items.filter((i) => i.title.includes(name) && /カードダス/.test(i.title) && new RegExp(`(No\\.?|NO\\.?|№|#|\\b)0*${no}(?!\\d)`).test(i.title) && !BAD.test(i.title));
  const strict = base.filter((i) => /赤|緑|1996|MONSTERS COLLECTION|第[12]弾|パート[12１２]|Part ?[12]/i.test(i.title));
  const ok = [...strict, ...base.filter((i) => !strict.includes(i))];
  out[c.id] = { name: c.character, ja: name, num: n3, setInfo: c.setInfo, cands: ok.slice(0, 6) };
  for (const [i, cd] of ok.slice(0, 6).entries()) { const f = `${A}/ya-img/${c.id}--${i}.jpg`; if (!fs.existsSync(f)) try { execFileSync('curl', ['-sf', '-m', '40', '-A', 'Mozilla/5.0', '-o', f, cd.img]); } catch {} }
}
fs.writeFileSync(`${A}/yahoo-carddass.json`, JSON.stringify(out, null, 1));
console.log('with candidates', Object.values(out).filter((x) => x.cands.length).length, 'of', Object.keys(out).length);
