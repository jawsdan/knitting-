// The light in a photo. A lamp makes white look yellow and shade makes it look blue, and yarn follows along.
// A light is kept as [red, green, blue] between 0 and 1: how much of each color it lets through.
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const back = (v) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
// Lamps, sun and shade lie close to one line from yellow to blue. `warm`: 0 is neutral, 1 is an old light bulb. `off`: how far beside the line.
const DIR = [0.519, -0.855], place = (r, g, b) => { const u = Math.log(r / g), v = Math.log(b / g); return { warm: (u * DIR[0] + v * DIR[1]) / 0.743, off: (u * -DIR[1] + v * DIR[0]) }; };
const gains = (warm) => { const l = [Math.exp(warm * 0.743 * DIR[0]), 1, Math.exp(warm * 0.743 * DIR[1])], top = Math.max(...l); return l.map((v) => v / top); };

// Reads the light from the palest things in the photo. Of those, the least yellow ones are most likely white.
export function readLight(im) {
  const { width: W, height: H, data: d } = im, s = Math.max(4, Math.round(Math.max(W, H) / 130)), all = [];
  for (let y = 0; y + s <= H; y += s) for (let x = 0; x + s <= W; x += s) {
    let r = 0, g = 0, b = 0, n = 0, hot = 0; for (let yy = y; yy < y + s; yy += 2) for (let xx = x; xx < x + s; xx += 2) { const j = (yy * W + xx) * 4; if (Math.max(d[j], d[j + 1], d[j + 2]) > 251) hot++; r += LIN[d[j]]; g += LIN[d[j + 1]]; b += LIN[d[j + 2]]; n++; }
    if (hot > n * 0.1) continue; r = r / n + 1e-4; g = g / n + 1e-4; b = b / n + 1e-4; all.push({ y: 0.2126 * r + 0.7152 * g + 0.0722 * b, ...place(r, g, b) });
  }
  if (all.length < 50) return [1, 1, 1];
  const top = all.map((q) => q.y).sort((a, b) => a - b)[Math.floor(all.length * 0.98)], pale = all.filter((q) => q.y > top * 0.3 && Math.abs(q.off) < 0.13 && q.warm > -0.35 && q.warm < 0.95).map((q) => ({ t: q.warm, w: (Math.min(1, q.y / top)) ** 1.5 * Math.exp(-((q.off / 0.07) ** 2)) })).sort((a, b) => a.t - b.t);
  const sum = pale.reduce((a, q) => a + q.w, 0); if (sum < all.length * 0.01) return [1, 1, 1]; // nothing to go by
  let run = 0, t = 0; for (const q of pale) { run += q.w; if (run >= sum * 0.3) { t = q.t; break; } }
  return gains(t < 0 ? t / 2 : Math.min(0.75, t)); // blue is more often a blue garment than blue light
}
// The light from a spot that is white in real life. Null when the spot cannot be white.
export function lightAt(im, x, y) {
  const { width: W, height: H, data: d } = im, R = Math.max(3, Math.round(Math.max(W, H) / 150)), c = [0, 0, 0]; let n = 0, hot = 0;
  for (let yy = Math.max(0, Math.round(y) - R); yy <= Math.min(H - 1, y + R); yy++) for (let xx = Math.max(0, Math.round(x) - R); xx <= Math.min(W - 1, x + R); xx++) { const j = (yy * W + xx) * 4; if (Math.max(d[j], d[j + 1], d[j + 2]) > 252) { hot++; continue; } for (let k = 0; k < 3; k++) c[k] += LIN[d[j + k]]; n++; }
  if (n < 10 || hot > n * 2) return null; const [r, g, b] = c.map((v) => v / n + 1e-4), { warm, off } = place(r, g, b); if (warm > 1.3 || warm < -0.6 || Math.abs(off) > 0.3 || g < 0.02) return null;
  const top = Math.max(r, g, b); return [r / top, g / top, b / top];
}
// How a color looks in that light. Our eyes take away most of the tint of a lamp, so only a part of it is shown:
// turquoise gets a little calmer and warmer, but does not turn green, and white still looks white.
const SHOWN = 0.45;
export const under = (t, light) => (light ? t.map((c, k) => back(LIN[Math.max(0, Math.min(255, Math.round(c)))] * light[k] ** SHOWN)) : t);
