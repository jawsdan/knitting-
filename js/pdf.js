// PDF support for patterns: cover thumbnail + an in-app page viewer (pdf.js).
import * as pdfjs from '../vendor/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;

const load = (buf) => pdfjs.getDocument({ data: new Uint8Array(buf.slice(0)) }).promise; // pdf.js takes over the bytes, so pass a copy

const plain = (s) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

async function draw(page, width) {
  const base = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: width / base.width });
  const c = document.createElement('canvas');
  c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  return c;
}

export async function cover(buf) {
  const doc = await load(buf);
  try {
    const c = await draw(await doc.getPage(1), 240);
    const meta = await doc.getMetadata().catch(() => null);
    return { thumb: c.toDataURL('image/jpeg', 0.75), pages: doc.numPages, title: (meta?.info?.Title || '').trim() };
  } finally { doc.destroy(); }
}

// Fills `box` with one placeholder per page; pages are drawn as they scroll near and freed when far away.
export async function view(buf, box, onPick, saved) {
  const doc = await load(buf);
  const first = (await doc.getPage(1)).getViewport({ scale: 1 });
  const px = () => Math.min(2000, box.clientWidth * Math.min(devicePixelRatio || 1, 2) * 1.5);
  const io = new IntersectionObserver((entries) => entries.forEach(async (e) => {
    const el = e.target;
    if (!e.isIntersecting) { const c = el.querySelector('canvas'); if (c && el.dataset.done === '2') { c.width = 0; c.remove(); el.dataset.done = ''; } return; }
    if (el.dataset.done) return;
    el.dataset.done = '1';
    try {
      const c = await draw(await doc.getPage(Number(el.dataset.n)), px());
      el.style.aspectRatio = `${c.width} / ${c.height}`;
      el.append(c); el.dataset.done = '2';
    } catch { el.dataset.done = ''; }
  }), { root: box, rootMargin: '900px 0px' });
  for (let n = 1; n <= doc.numPages; n++) {
    const el = document.createElement('div');
    el.className = 'pg'; el.dataset.n = n; el.style.aspectRatio = `${first.width} / ${first.height}`;
    box.append(el); io.observe(el);
  }
  const count = (all) => { let at = 0; for (const s of all) { s.at = at; at += s.key.length; } return all; };
  let spots = saved?.length ? count(saved.map((s) => ({ ...s, key: plain(s.t) }))) : null; // pages that are pictures were read before
  const read = async () => {
    if (spots) return spots; const all = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), vp = page.getViewport({ scale: 1 });
      for (const it of (await page.getTextContent()).items) {
        if (!it.str.trim()) continue; const [, , , , x, y] = it.transform, h = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10, r = vp.convertToViewportRectangle([x, y - h * 0.25, x + it.width, y + h * 0.95]);
        all.push({ n, key: plain(it.str), x0: Math.min(r[0], r[2]) / vp.width, x1: Math.max(r[0], r[2]) / vp.width, y0: Math.min(r[1], r[3]) / vp.height, y1: Math.max(r[1], r[3]) / vp.height });
      }
    }
    return (spots = count(all));
  };
  // finds every step in the text of the pages, in order, so repeated lines are told apart
  let starts = [];
  const place = async (texts) => { const all = await read(), hay = all.map((s) => s.key).join(''); let from = 0; starts = texts.map((t) => { const k = plain(t); let i = k ? hay.indexOf(k, from) : -1; if (i < 0 && k.length > 24) i = hay.indexOf(k.slice(0, 24), from); if (i < 0) return null; from = i + Math.min(k.length, 24); return [i, i + k.length]; }); };
  const mark = async (i, jump) => {
    const all = await read(); box.querySelectorAll('.here').forEach((e) => e.remove()); const r = starts[i]; if (!r) return false;
    const lines = []; // one band per printed line
    for (const s of all) if (s.at < r[1] && s.at + s.key.length > r[0]) { const l = lines.at(-1); if (l && l.n === s.n && Math.abs(l.y0 - s.y0) < 0.006) { l.x1 = Math.max(l.x1, s.x1); l.x0 = Math.min(l.x0, s.x0); } else lines.push({ ...s }); }
    lines.forEach((l, k) => { const e = document.createElement('i'); e.className = 'here'; e.style.cssText = `left:${l.x0 * 100 - 1}%;top:${l.y0 * 100}%;width:${(l.x1 - l.x0) * 100 + 2}%;height:${(l.y1 - l.y0) * 100}%`; box.children[l.n - 1].append(e); if (!k && jump) e.scrollIntoView({ block: 'center', inline: 'center' }); });
    return true;
  };
  if (onPick) box.addEventListener('click', async (e) => {
    const pg = e.target.closest('.pg'); if (!pg) return; const b = pg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    const s = (await read()).filter((q) => q.n === Number(pg.dataset.n) && x > q.x0 - 0.04 && x < q.x1 + 0.04 && y > q.y0 - 0.006 && y < q.y1 + 0.006)[0]; if (!s) return;
    let hit = -1; starts.forEach((r, i) => { if (r && s.at + s.key.length > r[0] && s.at < r[1]) hit = i; }); if (hit >= 0) onPick(hit);
  });
  return { place, mark, pages: doc.numPages, close: () => { io.disconnect(); doc.destroy(); } };
}

// Reads a PDF whose pages are pictures. Takes some seconds per page. note(page, pages) tells how far it is and can return false to stop.
export async function readPictures(buf, note) {
  const doc = await load(buf); let r;
  try {
    const { mend, language } = await import('./guide.js'); r = await (await import('./scan.js')).pageReader(); const pages = [], spots = [];
    for (let n = 1, sure = false; n <= doc.numPages; n++) {
      if (note(n, doc.numPages) === false) return null;
      const c = await draw(await doc.getPage(n), 1700), lines = (await r.page(c)).map((l) => ({ ...l, n, t: mend(l.t) })); c.width = 0;
      if (!sure && lines.length > 12) { sure = true; if (language(lines.map((l) => l.t).join(' ')) === 'en') { await r.english(); pages.length = spots.length = 0; n = 0; continue; } } // an English pattern: start again with the English model
      pages.push(lines.map((l) => l.t).join('\n')); spots.push(...lines);
    }
    return { text: pages.join('\n\f'), spots };
  } finally { r?.close(); doc.destroy(); }
}
// The text of the PDF, line by line. Empty for scanned PDFs.
export async function text(buf) {
  const doc = await load(buf);
  try {
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const items = (await (await doc.getPage(n)).getTextContent()).items;
      let out = '', y = null;
      for (const it of items) {
        const ny = it.transform[5];
        if (y !== null && it.str && Math.abs(ny - y) > 3 && !out.endsWith('\n')) out += '\n';
        out += it.str + (it.hasEOL ? '\n' : '');
        if (it.str) y = ny;
      }
      pages.push(out);
    }
    return pages.join('\n\f');
  } finally { doc.destroy(); }
}
