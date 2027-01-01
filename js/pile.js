// The yarn you have used, on the shelves of your own yarn shop: one ball per skein, in the color you knitted with.
// There is a section for every kind of yarn, and in it a shelf for every color.
import { photoOf } from './prints.js';

export const GOALS = [1, 5, 10, 25, 50, 100, 200, 365, 500, 1000];

const mix = (hex, to, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const strands = (from, step, n, bend) => Array.from({ length: n }, (_, i) => { const y = (from + step * i).toFixed(1); return `M-28 ${y}Q0 ${(y - bend).toFixed(1)} 28 ${y}`; }).join('');
const band = (y, h, bend) => `M-28 ${y}Q0 ${y - bend} 28 ${y}V${y + h}Q0 ${y + h - bend} -28 ${y + h}Z`;
const safe = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : '#d8c4a8');
// Printed yarn has several colors, as a list with commas. Everything else has one.
const several = (u) => { const l = String(u.colors || '').split(',').filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toLowerCase()); l.photo = photoOf(u.colors); return l.length > 1 ? l : null; };
export const paint = (u) => { const l = several(u || {}); return l ? `${l.photo ? `url(${l.photo}) center / cover, ` : ''}linear-gradient(135deg, ${l.map((c, i) => `${c} ${Math.round((i + 0.2) * 100 / l.length)}% ${Math.round((i + 0.8) * 100 / l.length)}%`).join(', ')})` : u?.color || ''; };
export const shelfOf = (u) => (several(u) ? 'Multicolor' : colorOf(u.color));
const DEFS = `<radialGradient id="ps" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a160e" stop-opacity=".3"/></radialGradient><linearGradient id="pf" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a160e" stop-opacity=".32"/></linearGradient><clipPath id="pb"><circle r="25"/></clipPath><clipPath id="pw"><rect x="-41" y="-18" width="82" height="36" rx="17"/></clipPath>`;

// The thread itself, strand by strand, in the colors of a print. Every strand changes color on its way.
const print = (l, from, step, n, bend, at) => Array.from({ length: n }, (_, i) => { const y = from + step * i, c = (k) => l[(i * 3 + k + at) % l.length], xy = (x) => `${x} ${(y - bend * (1 - (x / 28) ** 2) / 2).toFixed(1)}`; return [[-28, -11], [-11, 8], [8, 28]].map(([a, b], k) => `<path d="M${xy(a)}Q${(a + b) / 2} ${(y - bend * (1 - ((a + b) / 56) ** 2) / 2 - bend * ((b - a) / 56) ** 2 / 2).toFixed(1)} ${xy(b)}" stroke="${c(k)}"/>`).join(''); }).join('');
const photo = (l, w, h) => `<image href="${l.photo}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`;
// Smooth yarn is wound into a round ball. Fluffy yarn is sold as a long, soft skein.
const round = (c, line, l) => (l?.photo ? `<g clip-path="url(#pb)"><circle r="25" fill="${c}"/>${photo(l, 50, 50)}<g fill="#fff" fill-opacity=".14" stroke="${line}" stroke-width="1"><path d="${band(3, 15, 13)}" transform="rotate(-38)"/><path d="${band(-9, 15, 12)}" transform="rotate(14)"/></g></g><circle r="25" fill="url(#ps)" stroke="${line}" stroke-width=".8"/>` : `<g clip-path="url(#pb)"><circle r="25" fill="${c}"/>${l ? `<g transform="rotate(62)" fill="none" stroke-width="5.2">${print(l, -19.6, 4.8, 12, -12, 0)}</g>` : ''}<path d="${strands(-22, 4.8, 13, -12)}" transform="rotate(62)" fill="none" stroke="${line}" stroke-width="1.1"/>
  <g transform="rotate(-38)"><path d="${band(3, 15, 13)}" fill="${mix(c, '#ffffff', 0.13)}"/>${l ? `<g fill="none" stroke-width="3.3">${print(l, 4.5, 3, 5, 13, 1)}</g>` : ''}<path d="${strands(3, 3, 6, 13)}" fill="none" stroke="${line}" stroke-width="1.1"/></g><g transform="rotate(14)"><path d="${band(-9, 15, 12)}" fill="${mix(c, '#ffffff', 0.24)}"/>${l ? `<g fill="none" stroke-width="3.3">${print(l, -7.5, 3, 5, 12, 2)}</g>` : ''}<path d="${strands(-9, 3, 6, 12)}" fill="none" stroke="${line}" stroke-width="1.1"/></g></g><circle r="25" fill="url(#ps)" stroke="${line}" stroke-width=".8"/>`);
const HAIR = Array.from({ length: 46 }, (_, i) => { const a = i * 2.399, x = Math.cos(a), y = Math.sin(a), s = 3 + (i * 7) % 5; return `M${(x * 38).toFixed(1)} ${(y * 16).toFixed(1)}q${(x * s + y * 3).toFixed(1)} ${(y * s * 0.7).toFixed(1)} ${(x * s * 0.9).toFixed(1)} ${(y * s * 0.9 - x * 2).toFixed(1)}`; }).join('');
const WAVES = Array.from({ length: 9 }, (_, i) => { const y = -15 + i * 3.8; return `M-42 ${y}C-20 ${y - 5 + (i % 3) * 3} 14 ${y + 6 - (i % 2) * 5} 42 ${y - 2}`; }).join('');
const long = (c, line, l) => `<path d="${HAIR}" fill="none" stroke="${mix(c, '#ffffff', 0.2)}" stroke-width="1" stroke-linecap="round"/><g clip-path="url(#pw)"><rect x="-41" y="-18" width="82" height="36" fill="${c}"/>${l ? l.map((q, i) => `<path d="M${(-41 + (i * 82) / l.length).toFixed(1)} -18h${(82 / l.length + 0.5).toFixed(1)}l6 36h-${(82 / l.length + 0.5).toFixed(1)}z" fill="${q}"/>`).join('') : ''}<path d="${WAVES}" fill="none" stroke="${line}" stroke-width="1" opacity=".6"/><path d="${WAVES}" transform="translate(3 1.7)" fill="none" stroke="${mix(c, '#ffffff', 0.4)}" stroke-width="1.2" opacity=".7"/></g><rect x="-41" y="-18" width="82" height="36" rx="17" fill="url(#pf)"/>`;

const KINDS = [ // the first one that fits decides, so a wool and mohair blend is with the fluffy ones
  ['Mohair & alpaca', /mohair|alpa[ck]|angora|cashmere|kashmir|kasjmir|brushed|suri/i], ['Cotton & linen', /cotton|bomull|linen|\blin\b|hemp|hamp|bamboo|bambus|viscose|viskose|tencel|lyocell/i],
  ['Silk', /silk|silke/i], ['Wool', /wool|\bull\b|ull\b|merino|lamb|highland|shetland|yak/i], ['Acrylic & blends', /acryl|akryl|polyester|polyamid|nylon|elastan/i]];
export const kindOf = (u) => (KINDS.find(([, re]) => re.test(u.fiber || '')) || KINDS.find(([, re]) => re.test(u.name || '')) || ['Other yarn'])[0];
export const ORDER = ['Wool', 'Mohair & alpaca', 'Cotton & linen', 'Silk', 'Acrylic & blends', 'Other yarn'];
export const COLORS = ['White', 'Beige', 'Yellow', 'Orange', 'Red', 'Pink', 'Purple', 'Blue', 'Turquoise', 'Green', 'Brown', 'Gray', 'Black', 'Multicolor'];
export function colorOf(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(safe(hex).slice(i, i + 2), 16) / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2, s = hi ? d / hi : 0;
  const h = d ? (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0, warm = h >= 15 && h < 70;
  if (hi < 0.2) return 'Black'; if (l > 0.88 && s < 0.14) return 'White'; if (s < 0.13) return 'Gray';
  if (warm && s < 0.48 && l > 0.6) return 'Beige'; if (h >= 10 && h < 50 && (hi < 0.62 || (s < 0.6 && l < 0.61))) return 'Brown';
  if (h < 12 || h >= 345) return l > 0.68 ? 'Pink' : 'Red'; if (h < 42) return 'Orange'; if (h < 68) return 'Yellow'; if (h < 158) return 'Green'; if (h < 196) return 'Turquoise'; if (h < 250) return 'Blue'; if (h < 300) return 'Purple'; return 'Pink';
}

const CW = 110, CH = 106; // one shelf
const spot = (i, wide) => (wide ? [i % 2 ? 80 : 30, CH - 12.5 - Math.floor(i / 2) * 23] : [20.5 + (i % 3) * 34.5, CH - 17 - Math.floor(i / 3) * 32.5]);
const WIDE = (kind) => kind === 'Mohair & alpaca';
const inShelf = (kind) => (WIDE(kind) ? 8 : 9);

// list: [{ color, n, name, fiber, from }], oldest first. What is left over of a skein becomes a smaller ball.
// fresh: how many entries at the end of the list were just used; their balls are marked so they can fall into place.
export function shop(list, fresh = 0) {
  const art = new Map(), all = new Map(); let balls = 0;
  list.forEach((u, at) => { const kind = kindOf(u), key = shelfOf(u), c = safe(u.color), l = several(u); if (!all.has(kind)) all.set(kind, new Map()); const m = all.get(kind); if (!m.has(key)) m.set(key, []);
    for (let n = u.n; n > 0.05; n -= 1) { balls++; m.get(key).push({ c, l, s: n >= 0.95 ? 1 : 0.62 + 0.38 * n, fresh: at >= list.length - fresh }); } });
  const cube = (kind, key, group, n) => { const wide = WIDE(kind); return `<button class="cube" data-shelf="${kind}|${key}" aria-label="${key}, ${n}"><svg viewBox="0 0 ${CW} ${CH}" aria-hidden="true">${group.map((b, i) => { const id = `y${wide ? 'w' : ''}${(b.l || [b.c]).map((q) => q.slice(1)).join('')}`, [x, y] = spot(i, wide); art.set(id, [b.c, wide, b.l]); return `<use href="#${id}"${b.fresh ? ' class="fresh"' : ''} transform="translate(${x} ${(y + (1 - b.s) * (wide ? 11 : 16)).toFixed(1)}) scale(${(b.s * (wide ? 0.58 : 0.66)).toFixed(3)}) rotate(${wide ? (i * 5) % 7 - 3 : (i * 47) % 180 - 90})"/>`; }).join('')}</svg></button>`; };
  const html = ORDER.filter((k) => all.has(k)).map((kind) => { const per = inShelf(kind), m = all.get(kind); let n = 0, total = 0; const cubes = COLORS.filter((k) => m.has(k)).flatMap((key) => { const l = m.get(key), out = []; total += l.length; for (let i = 0; i < l.length; i += per) { out.push(cube(kind, key, l.slice(i, i + per), l.length)); n++; } return out; });
    while (n++ % 3) cubes.push('<span class="cube"></span>'); // room for more
    return `<section class="rack"><h3><span>${kind}</span></h3><div>${cubes.join('')}</div></section>`; }).join('');
  return { balls, html: `<svg class="yarns" aria-hidden="true"><defs>${DEFS}${[...art].map(([id, [c, wide, l]]) => `<g id="${id}">${(wide ? long : round)(c, mix(c, c === '#000000' || colorOf(c) === 'Black' ? '#ffffff' : '#2a160e', 0.3), l)}</g>`).join('')}</defs></svg><div class="shop">${html || `<section class="rack"><h3><span>Your first yarn</span></h3><div>${'<span class="cube"></span>'.repeat(6)}</div></section>`}</div>` };
}

// The newest balls on one plank, for the start page.
export function plank(list, most = 9) {
  const last = []; for (let i = list.length - 1; i >= 0 && last.length < most; i--) for (let n = list[i].n; n > 0.05 && last.length < most; n -= 1) last.unshift([safe(list[i].color), n >= 0.95 ? 1 : 0.62 + 0.38 * n, several(list[i])]);
  return `<svg class="plank" viewBox="0 0 340 50" role="img" aria-label="Your newest balls of yarn"><defs>${DEFS}</defs>${last.map(([c, s, l], i) => `<g transform="translate(${20 + i * 37.5} ${(41 - 18 * s).toFixed(1)}) scale(${(0.72 * s).toFixed(3)}) rotate(${(i * 47) % 180 - 90})">${round(c, mix(c, colorOf(c) === 'Black' ? '#ffffff' : '#2a160e', 0.3), l)}</g>`).join('')}<rect y="41" width="340" height="9" rx="2" fill="#c99a62"/><path d="M0 42h340" stroke="#e5bf8c" stroke-width="2"/></svg>`;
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
