// Color lab helpers: color ideas, touch-up of the areas in a photo, storing a photo with its areas, and share cards.
import { feelOf } from './feel.js';
import { recolor, soften } from './photo.js';
import { readLight, under } from './light.js';

// `choice`: nothing = the light read from the photo, 'off' = exactly the colors that were picked, or a light found by tapping something white.
export const setLight = (seg, choice) => { seg.light = choice === 'off' ? null : Array.isArray(choice) ? choice : (seg.auto ||= readLight(seg.orig)); };

// Our own color sets. The first color is meant for the largest area, the next ones stand out against it.
const SETS = [
  ['Oat and forest', '#efe3cd', '#3f5d4c', '#b5653a', '#2f2a26'], ['Midnight snow', '#1f2f4d', '#f4efe6', '#8fb3cf', '#c8a24a'], ['Rose hip', '#7a2230', '#f3d9cf', '#d98f86', '#3b1418'],
  ['Sea glass', '#bfe0d6', '#2c6f73', '#f6efe0', '#e58f6b'], ['Honey', '#e0a83b', '#fbf3e2', '#6b4325', '#b9632b'], ['Lavender field', '#b9a5d6', '#fbf6ee', '#5b4a86', '#93ab6b'],
  ['Cocoa', '#5a3a2a', '#f3e6cf', '#d9a78b', '#68b9ad'], ['Strawberry milk', '#f7cdd3', '#c9304a', '#fff8ef', '#7fae8a'], ['Fog', '#a9b0b3', '#2e3338', '#f1eee8', '#d2a13d'],
  ['Pistachio', '#cfd9a6', '#fdf8ec', '#7c4a5a', '#5a6e3c'], ['Night market', '#26232b', '#f2673f', '#f5c84b', '#49a6a0'], ['Denim', '#4a6d94', '#f3ead8', '#c5533d', '#1e2f47'],
  ['Peach fuzz', '#f7bf9b', '#fff6ea', '#a34e3a', '#5f8f8b'], ['Evergreen', '#24483c', '#e8dcc0', '#c23b3b', '#8fae7f'], ['Vanilla sky', '#fbf1dc', '#7ea9d1', '#f0a48f', '#4a5a78'],
  ['Clay', '#b8694b', '#f4e2cf', '#3c4f4a', '#e3b23c'], ['Plum', '#53304f', '#e9b7c0', '#f5ead9', '#d99a3a'], ['Mint choco', '#a8dcc5', '#4b2e25', '#fdf7ea', '#e38aa0'],
  ['Pebble', '#cbbfae', '#54463b', '#f8f2e7', '#8aa39b'], ['Lingonberry', '#c42f3f', '#fbf4e8', '#1f3b34', '#f0b9b0'], ['Lagoon', '#1f7f86', '#fdf0d8', '#f08a5d', '#123c46'], ['Lilac grey', '#8c86a0', '#f7efe6', '#403a55', '#e7a5b4'],
  ['Marigold', '#f0922f', '#4d2b3f', '#fdf1dc', '#5b9a8b'], ['Cream and ink', '#f8f1e3', '#22262e', '#b88a5a', '#8b9ca3'],
];
const light = (h) => { const n = parseInt(h.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
// Small steps away from black and grey: about as light or dark as the garment is now, with more and more color in it.
const HUES = [[255, 'blue'], [155, 'green'], [350, 'berry'], [55, 'rust'], [195, 'teal'], [310, 'purple'], [80, 'honey'], [22, 'red']];
function lch(L, C, h) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180), fy = (L + 16) / 116, f = (t) => (t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787), X = 0.95047 * f(fy + a / 500), Y = f(fy), Z = 1.08883 * f(fy - b / 200);
  const l = [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z]; if (C > 2 && l.some((v) => v < -0.001 || v > 1.001)) return lch(L, C - 2, h); // as much color as a screen can show
  return '#' + l.map((v) => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0'); }).join('');
}
export function steps(from, page) {
  const L = Math.max(24, Math.min(80, 100 * (light(from[0]) / 255) ** 0.85)), [h, name] = HUES[page % HUES.length];
  return [['A hint of ', 14, 0], ['More ', 30, 5], ['All in: ', 62, 13]].map(([w, c, up]) => ({ name: w + name, step: true, colors: [lch(L + (L < 60 ? up : -up / 2), c, h), ...from.slice(1)] }));
}
// `n` colors per idea. Ideas made only from yarn in the stash come first.
export function ideas(n, page, yarn = []) {
  const out = [], own = [...new Map(yarn.filter((y) => /^#[\da-f]{6}$/i.test(y.color)).map((y) => [y.color.toLowerCase(), y])).values()];
  if (own.length >= Math.min(n, 2)) for (let i = 0; i < own.length && i < 3; i++) {
    const first = own[(i + page * 3) % own.length], rest = own.filter((y) => y !== first).sort((a, b) => Math.abs(light(b.color) - light(first.color)) - Math.abs(light(a.color) - light(first.color)));
    out.push({ name: 'My yarn', own: true, colors: Array.from({ length: n }, (_, k) => [first, ...rest][k % own.length].color.toLowerCase()) });
  }
  for (let i = 0; out.length < 9; i++) {
    const s = SETS[(page * 8 + i) % SETS.length], flip = Math.floor((page * 8 + i) / SETS.length) % 2, c = s.slice(1); if (flip) [c[0], c[1]] = [c[1], c[0]];
    out.push({ name: s[0], colors: Array.from({ length: n }, (_, k) => c[k % c.length]) });
  }
  return out;
}

// ---------- touch up ----------
// Paints a round dab of area `k` (255 = not part of the garment). With `smart`, only what looks like the middle of the dab.
// With `stay`, only inside what is already garment.
export function dab(seg, x, y, r, k, smart, stay) {
  const W = seg.orig.width, H = seg.orig.height, f = smart ? (seg.soft ||= soften(seg.orig)) : null, x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(W - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(H - 1, Math.ceil(y + r));
  if (x1 < x0 || y1 < y0) return null;
  const c = Math.min(H - 1, Math.max(0, Math.round(y))) * W + Math.min(W - 1, Math.max(0, Math.round(x)));
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    if ((xx - x) ** 2 + (yy - y) ** 2 > r * r) continue; const i = yy * W + xx; if (stay && !seg.alpha[i]) continue;
    if (f && Math.hypot(f[i * 3] - f[c * 3], f[i * 3 + 1] - f[c * 3 + 1], f[i * 3 + 2] - f[c * 3 + 2]) > 13) continue;
    seg.labels[i] = k; if (!stay) seg.alpha[i] = k === 255 ? 0 : 255;
  }
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
// Quick preview of a dab while the finger moves. The exact colors follow when it lifts.
export function quick(canvas, seg, colors, [x0, y0, w, h]) {
  const g = canvas.getContext('2d'), im = g.getImageData(x0, y0, w, h), W = seg.orig.width, o = seg.orig.data, t = colors.map((c) => { const p = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return seg.palette.includes(c.toLowerCase()) ? p : under(p, seg.light); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y + y0) * W + x + x0, j = (y * w + x) * 4, k = seg.labels[i], c = t[k];
    if (!c) { if (!seg.alpha[i]) for (let a = 0; a < 3; a++) im.data[j + a] = o[i * 4 + a]; continue; }
    if (seg.alpha[i] < 255) continue; const v = 0.62 + (0.38 * (0.3 * o[i * 4] + 0.59 * o[i * 4 + 1] + 0.11 * o[i * 4 + 2])) / 160; for (let a = 0; a < 3; a++) im.data[j + a] = c[a] * v;
  }
  g.putImageData(im, x0, y0);
}
// How much of the garment each area covers, 0..1.
export function shares(seg) {
  if (seg.share) return seg.share; const n = seg.means.map(() => 0); let all = 0;
  for (let i = 0; i < seg.labels.length; i++) if (seg.alpha[i] > 127 && seg.labels[i] < n.length) { n[seg.labels[i]]++; all++; }
  return (seg.share = n.map((v) => v / (all || 1)));
}
// After the areas changed: forget what was worked out from them, and read the real color of area `k`.
export function touched(seg, k) {
  seg.tone = seg.share = seg.small = seg.relief = seg.hue = null; if (k === undefined || k >= seg.means.length) return;
  const s = [0, 0, 0], d = seg.orig.data; let n = 0; for (let i = 0; i < seg.labels.length; i++) if (seg.labels[i] === k && seg.alpha[i] === 255) { for (let a = 0; a < 3; a++) s[a] += d[i * 4 + a]; n++; }
  if (n) { seg.means[k] = s.map((v) => v / n); seg.palette[k] = '#' + seg.means[k].map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); }
}

// Joins the two areas that look most alike. Returns [kept, gone].
export function fewer(seg) {
  const n = seg.means.length, sh = shares(seg), v = seg.means.map(([r, g, b]) => { const l = 0.3 * r + 0.59 * g + 0.11 * b; return [l * 0.7, (r - l) * 1.6, (b - l) * 1.6]; }); let best = Infinity, p = [0, 1];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const d = Math.hypot(...v[a].map((x, k) => x - v[b][k])); if (d < best) { best = d; p = sh[a] >= sh[b] ? [a, b] : [b, a]; } }
  return join(seg, ...p);
}
// Makes area `gone` part of area `keep`.
export function join(seg, keep, gone) {
  const n = seg.means.length; for (let i = 0; i < seg.labels.length; i++) { const l = seg.labels[i]; if (l === 255) continue; seg.labels[i] = l === gone ? (keep > gone ? keep - 1 : keep) : l > gone && l < n ? l - 1 : l; }
  seg.means.splice(gone, 1); seg.palette.splice(gone, 1); touched(seg, keep > gone ? keep - 1 : keep); return [keep, gone];
}

// ---------- small versions and cards ----------
function small(seg, max = 260) {
  if (seg.small) return seg.small;
  const W = seg.orig.width, H = seg.orig.height, z = Math.min(1, max / Math.max(W, H)), w = Math.round(W * z), h = Math.round(H * z), a = document.createElement('canvas'), b = document.createElement('canvas');
  a.width = W; a.height = H; a.getContext('2d').putImageData(seg.orig, 0, 0); b.width = w; b.height = h; const g = b.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, w, h);
  const labels = new Uint8Array(w * h), alpha = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = Math.min(H - 1, Math.floor((y + 0.5) / z)) * W + Math.min(W - 1, Math.floor((x + 0.5) / z)); labels[y * w + x] = seg.labels[i]; alpha[y * w + x] = seg.alpha[i]; }
  return (seg.small = { labels, alpha, means: seg.means, palette: seg.palette, orig: g.getImageData(0, 0, w, h) });
}
export function thumb(seg, colors, q = 0.8, feel, still) { const s = Object.assign(small(seg), { light: seg.light }), c = document.createElement('canvas'); c.width = s.orig.width; c.height = s.orig.height; recolor(c, s, colors, feel, still, feelOf); return c.toDataURL('image/jpeg', q); }
export function full(seg, colors, feel, still) { const c = document.createElement('canvas'); c.width = seg.orig.width; c.height = seg.orig.height; if (colors) recolor(c, seg, colors, feel, still, feelOf); else c.getContext('2d').putImageData(seg.orig, 0, 0); return c; }
// Where the garment is, as fractions of the photo, so cards can zoom in on it.
export function bounds(seg) {
  const W = seg.orig.width, H = seg.orig.height; let x0 = W, x1 = 0, y0 = H, y1 = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (seg.alpha[y * W + x] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 > x0 ? [x0 / W, y0 / H, (x1 - x0) / W, (y1 - y0) / H] : [0, 0, 1, 1];
}
// A picture to share. cells: [{ img, colors, tag }]; focus: bounds() of the garment, or nothing for drawings.
export function card(cells, title, focus) {
  const im = cells[0].img, wide = focus ? (focus[2] * im.width) / (focus[3] * im.height) : 0.9, n = cells.length, W = 1080, M = 44, G = 24, top = 150, cols = n > 3 || (n === 3 && wide > 0.7) ? 2 : n, rows = Math.ceil(n / cols);
  const cw = (W - 2 * M - G * (cols - 1)) / cols, ch = Math.min((1560 - G * (rows - 1)) / rows, Math.max(cw / (wide * 0.97), cw * 0.95) + 74), H = Math.round(top + rows * ch + G * (rows - 1) + 100);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = '#f1e9de'; x.fillRect(0, 0, W, H); x.fillStyle = '#1d1712'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 60px Fredoka, sans-serif'; x.fillText(title, W / 2, 80, W - 2 * M);
  cells.forEach((q, i) => {
    const alone = i === n - 1 && n % cols === 1 && cols > 1, px = alone ? (W - cw) / 2 : M + (i % cols) * (cw + G), py = top + Math.floor(i / cols) * (ch + G), ih = ch - 74, iw = q.img.width, hh = q.img.height;
    x.save(); x.beginPath(); x.roundRect ? x.roundRect(px, py, cw, ih, 34) : x.rect(px, py, cw, ih); x.clip(); x.fillStyle = '#fffaf2'; x.fillRect(px, py, cw, ih);
    if (focus) { // as close to the whole garment as the photo allows, always filling the frame
      const fw = focus[2] * iw * 1.12, fh = focus[3] * hh * 1.12, cover = Math.max(cw / iw, ih / hh), s = Math.max(cover, Math.min(cw / fw, ih / fh)), cx = (focus[0] + focus[2] / 2) * iw, cy = (focus[1] + focus[3] / 2) * hh;
      const ox = Math.min(0, Math.max(cw - iw * s, cw / 2 - cx * s)), oy = Math.min(0, Math.max(ih - hh * s, ih / 2 - cy * s)); x.imageSmoothingQuality = 'high'; x.drawImage(q.img, px + ox, py + oy, iw * s, hh * s);
    } else { const s = Math.min(cw / iw, ih / hh) * 0.94; x.drawImage(q.img, px + (cw - iw * s) / 2, py + (ih - hh * s) / 2, iw * s, hh * s); }
    x.restore();
    if (q.tag) { x.font = '600 38px Fredoka, sans-serif'; const w = Math.max(68, x.measureText(q.tag).width + 40); x.fillStyle = '#fffaf2'; x.beginPath(); x.roundRect ? x.roundRect(px + 18, py + 18, w, 68, 34) : x.rect(px + 18, py + 18, w, 68); x.fill(); x.fillStyle = '#1d1712'; x.fillText(q.tag, px + 18 + w / 2, py + 54); }
    const dots = [...new Set(q.colors || [])].slice(0, 6); dots.forEach((d, k) => { x.beginPath(); x.arc(px + cw / 2 + (k - (dots.length - 1) / 2) * 62, py + ih + 40, 24, 0, 7); x.fillStyle = d; x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.18)'; x.stroke(); });
  });
  x.font = '600 34px Fredoka, sans-serif'; x.fillStyle = '#7a5a3c'; x.fillText('Made with Knit Nook', W / 2, H - 52);
  return c;
}

// ---------- storing a photo with its areas in one block of bytes ----------
const squeeze = (a) => { const o = []; for (let i = 0; i < a.length;) { let n = 1; while (i + n < a.length && a[i + n] === a[i]) n++; o.push(a[i]); let m = n; while (m > 127) { o.push((m & 127) | 128); m >>= 7; } o.push(m); i += n; } return Uint8Array.from(o); };
const expand = (b, len) => { const o = new Uint8Array(len); for (let i = 0, p = 0; i < b.length;) { const v = b[i++]; let n = 0, s = 0, c; do { c = b[i++]; n |= (c & 127) << s; s += 7; } while (c & 128); o.fill(v, p, p + n); p += n; } return o; };
export async function pack(seg) {
  const blob = await new Promise((r) => full(seg).toBlob(r, 'image/jpeg', 0.93)), jpg = new Uint8Array(await blob.arrayBuffer()), l = squeeze(seg.labels), a = squeeze(seg.alpha);
  const head = new TextEncoder().encode(JSON.stringify({ w: seg.orig.width, h: seg.orig.height, means: seg.means, palette: seg.palette, l: l.length, a: a.length })), out = new Uint8Array(4 + head.length + l.length + a.length + jpg.length);
  new DataView(out.buffer).setUint32(0, head.length); let p = 4; for (const part of [head, l, a, jpg]) { out.set(part, p); p += part.length; } return out.buffer;
}
export async function unpack(buf) {
  const n = new DataView(buf).getUint32(0), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let p = 4 + n;
  const take = (len) => { const u = new Uint8Array(buf.slice(p, p + len)); p += len; return u; };
  const labels = expand(take(h.l), h.w * h.h), alpha = expand(take(h.a), h.w * h.h), url = URL.createObjectURL(new Blob([buf.slice(p)], { type: 'image/jpeg' })), img = new Image();
  try { await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; }); } finally { URL.revokeObjectURL(url); }
  const c = document.createElement('canvas'); c.width = h.w; c.height = h.h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, h.w, h.h);
  return { canvas: c, seg: { labels, alpha, means: h.means, palette: h.palette, orig: g.getImageData(0, 0, h.w, h.h) } };
}
