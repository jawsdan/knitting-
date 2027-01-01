// Which skein is the yarn of a finished piece? Everything lies in one photo, so it has the same light and the colors can be compared with each other.
const lin = Float32Array.from({ length: 256 }, (_, v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));

function lab([r, g, b]) {
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// The color of the yarn in a round spot. The dark gaps between the strands and the brightest glints are left out.
export function spotColor({ data, width, height }, x, y, r) {
  const all = [];
  for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(height - 1, y + r); j++) for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(width - 1, x + r); i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r) { const k = (j * width + i) * 4, q = [lin[data[k]], lin[data[k + 1]], lin[data[k + 2]]]; q.y = 0.2126 * q[0] + 0.7152 * q[1] + 0.0722 * q[2]; all.push(q); }
  if (!all.length) return null;
  all.sort((a, b) => a.y - b.y); const mid = all.slice(Math.floor(all.length * 0.45), Math.max(1, Math.ceil(all.length * 0.9)));
  return lab([0, 1, 2].map((c) => mid.reduce((s, q) => s + q[c], 0) / mid.length));
}

// piece and skeins: colors from spotColor. → { order: skeins from best to worst, sure: 'yes' | 'close' | 'none' }
// A skein is round and the knitting is flat, so how light it is counts for less than the color itself.
export function rank(piece, skeins) {
  const order = skeins.map((s, i) => ({ i, d: Math.hypot((s[0] - piece[0]) * 0.5, s[1] - piece[1], s[2] - piece[2]) })).sort((a, b) => a.d - b.d);
  return { order, sure: order[0].d > 14 ? 'none' : order.length > 1 && order[1].d - order[0].d < Math.max(2, order[0].d * 0.35) ? 'close' : 'yes' };
}
