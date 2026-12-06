// Find the official pokemon-card.com image for site Pokémon entries that have no picture.
// Matches on the exact collection number (e.g. 001/037) and the Japanese species name.
// Cache: .audit/pokemon/pc/ ; output: .audit/pokemon/official-matches.json
import fs from 'node:fs';
const A = '.audit/pokemon', C = `${A}/pc`;
fs.mkdirSync(C, { recursive: true });
const cards = JSON.parse(fs.readFileSync('apps/web/src/data/cards.json', 'utf8'));
const picks = JSON.parse(fs.readFileSync(`${A}/picks.json`, 'utf8'));
const dex = JSON.parse(fs.readFileSync('apps/web/src/data/pokedex.json', 'utf8'));
const csv = fs.readFileSync(`${A}/species_names.csv`, 'utf8').split('\n').map((l) => l.split(','));
const ja = {}; for (const [id, lang, name] of csv) if (lang === '1' || (lang === '11' && !ja[id])) ja[id] = ja[id] && lang === '11' ? ja[id] : name;
const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'User-Agent': 'Mozilla/5.0 (FRC research)' };
async function get(url, file) {
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  await sleep(250);
  let t;
  for (let a = 0; ; a++) {
    try { t = await (await fetch(url, { headers: UA })).text(); break; }
    catch (e) { if (a >= 4) throw e; await sleep(5000 * (a + 1)); }
  }
  fs.writeFileSync(file, t); return t;
}
const targets = cards.filter((c) => c.categories.includes('pokemon') && !c.image && c.year >= 2006 && c.released);
const out = {};
let n = 0;
// set folder -> card total ("037"), learnt from detail pages already cached
const folderTotal = {};
const folderOf = (thumb) => thumb.split('/')[5];
for (const f of fs.readdirSync(C).filter((f) => f.startsWith('d-'))) {
  const h = fs.readFileSync(`${C}/${f}`, 'utf8');
  const sub = ((h.match(/<div class="subtext[^"]*">([\s\S]*?)<\/div>/) || [])[1] || '').replace(/&nbsp;/g, '').replace(/<[^>]+>/g, '').replace(/\s/g, '');
  const img = (h.match(/card_images\/large\/([^/]+)\//) || [])[1];
  if (img && sub.includes('/')) folderTotal[img] = sub.split('/')[1];
}
for (const c of targets) {
  const d = dex.find((x) => fold(x.name) === fold(c.character));
  // the number the site entry actually names (may differ from picks.json after review)
  const want0 = (c.setInfo.match(/\b(\d{3}\/[A-Za-z0-9-]+)\b/) || [])[1];
  if (!want0) continue;
  const p = { jpnum: want0 };
  const name = ja[d.no]; if (!name) continue;
  const results = [];
  for (let page = 1; page < 6; page++) {
    const q = encodeURIComponent(name);
    const j = JSON.parse(await get(`https://www.pokemon-card.com/card-search/resultAPI.php?keyword=${q}&se_ta=&regulation_sidebar_form=all&pg=&illust=&sm_and_keyword=true&page=${page}`, `${C}/s-${d.no}-${page}.json`));
    results.push(...(j.cardList || []));
    if (page >= (j.maxPage || 1)) break;
  }
  const want = p.jpnum;
  let hit = null;
  const total = want.split('/')[1];
  for (const r of results) {
    const ft = folderTotal[folderOf(r.cardThumbFile)];
    if (ft && ft !== total && !/[A-Za-z]/.test(total)) continue;
    const h = await get(`https://www.pokemon-card.com/card-search/details.php/card/${r.cardID}/regu/all`, `${C}/d-${r.cardID}.html`);
    const title = (h.match(/<h1 class="Heading1[^"]*">([^<]*)<\/h1>/) || [])[1] || '';
    const sub = ((h.match(/<div class="subtext[^"]*">([\s\S]*?)<\/div>/) || [])[1] || '').replace(/&nbsp;/g, '').replace(/<[^>]+>/g, '').replace(/\s/g, '');
    const mark = (h.match(/regulation_logo_\d+\/([^.]+)\./) || [])[1] || '';
    if (sub.includes('/')) folderTotal[folderOf(r.cardThumbFile)] = sub.split('/')[1];
    if (sub === want && title.includes(name)) { hit = { cardID: r.cardID, title, mark, num: sub, img: `https://www.pokemon-card.com${r.cardThumbFile}` }; break; }
  }
  out[c.id] = { no: d.no, name: c.character, ja: name, want, hit, searched: results.length };
  if (++n % 20 === 0) { console.log(n, 'of', targets.length, 'hits', Object.values(out).filter((x) => x.hit).length); fs.writeFileSync(`${A}/official-matches.json`, JSON.stringify(out, null, 1)); }
}
fs.writeFileSync(`${A}/official-matches.json`, JSON.stringify(out, null, 1));
console.log('done', Object.keys(out).length, 'hits', Object.values(out).filter((x) => x.hit).length);
