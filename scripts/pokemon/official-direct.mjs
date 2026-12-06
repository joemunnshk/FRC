// Direct pass on pokemon-card.com for numbered entries still without a picture: search the
// Japanese name, open every result's detail page, and keep the one whose printed number matches.
import fs from 'node:fs';
const A = '.audit/pokemon', C = `${A}/pc`;
const cards = JSON.parse(fs.readFileSync('apps/web/src/data/cards.json', 'utf8'));
const dex = JSON.parse(fs.readFileSync('apps/web/src/data/pokedex.json', 'utf8'));
const csv = fs.readFileSync(`${A}/species_names.csv`, 'utf8').split('\n').map((l) => l.split(','));
const ja = {}; for (const [id, lang, name] of csv) if (lang === '1') ja[id] = name;
const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, file) {
  if (file && fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  for (let a = 0; ; a++) {
    try { await sleep(300); const t = await (await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (FRC research)' } })).text(); if (file) fs.writeFileSync(file, t); return t; }
    catch (e) { if (a >= 3) throw e; await sleep(4000); }
  }
}
const out = {};
for (const c of cards.filter((x) => x.categories.includes('pokemon') && !x.image && x.year >= 2006)) {
  const m = c.setInfo.match(/\b(\d{3})\/([\dA-Za-z-]+)\b/); if (!m) continue;
  const d = dex.find((x) => fold(x.name) === fold(c.character)); if (!d) continue;
  const name = ja[d.no]; const want = `${m[1]}/${m[2]}`;
  const hits = [];
  for (let p = 1; p <= 4; p++) {
    const r = JSON.parse(await get(`https://www.pokemon-card.com/card-search/resultAPI.php?keyword=${encodeURIComponent(name)}&se_ta=&regulation_sidebar_form=all&pg=&illust=&sm_and_keyword=true&page=${p}`, `${C}/q-${d.no}-${p}.json`));
    for (const x of r.cardList || []) {
      const t = await get(`https://www.pokemon-card.com/card-search/details.php/card/${x.cardID}/regu/all`, `${C}/d-${x.cardID}.html`);
      const h1 = (t.match(/<h1 class="Heading1[^"]*">([^<]*)<\/h1>/) || [])[1] || '';
      const sub = (t.match(/class="subtext[^"]*">([\s\S]*?)<\/div>/) || [])[1] || '';
      const num = sub.replace(/<[^>]*>|&nbsp;|\s/g, '');
      if (num.includes(want) && h1.includes(name)) hits.push({ id: x.cardID, img: 'https://www.pokemon-card.com' + x.cardThumbFile, h1, num });
    }
    if (p >= (r.maxPage || 1)) break;
  }
  out[c.id] = { want, name, hits };
  console.log(c.id, want, hits.length, hits.map((h) => h.img.split('/').slice(-2).join('/')).join(' '));
}
fs.writeFileSync(`${A}/official-direct.json`, JSON.stringify(out, null, 1));
