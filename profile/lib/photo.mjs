import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { rng } from './util.mjs';

export const N = 40;

// Returns N*N values: -1 = background (empty square), otherwise 0..1 brightness.
export async function photoGrid(cfg, root) {
  const file = path.join(root, cfg.photo || 'profile/photo.jpg');
  if (!fs.existsSync(file)) return { grid: placeholder(), placeholder: true };
  let img = sharp(file).rotate();
  if (cfg.photoCrop) { // fractions of the image: x, y of the top-left corner and size of the square
    const buf = await img.toBuffer(), m = await sharp(buf).metadata(), { x, y, size } = cfg.photoCrop, side = Math.round(Math.min(m.width, m.height) * size);
    img = sharp(buf).extract({ left: Math.round(x * m.width), top: Math.round(y * m.height), width: Math.min(side, m.width - Math.round(x * m.width)), height: Math.min(side, m.height - Math.round(y * m.height)) });
  }
  const { data } = await img.resize(N, N, { fit: 'cover', position: cfg.photoFocus || 'attention' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (i) => [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const edge = [];
  for (let i = 0; i < N; i++) edge.push(i, (N - 1) * N + i, i * N, i * N + N - 1);
  const med = [0, 1, 2].map((c) => { const v = edge.map((i) => px(i)[c]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const near = (i) => Math.hypot(...px(i).map((v, c) => v - med[c])) < 42;
  const bg = new Uint8Array(N * N);
  const queue = edge.filter(near);
  queue.forEach((i) => (bg[i] = 1));
  while (queue.length) {
    const i = queue.pop(), x = i % N, y = (i / N) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const j = ny * N + nx;
      if (!bg[j] && near(j)) { bg[j] = 1; queue.push(j); }
    }
  }
  const lum = (i) => { const [R, G, B] = px(i); return (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255; };
  const vals = []; for (let i = 0; i < N * N; i++) if (!bg[i]) vals.push(lum(i));
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.04)] ?? 0, hi = vals[Math.floor(vals.length * 0.96)] ?? 1;
  return { grid: Array.from({ length: N * N }, (_, i) => (bg[i] ? -1 : Math.max(0, Math.min(1, (lum(i) - lo) / (hi - lo || 1))))), placeholder: false };
}

// Simple head-and-shoulders silhouette, used until a photo is added.
function placeholder() {
  const R = rng('placeholder');
  return Array.from({ length: N * N }, (_, i) => {
    const x = i % N, y = (i / N) | 0;
    const head = ((x - 19.5) / 8.5) ** 2 + ((y - 15) / 10.5) ** 2;
    const body = ((x - 19.5) / 16.5) ** 2 + ((y - 42) / 13) ** 2;
    if (head < 1) return Math.min(1, 0.55 + 0.25 * (1 - head) + (R() - 0.5) * 0.12 - (x > 22 ? 0.12 : 0));
    if (body < 1) return Math.min(1, 0.28 + (R() - 0.5) * 0.1);
    return -1;
  });
}
