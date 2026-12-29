// Barcode scanner and label reader. Both run on the phone; no photo leaves it. The libraries load on first use.
import { parseLabel } from './label.js';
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

let worker;
const ocr = () => (worker ||= import('../vendor/scan/tesseract.esm.min.js').then(async (T) => {
  const w = await (T.createWorker || T.default.createWorker)('eng', 1, { workerPath: at('worker.min.js'), corePath: at('tesseract-core-simd-lstm.wasm.js'), langPath: at('').replace(/\/$/, ''), workerBlobURL: false, cacheMethod: 'none' });
  await w.setParameters({ tessedit_pageseg_mode: '3', user_defined_dpi: '200' });
  return w;
}).catch((e) => { worker = null; throw e; }));

function picture(img, max, turn) {
  const s = Math.min(2, max / Math.max(img.width, img.height)), w = Math.round(img.width * s), h = Math.round(img.height * s), c = document.createElement('canvas');
  [c.width, c.height] = turn % 180 ? [h, w] : [w, h];
  const x = c.getContext('2d', { willReadFrequently: true }); x.translate(c.width / 2, c.height / 2); x.rotate((turn * Math.PI) / 180); x.drawImage(img, -w / 2, -h / 2, w, h);
  return c;
}

// Reads a photo of a label: { barcode, name, brand, meters, … }. Turns the photo when the text is sideways.
export async function readLabel(img) {
  const plain = picture(img, 1800, 0), px = plain.getContext('2d').getImageData(0, 0, plain.width, plain.height);
  const code = await decode(px).catch(() => ''), w = await ocr(); let best = {}, score = -1;
  for (const turn of [0, 90, 270]) {
    const { data } = await w.recognize(picture(img, 1800, turn), {}, { blocks: true, text: false });
    const lines = (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).map((l) => ({ words: l.words.filter((q) => q.confidence > 28), l })).filter((q) => q.words.length)
      .map(({ words, l }) => ({ text: words.map((q) => q.text).join(' '), size: words.reduce((s, q) => s + (q.bbox.y1 - q.bbox.y0), 0) / words.length, y: l.bbox.y0 }));
    const r = parseLabel(lines), n = Object.keys(r).filter((k) => k !== 'name').length;
    if (n > score) { score = n; best = r; }
    if (n >= 3) break;
  }
  if (score < 1) best = {}; // only noise
  if (code) best.barcode = normalCode(code);
  return best;
}
