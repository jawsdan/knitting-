// Yarns to choose from by name. Only plain facts from the makers: what it is made of, weight, length, needles, gauge and washing.
// [name, thickness, fiber, grams, meters, needles in mm, stitches per 10 cm, care: wash dry]. Empty where the sources do not agree.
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
  'Sandnes Garn': [
    ['Alpakka Silke', 'Fingering', '70% baby alpaca, 30% silk', 50, 200, '3', 27, 'hand flat'],
    ['Alpakka Ull', 'Worsted', '65% alpaca, 35% wool', 50, 100, '3.5-5', 20, 'hand flat'],
    ['Atlas', 'Worsted', '70% Norwegian lambswool, 30% merino wool', 50, 108, '4', 18, 'hand flat'],
    ['Babyull Lanett', 'Fingering', '100% merino wool, superwash', 50, 175, '2.5-3', 28, 'w40 flat'],
    ['Ballerina Chunky Mohair', 'Bulky', '77% mohair, 18% wool, 5% polyamide', 50, 135, '5-7', 14, 'hand flat'],
    ['Børstet Alpakka', 'Bulky', '96% alpaca, 4% nylon', 50, 110, '5-7', 14, 'wool flat'],
    ['Cashmere', 'Fingering', '100% cashmere', 25, 110, '3.5-4.5', 23, 'hand flat'],
    ['Double Sunday', 'DK', '100% merino wool', 50, 108, '3.5-4', 21, 'wool flat'],
    ['Fritidsgarn', 'Bulky', '100% Norwegian wool', 50, 70, '5.5', 15, 'hand flat'],
    ['KlompeLompe Merinoull', 'DK', '100% merino wool, superwash', 50, 105, '3.5', 22, 'wool flat'],
    ['KlompeLompe Tynn Merinoull', 'Fingering', '100% merino wool, superwash', 50, 175, '3', 27, 'wool flat'],
    ['Kos', 'Aran', '62% alpaca, 29% nylon, 9% wool', 50, 150, '4.5-5.5', 17, 'wool flat'],
    ['Line', 'DK', '53% cotton, 33% viscose, 14% linen', 50, 110, '4', 20, 'w30 flat'],
    ['Mandarin Petit', 'Fingering', '100% cotton', 50, 180, '3', 27, 'w60 line'],
    ['Merinoull', 'DK', '100% merino wool', 50, 105, '3.5', 22, 'wool flat'],
    ['Mini Alpakka', 'Fingering', '100% alpaca', 50, 150, '3', 27, 'wool flat'],
    ['Paljett', 'Sport', '55% cotton, 45% polyester', 50, 140, '2.5-3', 23, 'hand flat'],
    ['Peer Gynt', 'DK', '100% Norwegian wool', 50, 91, '3.5-4', 22, 'wool flat'],
    ['Perfect', 'DK', '80% wool, 20% nylon, superwash', 50, 100, '3.5', 22, 'w40 line'],
    ['Poppy', 'Bulky', '50% alpaca, 35% cotton, 15% merino wool', 50, 110, '5.5-7', 0, 'hand flat'],
    ['Sisu', 'Fingering', '80% wool, 20% nylon, superwash', 50, 175, '2.5-3', 27, 'w40'],
    ['Smart', 'DK', '100% wool, superwash', 50, 100, '3.5-4', 21, 'w40'],
    ['Sunday', 'Fingering', '100% merino wool', 50, 235, '3', 28, 'wool flat'],
    ['Tresko', 'DK', '80% wool, 20% nylon', 50, 105, '3-3.5', 24, 'wool'],
    ['Tynn Line', 'Fingering', '53% cotton, 33% viscose, 14% linen', 50, 220, '3', 27, ''],
    ['Tynn Merinoull', 'Fingering', '100% merino wool, superwash', 50, 175, '3', 27, 'wool flat'],
    ['Tynn Peer Gynt', 'Fingering', '100% Norwegian wool', 50, 205, '3', 27, 'wool flat'],
    ['Tynn Silk Mohair', 'Lace', '57% mohair, 28% silk, 15% wool', 25, 212, '3-5', 21, 'hand flat'],
  ],
  'Viking Garn': [
    ['Alpaca Bris', 'Bulky', '60% baby alpaca, 29% nylon, 11% merino wool', 50, 150, '6-7', 15, 'hand flat'],
    ['Alpaca Fine', 'Fingering', '85% alpaca, 15% wool', 50, 166, '3', 28, 'wool flat'],
    ['Alpaca Liten Storm', 'Sport', '40% alpaca, 40% merino wool, 20% nylon', 50, 175, '3', 25, 'wool flat'],
    ['Alpaca Storm', 'DK', '40% alpaca, 40% merino wool, 20% nylon', 50, 133, '3.5-4', 22, 'wool flat'],
    ['Baby Ull', 'Fingering', '100% merino wool, superwash', 50, 175, '3', 28, 'w40 flat'],
    ['Bamboo', 'DK', '50% bamboo, 50% cotton', 50, 110, '3.5-4', 22, 'w40 flat'],
    ['Bjørk', 'Sport', '90% cotton, 10% merino wool', 50, 147, '3', 25, 'w40 flat'],
    ['Eco Highland Wool', 'Worsted', '100% wool', 50, 110, '4-4.5', 20, 'wool flat'],
    ['Frøya', 'Sport', '80% wool, 20% nylon, superwash', 50, 125, '3-3.5', 25, ''],
    ['Kid-Silk', 'Lace', '77% mohair, 23% silk', 25, 200, '3', 24, 'hand flat'],
    ['Linus', 'Worsted', '50% linen, 50% cotton', 50, 95, '', 0, ''],
    ['Lovikka', 'Bulky', '100% highland merino wool', 100, 60, '10', 10, 'wool flat'],
    ['Merino', 'DK', '100% merino wool, superwash', 50, 105, '3.5', 0, ''],
    ['Mohrino', 'Bulky', '50% mohair, 41% merino wool, 9% polyamide', 50, 100, '', 0, ''],
    ['Nordlys', 'Fingering', '75% wool, 25% nylon, superwash', 100, 350, '2.5-3', 28, 'wool flat'],
    ['Odin', 'Aran', '100% wool, superwash', 100, 150, '5.5', 0, 'w40'],
    ['Sportsragg', 'DK', '60% wool, 20% nylon, 20% acrylic', 50, 100, '3-3.5', 23, 'wool flat'],
    ['Superwash', 'DK', '100% wool, superwash', 50, 100, '3.5', 23, 'w40 flat'],
    ['Viking Wool', 'Worsted', '100% highland merino wool', 50, 100, '4.5-5', 18, 'wool flat'],
    ['Vår', 'Worsted', '100% cotton', 50, 80, '4-4.5', 0, ''],
  ],
};
export const BRANDS = Object.keys(MAKERS);
export const YARNS = Object.entries(MAKERS).flatMap(([brand, list]) => list.map(([name, weight, fiber, grams, meters, needles, gauge, care]) => {
  const y = { name, brand, weight, fiber, grams, meters, needles: needles ? `${needles} mm` : '', gauge: gauge || '' }; if (!care) return y; // washing not known for sure
  y.care = {}; for (const w of care.split(' ')) for (const k of ['wash', 'dry']) if (CARE[k][1].some(([id]) => id === w)) y.care[k] = w;
  return y;
}));
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ø/g, 'o').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, ' ').trim();
const key = (y) => plain(y.brand) + '|' + plain(y.name);
// Every word typed must start a word in the maker or the name. Names that start with it come first. Your own yarns count too.
export function findYarn(text, own = [], brand = '') {
  const q = plain(text), words = q.split(' ').filter(Boolean), have = new Set(YARNS.map(key)), all = [...YARNS];
  for (const y of own) if (y.name && !have.has(key(y))) { have.add(key(y)); all.push({ ...y, own: true }); }
  const hit = (y) => { const t = ' ' + plain(y.brand) + ' ' + plain(y.name); return words.every((w) => t.includes(' ' + w)); };
  return all.filter((y) => (!brand || y.brand === brand) && hit(y)).sort((a, b) => plain(b.name).startsWith(q) - plain(a.name).startsWith(q) || a.name.localeCompare(b.name));
}
