// Turns the text on a yarn label into form fields. Fixed rules, several languages, no network calls.
const FIBERS = [
  ['superwash wool', 'superwash[ -]*(?:wool|ull|uld|merino\\w*)'], ['merino wool', 'merino\\w*(?:[ -]*(?:wool|ull|uld|wolle))?'], ['baby alpaca', 'baby[ -]*al[pk]a[ck]+a'], ['alpaca', 'al[pk]a[ck]+a'], ['mohair', '(?:kid[ -]*)?mohair'],
  ['wool', '(?:virgin |pure |new |norsk |lambs)?(?:wool|ull|uld|wolle|schurwolle|laine|lana|villa)'], ['cashmere', '[ck]a[sc]h?[ck]?mere?|kasjmir|kaschmir'], ['silk', 'silk|silke|seide|soie|seta'], ['cotton', '(?:organic |mercerized )?cotton|bomull|bomuld|baumwolle|coton|cotone'],
  ['linen', 'linen|lin|hør|leinen'], ['hemp', 'hemp|hamp'], ['bamboo', 'bamboo|bambus?'], ['viscose', 'viscose|viskose'], ['lyocell', 'lyocell|tencel'], ['polyamide', 'poly ?amide?|nylon'], ['acrylic', 'acrylic|akryl|polyacryl|acryl'], ['polyester', 'polyester'], ['yak', 'yak'],
];
const BRANDS = ['Sandnes Garn', 'Drops', 'Garnstudio', 'Rauma', 'Dale Garn', 'Hillesvåg', 'Du Store Alpakka', 'Viking Garn', 'Gjestal', 'House of Yarn', 'Järbo', 'Novita', 'Permin', 'Isager', 'Filcolana', 'Knitting for Olive', 'Hobbii', 'BC Garn', 'Istex', 'Lang Yarns', 'Rowan', 'Cascade Yarns', 'Malabrigo', 'Lion Brand', 'Schachenmayr', 'Katia', 'Phildar', 'Debbie Bliss', 'Patons', 'Bernat', 'Red Heart', 'Paintbox', 'Scheepjes', 'Regia', 'Opal', 'Berroco'];
const num = (s) => Number(String(s).replace(',', '.'));
const bare = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

export function yarnWeight(meters, grams) { // standard groups, from metres per 100 g
  const m = grams ? (meters / grams) * 100 : 0;
  return !m ? '' : m > 600 ? 'Lace' : m > 350 ? 'Fingering' : m > 280 ? 'Sport' : m > 215 ? 'DK' : m > 180 ? 'Worsted' : m > 130 ? 'Aran' : 'Bulky';
}

function care(t) {
  const c = {};
  const deg = t.match(/\b([346]0)\s*(?:°|º|o\b|degrees|grader|c\b)/)?.[1];
  if (/do not wash|m.? ikke vaskes|skal ikke vaskes/.test(t)) c.wash = 'no';
  else if (/hand[ -]?wash|wash by hand|h.ndvask|vaskes for h.nd|handw[äa]sche/.test(t)) c.wash = 'hand';
  else if (/(?:wool|gentle|delicate) (?:cycle|wash|program\w*)|ull(?:vask|program\w*)|wollwaschgang/.test(t)) c.wash = 'wool';
  else if (deg || /machine wash|maskinvask|maschinenw/.test(t)) c.wash = 'w' + (deg || 30);
  if (/dry(?:ing)? flat|flat dry|lay flat|t.rkes? (?:flatt?|liggende)|liggetørk|liegend trocknen|plantørk/.test(t)) c.dry = 'flat';
  else if (/(?:do not|don't|no) tumble|ikke (?:i )?t.rketrom\w*|t.ler ikke t.rketrom/.test(t)) c.dry = 'line';
  else if (/tumble dry|t.rketrom/.test(t)) c.dry = 'tumble';
  if (/(?:do not|don't|no) (?:tumble dry or )?iron|ikke stryk|m.? ikke strykes/.test(t)) c.iron = 'no'; else if (/(?:cool|low|warm) iron|iron (?:on )?low|steam/.test(t)) c.iron = 'low';
  if (/(?:do not|don't|no|non)[ -](?:use )?(?:chlorine )?bleach|ikke blek|m.? ikke blekes|t.ler ikke bleking/.test(t)) c.bleach = 'no';
  if (/(?:do not|don't|no) dry[ -]?clean|ikke (?:kjemisk )?rens/.test(t)) c.clean = 'no'; else if (/dry[ -]?clean|kjemisk rens/.test(t)) c.clean = 'yes';
  return Object.keys(c).length ? c : null;
}

// lines: [{ text, size }] where size is the letter height, so the largest text can become the name.
export function parseLabel(lines) {
  const text = lines.map((l) => l.text).join('\n'), t = text.toLowerCase().replace(/[|]/g, ' '), out = {};
  const m = t.match(/\b(\d{2,4})\s*(?:m|mt|mtr|mts|met(?:er|re|res|ers)?)\b(?!\s*[x×*/]\s*\d+\s*(?:p|r|o)\b)(?!\s*m)/), yd = t.match(/\b(\d{2,4})\s*(?:yds?|yards?|y)\b/);
  if (m) out.meters = num(m[1]); else if (yd) out.meters = Math.round(num(yd[1]) * 0.9144);
  const g = [...t.matchAll(/\b(\d{2,4})\s*(?:g|gr|gram|grams|gramm)\b/g)].map((x) => num(x[1])).filter((x) => x >= 10 && x <= 1000);
  if (g.length) out.grams = g[0];
  const mm = t.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:mm)?\s*(?:[-–—]\s*(\d{1,2}(?:[.,]\d{1,2})?))?\s*mm\b/);
  if (mm && num(mm[1]) >= 1.5 && num(mm[1]) <= 25) out.needles = [mm[1], mm[2]].filter(Boolean).map((x) => String(num(x))).join('-') + ' mm';
  const gauge = t.match(/\b(\d{1,2})(?:\s*[-–]\s*\d{1,2})?\s*(?:sts?|stitches|masker|m|maschen)\b[^\n]{0,40}?\b10\s*(?:x\s*10\s*)?cm/) || t.match(/10\s*(?:x\s*10\s*)?cm\s*[=:]\s*(\d{1,2})\s*(?:sts?|stitches|masker|m)\b/);
  if (gauge) out.gauge = `${gauge[1]} sts = 10 cm`;
  const fib = [];
  for (const x of t.matchAll(/(\d{1,3})\s*[%٪]\s*([a-zæøåäöü][a-zæøåäöü -]{2,28})/g)) {
    const hit = FIBERS.map(([name, re]) => ({ name, at: x[2].search(new RegExp(`(?:^|\\b)(?:${re})`)) })).filter((h) => h.at >= 0 && h.at < 14)[0];
    if (hit && num(x[1]) <= 100 && !fib.some((q) => q.name === hit.name)) fib.push({ name: hit.name, n: num(x[1]) });
    if (fib.reduce((s, q) => s + q.n, 0) >= 100) break;
  }
  if (fib.length) out.fiber = fib.map((q) => `${q.n}% ${q.name}`).join(', ') + (/superwash/.test(t) && !fib.some((q) => /superwash/.test(q.name)) ? ', superwash' : '');
  const lot = text.match(/\b(?:dye ?lot|lot|parti|partie|batch|innfarging)\b\W*(?:no|nr)?\W*([A-Z]?\d[\dA-Z/-]{1,9})/i), shade = text.match(/\b(?:colou?r|col|shade|farge|farve|farbe|fv|coloris)\b\W*(?:no|nr)?\W*([A-Z]?\d[\dA-Z]{0,6})\b/i);
  if (lot) out.lot = lot[1]; if (shade) out.shade = shade[1];
  const named = [['Lace', /\blace\b/], ['Fingering', /\bfingering\b|\bsock yarn\b/], ['Sport', /\bsport\b/], ['DK', /\bdk\b|double knit/], ['Worsted', /\bworsted\b/], ['Aran', /\baran\b/], ['Bulky', /\bbulky\b|\bchunky\b/]].find(([, re]) => re.test(t));
  out.weight = named ? named[0] : yarnWeight(out.meters, out.grams); if (!out.weight) delete out.weight;
  const c = care(t); if (c) out.care = c;
  const flat = bare(text); let brand = BRANDS.find((b) => flat.includes(bare(b)) && (bare(b).length > 5 || new RegExp(`\\b${b}\\b`, 'i').test(text)));
  const info = /\d\s*(?:%|g\b|m\b|mm\b|cm\b|yd|°)|wash|vask|iron|bleach|tumble|lot\b|colou?r|farge|made in|www|\.com|\.no|garanti|needle|\bpinne|gauge|strikkefasthet|^\W*[\d\W]+$/i;
  const cand = lines.filter((l) => l.text.replace(/[^\p{L}]/gu, '').length >= 3 && l.text.trim().length <= 34 && !info.test(l.text) && !(brand && bare(l.text).includes(bare(brand)))).sort((a, b) => b.size - a.size);
  const nice = (l) => l.text.replace(/[^\p{L}\p{N} '&-]/gu, '').trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s-])\p{L}/gu, (x) => x.toUpperCase());
  if (cand[0]) out.name = nice(cand[0]);
  // no known maker: a smaller line right above or below the name is usually the brand
  if (!brand && cand[1]) { const i = lines.indexOf(cand[0]), near = [lines[i - 1], lines[i + 1]].find((l) => cand.includes(l) && l.text.replace(/\W/g, '').length > 3); if (near) brand = nice(near); }
  if (brand) out.brand = brand;
  return out;
}
