import crypto from 'node:crypto';
import { Card, r, rng, wrap } from './util.mjs';
import { iconMarkup } from './icons.mjs';
import { streaks, fmtDate, fmtNum, monthShort } from './data.mjs';
import { N as PN } from './photo.mjs';

/* 5x7 pixel font */
const FONT = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.', C: '.###./#...#/#..../#..../#..../#...#/.###.',
  D: '####./#...#/#...#/#...#/#...#/#...#/####.', E: '#####/#..../#..../####./#..../#..../#####', F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.###.', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#', I: '.###./..#../..#../..#../..#../..#../.###.',
  J: '..###/...#./...#./...#./...#./#..#./.##..', K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#', O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
  P: '####./#...#/#...#/####./#..../#..../#....', Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..', U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..', W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  '-': '...../...../...../#####/...../...../.....', '.': '...../...../...../...../...../.##../.##..', ' ': '...../...../...../...../...../...../.....',
};
FONT.T = '#####/..#../..#../..#../..#../..#../..#..';

const LANG = { Python: '#3572A5', 'C++': '#f34b7d', C: '#555555', 'C#': '#178600', JavaScript: '#f1e05a', TypeScript: '#3178c6', HTML: '#e34c26', CSS: '#563d7c', Java: '#b07219', PHP: '#4F5D95', Go: '#00ADD8', Rust: '#dea584', Shell: '#89e051', Dart: '#00B4AB', Kotlin: '#A97BFF', Swift: '#F05138' };

/* ---------------- 1. header ---------------- */
export function header(th, env) {
  const { cfg, photo } = env;
  const c = new Card(th, { w: 1280, h: 420, D: 12, title: `${cfg.fullName || cfg.shortName}: ${cfg.role}` });
  const sq = th.sq;
  // photo, redrawn as a 40x40 grid
  const P = 9, gx = 27, gy = 30;
  c.add(`<defs><pattern id="pg" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="translate(${gx} ${gy})"><rect width="7" height="7" rx="1.6" fill="${sq[0]}"/></pattern></defs><rect x="${gx}" y="${gy}" width="${PN * P}" height="${PN * P}" fill="url(#pg)"/>`);
  let cells = '';
  for (let y = 0; y < PN; y++) for (let x = 0; x < PN; x++) {
    const v = photo[y * PN + x];
    if (v < 0) continue;
    const k = Math.max(0, Math.min(6, Math.round((th.mode === 'light' ? 1 - v : v) * 6)));
    cells += `<rect class="pop ${c.d((x + y) * 0.014)} s${k}" x="${gx + x * P}" y="${gy + y * P}" width="7" height="7" rx="1.6"/>`;
  }
  c.add(cells);
  // name on a contribution-style grid
  const name = (cfg.shortName || '').toUpperCase().slice(0, 8);
  const pitch = 17, cols = 48, rows = 7, nx = 430, ny = 92, gw = cols * pitch, gh = rows * pitch;
  const total = name.length * 6 - 1, start = Math.floor((cols - total) / 2);
  const lit = new Map();
  [...name].forEach((ch, li) => (FONT[ch] || FONT[' ']).split('/').forEach((row, ry) => [...row].forEach((v, cx) => { if (v === '#') lit.set(`${ry},${start + li * 6 + cx}`, 1); })));
  c.add(`<defs><pattern id="pn" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="translate(${nx} ${ny})"><rect width="14" height="14" rx="3" fill="${sq[0]}"/></pattern>` +
    `<linearGradient id="sg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>` +
    `<rect x="${nx}" y="${ny}" width="${gw}" height="${gh}" fill="url(#pn)"/>`);
  const R = rng('header:' + name), R2 = rng('lit:' + name);
  let rnd = '', on = '', mask = '';
  for (let ry = 0; ry < rows; ry++) for (let cx = 0; cx < cols; cx++) {
    const v = R(), key = `${ry},${cx}`, x = nx + cx * pitch, y = ny + ry * pitch;
    if (lit.has(key)) {
      const q = R2() < 0.7 ? 3 : 4;
      on += `<rect class="fade ${c.d(0.8 + (cx - start) * 0.05)} q${q}" x="${x}" y="${y}" width="14" height="14" rx="3"/>`;
      mask += `<rect x="${x}" y="${y}" width="14" height="14" rx="3" fill="#fff"/>`;
    } else if (v >= 0.68) rnd += `<rect class="q${v < 0.95 ? 1 : 2}" x="${x}" y="${y}" width="14" height="14" rx="3"/>`;
  }
  c.add(rnd + on);
  c.add(`<mask id="nm" maskUnits="userSpaceOnUse" x="${nx}" y="${ny}" width="${gw}" height="${gh}">${mask}</mask><g mask="url(#nm)"><rect class="sweep" x="${nx - 140}" y="${ny}" width="140" height="${gh}" fill="url(#sg)"/></g>`);
  c.css += `@keyframes sweep{0%,28%{transform:translate(0,0)}52%,100%{transform:translate(${gw + 140}px,0)}}`;
  c.add(c.text(nx, 64, '@' + cfg.username, { size: 18, fill: th.sub, anim: 'fade', delay: 0.5 }));
  const lines = wrap(cfg.role, 50);
  let y = ny + gh + 58;
  lines.forEach((l, i) => c.add(c.text(nx, y + i * 36, l, { size: 26, anim: 'fade', delay: 1 + i * 0.15 })));
  if (cfg.location) c.add(c.text(nx, y + lines.length * 36 + 6, '// ' + cfg.location, { size: 18, fill: th.sub, anim: 'fade', delay: 1.4 }));
  return c;
}

/* ---------------- 2. about: git log --graph ---------------- */
export function about(th, env) {
  const items = env.cfg.about, n = items.length, y0 = 116, step = 62, D = 11;
  const c = new Card(th, { w: 1280, h: y0 + (n - 1) * step + 60, D, title: 'Sobre mim, como um git log --graph' });
  c.head('$ git log --graph --oneline');
  const x = 64, end = 0.3 + (n - 1) * 0.5 + 0.3;
  c.add(`<rect class="grow" x="${x - 1}" y="${y0 - 7}" width="2" height="${(n - 1) * step}" fill="${th.sq[2]}"/>`);
  c.css += `.grow{animation-timing-function:linear;animation-delay:.3s}@keyframes grow{0%{transform:scaleY(0)}${r((end / D) * 100)}%{transform:scaleY(1)}93%{transform:scaleY(1)}97%,100%{transform:scaleY(0)}}`;
  items.forEach((it, i) => {
    const y = y0 + i * step, t = 0.3 + i * 0.5, hash = crypto.createHash('sha1').update(it.msg).digest('hex').slice(0, 7);
    c.add(`<rect class="pop ${c.d(t)}" x="${x - 7}" y="${y - 14}" width="14" height="14" rx="3" fill="${i === 0 ? th.sq[3] : th.sq[2]}"/>`);
    c.add(c.text(104, y, hash, { size: 20, fill: th.sq[3], anim: 'slide', delay: t }));
    let mx = 104 + 7 * 12 + 14;
    if (i === 0) { c.add(c.text(mx, y, '(HEAD -> main)', { size: 20, fill: th.sq[3], b: true, anim: 'slide', delay: t })); mx += 15 * 12; }
    c.add(c.text(mx, y, it.msg, { size: 20, anim: 'slide', delay: t }));
    c.add(c.text(1240, y, it.when, { size: 16, fill: th.sub, anchor: 'end', anim: 'fade', delay: t }));
  });
  return c;
}

/* ---------------- 3. stack ---------------- */
export function stack(th, env) {
  const items = env.cfg.stack, per = 8, gap = 14, tw = Math.floor((1200 - gap * (per - 1)) / per), tH = 124;
  const rows = Math.ceil(items.length / per);
  const c = new Card(th, { w: 1280, h: 72 + rows * (tH + gap) - gap + 36, D: 12, title: 'Stack: ' + items.map((i) => i.name).join(', ') });
  c.head('~/stack');
  items.forEach((it, i) => {
    const x = 40 + (i % per) * (tw + gap), y = 72 + Math.floor(i / per) * (tH + gap);
    const size = Math.min(16, Math.floor((tw - 16) / (0.6 * it.name.length)));
    c.add(`<g class="${c.cls('flip', 0.2 + i * 0.12)}"><rect x="${x}" y="${y}" width="${tw}" height="${tH}" rx="12" fill="${th.sq[0]}" stroke="${th.border}"/>` +
      iconMarkup(it.icon, x + tw / 2 - 22, y + 22, 44, th.text) + c.text(x + tw / 2, y + tH - 22, it.name, { size, anchor: 'middle' }) + '</g>');
  });
  return c;
}

/* ---------------- 4. stats ---------------- */
export function stats(th, env) {
  const { data } = env, t = data.totals;
  const items = [['commits', t.commits], ['PRs', t.prs], ['issues', t.issues], ['stars', t.stars], ['repos', t.repos]];
  const max = Math.max(...items.map((i) => i[1]), 1);
  const c = new Card(th, { w: 630, h: 340, D: 11, title: 'Estatísticas do GitHub: ' + items.map((i) => `${i[0]} ${i[1]}`).join(', ') });
  c.sample = data.sample;
  c.head('~/stats');
  c.add(c.text(590, 36, 'escala log', { size: 12, fill: th.sub, anchor: 'end' }));
  const colW = (630 - 72) / 5, bw = 46, step = 17, maxB = 10, base = 280;
  c.add(`<rect x="36" y="${base + 4}" width="558" height="1" fill="${th.border}"/>`);
  items.forEach(([label, v], i) => {
    const x = 36 + colW * i + colW / 2 - bw / 2, cx = x + bw / 2;
    const n = v <= 0 ? 0 : Math.max(1, Math.round((Math.log10(v + 1) / Math.log10(max + 1)) * maxB));
    c.add(`<defs><pattern id="pb${i}" width="${bw}" height="${step}" patternUnits="userSpaceOnUse" patternTransform="translate(${r(x)} ${base - maxB * step})"><rect y="3" width="${bw}" height="14" rx="3" fill="${th.sq[0]}"/></pattern></defs><rect x="${r(x)}" y="${base - maxB * step}" width="${bw}" height="${maxB * step}" fill="url(#pb${i})"/>`);
    for (let j = 0; j < n; j++) c.add(`<rect class="drop ${c.d(i * 0.16 + j * 0.07)} s${Math.round((j / (maxB - 1)) * 6)}" x="${r(x)}" y="${base - (j + 1) * step + 3}" width="${bw}" height="14" rx="3"/>`);
    const ty = base - n * step - 8, nd = i * 0.16 + n * 0.07 + 0.1;
    c.add(`<rect class="fade ${c.d(nd)}" x="${r(cx - 29)}" y="${ty - 17}" width="58" height="24" rx="5" fill="${th.card}"/>`);
    c.add(c.text(cx, ty, fmtNum(v), { size: 18, b: true, anchor: 'middle', anim: 'fade', delay: nd }));
    c.add(c.text(cx, base + 30, label, { size: 14, fill: th.sub, anchor: 'middle' }));
  });
  return c;
}

/* ---------------- 5. languages ---------------- */
function allocate(sizes, total = 100) {
  const sum = sizes.reduce((a, b) => a + b, 0) || 1, raw = sizes.map((s) => (s / sum) * total), fl = raw.map(Math.floor);
  const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; k < total - fl.reduce((a, b) => a + b, 0); k++) fl[order[k][1]]++;
  return fl;
}
export function languages(th, env) {
  const { data } = env;
  const sorted = [...data.languages].sort((a, b) => b.size - a.size);
  const top = sorted.slice(0, 4), rest = sorted.slice(4).reduce((a, b) => a + b.size, 0);
  const entries = [...top, ...(rest > 0 ? [{ name: 'Outras', size: rest }] : [])];
  const sum = entries.reduce((a, b) => a + b.size, 0) || 1, counts = allocate(entries.map((e) => e.size));
  const colors = [th.sh[6], th.sh[4], th.sh[2], th.sh[0], th.border];
  const c = new Card(th, { w: 630, h: 340, D: 13, title: 'Linguagens: ' + entries.map((e) => `${e.name} ${((e.size / sum) * 100).toFixed(0)}%`).join(', ') });
  c.sample = data.sample;
  c.head('~/languages');
  const gx = 40, gy = 78, P = 21;
  c.add(`<defs><pattern id="pl" width="21" height="21" patternUnits="userSpaceOnUse" patternTransform="translate(${gx} ${gy})"><rect width="18" height="18" rx="4" fill="${th.sq[0]}"/></pattern></defs><rect x="${gx}" y="${gy}" width="210" height="210" fill="url(#pl)"/>`);
  let idx = 0;
  counts.forEach((n, e) => { for (let k = 0; k < n; k++, idx++) c.add(`<rect class="pop ${c.d(idx * 0.02)}" x="${gx + (idx % 10) * P}" y="${gy + Math.floor(idx / 10) * P}" width="18" height="18" rx="4" fill="${colors[e]}"/>`); });
  entries.forEach((e, i) => {
    const y = 108 + i * 38;
    c.add(`<rect class="fade ${c.d(0.4 + i * 0.2)}" x="290" y="${y - 13}" width="16" height="16" rx="4" fill="${colors[i]}"/>`);
    c.add(c.text(316, y, e.name, { size: 17, anim: 'fade', delay: 0.4 + i * 0.2 }));
    c.add(c.text(590, y, ((e.size / sum) * 100).toFixed(1) + '%', { size: 17, fill: th.sub, anchor: 'end', anim: 'fade', delay: 0.4 + i * 0.2 }));
  });
  return c;
}

/* ---------------- 6. streak ---------------- */
const dias = (n) => `${n} ${n === 1 ? 'dia' : 'dias'}`;
export function streak(th, env) {
  const { data, cfg } = env, loc = cfg.locale || 'pt-BR', weeks = data.weeks, S = streaks(weeks);
  const c = new Card(th, { w: 1280, h: 310, D: 14, title: `Contribuições no último ano: ${fmtNum(data.total, loc)}; sequência atual ${dias(S.current.len)}; maior sequência ${dias(S.longest.len)}` });
  c.sample = data.sample;
  c.head('~/contributions');
  const gx = 40, gy = 104, P = 17;
  c.add(`<defs><pattern id="pc" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="translate(${gx} ${gy})"><rect width="14" height="14" rx="3" fill="${th.sq[0]}"/></pattern></defs><rect x="${gx}" y="${gy}" width="${weeks.length * P}" height="${7 * P}" fill="url(#pc)"/>`);
  const max = Math.max(1, ...weeks.flat().filter(Boolean).map((d) => d.count));
  let cells = '', last = '', lastX = -99;
  weeks.forEach((col, wi) => {
    col.forEach((d, di) => { if (d && d.count) cells += `<rect class="pop ${c.d(wi * 0.028)} q${Math.min(4, Math.ceil((d.count / max) * 4))}" x="${gx + wi * P}" y="${gy + di * P}" width="14" height="14" rx="3"/>`; });
    const f = col.find(Boolean);
    if (f && f.date.slice(5, 7) !== last) { last = f.date.slice(5, 7); if (wi * P - lastX >= 3 * P) { cells += c.text(gx + wi * P, gy - 10, monthShort(f.date, loc), { size: 12, fill: th.sub, anim: 'fade', delay: wi * 0.028 }); lastX = wi * P; } }
  });
  c.add(cells);
  if (S.longest.len > 1) {
    const stepT = Math.min(0.08, 2.4 / S.longest.len);
    for (let k = 0; k < S.longest.len; k++) {
      const d = S.flat[S.longest.s + k];
      c.add(`<rect class="pop ${c.d(2.2 + k * stepT)}" x="${gx + d.wi * P + 0.75}" y="${gy + d.di * P + 0.75}" width="12.5" height="12.5" rx="3" fill="${th.sq[3]}" stroke="${th.text}" stroke-width="1.5"/>`);
    }
  }
  const ly = gy + 7 * P + 34;
  c.add(c.text(gx, ly, 'menos', { size: 12, fill: th.sub }));
  [0, 1, 2, 3, 4].forEach((q) => c.add(`<rect x="${gx + 56 + q * 17}" y="${ly - 11}" width="14" height="14" rx="3" fill="${th.sq[q]}"/>`));
  c.add(c.text(gx + 56 + 5 * 17 + 4, ly, 'mais', { size: 12, fill: th.sub }));
  const range = (s) => (s.len ? `${fmtDate(S.flat[s.s].date, loc)} – ${fmtDate(S.flat[s.e].date, loc)}` : '—');
  const blocks = [
    ['contribuições (12 meses)', fmtNum(data.total, loc), `${fmtDate(S.flat[0].date, loc)} – ${fmtDate(S.flat.at(-1).date, loc)}`],
    ['sequência atual', dias(S.current.len), range(S.current)],
    ['maior sequência', dias(S.longest.len), range(S.longest)],
  ];
  blocks.forEach(([label, value, dates], i) => {
    const ty = 72 + i * 72;
    c.add(c.text(990, ty + 14, label, { size: 13, fill: th.sub, anim: 'fade', delay: 0.6 + i * 0.3 }));
    c.add(c.text(990, ty + 50, value, { size: 34, b: true, fill: i === 2 ? th.sq[3] : th.text, anim: 'fade', delay: 0.6 + i * 0.3 }));
    c.add(c.text(990, ty + 68, dates, { size: 12, fill: th.sub, anim: 'fade', delay: 0.6 + i * 0.3 }));
  });
  return c;
}

/* ---------------- 7. projects ---------------- */
export function projectsHead(th) {
  const c = new Card(th, { w: 1280, h: 110, D: 12, title: 'Projetos em destaque' });
  c.head('~/projects');
  c.add(c.text(40, 82, 'Projetos em destaque', { size: 28, b: true, anim: 'fade', delay: 0.3 }));
  const R = rng('projects-head');
  for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) {
    const q = Math.floor(R() ** 1.5 * 5);
    c.add(`<rect class="pop ${c.d(i * 0.05 + k * 0.04)} q${q}" x="${1240 - (24 - i) * 15}" y="${30 + k * 15}" width="12" height="12" rx="3"/>`);
  }
  return c;
}
export function project(th, env, i) {
  const p = env.cfg.projects[i];
  const c = new Card(th, { w: 630, h: 210, D: 12, title: `${p.name}: ${p.description}` });
  c.head('~/repo');
  const R = rng('repo:' + p.name);
  for (let col = 0; col < 8; col++) for (let row = 0; row < 3; row++) c.add(`<rect class="pop ${c.d(col * 0.06 + row * 0.04)} q${Math.floor(R() ** 1.4 * 5)}" x="${502 + col * 11}" y="${26 + row * 11}" width="8" height="8" rx="2"/>`);
  c.add(c.text(40, 86, p.name, { size: 26, b: true, anim: 'fade', delay: 0.3 }));
  wrap(p.description, 54).slice(0, 3).forEach((l, k) => c.add(c.text(40, 118 + k * 24, l, { size: 16, fill: th.sub, anim: 'fade', delay: 0.5 + k * 0.15 })));
  const y = 186;
  c.add(`<circle class="fade ${c.d(0.9)}" cx="47" cy="${y - 5}" r="6" fill="${LANG[p.lang] || th.sub}"/>`);
  c.add(c.text(62, y, p.lang, { size: 15, anim: 'fade', delay: 0.9 }));
  let tx = 62 + p.lang.length * 9 + 26;
  (p.tags || []).slice(0, 3).forEach((t, k) => {
    const w = t.length * 7.8 + 18;
    c.add(`<rect class="fade ${c.d(1.1 + k * 0.15)}" x="${r(tx)}" y="${y - 19}" width="${r(w)}" height="26" rx="6" fill="none" stroke="${th.border}"/>`);
    c.add(c.text(tx + w / 2, y - 1, t, { size: 13, fill: th.sub, anchor: 'middle', anim: 'fade', delay: 1.1 + k * 0.15 }));
    tx += w + 8;
  });
  return c;
}

/* ---------------- 8. links ---------------- */
export function link(th, env, l) {
  const c = new Card(th, { w: 300, h: 92, D: 10, title: `${l.label}${l.handle ? ': ' + l.handle : ''}` });
  c.add(`<g class="${c.cls('pop', 0.2)}">${iconMarkup(l.icon, 28, 30, 32, th.text)}</g>`);
  c.add(c.text(78, l.handle ? 44 : 52, l.label, { size: 19, b: true, anim: 'fade', delay: 0.4 }));
  if (l.handle) c.add(c.text(78, 66, l.handle, { size: 13, fill: th.sub, anim: 'fade', delay: 0.5 }));
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 1]].forEach(([x, y], k) => c.add(`<rect class="pop ${c.d(0.6 + k * 0.06)}" x="${250 + x * 11}" y="${28 + y * 11}" width="8" height="8" rx="2" fill="${th.sq[k === 2 ? 4 : 3]}"/>`));
  return c;
}

/* ---------------- 9. footer ---------------- */
export function footer(th) {
  const c = new Card(th, { w: 1280, h: 180, D: 12, title: 'git push origin main: Everything up-to-date' });
  const cmd = '$ git push origin main', cw = 22 * 0.6;
  [...cmd].forEach((ch, i) => { if (ch !== ' ') c.add(c.text(40 + i * cw, 62, ch, { size: 22, fill: i === 0 ? th.sq[3] : th.text, anim: 'fade', delay: 0.2 + i * 0.04 })); });
  const bars = 60;
  c.add(`<defs><pattern id="pf" width="20" height="20" patternUnits="userSpaceOnUse" patternTransform="translate(40 88)"><rect width="15" height="15" rx="3" fill="${th.sq[0]}"/></pattern></defs><rect x="40" y="88" width="1200" height="15" fill="url(#pf)"/>`);
  for (let i = 0; i < bars; i++) c.add(`<rect class="pop ${c.d(1.1 + i * 0.025)} s${Math.round((i / (bars - 1)) * 6)}" x="${40 + i * 20}" y="88" width="15" height="15" rx="3"/>`);
  c.add(c.text(40, 146, 'Everything up-to-date', { size: 22, fill: th.sq[3], b: true, anim: 'fade', delay: 2.8 }));
  return c;
}
