// Barcode scanner and label reader. Both run on the phone; no photo leaves it. The libraries load on first use.
import { parseLabel, makerOf, bare } from './label.js';
import { flatten } from './flatten.js';
import { careSymbols } from './symbols.js';
const at = (f) => new URL('../vendor/scan/' + f, import.meta.url).href;

let reader;
async function decode(image) {
  reader ||= import('../vendor/scan/reader/index.js').then(async (z) => { await z.prepareZXingModule({ overrides: { locateFile: () => at('zxing_reader.wasm') }, fireImmediately: true }); return z; });
  const z = await reader.catch((e) => { reader = null; throw e; });
  const r = await z.readBarcodes(image, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 });
  return r.find((x) => x.isValid)?.text || '';
}
// The same product can be read as 12 or 13 digits, so always keep 13.
export const normalCode = (s) => { const d = String(s || '').replace(/\D/g, ''); return d.length === 12 ? '0' + d : d; };

// Live scanning into a <video>. Calls found(code) once; returns a stop function.
export async function startCamera(video, found) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } });
  let on = true; const stop = () => { on = false; stream.getTracks().forEach((t) => t.stop()); };
  try {
    video.srcObject = stream; await video.play();
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    (async () => {
      while (on) {
        if (video.videoWidth) {
          const s = Math.min(1, 1000 / video.videoWidth); c.width = video.videoWidth * s; c.height = video.videoHeight * s; x.drawImage(video, 0, 0, c.width, c.height);
          const code = await decode(x.getImageData(0, 0, c.width, c.height)).catch(() => '');
          if (code && on) { stop(); found(normalCode(code)); return; }
        }
        await new Promise((r) => setTimeout(r, 120));
      }
    })();
  } catch (e) { stop(); throw e; }
  return stop;
}

// Reads whole pages of a pattern. Norwegian first; the two models mixed read "ø" wrong, so english() changes over. page(canvas) returns the printed lines and where they are, 0..1.
export async function pageReader() {
  const T = await import('../vendor/scan/tesseract.esm.min.js'), w = await (T.createWorker || T.default.createWorker)('nor', 1, { workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none' });
  const set = () => w.setParameters({ tessedit_pageseg_mode: '4', user_defined_dpi: '200' }); await set();
  return {
    english: async () => { await w.reinitialize('eng', 1); await set(); },
    page: async (c) => { const { data } = await w.recognize(c, {}, { blocks: true, text: false }); return (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).filter((l) => l.confidence > 40 && l.text.trim()).map((l) => ({ t: l.text.trim(), x0: l.bbox.x0 / c.width, x1: l.bbox.x1 / c.width, y0: l.bbox.y0 / c.height, y1: l.bbox.y1 / c.height })); },
    close: () => w.terminate(),
  };
}

let worker;
const ocr = () => (worker ||= import('../vendor/scan/tesseract.esm.min.js').then(async (T) => {
  const w = await (T.createWorker || T.default.createWorker)('eng', 1, { workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none' });
  return w;
}).catch((e) => { worker = null; throw e; }));

function picture(img, max, turn) {
  const s = Math.min(2, max / Math.max(img.width, img.height)), w = Math.round(img.width * s), h = Math.round(img.height * s), c = document.createElement('canvas');
  [c.width, c.height] = turn % 180 ? [h, w] : [w, h];
  const x = c.getContext('2d', { willReadFrequently: true }); x.translate(c.width / 2, c.height / 2); x.rotate((turn * Math.PI) / 180); x.drawImage(img, -w / 2, -h / 2, w, h);
  return c;
}

// mode 3 finds blocks of text, 11 finds scattered words
async function read(w, canvas, mode, note) {
  await w.setParameters({ tessedit_pageseg_mode: mode, user_defined_dpi: '200', tessedit_char_whitelist: '' });
  const { data } = await w.recognize(canvas, {}, { blocks: true, text: false });
  const lines = (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).map((l) => l.words.filter((q) => q.confidence > 28)).filter((q) => q.length)
    .map((q) => ({ text: q.map((x) => x.text).join(' '), size: q.reduce((s, x) => s + (x.bbox.y1 - x.bbox.y0), 0) / q.length, conf: q.reduce((s, x) => s + x.confidence, 0) / q.length, words: q.map((x) => ({ text: x.text, x: x.bbox.x0, y: x.bbox.y0, w: x.bbox.x1 - x.bbox.x0, h: x.bbox.y1 - x.bbox.y0 })) }));
  const r = parseLabel(lines);
  return r;
}
const count = (r) => Object.keys(r).filter((k) => !['name', 'sure', 'weight', 'whole', 'maybe'].includes(k)).length;

// Reads a photo of a label: { barcode, name, brand, meters, … }. Works out which way the text runs.
export async function readLabel(img) {
  const plain = picture(img, 1800, 0), px = plain.getContext('2d').getImageData(0, 0, plain.width, plain.height);
  const code = await decode(px).catch(() => ''), w = await ocr(), flat = flatten(img), page = (turn, letter) => (flat ? flat.page(turn, letter) : picture(img, 1800, turn));
  let up = 0, first = {};
  for (const turn of [0, 90, 270, 180]) { const r = await read(w, page(turn, 18), '3', turn); if (count(r) > count(first)) { first = r; up = turn; } if (count(first) >= 3) break; }
  const all = [first, await read(w, page(up, 30), '11', up + ' large')];
  const missing = () => !all.some((r) => r.lot) || !all.some((r) => r.shade);
  if (missing()) all.push(await read(w, page(up, 22), '11', up + ' again'));
  // the color and lot number are often printed across the rest
  if (!all.some((r) => r.lot || r.shade)) for (const turn of [90, 270]) { for (const size of [30, 20]) { const { lot, shade } = await read(w, page((up + turn) % 360, size), '11', up + turn + ' across'); if (lot || shade) all.push({ lot, shade }); if (!missing()) break; } if (all.some((r) => r.lot || r.shade)) break; }
  const best = {}, names = all.filter((r) => r.name).map((r) => ({ ...r, sure: r.sure * all.filter((o) => o.name === r.name).length })).sort((a, b) => b.sure - a.sure);
  for (const r of all) for (const k in r) if (best[k] === undefined && r[k] !== undefined) best[k] = r[k];
  const maker = bare(all.find((r) => r.brand && !r.maybe)?.brand || ''), name = names.find((r) => !maker.includes(bare(r.name)));
  delete best.name; if (name) best.name = name.name; 
  const fib = all.find((r) => r.whole), sureBrand = all.find((r) => r.brand && !r.maybe), agreed = (k) => { const v = all.map((r) => r[k]).filter(Boolean), n = (x) => v.filter((y) => y === x).length; return v.sort((a, b) => n(b) - n(a) || b.length - a.length)[0]; }; // what most readings say, else the longest
  if (fib) best.fiber = fib.fiber; if (sureBrand) best.brand = sureBrand.brand; for (const k of ['lot', 'shade']) if (agreed(k)) best[k] = agreed(k);
  for (const k of ['sure', 'whole', 'maybe']) delete best[k];
  const care = Object.assign({}, ...all.map((r) => r.care || {}));
  if (flat) {
    const c = flat.page(up, 45), digits = async (b) => {
      const o = document.createElement('canvas'), k = 90 / b.h; o.width = b.w * k + 60; o.height = 150; const x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, b.x, b.y, b.w, b.h, 30, 30, b.w * k, 90);
      await w.setParameters({ tessedit_pageseg_mode: '11', tessedit_char_whitelist: '0123456789' }); const { data } = await w.recognize(o);
      return Number(data.text.match(/[3-9]0/)?.[0]) || 0;
    };
    const s = await careSymbols(c, flat.size * flat.scale(45), digits).catch(() => null);
    if (s) { for (const k in s) care[k] ||= s[k]; }
  }
  if (Object.keys(care).length) best.care = care;
  if (count(best) < 1) return code ? { barcode: normalCode(code), ...(makerOf(code) && { brand: makerOf(code) }) } : {}; // only noise
  if (code) { best.barcode = normalCode(code); if (makerOf(best.barcode)) best.brand = makerOf(best.barcode); }
  return best;
}
