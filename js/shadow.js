// Tells a shadow from a yarn. Light changes little by little across a garment, a new yarn changes the color at once and
// turns up in the same light as the others. So the light is worked out for the whole garment. A "color" that is just another
// one in more or less light is left out, and with two or three yarns every pixel is read in the light where it lies.
// Returns { lab, cents, ask } read that way, { ask } with pairs it is not sure about, or null when nothing changes.
import { boxMean, features } from './photo.js';
const LUT = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const g = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const feat = (r, gr, b) => { const x = g((0.4124 * r + 0.3576 * gr + 0.1805 * b) / 0.95047), y = g(0.2126 * r + 0.7152 * gr + 0.0722 * b), z = g((0.0193 * r + 0.1192 * gr + 0.9505 * b) / 1.08883), L = 116 * y - 16, k = 75 / (Math.max(L, 26) + 20); return [L * 0.55, 500 * (x - y) * k, 200 * (y - z) * k]; }; // the same measure as features() in photo.js
const LEV = 17, ZERO = 11, STEP = 0.25, light = Float32Array.from({ length: LEV }, (_, l) => 2 ** ((l - ZERO) * STEP)); // from a sixth of the light to a bit more than twice
const TINT = 0.6, NOISE = 1 / 60, CAP = 3, SMOOTH = 0.3, JUMP = 1.5, REST = 0.012, LIMIT = 1.6;

// The light on every cell of the garment, given the yarns (linear rgb).
function solve(P, yarns, rest = REST) {
  const { cw, ch, cell, F, n, idx } = P, C = cw * ch, D = new Float32Array(C * LEV), K = yarns.length, T = new Float32Array(LEV * K * 3), cnt = new Float32Array(C);
  for (let l = 0; l < LEV; l++) yarns.forEach((y, k) => T.set(feat(y[0] * light[l], y[1] * light[l], y[2] * light[l]), (l * K + k) * 3));
  for (let j = 0; j < n; j++) { const c = cell[j], a = F[j * 3], b = F[j * 3 + 1], e = F[j * 3 + 2]; cnt[c]++; for (let l = 0; l < LEV; l++) { let m = CAP; for (let k = 0; k < K; k++) { const q = (l * K + k) * 3, d = ((a - T[q]) ** 2 + ((b - T[q + 1]) ** 2 + (e - T[q + 2]) ** 2) * TINT) * NOISE; if (d < m) m = d; } D[c * LEV + l] += m; } }
  const full = P.per; for (let c = 0; c < C; c++) for (let l = 0; l < LEV; l++) D[c * LEV + l] = D[c * LEV + l] / full + rest * Math.abs(l - ZERO) * (cnt[c] ? 1 : 0);
  // messages between neighbouring cells, swept over the garment in all four directions
  const M = [0, 1, 2, 3].map(() => new Float32Array(C * LEV)), h = new Float32Array(LEV), on = cnt.map((v) => (v > full * 0.08 ? 1 : 0));
  const send = (from, to, way) => { if (!on[from] || !on[to]) return; const back = way ^ 1; let lo = Infinity; for (let l = 0; l < LEV; l++) { let v = D[from * LEV + l]; for (let m = 0; m < 4; m++) if (m !== back) v += M[m][from * LEV + l]; h[l] = v; if (v < lo) lo = v; }
    for (let l = 1; l < LEV; l++) h[l] = Math.min(h[l], h[l - 1] + SMOOTH); for (let l = LEV - 2; l >= 0; l--) h[l] = Math.min(h[l], h[l + 1] + SMOOTH); const o = M[way]; for (let l = 0; l < LEV; l++) o[to * LEV + l] = Math.min(h[l], lo + JUMP) - lo; };
  for (let it = 0; it < 12; it++) { for (let y = 0; y < ch; y++) { for (let x = 1; x < cw; x++) send(y * cw + x - 1, y * cw + x, 0); for (let x = cw - 2; x >= 0; x--) send(y * cw + x + 1, y * cw + x, 1); } for (let x = 0; x < cw; x++) { for (let y = 1; y < ch; y++) send((y - 1) * cw + x, y * cw + x, 2); for (let y = ch - 2; y >= 0; y--) send((y + 1) * cw + x, y * cw + x, 3); } }
  const S = new Uint8Array(C).fill(ZERO); let E = 0; for (let c = 0; c < C; c++) if (on[c]) { let bd = Infinity; for (let l = 0; l < LEV; l++) { let v = D[c * LEV + l]; for (let m = 0; m < 4; m++) v += M[m][c * LEV + l]; if (v < bd) { bd = v; S[c] = l; } } }
  for (let c = 0; c < C; c++) if (on[c]) { let e = D[c * LEV + S[c]]; for (const q of [c % cw < cw - 1 ? c + 1 : -1, c + cw < C ? c + cw : -1]) if (q >= 0 && on[q]) e += Math.min(JUMP, SMOOTH * Math.abs(S[c] - S[q])); E += e; }
  return { S, E, on };
}
// Carries the light on to cells where it could not be read, such as the fluffy rim.
function spread({ S, on }, cw, ch) {
  const L = Float32Array.from(S), o = on.slice(); for (let it = 0; it < 4; it++) { const was = o.slice(); for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const c = y * cw + x; if (was[c]) continue; let s = 0, n = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < cw && Y < ch && was[Y * cw + X]) { s += L[Y * cw + X]; n++; } } if (n) { L[c] = s / n; o[c] = 1; } } }
  return { S: L, on: o };
}
// The yarns again, with the light taken away.
function refit(P, yarns, S) {
  const K = yarns.length, s = yarns.map(() => [0, 0, 0, 0]), T = Array.from(light, (v) => yarns.map((y) => feat(y[0] * v, y[1] * v, y[2] * v)));
  for (let j = 0; j < P.n; j++) { const l = S[P.cell[j]], t = T[l]; let b = 0, bd = Infinity; for (let k = 0; k < K; k++) { const d = (P.F[j * 3] - t[k][0]) ** 2 + (P.F[j * 3 + 1] - t[k][1]) ** 2 + (P.F[j * 3 + 2] - t[k][2]) ** 2; if (d < bd) { bd = d; b = k; } } if (bd < 90) { const i = P.idx[j] * 4, q = s[b]; for (let c = 0; c < 3; c++) q[c] += LUT[P.px[i + c]] / light[l]; q[3]++; } }
  return s.map((q, k) => (q[3] > P.n * 0.004 ? [q[0] / q[3], q[1] / q[3], q[2] / q[3]] : yarns[k]));
}

// The share of the border between two colors that is a full step and would be gone if they became one. Next to nothing
// when it was only the light, much when there are stripes or a motif.
function lost(f, lab, A, B, a, b, W, H, neu) {
  const v = B.map((q, c) => q - A[c]), len = v.reduce((q, z) => q + z * z, 0), o = Math.max(3, Math.round(Math.max(W, H) / 200)); let n = 0, gone = 0;
  for (let y = o; y < H - o - 1; y++) for (let x = o; x < W - o - 1; x++) { const i = y * W + x, l = lab[i]; if (l !== a && l !== b) continue; for (const d of [1, W]) { const m = lab[i + d]; if (m === l || (m !== a && m !== b)) continue; const p = i - d * o, q = i + d * (o + 1); if (lab[p] === 255 || lab[q] === 255) continue; n++; if (neu[p] !== neu[q]) continue; let s = 0; for (let c = 0; c < 3; c++) s += (f[q * 3 + c] - f[p * 3 + c]) * v[c]; if ((s / len) * (l === a ? 1 : -1) > 0.7) gone++; } }
  return n < 20 ? 0 : gone / n;
}

export function unshade(px, f, lab, cents, W, H, inside) {
  let K = cents.length; if (K < 2) return null;
  const z = Math.max(5, Math.round(Math.max(W, H) / 80)), cw = Math.ceil(W / z), ch = Math.ceil(H / z), idx = [], e = Math.max(2, Math.round(Math.max(W, H) / 400));
  // only where the color is even: between two yarns, and in dots of a stitch or two, the photo holds a blend of them
  const well = boxMean(Float32Array.from(lab, (l) => (l === 255 ? 0 : 1)), W, H, Math.round(Math.max(W, H) / 130)); // the fluff along the outline is lit by what lies behind, and says nothing about the light inside
  const rough = 30, calm = (i) => { for (const o of [e, e * W]) { const a = i - o, b = i + o; if (a < 0 || b >= W * H || lab[a] === 255 || lab[b] === 255) return false; for (const j of [a, b]) if ((f[j * 3] - f[i * 3]) ** 2 + (f[j * 3 + 1] - f[i * 3 + 1]) ** 2 + (f[j * 3 + 2] - f[i * 3 + 2]) ** 2 > rough) return false; } return true; };
  for (const i of inside) if (lab[i] < K && calm(i)) idx.push(i); if (idx.length < 300) return null;
  const cells = (idx) => { const n = idx.length, F = new Float32Array(n * 3); for (let j = 0; j < n; j++) for (let c = 0; c < 3; c++) F[j * 3 + c] = f[idx[j] * 3 + c]; return { px, idx, n, cw, ch, z, per: z * z * Math.max(0.15, n / inside.length), cell: Uint32Array.from(idx, (i) => ((((i / W) | 0) / z) | 0) * cw + (((i % W) / z) | 0)), F }; };
  let P = cells(idx);
  const sum = cents.map(() => [0, 0, 0, 0]); for (const i of idx) { const s = sum[lab[i]]; for (let c = 0; c < 3; c++) s[c] += LUT[px[i * 4 + c]]; s[3]++; }
  let yarns = sum.map((s) => s.slice(0, 3).map((v) => v / (s[3] || 1))), size = sum.map((s) => s[3]), ids = yarns.map((_, k) => k), gone = [], ask = [];
  // every pixel again, in the light where it lies
  const label = (yarns, { S, on }) => { const K = yarns.length, wide = K === cents.length && yarns.map((_, k) => boxMean(Float32Array.from(lab, (l, i) => (l === k && well[i] > 0.995 ? 1 : 0)), W, H, Math.round(Math.max(W, H) / 25))), out = lab.slice(), at = (x, y) => { const c = Math.max(0, Math.min(ch - 1, y)) * cw + Math.max(0, Math.min(cw - 1, x)); return on[c] ? S[c] : -1; };
  const T = Array.from({ length: (LEV - 1) * 4 + 1 }, (_, l) => yarns.map((y) => { const v = 2 ** ((l / 4 - ZERO) * STEP); return feat(y[0] * v, y[1] * v, y[2] * v); }));
  for (let i = 0; i < out.length; i++) { if (lab[i] >= cents.length) continue; const gx = ((i % W) + 0.5) / z - 0.5, gy = (((i / W) | 0) + 0.5) / z - 0.5, x = Math.floor(gx), y = Math.floor(gy), u = gx - x, v = gy - y; let s = 0, w = 0; for (const [dx, dy, q] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const l = at(x + dx, y + dy); if (l >= 0) { s += l * q; w += q; } }
    const t = T[Math.round((w ? s / w : ZERO) * 4)]; const can = (k) => !wide || wide[k][i] > (k === lab[i] ? 0.004 : 0.03); let b = lab[i] < K ? lab[i] : 0, bd = Infinity; for (let k = 0; k < K; k++) { if (!can(k)) continue; const d = (f[i * 3] - t[k][0]) ** 2 + (f[i * 3 + 1] - t[k][1]) ** 2 + (f[i * 3 + 2] - t[k][2]) ** 2; if (d < bd) { bd = d; b = k; } }
    if (K > 1 && !calm(i)) { const v = 2 ** (((w ? s / w : ZERO) - ZERO) * STEP); bd = Infinity; for (let k = 0; k < K; k++) { if (!can(k)) continue; let d = 0; for (let c = 0; c < 3; c++) d += (LUT[px[i * 4 + c]] / v - yarns[k][c]) ** 2; if (d < bd) { bd = d; b = k; } } } // a small dot is blurred with the yarn around it: half and half is measured in light, not in how it looks
    out[i] = b; }
    return out; };
  let now = solve(P, yarns);
  while (yarns.length > 1) {
    let best = null;
    for (let b = 0; b < yarns.length; b++) { // could this one be another yarn in other light?
      const fb = feat(...yarns[b]); let like = Infinity, twin = 0; for (let a = 0; a < yarns.length; a++) if (a !== b) for (let l = 0; l < LEV; l++) { const q = feat(...yarns[a].map((v) => v * light[l])); const h = Math.hypot(q[0] - fb[0], q[1] - fb[1], q[2] - fb[2]); if (h < like) { like = h; twin = a; } }
      const dark = fb[0] < feat(...yarns[twin])[0], small = dark && size[b] < 0.3 * size[twin]; if (like > (small ? 9 : 6.4)) continue;
      let less = yarns.filter((_, k) => k !== b), r = solve(P, less); less = refit(P, less, r.S); r = solve(P, less); const worse = (r.E - now.E) / Math.max(1, Math.min(size[b], size[twin]) / P.per); if (worse > LIMIT) continue;
      const e = lost(f, lab, feat(...yarns[twin]), fb, ids[twin], ids[b], W, H, label(less, r)), fold = small || (dark && like < 4 && Math.hypot(fb[1], fb[2]) > 15); // a small, darker part may have a crisp border: a fold, or the inside of a flower
      if (e > (fold ? 0.4 : 0.16)) { if (e < 0.26 && !gone.length) ask.push([ids[twin], ids[b]]); continue; }
      if (!best || worse < best.worse) best = { b, worse, less, r };
    }
    if (!best) break;
    gone.push(ids[best.b]); yarns = best.less; size.splice(best.b, 1); ids.splice(best.b, 1); now = best.r;
  }
  if (!gone.length) { const n = cents.map(() => 0); for (const i of inside) if (lab[i] < n.length) n[lab[i]]++; n.sort((a, b) => b - a); if (n.length > 3 || n[1] < inside.length * 0.04) return ask.length ? { ask } : null; } // with many yarns, or hardly any of the second one, the light could explain anything
  if (!gone.length) { const core = idx.filter((i) => well[i] > 0.995); if (core.length > 300) { P = cells(core); now = solve(P, yarns, 0.06); } }
  for (let it = 0; it < 3; it++) { yarns = refit(P, yarns, now.S); now = solve(P, yarns, gone.length ? REST : 0.06); }
  if (yarns.length === 2) now = { ...now, ...spread(now, cw, ch) }; const out = label(yarns, now); if (!gone.length) { // where only one yarn is seen, nothing tells its color from the light: a large even area keeps the color it had
    const R = Math.max(2, Math.round(Math.max(W, H) / 55)), flip = Float32Array.from(out, (l, i) => (l !== lab[i] ? 1 : 0)), dense = boxMean(flip, W, H, R), seen = new Uint8Array(out.length), back = new Float32Array(cw * ch);
    for (let s0 = 0; s0 < out.length; s0++) { if (seen[s0] || !flip[s0]) continue; const st = [s0], piece = []; let top = 0; seen[s0] = 1; while (st.length) { const i = st.pop(), x = i % W; piece.push(i); if (dense[i] > top) top = dense[i]; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < out.length && flip[j] && !seen[j]) { seen[j] = 1; st.push(j); } }
      if (top > 0.8) for (const i of piece) { out[i] = lab[i]; back[Math.floor(((i / W) | 0) / z) * cw + Math.floor((i % W) / z)]++; } }
    for (let c = 0; c < back.length; c++) if (back[c] > z * z * 0.25) now.on[c] = 0; }
  return { lab: out, ask, cents: yarns.map((y) => feat(...y)), shade: { S: now.S, on: now.on, cw, ch, wide: W / z, yarns } };
}

// The borders once more, now in the sharp photo and stitch by stitch: each pixel goes to the yarn it looks like in the light
// that falls right there.
export function crisp(seg) {
  const sh = seg.shade; if (!sh || sh.yarns.length < 2) return seg; const W = seg.orig.width, H = seg.orig.height, N = W * H, K = sh.yarns.length, d = seg.orig.data, z = W / sh.wide, br = Math.max(1, Math.round(Math.max(W, H) / 1000)), px = new Uint8ClampedArray(N * 4);
  for (let c = 0; c < 3; c++) { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = d[i * 4 + c]; const m = boxMean(a, W, H, br); for (let i = 0; i < N; i++) px[i * 4 + c] = m[i]; }
  const f = features(px, N), T = Array.from({ length: (LEV - 1) * 4 + 1 }, (_, l) => sh.yarns.map((y) => { const v = 2 ** ((l / 4 - ZERO) * STEP); return feat(y[0] * v, y[1] * v, y[2] * v); })), old = seg.labels, out = old.slice(), at = (x, y) => { const c = Math.max(0, Math.min(sh.ch - 1, y)) * sh.cw + Math.max(0, Math.min(sh.cw - 1, x)); return sh.on[c] ? sh.S[c] : -1; };
  const wide = sh.yarns.map((_, k) => boxMean(Float32Array.from(old, (l) => (l === k ? 1 : 0)), W, H, Math.round(Math.max(W, H) / 40))); // a yarn that is nowhere near was not seen there, only its likeness in a shadow
  const dot = new Uint8Array(N), about = sh.yarns.map((_, k) => boxMean(Float32Array.from(old, (l) => (l === k ? 1 : 0)), W, H, Math.round(Math.max(W, H) / 12)));
  const share = sh.yarns.map((_, k) => boxMean(Float32Array.from(old, (l) => (l === k ? 1 : 0)), W, H, Math.round(z * 1.5)));
  for (let i = 0; i < N; i++) { if (old[i] >= K) continue; const gx = ((i % W) + 0.5) / z - 0.5, gy = (((i / W) | 0) + 0.5) / z - 0.5, x = Math.floor(gx), y = Math.floor(gy), u = gx - x, v = gy - y; let s = 0, w = 0; for (const [dx, dy, q] of [[0, 0, (1 - u) * (1 - v)], [1, 0, u * (1 - v)], [0, 1, (1 - u) * v], [1, 1, u * v]]) { const l = at(x + dx, y + dy); if (l >= 0) { s += l * q; w += q; } } if (!w) continue;
    const t = T[Math.round((s / w) * 4)], o = t[old[i]], own = (f[i * 3] - o[0]) ** 2 + (f[i * 3 + 1] - o[1]) ** 2 + (f[i * 3 + 2] - o[2]) ** 2; let b = old[i], bd = Infinity; for (let k = 0; k < K; k++) { const e = (share[k][i] < 0.2 ? 0.6 : 1) * ((f[i * 3] - t[k][0]) ** 2 + (f[i * 3 + 1] - t[k][1]) ** 2 + (f[i * 3 + 2] - t[k][2]) ** 2); /* lone dots are blurred, so they need not look quite as clear */ if (k !== old[i] && wide[k][i] < 0.02 && !(about[k][i] > 0.004 && own > 120 && e < own * 0.3)) continue; /* a dot that was missed is plain to see */ if (e < bd) { bd = e; b = k; } } out[i] = b; if (b !== old[i] && wide[b][i] < 0.02) dot[i] = 1; }
  for (let s = 0; s < N; s++) if (dot[s] === 1) { const st = [s], px = [], k = out[s]; dot[s] = 2; while (st.length) { const i = st.pop(), x = i % W; px.push(i); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && dot[j] === 1 && out[j] === k) { dot[j] = 2; st.push(j); } } if (px.length > (Math.max(W, H) / 60) ** 2) for (const i of px) out[i] = old[i]; } // larger than a dot: it was light, not yarn
  const seen = new Uint8Array(N), few = Math.max(5, N / 120000); // a gap between two stitches is not a dot
  for (let s = 0; s < N; s++) { if (seen[s] || out[s] >= K) continue; const st = [s], px = [], l = out[s]; let next = 255; seen[s] = 1; while (st.length) { const i = st.pop(), x = i % W; px.push(i); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N) { if (out[j] === l) { if (!seen[j]) { seen[j] = 1; st.push(j); } } else if (out[j] < K) next = out[j]; } } if (px.length < few && next < K) for (const i of px) out[i] = next; }
  seg.labels = out; outline(seg);
  const sum = sh.yarns.map(() => [0, 0, 0, 0]); for (let i = 0; i < N; i++) if (seg.alpha[i] === 255 && out[i] < K) { const q = sum[out[i]]; for (let c = 0; c < 3; c++) q[c] += d[i * 4 + c]; q[3]++; }
  sum.forEach((q, k) => { if (q[3] > 20) { seg.means[k] = q.slice(0, 3).map((v) => v / q[3]); seg.palette[k] = '#' + seg.means[k].map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); } });
  seg.labels = out; return seg;
}

// Along the outline a pixel is part yarn, part whatever lies behind. What is nearly all background is taken out of the garment,
// and the rest gets the yarn from just inside, or pale fluff and trousers would turn up as a rim in the lighter color.
// How far a color is from a yarn when the light on the yarn may vary.
const shaded = (c, y, lo = 0.35, hi = 1.15) => { const s = Math.max(lo, Math.min(hi, (c[0] * y[0] + c[1] * y[1] + c[2] * y[2]) / (y[0] ** 2 + y[1] ** 2 + y[2] ** 2 + 1))); return Math.hypot(c[0] - s * y[0], c[1] - s * y[1], c[2] - s * y[2]); };
function outline(seg) {
  const { labels, alpha } = seg, W = seg.orig.width, H = seg.orig.height, N = W * H, K = seg.means.length, d = seg.orig.data, big = Math.max(W, H), e = Math.round(big / 85), R = Math.round(big / 45);
  const cov = Float32Array.from(alpha, (v) => (v > 127 ? 1 : 0)), full = boxMean(cov, W, H, e), over = (on) => { const w = boxMean(on, W, H, R), m = [0, 1, 2].map((c) => boxMean(on.map((v, i) => v * d[i * 4 + c]), W, H, R)); return { w, m }; };
  const free = full.map((v) => (v < 0.001 ? 1 : 0)), back = over(free), busy = boxMean(free.map((v, i) => v * d[i * 4 + 1] ** 2), W, H, R), own = seg.means.map((_, k) => over(full.map((v, i) => (v > 0.995 && labels[i] === k ? 1 : 0))));
  const e2 = Math.round(big / 200), rim = boxMean(cov, W, H, e2), put = [], steps = [e2, e2 * 2, e2 * 4].map((r) => seg.means.map((_, k) => { const m = Float32Array.from(labels, (l, i) => (l === k && rim[i] > 0.995 ? 1 : 0)); return boxMean(boxMean(m, W, H, r), W, H, r); }));
  for (let i = 0; i < N; i++) { if (!alpha[i] || full[i] > 0.995 || labels[i] >= K) continue; let main = 0; for (let l = 1; l < K; l++) if (own[l].w[i] > own[main].w[i]) main = l; let sure = false;
    if (back.w[i] > 0.01 && own[main].w[i] > 0.01) {
      const b = [0, 1, 2].map((c) => back.m[c][i] / back.w[i]), away = Math.hypot(...b.map((v, c) => d[i * 4 + c] - v)); let far = 0, close = Infinity, mine = 0, like = false, len = 0, dot = 0; const c0 = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
      for (let l = 0; l < K; l++) { if (own[l].w[i] < 0.01 || own[l].w[i] < own[main].w[i] * 0.05) continue; const y = [0, 1, 2].map((c) => own[l].m[c][i] / own[l].w[i]), g = Math.hypot(...y.map((v, c) => v - b[c])); if (g > far) far = g; if (g < close) close = g; if (l === main && shaded(b, y) < 22) close = 0; /* what is behind could be the same yarn in shadow */ if (l === labels[i]) mine = g; if (Math.hypot(...y.map((v, c) => v - d[i * 4 + c])) < Math.max(30, away * 0.5)) like = true;
        if (l === main) y.forEach((v, c) => { len += (v - b[c]) ** 2; dot += (v - b[c]) * (d[i * 4 + c] - b[c]); }); }
      if (!like && seg.means.some((y) => shaded(c0, y, 0.6) < 22 && shaded(b, y) > 45)) like = true; // another yarn of the garment, rare just here
      if (!like && close > 45 && len > 2500 && busy[i] / back.w[i] - b[1] ** 2 < 1200) { // a restless background cannot be told from fluff
         const t = Math.max(0, Math.min(1, (dot / len - 0.12) / 0.28)); if (t < 1) alpha[i] = Math.min(alpha[i], Math.round(255 * t)); if (alpha[i] < 8) { alpha[i] = 0; put.push(i, 255); continue; } }
      sure = like && mine > far * 0.95; // the yarn that differs most from what is behind cannot be mistaken for a blend
    }
    if (rim[i] > 0.995 || sure) continue;
    for (const s of steps) { let b = 0, all = 0; for (let k = 0; k < K; k++) { all += s[k][i]; if (s[k][i] > s[b][i]) b = k; } if (all > 0.02) { put.push(i, b); break; } } }
  for (let q = 0; q < put.length; q += 2) labels[put[q]] = put[q + 1];
  // Gaps inside the garment that plainly are one of its yarns. Skin and hair are warmer than that and stay as they are.
  const mid = seg.means.map((_, k) => { const t = [0, 0, 0, 0]; for (let i = 0; i < N; i += 3) if (labels[i] === k && own[k].w[i] > 0.3) { t[0] += d[i * 4]; t[1] += d[i * 4 + 1]; t[2] += d[i * 4 + 2]; t[3]++; } return t[3] > 50 ? t.slice(0, 3).map((v) => v / t[3]) : seg.means[k]; }), lit = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2], r3 = Math.round(big / 110);
  for (let go = 0; go < 3; go++) { const there = boxMean(Float32Array.from(alpha, (v, i) => (v > 127 && labels[i] < K ? 1 : 0)), W, H, r3), fill = []; for (let i = 0; i < N; i++) { if ((alpha[i] > 127 && labels[i] < K) || there[i] < 0.62) continue; const c = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; if (c[0] > c[1] * 1.17 && c[0] > 45) continue; let b = -1, bd = 1e9; mid.forEach((y, k) => { const g = shaded(c, y, 0.3, 2.2), q = g + 0.25 * Math.abs(lit(c) - lit(y)); if (g < 26 && q < bd) { bd = q; b = k; } }); if (b >= 0) fill.push(i, b); }
    if (!fill.length) break; for (let q = 0; q < fill.length; q += 2) { labels[fill[q]] = fill[q + 1]; alpha[fill[q]] = 255; } }
}
