// Washing advice. Every list goes from the most robust to the most careful, so the strictest advice is the last one.
export const CARE = {
  wash: ['Washing', [['w60', 'Machine wash, up to 60°'], ['w40', 'Machine wash, up to 40°'], ['w30', 'Machine wash, up to 30°'], ['wool', 'Wool or gentle cycle, up to 30°'], ['hand', 'Hand wash, up to 30°'], ['no', 'Do not wash']]],
  dry: ['Drying', [['tumble', 'Tumble dry on low'], ['line', 'Hang to dry, no tumble dryer'], ['flat', 'Dry flat, no tumble dryer']]],
  iron: ['Ironing', [['high', 'Hot iron'], ['mid', 'Medium iron'], ['low', 'Cool iron or light steam'], ['no', 'Do not iron']]],
  bleach: ['Bleach', [['yes', 'Bleach is fine'], ['no', 'Do not bleach']]],
  clean: ['Dry cleaning', [['yes', 'Can be dry cleaned'], ['no', 'Do not dry clean']]],
};
const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
export const CARE_ICON = {
  wash: svg('<path d="M3 8l2.500 11h13L21 8M3.800 11c2-1.500 3.400-1.500 5.400 0s3.600 1.500 5.600 0 3.400-1.500 5.400 0"/>'),
  dry: svg('<path d="M4 4h16v16H4zM8 9c2.600 1.800 5.400 1.800 8 0M8 15h8"/>'),
  iron: svg('<path d="M3 18h18l-2-9H9M3 18c0-3 2.500-5 6-5h10.900"/>'),
  bleach: svg('<path d="M12 4l9 16H3z"/>'),
  clean: svg('<circle cx="12" cy="12" r="8.500"/><path d="M9 12h6"/>'),
};
const rank = (k, v) => CARE[k][1].findIndex(([id]) => id === v);
export const careText = (k, v) => CARE[k][1][rank(k, v)]?.[1] || '';
export const hasCare = (c) => !!c && Object.keys(CARE).some((k) => rank(k, c[k]) >= 0);
// A garment is as delicate as its most delicate yarn.
export function strictest(list) {
  const out = {};
  for (const k in CARE) { const r = Math.max(-1, ...list.map((c) => rank(k, c?.[k]))); if (r >= 0) out[k] = CARE[k][1][r][0]; }
  if (list.some((c) => c?.guess)) out.guess = true;
  return out;
}
// What is usual for a fibre. Always shown as a guess, because the label decides.
export function careForFiber(text) {
  const t = (text || '').toLowerCase(), base = { bleach: 'no' };
  if (/superwash|washable wool/.test(t)) return { ...base, wash: 'wool', dry: 'flat', iron: 'low', guess: true };
  if (/wool|alpaca|mohair|silk|cashmere|merino|angora|yak|camel/.test(t)) return { ...base, wash: 'hand', dry: 'flat', iron: 'low', guess: true };
  if (/viscose|bamboo|lyocell|modal/.test(t)) return { ...base, wash: 'wool', dry: 'flat', iron: 'low', guess: true };
  if (/acrylic|polyester|polyamide|nylon/.test(t)) return { ...base, wash: 'w30', dry: 'line', iron: 'no', guess: true };
  if (/cotton|linen|hemp/.test(t)) return { ...base, wash: 'w40', dry: 'flat', iron: 'mid', guess: true };
  return null;
}
