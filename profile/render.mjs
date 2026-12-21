import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeTheme, esc } from './lib/util.mjs';
import { loadData } from './lib/data.mjs';
import { photoGrid } from './lib/photo.mjs';
import * as K from './lib/cards.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'profile/config.json'), 'utf8'));
const data = loadData(root);
const { grid, placeholder } = await photoGrid(cfg, root);
const env = { cfg, data, photo: grid };

const one = (id, alt, make, href) => ({ id, alt, make, href });
const specs = {
  header: one('header', `${cfg.fullName}: ${cfg.role}`, (t) => K.header(t, env)),
  about: one('about', 'Sobre mim, em formato de git log', (t) => K.about(t, env)),
  stack: one('stack', 'Tecnologias que uso', (t) => K.stack(t, env)),
  stats: one('stats', 'Estatísticas do GitHub', (t) => K.stats(t, env)),
  languages: one('languages', 'Linguagens mais usadas', (t) => K.languages(t, env)),
  streak: one('streak', 'Contribuições e sequência', (t) => K.streak(t, env)),
  head: one('projects-head', 'Projetos em destaque', (t) => K.projectsHead(t)),
  footer: one('footer', 'git push origin main: Everything up-to-date', (t) => K.footer(t)),
};
const projects = cfg.projects.map((p, i) => one(`project-${i + 1}`, `Projeto ${p.name}: ${p.description}`, (t) => K.project(t, env, i), p.url));
const links = cfg.links.filter((l) => l.url).map((l, i) => one(`link-${l.icon}`, l.label, (t) => K.link(t, env, l), l.url));

// README layout: [cards on the same row, width]
const rows = [[[specs.header], '100%'], [[specs.about], '100%'], [[specs.stack], '100%'], [[specs.stats, specs.languages], '49%'], [[specs.streak], '100%'], [[specs.head], '100%']];
for (let i = 0; i < projects.length; i += 2) rows.push([projects.slice(i, i + 2), '49%']);
if (links.length) rows.push([links, '23%']);
rows.push([[specs.footer], '100%']);

fs.mkdirSync(path.join(root, 'profile/cards'), { recursive: true });
const all = new Map(); rows.forEach(([cs]) => cs.forEach((s) => all.set(s.id, s)));
for (const s of all.values()) for (const mode of ['light', 'dark']) {
  const svg = await s.make(makeTheme(cfg, mode)).svg();
  fs.writeFileSync(path.join(root, `profile/cards/${s.id}-${mode}.svg`), svg);
}

const pic = (s, w) => {
  const p = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${s.id}-dark.svg"><img src="profile/cards/${s.id}-light.svg" alt="${esc(s.alt)}" width="${w}"></picture>`;
  return s.href ? `<a href="${esc(s.href)}">${p}</a>` : p;
};
const md = '<!-- Gerado por profile/render.mjs. Edite profile/config.json e rode: npm run render -->\n' +
  rows.map(([cs, w]) => `<p align="center">\n${cs.map((s) => '  ' + pic(s, w)).join('\n')}\n</p>`).join('\n\n') + '\n';
fs.writeFileSync(path.join(root, 'README.md'), md);

console.log(`${all.size * 2} cartões gerados em profile/cards/ e README.md atualizado.`);
if (data.sample) console.log('Aviso: sem profile/data/github.json, os cartões de stats, linguagens e streak usam dados de exemplo ("Sample data").');
if (placeholder) console.log('Aviso: sem profile/photo.jpg, o cabeçalho usa uma silhueta. Coloque sua foto em profile/photo.jpg.');
