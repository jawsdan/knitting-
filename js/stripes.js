// Picks out a stripe under a swipe. Each stitch is compared with the yarn right around it instead of with the whole
// garment, so stripes are found both in light and in deep shadow, and also when two yarns are almost equally dark.
import { boxMean } from './photo.js';

function relief(seg) {
  if (seg.relief) return seg.relief;
  const W = seg.orig.width, H = seg.orig.height, N = W * H, o = seg.orig.data, z = Math.max(W, H) / 800, r = Math.max(1, Math.round(z)), lum = new Float32Array(N), on = new Float32Array(N), pow = Float32Array.from({ length: 256 }, (_, i) => i ** 2.2);
  for (let i = 0; i < N; i++) { lum[i] = 0.3 * pow[o[i * 4]] + 0.59 * pow[o[i * 4 + 1]] + 0.11 * pow[o[i * 4 + 2]]; on[i] = seg.alpha[i] > 200 ? 1 : 0; }
  const s = boxMean(lum, W, H, r), v = new Float32Array(N), q = new Float32Array(N);
  for (let i = 0; i < N; i++) { v[i] = Math.log(s[i] + 800); q[i] = v[i] * on[i]; }
  const R = Math.round(14 * z), a = boxMean(boxMean(q, W, H, R), W, H, R), b = boxMean(boxMean(on, W, H, R), W, H, R), d = new Float32Array(N);
  for (let i = 0; i < N; i++) if (on[i]) d[i] = v[i] - a[i] / Math.max(1e-3, b[i]);
  return (seg.relief = { d, on, z, W, H });
}

// Gives area `k` the light or the dark stitches within `r` of the path. path: [[x, y], ...]. Returns how many pixels.
export function trace(seg, path, r, k, dark) {
  const { on, W, H } = relief(seg), at = new Map(), L = path.length;
  for (let n = 0; n < L; n++) { // every pixel remembers the direction of the swipe where it passed closest
    const [x, y] = path[n], [ax, ay] = path[Math.max(0, n - 3)], [bx, by] = path[Math.min(L - 1, n + 3)], len = Math.hypot(bx - ax, by - ay) || 1, u = (bx - ax) / len, v = (by - ay) / len;
    for (let yy = Math.max(0, Math.floor(y - r)); yy <= Math.min(H - 1, y + r); yy++) for (let xx = Math.max(0, Math.floor(x - r)); xx <= Math.min(W - 1, x + r); xx++) {
      const m = (xx - x) ** 2 + (yy - y) ** 2, i = yy * W + xx; if (m > r * r || !on[i]) continue;
      const was = at.get(i); if (!was || m < was[0]) at.set(i, [m, u, v]);
    }
  }
  return pick(seg, at, k, dark);
}
// `at`: for each pixel to look at, [anything, direction of the stripe there].
export function pick(seg, at, k, dark, least = 24) {
  const { d, on, z, W, H } = relief(seg);
  // along the stripe the fuzz evens out, across it stays sharp; dashes keep more of their own shape
  const s = dark ? -1 : 1, half = Math.round((dark ? 11 : 4) * z), step = Math.max(1, Math.round(z)), own = dark ? 0.25 : 0.7, val = new Map(), all = [];
  for (const [i, [, u, v]] of at) {
    const x = i % W, y = (i / W) | 0; let t = 0, n = 0;
    for (let l = -half; l <= half; l += step) { const X = Math.round(x + u * l), Y = Math.round(y + v * l); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X; if (on[j]) { t += d[j]; n++; } }
    const q = s * (d[i] * own + (t / (n || 1)) * (1 - own)); val.set(i, q); all.push(q);
  }
  if (all.length < 30) return 0;
  all.sort((p, q) => p - q);
  const side = Array.from({ length: 4 }, (_, n) => (3.5 + n * 2.5) * z), narrow = (i, q, u, v) => { // a stripe has other yarn on both sides, the shadow in a fold does not
    const x = i % W, y = (i / W) | 0;
    for (const s2 of [-1, 1]) { let low = Infinity, n = 0; for (const l of side) { const X = Math.round(x - v * l * s2), Y = Math.round(y + u * l * s2); if (X < 0 || Y < 0 || X >= W || Y >= H || !on[Y * W + X]) continue; n++; low = Math.min(low, s * d[Y * W + X]); } if (n && low > q - limit * 0.8) return false; }
    return true;
  };
  const limit = Math.max(0.05, all[Math.floor(all.length * 0.93)] * (dark ? 0.42 : 0.36)), put = [];
  for (const [i, q] of val) {
    if (q < limit || !narrow(i, q, at.get(i)[1], at.get(i)[2])) continue; let n = 0;
    for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if ((val.get(j) ?? -1) > limit) n++;
    if (n >= 4) put.push(i);
  }
  return give(seg, put, k, least * z * z);
}

// Hands the pixels to area `k`, without the tiny loose spots.
function give(seg, put, k, least) {
  const W = seg.orig.width, on = new Set(put); let n = 0;
  for (const s of put) if (on.has(s)) { const st = [s], piece = []; on.delete(s); while (st.length) { const i = st.pop(); piece.push(i); for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (on.has(j)) { on.delete(j); st.push(j); } } if (piece.length < least) continue; for (const i of piece) { seg.labels[i] = k; if (k === 255) seg.alpha[i] = 0; n++; } }
  return n;
}

// The tone of the yarn (green to red, blue to yellow) and how light it is, evened out over about half a stitch.
function tones(seg) {
  if (seg.hue) return seg.hue;
  const W = seg.orig.width, H = seg.orig.height, N = W * H, o = seg.orig.data, z = Math.max(W, H) / 800, r = Math.max(1, Math.round(1.6 * z)), pow = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const c = [0, 1, 2].map((k) => { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = pow[o[i * 4 + k]]; return boxMean(boxMean(a, W, H, r), W, H, r); }), L = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N), f = Math.cbrt;
  for (let i = 0; i < N; i++) { const p = c[0][i], q = c[1][i], s = c[2][i], x = f((0.4124 * p + 0.3576 * q + 0.1805 * s) / 0.95047), y = f(0.2126 * p + 0.7152 * q + 0.0722 * s), v = f((0.0193 * p + 0.1192 * q + 0.9505 * s) / 1.08883); L[i] = 116 * y - 16; A[i] = 500 * (x - y); B[i] = 200 * (y - v); }
  // compared with the yarn around, inside the garment only: takes away warm and cold light, folds and shadows
  const on = Float32Array.from(seg.alpha, (v) => (v > 200 ? 1 : 0)), R = Math.round(27 * z), w = boxMean(boxMean(on, W, H, R), W, H, R), rel = (v) => { const q = new Float32Array(N); for (let i = 0; i < N; i++) q[i] = v[i] * on[i]; const m = boxMean(boxMean(q, W, H, R), W, H, R); for (let i = 0; i < N; i++) q[i] = on[i] ? v[i] - m[i] / Math.max(1e-3, w[i]) : 0; return q; };
  return (seg.hue = { L: rel(L), A: rel(A), B: rel(B), z, W, H });
}
// Gives area `k` the stitches near the path that have the same color as the ones right under it. Finds pale colors too,
// since it looks at tone much more than at light and shadow.
export function same(seg, path, r, k) {
  r *= 1.7; // a stripe is often a little wider than the finger mark
  const { L, A, B, z, W, H } = tones(seg), at = new Map();
  for (let n = 0; n < path.length; n++) { const [x, y] = path[n]; for (let yy = Math.max(0, Math.floor(y - r)); yy <= Math.min(H - 1, y + r); yy++) for (let xx = Math.max(0, Math.floor(x - r)); xx <= Math.min(W - 1, x + r); xx++) { const m = (xx - x) ** 2 + (yy - y) ** 2, i = yy * W + xx; if (m <= r * r && seg.alpha[i] > 200 && m < (at.get(i)?.[0] ?? Infinity)) at.set(i, [m, n]); } }
  if (at.size < 60) return 0;
  const ids = [...at.keys()], way = path.map((_, n) => { const p = path[Math.max(0, n - 4)], q = path[Math.min(path.length - 1, n + 4)], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; }),
    f = ids.map((i) => { const [u, v] = way[at.get(i)[1]], x = i % W, y = (i / W) | 0; let a = 0, b = 0, l = 0, n = 0; for (let t = -8; t <= 8; t += 2) { const X = Math.round(x + u * t * z), Y = Math.round(y + v * t * z); if (X < 0 || Y < 0 || X >= W || Y >= H || seg.alpha[Y * W + X] < 200) continue; const j = Y * W + X; a += A[j]; b += B[j]; l += L[j]; n++; } n ||= 1; return [(a / n - 0.35 * b / n) * 1.6, (b / n + B[i]) / 2, (l / n + L[i]) / 2 * 0.12]; }), core = ids.map((i, n) => n).filter((n) => at.get(ids[n])[0] < (5 * z) ** 2), far = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  // Learn the yarn under the finger, and the one or two yarns beside it, then ask which of them each pixel looks like.
  const spread = (list) => { const m = [0, 0, 0], v = [0, 0, 0]; for (const n of list) for (let c = 0; c < 3; c++) m[c] += f[n][c] / list.length; for (const n of list) for (let c = 0; c < 3; c++) v[c] += (f[n][c] - m[c]) ** 2 / list.length; return { m, v: v.map((q) => q + 0.15), part: list.length }; };
  const odds = (p, g) => { let e = 0; for (let c = 0; c < 3; c++) e -= ((p[c] - g.m[c]) ** 2 / g.v[c] + Math.log(g.v[c])) / 2; return e; };
  const dist = ids.map((i) => Math.sqrt(at.get(i)[0]) / r), rim = dist.map((_, n) => n).filter((n) => dist[n] > 0.68); if (core.length < 20 || rim.length < 20) return 0;
  let mine = spread(core), beside = [], ends = [rim.reduce((p, n) => (f[n][2] + f[n][1] < f[p][2] + f[p][1] ? n : p)), rim.reduce((p, n) => (f[n][2] + f[n][1] > f[p][2] + f[p][1] ? n : p))].map((n) => f[n]);
  for (let it = 0; it < 10; it++) { const g = [[], []]; for (const n of rim) g[far(f[n], ends[0]) < far(f[n], ends[1]) ? 0 : 1].push(n); beside = g.filter((q) => q.length > rim.length * 0.05).map(spread); if (g.every((q) => q.length)) ends = g.map((q) => spread(q).m); }
  let score = [];
  for (let it = 0; it < 4; it++) { // the swipe itself says most: close to its middle a pixel is more likely to belong
    score = f.map((p, n) => Math.max(-4, Math.min(4, (odds(p, mine) - Math.max(...beside.map((g) => odds(p, g)))) * 0.6 + 2 * (1 - (dist[n] / 0.7) ** 2)))); const kept = dist.map((_, n) => n).filter((n) => score[n] > 0 && dist[n] < 0.6); if (kept.length < 20) break; mine = spread(kept);
  }
  // yarn comes in whole stitches: let each pixel follow the ones around it, so there are no pinholes or crumbs
  const xs = ids.map((i) => i % W), ys = ids.map((i) => (i / W) | 0), low = (a) => a.reduce((p, q) => Math.min(p, q), Infinity), top = (a) => a.reduce((p, q) => Math.max(p, q), 0), x0 = low(xs), y0 = low(ys), w = top(xs) - x0 + 1, h = top(ys) - y0 + 1, sum = new Float32Array(w * h), has = new Float32Array(w * h), s = Math.max(1, Math.round(1.7 * z));
  ids.forEach((_, n) => { const j = (ys[n] - y0) * w + xs[n] - x0; has[j] = 1; sum[j] = score[n]; });
  const S = boxMean(boxMean(sum, w, h, s), w, h, s), put = ids.filter((_, n) => S[(ys[n] - y0) * w + xs[n] - x0] > 0), on = new Uint8Array(w * h); for (const i of put) on[(((i / W) | 0) - y0) * w + (i % W) - x0] = 1;
  const seen = new Uint8Array(w * h); // small gaps inside the stripe belong to it
  for (let a = 0; a < w * h; a++) { if (on[a] || seen[a] || !has[a]) continue; const st = [a], gap = []; let edge = false; seen[a] = 1; while (st.length) { const j = st.pop(), x = j % w; gap.push(j); for (const b of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) { if (b < 0 || b >= w * h || (!has[b] && !on[b])) { edge = true; continue; } if (!on[b] && !seen[b]) { seen[b] = 1; st.push(b); } } } if (!edge && gap.length < 120 * z * z) for (const j of gap) put.push((((j / w) | 0) + y0) * W + (j % w) + x0); }
  return give(seg, put, k, 60 * z * z);
}
