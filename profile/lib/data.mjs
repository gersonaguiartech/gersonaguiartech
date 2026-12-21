import fs from 'node:fs';
import path from 'node:path';
import { rng } from './util.mjs';

export const fmtNum = (n, loc = 'pt-BR') => new Intl.NumberFormat(loc).format(n);
const mon = (d, loc) => new Intl.DateTimeFormat(loc, { month: 'short', timeZone: 'UTC' }).format(d).replace('.', '');
export const monthShort = (s, loc = 'pt-BR') => mon(new Date(s + 'T00:00:00Z'), loc);
export function fmtDate(s, loc = 'pt-BR') { const d = new Date(s + 'T00:00:00Z'); return `${d.getUTCDate()} ${mon(d, loc)} ${d.getUTCFullYear()}`; }

export function loadData(root) {
  const f = path.join(root, 'profile/data/github.json');
  if (fs.existsSync(f)) {
    try {
      const j = JSON.parse(fs.readFileSync(f, 'utf8'));
      const weeks = j.calendar.weeks.map((w) => { const col = Array(7).fill(null); for (const d of w.days) col[d.weekday] = { date: d.date, count: d.count }; return col; });
      return { sample: false, totals: j.totals, languages: j.languages, weeks, total: j.calendar.total };
    } catch (e) { console.warn('profile/data/github.json inválido, usando dados de exemplo:', e.message); }
  }
  return sampleData();
}

function sampleData() {
  const R = rng('sample');
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const start = new Date(today); start.setUTCDate(start.getUTCDate() - today.getUTCDay() - 52 * 7);
  let total = 0;
  const weeks = Array.from({ length: 53 }, (_, w) => Array.from({ length: 7 }, (_, d) => {
    const dt = new Date(start); dt.setUTCDate(start.getUTCDate() + w * 7 + d);
    if (dt > today) return null;
    const count = R() < 0.4 ? 0 : Math.floor(R() ** 2 * 9) + 1;
    total += count;
    return { date: dt.toISOString().slice(0, 10), count };
  }));
  return {
    sample: true, weeks, total,
    totals: { commits: 480, prs: 36, issues: 12, stars: 9, repos: 16 },
    languages: [{ name: 'Python', size: 52 }, { name: 'C++', size: 21 }, { name: 'JavaScript', size: 14 }, { name: 'HTML', size: 9 }, { name: 'CSS', size: 4 }],
  };
}

export function streaks(weeks) {
  const flat = [];
  weeks.forEach((col, wi) => col.forEach((d, di) => { if (d) flat.push({ ...d, wi, di }); }));
  let longest = { len: 0, s: 0, e: -1 }, run = 0, start = 0;
  flat.forEach((d, i) => {
    if (d.count > 0) { if (run === 0) start = i; run++; if (run > longest.len) longest = { len: run, s: start, e: i }; } else run = 0;
  });
  let e = flat.length - 1;
  if (e >= 0 && flat[e].count === 0) e--;
  let s = e;
  while (s >= 0 && flat[s].count > 0) s--;
  s++;
  const current = e >= s ? { len: e - s + 1, s, e } : { len: 0, s: 0, e: -1 };
  return { flat, longest, current };
}
