// Preview: shows the cards in light and dark at GitHub's README width (830px).
//   npm run preview            -> serves http://localhost:4173
//   npm run preview -- --inline -> writes profile/preview-inline.html (one self-contained file)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const inline = process.argv.includes('--inline');

function pane(mode) {
  const src = (f) => {
    if (!inline) return f;
    return 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, f)).toString('base64');
  };
  const body = readme
    .replace(/<source [^>]*>/g, '')
    .replace(/src="(profile\/cards\/[^"]+?)-light\.svg"/g, (_, b) => `src="${src(`${b}-${mode}.svg`)}"`);
  return `<section class="${mode}"><h2>${mode === 'light' ? 'Tema claro' : 'Tema escuro'}</h2><div class="readme">${body}</div></section>`;
}

const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Preview do README</title>
<style>
body{margin:0;font:14px system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:0}
section{flex:1 1 880px;padding:24px 25px 48px;box-sizing:border-box}
section.light{background:#fff;color:#1f2328}section.dark{background:#0d1117;color:#e6edf3;color-scheme:dark}
h2{font-size:13px;font-weight:600;margin:0 0 16px;opacity:.6}
.readme{width:830px;max-width:100%}
.readme p{margin:0 0 12px;line-height:0}
.readme img{display:inline-block;vertical-align:top;margin:0 1px}
</style>
${pane('light')}${pane('dark')}</html>`;

if (inline) {
  fs.writeFileSync(path.join(root, 'profile/preview-inline.html'), html);
  console.log('Escrito profile/preview-inline.html');
} else {
  fs.writeFileSync(path.join(root, 'profile/preview.html'), html);
  const types = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml' };
  http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(root, url === '/' ? 'profile/preview.html' : url);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  }).listen(4173, () => console.log('Preview em http://localhost:4173'));
}
