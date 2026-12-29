// Finds the garment in a photo with two small image models that run on the phone (MediaPipe, Apache 2.0). No photo is sent anywhere.
import { boxMean } from './photo.js';
const at = (f) => new URL('../vendor/look/' + f, import.meta.url).href;
let ready = null;
const load = () => (ready ||= (async () => {
  const { InteractiveSegmenter, ImageSegmenter } = await import('../vendor/look/vision_bundle.mjs'), files = { wasmLoaderPath: at('vision_wasm_internal.js'), wasmBinaryPath: at('vision_wasm_internal.wasm') };
  const opt = (m) => ({ baseOptions: { modelAssetPath: at(m), delegate: 'CPU' }, outputConfidenceMasks: true, outputCategoryMask: false });
  const thing = await InteractiveSegmenter.createFromOptions(files, opt('touch.tflite')); // what is under a point
  const person = await ImageSegmenter.createFromOptions(files, { ...opt('cloth.tflite'), runningMode: 'IMAGE' }).catch(() => null); // hair, skin and clothes
  return { thing, person };
})().catch((e) => { ready = null; throw e; }));

const full = (m, W, H) => { const g = m.getAsFloat32Array(), o = new Float32Array(W * H), w = m.width, h = m.height; if (w === W && h === H) { o.set(g); return o; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = g[Math.floor(y * h / H) * w + Math.floor(x * w / W)]; return o; };
// Soft coverage 0..1 of the garment at (x, y), given as fractions of the photo. Null when nothing sensible is there.
export async function findGarment(canvas, x = 0.5, y = 0.5) {
  const { thing, person } = await load(), W = canvas.width, H = canvas.height, N = W * H;
  const r = thing.segment(canvas, { keypoint: { x, y } }), a = full(r.confidenceMasks.at(-1), W, H); r.close();
  let n = 0; for (let i = 0; i < N; i++) { a[i] = Math.max(0, Math.min(1, (a[i] - 0.5) * 2.5 + 0.5)); if (a[i] > 0.5) n++; } if (n < N * 0.015) return null;
  if (person) { // worn by someone: leave out hair, face and hands
    const q = person.segment(canvas), [hair, body, face, wear] = [1, 2, 3, 4].map((k) => full(q.confidenceMasks[k], W, H)); q.close();
    let skin = 0, clothes = 0; for (let i = 0; i < N; i++) if (a[i] > 0.5) { if (hair[i] + body[i] + face[i] > 0.6) skin++; if (wear[i] > 0.5) clothes++; }
    if (skin > n * 0.012 && clothes > n * 0.35) for (let i = 0; i < N; i++) a[i] *= 1 - Math.max(0, Math.min(1, (hair[i] + body[i] + face[i] - 0.35) / 0.3));
    if (skin > n * 0.012 && clothes > n * 0.35) { const m = boxMean(a, W, H, Math.round(Math.max(W, H) / 60)); for (let i = 0; i < N; i++) if (m[i] < 0.3) a[i] = 0; } // thin lines left around the hair
  }
  return a;
}
