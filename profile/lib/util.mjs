import crypto from 'node:crypto';
import fs from 'node:fs';
import subsetFont from 'subset-font';

export const r = (n) => Math.round(n * 100) / 100;
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (a) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(A.map((v, i) => v + (B[i] - v) * t)); };
export function ramp(stops, n) {
  return Array.from({ length: n }, (_, i) => {
    const p = (i / (n - 1)) * (stops.length - 1);
    const k = Math.min(Math.floor(p), stops.length - 2);
    return mix(stops[k], stops[k + 1], p - k);
  });
}
export const hashInt = (s) => parseInt(crypto.createHash('sha1').update(String(s)).digest('hex').slice(0, 8), 16);
export function rng(seed) {
  let a = typeof seed === 'string' ? hashInt(seed) : seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function wrap(str, max) {
  const out = []; let line = '';
  for (const w of String(str).split(/\s+/)) {
    if ((line + ' ' + w).trim().length > max && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out;
}

export function makeTheme(cfg, mode) {
  const t = cfg.theme[mode];
  return { mode, card: t.card, border: t.border, text: t.text, sub: t.sub, sq: t.squares, sh: ramp(t.squares.slice(1), 7) };
}

/* ---- font: JetBrains Mono, cut down to the letters each card uses ---- */
const fontFile = (w) => new URL(`../../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff`, import.meta.url);
const cache = new Map();
async function fontCss(chars, bold) {
  const text = [...new Set(chars)].join('');
  const out = [];
  for (const w of bold ? [400, 700] : [400]) {
    const key = w + ':' + text;
    if (!cache.has(key)) cache.set(key, (await subsetFont(fs.readFileSync(fontFile(w)), text, { targetFormat: 'woff2' })).toString('base64'));
    out.push(`@font-face{font-family:'JB';font-weight:${w};src:url(data:font/woff2;base64,${cache.get(key)}) format('woff2')}`);
  }
  return out.join('');
}

const kf = (n, off, on) => `@keyframes ${n}{0%{${off}}4%{${on}}93%{${on}}97%,100%{${off}}}`;
const ON = 'opacity:1;transform:translate(0,0)';

export class Card {
  constructor(theme, { w, h, D = 12, title }) {
    Object.assign(this, { theme, w, h, D, title, parts: [], delays: new Set(), css: '', bold: false, sample: false });
  }
  add(s) { this.parts.push(s); return this; }
  d(t) { const n = Math.max(0, Math.round(t * 20)); this.delays.add(n); return 'd' + n; }
  cls(anim, t) { return `${anim} ${this.d(t)}`; }
  text(x, y, s, o = {}) {
    const { size = 16, fill = this.theme.text, b = false, anchor, anim, delay = 0 } = o;
    if (b) this.bold = true;
    const cl = [b ? 'b' : '', anim ? this.cls(anim, delay) : ''].filter(Boolean).join(' ');
    return `<text x="${r(x)}" y="${r(y)}" font-size="${size}" fill="${fill}"${anchor ? ` text-anchor="${anchor}"` : ''}${cl ? ` class="${cl}"` : ''}>${esc(s)}</text>`;
  }
  head(label) {
    const t = this.theme;
    this.add([2, 4, 6].map((k, i) => `<rect x="${40 + i * 14}" y="26" width="10" height="10" rx="2" fill="${t.sh[k]}"/>`).join(''));
    this.add(this.text(90, 36, label, { size: 15, fill: t.sub }));
  }
  async svg() {
    const t = this.theme;
    if (this.sample) this.add(this.text(this.w - 20, this.h - 16, 'Sample data', { size: 11, fill: t.sub, anchor: 'end' }));
    const body = this.parts.join('');
    const font = await fontCss(unesc(body.replace(/<[^>]*>/g, '')) + ' 0123456789', this.bold);
    const delays = [...this.delays].sort((a, b) => a - b).map((n) => `.d${n}{animation-delay:${(n / 20).toFixed(2)}s}`).join('');
    const css = font +
      `text{font-family:'JB','JetBrains Mono',ui-monospace,Menlo,Consolas,monospace}.b{font-weight:700}` +
      t.sh.map((c, i) => `.s${i}{fill:${c}}`).join('') + t.sq.map((c, i) => `.q${i}{fill:${c}}`).join('') +
      `.pop,.fade,.drop,.flip,.slide,.grow,.sweep{animation-duration:${this.D}s;animation-iteration-count:infinite;animation-fill-mode:backwards;animation-timing-function:cubic-bezier(.2,.7,.2,1)}` +
      `.pop,.flip{transform-box:fill-box;transform-origin:center}.grow{transform-box:fill-box;transform-origin:top}` +
      `.pop{animation-name:pop}.fade{animation-name:fade}.drop{animation-name:drop}.flip{animation-name:flip}.slide{animation-name:slide}.grow{animation-name:grow}.sweep{animation-name:sweep}` +
      kf('pop', 'opacity:0;transform:scale(0)', 'opacity:1;transform:scale(1)') +
      kf('fade', 'opacity:0', 'opacity:1') +
      kf('drop', 'opacity:0;transform:translate(0,-36px)', ON) +
      kf('flip', 'opacity:0;transform:scaleX(0)', 'opacity:1;transform:scaleX(1)') +
      kf('slide', 'opacity:0;transform:translate(-28px,0)', ON) +
      delays + this.css +
      `@media (prefers-reduced-motion:reduce){.pop,.fade,.drop,.flip,.slide,.grow{animation:none}.sweep{display:none}}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(this.title)}"><title>${esc(this.title)}</title><style>${css}</style>` +
      `<rect x=".5" y=".5" width="${this.w - 1}" height="${this.h - 1}" rx="14" fill="${t.card}" stroke="${t.border}"/>${body}</svg>`;
  }
}
