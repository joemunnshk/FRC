// DP-era Japanese cards carry no collection number, so match pokemon-card.com images by
// Japanese name + the set's folder code, and only when exactly one card fits.
import fs from 'node:fs';
const A = '.audit/pokemon', C = `${A}/pc`;
const cards = JSON.parse(fs.readFileSync('apps/web/src/data/cards.json', 'utf8'));
const dex = JSON.parse(fs.readFileSync('apps/web/src/data/pokedex.json', 'utf8'));
const csv = fs.readFileSync(`${A}/species_names.csv`, 'utf8').split('\n').map((l) => l.split(','));
const ja = {}; for (const [id, lang, name] of csv) if (lang === '1') ja[id] = name;
const SETS = { 'Space-Time Creation': 'DP1', 'Secret of the Lakes': 'DP2', 'Shining Darkness': 'DP3', 'Moonlit Pursuit': 'DP4', 'Dawn Dash': 'DP4', 'Cry from the Mysterious': 'DP5', 'Temple of Anger': 'DP5', 'Intense Fight in the Destroyed Sky': 'DP6' };
const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, file) {
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  await sleep(300);
  for (let a = 0; ; a++) {
    try { const t = await (await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (FRC research)' } })).text(); fs.writeFileSync(file, t); return t; }
    catch (e) { if (a >= 4) throw e; await sleep(5000 * (a + 1)); }
  }
}
const out = {};
for (const c of cards.filter((x) => x.categories.includes('pokemon') && !x.image && x.year >= 2006 && x.year <= 2010)) {
  const set = (c.setInfo.match(/‘([^’]+)’/) || [])[1];
  const code = SETS[set]; if (!code) continue;
  const d = dex.find((x) => fold(x.name) === fold(c.character));
  const name = ja[d.no]; if (!name) continue;
  const lvx = /LV\.X/i.test(c.setInfo);
  const results = [];
  for (let page = 1; page < 8; page++) {
    const j = JSON.parse(await get(`https://www.pokemon-card.com/card-search/resultAPI.php?keyword=${encodeURIComponent(name)}&se_ta=&regulation_sidebar_form=all&pg=&illust=&sm_and_keyword=true&page=${page}`, `${C}/s-${d.no}-${page}.json`));
    results.push(...(j.cardList || []));
    if (page >= (j.maxPage || 1)) break;
  }
  const inSet = results.filter((r) => { const f = r.cardThumbFile.split('/')[5]; return f === code || f.startsWith(code + '-'); });
  const fits = inSet.filter((r) => { const n = r.cardNameViewText.replace(/\s/g, ''); return lvx ? n.startsWith(name) && /LV/i.test(n) : n === name; });
  out[c.id] = { name: c.character, ja: name, set, code, inSet: inSet.map((r) => r.cardNameViewText), hit: fits.length === 1 ? { cardID: fits[0].cardID, img: `https://www.pokemon-card.com${fits[0].cardThumbFile}`, num: 'unnumbered' } : null, fits: fits.length };
}
fs.writeFileSync(`${A}/official-dp.json`, JSON.stringify(out, null, 1));
const v = Object.values(out);
console.log('targets', v.length, 'hits', v.filter((x) => x.hit).length, 'none-in-set', v.filter((x) => !x.inSet.length).length, 'multi', v.filter((x) => x.fits > 1).length);
