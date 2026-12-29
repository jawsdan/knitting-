// The chart ruler: a frame around the chart, a band on the row you are knitting, and buttons to move up, down and repeat.
// Finds a printed grid on a page: many long, equally spaced horizontal lines above each other.
export function findGrid(canvas, inside) {
  const W = canvas.width, H = canvas.height; if (!W || !H) return null;
  const z = Math.min(1, 1200 / W), w = Math.round(W * z), h = Math.round(H * z), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data;
  const a = inside ? [inside.x0 * w, inside.y0 * h, inside.x1 * w, inside.y1 * h].map(Math.round) : [0, 0, w, h], runs = [];
  const lum = (x, y) => { const i = (y * w + x) * 4; return 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; };
  for (let y = Math.max(1, a[1] - 3); y < Math.min(h - 1, a[3] + 3); y++) { // the longest run of pixels darker than the row above or below
    let best = null, s = -1, gap = 0;
    for (let x = a[0]; x <= a[2]; x++) {
      const v = x < a[2] && x < w ? lum(x, y) : 255, on = v < 235 && (x >= w || v < Math.max(y > 1 ? lum(x, y - 2) : 255, y < h - 2 ? lum(x, y + 2) : 255) - 8 || v < 90);
      if (on) { if (s < 0) s = x; gap = 0; } else if (s >= 0 && ++gap > 3) { if (!best || x - gap - s > best[1] - best[0]) best = [s, x - gap]; s = -1; gap = 0; }
    }
    if (s >= 0 && (!best || a[2] - s > best[1] - best[0])) best = [s, a[2]];
    if (best && best[1] - best[0] > (inside ? 0.6 * (a[2] - a[0]) : 0.12 * w)) runs.push([y, ...best]);
  }
  const lines = []; for (const r of runs) { const l = lines.at(-1); if (l && r[0] - l.y1 <= 2 && Math.abs(r[1] - l.x0) < 9) l.y1 = r[0]; else lines.push({ y0: r[0], y1: r[0], x0: r[1], x1: r[2] }); }
  let best = null;
  for (const l of lines) {
    const same = lines.filter((q) => Math.abs(q.x0 - l.x0) < 8 && Math.abs(q.x1 - l.x1) < 12); if (same.length < 5) continue;
    const gaps = same.slice(1).map((q, i) => (q.y0 + q.y1 - same[i].y0 - same[i].y1) / 2), mid = gaps.slice().sort((p, q) => p - q)[gaps.length >> 1]; if (mid < 4) continue;
    let from = 0, top = 0, n = 0; const near = (v) => Math.abs(v / mid - Math.round(v / mid)) < 0.22 && v / mid < 3.5; // the longest evenly spaced stretch
    for (let i = 0, s = 0; i <= gaps.length; i++) if (i === gaps.length || !near(gaps[i])) { if (i - s > n) { n = i - s; from = s; top = i; } s = i + 1; }
    if (n >= 4 && (!best || n > best.n)) { const A = same[from], B = same[top], y0 = (A.y0 + A.y1) / 2, y1 = (B.y0 + B.y1) / 2; best = { n, rows: Math.round((y1 - y0) / ((y1 - y0) / Math.round((y1 - y0) / mid))), x0: A.x0 / w, x1: A.x1 / w, y0: y0 / h, y1: y1 / h }; }
  }
  return best;
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// o: { el: the viewer, box: its pages, state: where the place is kept, page(): the page in view, count(d), save(), toast(), I }
export function ruler({ el, box, state: c, page, count, save, toast, I, zoom }) {
  const bar = document.createElement('footer'), lay = document.createElement('div'); bar.className = 'rul-bar'; lay.className = 'rul'; el.append(bar); let setup = !c.rows, own = false, lock = null;
  const host = () => box.querySelector(`.pg[data-n="${c.page}"]`), pic = () => host()?.querySelector('canvas, img');
  const canvasOf = () => { const p = pic(); if (!p) return null; if (p.tagName === 'CANVAS') return p; const k = document.createElement('canvas'); k.width = p.naturalWidth; k.height = p.naturalHeight; if (!k.width) return null; k.getContext('2d').drawImage(p, 0, 0); return k; };
  const fit = (f) => { if (f) Object.assign(c, { x0: f.x0, x1: f.x1, y0: f.y0, y1: f.y1, rows: f.rows }); };
  const start = () => { // a first guess at where the chart is
    c.page = page(); Object.assign(c, { x0: 0.12, x1: 0.88, y0: 0.25, y1: 0.7, rows: 20, row: 1, rep: 1 }); const k = canvasOf(), f = k && findGrid(k); fit(f); c.found = !!f;
  };
  if (!c.rows) start();
  const paint = (scroll) => {
    const h = host(); if (!h) return; if (lay.parentElement !== h) h.append(lay);
    lay.style.cssText = `left:${c.x0 * 100}%;top:${c.y0 * 100}%;width:${(c.x1 - c.x0) * 100}%;height:${(c.y1 - c.y0) * 100}%`; const u = 100 / c.rows, t = 100 - c.row * u;
    lay.className = 'rul' + (setup ? ' set' : '');
    lay.innerHTML = setup ? `${Array.from({ length: Math.min(200, c.rows - 1) }, (_, i) => `<s style="top:${(i + 1) * u}%"></s>`).join('')}${['nw', 'ne', 'sw', 'se'].map((k) => `<b data-h="${k}" class="h-${k}"></b>`).join('')}` : `<i class="done" style="top:${t + u}%;height:${100 - t - u}%"></i><i class="todo" style="height:${t}%"></i><i class="now" style="top:${t}%;height:${u}%"></i>`;
    bar.innerHTML = setup
      ? `<p>${c.found ? 'I found this chart. Check that the lines match the rows.' : 'Drag the corners so the frame fits the chart.'}</p><div class="row"><span class="grow">Rows in the chart</span><button class="round" data-n="-1" aria-label="One row less">${I.minus}</button><input type="number" inputmode="numeric" min="1" max="400" value="${c.rows}" aria-label="Rows in the chart"><button class="round" data-n="1" aria-label="One row more">${I.plus}</button></div><button class="btn block" data-ok>Use the ruler</button>`
      : `<div class="rul-t"><span><b>Row ${c.row} of ${c.rows}</b><span>Repeat ${c.rep}${c.row >= c.rows ? '. Last row, tap Repeat when it is done' : ''}</span></span><button class="btn sm ghost" data-set>Adjust</button></div><div class="row"><button class="btn ${c.row >= c.rows ? 'hot' : 'ghost'} grow" data-rep>Repeat</button><button class="btn ghost rul-a" data-down aria-label="One row down" ${c.row === 1 && c.rep === 1 ? 'disabled' : ''}>${I.down}</button><button class="btn rul-a up" data-up aria-label="Row done, move up" ${c.row >= c.rows ? 'disabled' : ''}>${I.up}</button></div>`;
    if (scroll) { const b = (setup ? lay : lay.querySelector('.now')).getBoundingClientRect(), v = box.getBoundingClientRect(); if (setup) lay.scrollIntoView({ block: 'center', inline: 'center' }); else if (b.top < v.top + 70 || b.bottom > v.bottom - 60) box.scrollBy({ top: (b.top + b.bottom) / 2 - (v.top + v.bottom) / 2, behavior: 'smooth' }); }
  };
  const move = (d) => {
    if (d > 0) { if (c.row >= c.rows) return; c.row++; count(1); }
    else if (c.row > 1) { c.row--; count(-1); } else if (c.rep > 1) { c.rep--; c.row = Math.min(c.rows, c.last || c.rows); c.last = 0; count(-1); }
    save(); paint(true);
  };
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const q = b.dataset;
    if (q.n) { own = true; c.rows = clamp(c.rows + Number(q.n), 1, 400); c.row = Math.min(c.row, c.rows); save(); paint(); }
    else if ('ok' in q) { setup = false; save(); paint(); near(); } else if ('set' in q) { setup = true; own = true; c.found = false; paint(true); }
    else if ('up' in q) move(1); else if ('down' in q) move(-1);
    else if ('rep' in q) { c.last = c.row; c.row = 1; c.rep++; count(1); save(); paint(true); toast(`Repeat ${c.rep}. Back to row 1`); }
  });
  bar.addEventListener('change', (e) => { if (e.target.type === 'number') { own = true; c.rows = clamp(Math.round(Number(e.target.value)) || 1, 1, 400); c.row = Math.min(c.row, c.rows); save(); paint(); } });
  lay.addEventListener('pointerdown', (e) => { // corners
    const k = e.target.dataset.h; if (!k) return; e.preventDefault(); e.stopPropagation(); const r = host().getBoundingClientRect(), id = e.pointerId;
    const on = (m) => { if (m.pointerId !== id) return; const x = clamp((m.clientX - r.left) / r.width, 0, 1), y = clamp((m.clientY - r.top) / r.height, 0, 1); if (k[1] === 'w') c.x0 = Math.min(x, c.x1 - 0.03); else c.x1 = Math.max(x, c.x0 + 0.03); if (k[0] === 'n') c.y0 = Math.min(y, c.y1 - 0.02); else c.y1 = Math.max(y, c.y0 + 0.02); lay.style.cssText = `left:${c.x0 * 100}%;top:${c.y0 * 100}%;width:${(c.x1 - c.x0) * 100}%;height:${(c.y1 - c.y0) * 100}%`; };
    const off = (m) => { if (m.pointerId !== id) return; removeEventListener('pointermove', on); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); c.found = false; const p = canvasOf(), f = !own && p && findGrid(p, c); if (f) { c.rows = Math.max(1, Math.round((c.y1 - c.y0) / ((f.y1 - f.y0) / f.rows))); c.row = Math.min(c.row, c.rows); } save(); paint(); };
    addEventListener('pointermove', on); addEventListener('pointerup', off); addEventListener('pointercancel', off);
  });
  lay.addEventListener('click', (e) => { if (setup) return; e.stopPropagation(); const r = lay.getBoundingClientRect(), n = clamp(Math.ceil((r.bottom - e.clientY) / r.height * c.rows), 1, c.rows); if (n !== c.row) { c.row = n; save(); paint(); toast(`Moved to row ${n}`); } });
  const near = () => { zoom(0.9 / (c.x1 - c.x0)); lay.scrollIntoView({ block: 'center', inline: 'center' }); paint(true); };
  save(); paint(); setTimeout(() => (setup ? paint(true) : near()), 60); navigator.wakeLock?.request('screen').then((l) => { if (el.isConnected && bar.isConnected) lock = l; else l.release(); }).catch(() => {});
  return { close() { lock?.release().catch(() => {}); lay.remove(); bar.remove(); } };
}
