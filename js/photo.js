// Reads a garment photo and turns it into sweater colors: a stripe sequence for
// the body/sleeves plus colors for collar, cuffs and hem.
import { PATTERN_ROWS, GRID_W } from './grid.js';

const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

export function loadPhoto(file, max = 800) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
      c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('bad image')); };
    img.src = url;
  });
}

// ---- color features: lightness plus a shading-invariant chroma, so shadows and folds stay with their color ----
const LW = 0.55;
function features(d, n) {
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
  if (K > 1) {
    const s = Array.from({ length: K * K }, () => [0, 0, 0, 0]), size = new Array(K).fill(0);
    for (let y = o; y < H - o; y++) for (let x = o; x < W - o; x++) { const i = y * W + x, a = lab[i]; if (a >= K) continue; size[a]++;
      for (const d of [1, W]) { const b = lab[i + d]; if (b >= K || b === a) continue; const p = i - d * o, q = i + d * (o + 1); if (lab[p] >= K || lab[q] >= K) continue; const m = Math.min(a, b) * K + Math.max(a, b), t = s[m]; for (let c = 0; c < 3; c++) t[c] += (f[p * 3 + c] - f[q * 3 + c]) * (a < b ? 1 : -1); t[3]++; } }
    for (let a = 0; a < K; a++) for (let b = a + 1; b < K; b++) { const t = s[a * K + b]; if (t[3] < 30) continue; const gap = Math.hypot(...cents[a].map((v, c) => v - cents[b][c])), step = Math.hypot(t[0], t[1], t[2]) / t[3], hue = Math.hypot(cents[a][1] - cents[b][1], cents[a][2] - cents[b][2]); if (step < gap * 0.25 && gap < 30 && hue < 20) info.push([a, b, gap]); else if (step > gap * 1.3 && gap < 22) info.push([a, b, gap, 1]); } // fading, or a blend of two others
    const root = (k) => { while (to[k] !== k) k = to[k]; return k; };
    const once = new Set(); for (const [a, b, , mix] of info.sort((p, q) => p[2] - q[2])) { let p = root(a), q = root(b); if (mix) { if (once.has(a) || once.has(b)) continue; once.add(a).add(b); } // a blend goes to one side only
      if (p === q || Math.hypot(...cents[p].map((v, c) => v - cents[q][c])) > 30) continue; if (size[p] < size[q]) [p, q] = [q, p]; cents[p] = cents[p].map((v, c) => (v * size[p] + cents[q][c] * size[q]) / (size[p] + size[q])); size[p] += size[q]; to[q] = p; }
    const left = to.map((_, k) => k).filter((k) => to[k] === k), pos = to.map((_, k) => left.indexOf(root(k))); for (let i = 0; i < lab.length; i++) if (lab[i] < K) lab[i] = pos[lab[i]]; return left.map((k) => cents[k]);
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

  // The yarn colors: lightly blurred so single stitches and fuzz do not count as colors of their own
  const br = Math.max(1, Math.round(Math.max(W, H) / 500)), soft = new Uint8ClampedArray(N * 4);
  for (let c = 0; c < 3; c++) { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = d[i * 4 + c]; const m = boxMean(a, W, H, br); for (let i = 0; i < N; i++) soft[i * 4 + c] = m[i]; }
  const f = features(soft, N), step = Math.max(1, Math.floor(inside.length / 12000)), sample = [];
  const deep = boxMean(Float32Array.from(alpha, (v) => (v === 255 ? 1 : 0)), W, H, Math.max(3, br * 3)); // away from the outline, where colors blend with the background
  for (let j = 0; j < inside.length; j += step) if (deep[inside[j]] > 0.999) sample.push(inside[j]);
  if (sample.length < 200) return null;
  let cents = yarns(f, sample);
  const lab = new Uint8Array(N).fill(255), near = (i) => { let b = 0, bd = Infinity; for (let k = 0; k < cents.length; k++) { const q = fdist(f, i, cents[k]); if (q < bd) { bd = q; b = k; } } return b; };
  for (let i = 0; i < N; i++) if (alpha[i]) lab[i] = near(i);
  { // along the outline, colors blend with the background: there, continue the color from further in
    const inner = boxMean(Float32Array.from(alpha, (v) => (v > 127 ? 1 : 0)), W, H, br * 2 + 1); let edge = []; const src = lab.slice();
    for (let i = 0; i < N; i++) if (alpha[i] && inner[i] < 0.97) { lab[i] = 254; edge.push(i); }
    for (let it = 0; edge.length && it < 60; it++) { const left = [], put = []; for (const i of edge) { const x = i % W; let l = 254; for (const j of [x && i - 1, x < W - 1 && i + 1, i - W, i + W]) if (j !== false && j >= 0 && j < N && lab[j] < 254) { l = lab[j]; break; } if (l < 254) put.push(i, l); else left.push(i); } if (!put.length) break; for (let k = 0; k < put.length; k += 2) lab[put[k]] = put[k + 1]; edge = left; }
    for (const i of edge) lab[i] = src[i];
  }
  cents = joinShades(f, lab, cents, W, H, br);
  for (let it = 0; it < 2; it++) { // neighbours vote, which removes specks
    const src = lab.slice(), v = new Uint8Array(cents.length);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (src[i] === 255) continue; v.fill(0); v[src[i]] = 1; let b = src[i];
      for (const o of [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1]) { const l = src[i + o]; if (l !== 255 && ++v[l] > v[b]) b = l; }
      lab[i] = b;
    }
  }
  { // specks along the outline are background showing through, not a yarn of their own
    const n = cents.map(() => 0); for (const i of inside) n[lab[i]]++; const main = n.indexOf(Math.max(...n)), rim = boxMean(Float32Array.from(alpha, (v) => (v ? 1 : 0)), W, H, Math.max(4, Math.round(Math.max(W, H) / 45))), seen = new Uint8Array(N), dots = cents.map(() => []);
    for (let s = 0; s < N; s++) if (!seen[s] && lab[s] !== 255 && lab[s] !== main) {
      const st = [s], piece = [], l = lab[s]; let deepest = 0; seen[s] = 1;
      while (st.length) { const i = st.pop(), x = i % W; piece.push(i); if (rim[i] > deepest) deepest = rim[i]; for (const j of [x && i - 1, x < W - 1 && i + 1, i - W, i + W]) if (j !== false && j >= 0 && j < N && !seen[j] && lab[j] === l) { seen[j] = 1; st.push(j); } }
      if (deepest < 0.97 && piece.length < inside.length * 0.0015) for (const i of piece) lab[i] = main; else if (piece.length < inside.length * 0.0008) dots[l].push(piece);
    }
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
  if (order.length < cents.length) { cents = order.map((k) => cents[k]); for (let i = 0; i < N; i++) if (lab[i] !== 255) lab[i] = order.includes(lab[i]) ? order.indexOf(lab[i]) : near(i); }
  else { const pos = new Uint8Array(256).fill(255); order.forEach((k, n) => { pos[k] = n; }); for (let i = 0; i < N; i++) lab[i] = pos[lab[i]]; }

  // Each area's real average color
  const sums = order.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < N; i++) if (alpha[i] === 255) { const s = sums[lab[i]]; s[0] += d[i * 4]; s[1] += d[i * 4 + 1]; s[2] += d[i * 4 + 2]; s[3]++; }
  const means = sums.map((s) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : [128, 128, 128]));
  const palette = means.map(hex);
  const seg = { labels: lab, alpha, means, palette: palette.slice(), areas: palette.length === 1 ? ['body'] : palette.map((_, i) => 'p' + i), orig: new ImageData(new Uint8ClampedArray(d), W, H) };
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
  const r = Math.max(3, Math.round(Math.max(W, H) / 70)), a = boxMean(q, W, H, r), n = boxMean(inn, W, H, r), low = new Float32Array(N), det = new Float32Array(N), st = seg.means.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < N; i++) if (inn[i]) { low[i] = a[i] / n[i]; det[i] = q[i] - low[i]; const s = st[seg.labels[i]]; s[0]++; s[1] += low[i]; s[2] += low[i] ** 2; s[3] += det[i] ** 2; }
  const mid = st.map((s) => s[1] / (s[0] || 1)), sl = st.map((s, k) => Math.sqrt(Math.max(1e-4, s[2] / (s[0] || 1) - mid[k] ** 2))), sd = st.map((s) => Math.sqrt(Math.max(1e-4, s[3] / (s[0] || 1))));
  // how much of each yarn a pixel holds, softened by one pixel so motifs do not get jagged edges
  const part = seg.means.map((_, k) => { const m = new Float32Array(N); for (let i = 0; i < N; i++) m[i] = inn[i] && seg.labels[i] === k ? 1 : 0; const b = K > 1 ? boxMean(m, W, H, 1) : m; return b; });
  const sum = K > 1 ? boxMean(inn, W, H, 1) : inn;
  return { inn, low, det, mid, sl, sd, part, sum, count: st.map((s) => s[0]) };
}
// One channel of yarn color `t` in light `v` (0 = even light, below = shadow, above = highlight). `hi`: how much highlights show.
const lit = (t, v, hi) => (v <= 0 ? t * Math.exp(v) : t + (255 - t) * (1 - Math.exp(-v)) * hi);
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
const toLin = (c) => LIN[Math.max(0, Math.min(255, Math.round(c)))], fromLin = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
// Shadows between the stitches and highlights shift how a color looks. This finds the paint that, once knitted and lit
// like the garment in the photo, comes out as exactly the color that was picked.
function exact(T, seg, k, x) {
  const at = ((T.pick ||= [])[k] ||= (() => { const o = [], n = seg.labels.length, step = Math.max(1, Math.floor((T.count[k] || 1) / 4000)); for (let i = 0, c = 0; i < n; i++) if (seg.labels[i] === k && seg.alpha[i] === 255 && c++ % step === 0) o.push(i); return o; })());
  if (at.length < 20) return x.t; const vs = at.map((i) => light(T, i, x)) ; let t = x.t.slice();
  for (let it = 0; it < 12; it++) { let off = 0; t = t.map((c, a) => { let s = 0; for (const v of vs) s += toLin(lit(c, v, x.hi)); const got = fromLin(s / vs.length), miss = x.t[a] - got; off = Math.max(off, Math.abs(miss)); return Math.max(0, Math.min(255, c + miss)); }); if (off < 0.6) break; }
  return t;
}
const light = (T, i, x) => Math.max(-1, Math.min(0.5, (T.low[i] - x.mid) * x.gl + T.det[i] * x.gd));
// A dark yarn shows strong contrast between stitches, a light one very little. So the contrast is scaled to suit the
// new color; copying it straight across is what makes dark yarn look grey and blotchy when it turns cream.
export function recolor(canvas, seg, colors) {
  const out = new ImageData(new Uint8ClampedArray(seg.orig.data), seg.orig.width, seg.orig.height), o = out.data, T = (seg.tone ||= tones(seg));
  const target = colors.map((c, i) => {
    if (!c || c.toLowerCase() === seg.palette[i]) return null;
    const t = rgb(c), L = lum(t) / 255, fit = (want, has) => Math.max(0.08, Math.min(1.25, want / has));
    const x = { t, L, hi: 0.2 + 0.5 * L, gl: fit(0.2 - 0.14 * L, T.sl[i]), gd: fit(0.25 - 0.15 * L, T.sd[i]), mid: T.mid[i] }; x.t = exact(T, seg, i, x); return x;
  });
  if (target.every((t) => !t)) { canvas.getContext('2d').putImageData(out, 0, 0); return; }
  for (let i = 0, j = 0; i < seg.labels.length; i++, j += 4) {
    if (!T.inn[i]) continue;
    let r = 0, g = 0, b = 0, w = 0;
    for (let k = 0; k < target.length; k++) {
      const p = T.part[k][i]; if (!p) continue; const x = target[k]; w += p;
      if (!x) { r += o[j] * p; g += o[j + 1] * p; b += o[j + 2] * p; continue; }
      const v = light(T, i, x), t = x.t;
      r += lit(t[0], v, x.hi) * p; g += lit(t[1], v, x.hi) * p; b += lit(t[2], v, x.hi) * p;
    }
    if (!w) continue; const a = seg.alpha[i] / 255;
    o[j] += (r / w - o[j]) * a; o[j + 1] += (g / w - o[j + 1]) * a; o[j + 2] += (b / w - o[j + 2]) * a;
  }
  canvas.getContext('2d').putImageData(out, 0, 0);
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
