// Load accepted picks into cards.json + card-details.json, and download TCGdex scans.
//   node scripts/pokemon/apply.mjs --gens III,IV [--dry]
// Accepts confidence high and check-deck. Never touches a Pokémon already on the site.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const A = '.audit/pokemon';
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const gens = (arg('--gens') || '').split(',').filter(Boolean);
const dry = process.argv.includes('--dry');
// --tcg-alt: for each Pokémon whose first card is not a game card (Bandai Carddass and the like),
// add its first Pokémon Card Game card as a separate entry in category 'pokemon-tcg'. Those entries
// show only when the Pokémon list's "Pokémon TCG only" box is ticked (Joe, 6 Dec 2026).
const alt = process.argv.includes('--tcg-alt');
const picks = JSON.parse(fs.readFileSync(`${A}/picks.json`, 'utf8'));
const bp = JSON.parse(fs.readFileSync(`${A}/bp-cards.json`, 'utf8'));
const dexList = JSON.parse(fs.readFileSync('apps/web/src/data/pokedex.json', 'utf8'));
const CJ = 'apps/web/src/data/cards.json', DJ = 'apps/web/src/data/card-details.json';
const cards = JSON.parse(fs.readFileSync(CJ, 'utf8'));
const details = JSON.parse(fs.readFileSync(DJ, 'utf8'));
const fold = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const slug = (t) => fold(t).replace(/♀/g, '-f').replace(/♂/g, '-m').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const onSite = new Set(cards.filter((c) => c.categories.includes('pokemon')).map((c) => fold(c.character)));
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
// monthOnly 'year': only the year is known (e.g. a 2003 Players Club kit)
const longDate = (iso, monthOnly) => { const [y, m, d] = iso.split('-').map(Number); if (monthOnly === 'year') return String(y); return monthOnly ? `${MONTHS[m - 1]} ${y}` : `${d} ${MONTHS[m - 1]} ${y}`; };
const wiki = (t) => `https://bulbapedia.bulbagarden.net/wiki/${encodeURIComponent(t.replace(/ /g, '_')).replace(/%2F/g, '/')}`;
const cardName = (label) => label.replace(/\s*\([^)]*\)\s*$/, '').trim();
const ids = new Set(cards.map((c) => c.id));
const NON_TCG = /^(Bandai|Meiji|Topsun|Top Seika)/;
const nonTcgMain = new Map(cards.filter((c) => c.categories.includes('pokemon') && NON_TCG.test(c.setInfo)).map((c) => [fold(c.character), c]));
const hasAlt = new Set(cards.filter((c) => c.categories.includes('pokemon-tcg')).map((c) => fold(c.character)));
const cands = JSON.parse(fs.readFileSync(`${A}/candidates.json`, 'utf8'));
const added = [], imgs = [];
fs.mkdirSync('.image-originals', { recursive: true });
function fetchScan(file, url) {
  const out = `.image-originals/${file}`;
  if (fs.existsSync(out)) return true;
  const tmp = `${process.env.TMPDIR || '/tmp'}/frc-${file}.webp`;
  try {
    execFileSync('curl', ['-sf', '-m', '60', '-o', tmp, url]);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '92', tmp, '--out', out], { stdio: 'ignore' });
    return true;
  } catch { return false; } finally { try { fs.unlinkSync(tmp); } catch {} }
}
const resol = fs.existsSync(`${A}/promo-resolutions.json`) ? JSON.parse(fs.readFileSync(`${A}/promo-resolutions.json`, 'utf8')) : {};
const SKIP = new Set([]); // 837 Rolycoly and 856 Hatenna resolved 6 Dec 2026: Gym Promo Pack 2 came after Rebellion Crash
const HOLD = new Set([175, 239, 182]);
const promoSet = (num) => ({ 'DP-P': 'DP-P Promotional cards', 'XY-P': 'XY-P Promotional cards', 'SM-P': 'SM-P Promotional cards', 'S-P': 'S-P Promotional cards', 'BW-P': 'BW-P Promotional cards', 'SV-P': 'SV-P Promotional cards', 'DPt-P': 'DPt-P Promotional cards', 'T': 'T Promotional cards' }[num.split('/')[1]]);
for (const r0 of picks) {
  const rs = resol[r0.no];
  let r = r0;
  // A pick-stands resolution also settles a tie inside an unnumbered Japanese set (Crossing the
  // Ruins...): the site takes the card with the lowest English number, and the note says so.
  if (rs && !SKIP.has(r0.no) && (r0.confidence === 'check-promo' || (['check-tie', 'high'].includes(r0.confidence) && rs.verdict === 'pick-stands'))) {
    if (rs.verdict === 'pick-stands') r = { ...r0, confidence: 'high', promoChecked: true };
    // Joe, 6 Dec 2026: a promo out the same day as the set or deck doesn't beat it; mention it in the note
    if (rs.verdict === 'same-day-promo' && !rs.unresolved.length) r = { ...r0, confidence: 'high', sameDayPromo: rs };
    // rs.jpset / rs.kind let a resolution name a set the promo table doesn't know: an unnumbered
    // L-P contest card, or a small set such as the Journey Partners Collection Sheets (kind 'set').
    if (rs.verdict === 'promo-first' && !rs.unresolved.length && (rs.jpset || promoSet(rs.num))) r = { ...r0, confidence: 'high', scan: null, promoFirst: rs, pick: { card: rs.promo, jpset: rs.jpset || promoSet(rs.num), jpnum: rs.num, date: rs.date, kind: rs.kind || 'promo', month: rs.month === 'year' ? 'year' : !!rs.month, approx: !!rs.approx, jpsetlink: rs.jpsetlink } };
  }
  // Extension of Joe's same-day rule (Claude's call, 6 Dec 2026, flagged in POKEMON-PROCESS.md):
  // a booster set beats a deck released the same day; the deck card goes in the note
  if (r.confidence === 'check-tie' && r.pick && ['main', 'sub'].includes(r.pick.kind) && !r.maybeEarlier.length
      && r.reasons.every((x) => x.startsWith('same-day deck and set'))) r = { ...r, confidence: 'high', sameDayDeck: true };
  // The 'tie' with Beginning Set + and Beginning Set Pikachu Version was a bad date: Bulbapedia's
  // Beginning Set page gives 29 Oct 2010 for the standard set, 5 Aug 2011 for Plus and 18 Nov 2011
  // for the Pikachu version (fixed in jp-set-dates.json, 6 Dec 2026). The standard Beginning Set print
  // is first; no tie, no note.
  const LATER_BEGINNING = /— Beginning Set (\+|Pikachu Version) /;
  if (r.confidence === 'check-tie' && r.pick && !r.maybeEarlier.length && r.sameDay.length
      && r.reasons.every((x) => x.startsWith('same-day deck and set'))
      && r.sameDay.every((x) => x.startsWith(r.pick.card + ' — '))) {
    const all = [`${r.pick.card} — ${r.pick.jpset} ${r.pick.jpnum}`, ...r.sameDay];
    const std = all.filter((x) => !LATER_BEGINNING.test(x) && / — Beginning Set \d{3}\/037$/.test(x));
    if (std.length === 1 && all.length - 1 === all.filter((x) => LATER_BEGINNING.test(x)).length) {
      const jpnum = std[0].match(/(\d{3}\/037)$/)[1];
      r = { ...r, confidence: 'high', sameDay: [], pick: { ...r.pick, jpset: 'Beginning Set', jpnum, date: '2010-10-29', kind: 'deck' } };
    }
  }
  // Gen II Pokémon whose first card is a non-TCG card (Bandai Anime Collection, Pokémon Kids, Meiji):
  // entered by hand, not from the TCG pick (research 6 Dec 2026, POKEMON-PROCESS.md)
  if (!alt && HOLD.has(r.no)) continue;
  if (!gens.includes(r.gen) || !['high', 'check-deck'].includes(r.confidence) || !r.pick) continue;
  if (alt ? !nonTcgMain.has(fold(r.name)) || hasAlt.has(fold(r.name)) : onSite.has(fold(r.name))) continue;
  // Gen I picks carry no scan; TCGdex has the Japanese original-series scans, so take the
  // candidate's when it is the same release.
  if (alt && !r.scan && !r.promoFirst) {
    const cf = cands.find((x) => x.dex === r.no)?.first;
    if (cf && cf.date === r.pick.date && cf.image) r = { ...r, scan: { url: cf.image.replace('/high.webp', '/high.webp'), set: cf.set, localId: cf.localId, illustrator: cf.illustrator } };
  }
  const p = r.pick, year = +p.date.slice(0, 4);
  const name = cardName(p.card);
  let id = `${slug(r.name)}-${year}-${slug(p.jpset.replace(/^the /, '')).split('-').slice(0, 4).join('-')}`;
  while (ids.has(id)) id += '-x';
  ids.add(id);
  const isDeck = p.kind === 'deck' || p.kind === 'other';
  const deckName = /\b(deck|set|box|kit|pack)\b/i.test(p.jpset) ? p.jpset : `${p.jpset} deck`;
  const isPromo = p.kind === 'promo';
  // kind 'insert': an unnumbered promo given away in a magazine or similar; jpset names the issue
  const isInsert = p.kind === 'insert';
  const setPhrase = isInsert ? p.jpset : isPromo ? `Japan’s ${p.jpset.replace(' Promotional cards', '')} promo series` : isDeck ? `the ${deckName}` : `the ‘${p.jpset}’ set`;
  const ja = r.scan?.nameJa ? ` ${r.scan.nameJa}` : '';
  const setInfo = isInsert ? `Pokémon Card Game promo ${name}${ja} (unnumbered), ${p.jpset.replace(/^the /, '')} (Japan, ${longDate(p.date, p.month)})` : `Pokémon Card Game ${isPromo ? 'promo' : isDeck ? deckName : '‘' + p.jpset + '’'}${p.jpnum ? ' ' + p.jpnum : ''} ${name}${ja} (Japan, ${p.approx ? 'about ' : ''}${longDate(p.date, p.month)})`;
  const bpCard = bp.find((x) => x.no === r.no).cards.find((c) => c.label === p.card);
  const en = bpCard?.releases.find((x) => x.enset && x.jpnum === p.jpnum) || bpCard?.releases.find((x) => x.enset);
  let image = r.scan ? `pk-${slug(r.name)}-${year}${alt ? '-tcg' : ''}.jpg` : '';
  if (image && !dry && !fetchScan(image, r.scan.url)) image = '';
  let desc = `${r.name}’s first ${alt ? 'Pokémon Card Game ' : ''}card is ${name}${p.jpnum ? `, number ${p.jpnum} in` : isInsert ? ', given away in' : ' from'} ${setPhrase}, released in Japan ${p.month ? 'in ' + longDate(p.date, p.month === 'year' ? 'year' : true) : (p.approx ? 'around ' : 'on ') + longDate(p.date)}.`;
  if (r.promoFirst && p.kind === 'set') desc += ` It came out before ${r.name}’s first card in a booster set or deck (${r0.pick.jpset}, ${longDate(r0.pick.date)}).`;
  else if (r.promoFirst) desc += ` It was a promo card, given out before ${r.name} reached a booster set or deck (${r0.pick.jpset}, ${longDate(r0.pick.date)}). Bulbapedia’s release notes for the card give the date.`;
  if (isDeck) desc += ' It was first printed in a ready-to-play deck rather than a booster pack.';
  if (en) desc += ` The same card came out in English in ${en.enset}${en.ennum ? ` (${en.ennum})` : ''}.`;
  desc += ` Bulbapedia’s full list of ${r.name} cards has nothing earlier, promos included.`;
  if (alt) desc += ` Its first card of any kind came earlier and is the main entry on this site: ${nonTcgMain.get(fold(r.name)).setInfo}.`;
  if (image) desc += ' The picture is TCGdex’s scan of the card, not a photograph of a copy.';
  const twin = r.reasons.find((x) => x.startsWith('twin sets'));
  let note = twin && r.sameDay.length ? `Also printed the same day as ${r.sameDay.slice(0, 2).join('; ')}. The site counts the lowest-numbered card.` : '';
  const sd = (r.sameDay[0] || '').match(/— (.+?) (\S+\/\S+)$/);
  if (r.sameDayDeck) note = `Another ${r.name} card${sd ? `, ${sd[2]} in the ${sd[1]},` : ' in a deck'} came out the same day. When a booster set and a deck share a release day, the site counts the set card.`;
  if (r.sameDayPromo) note = `A promo, ${cardName(r.sameDayPromo.promo)} ${r.sameDayPromo.num}, came out the same day, ${longDate(r.sameDayPromo.date)}. When a promo and a set or deck card share a release day, the site counts the set or deck card.` + (note ? ' ' + note : '');
  if (rs?.note && (r.promoFirst || r.promoChecked)) note = rs.note + (note ? ' ' + note : '');
  const funFacts = [];
  if (r.scan?.illustrator) funFacts.push(`Illustrated by ${r.scan.illustrator}`);
  const nCards = bp.find((x) => x.no === r.no).cards.length;
  if (nCards > 1) funFacts.push(`Bulbapedia lists ${nCards} different ${r.name} cards in all, as of December 2026`);
  const dx = dexList.find((x) => x.no === r.no);
  funFacts.push(`A Generation ${dx.gen} Pokémon from the ${dx.region} region, number ${String(r.no).padStart(3, '0')} in the National Pokédex`);
  if (p.jprarity && funFacts.length < 3) funFacts.push(`Printed at ${p.jprarity} rarity in Japan`);
  const sources = [
    { label: `Bulbapedia — ${r.name} (TCG), every ${r.name} card`, url: wiki(`${r.name} (TCG)`) },
    { label: `Bulbapedia — ${p.jpsetlink || p.jpset}`, url: wiki(`${p.jpsetlink || p.jpset} (TCG)`) },
  ];
  if (r.promoFirst) sources.push({ label: `Bulbapedia — ${r.promoFirst.promo}, release information`, url: wiki(r.promoFirst.promo) });
  if (r.scan) sources.push({ label: 'TCGdex — card data and scan', url: `https://api.tcgdex.net/v2/ja/sets/${r.scan.set}/${r.scan.localId}` });
  const card = {
    id, franchise: 'Pokémon', character: r.name, year, setInfo, rawPriceUsd: '—', priceBasis: 'none', image,
    noCardReason: image ? '' : 'A card exists; this entry has no photograph yet.',
    mediaRank: null, revenueBillions: null, categories: [alt ? 'pokemon-tcg' : 'pokemon'], note, ...(note && !rs?.open ? { noteKind: 'info' } : {}), released: p.date,
  };
  cards.push(card);
  details[id] = { description: desc, funFacts, estimatedValue: 'No sold data has been gathered for this card yet.', gradedPrices: [], exampleCert: null, sources };
  added.push(`${r.no} ${r.name} → ${setInfo}`);
  if (image) imgs.push(image);
}
console.log('adding', added.length, 'images', imgs.length);
console.log(added.join('\n'));
if (dry) process.exit(0);
fs.writeFileSync(`${A}/apply-images.txt`, imgs.join('\n') + '\n');
fs.writeFileSync(CJ, JSON.stringify(cards, null, 2) + '\n');
fs.writeFileSync(DJ, JSON.stringify(details, null, 2) + '\n');
console.log('written');
