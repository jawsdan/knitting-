// Reads the color of real yarn from the camera or a photo. Everything happens on the phone, and no picture is kept.
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const back = (v) => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)));
export const hexOf = (c) => '#' + c.map((v) => back(v).toString(16).padStart(2, '0')).join('');
const WHITE = 0.86; // how much light white paper sends back

// The color inside a circle, as an amount of light. Deep gaps between the threads and glints on top are left out.
export function sample(im, cx, cy, r) {
  const { width: W, height: H, data: d } = im, px = [];
  for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(W - 1, cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) { const j = (y * W + x) * 4, c = [LIN[d[j]], LIN[d[j + 1]], LIN[d[j + 2]]]; px.push([0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], c, Math.max(d[j], d[j + 1], d[j + 2]) > 252]); }
  if (px.length < 12) return null;
  px.sort((a, b) => a[0] - b[0]); const mid = px.slice(Math.floor(px.length * 0.12), Math.ceil(px.length * 0.92)), c = [0, 0, 0]; for (const [, q] of mid) for (let k = 0; k < 3; k++) c[k] += q[k] / mid.length;
  const sum = c[0] + c[1] + c[2] + 1e-4; let mixed = 0; for (const [, q] of mid) { const s = q[0] + q[1] + q[2] + 1e-4; mixed += Math.hypot(q[0] / s - c[0] / sum, q[1] / s - c[1] / sum, q[2] / s - c[2] / sum) / mid.length; }
  return { c, light: 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], mixed, hot: px.filter((p) => p[2]).length / px.length };
}
// What to multiply with, so that a spot of white paper really becomes white. Null when the spot cannot be white.
export function whiteFrom(s) {
  if (!s || s.hot > 0.5) return null; const [r, g, b] = s.c; if (s.light < 0.06 || Math.max(r, g, b) > Math.min(r, g, b) * 4 || r / g > 2.6 || g > Math.max(r, b) * 1.35) return null;
  return s.c.map((v) => Math.min(8, WHITE / v));
}
export const corrected = (c, gain) => (gain ? c.map((v, k) => v * gain[k]) : c);

// The camera (or a photo) in `box`, with a ring to aim with. `show` gets the color several times a second.
export async function aim(box, ring, dot, show) {
  const video = box.querySelector('video'), still = box.querySelector('canvas'), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); let stream = null, on = true, gain = null, at = [0.5, 0.5], last = [], photo = false;
  const src = () => (photo ? still : video), dims = () => (photo ? [still.width, still.height] : [video.videoWidth, video.videoHeight]);
  // From a place on the screen (0..1 of the box) to a place in the picture, which fills the box or fits inside it.
  const map = ([x, y]) => { const [w, h] = dims(), bw = box.clientWidth, bh = box.clientHeight, s = (photo ? Math.min : Math.max)(bw / w, bh / h); return { x: (x * bw - bw / 2) / s + w / 2, y: (y * bh - bh / 2) / s + h / 2, s }; };
  const look = (p, size) => { const [w, h] = dims(); if (!w) return null; const m = map(p), r = size / 2 / m.s, z = Math.min(1, 60 / r), side = Math.max(8, Math.round(r * 2 * z)); c.width = c.height = side; g.fillStyle = '#000'; g.fillRect(0, 0, side, side); if (m.x < 0 || m.y < 0 || m.x > w || m.y > h) return null; g.drawImage(src(), m.x - r, m.y - r, r * 2, r * 2, 0, 0, side, side); return sample(g.getImageData(0, 0, side, side), (side - 1) / 2, (side - 1) / 2, side / 2); };
  const read = () => { const s = look(at, ring.offsetWidth * 0.86); if (!s) { last = []; show(null); return; } last.push(s.c); if (last.length > (photo ? 1 : 6)) last.shift(); const m = [0, 1, 2].map((k) => last.reduce((a, q) => a + q[k], 0) / last.length); show({ hex: hexOf(corrected(m, gain)), ...s, white: !!gain }); };
  const place = () => { ring.style.left = at[0] * 100 + '%'; ring.style.top = at[1] * 100 + '%'; }; place();
  const timer = setInterval(() => on && read(), 130);
  const api = {
    stop() { on = false; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null; },
    move(p) { at = p; last = []; place(); read(); },
    white(p) { const w = whiteFrom(look(p, 26)); if (!w) return false; gain = w; last = []; dot.hidden = false; dot.style.left = p[0] * 100 + '%'; dot.style.top = p[1] * 100 + '%'; read(); return true; },
    plain() { gain = null; last = []; dot.hidden = true; read(); },
    photo(img) { stream?.getTracks().forEach((t) => t.stop()); stream = null; const s = Math.min(1, 1600 / Math.max(img.width, img.height)); still.width = Math.round(img.width * s); still.height = Math.round(img.height * s); still.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, still.width, still.height); still.hidden = false; video.hidden = true; photo = true; gain = null; dot.hidden = true; api.move([0.5, 0.5]); },
    async start() { const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } }); if (!on || photo) { s.getTracks().forEach((t) => t.stop()); return; } stream = s; video.srcObject = s; await video.play(); },
  };
  return api;
}
