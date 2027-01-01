// Pattern reader: finds sizes, picks the numbers for the chosen size, splits the text into steps
// and explains abbreviations. Fixed rules, no network calls. Reads English and Norwegian patterns.

const NUM = String.raw`\d+(?:[.,]\d+)?(?:\s?[½¼¾])?`;
// 88 (96, 104) 112  |  88 (96) 104 (112)  |  88/96/104  |  88-96-104
const GROUP = new RegExp(String.raw`${NUM}(?:\s*[(\[,/)\]–-](?:\s*[(\[,/)\]–-])*\s*${NUM})+(?:\s*[)\]])?`, 'g');
// The usual way to write sizes, 88 (96) 104 (112), also with ranges "80-85 (85-90)", rows "3. - 10. (3. - 10.)", "9th (11th)" and "-" for sizes left out.
const ONE = String.raw`(?:\d+\.\s*[–-]\s*\d+\.|\d+\.(?![\d.])|${NUM}[–-]${NUM}|${NUM}(?:st|nd|rd|th)\b|${NUM}|[–-])`;
const PAIRS = new RegExp(String.raw`(?<![\w.,½¼¾-])${ONE}\s*\(\s*${ONE}\s*\)(?:\s*${ONE}\s*\(\s*${ONE}\s*\))*(?:\s*${ONE}(?![\w½¼¾]))?`, 'g');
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
  if (n > 2) { // first the plain pairs, then other ways of writing in what is left
    const out = []; let last = 0;
    for (const m of text.matchAll(PAIRS)) {
      const all = [...m[0].matchAll(new RegExp(ONE, 'g'))]; if (all.length !== n && all.length !== n + 1) continue;
      const end = all.length > n ? all[n].index : m[0].length, raw = m[0].slice(0, end).trimEnd(); if (all.length > n && !raw.endsWith(')')) continue;
      if (m.index > last) out.push(...others(text.slice(last, m.index), n, idx)); out.push({ t: all[idx][0], hit: true, all: raw }); last = m.index + raw.length;
    }
    if (last < text.length) out.push(...others(text.slice(last), n, idx)); return out;
  }
  return others(text, n, idx);
}
function others(text, n, idx) {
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

const MARK = /^(?:(?:next\s+)?(?:rows?|rnds?|rounds?|rad|omg|omgang|pinne|step|steg|trinn)\.?\s*\d|[rp]\.?\s*\d+\s*[:.]|\d{1,3}\.\s*[-–]\s*\d{1,3}\.|\d{1,2}[.)]\s|[•*–-]\s)/i;
const letters = (s) => s.replace(/[^A-Za-zÆØÅæøåÄÖäö]/g, '');
const WEB = /(?:https?:\/\/|www\.)\S+|\S+@\S+|[@#]\w[\w.]*/gi, ABBR = /^(?:abbreviations?|forkortelser|forkortninger|förkortningar)\b/i;

// Lines printed around the pattern: addresses, copyright and page numbers. A step that only mentions a video keeps its place.
const junk = (l) => !l || /^[-–\s]*\d{1,3}[-–\s]*$/.test(l) || /^(?:page|side)\s*\d+/i.test(l) || (l.length < 100 && /©|copyright|powered by/i.test(l)) || (letters(l.replace(WEB, '')).length < 12 && l.replace(WEB, '') !== l && !/\)[.:]?$/.test(l));
function lineList(text) {
  const tidy = (l) => l.replace(/[\u200b\ufeff]/g, '').replace(/_{4,}/g, ' ').replace(/\s+/g, ' ').trim(), pages = text.replace(/\u00ad/g, '').split('\f').map((p) => p.split('\n').map(tidy).filter(Boolean));
  const seen = new Map(), key = (l) => l.replace(/\d+/g, '#'), ends = (p) => new Set([...p.slice(0, 2), ...p.slice(-3)].map(key)); // the same line at the top or bottom of most pages is a header
  for (const p of pages) for (const k of ends(p)) seen.set(k, (seen.get(k) || 0) + 1);
  const often = Math.max(3, pages.length / 2);
  return pages.flatMap((p) => p.filter((l) => !junk(l) && !(seen.get(key(l)) >= often && !MARK.test(l) && letters(l).length > 5)));
}

export function splitSteps(text) {
  const lines = lineList(text);
  const lens = lines.map((l) => l.length).sort((a, b) => a - b), typical = lens[Math.floor(lens.length * 0.75)] || 60;
  const steps = []; let ended = true, words = false, soft = false;
  for (const l of lines) {
    if (soft && /^[a-zæøå\d(]/.test(l) && !MARK.test(l)) ended = false; // "ca." and "4." do not end a sentence when it goes on
    const w = letters(l), upper = letters(l.replace(/\([^)]*\)/g, '')), mark = MARK.test(l) && (ended || !/^[a-zæøå]/.test(l) || /^\S+\s*[\d–-]+\s*:/.test(l)); // "rad 1 sammen med …" in the middle of a sentence is no new row
    const head = !mark && l.length <= 45 && w.length > 2 && !l.includes('=') && l.replace(WEB, '') === l && !/(?:follows|følger|følgende)\s*:$/i.test(l) && parseSizes(l).length < 3 && ((upper.length > 2 && upper === upper.toUpperCase() && !/[.,;]$/.test(l)) || (/:$/.test(l) && l.length <= 32) || (ended && l.length <= 30 && !words && !/:\s/.test(l) && /^[A-ZÆØÅ]/.test(l) && !/[.,;:)\d]$/.test(l)));
    const prev = steps[steps.length - 1];
    if (head && !(words && !ABBR.test(l) && w.length < 5)) { steps.push({ t: l.replace(/:$/, ''), head: true }); words = ABBR.test(l); }
    else if (!prev || prev.head || ended || mark || words || (/\)$/.test(prev.t) && /^[A-ZÆØÅ]/.test(l))) steps.push({ t: l });
    else prev.t = /[a-zæøå]-$/.test(prev.t) && /^[a-zæøå]/.test(l) ? prev.t.slice(0, /(?:^|[^\wæøå])(?:[hvksp]|cast|bind|double|short|left|right|back|front|knit|purl|top|two|cross|set)-$/i.test(prev.t) ? undefined : -1) + l : prev.t + ' ' + l;
    ended = head || /[.!:]$|\[\d+\]$/.test(l) || l.length < typical * 0.6; soft = !head && /(?:\bca|\bpr|\bapprox|\bstr|\b\d{1,3})\.$/.test(l);
  }
  // what is printed after the last row: word list, measurements, terms of use
  const from = firstStep(steps), end = steps.findIndex((s, i) => i > from && s.head && ABBR.test(s.t)); if (end > 0 && !steps.slice(end).some((s) => rowNumbers(s.t).length)) steps.length = end;
  while (steps.length > from + 1 && /privat bruk|personal,? (?:and )?non|kopieres|be copied|salg av produkter|www\.|instagram|copyright|^(?:god fornøyelse|happy (?:knitting|crochet))/i.test(steps.at(-1).t)) steps.pop();
  return steps;
}

export function language(text) {
  const c = (re) => (text.match(re) || []).length;
  return c(/\b(?:og|masker|pinne[nr]?|omg|strikk|rett|vrang|fell|hekle?|stoff|sy|til)\b/gi) > c(/\b(?:and|the|stitch(?:es)?|rows?|knit|with|sts?|fabric|to)\b/gi) ? 'no' : 'en';
}

export const ONE_SIZE = /\bone[- ]size\b|\bén størrelse\b/i;
// Suggestions for the form. Only what the text states clearly.
export function details(text) {
  const flat = text.replace(/\s+/g, ' ');
  const gauge = flat.match(/\d+(?:[.,]\d+)?\s*(?:sts?|stitches|masker|m|fm|sc|dc)\b(?:pr\.|[^.]){0,60}?(?:10\s*(?:x\s*10\s*)?cm|4\s*(?:"|”|in(?:ch(?:es)?)?\b))/i);
  const mm = [...new Set([...flat.matchAll(/(?<!(?:øyne|eyes?|buttons?|knapper?)[^.\d]{0,12})\b(\d{1,2}(?:[.,]\d+)?)\s*mm\b/gi)].map((m) => m[1].replace(',', '.')))].filter((x) => +x >= 1.5 && +x <= 20).slice(0, 4);
  const low = flat.toLowerCase();
  const weight = [['Lace', /\blace[- ]?weight\b/], ['Fingering', /\bfingering\b|\bsock weight\b/], ['Sport', /\bsport[- ]?weight\b/], ['DK', /(?<![.\w])dk\b|double knitting (?:weight|yarn)/], ['Worsted', /\bworsted\b/], ['Aran', /\baran\b/], ['Bulky', /\bbulky\b|\bchunky\b/]].find(([, re]) => re.test(low));
  const n = (re) => (low.match(re) || []).length, crafts = [['Crochet', n(/\b(?:crochet\w*|hekle\w*|fm|hst|kjm|fastmasker?|luftmasker?|ch|sc|dc|hdc|sl st|magic ring|hook)\b/g)], ['Knitting', n(/\b(?:knit\w*|purl|strikk\w*|rundpinne|pinner?|vrang\w*|vr|needles?|k\d+(?:tog)?|stockinette)\b/g)], ['Sewing', n(/\b(?:seam|sew|fabric|sømmonn|stoffet?|symaskin\w*)\b/g)], ['Felting', n(/\b(?:felting|felt|filting|nålefilt\w*|roving)\b/g)]].sort((a, b) => b[1] - a[1]);
  return { craft: crafts[0][1] > 4 && crafts[0][1] > crafts[1][1] * 1.5 ? crafts[0][0] : '', sizes: findSizes(text), gauge: gauge ? gauge[0].trim() : '', tools: mm.map((x) => x + ' mm').join(', '), weight: weight ? weight[0] : '' };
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
  [/\bdouble knitting\b/i, 'en', K, 'Two layers at once: knit 1, slip 1. Here it makes a neat edge before an Italian bind-off.'],
  [/\bitalian bind-off\b/i, 'en', K, 'A sewn, stretchy bind-off that looks like the ribbing rolls over the edge.'],
  [/\bgerman short rows?\b/i, 'en', K, 'Turn, slip the first stitch and pull the yarn up over the needle so it becomes a double stitch. Work both legs together later.'],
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
  [/\brett-s\b/i, 'no', K, 'Right side, the side meant to be seen.'],
  [/\bvr-s\b/i, 'no', K, 'Wrong side, the back of the work.'],
  [/\b\d+ ?r\b/, 'no', K, 'r (rett): knit.'],
  [/\b(?:\d+ ?)?vr\b(?!-)/, 'no', K, 'vr (vrang): purl.'],
  [/\bløkkeopplegg\b/i, 'no', K, 'Backward loop cast on: put loops of yarn on the needle.'],
  [/\bløs(?:t)? av\b/i, 'no', K, 'Slip: move the stitch to the right needle without working it.'],
  [/\bmr\b|\bmagisk ring\b/i, 'no', C, 'Magic ring: a loop of yarn you crochet into and pull tight.'],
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

// The pattern's own list of abbreviations: "fm = fastmaske", or the lines under Abbreviations, and terms like "M1L: Insert …".
export function ownWords(text) {
  const own = new Map(); let list = false, equals = false;
  for (const page of text.split('\f')) for (const [i, l] of page.split('\n').map((x) => x.replace(/[\u200b\s]+/g, ' ').trim()).entries()) {
    if (ABBR.test(l)) { list = true; equals = false; continue; } if (!i) list = false; if (list && l.includes('=')) equals = true;
    const m = l.match(/^([^\s=\d(][^=]{0,11}?)\s*=\s*([^\d=].{2,})$/) || (/^[^\s:]*[\d-][^\s:]*:/.test(l) && !MARK.test(l) && l.match(/^([A-Za-zæøåÆØÅ][\wæøåÆØÅ-]{1,8}):\s+(.{12,})$/)) || (list && !equals && !/©|copyright/i.test(l) && l.match(/^((?!The\b|This\b|All\b)\S{1,6}(?:\(s\))?)\s+([^=]{3,90})$/));
    if (m && !own.has(m[1])) own.set(m[1].replace(/\(s\)$/, ''), m[2]); else if (!m && l) list = false;
  }
  return own;
}
const PLAIN = new Set(['m', 'omg', 'p', 'k', 'st', 'sts', 'r', 'g', 'cm', 'mm']); // in nearly every line, so not explained each time

export function explain(text, craft, lang, own) {
  const out = []; let rest = text;
  for (const [term, say] of [...(own || [])].sort((a, b) => b[0].length - a[0].length)) {
    if (PLAIN.has(term.toLowerCase())) continue; const at = rest.search(new RegExp(`(?<![A-Za-zæøåÆØÅ-])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\wæøåÆØÅ-])`)); if (at < 0) continue;
    const known = TERMS.find(([re, l, c]) => (!l || l === lang) && (!c || craft === 'Other' || c.includes(craft)) && term.match(re)?.[0] === term), more = known && typeof known[3] === 'string' && lang === 'no' ? '. ' + known[3] : ''; // the pattern's words, and what it is in English
    out.push({ term, say: say.replace(/\.$/, '') + more, at }); rest = rest.split(term).join(' '.repeat(term.length));
  }
  for (const [re, l, c, say] of TERMS) {
    if (l && l !== lang && !(l === 'en' && c.includes(C) && lang === 'no')) continue; // half translated crochet patterns mix the two
    if (c && craft !== 'Other' && !c.includes(craft)) continue;
    const m = rest.match(re); if (!m || (own?.size > 3 && /^st$/i.test(m[0]) && lang === 'no' && !own.has('st'))) continue; // "st" is a stitch there, not a treble
    if (!out.some((o) => o.term.toLowerCase() === m[0].toLowerCase())) out.push({ term: m[0], say: typeof say === 'function' ? say(m) : say, at: m.index });
  }
  return out.sort((a, b) => a.at - b.at);
}

// ---------- keeping your place ----------
const ROW = '(?:rows?|rnds?|rounds?|omg|omgang(?:en|er|ene)?|pinner?|pinnene|p|rader|raden?e?|rad|r)';
const EVERY = { other: 2, second: 2, annenhver: 2, 'hver annen': 2, third: 3, fourth: 4, fifth: 5, sixth: 6 };

// Which numbered rows a step describes: "Rows 1-8:", "Rnd 2 and 4:", "Omg 3:". Empty when it has no numbers.
// "3. - 4. omg" and "omg 3-4" are the same.
const norm = (t) => t.replace(/(\d{1,3})\.?\s*[-–]\s*(\d{1,3})\.\s*(?:omg|omganger|p|pinner?|rad(?:er)?)\b/gi, 'omg $1-$2').replace(/(\d{1,3})\.\s*(?:og|,)\s*(\d{1,3})\.\s*(?:omg|p|pinne|rad)\b/gi, 'omg $1 og $2');
export function rowNumbers(text) {
  text = norm(text);
  const before = text.match(new RegExp(`^\\W*(\\d{1,3})\\.\\s*${ROW}\\b`, 'i')); if (before) return [+before[1]];
  if (/^\W*[pr]\s*\d+(?:\s*[-–]\s*\d+)?(?!\s*[-–\d:.])/i.test(text)) return []; // "P2, k2" is purl 2, not row 2
  const m = text.match(new RegExp(`^\\W*(?:next\\s+)?${ROW}\\.?\\s*((?:\\d{1,3})(?:\\s*(?:-|–|to|til|,|&|and|og)\\s*\\d{1,3})*)`, 'i')); if (!m) return [];
  const out = [];
  for (const part of m[1].split(/,|&|\band\b|\bog\b/i)) { const [a, b] = part.split(/-|–|to|til/i).map((x) => parseInt(x, 10)); if (!a) continue; const last = b >= a && b - a < 200 ? b : a; for (let i = a; i <= last; i++) out.push(i); }
  return out;
}
const UNTIL = /\buntil\b[^.]*?(?:\bmeasures?\b|\d\s*(?:cm|in(?:ch(?:es)?)?)\b)|\btil\b[^.]*?(?:\bmåler\b|\d\s*cm\b)/i;
const DO = `(repeat|rep|gjenta|work|knit|strikk|hekle?|crochet)\\s+(?:(?:så|først|deretter|then|first|the|these|disse)\\s+)*${ROW}\\.?\\s*(\\d{1,3})\\s*(?:-|–|to|til|and|og|&)\\s*(\\d{1,3})\\b([^.]*)`;
// { rows, from, len }: rows to work in this step (0 = unknown). from and len tell which rows are being repeated.
// open: goes on until a measurement. work: tells you to work rows that are described elsewhere. more: on top of the first time.
export function rowsIn(text) {
  const t = norm(text).toLowerCase().replace(/\s+/g, ' '), times = '(\\d{1,3})\\s*(?:more\\s*|additional\\s*|flere\\s*)?(?:times|x\\b|ganger|gang\\b|til\\b)', open = UNTIL.test(t);
  let m = t.match(new RegExp(DO));
  if (m && +m[3] === 0) return { rows: 0, from: 0, len: 0, none: true }; // "0. - 0. omg": nothing for this size
  if (m && +m[3] >= +m[2]) {
    const len = m[3] - m[2] + 1, n = m[4].match(new RegExp(times)) || m[4].match(/\b(once|twice)\b/), rep = /^(?:rep|gjen)/.test(m[1]), all = /total|i alt/.test(m[4]), k = n ? { once: 1, twice: 2 }[n[1]] || +n[1] : rep ? 0 : 1;
    return { rows: open && !n ? 0 : len * k, from: +m[2], len, open: open && !n, work: true, more: /\bmore\b|additional|ytterligere|flere|again|igjen/.test(m[4]) || (rep && !all) };
  }
  m = t.match(/(?:start|begin|begynn)\w*\s+(?:med|with|on)\s+(?:rows?\s+|rounds?\s+|rnds?\s+)?(\d{1,3})(?:\.\s*(?:omg|p|pinne|rad)\b|\b)/); if (m && open && !/\d\s*(?:mm|cm)\b/.test(m[0])) return { rows: 0, from: +m[1], len: 0, open: true, work: true, start: +m[1] };
  m = t.match(new RegExp(`(?:repeat|rep|gjenta)\\s+(?:the |these |de |disse )?(?:last |siste )?(\\d{1,2})\\s*(?:last |siste )?${ROW}\\b[^.]{0,30}?\\b${times}`));
  if (m) return { rows: m[1] * m[2], from: 0, len: +m[1] };
  m = t.match(new RegExp(`(?:every|each|hver|annenhver)\\s*(?:(other|second|third|fourth|fifth|sixth|annen|\\d{1,2})(?:st|nd|rd|th|\\.)?\\s*)?${ROW}\\b[^.]{0,30}?\\b${times}`));
  if (m) { const gap = m[0].startsWith('annenhver') || m[1] === 'annen' ? 2 : EVERY[m[1]] || Number(m[1]) || 1; return { rows: open ? 0 : gap * m[2], from: 0, len: gap, open, times: +m[2] }; }
  const own = rowNumbers(text); if (own.length) return { rows: own.length, from: own[0], len: 0, own: true, last: own.at(-1) };
  if (!open && !/:$/.test(t) && (/(?:^|[:.]\s|\band\s)(?:knit|purl|strikk)\b/.test(t) || /\d vr?\b.*over de følgende/.test(t)) && /, turn\b|, vend\b|next row is\b|\bknit across the\b|over de følgende\b/.test(t) && !/back and forth|\d\s*(?:rows?|rounds?|omg|pinner)\b/.test(t)) return { rows: 1, from: 0, len: 0 }; // "Knit until 31 sts are left, turn." is one row
  m = t.match(new RegExp(`\\b(?:knit|work|purl|strikk|hekle?|k|p|crochet|sc)\\b[^.\\d]{0,30}(\\d{1,3})\\s*${ROW}\\b`));
  return { rows: m && m[1] < 400 && !open ? +m[1] : 0, from: 0, len: 0, open };
}
// What every step means for one size, in order: rowsIn plus
//   skip: 'size' (only for other sizes), 'ref' (rows described here, but worked where another step says so)
//   note: nothing to count, so counting a row moves on.
export function plan(steps, sizes, size) {
  const out = steps.map((s) => {
    if (s.head) return { rows: -1, head: true }; const t = pickSize(s.t, sizes.length, size).map((x) => x.t).join(''), r = rowsIn(t);
    const only = s.t.match(/^(?:(?:only|kun|for)\s+)?(?:(?:sizes?|størrelsen?e?|str)\.?\s+)?([\dXSML, &/]+?(?:\s*(?:og|and)\s*[\dXSML]+)?)\s*:/)?.[1].split(/[\s,&/]+|og|and/).filter(Boolean);
    if (r.none || (only?.length && sizes.length > 1 && only.every((x) => sizes.includes(x)) && !only.includes(sizes[size]))) return { ...r, rows: -1, skip: 'size' };
    return r;
  });
  const real = (i) => !out[i].head && !out[i].skip;
  for (let i = 0; i < out.length; i++) {
    if (!out[i].own) continue; let j = i, last = out[i].last; while (out[j + 1]?.own && out[j + 1].from === last + 1) last = out[++j].last; // rows 1, 2, 3 … in a row
    if (out[i].from === 1 && last > 1) {
      let ref = false, seen = 0;
      for (let k = j + 1; k < out.length && !out[k].head && seen < 3; k++) { if (out[k].own) break; if (out[k].skip) continue; seen++; const w = out[k]; if (w.work && w.from + (w.len || 1) - 1 <= last) { ref = !w.more; break; } }
      if (!ref) for (let k = i - 1; k >= 0 && !out[k].head && !out[k].own && out[k].skip !== 'ref'; k--) { const w = out[k]; if (w.work && !w.skip && w.from + (w.len || 1) - 1 <= last) { ref = true; if (w.start) { w.len = last; w.from = 1; } } }
      if (ref) for (let k = i; k <= j; k++) out[k] = { ...out[k], rows: -1, skip: 'ref' };
    }
    i = j;
  }
  for (let i = out.length - 1, go = false; i >= 0; i--) { if (!real(i)) continue; const r = out[i]; if (r.rows > 0 || r.open || /\b(?:work|knit|strikk|hekle?|rib|for)\s+(?:in \w+ for\s+)?(?:ca\.?\s*|approx\.?\s*)?\d+\S*\s*(?:cm|in(?:ch(?:es)?)?)\b/i.test(steps[i].t)) go = true; else r.note = go; }
  return out;
}
// The instruction for one row of a repeat: in the same section, else in the steps above it.
export function rowText(steps, at, n, deep) {
  const hit = (i) => !steps[i].head && !rowsIn(steps[i].t).work && rowNumbers(steps[i].t).includes(n);
  let i = at - 1, found = -1; for (; i >= 0 && !steps[i].head; i--) if (hit(i)) { found = i; break; }
  if (found < 0) for (let k = at + 1; k < steps.length && !steps[k].head; k++) if (hit(k)) { found = k; break; }
  if (found < 0) for (; i >= 0; i--) if (hit(i)) { found = i; break; }
  if (found < 0) return '';
  const t = steps[found].t; if (!deep && /gjenta (?:oppskriften|som)|(?:repeat|work|same) (?:as )?(?:the )?(?:pattern|instructions)? ?(?:as |for )(?:the )?first|som (?:for )?(?:det |den )?første/i.test(t)) { let h = found; while (h > 0 && !steps[h].head) h--; for (let k = h; k >= 0; k--) if (hit(k)) return steps[k].t; } // the second leg is worked like the first
  const m = !deep && norm(t).match(/:\s*(?:strikkes? som|hekles? som|som|work as|same as|as)\s+(?:omg|rows?|rnds?|rounds?)\s*(\d+)(?:\s*[-–]\s*\d+)?/i); // "3. - 4. omg: Strikkes som 1. - 2. omg."
  const like = m && rowText(steps, found, +m[1] + n - rowNumbers(t)[0], true); return like ? `Row ${n}, the same as ${like}` : t;
}
// Where the making starts, so the guide skips the list of materials.
export function firstStep(steps) {
  const go = /\b(?:cast on|co \d|legg opp|using [^.]* cast|ch \d|chain \d|magic (?:ring|circle)|\d+ lm|cut (?:out|the|\d)|klipp|sew|sy )\b/i;
  let i = steps.findIndex((s) => !s.head && /\bcast on \d|\bco \d|\blegg opp \d/i.test(s.t)); // a swatch is often described before this
  if (i < 0) { i = steps.findIndex((s) => !s.head && (go.test(s.t) || rowNumbers(s.t).length)); while (i > 1 && !steps[i - 1].head && /^(?:bruk|start|use|with|using|begin|bytt)\b/i.test(steps[i - 1].t)) i--; }
  if (i < 0) i = steps.findIndex((s) => !s.head); return Math.max(0, i);
}
export const sectionOf = (steps, i) => { for (let k = i; k >= 0; k--) if (steps[k]?.head) return steps[k].t; return ''; };

// Slips the text reader makes in patterns, put right where the words around leave no doubt.
export const mend = (t) => t.replace(/\bStrikkalle\b/g, 'Strikk alle').replace(/\balle mr\b/g, 'alle m r').replace(/\bMMA4?\b/g, 'MM4').replace(/(\d\)?)\s*mi(?= )/g, '$1 m i').replace(/\bXS(\s*[(,/]\s*)[58](?=\s*[),/])/g, 'XS$1S').replace(/\b(\d+)m\/(\d+)\s?p\s?pr/g, '$1 m / $2 p pr').replace(/\bsam! /g, 'saml ');

// The pattern in parts, one for every heading, to work through one after the other. Long ones are cut, but rows 1, 2, 3 … stay together.
// off(i): step i is not for this size. A part with nothing in it is left out of the list, so its steps are in no part.
// → [{ t: name, from, to (not included), k, n: number k of the n pieces of a long part }]
export function partsOf(steps, off = () => false, most = 12) {
  const raw = []; let at = 0;
  for (let i = 1; i <= steps.length; i++) if (i === steps.length || (steps[i].head && !steps.slice(at, i).every((s) => s.head))) { raw.push([at, i]); at = i; }
  return raw.flatMap(([a, b]) => {
    let first = a; while (first < b && steps[first].head) first++; const t = first > a ? steps[first - 1].t : '', own = [], cuts = [a]; for (let i = first; i < b; i++) if (!off(i)) own.push(i); if (!own.length) return [];
    for (let from = 0; own.length - from > most;) { const left = own.length - from, size = Math.ceil(left / Math.ceil(left / 8)), row = (k) => rowNumbers(steps[own[k]].t).length; let c = from + size; while (c > from + 3 && row(c) && row(c - 1)) c--; if (c <= from + 3) c = from + size; cuts.push(own[c]); from = c; }
    return cuts.map((c, k) => ({ t, from: c, to: cuts[k + 1] ?? b, k: k + 1, n: cuts.length }));
  });
}
