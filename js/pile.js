// The pile of yarn you have used: one ball per skein, in the color you knitted with. It grows as you go.
export const GOALS = [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000];
const MOST = 136; // balls that are drawn; after that only the numbers grow

const mix = (hex, to, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const strands = (from, step, n, bend) => Array.from({ length: n }, (_, i) => { const y = (from + step * i).toFixed(1); return `M-28 ${y}Q0 ${(y - bend).toFixed(1)} 28 ${y}`; }).join('');
const band = (y, h, bend) => `M-28 ${y}Q0 ${y - bend} 28 ${y}V${y + h}Q0 ${y + h - bend} -28 ${y + h}Z`;
function ball(color, x, y, r, turn) {
  const c = /^#[0-9a-f]{6}$/i.test(color) ? color : '#d8c4a8', line = mix(c, '#2a160e', 0.3);
  return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(r / 25).toFixed(3)})"><g clip-path="url(#pb)" transform="rotate(${turn})"><circle r="25" fill="${c}"/><path d="${strands(-22, 4.8, 13, -12)}" transform="rotate(62)" fill="none" stroke="${line}" stroke-width="1.1"/>
    <g transform="rotate(-38)"><path d="${band(3, 15, 13)}" fill="${mix(c, '#ffffff', 0.13)}"/><path d="${strands(3, 3, 6, 13)}" fill="none" stroke="${line}" stroke-width="1.1"/></g><g transform="rotate(14)"><path d="${band(-9, 15, 12)}" fill="${mix(c, '#ffffff', 0.24)}"/><path d="${strands(-9, 3, 6, 12)}" fill="none" stroke="${line}" stroke-width="1.1"/></g></g>
    <circle r="25" fill="url(#ps)" stroke="${line}" stroke-width=".8"/></g>`;
}
// list: [{ color, n }], oldest first. What is left over of a skein becomes a smaller ball.
export function pile(list) {
  const balls = []; for (const u of list) { let n = u.n; while (n > 0.05 && balls.length < MOST) { balls.push([u.color, n >= 1 ? 1 : 0.62 + 0.38 * n]); n -= 1; } }
  const W = 340; let k = 1; while ((k * (k + 1)) / 2 < balls.length) k++;
  const r = Math.min(30, (W - 8) / 2 / k), rows = []; for (let i = 0, w = k; i < balls.length; i += w--) rows.push(balls.slice(i, i + w));
  const up = r * 1.74, H = Math.max(64, r * 2 + up * (rows.length - 1) + 6); let i = 0;
  const out = rows.map((row, y) => { const full = k - y, left = W / 2 - (full - 1) * r + (y ? Math.floor((full - row.length) / 2) * 2 * r : (full - row.length) * r); return row.map(([c, s], x) => ball(c, left + x * 2 * r, H - 3 - r * s - up * y, r * s * 0.99, (i++ * 47) % 180 - 90)).join(''); });
  return `<svg class="pile" viewBox="0 0 ${W} ${H.toFixed(1)}" role="img" aria-label="A pile of ${balls.length} yarn balls"><defs><radialGradient id="ps" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a160e" stop-opacity=".3"/></radialGradient><clipPath id="pb"><circle r="25"/></clipPath></defs>${out.join('')}</svg>`;
}
