// How the yarn feels: changes the stitches in a photo so they look like another kind of yarn.
// Every kind gives `F` (the stitches, instead of the ones in the photo), `A` (light to add on top) and, for fluffy
// yarn, `halo` (how much yarn there is outside the edge of the garment) with `wide` (how much of each color that is).
import { boxMean } from './photo.js';

export const FEELS = [['', 'As in photo'], ['wool', 'Wool'], ['fluff', 'Wool + mohair'], ['cotton', 'Cotton'], ['shine', 'Shiny cotton']];
const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function feelOf(T, seg, kind) {
  const W = seg.orig.width, H = seg.orig.height, N = W * H, F = new Float32Array(N), A = new Float32Array(N), e = Math.max(1, Math.round(Math.max(W, H) / 800)), soft = boxMean(T.det, W, H, e), sd = (i) => T.sd[seg.labels[i]], rnd = random(7);
  if (kind === 'shine') { // smooth and polished: a gleam along the top of each stitch, deep color between them
    for (let i = 0; i < N; i++) if (T.inn[i]) { const f = soft[i] * 1.2 + (T.det[i] - soft[i]) * 1.3; F[i] = f < 0 ? f * 1.2 : f; A[i] = 0.75 * ease(0.55, 1.9, (soft[i] * 0.6 + T.det[i] * 0.4) / sd(i)); }
    return { F, A, hi: 2.2, top: 1.25 };
  }
  if (kind === 'cotton') { // matte with clear stitches: sharp edges and dark gaps, no gleam
    for (let i = 0; i < N; i++) if (T.inn[i]) { const f = soft[i] * 1.2 + (T.det[i] - soft[i]) * 1.6; F[i] = f < 0 ? f * 1.2 : f * 0.85; }
    return { F, A, hi: 0.5, top: 0.5 };
  }
  if (kind === 'wool') { // soft and a little uneven, as spun wool is
    const n = new Float32Array(N); for (let i = 0; i < N; i++) n[i] = rnd() - 0.5; const m = boxMean(n, W, H, 1);
    for (let i = 0; i < N; i++) if (T.inn[i]) { F[i] = soft[i] * 1.05 + (T.det[i] - soft[i]) * 0.75; A[i] = m[i] * 0.2; }
    return { F, A, hi: 0.7, top: 0.55 };
  }
  // fluff: the stitches blur, and long fine hairs lie across them and stand out from the edge
  let x0 = W, x1 = 0, y0 = H, y1 = 0, area = 0; for (let i = 0; i < N; i++) if (T.inn[i]) { const x = i % W, y = (i / W) | 0; area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const size = Math.max(x1 - x0, y1 - y0, 1), long = size * 0.04, r = Math.max(1, Math.round(size / 450)), blur = boxMean(boxMean(T.det, W, H, r), W, H, r), near = seg.labels.slice(), halo = new Float32Array(N);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.lineCap = 'round';
  const hair = (x, y, dir, len, a) => { const bend = (rnd() - 0.5) * 1.8, ex = x + Math.cos(dir) * len, ey = y + Math.sin(dir) * len, mx = (x + ex) / 2 - Math.sin(dir) * len * bend * 0.5, my = (y + ey) / 2 + Math.cos(dir) * len * bend * 0.5; g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = Math.max(0.35, size / 1100) * (0.6 + rnd() * 0.7); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke(); };
  const inside = Math.min(26000, Math.round((area / (size * size)) * 26000)); for (let k = 0, t = 0; k < inside && t < inside * 12; t++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0); if (!T.inn[(y | 0) * W + (x | 0)]) continue; k++; hair(x, y, rnd() * 6.283, long * (0.1 + rnd() * rnd() * 0.55), 0.1 + rnd() * 0.32); }
  const q = Math.max(2, Math.round(size / 130)), cover = boxMean(boxMean(T.inn, W, H, q), W, H, q), edge = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (T.inn[i] && !(T.inn[i - 1] && T.inn[i + 1] && T.inn[i - W] && T.inn[i + W])) edge.push(i); }
  const per = 4200 / Math.max(1, edge.length); for (const i of edge) for (let n = per; n > rnd(); n--) { const x = i % W, y = (i / W) | 0, gx = cover[i - 1] - cover[i + 1], gy = cover[i - W] - cover[i + W]; if (!gx && !gy) continue; const d = Math.atan2(gy, gx), back = rnd() * long * 0.3; hair(x - Math.cos(d) * back, y - Math.sin(d) * back, d + (rnd() + rnd() - 1) * 1.7, back + long * (0.1 + rnd() * rnd() * 0.8), 0.1 + rnd() * 0.32); }
  const px = g.getImageData(0, 0, W, H).data, lift = 0.1;
  let ring = edge; const known = Uint8Array.from(T.inn); for (let step = 0; step < long * 1.1 && ring.length; step++) { const next = []; for (const i of ring) for (const j of [i % W && i - 1, (i + 1) % W && i + 1, i - W, i + W]) if (j > 0 && j < N && !known[j]) { known[j] = 1; near[j] = near[i]; next.push(j); } ring = next; }
  for (let i = 0; i < N; i++) { const h = px[i * 4 + 3] / 255; if (T.inn[i]) { F[i] = blur[i] * 0.95 + (T.det[i] - blur[i]) * 0.5; A[i] = h * 0.5 + (blur[i] < 0 ? lift : 0) * Math.min(1, -blur[i] / sd(i)); } else if (known[i]) { A[i] = 0.12; near[i] < 255 && (halo[i] = Math.min(0.75, Math.max(0, (cover[i] - 0.04) * 0.6) + h * 0.8)); } }
  const wide = T.part.map((_, k) => { const m = new Float32Array(N); for (let i = 0; i < N; i++) m[i] = near[i] === k ? 1 : 0; return T.part.length > 1 ? boxMean(m, W, H, Math.max(2, Math.round(long / 5))) : m; });
  const part = T.part.length > 1 ? T.part.map((p) => boxMean(p, W, H, r)) : T.part;
  return { F, A, hi: 1.1, top: 0.7, halo, wide, part };
}
