// Gets a label photo ready for reading: finds the printed paper, straightens it and evens out the light.

// Sliding maximum or minimum over (2r+1) pixels in both directions.
function extreme(a, W, H, r, max) {
  const run = (src, n, m, at) => { // van Herk: constant work per pixel
    const k = 2 * r + 1, out = new Uint8Array(src.length), f = new Uint8Array(n + 2 * r), g = new Uint8Array(n + 2 * r), v = new Uint8Array(n + 2 * r), best = max ? Math.max : Math.min;
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < v.length; i++) v[i] = src[at(Math.max(0, Math.min(n - 1, i - r)), j)];
      for (let i = 0; i < v.length; i++) f[i] = i % k ? best(f[i - 1], v[i]) : v[i];
      for (let i = v.length - 1; i >= 0; i--) g[i] = i === v.length - 1 || (i + 1) % k === 0 ? v[i] : best(g[i + 1], v[i]);
      for (let i = 0; i < n; i++) out[at(i, j)] = best(g[i], f[i + 2 * r]);
    }
    return out;
  };
  return run(run(a, W, H, (i, j) => j * W + i), H, W, (i, j) => i * W + j);
}
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const ctx = (c) => c.getContext('2d', { willReadFrequently: true });
function gray(c) { const d = ctx(c).getImageData(0, 0, c.width, c.height).data, g = new Uint8Array(c.width * c.height); for (let i = 0; i < g.length; i++) g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; return g; }
// Ink on paper: how dark each pixel is compared with the paper right around it (255 = clean paper).
function even(g, W, H, r) { const paper = extreme(extreme(g, W, H, r, true), W, H, r, false), o = new Uint8Array(g.length); for (let i = 0; i < g.length; i++) o[i] = Math.min(255, (g[i] / Math.max(12, paper[i])) * 255); return { o, paper }; }

// Letters: small dark shapes on paper that is brighter than most of the photo.
function letters(g, W, H) {
  const { o, paper } = even(g, W, H, 9), hist = new Float64Array(256); for (const v of paper) hist[v]++;
  let sum = 0, all = 0; for (let i = 0; i < 256; i++) all += i * hist[i];
  let wb = 0, cut = 0, best = -1; for (let i = 0; i < 256; i++) { wb += hist[i]; sum += i * hist[i]; const wf = paper.length - wb; if (!wb || !wf) continue; const q = wb * wf * (sum / wb - (all - sum) / wf) ** 2; if (q > best) { best = q; cut = i; } }
  const ink = new Uint8Array(W * H); for (let i = 0; i < ink.length; i++) ink[i] = o[i] < 190 && paper[i] > cut * 0.9 ? 1 : 0;
  const out = [];
  for (let s = 0; s < ink.length; s++) if (ink[s] === 1) {
    const st = [s]; ink[s] = 2; let n = 0, deep = 255, x0 = W, x1 = 0, y0 = H, y1 = 0;
    while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; n++; if (o[i] < deep) deep = o[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * W + X; if (X >= 0 && X < W && Y >= 0 && Y < H && ink[j] === 1) { ink[j] = 2; st.push(j); } } }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, big = Math.max(w, h); if (big >= 5 && big <= 60 && n >= 7 && n < w * h * 0.85 && deep < 150) out.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, big, lit: paper[s], ink: (paper[s] * (255 - deep)) / 255 });
  }
  return { list: out, paper };
}
// The densest group of letters, allowing for the empty space between blocks of text.
function group(list, reach) {
  const cell = new Map(), key = (x, y) => x * 9973 + y; list.forEach((p, i) => { const k = key((p.x / reach) | 0, (p.y / reach) | 0); (cell.get(k) || cell.set(k, []).get(k)).push(i); });
  const seen = new Uint8Array(list.length); let best = [], top = 0;
  for (let s = 0; s < list.length; s++) if (!seen[s]) {
    const st = [s], g = []; seen[s] = 1;
    while (st.length) { const i = st.pop(), p = list[i]; g.push(p); const cx = (p.x / reach) | 0, cy = (p.y / reach) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of cell.get(key(cx + a, cy + b)) || []) if (!seen[j] && Math.hypot(list[j].x - p.x, list[j].y - p.y) < reach) { seen[j] = 1; st.push(j); } }
    const sum = g.reduce((t, p) => t + p.ink ** 2, 0); if (sum > top) { top = sum; best = g; } // strong print beats wood grain and knitted fabric
  }
  return best;
}
// The sheet the letters are printed on: everything about as bright as the paper behind them, in one piece.
function sheet(pts, paper, W, H) {
  const lit = pts.map((p) => p.lit).sort((a, b) => a - b)[pts.length >> 1], on = new Uint8Array(W * H), st = [];
  for (const p of pts) { const i = Math.round(p.y) * W + Math.round(p.x); if (!on[i] && paper[i] > lit * 0.55) { on[i] = 1; st.push(i); } }
  while (st.length) { const i = st.pop(), x = i % W; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < on.length && !on[j] && paper[j] > lit * 0.55) { on[j] = 1; st.push(j); } }
  return on;
}
// The tilt that lines the letters up in the sharpest rows, between -45 and 45 degrees.
function tilt(pts) {
  let best = 0, top = -1;
  const score = (deg) => { const a = (deg * Math.PI) / 180, sharp = (f) => { const rows = new Map(); for (const p of pts) { const k = Math.round(f(p) / 3); rows.set(k, (rows.get(k) || 0) + 1); } let s = 0; for (const v of rows.values()) s += v * v; return s; };
    // letters stand on a shared line; on a sideways photo that line is a column
    return Math.max(sharp((p) => p.y * Math.cos(a) - p.x * Math.sin(a)), 0.75 * sharp((p) => p.x * Math.cos(a) + p.y * Math.sin(a))); };
  for (let d = -45; d <= 45; d += 1) { const s = score(d); if (s > top) { top = s; best = d; } }
  const mid = best; for (let d = mid - 1; d <= mid + 1; d += 0.25) { const s = score(d); if (s > top) { top = s; best = d; } }
  return best;
}

// Returns { page(turn) } that draws the straightened, evened-out label, or null when no text was found.
export function flatten(img) {
  const s = Math.min(1, 1500 / Math.max(img.width, img.height)), c = canvasOf(img.width * s, img.height * s); ctx(c).drawImage(img, 0, 0, c.width, c.height);
  const W = c.width, H = c.height, found = letters(gray(c), W, H), core = group(found.list, 80); if (core.length < 12) return null;
  const on = sheet(core, found.paper, W, H), pts = group(found.list.filter((p) => on[Math.round(p.y) * W + Math.round(p.x)]), 170); if (pts.length < 12) return null;
  const mask = canvasOf(W, H), mi = ctx(mask).createImageData(W, H); for (let i = 0; i < on.length; i++) mi.data[i * 4 + 3] = on[i] ? 255 : 0; ctx(mask).putImageData(mi, 0, 0);
  const deg = tilt(pts), a = (deg * Math.PI) / 180, U = pts.map((p) => p.x * Math.cos(a) + p.y * Math.sin(a)), V = pts.map((p) => p.y * Math.cos(a) - p.x * Math.sin(a)), at = (l, q) => l.slice().sort((x, y) => x - y)[Math.floor((l.length - 1) * q)];
  const pad = 70, u0 = at(U, 0.004) - pad, u1 = at(U, 0.996) + pad, v0 = at(V, 0.004) - pad, v1 = at(V, 0.996) + pad, size = at(pts.map((p) => p.big), 0.5);
  return {
    scale: (letter) => Math.min(4, letter / size, 3000 / Math.max(u1 - u0, v1 - v0)),
    deg, box: [u0, v0, u1, v1], size,
    page(turn = 0, letter = 30, plain = false) {
      const k = this.scale(letter), w = (u1 - u0) * k, h = (v1 - v0) * k, o = turn % 180 ? canvasOf(h, w) : canvasOf(w, h), x = ctx(o);
      x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height);
      x.translate(o.width / 2, o.height / 2); x.rotate((turn * Math.PI) / 180); x.scale(k, k); x.translate(-(u0 + u1) / 2, -(v0 + v1) / 2); x.rotate(-a); x.scale(s, s); x.drawImage(img, 0, 0);
      if (plain) return o;
      const m = canvasOf(o.width, o.height), y = ctx(m); y.setTransform(x.getTransform()); y.drawImage(mask, 0, 0, img.width, img.height); const keep = y.getImageData(0, 0, m.width, m.height).data;
      const e = even(gray(o), o.width, o.height, Math.round(size * k * 0.7)).o, im = x.createImageData(o.width, o.height);
      for (let i = 0; i < e.length; i++) { const v = keep[i * 4 + 3] < 128 ? 255 : Math.max(0, Math.min(255, (e[i] - 95) * 1.9)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
      x.putImageData(im, 0, 0); return o;
    },
  };
}
