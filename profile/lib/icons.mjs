import * as si from 'simple-icons';

const bySlug = new Map(Object.values(si).filter((x) => x && x.slug && x.path).map((x) => [x.slug, x]));

// Simple line icons (24x24) used when simple-icons has no logo.
const lines = {
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
  github: '<path d="M6 3v12"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-7M12 13a3 3 0 0 1 6 0v4"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5v.01"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  gmail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
};

export function getIcon(spec) {
  const names = String(spec).split('|');
  for (const n of names) { const f = bySlug.get(n); if (f) return { kind: 'si', path: f.path }; }
  return { kind: 'line', body: lines[names[0]] || lines.code };
}

export function iconMarkup(spec, x, y, size, color) {
  const ic = getIcon(spec);
  const tr = `translate(${x} ${y}) scale(${size / 24})`;
  return ic.kind === 'si'
    ? `<path transform="${tr}" fill="${color}" d="${ic.path}"/>`
    : `<g transform="${tr}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ic.body}</g>`;
}