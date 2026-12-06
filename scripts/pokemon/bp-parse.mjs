// Parse .audit/pokemon/bp/*.json into .audit/pokemon/bp-cards.json:
// [{ no, name, cards: [{ label, enId, releases: [{ jpset, jpsetlink, jpnum, jprarity, enset, ennum }] }] }]
import fs from 'node:fs';
const dir = '.audit/pokemon/bp';
const params = (s) => {
  const o = {}; let depth = 0, cur = '', parts = [];
  for (const ch of s) {
    if (ch === '{' || ch === '[') depth++; if (ch === '}' || ch === ']') depth--;
    if (ch === '|' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch;
  }
  parts.push(cur);
  for (const p of parts) { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }
  return o;
};
const inner = (line) => line.replace(/^\{\{[^|]*\|/, '').replace(/\}\}\s*$/, '');
const out = [];
for (const f of fs.readdirSync(dir)) {
  const d = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'));
  if (!d.wikitext) { out.push({ no: d.no, name: d.name, cards: [], error: d.error }); continue; }
  const cards = []; let cur = null;
  for (const line of d.wikitext.split('\n')) {
    const l = line.trim();
    if (/^\{\{card list\/card\|/i.test(l)) {
      const p = params(inner(l));
      const cn = p.cardname || '';
      let enId = null, label = cn;
      const m = cn.match(/\{\{TCG ID\|([^|}]+)\|([^|}]+)\|([^|}]+)/);
      if (m) { enId = { set: m[1], name: m[2], num: m[3] }; label = `${m[2]} (${m[1]} ${m[3]})`; }
      const lk = cn.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
      if (!m && lk) label = lk[1];
      label = label.replace(/\{\{([^}|]+)\}\}/g, ' $1').replace(/\s+/g, ' ').trim();
      cur = { label, enId, raw: cn, releases: [] }; cards.push(cur);
    } else if (/^\{\{card list\/release\|/i.test(l) && cur) {
      const p = params(inner(l));
      cur.releases.push({ jpset: p.jpset, jpsetlink: p.jpsetlink, jpnum: p.jpnum, jprarity: p.jprarity, enset: p.enset, ensetlink: p.ensetlink, ennum: p.ennum });
    }
  }
  out.push({ no: d.no, name: d.name, cards });
}
out.sort((a, b) => a.no - b.no);
fs.writeFileSync('.audit/pokemon/bp-cards.json', JSON.stringify(out));
const empty = out.filter((x) => !x.cards.length).map((x) => `${x.no} ${x.name}`);
console.log('pokemon', out.length, 'cards', out.reduce((a, x) => a + x.cards.length, 0), 'empty', empty);
// distinct jp sets
const dates = JSON.parse(fs.readFileSync('.audit/pokemon/jp-set-dates.json', 'utf8'));
const sets = {};
for (const x of out) for (const c of x.cards) for (const r of c.releases) if (r.jpset) { const k = r.jpset; sets[k] = sets[k] || { n: 0, link: r.jpsetlink }; sets[k].n++; }
const unk = Object.entries(sets).filter(([k, v]) => !dates[k] && !(v.link && dates[v.link]));
console.log('jp sets', Object.keys(sets).length, 'unmapped', unk.length);
fs.writeFileSync('.audit/pokemon/unmapped-sets.json', JSON.stringify(Object.fromEntries(unk), null, 1));
console.log(unk.sort((a, b) => b[1].n - a[1].n).slice(0, 40).map(([k, v]) => `${v.n} ${k}${v.link ? ' -> ' + v.link : ''}`).join('\n'));
