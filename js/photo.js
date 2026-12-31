// Reads a garment photo and turns it into sweater colors: a stripe sequence for
// the body/sleeves plus colors for collar, cuffs and hem.
import { PATTERN_ROWS, GRID_W } from './grid.js';

import { under } from './light.js';
import { crisp, unshade } from './shadow.js';
const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

export function loadPhoto(file, max = 800) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const big = Math.max(img.width, img.height), s = big < 500 ? Math.min(4, max / big) : Math.min(1, max / big); // a tiny photo, such as a preview from a web page, is enlarged so there is something to work with
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
      const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); c.tiny = big < 500;
      URL.revokeObjectURL(url); res(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}

// ---- color features: lightness plus a shading-invariant chroma, so shadows and folds stay with their color ----
const LW = 0.55;
export function features(d, n) {
  const lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; lut[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  const g = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), f = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = lut[d[i * 4]], gr = lut[d[i * 4 + 1]], bl = lut[d[i * 4 + 2]];
    const fx = g((0.4124 * r + 0.3576 * gr + 0.1805 * bl) / 0.95047), fy = g(0.2126 * r + 0.7152 * gr + 0.0722 * bl), fz = g((0.0193 * r + 0.1192 * gr + 0.9505 * bl) / 1.08883);
    const L = 116 * fy - 16, k = 75 / (Math.max(L, 26) + 20);
    f[i * 3] = L * LW; f[i * 3 + 1] = 500 * (fx - fy) * k; f[i * 3 + 2] = 200 * (fy - fz) * k;
  }
  return f;
}
const fdist = (f, i, c) => Math.hypot(f[i * 3] - c[0], f[i * 3 + 1] - c[1], f[i * 3 + 2] - c[2]);

// The yarn colors among pixels `idx`: many small groups first, then the most alike are joined until all are clearly different.
function yarns(f, idx, start = 14, apart = 14.5, max = 5) {
  const at = (i) => [f[i * 3], f[i * 3 + 1], f[i * 3 + 2]], c = [at(idx[idx.length >> 1])], gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  while (c.length < start) {
    const far = []; for (let j = 0; j < idx.length; j += 7) far.push([Math.min(...c.map((m) => fdist(f, idx[j], m))), idx[j]]);
    far.sort((a, b) => b[0] - a[0]); c.push(at(far[Math.floor(far.length * 0.02)][1]));
  }
  let g;
  for (let it = 0; it < 10; it++) {
    g = c.map(() => [0, 0, 0, 0]);
    for (const i of idx) { let b = 0, bd = Infinity; for (let k = 0; k < c.length; k++) { const q = fdist(f, i, c[k]); if (q < bd) { bd = q; b = k; } } const s = g[b]; s[0] += f[i * 3]; s[1] += f[i * 3 + 1]; s[2] += f[i * 3 + 2]; s[3]++; }
    g.forEach((s, k) => { if (s[3]) c[k] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  let t = g.map((s, k) => ({ c: c[k], n: s[3] })).filter((x) => x.n);
  while (t.length > 1) {
    let best = Infinity, p; // small groups join more easily, and so do shades that are just a blend of two others
    const blend = t.map((x) => t.some((a) => t.some((b) => {
      if (a === x || b === x || a === b) return false;
      const ab = b.c.map((v, k) => v - a.c[k]), len = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2, m = ((x.c[0] - a.c[0]) * ab[0] + (x.c[1] - a.c[1]) * ab[1] + (x.c[2] - a.c[2]) * ab[2]) / len;
      return m > 0.15 && m < 0.85 && gap(x.c, a.c.map((v, k) => v + ab[k] * m)) < 5;
    })));
    for (let a = 0; a < t.length; a++) for (let b = a + 1; b < t.length; b++) { const w = Math.min(1, 0.45 + 8 * Math.min(t[a].n, t[b].n) / idx.length), q = gap(t[a].c, t[b].c) * w * (blend[a] || blend[b] ? 0.72 : 1); if (q < best) { best = q; p = [a, b]; } }
    if (best > apart && t.length <= max) break;
    const [A, B] = [t[p[0]], t[p[1]]], n = A.n + B.n;
    t[p[0]] = { n, c: A.c.map((v, k) => (v * A.n + B.c[k] * B.n) / n) }; t.splice(p[1], 1);
  }
  return t.sort((a, b) => b.n - a.n).map((x) => x.c);
}

// Mean of the (2r+1)² window around every pixel.
export function boxMean(a, W, H, r) {
  const t = new Float32Array(W * H), o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    let s = 0, n = 0; const y0 = y * W;
    for (let x = 0; x < Math.min(r, W); x++) { s += a[y0 + x]; n++; }
    for (let x = 0; x < W; x++) { if (x + r < W) { s += a[y0 + x + r]; n++; } if (x - r - 1 >= 0) { s -= a[y0 + x - r - 1]; n--; } t[y0 + x] = s / n; }
  }
  for (let x = 0; x < W; x++) {
    let s = 0, n = 0;
    for (let y = 0; y < Math.min(r, H); y++) { s += t[y * W + x]; n++; }
    for (let y = 0; y < H; y++) { if (y + r < H) { s += t[(y + r) * W + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * W + x]; n--; } o[y * W + x] = s / n; }
  }
  return o;
}
function toLab(d, i) {
  const l = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }, g = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const r = l(d[i]), gr = l(d[i + 1]), b = l(d[i + 2]);
  const x = g((0.4124 * r + 0.3576 * gr + 0.1805 * b) / 0.95047), y = g(0.2126 * r + 0.7152 * gr + 0.0722 * b), z = g((0.0193 * r + 0.1192 * gr + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// Color model of a set of small-image pixels: K soft blobs (mean + spread) in color + texture space.
const DIM = 4;
function learn(F, idx, K) {
  if (idx.length < K * 4) return null;
  const c = []; // farthest-point start, then k-means
  c.push(F.slice(idx[idx.length >> 1] * DIM, idx[idx.length >> 1] * DIM + DIM));
  const dist = (i, m) => { let s = 0; for (let k = 0; k < DIM; k++) s += (F[i * DIM + k] - m[k]) ** 2; return s; };
  const step = Math.max(1, Math.floor(idx.length / 1500));
  while (c.length < K) {
    const far = []; for (let j = 0; j < idx.length; j += step) far.push([Math.min(...c.map((m) => dist(idx[j], m))), idx[j]]);
    far.sort((a, b) => b[0] - a[0]); const p = far[Math.floor(far.length * 0.04)][1]; c.push(F.slice(p * DIM, p * DIM + DIM));
  }
  let stat;
  for (let it = 0; it < 8; it++) {
    stat = c.map(() => ({ n: 0, m: new Float64Array(DIM), v: new Float64Array(DIM) }));
    for (const i of idx) {
      let b = 0, bd = Infinity; for (let k = 0; k < K; k++) { const q = dist(i, c[k]); if (q < bd) { bd = q; b = k; } }
      const s = stat[b]; s.n++; for (let k = 0; k < DIM; k++) { const f = F[i * DIM + k]; s.m[k] += f; s.v[k] += f * f; }
    }
    stat.forEach((s, k) => { if (s.n) for (let a = 0; a < DIM; a++) { s.m[a] /= s.n; c[k][a] = s.m[a]; } });
  }
  return stat.filter((s) => s.n > idx.length * 0.01).map((s) => {
    const v = s.v.map((x, a) => Math.max(10, x / s.n - s.m[a] ** 2)); let g = Math.log(s.n / idx.length);
    for (const x of v) g -= 0.5 * Math.log(x);
    return { m: s.m, v, g };
  });
}
function cost(F, i, model) { // -log likelihood, capped so that one odd pixel cannot decide on its own
  let best = -Infinity;
  for (const b of model) { let e = b.g; for (let k = 0; k < DIM; k++) e -= 0.5 * (F[i * DIM + k] - b.m[k]) ** 2 / b.v[k]; if (e > best) best = e; }
  return Math.min(40, -best);
}

// Folds and shadows change a color little by little, a new yarn changes it at once. Areas of the same hue that only
// fade into each other are therefore one color. Returns the colors that are left, and relabels `lab`.
function joinShades(f, lab, cents, W, H, br) {
  const K = cents.length, o = br * 3 + 1, to = cents.map((_, k) => k), info = [];
  // Two yarns make two peaks when their pixels are sorted from one color to the other, a shadow fills the gap between. 1 = no gap at all.
  const even = (a, b) => { const A = cents[a], v = cents[b].map((q, c) => q - A[c]), len = v.reduce((q, z) => q + z * z, 0), h = new Float32Array(32); for (let i = 0; i < lab.length; i++) if (lab[i] === a || lab[i] === b) { const n = 1 + Math.floor((((f[i * 3] - A[0]) * v[0] + (f[i * 3 + 1] - A[1]) * v[1] + (f[i * 3 + 2] - A[2]) * v[2]) / len + 1) * 10); if (n > 0 && n < 31) h[n]++; }
    const g = h.map((_, n) => (n && n < 31 ? h[n - 1] * 0.25 + h[n] * 0.5 + h[n + 1] * 0.25 : 0)), p = g.indexOf(Math.max(...g.slice(7, 16)), 7), q = g.indexOf(Math.max(...g.slice(16, 25)), 16); return Math.min(...g.slice(p, q + 1)) / (Math.min(g[p], g[q]) || 1); };
  // Each pixel's place on the way from one color (0) to the other (1).
  const along = (a, b) => { const on = new Float32Array(lab.length), val = new Float32Array(lab.length), A = cents[a], v = cents[b].map((q, c) => q - A[c]), len = v.reduce((q, z) => q + z * z, 0); for (let i = 0; i < lab.length; i++) if (lab[i] === a || lab[i] === b) { on[i] = 1; val[i] = ((f[i * 3] - A[0]) * v[0] + (f[i * 3 + 1] - A[1]) * v[1] + (f[i * 3 + 2] - A[2]) * v[2]) / len; } return { on, val }; };
  // Near 0 when the two colors take turns stitch by stitch or in thin stripes, near 1 when each lies in large patches.
  const patches = (a, b) => { const { on, val } = along(a, b), r = Math.round(Math.max(W, H) / 40), m = boxMean(val, W, H, r), w = boxMean(on, W, H, r); let n = 0, m1 = 0, m2 = 0, rest = 0; for (let i = 0; i < lab.length; i += 3) if (on[i]) { n++; m1 += val[i]; m2 += val[i] ** 2; rest += (val[i] - m[i] / w[i]) ** 2; } return 1 - rest / n / (m2 / n - (m1 / n) ** 2 || 1); };
  // How much of the change happens right at the border. Yarn to yarn is most of it, a soft shadow less than half.
  const sharp = (a, b) => { const { on, val } = along(a, b), far = o * 3; let e = 0, n = 0; for (let y = far + 1; y < H - far - 1; y++) for (let x = far + 1; x < W - far - 1; x++) { const i = y * W + x; if (on[i]) for (const d of [1, W]) if (on[i + d] && lab[i] !== lab[i + d]) { const p = i - d * (br + 1), q = i + d * (br + 2); if (on[p] && on[q] && on[i - d * far] && on[i + d * (far + 1)]) { e += (val[p] - val[q]) * (lab[i] === b ? 1 : -1); n++; } } } return n ? e / n : 1; };
  const unsure = [];
  if (K > 1) {
    const s = Array.from({ length: K * K }, () => [0, 0, 0, 0]), size = new Array(K).fill(0);
    for (let y = o; y < H - o; y++) for (let x = o; x < W - o; x++) { const i = y * W + x, a = lab[i]; if (a >= K) continue; size[a]++;
      for (const d of [1, W]) { const b = lab[i + d]; if (b >= K || b === a) continue; const p = i - d * o, q = i + d * (o + 1); if (!(lab[p] < K && lab[q] < K)) continue; /* also when it falls outside the photo */ const m = Math.min(a, b) * K + Math.max(a, b), t = s[m]; for (let c = 0; c < 3; c++) t[c] += (f[p * 3 + c] - f[q * 3 + c]) * (a < b ? 1 : -1); t[3]++; } }
    for (let a = 0; a < K; a++) for (let b = a + 1; b < K; b++) { const t = s[a * K + b]; if (t[3] < 30) continue; const gap = Math.hypot(...cents[a].map((v, c) => v - cents[b][c])), step = Math.hypot(t[0], t[1], t[2]) / t[3], hue = Math.hypot(cents[a][1] - cents[b][1], cents[a][2] - cents[b][2]); const [p, q] = [a, b].map((k) => cents[k]), turn = Math.abs(Math.atan2(p[1] * q[2] - p[2] * q[1], p[1] * q[1] + p[2] * q[2])) * 57.3, tone = turn < 14 && Math.min(Math.hypot(p[1], p[2]), Math.hypot(q[1], q[2])) > 8; // the same hue, only darker: a shadow in a fold
      if (Math.max(p[0], q[0]) < 13 && turn < 14 && gap < 24 && Math.min(Math.hypot(p[1], p[2]), Math.hypot(q[1], q[2])) > 5) info.push([a, b, gap]); // a dark yarn loses its color in the shade
      else if ((step < gap * 0.25 && gap < 30 && hue < 20) || (tone && step < gap * 0.45 && gap < 18)) { if (patches(a, b) > 0.28) info.push([a, b, gap]); } else if (step > gap * (tone ? 1.05 : 1.3) && gap < 22) info.push([a, b, gap, 1]);
      else if (turn < 21 && gap < 31 && Math.min(Math.hypot(p[1], p[2]), Math.hypot(q[1], q[2])) > 8 && Math.abs(p[0] - q[0]) > 4 && ((turn < 17 && step < gap * 0.46 && gap < 27) || (gap < 20 && step < gap * 0.46) || (turn < 6 && step < gap * 0.6) || (turn < 6.5 && Math.min(size[a], size[b]) < 0.16 * Math.max(size[a], size[b])))) { const w = even(a, b); if (w > 0.85 && (gap < 20 || Math.abs(p[0] - q[0]) < 14 || sharp(a, b) < 0.72)) info.push([a, b, gap]); } // fading, or a blend of two others
      else if (gap > 14 && gap < 27 && step < gap * 0.65 && Math.abs(p[0] - q[0]) > 10 && Math.max(Math.hypot(p[1], p[2]), Math.hypot(q[1], q[2])) < 19 && Math.min(size[a], size[b]) > 0.08 * Math.max(size[a], size[b]) && even(a, b) > 0.55 && sharp(a, b) < 0.5) unsure.push([a, b]); } // grey in a fold looks just like a darker grey yarn: ask
    const root = (k) => { while (to[k] !== k) k = to[k]; return k; };
    const once = new Set(); for (const [a, b, , mix] of info.sort((p, q) => p[2] - q[2])) { let p = root(a), q = root(b); if (mix) { if (once.has(a) || once.has(b)) continue; once.add(a).add(b); } // a blend goes to one side only
      if (p === q || Math.hypot(...cents[p].map((v, c) => v - cents[q][c])) > 30) continue; if (size[p] < size[q]) [p, q] = [q, p]; cents[p] = cents[p].map((v, c) => (v * size[p] + cents[q][c] * size[q]) / (size[p] + size[q])); size[p] += size[q]; to[q] = p; }
    const left = to.map((_, k) => k).filter((k) => to[k] === k), pos = to.map((_, k) => left.indexOf(root(k))); for (let i = 0; i < lab.length; i++) if (lab[i] < K) lab[i] = pos[lab[i]]; const out = left.map((k) => cents[k]); out.ask = unsure.map((u) => u.map((k) => pos[k])).filter(([a, b]) => a !== b); return out;
  }
  return cents;
}

// Where is the garment? Works on a small copy: learn what the middle and the rim of the photo look like, then let
// neighbouring pixels agree with each other, and learn again from the answer. Returns full-size soft coverage 0..1.
function garmentMask(d, W, H) {
  const z = Math.max(1, Math.max(W, H) / 200), w = Math.max(8, Math.round(W / z)), h = Math.max(8, Math.round(H / z)), n = w * h, F = new Float32Array(n * DIM);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x * W / w), x1 = Math.max(x0 + 1, Math.floor((x + 1) * W / w)), y0 = Math.floor(y * H / h), y1 = Math.max(y0 + 1, Math.floor((y + 1) * H / h));
    let r = 0, g = 0, b = 0, c = 0, l2 = 0, l1 = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = (yy * W + xx) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; c++; const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; l1 += l; l2 += l * l; }
    const L = toLab([r / c, g / c, b / c], 0), i = (y * w + x) * DIM;
    F[i] = L[0]; F[i + 1] = L[1] * 1.6; F[i + 2] = L[2] * 1.6; F[i + 3] = Math.sqrt(Math.max(0, l2 / c - (l1 / c) ** 2));
  }
  { // texture: how busy the neighbourhood is (knitting is, walls are not)
    const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = F[i * DIM + 3];
    const m = boxMean(t, w, h, 2); for (let i = 0; i < n; i++) F[i * DIM + 3] = Math.min(30, m[i]) * 0.9;
  }
  const rim = Math.max(2, Math.round(Math.min(w, h) * 0.035)), fg = [], bg = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, u = Math.abs(x / w - 0.5) / 0.2, v = Math.abs(y / h - 0.5) / 0.17;
    if (x < rim || x >= w - rim || y < rim || y >= h - rim) bg.push(i); else if (u < 1 && v < 1) fg.push(i);
  }
  let q = new Float32Array(n), A = learn(F, fg, 5), B = learn(F, bg, 6);
  if (!A || !B) return null;
  const R = 2, pair = [];
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx || dy) pair.push([dx, dy, 1 / Math.hypot(dx, dy)]);
  let sum = 0, cnt = 0; const diff = (i, j) => (F[i * DIM] - F[j * DIM]) ** 2 + (F[i * DIM + 1] - F[j * DIM + 1]) ** 2 + (F[i * DIM + 2] - F[j * DIM + 2]) ** 2;
  for (let i = 0; i < n - 1; i += 3) { sum += diff(i, i + 1); cnt++; }
  const beta = 1 / (2 * Math.max(4, sum / cnt));
  const W8 = pair.map(([dx, dy, k]) => { const a = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + dx, Y = y + dy; if (X >= 0 && X < w && Y >= 0 && Y < h) a[y * w + x] = k * (0.12 + Math.exp(-beta * diff(y * w + x, Y * w + X))); } return a; });
  let mask = null;
  for (let round = 0; round < 4; round++) {
    const u = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, e = Math.min(x, w - 1 - x, y, h - 1 - y) / Math.min(w, h), r = Math.hypot((x / w - 0.5) / 0.5, (y / h - 0.5) / 0.5);
      u[i] = Math.max(-8, Math.min(8, cost(F, i, B) - cost(F, i, A))) + (e < 0.02 ? -3 : 0) + (r < 0.4 ? 2.5 : r > 0.95 ? -1.2 : 0);
      q[i] = 1 / (1 + Math.exp(-u[i]));
    }
    for (let it = 0; it < 14; it++) {
      const p = new Float32Array(n);
      for (let k = 0; k < pair.length; k++) { const o = pair[k][1] * w + pair[k][0], a = W8[k]; for (let i = 0; i < n; i++) if (a[i]) p[i] += a[i] * (2 * q[i + o] - 1); }
      for (let i = 0; i < n; i++) q[i] = 1 / (1 + Math.exp(-(u[i] + 1.5 * p[i])));
    }
    // one garment: keep the piece that holds the middle, and fill holes in it
    mask = new Uint8Array(n); const seen = new Uint8Array(n); let best = null, bestScore = 0;
    for (let s = 0; s < n; s++) if (!seen[s] && q[s] > 0.5) {
      const st = [s], piece = []; seen[s] = 1; let score = 0;
      while (st.length) { const i = st.pop(), x = i % w, y = (i / w) | 0; piece.push(i); if (Math.abs(x / w - 0.5) < 0.25 && Math.abs(y / h - 0.5) < 0.25) score++; for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j !== false && j >= 0 && j < n && !seen[j] && q[j] > 0.5) { seen[j] = 1; st.push(j); } }
      if (score > bestScore) { bestScore = score; best = piece; }
    }
    if (!best || best.length < n * 0.02) return null;
    for (const i of best) mask[i] = 1;
    const out = new Uint8Array(n), st = []; for (let i = 0; i < n; i++) { const x = i % w; if ((x === 0 || x === w - 1 || i < w || i >= n - w) && !mask[i]) { out[i] = 1; st.push(i); } }
    while (st.length) { const i = st.pop(), x = i % w; for (const j of [x && i - 1, x < w - 1 && i + 1, i - w, i + w]) if (j !== false && j >= 0 && j < n && !out[j] && !mask[j]) { out[j] = 1; st.push(j); } }
    const f2 = [], b2 = []; for (let i = 0; i < n; i++) { if (!out[i]) mask[i] = 1; (mask[i] ? f2 : b2).push(i); }
    if (round < 3) { const a = learn(F, f2, 6), b = learn(F, b2, 8); if (!a || !b) break; A = a; B = b; }
  }
  // back to full size, following the edges in the photo (guided filter)
  const N = W * H, up = new Float32Array(N), I = new Float32Array(N), m = new Float32Array(n).map((_, i) => mask[i]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = Math.max(0, Math.min(w - 1.001, (x + 0.5) * w / W - 0.5)), fy = Math.max(0, Math.min(h - 1.001, (y + 0.5) * h / H - 0.5)), x0 = fx | 0, y0 = fy | 0, a = fx - x0, b = fy - y0, i = y0 * w + x0, k = y * W + x;
    up[k] = (m[i] * (1 - a) + m[i + 1] * a) * (1 - b) + (m[i + w] * (1 - a) + m[i + w + 1] * a) * b;
    I[k] = (0.3 * d[k * 4] + 0.59 * d[k * 4 + 1] + 0.11 * d[k * 4 + 2]) / 255;
  }
  const r = Math.max(2, Math.round(z * 1.6)), mul = (a, b) => a.map((v, i) => v * b[i]), mI = boxMean(I, W, H, r), mP = boxMean(up, W, H, r), cII = boxMean(mul(I, I), W, H, r), cIP = boxMean(mul(I, up), W, H, r), a = new Float32Array(N), b = new Float32Array(N);
  for (let i = 0; i < N; i++) { a[i] = (cIP[i] - mI[i] * mP[i]) / (cII[i] - mI[i] * mI[i] + 0.002); b[i] = mP[i] - a[i] * mI[i]; }
  const ma = boxMean(a, W, H, r), mb = boxMean(b, W, H, r), out = new Float32Array(N);
  for (let i = 0; i < N; i++) out[i] = up[i] > 0.999 && mP[i] > 0.98 ? 1 : mP[i] < 0.02 ? 0 : Math.max(0, Math.min(1, (ma[i] * I[i] + mb[i] - 0.25) / 0.5));
  return out;
}

// `found`: coverage from js/look.js; without it the garment is found with the simpler rules above.
export function analyze(canvas, found) {
  const W = canvas.width, H = canvas.height, N = W * H;
  const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const cover = found || garmentMask(d, W, H);
  if (!cover) return null;
  const alpha = new Uint8Array(N), inside = [];
  for (let i = 0; i < N; i++) { alpha[i] = cover[i] > 0.9 ? 255 : Math.round(cover[i] * 255); if (alpha[i] === 255) inside.push(i); }
  if (inside.length < N * 0.015) return null;
  { // small loose bits, such as gaps between locks of hair, are not part of the garment
    const seen = new Uint8Array(N); let gone = 0;
    for (let s = 0; s < N; s++) if (alpha[s] && !seen[s]) { const st = [s], piece = []; seen[s] = 1; while (st.length) { const i = st.pop(), x = i % W; piece.push(i); for (const j of [x && i - 1, x < W - 1 && i + 1, i - W, i + W]) if (j !== false && j >= 0 && j < N && alpha[j] && !seen[j]) { seen[j] = 1; st.push(j); } } if (piece.length < inside.length * 0.008) { for (const i of piece) alpha[i] = 0; gone++; } }
    if (gone) { let n = 0; for (const i of inside) if (alpha[i]) inside[n++] = i; inside.length = n; }
  }

  // The yarn colors: lightly blurred so single stitches and fuzz do not count as colors of their own
  const br = Math.max(1, Math.round(Math.max(W, H) / 500)), soft = new Uint8ClampedArray(N * 4);
  for (let c = 0; c < 3; c++) { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = d[i * 4 + c]; const m = boxMean(a, W, H, br); for (let i = 0; i < N; i++) soft[i * 4 + c] = m[i]; }
  const f = features(soft, N), step = Math.max(1, Math.floor(inside.length / 12000)), sample = [];
  const deep = boxMean(Float32Array.from(alpha, (v) => (v === 255 ? 1 : 0)), W, H, Math.max(3, br * 3)); // away from the outline, where colors blend with the background
  for (let j = 0; j < inside.length; j += step) if (deep[inside[j]] > 0.999) sample.push(inside[j]);
  if (sample.length < 200) return null;
  let cents = yarns(f, sample), ask;
  const lab = new Uint8Array(N).fill(255), near = (i) => { let b = 0, bd = Infinity; for (let k = 0; k < cents.length; k++) { const q = fdist(f, i, cents[k]); if (q < bd) { bd = q; b = k; } } return b; };
  for (let i = 0; i < N; i++) if (alpha[i]) lab[i] = near(i);
  { // along the outline, colors blend with the background: there, continue the color from further in
    const inner = boxMean(Float32Array.from(alpha, (v) => (v > 127 ? 1 : 0)), W, H, br * 2 + 1); let edge = []; const src = lab.slice();
    for (let i = 0; i < N; i++) if (alpha[i] && inner[i] < 0.97) { lab[i] = 254; edge.push(i); }
    for (let it = 0; edge.length && it < 60; it++) { const left = [], put = []; for (const i of edge) { const x = i % W; let l = 254; for (const j of [x && i - 1, x < W - 1 && i + 1, i - W, i + W]) if (j !== false && j >= 0 && j < N && lab[j] < 254) { l = lab[j]; break; } if (l < 254) put.push(i, l); else left.push(i); } if (!put.length) break; for (let k = 0; k < put.length; k += 2) lab[put[k]] = put[k + 1]; edge = left; }
    for (const i of edge) lab[i] = src[i];
  }
  cents = joinShades(f, lab, cents, W, H, br); let unsure = cents.ask || [], shade = null;
  { const u = unshade(soft, f, lab, cents, W, H, inside); if (u?.lab) { lab.set(u.lab); if (u.cents.length < cents.length) unsure = u.ask = []; cents = u.cents; shade = u.shade; } if (u) unsure = unsure.concat(u.ask); }
  for (let it = 0; it < 2; it++) { // neighbours vote, which removes specks
    const src = lab.slice(), v = new Uint8Array(cents.length);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (src[i] === 255) continue; v.fill(0); v[src[i]] = 1; let b = src[i];
      for (const o of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) { const l = src[i + o]; if (l !== 255 && ++v[l] > v[b]) b = l; }
      lab[i] = b;
    }
  }
  if (cents.length > 2) { // a thin rim where two colors meet is a blend of them in the photo, not a yarn: give it back to the nearest one
    const K = cents.length, w = br * 2 + 2, src = lab.slice(), mix = new Uint8Array(K * K * K), n = new Uint16Array(K), gone = [];
    for (let k = 0; k < K; k++) for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) if (a !== b && a !== k && b !== k) { const A = cents[a], v = cents[b].map((q, c) => q - A[c]), u = cents[k].map((q, c) => q - A[c]), len = Math.hypot(...v), t = u.reduce((q, z, c) => q + z * v[c], 0) / (len * len); if (len > 25 && t > 0.12 && t < 0.88 && Math.hypot(...u.map((z, c) => z - t * v[c])) < len * 0.22) mix[(k * K + a) * K + b] = 1; }
    for (let k = 0; k < K; k++) {
      const own = Float32Array.from(src, (l) => (l === k ? 1 : 0)), full = boxMean(own, W, H, br), core = boxMean(Float32Array.from(full, (v) => (v > 0.96 ? 1 : 0)), W, H, br + 1);
      for (let y = w; y < H - w; y++) for (let x = w; x < W - w; x++) { const i = y * W + x; if (src[i] !== k || core[i] > 0) continue; n.fill(0); for (let v = -w; v <= w; v++) for (let u = -w; u <= w; u++) { const l = src[i + v * W + u]; if (l < K && l !== k) n[l]++; }
        let a = -1, b = -1; for (let l = 0; l < K; l++) if (n[l]) { if (a < 0 || n[l] > n[a]) { b = a; a = l; } else if (b < 0 || n[l] > n[b]) b = l; } if (b < 0 || n[b] < w || !mix[(k * K + a) * K + b]) continue; gone.push(i, fdist(f, i, cents[a]) < fdist(f, i, cents[b]) ? a : b); }
    }
    for (let j = 0; j < gone.length; j += 2) lab[gone[j]] = gone[j + 1];
  }
  { // specks along the outline are background showing through, not a yarn of their own
    const n = cents.map(() => 0); for (const i of inside) n[lab[i]]++; const main = n.indexOf(Math.max(...n)), rim = boxMean(Float32Array.from(alpha, (v) => (v ? 1 : 0)), W, H, Math.max(4, Math.round(Math.max(W, H) / 45))), seen = new Uint8Array(N), dots = cents.map(() => []), atRim = [];
    for (let s = 0; s < N; s++) if (!seen[s] && lab[s] !== 255 && lab[s] !== main) {
      const st = [s], piece = [], l = lab[s]; let deepest = 0; seen[s] = 1;
      while (st.length) { const i = st.pop(), x = i % W; piece.push(i); if (rim[i] > deepest) deepest = rim[i]; for (const j of [x && i - 1, x < W - 1 && i + 1, i - W, i + W]) if (j !== false && j >= 0 && j < N && !seen[j] && lab[j] === l) { seen[j] = 1; st.push(j); } }
      if (deepest < 0.97 && piece.length < inside.length * 0.0015) atRim.push([l, piece]); else if (piece.length < inside.length * 0.0008) dots[l].push(piece);
    }
    const usual = dots.map((d) => (d.length < 40 ? Infinity : d.map((q) => q.length).sort((a, b) => a - b)[d.length >> 1])); for (const [l, piece] of atRim) if (piece.length < usual[l] * 0.4 || piece.length > usual[l] * 3) for (const i of piece) lab[i] = main; // unless the garment is full of dots just like it
    for (const d of dots) if (d.length < 40) for (const piece of d) for (const i of piece) lab[i] = main; // a few stray dots are noise, hundreds are a pattern
  }
  { // a face above or trousers below: a large area of its own color entirely outside the garment's main color
    const ys = cents.map(() => []); for (let j = 0; j < inside.length; j += 5) ys[lab[inside[j]]].push((inside[j] / W) | 0);
    const at = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))], main = ys.reduce((a, b) => (b.length > a.length ? b : a)), t = at(main, 0.01), e = at(main, 0.99);
    ys.forEach((a, k) => {
      if (a === main || !a.length) return;
      const y0 = at(a, 0.03), y1 = at(a, 0.97);
      if (y1 - y0 > (e - t) * 0.14 && (y1 < t + (e - t) * 0.06 || y0 > e - (e - t) * 0.06)) for (let i = 0; i < N; i++) if (lab[i] === k) { lab[i] = 255; alpha[i] = 0; }
    });
  }
  const size = cents.map(() => 0); for (const i of inside) if (lab[i] !== 255) size[lab[i]]++;
  // a small color that is only a thin line everywhere is the outline of another one
  const core = cents.map(() => 0); for (const i of inside) { const l = lab[i]; if (l !== 255 && i > 2 * W + 2 && i < N - 2 * W - 2 && lab[i - 2] === l && lab[i + 2] === l && lab[i - 2 * W] === l && lab[i + 2 * W] === l) core[l]++; }
  const order = cents.map((_, k) => k).filter((k) => size[k] > inside.length * 0.01 && (size[k] > inside.length * 0.08 || core[k] > size[k] * 0.12)).sort((a, b) => size[b] - size[a]);
  if (!order.length) return null;
  ask = unsure.map((u) => u.map((k) => order.indexOf(k)).sort((a, b) => a - b)).filter(([a]) => a >= 0).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
  if (order.length < cents.length) { cents = order.map((k) => cents[k]); for (let i = 0; i < N; i++) if (lab[i] !== 255) lab[i] = order.includes(lab[i]) ? order.indexOf(lab[i]) : near(i); }
  else { const pos = new Uint8Array(256).fill(255); order.forEach((k, n) => { pos[k] = n; }); for (let i = 0; i < N; i++) lab[i] = pos[lab[i]]; }

  // Each area's real average color
  const sums = order.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < N; i++) if (alpha[i] === 255) { const s = sums[lab[i]]; s[0] += d[i * 4]; s[1] += d[i * 4 + 1]; s[2] += d[i * 4 + 2]; s[3]++; }
  const means = sums.map((s) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [128, 128, 128]));
  const palette = means.map(hex);
  const seg = { labels: lab, alpha, means, palette: palette.slice(), areas: palette.length === 1 ? ['body'] : palette.map((_, i) => 'p' + i), orig: new ImageData(new Uint8ClampedArray(d), W, H), ask };
  if (shade) { shade.yarns = order.map((k) => shade.yarns[k]); seg.shade = shade; }
  const zones = { body: palette[0], sleeves: palette[0], collar: palette[0], cuffs: palette[0], hem: palette[0] };
  if (palette.length === 1) return { pattern: null, zones, seg };

  // The knitted pattern for the drawn sweater: a stitch chart read from the front of the garment
  let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (const i of inside) { if (!alpha[i]) continue; const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const B = { w: x1 - x0, h: y1 - y0, y0, cx: (x0 + x1) / 2 };
  const box = (B, fx, fy0, fy1) => [Math.max(0, Math.round(B.cx - B.w * fx)), Math.min(W - 1, Math.round(B.cx + B.w * fx)), Math.max(0, Math.round(B.y0 + B.h * fy0)), Math.min(H - 1, Math.round(B.y0 + B.h * fy1))];
  const mode = (arr) => { const c = {}; let b = -1; for (const v of arr) if (v >= 0) { c[v] = (c[v] || 0) + 1; if (b < 0 || c[v] > c[b]) b = v; } return b; };
  const at = (px, py) => { const i = Math.min(H - 1, Math.max(0, py)) * W + Math.min(W - 1, Math.max(0, px)); return alpha[i] === 255 ? lab[i] : -1; };
  const [gx0, gx1, gy0, gy1] = box(B, 0.2, 0.12, 0.9), grid = [], rows = [];
  const cw = (gx1 - gx0) / GRID_W, ch = (gy1 - gy0) / PATTERN_ROWS;
  for (let r = 0; r < PATTERN_ROWS; r++) for (let c = 0; c < GRID_W; c++) {
    const v = [];
    for (const oy of [0.25, 0.5, 0.75]) for (const ox of [0.25, 0.5, 0.75]) v.push(at(Math.round(gx0 + (c + ox) * cw), Math.round(gy0 + (r + oy) * ch)));
    grid.push(mode(v));
  }
  for (let r = 0; r < PATTERN_ROWS; r++) rows.push(mode(grid.slice(r * GRID_W, (r + 1) * GRID_W)));
  const main = Math.max(0, mode(rows));
  for (let r = 0; r < PATTERN_ROWS; r++) { if (rows[r] < 0) rows[r] = r ? rows[r - 1] : main; for (let c = 0; c < GRID_W; c++) if (grid[r * GRID_W + c] < 0) grid[r * GRID_W + c] = rows[r]; }
  let off = 0; for (let i = 0; i < grid.length; i++) if (grid[i] !== rows[(i / GRID_W) | 0]) off++;
  const band = (fx, a, b2) => { const [bx0, bx1, by0, by1] = box(B, fx, a, b2), v = []; for (let y = by0; y <= by1; y += 2) for (let x = bx0; x <= bx1; x += 2) v.push(at(x, y)); return mode(v); };
  const collar = band(0.08, 0.0, 0.06), hem = band(0.18, 0.94, 0.995);
  const rib = { collar: collar < 0 ? rows[0] : collar, hem: hem < 0 ? rows[PATTERN_ROWS - 1] : hem };
  rib.cuffs = rib.hem;
  return { pattern: { kind: 'photo', rows, palette, rib, grid: off > grid.length * 0.06 ? grid : null }, zones, seg };
}

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];

// Repaint the photo: each labelled area takes its new color, keeping the original light and shadow.
// Light and shadow of the garment, separate from its color: broad shading (folds) and fine detail (stitches), and how
// strong each is per yarn. Worked out once per photo, so recoloring stays fast while the color picker is open.
function tones(seg) {
  const W = seg.orig.width, H = seg.orig.height, N = W * H, d = seg.orig.data, K = seg.means.length, inn = new Float32Array(N), q = new Float32Array(N), mean = seg.means.map((m) => Math.log(lum(m) + 10));
  for (let i = 0; i < N; i++) if (seg.labels[i] < K && seg.alpha[i]) { inn[i] = 1; q[i] = Math.log(lum([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]) + 10) - mean[seg.labels[i]]; }
  { // along the outline the wall behind shines through: there, keep to the light of the yarn just inside, or it turns into a pale rim
    const e = Math.max(2, Math.round(Math.max(W, H) / 170)), full = boxMean(inn, W, H, e), core = new Float32Array(N), w = new Float32Array(N); for (let i = 0; i < N; i++) if (inn[i] && full[i] > 0.995) { w[i] = 1; core[i] = q[i]; }
    const R = e * 3, m = boxMean(core, W, H, R), c = boxMean(w, W, H, R), m2 = boxMean(core.map((v) => v * v), W, H, R);
    for (let i = 0; i < N; i++) if (inn[i] && !w[i] && c[i] > 0.02) { const p = m[i] / c[i], s = Math.sqrt(Math.max(0, m2[i] / c[i] - p * p)); q[i] = Math.max(p - 1.3 * s, Math.min(p + 0.5 * s, q[i])); }
  }
  const r = Math.max(3, Math.round(Math.max(W, H) / 70)), a = boxMean(q, W, H, r), n = boxMean(inn, W, H, r), low = new Float32Array(N), det = new Float32Array(N), st = seg.means.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < N; i++) if (inn[i]) { low[i] = a[i] / n[i]; det[i] = q[i] - low[i]; const s = st[seg.labels[i]]; s[0]++; s[1] += low[i]; s[2] += low[i] ** 2; s[3] += det[i] ** 2; }
  const mid = st.map((s) => s[1] / (s[0] || 1)), sl = st.map((s, k) => Math.sqrt(Math.max(1e-4, s[2] / (s[0] || 1) - mid[k] ** 2))), sd = st.map((s) => Math.sqrt(Math.max(1e-4, s[3] / (s[0] || 1))));
  // how much of each yarn a pixel holds, softened by one pixel so motifs do not get jagged edges
  const soft = boxMean(det, W, H, Math.max(1, Math.round(Math.max(W, H) / 800))), e = 1, part = seg.means.map((_, k) => { const m = new Float32Array(N); for (let i = 0; i < N; i++) m[i] = inn[i] && seg.labels[i] === k ? 1 : 0; const b = K > 1 ? boxMean(boxMean(m, W, H, e), W, H, e) : m; return b; });
  const sum = K > 1 ? boxMean(boxMean(inn, W, H, e), W, H, e) : inn;
  if (K > 1) { // where two yarns meet, pale hairs belong to the paler yarn and dark gaps to the darker one, so the edge follows the fibers
    const r2 = Math.max(1, Math.round(Math.max(W, H) / 330)), wide = seg.means.map((_, k) => { const m = new Float32Array(N); for (let i = 0; i < N; i++) m[i] = inn[i] && seg.labels[i] === k ? 1 : 0; return boxMean(boxMean(m, W, H, r2), W, H, r2); }), was = new Float32Array(K);
    for (let i = 0; i < N; i++) { if (!inn[i]) continue; let all = 0, mine = 0, m = 0; for (let k = 0; k < K; k++) { const p = wide[k][i]; all += p; if (p > mine) mine = p; m += p * mean[k]; } if (mine > all * 0.985) continue; m /= all;
      const own = seg.labels[i], v = q[i] + mean[own] - low[i] - m; let s = 0; for (let k = 0; k < K; k++) { const p = wide[k][i] / all; was[k] = p ? p ** 1.7 * Math.exp(Math.max(-3, Math.min(3, (v / sd[own]) * Math.tanh((mean[k] - m) * 6) * 2))) : 0; s += was[k]; } if (s) for (let k = 0; k < K; k++) part[k][i] = (was[k] / s) * sum[i]; }
  }
  return { inn, low, det, soft, mid, sl, sd, part, sum, count: st.map((s) => s[0]) };
}
// One channel of yarn color `t` in light `v` (0 = even light, below = shadow, above = highlight). `hi`: how much highlights show.
const deepen = (t) => { const top = Math.max(...t, 1); return t.map((c) => 1 + Math.min(0.35, -1.6 * Math.log(Math.max(c, 1) / top)) * Math.min(1, top / 200)); };
const lit = (t, v, hi, deep = 1) => { if (v <= 0) return t * Math.exp(v * deep); const room = 256 - t, up = t * (Math.exp(v) - 1) + room * (1 - Math.exp(-v)) * hi * 0.35; return t + room * (1 - Math.exp(-up / room)); }; // brighter, bending off before it turns white
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
const toLin = (c) => LIN[Math.max(0, Math.min(255, Math.round(c)))], fromLin = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
// Shadows between the stitches and highlights shift how a color looks. This finds the paint that, once knitted and lit
// like the garment in the photo, comes out as exactly the color that was picked.
function exact(T, seg, k, x) {
  const at = ((T.pick ||= [])[k] ||= (() => { const o = [], n = seg.labels.length, step = Math.max(1, Math.floor((T.count[k] || 1) / 4000)); for (let i = 0, c = 0; i < n; i++) if (seg.labels[i] === k && seg.alpha[i] === 255 && c++ % step === 0) o.push(i); return o; })());
  if (at.length < 20) return x.t; const vs = at.map((i) => light(T, i, x)); let t = x.t.slice();
  for (let it = 0; it < 12; it++) { let off = 0; t = t.map((c, a) => { let s = 0; for (const v of vs) s += toLin(lit(c, v, x.hi, x.deep[a])); const got = fromLin(s / vs.length), miss = x.t[a] - got; off = Math.max(off, Math.abs(miss)); return Math.max(0, Math.min(255, c + miss)); }); if (off < 0.6) break; }
  return t.map((c, a) => c + (Math.min(c, x.t[a] * 0.95) - c) * x.pale); // nearly white yarn: the lit stitches get the color and the rest is shade, or it would glow
}
const light = (T, i, x) => {
  const v = x.f ? Math.max(-1.3, Math.min(x.f.top, (T.low[i] - x.mid) * x.gl + x.f.F[i] * x.gd + x.f.A[i])) : Math.max(-1.1, Math.min(0.7, (T.low[i] - x.mid) * x.gl + (T.soft[i] + (T.det[i] - T.soft[i]) * x.fine) * x.gd));
  return x.pale ? v + (0.08 - 0.13 * Math.log(1 + Math.exp((0.08 - v) / 0.13)) - v) * x.pale : v; // nearly white yarn: the light bends off gently, so the stitches still show
};
// A dark yarn shows strong contrast between stitches, a light one very little. So the contrast is scaled to suit the
// new color; copying it straight across is what makes dark yarn look grey and blotchy when it turns cream.
// `feel`: another kind of yarn (see feel.js, handed over as `make`); `still`: areas that are left alone.
export function recolor(canvas, seg, colors, feel, still, make) {
  const out = new ImageData(new Uint8ClampedArray(seg.orig.data), seg.orig.width, seg.orig.height), o = out.data, T = (seg.tone ||= tones(seg)), f = feel && make ? ((T.feel ||= {})[feel] ||= make(T, seg, feel)) : null, part = f?.part || T.part;
  const room = (T.room ||= (() => { const s = [1, 1, 1], d = seg.orig.data; for (let i = 0; i < seg.alpha.length; i += 7) if (!seg.alpha[i]) for (let a = 0; a < 3; a++) s[a] += toLin(d[i * 4 + a]); const top = Math.max(...s); return s.map((v) => Math.min(0.35, -Math.log(v / top))); })());
  const target = colors.map((c, i) => {
    if (!c || still?.includes(i) || (!f && c.toLowerCase() === seg.palette[i])) return null;
    const pure = rgb(c), t = seg.palette.includes(c.toLowerCase()) ? pure : under(pure, seg.light), L = lum(t) / 255, // colors taken from the photo already have its light in them
      far = Math.min(1, Math.abs(L - lum(seg.means[i]) / 255) / 0.35), fit = (want, has) => { const f2 = want > has ? Math.min(1, far * 2) : far; return 1 - f2 + f2 * Math.max(0.08, Math.min(1.7, want / has)); }; // a color about as light as the old one keeps the light of the photo
    const pale = Math.max(0, Math.min(1, (Math.min(...pure) - 205) / 25)), x = { t, L, f, pale, fine: 1 - 0.5 * Math.max(0, Math.min(1, (L - lum(seg.means[i]) / 255) / 0.5)), deep: deepen(t).map((v, a) => v + pale * room[a]), hi: Math.min(0.9, (0.2 + 0.5 * L) * (f?.hi || 1)), gl: fit(0.2 - 0.11 * L + 0.06 * pale, T.sl[i]), gd: fit(0.25 - 0.15 * L + 0.03 * pale, T.sd[i]), mid: T.mid[i] }; x.t = exact(T, seg, i, x); return x;
  });
  if (target.every((t) => !t)) { canvas.getContext('2d').putImageData(out, 0, 0); return; }
  for (let i = 0, j = 0; i < seg.labels.length; i++, j += 4) {
    if (!T.inn[i]) {
      const h = f?.halo?.[i]; if (!(h > 0.01)) continue; const m = [0, 0, 0]; let w = 0; // loose hairs outside the edge
      for (let k = 0; k < target.length; k++) { const x = target[k], p = f.wide[k][i]; if (x && p) { w += p; for (let c = 0; c < 3; c++) m[c] += p * lit(x.t[c], f.A[i], x.hi, x.deep[c]); } }
      if (w > 0.05) for (let c = 0; c < 3; c++) o[j + c] += (m[c] / w - o[j + c]) * h * Math.min(1, w);
      continue;
    }
    if (!target[seg.labels[i]]) continue; // left alone; hairs that lie over it come below
    let r = 0, g = 0, b = 0, w = 0;
    for (let k = 0; k < target.length; k++) {
const p = part[k][i], x = target[k]; if (!p || (!x && k !== seg.labels[i])) continue; w += p;
      const v = light(T, i, x), t = x.t;
      r += lit(t[0], v, x.hi, x.deep[0]) * p; g += lit(t[1], v, x.hi, x.deep[1]) * p; b += lit(t[2], v, x.hi, x.deep[2]) * p;
    }
    if (!w) continue; const a = Math.max(seg.alpha[i], f?.halo ? 150 : 0) / 255;
    o[j] += (r / w - o[j]) * a; o[j + 1] += (g / w - o[j + 1]) * a; o[j + 2] += (b / w - o[j + 2]) * a;
  }
  if (!f?.halo) { const z = fuzz(T, seg, target); for (const [i, k, a] of z.edge) for (let c = 0; c < 3; c++) o[i * 4 + c] += (Math.min(255, target[k].t[c]) - o[i * 4 + c]) * a; for (const [i, k, a] of z) { const x = target[k], m = seg.means[k]; for (let c = 0; c < 3; c++) o[i * 4 + c] += (Math.min(255, x.t[c]) - m[c]) * a; } }
  canvas.getContext('2d').putImageData(out, 0, 0);
}
// Hairs and fluff stand out from the edge of the yarn, over the wall or over other clothes, and still have the old color.
// How much yarn there is in every spot just outside: how far it is on the way from what lies behind to the color of the yarn.
function fuzz(T, seg, target) {
  const key = target.map((t) => (t ? 1 : 0)).join(''); if (T.fuzz?.key === key) return T.fuzz; const W = seg.orig.width, H = seg.orig.height, N = W * H, d = seg.orig.data, K = target.length, R = Math.max(4, Math.round(Math.max(W, H) / 60)), out = []; out.key = key; T.fuzz = out;
  const on = new Float32Array(N), by = seg.means.map(() => null); for (let i = 0; i < N; i++) if (T.inn[i] && target[seg.labels[i]]) on[i] = seg.alpha[i] > 127 ? 1 : 0;
  const near = boxMean(on, W, H, R), free = Float32Array.from(near, (v, i) => (v < 1e-6 && !on[i] ? 1 : 0)), n = boxMean(free, W, H, R * 2), back = [0, 1, 2].map((c) => boxMean(free.map((v, i) => v * d[i * 4 + c]), W, H, R * 2)), close = boxMean(on, W, H, Math.max(2, Math.round(R / 3))), busy = boxMean(free.map((v, i) => v * d[i * 4 + 1] ** 2), W, H, R * 2); out.edge = [];
  { const m = boxMean(on, W, H, 1); for (let i = 0; i < N; i++) if (T.inn[i] && !target[seg.labels[i]] && m[i] > 0.05) { let k = -1; for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (on[j]) { k = seg.labels[j]; break; } if (k >= 0) out.edge.push([i, k, m[i] * 0.8]); } } // a smooth edge against an area that is left alone
  for (let k = 0; k < K; k++) if (target[k]) by[k] = boxMean(on.map((v, i) => (v && seg.labels[i] === k ? 1 : 0)), W, H, R);
  const solid = new Float32Array(N); for (let i = 0; i < N; i++) { const yarn = T.inn[i] && target[seg.labels[i]] ? seg.alpha[i] / 255 : 0, r = d[i * 4], g = d[i * 4 + 1]; if (yarn === 1 || near[i] < 0.004 || n[i] < 0.01 || (r > 70 && r > g * 1.13 && r > d[i * 4 + 2] * 1.18)) continue; /* never on skin */ let k = -1; for (let l = 0; l < K; l++) if (by[l] && (k < 0 || by[l][i] > by[k][i])) k = l;
    const m = seg.means[k]; let len = 0, dot = 0, all = 0; for (let c = 0; c < 3; c++) { const b = back[c][i] / n[i], v = m[c] - b, p = d[i * 4 + c] - b; len += v * v; dot += v * p; all += p * p; } if (len < 900) continue;
    const a = dot / len, side = Math.sqrt(Math.max(0, all - dot * dot / len)); if (side > 14 + a * Math.sqrt(len) * 0.6) continue; const calm = Math.max(0, Math.min(1, 1.5 - Math.sqrt(Math.max(0, busy[i] / n[i] - (back[1][i] / n[i]) ** 2)) / 24)); /* leaves and patterns behind could pass for fluff */ const w = calm * Math.min(1, a) * Math.min(1, Math.max(0, (a - 0.05) / 0.12)) * Math.min(1, near[i] * 5 + close[i] * 3); if (a > 0.6 && !close[i]) solid[i] = 1; if (w * (1 - yarn) > 0.02) out.push([i, k, w * (1 - yarn)]); }
  // Something behind with the same color as the yarn, such as white trousers under a white sweater, is not fluff.
  const same = boxMean(solid, W, H, Math.round(R * 0.8)); let n2 = 0; for (const z of out) { z[2] *= Math.max(0, 1 - same[z[0]] * 12); if (z[2] > 0.02) out[n2++] = z; } out.length = n2;
  return out;
}

// The areas are found in a smaller copy; this lays them over the sharper photo, so every stitch is kept.
export function enlarge(seg, big) {
  const W = big.width, H = big.height, w = seg.orig.width, h = seg.orig.height, orig = big.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H); if (W === w && H === h) return Object.assign(seg, { orig });
  const labels = new Uint8Array(W * H), alpha = new Uint8Array(W * H), K = seg.means.length, vote = new Float32Array(K);
  for (let y = 0; y < H; y++) { const sy = Math.max(0, Math.min(h - 1.001, ((y + 0.5) * h) / H - 0.5)), y0 = sy | 0, fy = sy - y0; for (let x = 0; x < W; x++) {
    const sx = Math.max(0, Math.min(w - 1.001, ((x + 0.5) * w) / W - 0.5)), x0 = sx | 0, fx = sx - x0, i = y0 * w + x0, j = y * W + x, g = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy], at = [i, i + 1, i + w, i + w + 1];
    let a = 0, best = 255, top = 0; vote.fill(0); for (let n = 0; n < 4; n++) { a += seg.alpha[at[n]] * g[n]; const l = seg.labels[at[n]]; if (l < K && (vote[l] += g[n]) > top) { top = vote[l]; best = l; } }
    labels[j] = best; alpha[j] = best === 255 ? 0 : a > 252 ? 255 : Math.round(a); } }
  return crisp(Object.assign(seg, { labels, alpha, orig }));
}

export function labelAt(canvas, seg, fx, fy) {
  const x = Math.min(canvas.width - 1, Math.max(0, Math.round(fx * canvas.width))), y = Math.min(canvas.height - 1, Math.max(0, Math.round(fy * canvas.height)));
  const i = y * canvas.width + x;
  return seg.alpha[i] === 255 ? seg.labels[i] : 255;
}

// Color features of a lightly blurred photo, for the touch-up brush.
export function soften(im) {
  const W = im.width, H = im.height, N = W * H, r = Math.max(2, Math.round(Math.max(W, H) / 260)), o = new Uint8ClampedArray(N * 4);
  for (let c = 0; c < 3; c++) { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = im.data[i * 4 + c]; const m = boxMean(a, W, H, r); for (let i = 0; i < N; i++) o[i * 4 + c] = m[i]; }
  return features(o, N);
}
