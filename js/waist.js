// Trousers or a skirt under a sweater are often taken for part of it, above all when they have the same color. Knitting has
// stitches all over, woven cloth is smooth: this finds the line where the stitches stop.
import { boxMean } from './photo.js';

// cover: soft coverage of the clothes, 0..1. Returns 1 for every pixel that is not knitting, or null when it is all one garment.
export function waist(canvas, cover, info = {}) {
  const W = canvas.width, H = canvas.height, N = W * H, d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, on = new Float32Array(N), v = new Float32Array(N), z = Math.max(W, H) / 800;
  let all = 0, y0 = H, y1 = 0; for (let i = 0; i < N; i++) { v[i] = Math.sqrt(0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]); if (cover[i] > 0.9) { on[i] = 1; all++; const y = (i / W) | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (all < N * 0.03) return null;
  // How busy the surface is, a few pixels around every point. Middle values, so a seam or a button does not count.
  const r = Math.max(1, Math.round(2 * z)), m = boxMean(v, W, H, r), n = boxMean(on, W, H, r * 2), bit = Float32Array.from(v, (x, i) => (n[i] > 0.999 ? Math.min(0.8, Math.abs(x - m[i])) : 0)), full = Float32Array.from(n, (x) => (x > 0.999 ? 1 : 0)), R = Math.round(9 * z), e = boxMean(bit, W, H, R), w = boxMean(full, W, H, R), g = new Float32Array(N); for (let i = 0; i < N; i++) g[i] = w[i] > 0.15 ? Math.log(e[i] / w[i] + 0.02) : NaN;
  const vals = (a, b) => { const o = []; for (let y = Math.round(y0 + (y1 - y0) * a); y < y0 + (y1 - y0) * b; y += 3) for (let x = 0; x < W; x += 3) { const q = g[y * W + x]; if (q === q) o.push(q); } return o.sort((p, q) => p - q); }, mid = (a) => a[a.length >> 1];
  const up = vals(0.08, 0.45), low = vals(0.84, 0.99); if (up.length < 100 || low.length < 40) return null;
  const A = mid(up), B = mid(low); info.gap = A - B; if (A - B < 0.75) return null;
  // The best line from left to right: busy above, smooth below, and it does not jump more than it has to.
  const x0 = [...Array(W).keys()].find((x) => { for (let y = y0; y <= y1; y++) if (on[y * W + x]) return true; return false; }), cut = (A + B) / 2, jump = 0.5, S = Array.from({ length: W }, () => null), from = [];
  const edge = (i) => { let s = 0; for (let c = 0; c < 3; c++) { let p = 0, q = 0; for (let k = 1; k <= 4; k++) { p += d[(i - k * W) * 4 + c] || 0; q += d[(i + k * W) * 4 + c] || 0; } s += Math.abs(p - q) / 4; } return Math.min(1, s / 90); };
  let last = new Float32Array(H + 1);
  for (let x = 0; x < W; x++) { const c = new Float32Array(H + 1); let sum = 0; for (let y = 0; y < H; y++) { const q = g[y * W + x]; if (q === q) sum += Math.max(-1, Math.min(1, (cut - q) / (A - B) * 2)); c[y + 1] = sum; } // cost of calling everything above y knitting
    const total = sum, b = new Int16Array(H + 1), best = new Float32Array(H + 1); for (let y = 0; y <= H; y++) { const i = y * W + x; best[y] = last[y]; b[y] = y; c[y] = c[y] - (total - c[y]) - (y > 5 && y < H - 5 && on[i] ? edge(i) * 5 : 0); }
    for (let y = 1; y <= H; y++) if (best[y - 1] + jump < best[y]) { best[y] = best[y - 1] + jump; b[y] = b[y - 1]; } for (let y = H - 1; y >= 0; y--) if (best[y + 1] + jump < best[y]) { best[y] = best[y + 1] + jump; b[y] = b[y + 1]; }
    for (let y = 0; y <= H; y++) best[y] += c[y]; from.push(b); last = best; }
  const line = new Int16Array(W); let y = last.indexOf(Math.min(...last)); for (let x = W - 1; x >= 0; x--) { line[x] = y; y = from[x][y]; }
  { const e = Math.round(9 * z), run = (a, f) => a.map((_, x) => f(...a.subarray(Math.max(0, x - e), x + e + 1))); line.set(run(run(line, Math.min), Math.max)); } // no narrow strips along the legs
  // Is it believable? The part below is large, smooth nearly everywhere, and the part above is not.
  let na = 0, nb = 0, wa = 0, wb = 0, cols = 0, wide = 0; for (let x = 0; x < W; x++) { let under = 0, any = 0; for (let y = 0; y < H; y++) { const i = y * W + x; if (!on[i]) continue; any++; if (y >= line[x]) under++; const q = g[i]; if (q !== q) continue; if (y < line[x]) { na++; if (q < cut) wa++; } else { nb++; if (q > cut) wb++; } } if (any) { cols++; if (under > (y1 - y0) * 0.05) wide++; } }
  let rim = 0, rn = 0; for (let x = 0; x < W; x++) { const i = line[x] * W + x; if (line[x] > 8 && line[x] < H - 8 && on[i]) { rn++; let q = 0; for (let k = -3; k <= 3; k++) q = Math.max(q, edge(i + k * W)); rim += q; } } rim = rn ? rim / rn : 0; // how clear the border is
  Object.assign(info, { rim, part: nb / (na + nb), above: wa / na, below: wb / nb, wide: wide / cols, x0 });
  if (!(A - B > 0.75 && nb > (na + nb) * 0.08 && nb < (na + nb) * 0.65 && wa / na + wb / nb < 0.12)) return null;
  // Close to the line, color decides when the two parts have different colors.
  const out = new Uint8Array(N), near = Math.round(26 * z), soft = [0, 1, 2].map((c) => boxMean(Float32Array.from({ length: N }, (_, i) => d[i * 4 + c]), W, H, Math.max(1, Math.round(z)))), bin = (i) => (soft[0][i] >> 4) * 256 + (soft[1][i] >> 4) * 16 + (soft[2][i] >> 4), h = [new Float32Array(4096), new Float32Array(4096)], sum = [0, 0];
  for (let i = 0; i < N; i++) if (on[i]) { const off = ((i / W) | 0) - line[i % W], k = off >= 0 ? 1 : 0; if (off >= 0) out[i] = 1; if (Math.abs(off) > near) { h[k][bin(i)]++; sum[k]++; } }
  const like = h.map((a, k) => { const o = new Float32Array(4096); for (let r = 0; r < 16; r++) for (let g = 0; g < 16; g++) for (let b = 0; b < 16; b++) { let s = 0; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let v = -1; v <= 1; v++) if (r + x >= 0 && r + x < 16 && g + y >= 0 && g + y < 16 && b + v >= 0 && b + v < 16) s += a[(r + x) * 256 + (g + y) * 16 + b + v]; o[r * 256 + g * 16 + b] = s / 27 / (sum[k] || 1) + 2e-5; } return o; }), score = new Float32Array(N), right = [0, 0];
  for (let i = 0; i < N; i++) if (cover[i] > 0) { const b = bin(i); score[i] = Math.max(-3, Math.min(3, Math.log(like[1][b] / like[0][b]))); if (on[i]) { const off = ((i / W) | 0) - line[i % W]; if (off > near && score[i] > 0) right[1]++; if (off < -near && score[i] < 0) right[0]++; } }
  info.apart = Math.min(right[0] / sum[0], right[1] / sum[1]); const clear = info.apart > 0.8, sm = clear ? boxMean(score, W, H, Math.round(2 * z)) : score;
  for (let i = 0; i < N; i++) if (cover[i] > 0) { const off = ((i / W) | 0) - line[i % W]; out[i] = clear && Math.abs(off) <= near ? (sm[i] > 0 ? 1 : 0) : off >= 0 ? 1 : 0; }
  return out;
}
