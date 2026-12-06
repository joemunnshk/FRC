// Parse Bulbapedia's Japanese expansion list into .audit/pokemon/jp-set-dates.json
// { "<translated name>": { date: "YYYY-MM-DD", end?: "YYYY-MM-DD", kind, approx } }
import fs from 'node:fs';
const t = fs.readFileSync('.audit/pokemon/jp-expansions.wiki', 'utf8');
const M = { January:1, February:2, March:3, April:4, May:5, June:6, July:7, August:8, September:9, October:10, November:11, December:12 };
const pad = (n) => String(n).padStart(2, '0');
function parseDates(s) {
  s = s.replace(/<[^>]+>/g, ' ').replace(/\[\[[^\]|]*\|?([^\]]*)\]\]/g, '$1');
  const out = [];
  // "Month D, YYYY" / "Month D – Month D, YYYY" / "Month YYYY"
  const re = /(January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+(\d{1,2})(?!\d))?(?:,?\s+(\d{4}))?/g;
  let m; while ((m = re.exec(s))) out.push({ mo: M[m[1]], d: m[2] ? +m[2] : null, y: m[3] ? +m[3] : null });
  // fill missing years from the next one that has it
  for (let i = out.length - 1; i >= 0; i--) if (!out[i].y && out[i + 1]) out[i].y = out[i + 1].y;
  return out.filter((x) => x.y).map((x) => ({ iso: `${x.y}-${pad(x.mo)}-${pad(x.d || 1)}`, approx: !x.d }));
}
const res = {};
const parts = { main: t.split('==Subsets==')[0], sub: t.split('==Subsets==')[1].split('==Promotional sets==')[0], promo: t.split('==Promotional sets==')[1] };
for (const [section, body] of Object.entries(parts)) for (const row of body.split(/\n\|-/)) {
  const tcgLines = row.split('\n').filter((l) => l.includes('{{TCG|'));
  const jpLines = tcgLines.filter((l) => l.includes('<br>{{TCG|'));
  const names = (jpLines.length ? jpLines : tcgLines).flatMap((l) => [...l.matchAll(/\{\{TCG\|([^}|]+)(?:\|([^}]+))?\}\}/g)])
    .flatMap((m) => [m[1], m[2]].filter(Boolean).flatMap((x) => [x, ...x.split(/\s*[\/•]\s*/)]));
  if (!names.length) continue;
  const lines = row.split('\n').filter((l) => l.startsWith('|'));
  const dateLine = [...lines].reverse().find((l) => parseDates(l).length);
  if (!dateLine) continue;
  const ds = parseDates(dateLine);
  const rec = { date: ds[0].iso, approx: ds[0].approx, kind: section };
  if (ds.length > 1) rec.end = ds[ds.length - 1].iso;
  for (const n of names) {
    const key = n.trim();
    if (key && (!res[key] || res[key].date > rec.date)) res[key] = rec;
  }
}
fs.writeFileSync('.audit/pokemon/jp-set-dates.json', JSON.stringify(res, null, 1));
console.log(Object.keys(res).length, 'sets');
console.log(Object.entries(res).slice(0, 5), Object.entries(res).filter(([, v]) => v.kind === 'promo').slice(0, 8));
