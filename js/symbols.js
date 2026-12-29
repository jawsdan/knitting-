// Recognises the standard care symbols (tub, triangle, square, iron, circle) by the shape of their outline.

// Connected ink with its box and its own pixels.
function shapes(px, W, H, min, max) {
  const lab = new Int32Array(W * H), out = []; let id = 0;
  for (let s = 0; s < lab.length; s++) if (!lab[s] && px[s * 4] < 150) {
    const st = [s]; lab[s] = ++id; let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy, j = Y * W + X; if (X >= 0 && X < W && Y >= 0 && Y < H && !lab[j] && px[j * 4] < 150) { lab[j] = id; st.push(j); } } }
    if (n >= 4 && x1 - x0 < max * 2.4 && y1 - y0 < max) out.push({ id, n, x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, cy: (y0 + y1) / 2 });
  }
  const read = (c) => { // tests inside the symbol's own box, all in 0…1
    const tol = Math.max(1, Math.round(Math.min(c.w, c.h) * 0.055)), hit = (u, v) => { const X = Math.round(c.x0 + u * (c.w - 1)), Y = Math.round(c.y0 + v * (c.h - 1)); for (let b = -tol; b <= tol; b++) for (let a = -tol; a <= tol; a++) if (X + a >= 0 && X + a < W && Y + b >= 0 && Y + b < H && lab[(Y + b) * W + X + a] === c.id) return 1; return 0; };
    const line = (u0, v0, u1, v1) => { let k = 0; for (let i = 0; i <= 24; i++) k += hit(u0 + ((u1 - u0) * i) / 24, v0 + ((v1 - v0) * i) / 24); return k / 25; };
    const ring = (r) => { let k = 0; for (let i = 0; i < 36; i++) k += hit(0.5 + r * Math.cos((i * Math.PI) / 18), 0.5 + r * Math.sin((i * Math.PI) / 18)); return k / 36; };
    const L = [], R = []; for (let i = 0; i < 10; i++) { const y = Math.round(c.y0 + ((i + 0.5) / 10) * (c.h - 1)); let a = c.x0, b = c.x1; while (a < c.x1 && lab[y * W + a] !== c.id) a++; while (b > c.x0 && lab[y * W + b] !== c.id) b--; L.push((a - c.x0) / c.w); R.push((c.x1 - b) / c.w); }
    return { hit, line, ring, L, R };
  };
  return { all: out, read, big: out.filter((c) => c.h >= min && c.w >= min * 0.8) };
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;

function kind(c, t) {
  const ar = c.w / c.h, base = t.line(0.14, 1, 0.86, 1), diag = Math.min(t.line(0.1, 0.1, 0.9, 0.9), t.line(0.1, 0.9, 0.9, 0.1)), top = t.line(0.1, 0, 0.9, 0);
  if (ar > 0.8 && ar < 1.25 && t.ring(0.5) > 0.9 && Math.min(t.L[0], t.R[0], t.L[9], t.R[9]) > 0.15 && Math.max(t.L[4], t.R[4]) < 0.08) return { k: 'clean', x: diag > 0.85 };
  if (ar > 0.75 && ar < 1.6 && Math.max(base, t.line(0.2, 0.94, 0.8, 0.94), t.line(0.2, 0.88, 0.8, 0.88)) > 0.85 && Math.min(t.line(0.08, 0.95, 0.47, 0.06), t.line(0.92, 0.95, 0.53, 0.06)) > 0.8 && !(t.L[0] < 0.05 && t.R[0] < 0.05 && top > 0.8)) {
    const arms = [0, 1, 2, 3].some((e) => { const side = 0.5 - (e + 0.5) / 20 - 0.13; return t.L[e] < side || t.R[e] < side; }); return { k: 'bleach', x: arms };
  }
  if (ar > 0.8 && ar < 1.25 && base > 0.9 && top > 0.9 && Math.max(...t.L, ...t.R) < 0.1) return { k: 'dry', x: diag > 0.85, ring: Math.max(t.ring(0.3), t.ring(0.36), t.ring(0.42), t.ring(0.46)), flat: t.line(0.25, 0.5, 0.75, 0.5) };
  if (base < 0.8 || ar < 1 || ar > 2.4) return null;
  const lo = [t.L[8], t.R[8]], hi = [mean(t.L.slice(0, 3)), mean(t.R.slice(0, 3))];
  if (lo[0] > hi[0] + 0.02 && lo[1] > hi[1] + 0.02 && lo[0] < 0.3 && lo[1] < 0.3) return { k: 'wash', x: diag > 0.85 };
  // a hand sticks up from the tub, so the top is narrow but the sides below still lean inwards
  if (t.L[0] + t.R[0] > 0.4 && t.L[2] + t.R[2] < 0.12 && lo[0] > t.L[2] + 0.02 && lo[1] > t.R[2] + 0.02) return { k: 'wash', x: false, hand: true };
  if (ar > 1.15 && lo[0] < 0.12 && lo[1] < 0.1 && hi[0] + hi[1] > 0.1) return { k: 'iron', x: diag > 0.8 };
  return null;
}

// canvas: the straightened label. digits(box) reads the temperature. Returns care fields, or null.
export async function careSymbols(canvas, letter, digits) {
  const W = canvas.width, H = canvas.height, px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, s = shapes(px, W, H, letter * 1.1, letter * 6);
  const known = s.big.map((c) => ({ ...c, t: kind(c, s.read(c)) })).filter((c) => c.t);
  // care symbols stand in a row and are about equally tall; a lone match is just a coincidence
  let row = [];
  for (const a of known) { const r = known.filter((b) => Math.abs(b.cy - a.cy) < a.h * 0.4 && b.h > a.h * 0.6 && b.h < a.h * 1.6).sort((p, q) => p.x0 - q.x0), near = r.filter((b, i) => (r[i - 1] && b.x0 - r[i - 1].x1 < a.h * 3) || (r[i + 1] && r[i + 1].x0 - b.x1 < a.h * 3)); if (new Set(near.map((b) => b.t.k)).size > new Set(row.map((b) => b.t.k)).size) row = near; }
  if (new Set(row.map((c) => c.t.k)).size < 3) return null;
  const out = {};
  for (const c of row) {
    const { k, x } = c.t, inside = s.all.filter((q) => q.id !== c.id && q.x0 >= c.x0 && q.x1 <= c.x1 && q.y0 >= c.y0 - c.h * 0.1 && q.y1 <= c.y1); if (out[k]) continue;
    if (k === 'bleach') { if (x) out.bleach = 'no'; else if (!inside.length) out.bleach = 'yes'; }
    if (k === 'clean') out.clean = x ? 'no' : 'yes';
    if (k === 'dry') { if (c.t.ring > 0.85 || inside.some((q) => q.w > c.w * 0.6 && q.h > c.h * 0.6)) out.dry = x ? 'line' : 'tumble'; else if (c.t.flat > 0.9 || inside.some((q) => q.w > c.w * 0.4 && q.h < c.h * 0.15 && Math.abs(q.cy - c.cy) < c.h * 0.15)) out.dry = 'flat'; }
    if (k === 'iron') { const dots = inside.filter((q) => q.h < c.h * 0.3 && q.w < c.w * 0.25 && q.h > c.h * 0.05 && q.cy > c.y0 + c.h * 0.45).length; if (x) out.iron = 'no'; else if (dots) out.iron = ['low', 'mid', 'high'][Math.min(3, dots) - 1]; }
    if (k === 'wash') {
      if (x) { out.wash = 'no'; continue; }
      const bars = s.all.filter((q) => q.w > c.w * 0.55 && q.h < c.h * 0.15 && q.y0 > c.y1 - c.h * 0.05 && q.y1 < c.y1 + c.h * 0.45 && q.x0 > c.x0 - c.w * 0.1 && q.x1 < c.x1 + c.w * 0.1).length;
      if (c.t.hand && !bars) { out.wash = 'hand'; continue; }
      const deg = await digits({ x: c.x0 + c.w * 0.12, y: c.y0 + c.h * 0.12, w: c.w * 0.76, h: c.h * 0.74 });
      if (!deg && bars) out.wash = 'wool'; // lines under the tub mean gentle
      else if (!deg && s.all.some((q) => q.id !== c.id && q.w > c.w * 0.2 && q.x0 > c.x0 && q.x1 < c.x1 + c.w * 0.3 && q.y0 < c.y0 && q.y1 > c.y0 + c.h * 0.25 && q.y1 < c.y1)) out.wash = 'hand'; // a hand reaching into the water
      if (deg) out.wash = bars && deg <= 40 ? 'wool' : 'w' + deg;
    }
  }
  return Object.keys(out).length ? out : null;
}
