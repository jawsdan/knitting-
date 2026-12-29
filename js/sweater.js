// The color studio's garments: flat front views drawn on a 2D canvas, with knit texture and soft shading.
import { PATTERN_ROWS, GRID_W } from './grid.js';
import { GARMENTS } from './garments.js';
import { KNITS } from './knits.js';

const VW = 400, VH = 440, CX = 200;
const FIT = { slim: 76, regular: 88, oversized: 104 };
const LEN = { cropped: 262, regular: 322, long: 368 };
const RIB = { hem: 24, cuffs: 26 };
const HEART = ['..XXX...XXX...', '.XX.XX.XX.XX..', 'XX...XXX...XX.', 'X.....X.....X.', 'X....XXX....X.', 'XX....X....XX.', '.XX.......XX..', '..XX.....XX...', '...XX...XX....', '....XX.XX.....', '.....XXX......', '......X.......'];
const PEAKS = ['...X....', '..XXX...', '.XX.XX..', 'XX...XX.'];

function tile(rib, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.scale(w / 10, h / 9);
  x.fillStyle = rib ? '#cfcfcf' : '#dedede'; x.fillRect(0, 0, 10, 9);
  if (rib) { const g = x.createLinearGradient(0, 0, 10, 0); g.addColorStop(0, '#a4a4a4'); g.addColorStop(0.35, '#fff'); g.addColorStop(0.65, '#fff'); g.addColorStop(1, '#a4a4a4'); x.fillStyle = g; x.fillRect(0, 0, 10, 9); }
  else {
    x.lineCap = 'round'; x.lineWidth = 3.4; x.strokeStyle = '#fff';
    for (const y of [-9, 0, 9]) { x.beginPath(); x.moveTo(1.6, y - 1); x.lineTo(5, y + 7); x.moveTo(8.4, y - 1); x.lineTo(5, y + 7); x.stroke(); }
    x.lineWidth = 0.9; x.strokeStyle = 'rgba(0,0,0,.16)';
    for (const y of [-9, 0, 9]) { x.beginPath(); x.moveTo(0, y); x.lineTo(3.4, y + 8); x.moveTo(10, y); x.lineTo(6.6, y + 8); x.stroke(); }
  }
  return c;
}

export class Sweater {
  constructor(stage, design, onPick) {
    this.stage = stage; this.design = design; this.onPick = onPick;
    this.canvas = document.createElement('canvas'); this.canvas.setAttribute('role', 'img'); this.canvas.setAttribute('aria-label', 'Your garment. Tap a part to select it.');
    stage.prepend(this.canvas);
    this.tap = (e) => { const r = this.canvas.getBoundingClientRect(), k = r.width / this.canvas.width; this.pick(((e.clientX - r.left) / k - this.ox) / this.s, ((e.clientY - r.top) / k - this.oy) / this.s); };
    this.canvas.addEventListener('click', this.tap);
    this.build();
    this.ro = new ResizeObserver(() => this.applyColors()); this.ro.observe(stage);
  }

  build() { this.shape(); this.applyColors(); }
  shape() {
    const kind = this.design.garment, k = KNITS[kind];
    if (kind === 'raglan') this.buildRaglan(); else if (kind === 'brioche') this.buildBrioche();
    else if (k?.box) { this.parts = {}; this.inside = null; this.g = k.box; }
    else { this.buildClassic(k ? 'crew' : this.design.neck); if (k?.sleeveless) Object.assign(this.g, { half: this.g.W + 8, y1: this.g.hb + 6 }); }
  }
  // A small picture of a design, without a stage.
  static picture(design, size) { const s = Object.create(Sweater.prototype); s.design = design; s.shape(); return s.snapshot(size); }

  buildRaglan() {
    const B = { cropped: 268, regular: 312, long: 356 }[this.design.length] || 312, W = 92, top = 62, hb = B + 22, p = this.parts = {};
    const body = p.body = new Path2D();
    body.moveTo(CX - 40, top); body.quadraticCurveTo(CX - 58, top + 48, CX - W, top + 104);
    body.bezierCurveTo(CX - W + 2, B - 100, CX - W - 2, B - 40, CX - W + 3, B); body.quadraticCurveTo(CX, B + 6, CX + W - 3, B); body.bezierCurveTo(CX + W + 2, B - 40, CX + W - 2, B - 100, CX + W, top + 104);
    body.quadraticCurveTo(CX + 58, top + 48, CX + 40, top); body.quadraticCurveTo(CX, top + 34, CX - 40, top); body.closePath();
    const hem = p.hem = new Path2D();
    hem.moveTo(CX - W + 3, B); hem.quadraticCurveTo(CX, B + 6, CX + W - 3, B); hem.lineTo(CX + W - 9, hb); hem.quadraticCurveTo(CX, hb + 6, CX - W + 9, hb); hem.closePath();
    const sl = p.sleeves = new Path2D(), cuff = p.cuffs = new Path2D(); // wide sleeve, gathered into a narrow cuff
    sl.moveTo(CX - 39, top - 1); sl.bezierCurveTo(CX - 66, top + 2, CX - 92, top + 18, CX - 104, top + 60); sl.bezierCurveTo(CX - 122, top + 130, CX - 142, 250, CX - 154, 300);
    sl.bezierCurveTo(CX - 162, 332, CX - 156, 352, CX - 142, 364); sl.quadraticCurveTo(CX - 124, 372, CX - 107, 368); sl.bezierCurveTo(CX - 84, 350, CX - 76, 322, CX - 78, 290); sl.bezierCurveTo(CX - 80, 240, CX - 86, 200, CX - 88, top + 100);
    sl.quadraticCurveTo(CX - 58, top + 48, CX - 39, top - 1); sl.closePath();
    cuff.moveTo(CX - 143, 363); cuff.quadraticCurveTo(CX - 124, 372, CX - 106, 367); cuff.lineTo(CX - 108, 392); cuff.quadraticCurveTo(CX - 124, 397, CX - 140, 389); cuff.closePath();
    const col = p.collar = new Path2D(), inside = this.inside = new Path2D(), edge = this.edge = new Path2D();
    col.moveTo(CX - 42, 64); col.quadraticCurveTo(CX - 40, 52, CX - 31, 46); col.quadraticCurveTo(CX, 38, CX + 31, 46); col.quadraticCurveTo(CX + 40, 52, CX + 42, 64); col.quadraticCurveTo(CX + 34, 96, CX, 97); col.quadraticCurveTo(CX - 34, 96, CX - 42, 64); col.closePath();
    inside.moveTo(CX - 30, 54); inside.quadraticCurveTo(CX, 46, CX + 30, 54); inside.quadraticCurveTo(CX + 23, 74, CX, 75); inside.quadraticCurveTo(CX - 23, 74, CX - 30, 54); inside.closePath();
    edge.moveTo(CX - 31, 53); edge.quadraticCurveTo(CX - 23, 78, CX, 79); edge.quadraticCurveTo(CX + 23, 78, CX + 31, 53); edge.quadraticCurveTo(CX, 43, CX - 31, 53);
    this.g = { W, B, top, half: 160, y0: 38, y1: Math.max(398, hb + 6) };
  }

  buildBrioche() {
    const p = this.parts = {}, b = p.body = new Path2D();
    this.inside = null;
    b.moveTo(CX - 31, 24); b.quadraticCurveTo(CX, 32, CX + 31, 24); b.bezierCurveTo(CX + 30, 52, CX + 36, 66, CX + 60, 76); b.quadraticCurveTo(CX + 92, 88, CX + 118, 122);
    b.quadraticCurveTo(CX + 100, 128, CX + 87, 168); b.bezierCurveTo(CX + 86, 205, CX + 68, 226, CX + 67, 254); b.bezierCurveTo(CX + 67, 286, CX + 82, 318, CX + 90, 356); b.quadraticCurveTo(CX, 372, CX - 90, 356);
    b.bezierCurveTo(CX - 82, 318, CX - 67, 286, CX - 67, 254); b.bezierCurveTo(CX - 68, 226, CX - 86, 205, CX - 87, 168); b.quadraticCurveTo(CX - 100, 128, CX - 118, 122); b.quadraticCurveTo(CX - 92, 88, CX - 60, 76); b.bezierCurveTo(CX - 36, 66, CX - 30, 52, CX - 31, 24); b.closePath();
    this.g = { half: 122, y0: 20, y1: 372 };
  }

  buildClassic(neck) {
    const d = this.design, W = FIT[d.fit] || FIT.regular, B = LEN[d.length] || LEN.regular, turtle = neck === 'turtle';
    const nx = turtle ? 31 : 38, top = 58, dip = turtle ? 8 : 30, sx = W * 0.8, end = 318, hb = B + RIB.hem;
    const p = this.parts = {};
    const body = new Path2D();
    body.moveTo(CX - nx, top); body.quadraticCurveTo(CX - sx * 0.7, top + 6, CX - sx, top + 20);
    body.bezierCurveTo(CX - sx + 6, top + 50, CX - W + 6, top + 76, CX - W, top + 96);
    body.bezierCurveTo(CX - W + 3, B - 90, CX - W + 1, B - 30, CX - W + 4, B); body.quadraticCurveTo(CX, B + 5, CX + W - 4, B);
    body.bezierCurveTo(CX + W - 1, B - 30, CX + W - 3, B - 90, CX + W, top + 96);
    body.bezierCurveTo(CX + W - 6, top + 76, CX + sx - 6, top + 50, CX + sx, top + 20); body.quadraticCurveTo(CX + sx * 0.7, top + 6, CX + nx, top);
    body.quadraticCurveTo(CX + nx - 4, top + dip, CX, top + dip); body.quadraticCurveTo(CX - nx + 4, top + dip, CX - nx, top); body.closePath();
    p.body = body;
    const hem = new Path2D();
    hem.moveTo(CX - W + 4, B); hem.quadraticCurveTo(CX, B + 5, CX + W - 4, B); hem.quadraticCurveTo(CX + W - 3, B + 14, CX + W - 9, hb); hem.quadraticCurveTo(CX, hb + 6, CX - W + 9, hb); hem.quadraticCurveTo(CX - W + 3, B + 14, CX - W + 4, B); hem.closePath();
    p.hem = hem;
    // the left sleeve; the right one is its mirror image
    const wo = [CX - W - 52, end], wi = [CX - W - 17, end + 8], sleeve = new Path2D(), cuff = new Path2D();
    sleeve.moveTo(CX - sx + 2, top + 19); sleeve.bezierCurveTo(CX - W - 12, top + 34, CX - W - 26, top + 70, CX - W - 34, top + 120);
    sleeve.bezierCurveTo(CX - W - 44, top + 180, CX - W - 50, end - 50, ...wo); sleeve.quadraticCurveTo(CX - W - 34, end + 7, ...wi);
    sleeve.bezierCurveTo(CX - W - 10, end - 60, CX - W + 2, top + 150, CX - W + 6, top + 92); sleeve.bezierCurveTo(CX - W + 12, top + 70, CX - sx + 10, top + 50, CX - sx + 2, top + 19); sleeve.closePath();
    cuff.moveTo(...wo); cuff.quadraticCurveTo(CX - W - 34, end + 7, ...wi); cuff.lineTo(CX - W - 20, end + 8 + RIB.cuffs); cuff.quadraticCurveTo(CX - W - 36, end + 6 + RIB.cuffs, CX - W - 50, end + RIB.cuffs - 1); cuff.closePath();
    p.sleeves = sleeve; p.cuffs = cuff;
    const col = new Path2D(), inside = new Path2D();
    if (turtle) {
      col.moveTo(CX - 31, 16); col.quadraticCurveTo(CX, 8, CX + 31, 16); col.quadraticCurveTo(CX + 29, 40, CX + 36, 62); col.quadraticCurveTo(CX + 20, 74, CX, 75); col.quadraticCurveTo(CX - 20, 74, CX - 36, 62); col.quadraticCurveTo(CX - 29, 40, CX - 31, 16); col.closePath();
    } else {
      col.moveTo(CX - 40, 61); col.quadraticCurveTo(CX - 38, 50, CX - 26, 47); col.quadraticCurveTo(CX, 41, CX + 26, 47); col.quadraticCurveTo(CX + 38, 50, CX + 40, 61); col.quadraticCurveTo(CX + 33, 91, CX, 91); col.quadraticCurveTo(CX - 33, 91, CX - 40, 61); col.closePath();
      inside.moveTo(CX - 28, 57); inside.quadraticCurveTo(CX, 49, CX + 28, 57); inside.quadraticCurveTo(CX + 22, 76, CX, 76); inside.quadraticCurveTo(CX - 22, 76, CX - 28, 57); inside.closePath();
    }
    p.collar = col; this.inside = turtle ? null : inside;
    this.g = { W, B, top, hb, end, half: W + 54, y0: turtle ? 8 : 40, y1: Math.max(hb + 6, end + 36) };
  }

  // Every colored thing has an id: a zone name, 'p0'… for pattern colors or 'c0'… for a garment's yarns.
  zone(z) { const rib = this.design.pattern?.rib; return rib && z in rib ? 'p' + rib[z] : z; }
  color(id) {
    const d = this.design, n = Number(id.slice(1));
    if (this.ids) { if (!this.ids.includes(id)) this.ids.push(id); return `rgb(${(this.ids.indexOf(id) + 1) * 12},0,0)`; } // drawing the tap map
    return (/^p\d/.test(id) ? d.pattern.palette[n] : /^c\d/.test(id) ? d.yarns?.[d.garment]?.[n] || GARMENTS[d.garment].colors[n] : d.zones[id]) || '#888888';
  }

  paint(x, scale) {
    const flat = !!this.ids, { W, B, top, end } = this.g, pat = this.design.pattern, p = this.parts;
    const knit = tile(false, Math.max(4, Math.round(5 * scale)), Math.max(4, Math.round(4.5 * scale))), rib = tile(true, Math.max(4, Math.round(5.5 * scale)), Math.max(4, Math.round(5 * scale)));
    const texture = (t, unit) => { if (flat) return; x.save(); x.globalCompositeOperation = 'multiply'; x.scale(unit / t.width, unit / t.width); x.fillStyle = x.createPattern(t, 'repeat'); x.fillRect(-1500 * scale, -1500 * scale, 4000 * scale, 4000 * scale); x.restore(); };
    const shade = (x0, y0, x1, y1, stops) => { if (flat) return; const g = x.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, a]) => g.addColorStop(o, a >= 0 ? `rgba(40,25,15,${a})` : `rgba(255,255,255,${-a})`)); x.fillStyle = g; x.fillRect(0, 0, VW, VH + 40); };
    const fold = (pts, a) => { if (!flat) for (const w of [18, 13, 9, 5, 2.5]) { x.lineWidth = w; x.lineCap = 'round'; x.strokeStyle = a > 0 ? `rgba(40,25,15,${a})` : `rgba(255,255,255,${-a})`; x.beginPath(); x.moveTo(pts[0], pts[1]); x.quadraticCurveTo(...pts.slice(2)); x.stroke(); } };
    const stripes = (dy = 0) => { const rh = (B - top) / PATTERN_ROWS; for (let r = 0; r < PATTERN_ROWS * 2; r++) { x.fillStyle = this.color('p' + pat.rows[Math.min(PATTERN_ROWS - 1, r)]); x.fillRect(-VW, top + dy + r * rh, VW * 3, rh + 0.6); } x.fillStyle = this.color('p' + pat.rows[0]); x.fillRect(-VW, -100, VW * 3, 100 + top + dy + 0.5); };
    const part = (path, fn) => { x.save(); x.clip(path); fn(); x.restore(); if (flat) return; x.lineWidth = 0.9; x.strokeStyle = 'rgba(40,25,15,.28)'; x.stroke(path); };

    const fill = (id) => { x.fillStyle = this.color(id); x.fillRect(-VW, -VH, VW * 3, VH * 3); };
    // a knitted motif: one cell per stitch, repeated sideways, starting at (x0, y0)
    const chart = (rows, id, x0, y0, from, to, cw = 5, ch = 4.6) => { x.fillStyle = this.color(id); rows.forEach((line, r) => { for (let c = from; c < to; c++) if (line[((c % line.length) + line.length) % line.length] === 'X') x.fillRect(x0 + c * cw, y0 + r * ch, cw + 0.4, ch + 0.4); }); };
    const extra = KNITS[this.design.garment];
    if (extra) { extra.paint(x, { part, fill, chart, texture, shade, fold, knit, rib, flat, color: (id) => this.color(id) }, { ...this.g, inside: this.inside }, p); return; }
    if (this.design.garment === 'raglan') { this.paintRaglan(x, { part, fill, chart, texture, shade, fold, knit, rib, flat }); return; }
    if (this.design.garment === 'brioche') { this.paintBrioche(x, { part, fill, shade, flat }); return; }
    for (const m of [1, -1]) {
      x.save(); if (m < 0) { x.translate(VW, 0); x.scale(-1, 1); }
      const ax = CX - W - 10, ay = top + 30, tilt = 0.13;
      part(p.sleeves, () => {
        x.save(); x.translate(ax, ay); x.rotate(tilt); x.translate(-ax, -ay);
        if (pat) stripes(); else { x.fillStyle = this.color('sleeves'); x.fillRect(-VW, -VH, VW * 3, VH * 3); }
        texture(knit, 5); x.restore();
        shade(CX - W - 44, 200, CX - W + 6, 208, [[0, 0.26], [0.28, 0.02], [0.5, -0.08], [0.72, 0.05], [1, 0.34]]);
        fold([CX - W - 32, top + 150, CX - W - 18, top + 146, CX - W - 4, top + 128], 0.025); fold([CX - W - 38, end - 62, CX - W - 26, end - 60, CX - W - 12, end - 76], 0.022);
      });
      part(p.cuffs, () => {
        x.fillStyle = this.color(this.zone('cuffs')); x.fillRect(0, 0, VW, VH);
        x.save(); x.translate(ax, ay); x.rotate(0.02); x.translate(-ax, -ay); texture(rib, 4.6); x.restore();
        shade(CX - W - 52, 0, CX - W - 16, 0, [[0, 0.28], [0.4, -0.05], [1, 0.28]]); shade(0, end, 0, end + 12, [[0, 0.22], [1, 0]]);
      });
      x.restore();
    }
    part(p.body, () => {
      if (pat?.grid) {
        const cw = (W * 2) / GRID_W, ch = (B + 5 - top) / PATTERN_ROWS;
        for (let r = 0; r < PATTERN_ROWS; r++) for (let c = 0; c < GRID_W; c++) { x.fillStyle = this.color('p' + pat.grid[r * GRID_W + c]); x.fillRect(CX - W + c * cw, top + r * ch, cw + 0.5, ch + 0.5); }
      } else if (pat) stripes(); else { x.fillStyle = this.color('body'); x.fillRect(0, 0, VW, VH); }
      texture(knit, 5);
      shade(CX - W, 0, CX + W, 0, [[0, 0.32], [0.1, 0.1], [0.3, -0.05], [0.5, -0.09], [0.7, -0.03], [0.9, 0.1], [1, 0.32]]);
      shade(0, B - 34, 0, B + 4, [[0, 0], [1, 0.14]]);
      for (const s of [-1, 1]) { const f = (v) => CX + s * v; fold([f(W - 2), top + 96, f(W - 12), top + 84, f(W - 18), top + 62], 0.014); fold([f(W - 12), B - 20, f(W - 22), B - 70, f(W - 16), B - 120], 0.016); fold([f(W - 28), B - 16, f(W - 40), B - 60, f(W - 34), B - 100], -0.016); }
    });
    part(p.hem, () => { x.fillStyle = this.color(this.zone('hem')); x.fillRect(0, 0, VW, VH + 40); texture(rib, 5.5); shade(CX - W, 0, CX + W, 0, [[0, 0.34], [0.14, 0.06], [0.5, -0.08], [0.86, 0.06], [1, 0.34]]); shade(0, B, 0, B + 12, [[0, 0.2], [1, 0]]); });
    part(p.collar, () => { x.fillStyle = this.color(this.zone('collar')); x.fillRect(0, 0, VW, VH); texture(rib, 5); shade(CX - 42, 0, CX + 42, 0, [[0, 0.3], [0.25, 0.02], [0.5, -0.08], [0.75, 0.02], [1, 0.3]]); if (!this.inside) { fold([CX - 28, 48, CX, 57, CX + 28, 48], 0.03); } });
    if (this.inside) part(this.inside, () => { x.fillStyle = this.color(this.zone('collar')); x.fillRect(0, 0, VW, VH); texture(rib, 5.5); shade(0, 40, 0, 80, [[0, 0.5], [1, 0.62]]); });
  }

  paintRaglan(x, { part, fill, chart, texture, shade, fold, knit, rib, flat }) {
    const { W, B, top } = this.g, p = this.parts;
    part(p.body, () => {
      fill('c0'); chart(PEAKS, 'c1', CX - 97.5, B - 20, 0, 40); texture(knit, 5);
      shade(CX - W, 0, CX + W, 0, [[0, 0.34], [0.12, 0.1], [0.32, -0.04], [0.5, -0.08], [0.68, -0.04], [0.88, 0.1], [1, 0.34]]); shade(0, B - 30, 0, B + 4, [[0, 0], [1, 0.12]]);
      for (const s of [-1, 1]) fold([CX + s * (W - 14), B - 18, CX + s * (W - 24), B - 70, CX + s * (W - 16), B - 125], 0.016);
    });
    part(p.hem, () => { fill('c0'); texture(rib, 5.5); shade(CX - W, 0, CX + W, 0, [[0, 0.34], [0.14, 0.06], [0.5, -0.08], [0.86, 0.06], [1, 0.34]]); shade(0, B, 0, B + 12, [[0, 0.2], [1, 0]]); });
    for (const m of [1, -1]) {
      x.save(); if (m < 0) { x.translate(VW, 0); x.scale(-1, 1); }
      const ax = CX - 116, ay = 300;
      part(p.sleeves, () => {
        fill('c0'); x.save(); x.translate(ax, ay); x.rotate(0.1);
        chart(HEART, 'c1', -32.5, -32, -14, 28); chart(PEAKS, 'c1', -37.5, 34, -8, 24); texture(knit, 5); x.restore();
        shade(CX - 146, 240, CX - 74, 250, [[0, 0.24], [0.3, 0], [0.52, -0.08], [0.75, 0.04], [1, 0.34]]); shade(0, 330, 0, 372, [[0, 0], [1, 0.22]]);
        fold([CX - 98, top + 150, CX - 108, top + 190, CX - 104, top + 226], 0.016); fold([CX - 134, 362, CX - 138, 344, CX - 134, 330], 0.022); fold([CX - 114, 366, CX - 110, 346, CX - 114, 332], 0.022);
      });
      if (!flat) { x.lineWidth = 2; x.strokeStyle = 'rgba(40,25,15,.2)'; x.beginPath(); x.moveTo(CX - 43, top + 10); x.quadraticCurveTo(CX - 60, top + 50, CX - 88, top + 98); x.stroke(); }
      part(p.cuffs, () => { fill('c0'); texture(rib, 4.6); shade(CX - 143, 0, CX - 106, 0, [[0, 0.28], [0.45, -0.05], [1, 0.28]]); shade(0, 366, 0, 378, [[0, 0.24], [1, 0]]); });
      x.restore();
    }
    part(p.collar, () => { fill('c0'); texture(rib, 5); shade(CX - 42, 0, CX + 42, 0, [[0, 0.3], [0.25, 0.02], [0.5, -0.08], [0.75, 0.02], [1, 0.3]]); });
    part(this.edge, () => { fill('c1'); texture(rib, 5); });
    part(this.inside, () => { fill('c0'); texture(rib, 5.5); shade(0, 44, 0, 78, [[0, 0.45], [1, 0.6]]); });
  }

  paintBrioche(x, { part, fill, shade, flat }) {
    // half width of the fabric at height y, so the ribs follow the waist
    const pts = [[20, 31], [56, 33], [96, 74], [165, 87], [250, 67], [356, 90], [380, 94]];
    const half = (y) => { let k = 0; while (k < pts.length - 2 && y > pts[k + 1][0]) k++; const [a, A] = pts[k], [b, C] = pts[k + 1], t = Math.max(0, Math.min(1, (y - a) / (b - a))), e = t * t * (3 - 2 * t); return A + (C - A) * e; };
    const cols = 11, sh = 5.6, sag = (u) => 9 * (1 - Math.min(1, u * u));
    part(this.parts.body, () => {
      fill('c0');
      for (let c = -cols * 2; c <= cols * 2; c++) {
        const u = c / cols;
        for (let y = 18, r = 0; y < 384; y += sh, r++) {
          const X = CX + u * half(y), X2 = CX + u * half(y + sh), Y = y + sag(u) - 5, w = (half(y) / cols) * 0.25; // one brioche stitch: a plump V
          x.strokeStyle = this.color(Math.floor(r / 4) % 2 ? 'c2' : 'c1'); x.lineWidth = Math.max(1.6, w * 0.95); x.lineCap = 'round';
          x.beginPath(); x.moveTo(X - w, Y); x.lineTo(X2, Y + sh); x.lineTo(X + w, Y); x.stroke();
          if (!flat) { x.lineWidth = 0.7; x.strokeStyle = 'rgba(20,12,8,.3)'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X2, Y + sh); x.stroke(); }
        }
        if (!flat) for (const s of [-0.5]) { x.strokeStyle = 'rgba(15,10,8,.2)'; x.lineWidth = 2; x.beginPath(); for (let y = 18; y < 384; y += 8) x.lineTo(CX + ((c + s) / cols) * half(y), y + sag((c + s) / cols) - 5); x.stroke(); }
      }
      x.lineWidth = 11; x.strokeStyle = this.color('c0'); // edges in the base yarn
      for (const e of [[-31, 24, 0, 32, 31, 24], [-90, 356, 0, 372, 90, 356], [118, 122, 100, 128, 87, 168], [-118, 122, -100, 128, -87, 168]]) { x.beginPath(); x.moveTo(CX + e[0], e[1]); x.quadraticCurveTo(CX + e[2], e[3], CX + e[4], e[5]); x.stroke(); }
      shade(CX - 92, 0, CX + 92, 0, [[0, 0.42], [0.14, 0.14], [0.36, -0.04], [0.5, -0.09], [0.66, -0.02], [0.86, 0.14], [1, 0.42]]); shade(0, 60, 0, 90, [[0, 0.16], [1, 0]]);
    });
  }

  draw(canvas, w, h, pad) {
    canvas.width = w; canvas.height = h;
    const x = canvas.getContext('2d'), { half, y0, y1 } = this.g, bw = 2 * half, bh = y1 - y0;
    const s = Math.min((w * (1 - pad)) / bw, (h * (1 - pad)) / bh), ox = w / 2 - CX * s, oy = h / 2 - ((y0 + y1) / 2) * s;
    // one soft shadow behind the whole garment
    const g = document.createElement('canvas'); g.width = w; g.height = h;
    const gx = g.getContext('2d'); gx.setTransform(s, 0, 0, s, ox, oy); this.paint(gx, s);
    x.shadowColor = 'rgba(60,40,25,.28)'; x.shadowBlur = 14 * s; x.shadowOffsetY = 6 * s; x.drawImage(g, 0, 0);
    return { s, ox, oy };
  }

  applyColors() {
    const r = Math.min(devicePixelRatio || 1, 2), w = Math.round(this.canvas.clientWidth * r), h = Math.round(this.canvas.clientHeight * r);
    if (w && h) Object.assign(this, this.draw(this.canvas, w, h, 0.12));
  }

  pick(x, y) { // redraw with one plain color per id and read the pixel that was tapped
    const c = document.createElement('canvas'); c.width = VW * 2; c.height = VH * 2;
    const g = c.getContext('2d', { willReadFrequently: true }); g.scale(2, 2);
    this.ids = []; this.paint(g, 2); const ids = this.ids; this.ids = null;
    if (x < 0 || y < 0 || x >= VW || y >= VH) return;
    const [r, , , a] = g.getImageData(Math.round(x * 2), Math.round(y * 2), 1, 1).data, id = ids[Math.round(r / 12) - 1];
    if (a > 200 && id) this.onPick(id);
  }

  snapshot(size = 320) { const c = document.createElement('canvas'); this.draw(c, size, size, 0.14); return c.toDataURL('image/png'); }
  dispose() { this.ro.disconnect(); this.canvas.remove(); }
}
