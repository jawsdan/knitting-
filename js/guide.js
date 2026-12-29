// Pattern reader: finds sizes, picks the numbers for the chosen size, splits the text into steps
// and explains abbreviations. Fixed rules, no network calls. Reads English and Norwegian patterns.

const NUM = String.raw`\d+(?:[.,]\d+)?(?:\s?[½¼¾])?`;
// 88 (96, 104) 112  |  88 (96) 104 (112)  |  88/96/104  |  88-96-104
const GROUP = new RegExp(String.raw`${NUM}(?:\s*[(\[,/)\]–-](?:\s*[(\[,/)\]–-])*\s*${NUM})+(?:\s*[)\]])?`, 'g');
const SIZE = /\b(?:\d?XXS|XS|S|M|L|X{1,4}L|\dXL|one size)\b/gi;

export function parseSizes(s) {
  if (!s) return [];
  const letters = s.match(SIZE);
  if (letters && letters.length > 1) return [...new Set(letters.map((x) => x.toUpperCase()))];
  // ages and numbers: "2 (4, 6, 8) år", "36-38-40"
  const out = s.split(/[()[\],;|]+|\s[-–]\s|(?<=\d)[-–/](?=\d)/).map((x) => x.trim()).filter((x) => x && x.length < 14);
  return out.length > 1 ? out : [];
}

export function findSizes(text) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/(?:^|[.;]\s)\W*(?:available |finished )?(?:sizes?|størrelser?|storleker?|str)\b\.?\s*:?\s*(.*)$/i);
    if (!m) continue;
    for (const c of [m[1], lines[i + 1] || '']) {
      const s = parseSizes(c.replace(/\s*(?:cm|inches|in|years|months|år|mnd)\b.*$/i, ''));
      if (s.length > 1 && s.length < 16) return s;
    }
  }
  return [];
}

// Splits text into parts { t, hit, all }. hit = the number picked for size idx of n.
export function pickSize(text, n, idx) {
  const out = []; let last = 0;
  if (n > 1) for (const m of text.matchAll(GROUP)) {
    let raw = m[0], tail = '';
    if (/[)\]]$/.test(raw) && (raw.match(/[(\[]/g) || []).length < (raw.match(/[)\]]/g) || []).length) { tail = raw.slice(-1); raw = raw.slice(0, -1); }
    const plainDash = !/[(\[,/]/.test(raw);
    if (n === 2 && plainDash) continue; // "2-3" is usually a range
    let nums = raw.match(new RegExp(NUM, 'g'));
    if (nums.length !== n) nums = raw.match(/\d+/g); // "96,104" without a space is two numbers
    if (nums.length !== n) continue;
    if (m.index > last) out.push({ t: text.slice(last, m.index) });
    out.push({ t: nums[idx], hit: true, all: raw });
    if (tail) out.push({ t: tail });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}

const MARK = /^(?:(?:next\s+)?(?:rows?|rnds?|rounds?|rad|omg|omgang|pinne|step|steg|trinn)\.?\s*\d|[rp]\.?\s*\d+\s*[:.]|\d{1,2}[.)]\s|[•*–-]\s)/i;
const letters = (s) => s.replace(/[^A-Za-zÆØÅæøåÄÖäö]/g, '');

export function splitSteps(text) {
  const lines = text.replace(/\u00ad/g, '').split(/\n|\f/).map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l && !/^[-–\s]*\d{1,3}[-–\s]*$/.test(l) && !/^(?:page|side)\s*\d+/i.test(l) && !(l.length < 100 && /©|copyright|www\.|https?:/i.test(l)));
  const lens = lines.map((l) => l.length).sort((a, b) => a - b), typical = lens[Math.floor(lens.length * 0.75)] || 60;
  const steps = []; let ended = true;
  for (const l of lines) {
    const w = letters(l);
    const head = !MARK.test(l) && l.length <= 45 && w.length > 2 && ((w === w.toUpperCase() && !/[.,;]$/.test(l)) || (/:$/.test(l) && l.length <= 32) || (ended && l.length <= 30 && !/:\s/.test(l) && /^[A-ZÆØÅ]/.test(l) && !/[.,;:)\d]$/.test(l)));
    const prev = steps[steps.length - 1];
    if (head) steps.push({ t: l.replace(/:$/, ''), head: true });
    else if (!prev || prev.head || ended || MARK.test(l) || (/\)$/.test(prev.t) && /^[A-ZÆØÅ]/.test(l))) steps.push({ t: l });
    else prev.t = /[a-zæøå]-$/.test(prev.t) && /^[a-zæøå]/.test(l) ? prev.t.slice(0, -1) + l : prev.t + ' ' + l;
    ended = head || /[.!:]$/.test(l) || l.length < typical * 0.6;
  }
  return steps;
}

export function language(text) {
  const c = (re) => (text.match(re) || []).length;
  return c(/\b(?:og|masker|pinne[nr]?|omg|strikk|rett|vrang|fell|hekle?|stoff|sy|til)\b/gi) > c(/\b(?:and|the|stitch(?:es)?|rows?|knit|with|sts?|fabric|to)\b/gi) ? 'no' : 'en';
}

// Suggestions for the form. Only what the text states clearly.
export function details(text) {
  const flat = text.replace(/\s+/g, ' ');
  const gauge = flat.match(/\d+(?:[.,]\d+)?\s*(?:sts?|stitches|masker|m|fm|sc|dc)\b[^.]{0,60}?(?:10\s*(?:x\s*10\s*)?cm|4\s*(?:"|”|in(?:ch(?:es)?)?\b))/i);
  const mm = [...new Set([...flat.matchAll(/\b(\d{1,2}(?:[.,]\d+)?)\s*mm\b/gi)].map((m) => m[1].replace(',', '.')))].filter((x) => +x >= 1.5 && +x <= 20).slice(0, 4);
  const low = flat.toLowerCase();
  const weight = [['Lace', /\blace[- ]?weight\b/], ['Fingering', /\bfingering\b|\bsock weight\b/], ['Sport', /\bsport[- ]?weight\b/], ['DK', /\bdk\b|double knitting/], ['Worsted', /\bworsted\b/], ['Aran', /\baran\b/], ['Bulky', /\bbulky\b|\bchunky\b/]].find(([, re]) => re.test(low));
  return { sizes: findSizes(text), gauge: gauge ? gauge[0].trim() : '', tools: mm.map((x) => x + ' mm').join(', '), weight: weight ? weight[0] : '' };
}

const K = 'Knitting', C = 'Crochet', S = 'Sewing', F = 'Felting';
// [regex, language, craft, explanation]
const TERMS = [
  [/\bk(\d+)tog\b/i, 'en', K, (m) => `Knit ${m[1]} stitches together. Decreases ${m[1] - 1} and leans right.`],
  [/\bp(\d+)tog\b/i, 'en', K, (m) => `Purl ${m[1]} stitches together. Decreases ${m[1] - 1}.`],
  [/\bssk\b/i, 'en', K, 'Slip 2 stitches knitwise, one at a time, then knit them together through the back. Decreases 1 and leans left.'],
  [/\bskp\b|\bpsso\b/i, 'en', K, 'Slip 1 stitch, work the next as written, then pass the slipped stitch over. Decreases 1.'],
  [/\bk(\d+)\b/i, 'en', K, (m) => `Knit ${m[1]}.`],
  [/\bp(\d+)\b/i, 'en', K, (m) => `Purl ${m[1]}.`],
  [/\byo\b|\byarn over\b/i, 'en', K, 'Wrap the yarn over the needle. Makes 1 new stitch and a hole.'],
  [/\bm1l\b/i, 'en', K, 'Make 1 leaning left: lift the strand between stitches from the front and knit it through the back loop.'],
  [/\bm1r\b/i, 'en', K, 'Make 1 leaning right: lift the strand between stitches from the back and knit it through the front loop.'],
  [/\bm1\b/i, 'en', K, 'Make 1 new stitch from the strand between two stitches.'],
  [/\bkfb\b/i, 'en', K, 'Knit into the front and then the back of the same stitch. Increases 1.'],
  [/\bsl\s?\d+\b|\bslip\b/i, 'en', K, 'Move the stitch to the right needle without working it.'],
  [/\btbl\b/i, 'en', K, 'Work through the back loop, which twists the stitch.'],
  [/\bwyif\b/i, 'en', K, 'With the yarn in front of the work.'],
  [/\bwyib\b/i, 'en', K, 'With the yarn behind the work.'],
  [/\bpm\b|\bplace marker\b/i, 'en', K, 'Put a stitch marker on the needle.'],
  [/\bsm\b|\bslip marker\b/i, 'en', K, 'Move the marker across to the other needle.'],
  [/\bco\b|\bcast on\b/i, 'en', K, 'Put the first stitches on the needle.'],
  [/\bbo\b|\bbind off\b|\bcast off\b/i, 'en', K, 'Close off the stitches: knit 2, pass the first over the second, and repeat.'],
  [/\bst st\b|\bstockinette\b|\bstocking stitch\b/i, 'en', K, 'Stockinette: knit on the right side, purl on the wrong side. In the round, knit every round.'],
  [/\bgarter\b/i, 'en', K, 'Garter stitch: knit every row when working back and forth.'],
  [/\brib(?:bing)?\b/i, 'en', K, 'Stretchy edge: alternate knit and purl as written.'],
  [/\bw&t\b|\bwrap (?:and|&) turn\b/i, 'en', K, 'Short row: wrap the yarn around the next stitch and turn the work.'],
  [/\bpick up and knit\b/i, 'en', K, 'Pull new stitches through along the edge and knit from there.'],
  [/\brs\b|\bright side\b/i, 'en', K + C, 'Right side, the side meant to be seen.'],
  [/\bws\b|\bwrong side\b/i, 'en', K + C, 'Wrong side, the back of the work.'],
  [/\bat the same time\b/i, 'en', '', 'Careful: two things happen at once. Read this whole step and the next before you go on.'],
  [/\bwork even\b/i, 'en', K + C, 'Continue without increasing or decreasing.'],
  [/\bsc(\d+)tog\b/i, 'en', C, (m) => `Single crochet ${m[1]} stitches together. Decreases ${m[1] - 1}.`],
  [/\bsl st\b|\bslip stitch\b/i, 'en', C, 'Slip stitch: insert the hook and pull the yarn through everything.'],
  [/\bsc\b|\bsingle crochet\b/i, 'en', C, 'Single crochet (US): insert, pull up a loop, pull through both loops.'],
  [/\bhdc\b/i, 'en', C, 'Half double crochet (US): yarn over, insert, pull up a loop, pull through all three loops.'],
  [/\bdc\b|\bdouble crochet\b/i, 'en', C, 'Double crochet in US patterns. In UK patterns it means single crochet.'],
  [/\btr\b|\btreble\b/i, 'en', C, 'Treble crochet in US patterns. In UK patterns it means double crochet.'],
  [/\bch\s?\d*\b|\bchain\b/i, 'en', C, 'Chain: pull the yarn through the loop on the hook.'],
  [/\bmr\b|\bmagic (?:ring|circle)\b/i, 'en', C, 'Magic ring: a loop of yarn you crochet into and pull tight.'],
  [/\bblo\b/i, 'en', C, 'Work in the back loop only.'],
  [/\bflo\b/i, 'en', C, 'Work in the front loop only.'],
  [/\binc\b|\bincrease\b/i, 'en', K + C, 'Add stitches.'],
  [/\bdec\b|\bdecrease\b/i, 'en', K + C, 'Remove stitches.'],
  [/\*/, '', K + C, 'Star: repeat what is written between the stars.'],
  // Norwegian patterns, explained in English
  [/\b(\d+) ?r(?:ett)? sm\b|\b(\d+) rett sammen\b/i, 'no', K, (m) => `Knit ${m[1] || m[2]} together. Decreases ${(m[1] || m[2]) - 1}.`],
  [/\bkast\b/i, 'no', K, 'Yarn over. Makes 1 new stitch and a hole.'],
  [/\bvridd\b|\bvr r\b/i, 'no', K, 'Work through the back loop, which twists the stitch.'],
  [/\bvrangbord\b/i, 'no', K, 'Ribbing: alternate knit and purl as written.'],
  [/\bglattstrikk\b/i, 'no', K, 'Stockinette: knit on the right side, purl on the wrong side. In the round, knit every round.'],
  [/\brillestrikk\b|\briller?\b/i, 'no', K, 'Garter stitch: knit every row. Two rows make one ridge.'],
  [/\blegg opp\b/i, 'no', K, 'Cast on.'],
  [/\bfell av\b/i, 'no', K, 'Bind off.'],
  [/\braglan\w*/i, 'no', K, 'Raglan: decreases or increases in slanted lines between body and sleeves.'],
  [/\bforkortede pinner\b|\bvendepinner?\b/i, 'no', K, 'Short rows: turn before the end of the row so the work gets taller in one place.'],
  [/\bomg\b/i, 'no', K + C, 'Round.'],
  [/\bsamtidig\b/i, 'no', '', 'At the same time. Read this whole step and the next before you go on.'],
  [/\blm\b/i, 'no', C, 'Chain (ch).'],
  [/\bkjm\b/i, 'no', C, 'Slip stitch (sl st).'],
  [/\bfm\b/i, 'no', C, 'Single crochet (US sc, UK dc).'],
  [/\bhst\b/i, 'no', C, 'Half double crochet (US hdc, UK htr).'],
  [/\bdst\b|\bdobbeltstav\b/i, 'no', C, 'Treble crochet (US tr, UK dtr).'],
  [/\bst\b|\bstav\b/i, 'no', C, 'Double crochet (US dc, UK tr).'],
  [/\bseam allowance\b|\bsømmonn\b/i, '', S, 'Seam allowance: the fabric between the seam and the cut edge.'],
  [/\brst\b|\bright sides? together\b|\brette mot rette\b/i, '', S, 'Right sides together: lay the nice sides facing each other.'],
  [/\btopstitch\w*|\bstikning\w*/i, '', S, 'Topstitch: a visible seam on the right side, close to the edge.'],
  [/\bbast(?:e|ing)\b|\btråkle?\b/i, '', S, 'Baste: long loose stitches that hold the fabric in place. Removed afterwards.'],
  [/\binterfacing\b|\binnleggsstoff\b|\bvlieseline\b/i, '', S, 'Interfacing: a layer ironed or sewn on to stiffen the fabric.'],
  [/\bgrain ?line\b|\btrådretning\w*/i, '', S, 'Grainline: the arrow on the pattern piece runs parallel to the finished edge of the fabric.'],
  [/\bon (?:the )?fold\b|\bmot (?:stoff)?brett\w*/i, '', S, 'On the fold: fold the fabric double and place the pattern edge on the fold. Do not cut the fold.'],
  [/\bdarts?\b|\binnsnitt\w*/i, '', S, 'Dart: a wedge-shaped seam that gives shape.'],
  [/\bhem\b|\bfald\w*|\bfold opp\b/i, '', S, 'Hem: fold the edge in and sew it down.'],
  [/\bnotch(?:es)?\b|\bpassmerke\w*|\bhakk\b/i, '', S, 'Notches: small marks that meet when the pieces are sewn together.'],
  [/\bbias\b|\bskråbånd\b|\bpå skrå\b/i, '', S, 'Bias: 45 degrees to the grain, where the fabric stretches.'],
  [/\bgather\w*|\brynk\w*/i, '', S, 'Gather: sew two long rows of stitches and pull the threads to bunch the fabric.'],
  [/\bserge\w*|\boverlock\w*|\bsikksakk\b|\bzigzag\b/i, '', S, 'Finish the edge so it does not fray.'],
  [/\bneedle felt\w*|\bnålefilt\w*/i, '', F, 'Needle felting: poke with a felting needle until the wool holds. Go straight in and out so the needle does not snap.'],
  [/\bwet felt\w*|\bvåtfilt\w*|\btov(?:e|es|ing)\b/i, '', F + K, 'Wet felting: warm water, soap and rubbing mat the wool. It shrinks, so make a test piece.'],
  [/\broving\b|\bkardet ull\b|\bcarded\b/i, '', F, 'Loose, unspun wool with fibres that catch easily.'],
  [/\bcore wool\b|\bkjerneull\b/i, '', F, 'Core wool: inexpensive wool for the inside, covered with colored wool.'],
];

export function explain(text, craft, lang) {
  const out = [];
  for (const [re, l, c, say] of TERMS) {
    if (l && l !== lang) continue;
    if (c && craft !== 'Other' && !c.includes(craft)) continue;
    const m = text.match(re);
    if (m && !out.some((o) => o.term.toLowerCase() === m[0].toLowerCase())) out.push({ term: m[0], say: typeof say === 'function' ? say(m) : say });
  }
  return out;
}

// ---------- keeping your place ----------
const ROW = '(?:rows?|rnds?|rounds?|omg|omgang(?:en|er|ene)?|pinner?|pinnene|p|rader|raden?e?|rad|r)';
const EVERY = { other: 2, second: 2, annenhver: 2, 'hver annen': 2, third: 3, fourth: 4, fifth: 5, sixth: 6 };

// Which numbered rows a step describes: "Rows 1-8:", "Rnd 2 and 4:", "Omg 3:". Empty when it has no numbers.
export function rowNumbers(text) {
  const before = text.match(new RegExp(`^\\W*(\\d{1,3})\\.\\s*${ROW}\\b`, 'i')); if (before) return [+before[1]];
  if (/^\W*[pr]\s*\d+(?:\s*[-–]\s*\d+)?(?!\s*[-–\d:.])/i.test(text)) return []; // "P2, k2" is purl 2, not row 2
  const m = text.match(new RegExp(`^\\W*(?:next\\s+)?${ROW}\\.?\\s*((?:\\d{1,3})(?:\\s*(?:-|–|to|til|,|&|and|og)\\s*\\d{1,3})*)`, 'i')); if (!m) return [];
  const out = [];
  for (const part of m[1].split(/,|&|\band\b|\bog\b/i)) { const [a, b] = part.split(/-|–|to|til/i).map((x) => parseInt(x, 10)); if (!a) continue; const last = b >= a && b - a < 200 ? b : a; for (let i = a; i <= last; i++) out.push(i); }
  return out;
}
// { rows, from, len }: rows to work in this step (0 = unknown). from and len tell which rows are being repeated.
export function rowsIn(text) {
  const t = text.toLowerCase().replace(/\s+/g, ' '), times = '(\\d{1,3})\\s*(?:more\\s*|additional\\s*|flere\\s*)?(?:times|x\\b|ganger|til\\b)';
  let m = t.match(new RegExp(`(?:repeat|rep|gjenta)\\s+${ROW}\\.?\\s*(\\d{1,3})\\s*(?:-|–|to|til|and|og)\\s*(\\d{1,3})[^.]{0,40}?\\b${times}`));
  if (m && +m[2] >= +m[1]) return { rows: (m[2] - m[1] + 1) * m[3], from: +m[1], len: m[2] - m[1] + 1 };
  m = t.match(new RegExp(`(?:repeat|rep|gjenta)\\s+(?:the |these |de |disse )?(?:last |siste )?(\\d{1,2})\\s*(?:last |siste )?${ROW}\\b[^.]{0,30}?\\b${times}`));
  if (m) return { rows: m[1] * m[2], from: 0, len: +m[1] };
  m = t.match(new RegExp(`(?:every|each|hver|annenhver)\\s*(?:(other|second|third|fourth|fifth|sixth|annen|\\d{1,2})(?:st|nd|rd|th|\\.)?\\s*)?${ROW}\\b[^.]{0,30}?\\b${times}`));
  if (m) { const gap = m[0].startsWith('annenhver') || m[1] === 'annen' ? 2 : EVERY[m[1]] || Number(m[1]) || 1; return { rows: gap * m[2], from: 0, len: gap }; }
  const own = rowNumbers(text); if (own.length) return { rows: own.length, from: own[0], len: 0 };
  m = t.match(new RegExp(`\\b(?:knit|work|purl|strikk|hekle?|k|p|crochet|sc)\\b[^.\\d]{0,30}(\\d{1,3})\\s*${ROW}\\b`));
  return { rows: m && m[1] < 400 ? +m[1] : 0, from: 0, len: 0 };
}
// The instruction for one row of a repeat, found in the steps above it.
export function rowText(steps, at, n) {
  for (let i = at - 1; i >= 0; i--) if (!steps[i].head && !/^\W*(?:repeat|rep|gjenta)\b/i.test(steps[i].t) && rowNumbers(steps[i].t).includes(n)) return steps[i].t;
  return '';
}
// Where the making starts, so the guide skips the list of materials.
export function firstStep(steps) {
  const go = /\b(?:cast on|co \d|legg opp|using [^.]* cast|ch \d|chain \d|magic (?:ring|circle)|\d+ lm|cut (?:out|the|\d)|klipp|sew|sy )\b/i;
  let i = steps.findIndex((s) => !s.head && (go.test(s.t) || rowNumbers(s.t).length)); if (i < 0) i = steps.findIndex((s) => !s.head); return Math.max(0, i);
}
export const sectionOf = (steps, i) => { for (let k = i; k >= 0; k--) if (steps[k]?.head) return steps[k].t; return ''; };
