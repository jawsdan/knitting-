// Small motifs in a photo, such as dots of a few stitches or thin flowers. They are too small to stand out when the whole
// photo is sorted by color, so here every spot is compared with the plain knitting right around it: that also removes light
// and shadow. Works on the full-size areas. Returns { k, isNew, n } when something was found, or null.
import { boxMean, features } from './photo.js';

export function motifs(seg, info = {}) {
  const W = seg.orig.width, H = seg.orig.height, N = W * H, K = seg.means.length, count = seg.means.map(() => 0), z = Math.max(W, H) / 1200, d = seg.orig.data; let all = 0;
  for (let i = 0; i < N; i++) if (seg.alpha[i] > 200 && seg.labels[i] < K) { count[seg.labels[i]]++; all++; }
  const main = count.indexOf(Math.max(...count)); if (count[main] < N * 0.02) return null;
  const br = Math.max(1, Math.round(z)), soft = new Uint8ClampedArray(N * 4); for (let c = 0; c < 3; c++) { const a = new Float32Array(N); for (let i = 0; i < N; i++) a[i] = d[i * 4 + c]; const m = boxMean(a, W, H, br); for (let i = 0; i < N; i++) soft[i * 4 + c] = m[i]; }
  const f = features(soft, N), cloth = boxMean(Float32Array.from(seg.alpha, (v) => (v > 200 ? 1 : 0)), W, H, Math.round(5 * z)), mine = new Uint8Array(N); for (let i = 0; i < N; i++) if (seg.labels[i] === main && cloth[i] > 0.999) mine[i] = 1;
  const R = Math.round(17 * z), res = [0, 1, 2].map(() => new Float32Array(N)), plain = Float32Array.from(mine); // how each spot differs from the plain knitting around it
  for (let it = 0; it < 3; it++) { const w = boxMean(plain, W, H, R), m = [0, 1, 2].map((c) => boxMean(plain.map((p, i) => p * f[i * 3 + c]), W, H, R)); let s = 0, n = 0;
    for (let i = 0; i < N; i++) if (mine[i] && w[i] > 0.05) for (let c = 0; c < 3; c++) res[c][i] = f[i * 3 + c] - m[c][i] / w[i]; for (let i = 0; i < N; i += 5) if (plain[i]) { s += Math.hypot(res[0][i], res[1][i], res[2][i]); n++; } const lim = Math.max(3, (s / n) * 1.9); for (let i = 0; i < N; i++) plain[i] = mine[i] && Math.hypot(res[0][i], res[1][i], res[2][i]) < lim ? 1 : 0; info.lim = lim; }
  const hue = [0, 0]; let hn = 0; for (let i = 0; i < N; i += 7) if (plain[i]) { hue[0] += f[i * 3 + 1]; hue[1] += f[i * 3 + 2]; hn++; } const strong = Math.hypot(hue[0], hue[1]) / (hn || 1); let best = null; info.strong = strong;
  for (const side of [1, -1]) {
    // The direction of the difference: from the spots that differ most, then from all that agree with them.
    const far = []; for (let i = 0; i < N; i += 2) if (mine[i] && res[0][i] * side > 2) far.push(i); if (far.length < 200) continue; const size = (i) => Math.hypot(res[0][i], res[1][i], res[2][i]); far.sort((a, b) => size(b) - size(a));
    let u = [0, 1, 2].map((c) => { const t = far.slice(Math.floor(far.length * 0.002), Math.max(40, Math.floor(all * 0.004))); return t.reduce((s, i) => s + res[c][i], 0) / t.length; }), len = 0, t = new Float32Array(N);
    for (let it = 0; it < 4; it++) { len = Math.hypot(...u); const g = [0, 0, 0, 0]; for (let i = 0; i < N; i++) if (mine[i]) { t[i] = (res[0][i] * u[0] + res[1][i] * u[1] + res[2][i] * u[2]) / (len * len); if (t[i] > 0.68 && t[i] < 1.7) { g[3]++; for (let c = 0; c < 3; c++) g[c] += res[c][i]; } } if (g[3] < 50) break; u = u.map((_, c) => g[c] / g[3]); }
    len = Math.hypot(...u); const turn = Math.hypot(u[1], u[2]), I = info[side > 0 ? 'light' : 'dark'] = { u: u.map((x) => +x.toFixed(1)).join(','), len }; if (side > 0 ? !(u[0] > 7 && len > info.lim * 3 && (turn > 4.5 || u[0] > 13)) : !(u[0] < -22 && len > info.lim * 4.5)) continue; // the shine and the gaps of plain stitches differ less
    // Whole spots: those that reach far enough, and as far out as halfway.
    const seen = new Uint8Array(N), found = []; let area = 0, clear = 0, rim = 0;
    for (let s = 0; s < N; s++) { if (seen[s] || !mine[s] || t[s] < 0.48) continue; const st = [s], px = []; let top = 0, core = 0; seen[s] = 1; while (st.length) { const i = st.pop(); px.push(i); if (t[i] > top) top = t[i]; if (t[i] > 0.7) core++; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && mine[j] && !seen[j] && t[j] >= 0.48) { seen[j] = 1; st.push(j); } } let tint = 1; if (turn > 4.5 && side > 0) { tint = 0; for (const i of px) tint += (res[1][i] * u[1] + res[2][i] * u[2]) / (turn * turn); tint /= px.length; } // a bright fold is lighter, but has the same color
      if (tint > (px.length > 500 * z * z ? 0.72 : 0.42) && top > 0.78 && px.length > 9 * z * z && core > px.length * 0.18) { found.push(px); area += px.length; clear += core; } }
    let mid = 0, body = 0; for (let i = 0; i < N; i++) if (mine[i]) { body++; if (t[i] > 0.32 && t[i] < 0.6) mid++; if (t[i] >= 0.6) rim++; } Object.assign(I, { spots: found.length, area: area / all, mid: mid / area, clear: clear / area });
    if (found.length >= 100 && area > all * 0.006 && area < all * 0.4 && (!best || area * len > best.area * best.len)) best = { found, area, len, u, t };
  }
  if (!best) return null;
  const mean = [0, 0, 0]; let n = 0; for (const px of best.found) for (const i of px) if (best.t[i] > 0.75) { n++; for (let c = 0; c < 3; c++) mean[c] += f[i * 3 + c]; } for (let c = 0; c < 3; c++) mean[c] /= n;
  // Is it a yarn that already has an area?
  const cent = seg.means.map(() => [0, 0, 0, 0]); for (let i = 0; i < N; i += 3) if (cloth[i] > 0.999 && seg.labels[i] < K) { const c = cent[seg.labels[i]]; for (let a = 0; a < 3; a++) c[a] += f[i * 3 + a]; c[3]++; } cent.forEach((c) => { for (let a = 0; a < 3; a++) c[a] /= c[3] || 1; });
  let k = K, bd = best.len * 0.62; cent.forEach((c, a) => { if (a === main || !c[3]) return; const q = Math.hypot(mean[0] - c[0], mean[1] - c[1], mean[2] - c[2]); if (q < bd) { bd = q; k = a; } }); info.to = k; info.mean = mean.map((x) => Math.round(x)).join(',');
  for (const px of best.found) for (const i of px) seg.labels[i] = k;
  if (k === K) { seg.means.push([128, 128, 128]); seg.palette.push('#808080'); // what lay in another small area but is this yarn
    const off = (i, c) => Math.hypot(f[i * 3] - c[0], f[i * 3 + 1] - c[1], f[i * 3 + 2] - c[2]);
    for (let i = 0; i < N; i++) if (seg.labels[i] < K && seg.labels[i] !== main && off(i, mean) < off(i, cent[seg.labels[i]])) seg.labels[i] = K;
    if (best.u[0] > 0 && Math.hypot(best.u[1], best.u[2]) > 4.5) { // and larger parts, such as an edging, that could not be compared with anything around them
      const c0 = cent[main], v = [mean[1] - c0[1], mean[2] - c0[2]], l2 = v[0] ** 2 + v[1] ** 2, tint = new Float32Array(N); for (let i = 0; i < N; i++) if (seg.alpha[i] > 127) tint[i] = Math.max(-1, Math.min(1.5, ((f[i * 3 + 1] - c0[1]) * v[0] + (f[i * 3 + 2] - c0[2]) * v[1]) / l2)) * (f[i * 3] > c0[0] - 2 ? 1 : 0.3);
      const r = Math.round(7 * z), a = boxMean(tint, W, H, r), l = boxMean(Float32Array.from(tint, (x, i) => (seg.alpha[i] > 127 ? (f[i * 3] - c0[0]) / best.u[0] : 0)), W, H, r), b = boxMean(Float32Array.from(seg.alpha, (x) => (x > 127 ? 1 : 0)), W, H, r), like = (i) => seg.labels[i] === main && seg.alpha[i] > 0 && a[i] > 0.62 * b[i] && l[i] > 0.35 * b[i], seen = new Uint8Array(N);
      for (let s = 0; s < N; s++) { if (seen[s] || !like(s)) continue; const st = [s], px = []; seen[s] = 1; while (st.length) { const i = st.pop(); px.push(i); for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && like(j)) { seen[j] = 1; st.push(j); } } if (px.length > all * 0.004) for (const i of px) seg.labels[i] = K; } }
    { const seen = new Uint8Array(N); for (let s = 0; s < N; s++) { const l = seg.labels[s]; if (seen[s] || l >= K || l === main) continue; const st = [s], px = []; let rim = 0, by = 0; seen[s] = 1; while (st.length) { const i = st.pop(); px.push(i); for (const j of [i - 1, i + 1, i - W, i + W]) { if (j < 0 || j >= N) continue; if (seg.labels[j] === l) { if (!seen[j]) { seen[j] = 1; st.push(j); } } else { rim++; if (seg.labels[j] === K) by++; } } } if (px.length < all * 0.02 && by > rim * 0.35) for (const i of px) seg.labels[i] = K; } } // islands in the new yarn
    // a hanger: a small area of another color above the garment
    let y0 = H, y1 = 0; const ys = seg.means.map(() => []); for (let i = 0; i < N; i += 3) if (seg.alpha[i] > 127 && seg.labels[i] <= K) { const y = (i / W) | 0; ys[seg.labels[i]].push(y); if (seg.labels[i] === main) { if (y < y0) y0 = y; if (y > y1) y1 = y; } }
    const top = ys[main][Math.floor(ys[main].length * 0.02)]; ys.forEach((a, l) => { if (l === main || l === K || !a.length || a.length * 3 > all * 0.1) return; if (a[Math.floor(a.length * 0.9)] < top + (y1 - y0) * 0.05) for (let i = 0; i < N; i++) if (seg.labels[i] === l) { seg.alpha[i] = 0; seg.labels[i] = 255; } }); }
  return { k, isNew: k === K, n: best.found.length };
}

// Runs it on a photo that was just opened, and gives areas without anything in them back. Returns true when areas changed.
export function small(seg) {
  const got = motifs(seg); if (!got) return false;
  const n = seg.means.map(() => 0); let all = 0; for (let i = 0; i < seg.labels.length; i++) if (seg.alpha[i] > 127 && seg.labels[i] < n.length) { n[seg.labels[i]]++; all++; }
  const order = n.map((_, k) => k).filter((k) => n[k] > all * 0.004).sort((a, b) => n[b] - n[a]), to = n.map((_, k) => Math.max(0, order.indexOf(k))); for (let i = 0; i < seg.labels.length; i++) if (seg.labels[i] < n.length) seg.labels[i] = to[seg.labels[i]];
  seg.means = order.map((k) => seg.means[k]); seg.palette = order.map((k) => seg.palette[k]); seg.ask = null; return true;
}
