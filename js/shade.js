// Reads the color of real yarn from the camera or a photo. Everything happens on the phone, and no picture is kept.
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const back = (v) => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
export const hexOf = (c) => '#' + c.map((v) => back(v).toString(16).padStart(2, '0')).join('');
const WHITE = 0.95; // white paper on a screen; also what yarn colors are judged against

// The color inside a circle, as an amount of light. The eye sees the lit top of the threads, so the shade between them and the glints are left out.
export function sample(im, cx, cy, r) {
  const { width: W, height: H, data: d } = im, px = [];
  for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(W - 1, cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) { const j = (y * W + x) * 4, c = [LIN[d[j]], LIN[d[j + 1]], LIN[d[j + 2]]]; px.push([0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], c, Math.max(d[j], d[j + 1], d[j + 2]) > 252]); }
  if (px.length < 12) return null;
  px.sort((a, b) => a[0] - b[0]); const mid = px.slice(Math.floor(px.length * 0.4), Math.ceil(px.length * 0.94)), c = [0, 0, 0]; for (const [, q] of mid) for (let k = 0; k < 3; k++) c[k] += q[k] / mid.length;
  const sum = c[0] + c[1] + c[2] + 1e-4; let mixed = 0; for (const [, q] of mid) { const s = q[0] + q[1] + q[2] + 1e-4; mixed += Math.hypot(q[0] / s - c[0] / sum, q[1] / s - c[1] / sum, q[2] / s - c[2] / sum) / mid.length; }
  return { c, light: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], mixed, hot: px.filter((p) => p[2]).length / px.length };
}
// What to multiply with, so that a spot of white paper really becomes white. Null when the spot cannot be white.
export function whiteFrom(s) {
  if (!s) return null; if (s.hot > 0.5) return [1, 1, 1]; /* already as white as it gets */ const [r, g, b] = s.c; if (s.light < 0.03 || Math.max(r, g, b) > Math.min(r, g, b) * 4 || r / g > 2.6 || g > Math.max(r, b) * 1.35) return null;
  return s.c.map((v) => Math.max(0.8, Math.min(12, WHITE / v)));
}
export const corrected = (c, gain) => (gain ? c.map((v, k) => v * gain[k]) : c);

// Looks for white paper in the whole picture: smooth, pale and the brightest thing there. `tone` is the look of the white that was tapped.
// Also says how much a dim picture can be lifted when there is no white to go by.
export function findWhite(im, ring, tone) {
  const { width: W, height: H, data: d } = im, q = Math.max(6, Math.round(Math.max(W, H) / 26)), all = [];
  for (let y = 0; y + q <= H; y += q) for (let x = 0; x + q <= W; x += q) {
    const c = [0, 0, 0]; let n = 0, g1 = 0, g2 = 0, hot = 0;
    for (let yy = y; yy < y + q; yy += 2) for (let xx = x; xx < x + q; xx += 2) { const j = (yy * W + xx) * 4, g = d[j + 1]; for (let k = 0; k < 3; k++) c[k] += LIN[d[j + k]]; g1 += g; g2 += g * g; if (Math.min(d[j], d[j + 1], d[j + 2]) > 250) hot++; n++; }
    for (let k = 0; k < 3; k++) c[k] = c[k] / n + 1e-4;
    all.push({ x: x + q / 2, y: y + q / 2, c, light: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], rough: Math.sqrt(Math.max(0, g2 / n - (g1 / n) ** 2)), hot: hot / n });
  }
  if (!all.length) return { white: null, lift: 1 };
  const top = all.map((a) => a.light).sort((a, b) => a - b)[Math.floor(all.length * 0.97)], lift = Math.max(1, Math.min(1.5, 0.6 / top));
  const pale = all.filter((a) => a.rough < 6 && a.light > (tone ? 0.03 : 0.25) && a.light > top * 0.6 && Math.hypot(a.x - ring.x, a.y - ring.y) > ring.r + q * 0.7
    && (tone ? a.hot > 0.5 || (Math.abs(Math.log(a.c[0] / a.c[1] / tone[0])) < 0.16 && Math.abs(Math.log(a.c[2] / a.c[1] / tone[1])) < 0.2) : Math.max(...a.c) < Math.min(...a.c) * 1.35));
  if (!pale.length) return { white: null, lift };
  const best = Math.max(...pale.map((a) => a.light)), seed = pale.find((a) => a.light === best), set = [seed]; // the paper is one piece
  for (let i = 0; i < set.length; i++) for (const a of pale) if (!set.includes(a) && a.light > best * 0.72 && Math.abs(a.x - set[i].x) <= q && Math.abs(a.y - set[i].y) <= q) set.push(a);
  if (set.length < (tone ? 2 : 5)) return { white: null, lift };
  const c = [0, 1, 2].map((k) => set.reduce((n, a) => n + a.c[k], 0) / set.length), m = set.reduce((n, a) => [n[0] + a.x / set.length, n[1] + a.y / set.length], [0, 0]), mid = set.reduce((a, b) => (Math.hypot(b.x - m[0], b.y - m[1]) < Math.hypot(a.x - m[0], a.y - m[1]) ? b : a));
  return { white: { c, x: mid.x / W, y: mid.y / H, hot: set.filter((a) => a.hot > 0.5).length / set.length, light: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] }, lift };
}

// The camera (or a photo) in `box`, with a ring to aim with. `show` gets the color several times a second.
export async function aim(box, ring, dot, show) {
  const video = box.querySelector('video'), still = box.querySelector('canvas'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); let stream = null, on = true, gain = null, at = [0.5, 0.5], last = [], photo = false;
  const src = () => (photo ? still : video), dims = () => (photo ? [still.width, still.height] : [video.videoWidth, video.videoHeight]);
  // From a place on the screen (0..1 of the box) to a place in the picture, which fills the box or fits inside it.
  const map = ([x, y]) => { const [w, h] = dims(), bw = box.clientWidth, bh = box.clientHeight, s = (photo ? Math.min : Math.max)(bw / w, bh / h); return { x: (x * bw - bw / 2) / s + w / 2, y: (y * bh - bh / 2) / s + h / 2, s }; };
  const look = (p, size) => { const [w, h] = dims(); if (!w) return null; const m = map(p), r = size / 2 / m.s, z = Math.min(1, 60 / r), side = Math.max(8, Math.round(r * 2 * z)); c.width = c.height = side; g.fillStyle = '#000'; g.fillRect(0, 0, side, side); if (m.x < 0 || m.y < 0 || m.x > w || m.y > h) return null; g.drawImage(src(), m.x - r, m.y - r, r * 2, r * 2, 0, 0, side, side); return sample(g.getImageData(0, 0, side, side), (side - 1) / 2, (side - 1) / 2, side / 2); };
  const wide = document.createElement('canvas'), wg = wide.getContext('2d', { willReadFrequently: true });
  // The camera keeps changing its own brightness, so the white is looked up again all the time as long as it is in the picture.
  const light = () => {
    const [w, h] = dims(); if (!w) return; const z = Math.min(1, 480 / Math.max(w, h)), m = map(at); wide.width = Math.round(w * z); wide.height = Math.round(h * z); wg.drawImage(src(), 0, 0, wide.width, wide.height);
    const f = findWhite(wg.getImageData(0, 0, wide.width, wide.height), { x: m.x * z, y: m.y * z, r: (ring.offsetWidth / 2 / m.s) * z }, tone); lift = f.lift; if (mode === 'off') return;
    const n = f.white && whiteFrom(f.white); if (!n) { if (mode === 'auto') { gain = null; dot.hidden = true; } return; }
    if (photo && mode === 'tap') return; gain = gain ? gain.map((v, k) => v * 0.6 + n[k] * 0.4) : n;
    const s = map([0, 0]).s, x = 0.5 + ((f.white.x - 0.5) * w * s) / box.clientWidth, y = 0.5 + ((f.white.y - 0.5) * h * s) / box.clientHeight; mark([x, y]);
  };
  const mark = ([x, y]) => { dot.hidden = x < 0 || y < 0 || x > 1 || y > 1; dot.style.left = x * 100 + '%'; dot.style.top = y * 100 + '%'; };
  let mode = 'auto', tone = null, lift = 1, tune = 1, turn = 0;
  const read = () => {
    if (turn++ % 3 === 0) light();
    const s = look(at, ring.offsetWidth * 0.86); if (!s) { last = []; show(null); return; }
    last.push(corrected(s.c, gain || [lift, lift, lift])); if (last.length > (photo ? 1 : 6)) last.shift();
    show({ hex: hexOf([0, 1, 2].map((k) => (last.reduce((a, q) => a + q[k], 0) / last.length) * tune)), ...s, white: gain ? mode : '' });
  };
  const place = () => { ring.style.left = at[0] * 100 + '%'; ring.style.top = at[1] * 100 + '%'; }; place();
  const timer = setInterval(() => on && read(), 130);
  const api = {
    stop() { on = false; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; },
    move(p) { at = p; last = []; turn = 0; place(); read(); },
    white(p) { const f = look(p, 26), w = whiteFrom(f); if (!w) return false; gain = w; mode = 'tap'; tone = [f.c[0] / f.c[1], f.c[2] / f.c[1]]; last = []; mark(p); turn = 1; read(); return true; },
    plain() { gain = null; mode = 'off'; tone = null; last = []; dot.hidden = true; read(); },
    tune(v) { tune = 2 ** v; read(); }, // lighter or darker by hand
    lamp: null, // the phone's own light, where the browser may use it
    photo(img) { stream?.getTracks().forEach((t) => t.stop()); stream = null; const s = Math.min(1, 1600 / Math.max(img.width, img.height)); still.width = Math.round(img.width * s); still.height = Math.round(img.height * s); still.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, still.width, still.height); still.hidden = false; video.hidden = true; photo = true; api.lamp = null; gain = null; mode = 'auto'; tone = null; dot.hidden = true; api.move([0.5, 0.5]); },
    async start() { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }); if (!on || photo) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; video.srcObject = s; await video.play(); const t = s.getVideoTracks()[0]; if (t.getCapabilities?.().torch) api.lamp = (v) => t.applyConstraints({ advanced: [{ torch: v }] }); },
  };
  return api;
}
