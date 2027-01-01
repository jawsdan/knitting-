// Finds thin knitted stripes by itself: long light and dark lines that follow each other across the garment.
import { boxMean } from './photo.js';
import { pick } from './stripes.js';
const DIRS = 24;

export function lines(seg, dbg) {
  const W0 = seg.orig.width, H0 = seg.orig.height, z = Math.min(1, 800 / Math.max(W0, H0)), W = Math.round(W0 * z), H = Math.round(H0 * z), N = W * H, o = seg.orig.data;
  const v = new Float32Array(N), on = new Float32Array(N), pow = Float32Array.from({ length: 256 }, (_, i) => i ** 2.2);
  { const b = Math.max(1, Math.ceil(1 / z)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = Math.min(W0 - b, Math.floor(x / z)), Y = Math.min(H0 - b, Math.floor(y / z)); let s = 0; for (let q = 0; q < b; q++) for (let p = 0; p < b; p++) { const i = ((Y + q) * W0 + X + p) * 4; s += 0.3 * pow[o[i]] + 0.59 * pow[o[i + 1]] + 0.11 * pow[o[i + 2]]; } v[y * W + x] = Math.log(s / b / b + 800); on[y * W + x] = seg.alpha[Y * W0 + X] > 200 ? 1 : 0; } }
  const z8 = Math.max(W, H) / 800, R = Math.round(14 * z8), q = v.map((l, i) => l * on[i]), a = boxMean(boxMean(q, W, H, R), W, H, R), w = boxMean(boxMean(on, W, H, R), W, H, R), d = new Float32Array(N);
  for (let i = 0; i < N; i++) if (on[i]) d[i] = v[i] - a[i] / Math.max(1e-3, w[i]);
  const best = new Float32Array(N), sign = new Int8Array(N), dir = new Uint8Array(N), half = Math.round(18 * z8), inn = boxMean(on, W, H, Math.round(4 * z8));
  const S = new Float32Array(N);
  for (let t = 0; t < DIRS; t++) {
    const c = Math.cos(t * Math.PI / DIRS), s = Math.sin(t * Math.PI / DIRS), off = []; for (let l = -half; l <= half; l += 2) off.push(Math.round(s * l) * W + Math.round(c * l));
    for (let y = half; y < H - half; y++) for (let x = half; x < W - half; x++) { const i = y * W + x; if (!on[i]) { S[i] = 0; continue; } let m = 0, n = 0; for (const j of off) if (on[i + j]) { m += d[i + j]; n++; } S[i] = n > off.length * 0.6 ? m / n : 0; }
    const n1 = [3, 4.5].map((g) => Math.round(c * g * z8) * W - Math.round(s * g * z8));
    for (let y = half; y < H - half; y++) for (let x = half; x < W - half; x++) { const i = y * W + x; if (inn[i] < 0.99) continue; let up = -9, dn = 9; for (const j of n1) { const lo = Math.max(S[i - j], S[i + j]), hi = Math.min(S[i - j], S[i + j]); up = Math.max(up, S[i] - lo); dn = Math.min(dn, S[i] - hi); }
      const r = up > -dn ? up : -dn; if (r > best[i]) { best[i] = r; sign[i] = up > -dn ? 1 : -1; dir[i] = t; } }
  }
  // long lines only: how much the neighbours further along the line agree
  const C = new Float32Array(N), far = Math.round(26 * z8), turn = Array.from({ length: DIRS }, (_, t) => [Math.cos(t * Math.PI / DIRS), Math.sin(t * Math.PI / DIRS)]), like = (a, b) => { const e = Math.abs(a - b); return Math.min(e, DIRS - e) <= 2; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!best[i]) continue; const [c, s] = turn[dir[i]]; let m = [0, 0], n = [0, 0];
    for (let l = -far; l <= far; l += 3) { const X = Math.round(x + c * l), Y = Math.round(y + s * l), k = l < 0 ? 0 : 1; if (X < 0 || Y < 0 || X >= W || Y >= H || !on[Y * W + X]) continue; n[k]++; let b = 0; for (const e of [-1, 0, 1]) { const j = Math.round(y + s * l + c * e) * W + Math.round(x + c * l - s * e); if (j >= 0 && j < N && sign[j] === sign[i] && like(dir[j], dir[i]) && best[j] > b) b = best[j]; } m[k] += Math.min(b, 0.8); }
    C[i] = Math.max(m[0] / Math.max(4, n[0]), m[1] / Math.max(4, n[1])); } // one half is enough, so a line can bend or end
  const plain = []; for (let i = 0; i < N; i += 5) if (best[i]) plain.push(C[i]); plain.sort((p, r) => p - r); const T = Math.max(0.07, plain[Math.floor(plain.length * 0.5)] * 2.2);
  // stripes are narrow, with plain knitting beside them; ribbing, cables and fringe go on and on
  const zone = new Uint8Array(N), gap = 11 * z8, wide = 58 * z8, look = 95 * z8;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (C[i] < T) continue; const [c, s] = turn[dir[i]], end = [0, 0], clear = [0, 0]; for (const k of [0, 1]) { const g = k ? 1 : -1; let last = 0, quiet = 0, n = 0;
      for (let l = 2; l < look; l += 2) { const X = Math.round(x - s * l * g), Y = Math.round(y + c * l * g), j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || !on[j]) break; const hit = C[j] > T * 0.7 && like(dir[j], dir[i]); if (hit && l - last <= gap) last = l; else if (l - last > gap) { n++; if (!hit) quiet++; if (n > 9) break; } } end[k] = last; clear[k] = n ? quiet / n : -1; }
    if (end[0] + end[1] < wide && (clear[0] > 0.7 || clear[1] > 0.7)) zone[i] = sign[i] > 0 ? 1 : 2; }
  // follow each line by itself, dark and light apart
  const ahead = Math.round(9 * z8), follow = (may, seeds, done) => { const id = new Int32Array(N).fill(-1); let n = 0;
    for (let s = 0; s < N; s++) { if (!seeds[s] || id[s] >= 0 || !may(s)) continue; const st = [s], px = []; id[s] = n;
      while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0, [c, sn] = turn[dir[i]]; px.push(i);
        for (let l = -ahead; l <= ahead; l++) for (const e of [-1, 0, 1]) { const X = Math.round(x + c * l - sn * e), Y = Math.round(y + sn * l + c * e), j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || id[j] >= 0 || sign[j] !== sign[i] || !may(j)) continue; const q = Math.abs(dir[j] - dir[i]); if (Math.min(q, DIRS - q) > 1) continue; id[j] = n; st.push(j); } }
      n++; done(px); } };
  const bands = [], span = (px) => { let x0 = W, x1 = 0, y0 = H, y1 = 0; for (const i of px) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [Math.hypot(x1 - x0, y1 - y0) / z8, x0, y0]; };
  // how light the line is there, and how much lighter than the plain knitting beside it (0 = left, 1 = right)
  const some = []; for (let i = 0; i < N; i += 11) if (on[i]) some.push(v[i]); some.sort((p, q) => p - q); const usual = some[some.length >> 1];
  const lightness = (i) => { const x = i % W, y = (i / W) | 0, [c, s] = turn[dir[i]]; let t = 0, n = 0; for (let l = -12; l <= 12; l += 3) { const X = Math.round(x + c * l * z8), Y = Math.round(y + s * l * z8), j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && on[j]) { t += v[j]; n++; } } t /= n || 1;
    return [t, ...[-1, 1].map((g) => { let top = -1; for (const l of [28, 34, 40, 46]) { const X = Math.round(x - s * l * g * z8), Y = Math.round(y + c * l * g * z8), j = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && on[j]) top = Math.max(top, v[j]); } return top < 0 ? null : top < usual - 0.9 ? 0 : t - top; /* 0: next to trousers and deep shadow between the fringe */ })]; };
  const id = new Int32Array(N).fill(-1);
  follow((i) => C[i] >= T * 0.7, zone.map((t) => (t === 1 ? 1 : 0)), (px) => {
    const [long, x, y] = span(px); let light = 0, pure = 0; const side = [0, 0], n = [0, 0]; for (const i of px) { if (zone[i]) pure++; const [t, a, b] = lightness(i); light += t; if (a !== null) { side[0] += a; n[0]++; } if (b !== null) { side[1] += b; n[1]++; } }
    const lone = side.map((t, k) => (n[k] > px.length * 0.3 ? t / n[k] : 9)); bands.push({ px, long, x, y, pure: pure / px.length, light: light / px.length, lone: Math.min(...lone) > 8 ? 0 : Math.min(...lone) }); });
  // the clearest lines tell how light this yarn is; then every line of the same yarn is taken
  const sure = bands.filter((b) => b.long > 85 && b.pure > 0.6 && b.lone > 0.35).sort((p, q) => p.light - q.light), all = sure.reduce((p, b) => p + b.px.length, 0); let ref = 0, t = 0; for (const b of sure) if ((t += b.px.length) > all / 2) { ref = b.light; break; }
  const ok = []; if (ref) { const pass = new Uint8Array(N), soft = new Uint8Array(N); for (let i = 0; i < N; i++) if (sign[i] > 0 && C[i] > T * 0.6) { const [t, a, b] = lightness(i); if ((t > ref - 1.3 && Math.min(a ?? b ?? -1, b ?? a ?? -1) > 0.35) || (t > ref - 0.45 && Math.max(a ?? -1, b ?? -1) > 0.35)) pass[i] = 1; if (Math.max(a ?? -1, b ?? -1) > 0.2) soft[i] = 1; }
    for (const b of bands) if (b.long > 85 && b.pure > 0.6) { let n = 0; for (const i of b.px) n += pass[i]; if (n > b.px.length * 0.4) for (const i of b.px) if (soft[i]) pass[i] = 1; } // a line that fades in the shade
    follow((i) => pass[i], zone, (px) => { let n = 0; for (const i of px) if (zone[i]) n++; if (span(px)[0] > 62 && n > px.length * 0.55) { const g = 25 * z8, cell = (i) => Math.floor((i % W) / g) * 1000 + Math.floor(i / W / g), part = new Map(); for (const i of px) { const c = part.get(cell(i)) || [0, 0, 0]; c[0]++; if (zone[i]) c[1]++; c[2] += v[i]; part.set(cell(i), c); } px = px.filter((i) => { const [a, b, c] = part.get(cell(i)); return b > a * 0.6 || c / a > ref; }); // where a line runs on into the fringe
      ok.push(px); for (const i of px) id[i] = 1; } }); }
  return { v, best: C, T, zone, sign, dir, on, d, W, H, z8, z, id, bands, ok, ref };
}

// Gives the light stitches of the stripes one new area and the dark lines between them another. Returns how many areas were added.
export function stripes(seg, L = lines(seg)) {
  const { W, H, z8, z, dir } = L, W0 = seg.orig.width, H0 = seg.orig.height, reach = 27 * z8, near = new Map(), ok = L.ok; if (!ok.length) return 0;
  // walk out from the lines, so every pixel knows the nearest one
  const from = new Int32Array(W * H).fill(-1), q = []; for (const px of ok) for (const i of px) if (!(L.skip?.[i] > 0.12)) { from[i] = i; q.push(i); }
  for (let n = 0; n < q.length; n++) { const i = q[n], s = from[i], x = i % W, y = (i / W) | 0, sx = s % W, sy = (s / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || from[j] >= 0 || !L.on[j] || Math.hypot(X - sx, Y - sy) > reach) continue; from[j] = s; q.push(j); } }
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) { const s = from[Math.min(H - 1, Math.floor(y * z)) * W + Math.min(W - 1, Math.floor(x * z))]; if (s < 0 || seg.alpha[y * W0 + x] < 200) continue; const t = dir[s] * Math.PI / DIRS; near.set(y * W0 + x, [0, Math.cos(t), Math.sin(t)]); }
  const main = biggest(seg); for (const i of near.keys()) seg.labels[i] = main; // the lines are told apart from the start here
  const K = seg.means.length, light = pick(seg, near, K, false, 14);
  // dark lines count only between light ones
  const zz = Math.max(W0, H0) / 800, mark = (px, py, u, v) => { let n = 0, m = 0; for (let l = -10; l <= 10; l += 2) { const X = Math.round(px + u * l * zz), Y = Math.round(py + v * l * zz); if (X < 0 || Y < 0 || X >= W0 || Y >= H0) continue; m++; if (seg.labels[Y * W0 + X] === K) n++; } return m ? n / m : 0; };
  for (const [i, [, u, v]] of near) { const x = i % W0, y = (i / W0) | 0; let hit = 0; for (const g of [-1, 1]) for (let l = 3; l <= 15; l += 2) if (mark(x - v * l * g * zz, y + u * l * g * zz, u, v) > 0.3) { hit++; break; } if (hit < 2) near.delete(i); }
  return [light, pick(seg, near, K + 1, true, 60)];
}
const biggest = (seg) => { const n = seg.means.map(() => 0); for (let i = 0; i < seg.labels.length; i++) if (seg.labels[i] < n.length) n[seg.labels[i]]++; return n.indexOf(Math.max(...n)); };

// A sleeve that sticks out from under a poncho, or trousers seen below the fringe: solid patches at the edge that are much
// lighter or darker than the garment, with a clear border. They become areas of their own. Returns how many were added.
export function others(seg, L) {
  const { W, H, z8, z, on } = L, N = W * H, W0 = seg.orig.width, H0 = seg.orig.height, main = biggest(seg), s = boxMean(L.v, W, H, Math.round(5 * z8)), own = new Uint8Array(N); let size = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (on[i]) { size++; if (seg.labels[Math.floor(y / z) * W0 + Math.floor(x / z)] === main) own[i] = 1; } }
  const vals = []; for (let i = 0; i < N; i += 7) if (own[i]) vals.push(s[i]); if (vals.length < 200) return 0; vals.sort((p, q) => p - q); const mid = vals[vals.length >> 1], out = [[], []];
  for (const k of [0, 1]) { const like = (i) => own[i] && (k ? s[i] < mid - 1.35 : s[i] > mid + 1.3), seen = new Uint8Array(N);
    for (let a = 0; a < N; a++) { if (seen[a] || !like(a)) continue; const st = [a], px = []; let rim = 0, edge = 0, clear = 0, deep = 0; seen[a] = 1;
      while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; px.push(i); for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + p, Y = y + q, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || !on[j]) { rim++; continue; } if (like(j)) { if (!seen[j]) { seen[j] = 1; st.push(j); } continue; }
            edge++; const at = (l) => { const u = Math.min(W - 1, Math.max(0, Math.round(x + p * l * z8))), w = Math.min(H - 1, Math.max(0, Math.round(y + q * l * z8))); return L.v[w * W + u]; }; if (Math.abs((at(-6) + at(-8) + at(-10)) - (at(6) + at(8) + at(10))) / 3 > 0.9) clear++; } }
      for (const i of px) { const x = i % W, y = (i / W) | 0, g = Math.round(9 * z8); if (x >= g && y >= g && x < W - g && y < H - g && like(i - g) && like(i + g) && like(i - g * W) && like(i + g * W)) deep++; }
      if (px.length > size * 0.008 && px.length < size * 0.3 && rim > 25 * z8 && deep > px.length * 0.25 && (clear > edge * 0.4 || (!k && deep > px.length * 0.45 && px.length > size * 0.02))) out[k].push(px); } }
  { const near = new Float32Array(N); for (const px of out[1]) for (const i of px) near[i] = 1; L.skip = boxMean(near, W, H, Math.round(9 * z8)); } // fringe hanging over trousers looks like stripes
  let n = 0; for (const list of out) if (list.length) { const to = seg.means.length; seg.means.push([128, 128, 128]); seg.palette.push('#808080'); n++; const m = new Uint8Array(N), g = Math.round(6 * z8); for (const px of list) for (const i of px) for (let a = -g; a <= g; a++) for (const j of [i + a, i + a * W]) if (own[j]) m[j] = 1;
    for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) if (m[Math.min(H - 1, Math.floor(y * z)) * W + Math.min(W - 1, Math.floor(x * z))]) seg.labels[y * W0 + x] = seg.labels[y * W0 + x] === main ? to : seg.labels[y * W0 + x]; }
  return n;
}

// Everything at once, for a photo that was just opened. Only clear stripes count: light lines with dark ones between them.
export function tidy(seg) {
  const L = lines(seg); if (!L.ok.length) return false;
  const keep = { labels: seg.labels.slice(), means: seg.means.slice(), palette: seg.palette.slice() }; let all = 0; for (const a of seg.alpha) if (a > 127) all++;
  others(seg, L); const K = seg.means.length, got = stripes(seg, L);
  if (!got || got[1] < all * 0.015 || got[1] < got[0] * 0.22) { Object.assign(seg, keep); seg.relief = seg.hue = null; return false; }
  { // thin rims and specks of other colors belong to the main yarn
    const W = seg.orig.width, H = seg.orig.height, main = biggest(seg), e = Math.round(Math.max(W, H) / 130);
    for (let k = 0; k < K; k++) { if (k === main) continue; const own = Float32Array.from(seg.labels, (l, i) => (l === k && seg.alpha[i] ? 1 : 0)), core = boxMean(own, W, H, e).map((v) => (v > 0.97 ? 1 : 0)), wide = boxMean(core, W, H, e * 2 + 2); for (let i = 0; i < own.length; i++) if (own[i] && !(wide[i] > 0)) seg.labels[i] = main;
      // loose patches that look more like the main yarn than like the large piece of this one, such as light on the fluff
      const d = seg.orig.data, lit = (i) => Math.sqrt(0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]), seen = new Uint8Array(W * H), parts = []; for (let s = 0; s < seen.length; s++) if (seg.labels[s] === k && seg.alpha[s] && !seen[s]) { const st = [s], px = []; let sum = 0; seen[s] = 1; while (st.length) { const i = st.pop(), x = i % W; px.push(i); sum += lit(i); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < seen.length && !seen[j] && seg.labels[j] === k && seg.alpha[j]) { seen[j] = 1; st.push(j); } } parts.push([px, sum / px.length]); }
      if (parts.length < 2) continue; parts.sort((p, q) => q[0].length - p[0].length); let m = 0, c = 0; for (let i = 0; i < seen.length; i += 5) if (seg.labels[i] === main && seg.alpha[i] > 127) { m += lit(i); c++; } m /= c || 1;
      for (const [px, v] of parts.slice(1)) if (px.length < parts[0][0].length * 0.35 && Math.abs(v - m) < Math.abs(v - parts[0][1])) for (const i of px) seg.labels[i] = main; } }
  seg.means.push([128, 128, 128], [128, 128, 128]); seg.palette.push('#808080', '#808080');
  // main yarn, light lines, dark lines, then the rest; areas that are nearly gone go back to the main yarn
  const n = seg.means.map(() => 0); for (let i = 0; i < seg.labels.length; i++) if (seg.alpha[i] > 127) n[seg.labels[i]]++;
  const main = n.slice(0, K).indexOf(Math.max(...n.slice(0, K))), order = [main, K, K + 1, ...n.map((_, k) => k).filter((k) => k !== main && k < K && n[k] > all * 0.012)], to = n.map((_, k) => Math.max(0, order.indexOf(k)));
  for (let i = 0; i < seg.labels.length; i++) if (seg.labels[i] !== 255) seg.labels[i] = to[seg.labels[i]];
  seg.means = order.map((k) => seg.means[k]); seg.palette = order.map((k) => seg.palette[k]); seg.names = ['Main', 'Stripes', 'Between'].concat(order.slice(3).map(() => null)); seg.ask = null;
  return true;
}
