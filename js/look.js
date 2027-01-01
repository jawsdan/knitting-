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
// Looks for more of the same yarn outside what was found: colors that are common in the garment and rare along the edge of the photo.
function another(canvas, a) {
  const W = canvas.width, H = canvas.height, N = W * H, d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, r = Math.max(1, Math.round(Math.max(W, H) / 260)), ch = [0, 1, 2].map((c) => { const m = new Float32Array(N); for (let i = 0; i < N; i++) m[i] = d[i * 4 + c]; return boxMean(m, W, H, r); });
  const bin = (i) => ((ch[0][i] >> 4) << 8) | ((ch[1][i] >> 4) << 4) | (ch[2][i] >> 4), own = new Float32Array(4096), rim = new Float32Array(4096), e = Math.round(Math.min(W, H) * 0.05); let no = 0, nr = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (a[i] > 0.9) { own[bin(i)]++; no++; } else if (a[i] < 0.1 && (x < e || y < e || x >= W - e || y >= H - e)) { rim[bin(i)]++; nr++; } }
  const good = new Uint8Array(4096); for (let k = 0; k < 4096; k++) good[k] = own[k] / no > 0.002 && own[k] / no > 4 * (rim[k] / (nr || 1)) ? 1 : 0; const like = (i) => good[bin(i)];
  const free = new Float32Array(N); for (let i = 0; i < N; i++) free[i] = a[i] < 0.5 && like(i) ? 1 : 0; const R = Math.max(4, Math.round(Math.max(W, H) / 40)), m = boxMean(free, W, H, R), points = []; // solid patches only, not scattered specks
  const seen = new Uint8Array(N), found = []; for (let s = 0; s < N; s++) if (m[s] > 0.6 && !seen[s]) { const st = [s]; let n = 0, top = s; seen[s] = 1; while (st.length) { const i = st.pop(), x = i % W; n++; if (m[i] > m[top]) top = i; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && m[j] > 0.6) { seen[j] = 1; st.push(j); } } if (n > no * 0.04) found.push([n, top]); }
  for (const [, i] of found.sort((p, q) => q[0] - p[0]).slice(0, 2)) points.push([(i % W) / W, ((i / W) | 0) / H]); return { points, like };
}
// Soft coverage 0..1 of the garment at (x, y), given as fractions of the photo. Null when nothing sensible is there.
export async function findGarment(canvas, x = 0.5, y = 0.5) {
  const { thing, person } = await load(), W = canvas.width, H = canvas.height, N = W * H;
  const r = thing.segment(canvas, { keypoint: { x, y } }), a = full(r.confidenceMasks.at(-1), W, H); r.close();
  let n = 0; for (let i = 0; i < N; i++) { a[i] = Math.max(0, Math.min(1, (a[i] - 0.5) * 2.5 + 0.5)); if (a[i] > 0.5) n++; } if (n < N * 0.015) return null;
  const more = another(canvas, a); // the other mitten of a pair, or a part that was missed
  for (const [px, py] of more.points) { const q = thing.segment(canvas, { keypoint: { x: px, y: py } }), b = full(q.confidenceMasks.at(-1), W, H); q.close(); let size = 0, fresh = 0, same = 0; for (let i = 0; i < N; i++) { b[i] = Math.max(0, Math.min(1, (b[i] - 0.5) * 2.5 + 0.5)); if (b[i] > 0.5) { size++; if (a[i] <= 0.5) { fresh++; if (more.like(i)) same++; } } }
    if (fresh > n * 0.04 && fresh < n * 3.5 && same > fresh * (fresh > n * 1.6 ? 0.8 : 0.7)) for (let i = 0; i < N; i++) if (b[i] > a[i]) a[i] = b[i]; }
  if (person) { // worn by someone: leave out hair, face and hands
    const q = person.segment(canvas), [hair, body, face, wear] = [1, 2, 3, 4].map((k) => full(q.confidenceMasks[k], W, H)); q.close();
    let skin = 0, clothes = 0; for (let i = 0; i < N; i++) if (a[i] > 0.5) { if (hair[i] + body[i] + face[i] > 0.6) skin++; if (wear[i] > 0.5) clothes++; }
    if (skin > n * 0.012 && clothes > n * 0.35) for (let i = 0; i < N; i++) a[i] *= 1 - Math.max(0, Math.min(1, (hair[i] + body[i] + face[i] - 0.35) / 0.3));
    if (skin > n * 0.012 && clothes > n * 0.35) { const m = boxMean(a, W, H, Math.round(Math.max(W, H) / 60)); for (let i = 0; i < N; i++) if (m[i] < 0.3) a[i] = 0; } // thin lines left around the hair
  }
  { // a loose piece that is much smoother than the rest, such as the phone in a mirror photo, is not knitting
    const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, v = Float32Array.from({ length: N }, (_, i) => Math.sqrt(0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2])), e = Math.max(1, Math.round(Math.max(W, H) / 400)), m = boxMean(v, W, H, e), deep = boxMean(Float32Array.from(a, (x) => (x > 0.5 ? 1 : 0)), W, H, e * 2), seen = new Uint8Array(N), parts = [];
    for (let s = 0; s < N; s++) if (a[s] > 0.5 && !seen[s]) { const st = [s], px = [], bits = []; seen[s] = 1; while (st.length) { const i = st.pop(), x = i % W; px.push(i); if (deep[i] > 0.999) bits.push(Math.abs(v[i] - m[i])); for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && a[j] > 0.5) { seen[j] = 1; st.push(j); } } bits.sort((p, q) => p - q); parts.push({ px, busy: bits.length > 20 ? bits[bits.length >> 1] : null }); }
    parts.sort((p, q) => q.px.length - p.px.length); const main = parts[0]; for (const t of parts.slice(1)) if (main.busy && t.px.length < main.px.length * 0.08 && (t.busy === null || t.busy < main.busy * 0.4)) { for (const i of t.px) a[i] = 0; } }
  return a;
}
