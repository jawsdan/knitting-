// Yarns to choose from by name. Only plain facts from the makers: what it is made of, weight, length, needles, gauge and washing.
// [name, thickness, fiber, grams, meters, needles in mm, stitches per 10 cm, care: wash dry]
import { CARE } from './care.js';
const MAKERS = {
  Drops: [
    ['Air', 'Aran', '65% alpaca, 28% polyamide, 7% wool', 50, 150, 5, 17, 'hand flat'],
    ['Alaska', 'Aran', '100% wool', 50, 70, 5, 17, 'hand flat'],
    ['Alpaca', 'Fingering', '100% alpaca', 50, 167, 3, 24, 'hand flat'],
    ['Alpaca Bouclé', 'Aran', '80% alpaca, 15% wool, 5% polyamide', 50, 140, 5, 17, 'hand flat'],
    ['Andes', 'Bulky', '65% wool, 35% alpaca', 100, 90, 9, 10, 'hand flat'],
    ['Baby Merino', 'Fingering', '100% merino wool, superwash', 50, 175, 3, 24, 'w40 flat'],
    ['BabyAlpaca Silk', 'Sport', '70% alpaca, 30% silk', 50, 167, 3.5, 23, 'hand flat'],
    ['Belle', 'DK', '53% cotton, 33% viscose, 14% linen', 50, 120, 4, 21, 'w30 flat'],
    ['Big Merino', 'Aran', '100% merino wool, superwash', 50, 75, 5, 17, 'w40 flat'],
    ['Bomull-Lin', 'Aran', '53% cotton, 47% linen', 50, 85, 5, 17, 'w40 flat'],
    ['Brushed Alpaca Silk', 'Aran', '77% alpaca, 23% silk', 25, 140, 5, 17, 'hand flat'],
    ['Cotton Light', 'DK', '50% cotton, 50% polyester', 50, 105, 4, 21, 'w40 flat'],
    ['Cotton Merino', 'DK', '50% merino wool, 50% cotton, superwash', 50, 110, 4, 21, 'w40 flat'],
    ['Daisy', 'DK', '100% merino wool', 50, 110, 4, 21, 'hand flat'],
    ['Delight', 'Fingering', '75% wool, 25% polyamide, superwash', 50, 175, 3.5, 23, ''],
    ['Fabel', 'Fingering', '75% wool, 25% polyamide, superwash', 50, 205, 3, 24, 'w40 flat'],
    ['Fiesta', 'DK', '75% wool, 25% polyamide, superwash', 50, 110, 4, 21, 'w40 flat'],
    ['Flora', 'Fingering', '65% wool, 35% alpaca', 50, 210, 3, 24, 'hand flat'],
    ['Karisma', 'DK', '100% wool, superwash', 50, 100, 4, 21, 'w40 flat'],
    ['Kid-Silk', 'Lace', '75% mohair, 25% silk', 25, 210, 3.5, 23, 'hand flat'],
    ['Lace', 'Lace', '70% alpaca, 30% silk', 50, 400, 3.5, 23, ''],
    ['Lima', 'DK', '65% wool, 35% alpaca', 50, 100, 4, 21, 'hand flat'],
    ['Loves You 7', 'Fingering', '100% cotton', 50, 170, 3.5, 23, 'w40 flat'],
    ['Loves You 9', 'Sport', '100% cotton', 50, 125, 3, 24, ''],
    ['Melody', 'Bulky', '71% alpaca, 25% wool, 4% polyamide', 50, 140, 8, 12, 'hand flat'],
    ['Merino Extra Fine', 'DK', '100% merino wool, superwash', 50, 105, 4, 21, 'w40 flat'],
    ['Muskat', 'DK', '100% cotton', 50, 100, 4, 21, 'w40 flat'],
    ['Nepal', 'Aran', '65% wool, 35% alpaca', 50, 75, 5, 17, 'hand flat'],
    ['Nord', 'Fingering', '45% alpaca, 30% polyamide, 25% wool', 50, 170, 3, 24, 'hand flat'],
    ['Paris', 'Aran', '100% cotton', 50, 75, 5, 17, 'w60 flat'],
    ['Polaris', 'Bulky', '100% wool', 100, 36, 12, 8, 'hand flat'],
    ['Safran', 'Fingering', '100% cotton', 50, 160, 3, 24, 'w40 flat'],
    ['Sky', 'DK', '74% alpaca, 18% polyamide, 8% wool', 50, 190, 4, 21, 'hand flat'],
    ['Snow', 'Bulky', '100% wool', 50, 50, 9, 10, 'hand flat'],
    ['Soft Tweed', 'DK', '50% wool, 25% alpaca, 25% viscose', 50, 130, 4, 21, 'hand flat'],
    ['Wish', 'Bulky', '50% alpaca, 33% cotton, 17% wool', 50, 70, 9, 10, 'hand flat'],
  ],
};
export const YARNS = Object.entries(MAKERS).flatMap(([brand, list]) => list.map(([name, weight, fiber, grams, meters, needles, gauge, care]) => {
  if (!care) return { name, brand, weight, fiber, grams, meters, needles: `${needles} mm`, gauge }; // washing not known for sure
  const c = {}; for (const w of care.split(' ')) for (const k of ['wash', 'dry']) if (CARE[k][1].some(([id]) => id === w)) c[k] = w;
  return { name, brand, weight, fiber, grams, meters, needles: `${needles} mm`, gauge, care: c };
}));
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
const key = (y) => plain(y.brand) + '|' + plain(y.name);
// Every word typed must start a word in the maker or the name. Names that start with it come first. Your own yarns count too.
export function findYarn(text, own = []) {
  const q = plain(text), words = q.split(' ').filter(Boolean), have = new Set(YARNS.map(key)), all = [...YARNS];
  for (const y of own) if (y.name && !have.has(key(y))) { have.add(key(y)); all.push({ ...y, own: true }); }
  const hit = (y) => { const t = ' ' + plain(y.brand) + ' ' + plain(y.name); return words.every((w) => t.includes(' ' + w)); };
  return all.filter(hit).sort((a, b) => plain(b.name).startsWith(q) - plain(a.name).startsWith(q) || a.name.localeCompare(b.name));
}
