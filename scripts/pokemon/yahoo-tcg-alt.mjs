// Photos for the "Pokémon TCG only" entries (category pokemon-tcg): the first
// game card of a Pokémon whose first card of any kind was a Carddass. Searches
// Yahoo! Auctions Japan sold listings by Japanese name and set, keeps titles
// that name the Pokémon and the set and are not a lot, a grade or someone
// else's Pokémon, and downloads up to 4 per card for a check by eye.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const A = '.audit/pokemon';
const cards = JSON.parse(fs.readFileSync('apps/web/src/data/cards.json', 'utf8'));
const dex = JSON.parse(fs.readFileSync('apps/web/src/data/pokedex.json', 'utf8'));
const csv = fs.readFileSync(`${A}/species_names.csv`, 'utf8').split('\n').map((l) => l.split(','));
const ja = {}; for (const [id, lang, name] of csv) if (lang === '1') ja[id] = name;
const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BAD = /まとめ|セット売|\d+枚|大量|lot|束|引退|コレクション|英語|英字|海外|English|わるい|ひかる|ロケット団|プロモ|PSA|BGS|ARS|CGC|鑑定|未開封|パック\s*$|BOX|ボックス|デッキ|ファイル|ジャンボ|シート|青版|赤版|緑版|Vending|イントロ|neo|めざめる/i;
const SETS = [
  [/Expansion Pack/, ['旧裏 第1弾', '旧裏 拡張パック'], /第1弾|第一弾|拡張パック|初版|マークなし|旧裏/],
  [/Pokémon Jungle/, ['旧裏 ジャングル', '旧裏 第2弾'], /ジャングル|第2弾|第二弾/],
  [/Mystery of the Fossils/, ['旧裏 化石の秘密', '旧裏 第3弾'], /化石|第3弾|第三弾/],
];
fs.mkdirSync(`${A}/yt`, { recursive: true });
const out = {};
const targets = cards.filter((c) => c.categories.includes('pokemon-tcg') && !c.image);
for (const c of targets) {
  const set = SETS.find(([r]) => r.test(c.setInfo)); if (!set) continue;
  const d = dex.find((x) => fold(x.name) === fold(c.character)); if (!d) continue;
  const name = ja[d.no];
  const items = [];
  for (const [qi, q] of set[1].entries()) {
    const file = `${A}/yt/${c.id}-${qi}.html`;
    if (!fs.existsSync(file)) {
      try { execFileSync('curl', ['-s', '-m', '40', '-A', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36', '-o', file, `https://auctions.yahoo.co.jp/closedsearch/closedsearch?p=${encodeURIComponent(name + ' ' + q)}&n=50`]); } catch { continue; }
      await sleep(1200);
    }
    const t = fs.readFileSync(file, 'utf8');
    items.push(...[...t.matchAll(/href="https:\/\/auctions\.yahoo\.co\.jp\/jp\/auction\/(\w+)"[^>]*>(?:(?!<\/a>).)*?<img[^>]*src="([^"]+)" alt="([^"]*)"/gs)]
      .map((m) => ({ id: m[1], img: m[2].replace('https://auc-pctr.c.yimg.jp/i/', 'https://').replace(/\?.*$/, ''), title: m[3].replace(/&amp;/g, '&') })));
  }
  const owner = new RegExp(`の\\s*${name}`);
  const ok = [];
  for (const i of items) if (i.title.includes(name) && set[2].test(i.title) && !BAD.test(i.title) && !owner.test(i.title) && !ok.some((o) => o.id === i.id)) ok.push(i);
  out[c.id] = { name: c.character, ja: name, setInfo: c.setInfo, cands: ok.slice(0, 4) };
  for (const [i, cd] of ok.slice(0, 4).entries()) { const f = `${A}/ya-img/${c.id}--t${i}.jpg`; if (!fs.existsSync(f)) try { execFileSync('curl', ['-sf', '-m', '40', '-A', 'Mozilla/5.0', '-o', f, cd.img]); } catch {} }
}
fs.writeFileSync(`${A}/tcg-alt-matches.json`, JSON.stringify(out, null, 1));
console.log('targets', targets.length, 'searched', Object.keys(out).length, 'with candidates', Object.values(out).filter((x) => x.cands.length).length);
