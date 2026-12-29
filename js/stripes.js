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
  const { d, on, z, W, H } = relief(seg), at = new Map(), L = path.length;
  for (let n = 0; n < L; n++) { // every pixel remembers the direction of the swipe where it passed closest
    const [x, y] = path[n], [ax, ay] = path[Math.max(0, n - 3)], [bx, by] = path[Math.min(L - 1, n + 3)], len = Math.hypot(bx - ax, by - ay) || 1, u = (bx - ax) / len, v = (by - ay) / len;
    for (let yy = Math.max(0, Math.floor(y - r)); yy <= Math.min(H - 1, y + r); yy++) for (let xx = Math.max(0, Math.floor(x - r)); xx <= Math.min(W - 1, x + r); xx++) {
      const m = (xx - x) ** 2 + (yy - y) ** 2, i = yy * W + xx; if (m > r * r || !on[i]) continue;
      const was = at.get(i); if (!was || m < was[0]) at.set(i, [m, u, v]);
    }
  }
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
  for (const i of put) { seg.labels[i] = k; if (k === 255) seg.alpha[i] = 0; }
  return put.length;
}
