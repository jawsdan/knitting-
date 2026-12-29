// Oppskriftsleser: finner størrelser, plukker tallene for valgt størrelse, deler teksten i steg
// og forklarer forkortelser. Faste regler, ingen nettverkskall.

const NUM = String.raw`\d+(?:[.,]\d+)?(?:\s?[½¼¾])?`;
// 88 (96, 104) 112  |  88 (96) 104 (112)  |  88/96/104  |  88-96-104
const GROUP = new RegExp(String.raw`${NUM}(?:\s*[(\[,/)\]–-](?:\s*[(\[,/)\]–-])*\s*${NUM})+(?:\s*[)\]])?`, 'g');
const SIZE = /\b(?:\d?XXS|XS|S|M|L|X{1,4}L|\dXL|one size)\b/gi;

export function parseSizes(s) {
  if (!s) return [];
  const letters = s.match(SIZE);
  if (letters && letters.length > 1) return [...new Set(letters.map((x) => x.toUpperCase()))];
  // alder og numre: "2 (4, 6, 8) år", "36-38-40"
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

// Deler teksten i biter { t, hit, all }. hit = tall valgt for størrelse nr. idx av n.
export function pickSize(text, n, idx) {
  const out = []; let last = 0;
  if (n > 1) for (const m of text.matchAll(GROUP)) {
    let raw = m[0], tail = '';
    if (/[)\]]$/.test(raw) && (raw.match(/[(\[]/g) || []).length < (raw.match(/[)\]]/g) || []).length) { tail = raw.slice(-1); raw = raw.slice(0, -1); }
    const plainDash = !/[(\[,/]/.test(raw);
    if (n === 2 && plainDash) continue; // "2-3" er som regel et intervall
    let nums = raw.match(new RegExp(NUM, 'g'));
    if (nums.length !== n) nums = raw.match(/\d+/g); // "96,104" uten mellomrom er to tall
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
    else if (!prev || prev.head || ended || MARK.test(l)) steps.push({ t: l });
    else prev.t = /[a-zæøå]-$/.test(prev.t) && /^[a-zæøå]/.test(l) ? prev.t.slice(0, -1) + l : prev.t + ' ' + l;
    ended = head || /[.!:]$/.test(l) || l.length < typical * 0.6;
  }
  return steps;
}

export function language(text) {
  const c = (re) => (text.match(re) || []).length;
  return c(/\b(?:og|masker|pinne[nr]?|omg|strikk|rett|vrang|fell|hekle?|stoff|sy|til)\b/gi) > c(/\b(?:and|the|stitch(?:es)?|rows?|knit|with|sts?|fabric|to)\b/gi) ? 'no' : 'en';
}

// Forslag til skjemaet. Bare det som står tydelig i teksten.
export function details(text) {
  const flat = text.replace(/\s+/g, ' ');
  const gauge = flat.match(/\d+(?:[.,]\d+)?\s*(?:sts?|stitches|masker|m|fm|sc|dc)\b[^.]{0,60}?(?:10\s*(?:x\s*10\s*)?cm|4\s*(?:"|”|in(?:ch(?:es)?)?\b))/i);
  const mm = [...new Set([...flat.matchAll(/\b(\d{1,2}(?:[.,]\d+)?)\s*mm\b/gi)].map((m) => m[1].replace(',', '.')))].filter((x) => +x >= 1.5 && +x <= 20).slice(0, 4);
  const low = flat.toLowerCase();
  const weight = [['Lace', /\blace[- ]?weight\b/], ['Fingering', /\bfingering\b|\bsock weight\b/], ['Sport', /\bsport[- ]?weight\b/], ['DK', /\bdk\b|double knitting/], ['Worsted', /\bworsted\b/], ['Aran', /\baran\b/], ['Bulky', /\bbulky\b|\bchunky\b/]].find(([, re]) => re.test(low));
  return { sizes: findSizes(text), gauge: gauge ? gauge[0].trim() : '', tools: mm.map((x) => x.replace('.', ',') + ' mm').join(', '), weight: weight ? weight[0] : '' };
}

const K = 'Knitting', C = 'Crochet', S = 'Sewing', F = 'Felting';
// [regex, språk, håndverk, forklaring]
const TERMS = [
  [/\bk(\d+)tog\b/i, 'en', K, (m) => `Strikk ${m[1]} masker rett sammen. Feller ${m[1] - 1}, og fellingen heller mot høyre.`],
  [/\bp(\d+)tog\b/i, 'en', K, (m) => `Strikk ${m[1]} masker vrang sammen. Feller ${m[1] - 1}.`],
  [/\bssk\b/i, 'en', K, 'Løft 2 masker rett over, én og én, og strikk dem vridd rett sammen. Feller 1, og fellingen heller mot venstre.'],
  [/\bskp\b|\bpsso\b/i, 'en', K, 'Ta 1 maske løs av, strikk videre som beskrevet, og trekk den løse masken over. Feller 1.'],
  [/\bk(\d+)\b/i, 'en', K, (m) => `Strikk ${m[1]} rett.`],
  [/\bp(\d+)\b/i, 'en', K, (m) => `Strikk ${m[1]} vrang.`],
  [/\byo\b|\byarn over\b/i, 'en', K, 'Kast: legg tråden over pinnen. Gir 1 ny maske og et hull.'],
  [/\bm1l\b/i, 'en', K, 'Øk 1 som heller mot venstre: løft tråden mellom maskene forfra og strikk den vridd rett.'],
  [/\bm1r\b/i, 'en', K, 'Øk 1 som heller mot høyre: løft tråden mellom maskene bakfra og strikk den rett.'],
  [/\bm1\b/i, 'en', K, 'Øk 1 maske med tråden mellom to masker.'],
  [/\bkfb\b/i, 'en', K, 'Strikk først foran og så bak i samme maske. Øker 1.'],
  [/\bsl\s?\d+\b|\bslip\b/i, 'en', K, 'Ta masken løst over på høyre pinne uten å strikke den.'],
  [/\btbl\b/i, 'en', K, 'Strikk i bakre maskebue, altså vridd maske.'],
  [/\bwyif\b/i, 'en', K, 'Med tråden foran arbeidet.'],
  [/\bwyib\b/i, 'en', K, 'Med tråden bak arbeidet.'],
  [/\bpm\b|\bplace marker\b/i, 'en', K, 'Sett en maskemarkør på pinnen.'],
  [/\bsm\b|\bslip marker\b/i, 'en', K, 'Flytt markøren over på den andre pinnen.'],
  [/\bco\b|\bcast on\b/i, 'en', K, 'Legg opp masker.'],
  [/\bbo\b|\bbind off\b|\bcast off\b/i, 'en', K, 'Fell av masker.'],
  [/\bst st\b|\bstockinette\b|\bstocking stitch\b/i, 'en', K, 'Glattstrikk: rett på retten og vrang på vrangen. Bare rett når du strikker rundt.'],
  [/\bgarter\b/i, 'en', K, 'Rillestrikk: rett på alle pinner frem og tilbake.'],
  [/\brib(?:bing)?\b/i, 'en', K, 'Vrangbord: veksle mellom rett og vrang som oppgitt.'],
  [/\bw&t\b|\bwrap (?:and|&) turn\b/i, 'en', K, 'Forkortet rad: legg tråden rundt neste maske og snu arbeidet.'],
  [/\bpick up and knit\b/i, 'en', K, 'Plukk opp nye masker langs kanten og strikk dem rett.'],
  [/\brs\b|\bright side\b/i, 'en', K + C, 'Retten, siden som skal synes.'],
  [/\bws\b|\bwrong side\b/i, 'en', K + C, 'Vrangen, baksiden av arbeidet.'],
  [/\bat the same time\b/i, 'en', '', 'NB: Her skjer to ting samtidig. Les hele steget og det neste før du går videre.'],
  [/\bwork even\b/i, 'en', K + C, 'Fortsett uten å øke eller felle.'],
  [/\bsc(\d+)tog\b/i, 'en', C, (m) => `Hekle ${m[1]} fastmasker sammen. Feller ${m[1] - 1}.`],
  [/\bsl st\b|\bslip stitch\b/i, 'en', C, 'Kjedemaske (kjm).'],
  [/\bsc\b|\bsingle crochet\b/i, 'en', C, 'Fastmaske (fm).'],
  [/\bhdc\b/i, 'en', C, 'Halvstav (hst).'],
  [/\bdc\b|\bdouble crochet\b/i, 'en', C, 'Stav (st) i amerikanske oppskrifter. I britiske betyr det fastmaske.'],
  [/\btr\b|\btreble\b/i, 'en', C, 'Dobbeltstav i amerikanske oppskrifter. I britiske betyr det stav.'],
  [/\bch\s?\d*\b|\bchain\b/i, 'en', C, 'Luftmaske (lm).'],
  [/\bmr\b|\bmagic (?:ring|circle)\b/i, 'en', C, 'Magisk ring: en trådløkke du hekler i og strammer til.'],
  [/\bblo\b/i, 'en', C, 'Hekle bare i bakre maskebue.'],
  [/\bflo\b/i, 'en', C, 'Hekle bare i fremre maskebue.'],
  [/\binc\b|\bincrease\b/i, 'en', K + C, 'Øk antall masker.'],
  [/\bdec\b|\bdecrease\b/i, 'en', K + C, 'Fell, altså gjør færre masker.'],
  [/\*/, '', K + C, 'Stjerne: gjenta det som står mellom stjernene.'],
  [/\b(\d+) ?r(?:ett)? sm\b|\b(\d+) rett sammen\b/i, 'no', K, (m) => `Strikk ${m[1] || m[2]} masker rett sammen. Feller ${(m[1] || m[2]) - 1}.`],
  [/\bkast\b/i, 'no', K, 'Legg tråden over pinnen. Gir 1 ny maske og et hull.'],
  [/\bvridd\b|\bvr r\b/i, 'no', K, 'Strikk i bakre maskebue, så masken vris.'],
  [/\bvrangbord\b/i, 'no', K, 'Veksle mellom rett og vrang som oppgitt.'],
  [/\bglattstrikk\b/i, 'no', K, 'Rett på retten og vrang på vrangen. Bare rett når du strikker rundt.'],
  [/\brillestrikk\b|\briller?\b/i, 'no', K, 'Rett på alle pinner. To pinner blir én rille.'],
  [/\bfell av\b/i, 'no', K, 'Avslutt maskene: strikk 2 og trekk den første over den andre.'],
  [/\braglan\w*/i, 'no', K, 'Felling eller øking i skrå linjer mellom bol og ermer.'],
  [/\bforkortede pinner\b|\bvendepinner?\b/i, 'no', K, 'Snu før pinnen er ferdig, så arbeidet blir høyere på ett sted.'],
  [/\bomg\b/i, 'no', K + C, 'Omgang, én runde rundt.'],
  [/\bsamtidig\b/i, 'no', '', 'NB: Her skjer to ting samtidig. Les hele steget og det neste før du går videre.'],
  [/\blm\b/i, 'no', C, 'Luftmaske: hent tråden gjennom løkken på nålen.'],
  [/\bkjm\b/i, 'no', C, 'Kjedemaske: stikk ned og hent tråden gjennom alt.'],
  [/\bfm\b/i, 'no', C, 'Fastmaske: stikk ned, hent tråden, kast og trekk gjennom begge løkkene.'],
  [/\bhst\b/i, 'no', C, 'Halvstav: kast, stikk ned, hent tråden og trekk gjennom alle tre løkkene.'],
  [/\bdst\b|\bdobbeltstav\b/i, 'no', C, 'Dobbeltstav: to kast før du stikker ned.'],
  [/\bst\b|\bstav\b/i, 'no', C, 'Stav: ett kast, stikk ned, hent tråden og trekk gjennom to og to løkker.'],
  [/\bseam allowance\b|\bsømmonn\b/i, '', S, 'Sømmonn: stoffet mellom sømmen og klippekanten.'],
  [/\brst\b|\bright sides? together\b|\brette mot rette\b/i, '', S, 'Rette mot rette: legg de pene sidene inn mot hverandre.'],
  [/\btopstitch\w*|\bstikning\w*/i, '', S, 'Stikning: en synlig søm på retten, nær kanten.'],
  [/\bbast(?:e|ing)\b|\btråkle?\b/i, '', S, 'Tråkle: sy løst for å holde stoffet på plass. Fjernes etterpå.'],
  [/\binterfacing\b|\binnleggsstoff\b|\bvlieseline\b/i, '', S, 'Innlegg som strykes eller sys på for å stive av stoffet.'],
  [/\bgrain ?line\b|\btrådretning\w*/i, '', S, 'Trådretning: pilen på mønsteret skal ligge parallelt med jarekanten.'],
  [/\bon (?:the )?fold\b|\bmot (?:stoff)?brett\w*/i, '', S, 'Mot stoffbretten: legg stoffet dobbelt og mønsterkanten på bretten. Ikke klipp i bretten.'],
  [/\bdarts?\b|\binnsnitt\w*/i, '', S, 'Innsnitt: en kileformet søm som gir form.'],
  [/\bhem\b|\bfald\w*|\bfold opp\b/i, '', S, 'Fald: brett inn kanten og sy den fast.'],
  [/\bnotch(?:es)?\b|\bpassmerke\w*|\bhakk\b/i, '', S, 'Passmerker: små merker som skal møtes når delene sys sammen.'],
  [/\bbias\b|\bskråbånd\b|\bpå skrå\b/i, '', S, 'På skrå, 45 grader mot trådretningen. Da blir stoffet elastisk.'],
  [/\bgather\w*|\brynk\w*/i, '', S, 'Rynk: sy to lange sømmer og dra i trådene så stoffet samles.'],
  [/\bserge\w*|\boverlock\w*|\bsikksakk\b|\bzigzag\b/i, '', S, 'Sikre kanten så den ikke rakner.'],
  [/\bneedle felt\w*|\bnålefilt\w*/i, '', F, 'Nålefilting: stikk med filtenål til ullen fester seg. Stikk rett ned, ikke på skrå, så nålen ikke knekker.'],
  [/\bwet felt\w*|\bvåtfilt\w*|\btov(?:e|es|ing)\b/i, '', F + K, 'Toving: varmt vann, såpe og bevegelse filtrer ullen. Den krymper, så lag en prøvelapp.'],
  [/\broving\b|\bkardet ull\b|\bcarded\b/i, '', F, 'Kardet ull: løs, ubearbeidet ull som fibrene lett fester seg i.'],
  [/\bcore wool\b|\bkjerneull\b/i, '', F, 'Kjerneull: rimelig ull til innsiden, som dekkes med farget ull.'],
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
