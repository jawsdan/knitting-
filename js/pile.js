// The yarn you have used, on the shelves of your own yarn shop: one ball per skein, in the color you knitted with.
// There is a section for every kind of yarn, and in it a shelf for every color.
import { photoOf } from './prints.js';

export const GOALS = [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000];

const mix = (hex, to, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const safe = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '#d8c4a8');
// Printed yarn has several colors, as a list with commas. Everything else has one.
const several = (u) => { const l = String(u.colors || '').split(',').filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toLowerCase()); l.photo = photoOf(u.colors); return l.length > 1 ? l : null; };
export const paint = (u) => { const l = several(u || {}); return l ? `${l.photo ? `url(${l.photo}) center / cover, ` : ''}linear-gradient(135deg, ${l.map((c, i) => `${c} ${Math.round((i + 0.2) * 100 / l.length)}% ${Math.round((i + 0.8) * 100 / l.length)}%`).join(', ')})` : weave(u); };
// Yarn in one color gets the light and shadow of real strands over its color, as thick or thin as the yarn is. Fabric stays plain.
const weave = (u) => {
  if (!/^#[0-9a-f]{6}$/i.test(u?.color || '')) return ''; if (u.kind || u.t === 'mats') return u.color;
  const look = kindOf(u) === FLUFFY ? 'fluffy' : /bulky|aran/i.test(u.weight || '') ? 'thick' : /lace|fingering/i.test(u.weight || '') ? 'fine' : 'medium';
  return `url(img/yarn-${look}.webp) center / cover, ${visible(u.color)}`;
};
const visible = (c) => { const l = [1, 3, 5].reduce((n, i) => n + parseInt(c.slice(i, i + 2), 16), 0) / 765; return l < 0.3 ? mix(c, '#8d8078', 0.3 - l) : c; }; // the strands show in black yarn too
export const shelfOf = (u) => (several(u) ? 'Multicolor' : colorOf(u.color));
// The balls are rendered pictures of wound yarn (img/balls). The plain ones hold only light and shadow, and lie over a shape in the
// color of the yarn, so every color works. Six are smooth, three are fluffy (mohair). Prints have a ball of their own.
// They all have the same, slightly square shape, so they fill a shelf without gaps.
const FLUFFY = 'Mohair & alpaca';
const OUTLINE = `M${Array.from({ length: 44 }, (_, i) => { const a = (i / 44) * 2 * Math.PI, p = (n) => Math.sign(n) * Math.abs(n) ** (2 / 3) * 24.6; return `${p(Math.cos(a)).toFixed(1)} ${(p(Math.sin(a)) * 0.95).toFixed(1)}`; }).join('L')}Z`;
const picture = (name) => `<image href="img/balls/${name}.webp" x="-26.5" y="-26.5" width="53" height="53"/>`;
const sort = (i, kind) => (kind === FLUFFY ? 6 + (i % 3) : [0, 3, 1, 5, 2, 4][i % 6]); // neighbors are never the same ball
function ball(c, l, v) {
  if (l?.photo) return picture(l.photo.match(/([^/]+)\.webp$/)[1]);
  return `<path d="${OUTLINE}" fill="${visible(c)}"/>${picture(v)}`;
}
const turn = (i, l) => (l?.photo && i % 2 ? ' scale(-1 1)' : ''); // a print has one ball, so every other one is mirrored

const KINDS = [ // the first one that fits decides, so a wool and mohair blend is with the fluffy ones
  ['Mohair & alpaca', /mohair|alpa[ck]|angora|cashmere|kashmir|kasjmir|brushed|suri/i], ['Cotton & linen', /cotton|bomull|linen|\blin\b|hemp|hamp|bamboo|bambus|viscose|viskose|tencel|lyocell/i],
  ['Silk', /silk|silke/i], ['Wool', /wool|\bull\b|ull\b|merino|lamb|highland|shetland|yak/i], ['Acrylic & blends', /acryl|akryl|polyester|polyamid|nylon|elastan/i]];
export const kindOf = (u) => (KINDS.find(([, re]) => re.test(u.fiber || '')) || KINDS.find(([, re]) => re.test(u.name || '')) || ['Other yarn'])[0];
export const ORDER = ['Wool', 'Mohair & alpaca', 'Cotton & linen', 'Silk', 'Acrylic & blends', 'Other yarn'];
export const COLORS = ['White', 'Beige', 'Yellow', 'Orange', 'Red', 'Pink', 'Purple', 'Blue', 'Turquoise', 'Green', 'Brown', 'Gray', 'Black', 'Multicolor'];
export function colorOf(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(safe(hex).slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2, s = hi ? d / hi : 0;
  const h = d ? (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0, warm = h >= 15 && h < 70;
  if (hi < 0.2) return 'Black'; if (l > 0.88 && s < (h >= 20 && h < 70 ? 0.14 : 0.055)) return 'White'; if (s < (l > 0.82 ? 0.055 : 0.13)) return 'Gray'; // cream is white, but pale lilac is purple
  if (warm && s < 0.48 && l > 0.6) return 'Beige'; if (h >= 10 && h < 50 && (hi < 0.62 || (s < 0.6 && l < 0.61))) return 'Brown';
  if (h < 12 || h >= 345) return l > 0.68 ? 'Pink' : 'Red'; if (h < 42) return 'Orange'; if (h < 68) return 'Yellow'; if (h < 158) return 'Green'; if (h < 196) return 'Turquoise'; if (h < 250) return 'Blue'; if (h < 300) return 'Purple'; return 'Pink';
}
// Different colors never share a room on the shelf: light and dark blue get one each. Nearly the same, like two scans of one yarn, stay together.
function rooms(l) {
  const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), out = [];
  for (const b of l) { const q = rgb(b.c), key = b.l?.join(), same = out.find((g) => g.key === key && Math.hypot(...g.q.map((v, i) => v - q[i])) < 30); if (same) same.l.push(b); else out.push({ q, key, l: [b] }); }
  return out.sort((a, b) => b.q[0] + b.q[1] + b.q[2] - a.q[0] - a.q[1] - a.q[2]).map((g) => g.l.sort((a, b) => (b.s === 1) - (a.s === 1)));
}

const CW = 110, CH = 106; // one shelf
const spot = (i) => [19.1 + (i % 3) * 35.9, CH - 17.8 - Math.floor(i / 3) * 34.3], PER = 9;

// list: [{ color, n, name, fiber, from }], oldest first. What is left over of a skein becomes a smaller ball.
// fresh: how many entries at the end of the list were just used; their balls are marked so they can fall into place.
export function shop(list, fresh = 0) {
  const art = new Map(), all = new Map(); let balls = 0;
  list.forEach((u, at) => { const kind = kindOf(u), key = shelfOf(u), c = safe(u.color), l = several(u); if (!all.has(kind)) all.set(kind, new Map()); const m = all.get(kind); if (!m.has(key)) m.set(key, []);
    for (let n = u.n; n > 0.05; n -= 1) { balls++; m.get(key).push({ c, l, s: n >= 0.95 ? 1 : 0.62 + 0.38 * n, fresh: at >= list.length - fresh }); } });
  const cube = (kind, key, group, n) => `<button class="cube" data-shelf="${kind}|${key}" aria-label="${key}, ${n}"><svg viewBox="0 0 ${CW} ${CH}" aria-hidden="true">${group.map((b, i) => { const v = sort(i + n, kind), id = `y${v}${(b.l || [b.c]).map((q) => q.slice(1)).join('')}`, [x, y] = spot(i); art.set(id, [b.c, b.l, v]); return `<use href="#${id}"${b.fresh ? ' class="fresh"' : ''} transform="translate(${x} ${(y + (1 - b.s) * 17.2).toFixed(1)}) scale(${(b.s * 0.724).toFixed(3)})${turn(i, b.l)}"/>`; }).join('')}</svg></button>`;
  const html = ORDER.filter((k) => all.has(k)).map((kind) => { const m = all.get(kind); let n = 0; const cubes = COLORS.filter((k) => m.has(k)).flatMap((key) => { const out = []; for (const l of rooms(m.get(key))) for (let i = 0; i < l.length; i += PER) { out.push(cube(kind, key, l.slice(i, i + PER), l.length)); n++; } return out; });
    while (n++ % 3) cubes.push('<span class="cube"></span>'); // room for more
    return `<section class="rack"><h3><span>${kind}</span></h3><div>${cubes.join('')}</div></section>`; }).join('');
  return { balls, html: `<svg class="yarns" aria-hidden="true"><defs>${[...art].map(([id, a]) => `<g id="${id}">${ball(...a)}</g>`).join('')}</defs></svg><div class="shop">${html || `<section class="rack"><h3><span>Your first yarn</span></h3><div>${'<span class="cube"></span>'.repeat(6)}</div></section>`}</div>` };
}

// The newest balls on one plank, for the start page.
export function plank(list, most = 9) {
  const last = []; for (let i = list.length - 1; i >= 0 && last.length < most; i--) for (let n = list[i].n; n > 0.05 && last.length < most; n -= 1) last.unshift([safe(list[i].color), n >= 0.95 ? 1 : 0.62 + 0.38 * n, several(list[i]), kindOf(list[i])]);
  return `<svg class="plank" viewBox="0 0 340 50" role="img" aria-label="Your newest balls of yarn">${last.map(([c, s, l, kind], i) => `<g transform="translate(${20 + i * 37.5} ${(41 - 17.6 * s).toFixed(1)}) scale(${(0.74 * s).toFixed(3)})${turn(i, l)}">${ball(c, l, sort(i, kind))}</g>`).join('')}<rect y="41" width="340" height="9" rx="2" fill="#c99a62"/><path d="M0 42h340" stroke="#e5bf8c" stroke-width="2"/></svg>`;
}

// Lets the new balls fall from the top of the screen and float into their shelves. each(n) is called as they land.
export async function drop(box, each = () => {}) {
  const todo = [...box.querySelectorAll('.fresh')], shelves = [...new Set(todo.map((u) => u.closest('.cube')))]; let landed = 0;
  if (!todo.length || matchMedia('(prefers-reduced-motion: reduce)').matches || !box.animate) { each(todo.length); return; }
  todo.forEach((u) => (u.style.visibility = 'hidden'));
  const air = document.createElement('div'); air.className = 'air'; box.append(air); const gap = Math.min(260, 2600 / todo.length);
  try {
    for (const shelf of shelves) {
      if (!box.isConnected) return;
      const r = shelf.getBoundingClientRect(), to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, box.scrollTop + r.top - box.clientHeight * 0.5)); if (Math.abs(to - box.scrollTop) > 40) { box.scrollTo({ top: to, behavior: 'smooth' }); await new Promise((ok) => setTimeout(ok, 550)); }
      await Promise.all(todo.filter((u) => u.closest('.cube') === shelf).map(async (u, i) => {
        await new Promise((ok) => setTimeout(ok, i * gap)); if (!box.isConnected) return;
        const at = u.getBoundingClientRect(), svg = u.ownerSVGElement, k = svg.getBoundingClientRect().width / CW, S = 90 * k, x = at.left + at.width / 2, y = at.top + at.height / 2, side = i % 2 ? 1 : -1, fly = document.createElement('div');
        fly.className = 'fly'; fly.style.cssText = `width:${S}px;height:${S}px;left:${x - S / 2}px;top:${y - S / 2}px`; fly.innerHTML = `<svg viewBox="-45 -45 90 90"><use href="${u.getAttribute('href')}" transform="${u.getAttribute('transform').replace(/translate\([^)]*\)/, '')}"/></svg>`; air.append(fly);
        const start = -y - S / 2, sway = Math.min(70, innerWidth * 0.16) * side, keys = []; for (let s = 0; s <= 20; s++) { const t = s / 20, away = 1 - t, down = 1 - away ** 1.7; keys.push({ transform: `translate(${(Math.sin(t * 7) * sway * away + (innerWidth / 2 - x) * 0.45 * away ** 2).toFixed(1)}px, ${(start * (1 - down)).toFixed(1)}px) rotate(${(Math.sin(t * 6) * 40 * away * side).toFixed(1)}deg) scale(${(1 + away * 0.75).toFixed(3)})` }); }
        await fly.animate(keys, { duration: 2300, easing: 'linear', fill: 'both' }).finished.catch(() => {});
        u.style.visibility = ''; fly.classList.add('glow'); each(++landed); fly.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 480, fill: 'both' }).finished.catch(() => {}).then(() => fly.remove());
      }));
    }
    await new Promise((ok) => setTimeout(ok, 500));
  } finally { todo.forEach((u) => (u.style.visibility = '')); air.remove(); }
}
