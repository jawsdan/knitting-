// More garments for the color studio. Each one has a box (half width around x = 200, top, bottom) and a paint function
// that uses the drawing tools from sweater.js. Motifs are simple traditional shapes drawn for this app.
const CX = 200, P = (d) => new Path2D(d);
const STAR = [
  'X.......X.......X', '...X...XXX...X...', '..XXX..XXX..XXX..', '.XXXXX.XXX.XXXXX.', '..XXXXX.X.XXXXX..', '...XXXXX.XXXXX...', '....XXX...XXX....', '.XXX.X.....X.XXX.',
  'XXXXX...X...XXXXX', '.XXX.X.....X.XXX.', '....XXX...XXX....', '...XXXXX.XXXXX...', '..XXXXX.X.XXXXX..', '.XXXXX.XXX.XXXXX.', '..XXX..XXX..XXX..', '...X...XXX...X...', 'X.......X.......X'];
const SEEDS = ['X...', '....', '..X.'], TEETH = ['X.....', 'XX...X', 'XXX.XX', 'XXXXXX'], ROWS = ['XXXX', 'XXXX'];
const DIAMOND = ['.....X.....', '....XXX....', '...XX.XX...', '..XX...XX..', '.XX..X..XX.', '..XX...XX..', '...XX.XX...', '....XXX....', '.....X.....'];
const side = [[0, 0.34], [0.12, 0.1], [0.32, -0.04], [0.5, -0.08], [0.68, -0.04], [0.88, 0.1], [1, 0.34]];
const both = (x, fn) => { for (const m of [1, -1]) { x.save(); if (m < 0) { x.translate(2 * CX, 0); x.scale(-1, 1); } fn(m); x.restore(); } };
const turned = (x, ax, ay, a, fn) => { x.save(); x.translate(ax, ay); x.rotate(a); fn(); x.restore(); };

// Sleeves and cuffs of the classic shape, in two yarns.
function arms(x, t, { W, top, end }, p, sleeve, cuff) {
  both(x, () => {
    t.part(p.sleeves, () => {
      t.fill(sleeve); turned(x, CX - W - 10, top + 30, 0.13, () => t.texture(t.knit, 5));
      t.shade(CX - W - 44, 200, CX - W + 6, 208, [[0, 0.26], [0.28, 0.02], [0.5, -0.08], [0.72, 0.05], [1, 0.34]]);
      t.fold([CX - W - 32, top + 150, CX - W - 18, top + 146, CX - W - 4, top + 128], 0.025); t.fold([CX - W - 38, end - 62, CX - W - 26, end - 60, CX - W - 12, end - 76], 0.022);
    });
    t.part(p.cuffs, () => { t.fill(cuff); t.texture(t.rib, 4.6); t.shade(CX - W - 52, 0, CX - W - 16, 0, [[0, 0.28], [0.4, -0.05], [1, 0.28]]); t.shade(0, end, 0, end + 12, [[0, 0.22], [1, 0]]); });
  });
}
const hem = (t, { W, B }, p, id) => t.part(p.hem, () => { t.fill(id); t.texture(t.rib, 5.5); t.shade(CX - W, 0, CX + W, 0, [[0, 0.34], [0.14, 0.06], [0.5, -0.08], [0.86, 0.06], [1, 0.34]]); t.shade(0, B, 0, B + 12, [[0, 0.2], [1, 0]]); });
// Front with a V-neck; the armholes follow the classic shape.
function vFront({ W, B, top }, deep) {
  const sx = W * 0.8, nx = 40;
  return P(`M${CX - nx} ${top}Q${CX - sx * 0.7} ${top + 6} ${CX - sx} ${top + 20}C${CX - sx + 6} ${top + 50} ${CX - W + 6} ${top + 76} ${CX - W} ${top + 96}C${CX - W + 3} ${B - 90} ${CX - W + 1} ${B - 30} ${CX - W + 4} ${B}Q${CX} ${B + 5} ${CX + W - 4} ${B}C${CX + W - 1} ${B - 30} ${CX + W - 3} ${B - 90} ${CX + W} ${top + 96}C${CX + W - 6} ${top + 76} ${CX + sx - 6} ${top + 50} ${CX + sx} ${top + 20}Q${CX + sx * 0.7} ${top + 6} ${CX + nx} ${top}Q${CX + 30} ${top + deep * 0.6} ${CX} ${top + deep}Q${CX - 30} ${top + deep * 0.6} ${CX - nx} ${top}Z`);
}
// The inside of the back, seen through the neck opening.
const backNeck = (t, { top }, deep, id, edge) => {
  t.part(P(`M${CX - 41} ${top - 2}Q${CX} ${top - 16} ${CX + 41} ${top - 2}Q${CX + 30} ${top + deep * 0.6} ${CX} ${top + deep}Q${CX - 30} ${top + deep * 0.6} ${CX - 41} ${top - 2}Z`), () => { t.fill(id); t.texture(t.knit, 5); t.shade(0, top - 10, 0, top + deep, [[0, 0.36], [1, 0.6]]); });
  t.part(P(`M${CX - 45} ${top + 1}Q${CX} ${top - 22} ${CX + 45} ${top + 1}L${CX + 38} ${top + 8}Q${CX} ${top - 7} ${CX - 38} ${top + 8}Z`), () => { t.fill(edge); t.texture(t.rib, 5); t.shade(0, top - 14, 0, top + 6, [[0, 0.05], [1, 0.3]]); });
};
// A knitted band along a line: rib texture and a soft edge on both sides.
function band(x, t, d, id, w) {
  const line = P(d); x.lineCap = 'butt'; x.lineJoin = 'round';
  if (!t.flat) { x.lineWidth = w + 1.8; x.strokeStyle = 'rgba(40,25,15,.3)'; x.stroke(line); }
  x.lineWidth = w; x.strokeStyle = t.color(id); x.stroke(line);
  if (t.flat) return;
  x.save(); x.lineWidth = w; x.setLineDash([2.2, 2.6]); x.strokeStyle = 'rgba(40,25,15,.13)'; x.stroke(line); x.restore();
}

export const KNITS = {
  yoke: {
    classic: true,
    paint(x, t, g, p) {
      const { W, B, top } = g;
      t.part(p.body, () => {
        t.fill('c0'); t.chart(SEEDS, 'c1', CX - 100, B - 46, 0, 40); t.chart(TEETH, 'c2', CX - 90, B - 24, 0, 36); t.texture(t.knit, 5);
        t.shade(CX - W, 0, CX + W, 0, side); t.shade(0, B - 34, 0, B + 4, [[0, 0], [1, 0.14]]);
        for (const s of [-1, 1]) t.fold([CX + s * (W - 12), B - 20, CX + s * (W - 22), B - 70, CX + s * (W - 16), B - 120], 0.016);
      });
      hem(t, g, p, 'c0'); arms(x, t, g, p, 'c0', 'c0');
      // the round yoke: charts bent around the neck, clipped to the shoulders
      const all = new Path2D(p.body); all.addPath(p.sleeves); all.addPath(p.sleeves, new DOMMatrix([-1, 0, 0, 1, 2 * CX, 0]));
      const chart = [...TEETH.map((r) => [r, 'c1']), ['......', 'c1'], ['X..X..', 'c2'], ['......', 'c1'], ...DIAMOND.map((r) => [r + '.', 'c1']), ['............', 'c1'], ['X..X..', 'c2'], ['......', 'c1'], ...TEETH.slice().reverse().map((r) => [r, 'c1']).slice(1), ['......', 'c1'], ['X.....', 'c1']];
      const N = 120, cy = top - 14, at = (r, a) => [CX + (40 + r * 0.86) * Math.cos(a), cy + (34 + r * 0.88) * Math.sin(a)];
      x.save(); x.clip(all);
      chart.forEach(([row, id], k) => {
        const r0 = 6 + k * 3.9; x.fillStyle = t.color(id);
        for (let c = 0; c < N; c++) if (row[c % row.length] === 'X') {
          const a0 = -0.35 + (c / N) * (Math.PI + 0.7), a1 = a0 + ((Math.PI + 0.7) / N) * 1.08; x.beginPath(); x.moveTo(...at(r0, a0)); x.lineTo(...at(r0, a1)); x.lineTo(...at(r0 + 4.1, a1)); x.lineTo(...at(r0 + 4.1, a0)); x.fill();
        }
      });
      if (!t.flat) { x.strokeStyle = 'rgba(40,25,15,.07)'; x.lineWidth = 0.8; for (let c = 0; c < N; c++) { const a = -0.35 + (c / N) * (Math.PI + 0.7); x.beginPath(); x.moveTo(...at(4, a)); x.lineTo(...at(118, a)); x.stroke(); } }
      x.restore();
      t.part(p.collar, () => { t.fill('c0'); t.texture(t.rib, 5); t.shade(CX - 42, 0, CX + 42, 0, [[0, 0.3], [0.25, 0.02], [0.5, -0.08], [0.75, 0.02], [1, 0.3]]); });
      t.part(g.inside, () => { t.fill('c0'); t.texture(t.rib, 5.5); t.shade(0, 40, 0, 80, [[0, 0.5], [1, 0.62]]); });
    },
  },

  cardigan: {
    classic: true,
    paint(x, t, g, p) {
      const { W, B, top, hb } = g, deep = 118, y = top + deep;
      backNeck(t, g, deep, 'c0', 'c1');
      t.part(vFront(g, deep), () => {
        t.fill('c0'); t.texture(t.knit, 5); t.shade(CX - W, 0, CX + W, 0, side); t.shade(0, B - 34, 0, B + 4, [[0, 0], [1, 0.14]]);
        for (const s of [-1, 1]) t.fold([CX + s * (W - 12), B - 20, CX + s * (W - 22), B - 70, CX + s * (W - 16), B - 120], 0.016);
      });
      hem(t, g, p, 'c1'); arms(x, t, g, p, 'c0', 'c1');
      if (B > 280) both(x, () => { // patch pockets
        const a = CX - W + 18, w = W - 40, h = 52, yy = B - 66;
        t.part(P(`M${a} ${yy}h${w}v${h - 6}q0 6 -6 6h${-(w - 12)}q-6 0 -6 -6z`), () => { t.fill('c0'); t.texture(t.knit, 5); t.shade(a, 0, a + w, 0, [[0, 0.12], [0.5, 0], [1, 0.12]]); });
        t.part(P(`M${a} ${yy}h${w}v11h${-w}z`), () => { t.fill('c1'); t.texture(t.rib, 4.6); });
      });
      band(x, t, `M${CX - 42} ${top + 1}Q${CX - 32} ${top + deep * 0.6} ${CX - 2} ${y}`, 'c1', 13);
      band(x, t, `M${CX + 42} ${top + 1}Q${CX + 32} ${top + deep * 0.6} ${CX} ${y - 2}L${CX} ${hb + 2}`, 'c1', 15);
      const n = Math.max(4, Math.round((hb - y) / 32));
      for (let i = 0; i < n; i++) {
        const by = y + 10 + (i * (hb - y - 20)) / (n - 1); x.beginPath(); x.arc(CX, by, 5.4, 0, 7); x.fillStyle = t.color('c2'); x.fill();
        if (t.flat) continue;
        x.lineWidth = 1; x.strokeStyle = 'rgba(20,10,5,.45)'; x.stroke(); x.beginPath(); x.arc(CX, by, 3.6, 3.4, 5.2); x.strokeStyle = 'rgba(255,255,255,.5)'; x.stroke();
        x.fillStyle = 'rgba(255,255,255,.6)'; for (const s of [-1.5, 1.5]) { x.beginPath(); x.arc(CX + s, by, 0.8, 0, 7); x.fill(); }
      }
    },
  },

  vest: {
    classic: true, sleeveless: true,
    paint(x, t, g, p) {
      const { W, B, top } = g, deep = 92, sx = W * 0.8;
      backNeck(t, g, deep, 'c0', 'c3');
      t.part(vFront(g, deep), () => {
        t.fill('c0');
        const dw = 29, dh = 42; // argyle: rows of diamonds and thin crossing lines
        x.fillStyle = t.color('c1');
        for (let r = -1; r < 8; r++) for (let c = -4; c <= 4; c++) {
          if (r % 2 || c % 2) continue; const cx = CX + c * dw, cy = top + 40 + r * dh;
          for (let k = -dh; k < dh; k += 4.5) { const w = Math.round(((1 - Math.abs(k + 2.2) / dh) * dw) / 2.5) * 2.5; if (w > 0) x.fillRect(cx - w, cy + k, w * 2, 4.9); }
        }
        x.fillStyle = t.color('c2');
        for (let q = -14; q <= 14; q++) for (let y = top; y < B + 6; y += 4.5) for (const s of [-1, 1]) { const u = CX + q * dw * 2 + s * ((y - top - 40) / dh) * dw; x.fillRect(Math.round(u / 2.5) * 2.5 - 1.2, y, 2.6, 4.9); }
        t.texture(t.knit, 5); t.shade(CX - W, 0, CX + W, 0, side); t.shade(0, B - 34, 0, B + 4, [[0, 0], [1, 0.14]]);
      });
      hem(t, g, p, 'c3');
      both(x, () => band(x, t, `M${CX - sx + 1} ${top + 18}C${CX - sx + 8} ${top + 50} ${CX - W + 8} ${top + 76} ${CX - W + 3} ${top + 98}`, 'c3', 10));
      band(x, t, `M${CX - 42} ${top + 1}Q${CX - 32} ${top + deep * 0.6} ${CX} ${top + deep}Q${CX + 32} ${top + deep * 0.6} ${CX + 42} ${top + 1}`, 'c3', 11);
    },
  },

  beanie: {
    box: { half: 136, y0: 14, y1: 356 },
    paint(x, t) {
      t.part(P('M84 282C80 168 128 88 200 88C272 88 320 168 316 282Z'), () => {
        t.fill('c0'); t.chart(TEETH, 'c1', 65, 172, 0, 56); t.chart(STAR.map((r) => r + '...'), 'c1', 57.5, 196, 0, 60, 5, 4.6);
        t.texture(t.knit, 5); t.shade(84, 0, 316, 0, side); t.shade(0, 84, 0, 160, [[0, 0.16], [1, 0]]); t.shade(0, 250, 0, 282, [[0, 0], [1, 0.2]]);
        for (const u of [-1.5, -0.75, 0, 0.75, 1.5]) t.fold([200 + u * 4, 92, 200 + u * 34, 112, 200 + u * 52, 164], 0.018);
      });
      t.part(P('M78 274Q200 262 322 274Q328 306 322 342Q200 356 78 342Q72 306 78 274Z'), () => { t.fill('c2'); t.texture(t.rib, 8); t.shade(76, 0, 324, 0, side); t.shade(0, 268, 0, 350, [[0, -0.1], [0.25, 0], [1, 0.16]]); });
      // the pompom: many short strands from the middle
      const o = [200, 60]; x.fillStyle = t.color('c3'); x.strokeStyle = t.color('c3'); x.beginPath(); x.arc(...o, 36, 0, 7); x.fill(); x.lineCap = 'round';
      for (let i = 0; i < 150; i++) { const a = i * 2.39996, l = 38 + ((i * 37) % 7); x.lineWidth = 2.4; x.beginPath(); x.moveTo(...o); x.lineTo(o[0] + l * Math.cos(a), o[1] + l * Math.sin(a)); x.stroke(); }
      if (t.flat) return;
      for (let i = 0; i < 320; i++) { const a = i * 2.39996, r = 41 * Math.sqrt(i / 320), l = 7 + (i % 5); x.lineWidth = 1.1; x.strokeStyle = i % 3 ? 'rgba(40,25,15,.17)' : 'rgba(255,255,255,.3)'; const q = [o[0] + r * Math.cos(a), o[1] + r * Math.sin(a)]; x.beginPath(); x.moveTo(...q); x.lineTo(q[0] + l * Math.cos(a), q[1] + l * Math.sin(a)); x.stroke(); }
      x.save(); x.beginPath(); x.arc(...o, 45, 0, 7); x.clip(); const s = x.createRadialGradient(188, 46, 6, 200, 60, 46); s.addColorStop(0, 'rgba(255,255,255,.16)'); s.addColorStop(0.5, 'rgba(40,25,15,0)'); s.addColorStop(1, 'rgba(40,25,15,.2)'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = s; x.fillRect(150, 10, 100, 100); x.restore();
    },
  },

  mittens: {
    box: { half: 158, y0: 40, y1: 398 },
    paint(x, t) {
      both(x, () => turned(x, 112, 220, -0.05, () => {
        x.translate(-112, -220);
        t.part(P('M154 276C168 258 174 226 176 204C178 184 200 184 199 206C198 246 182 286 154 312Z'), () => { t.fill('c0'); t.chart(SEEDS, 'c1', 130, 190, 0, 20); t.chart(SEEDS, 'c1', 130, 218, 0, 20); t.chart(SEEDS, 'c1', 130, 246, 0, 20); t.texture(t.knit, 5); t.shade(156, 0, 200, 0, [[0, 0.3], [0.45, -0.04], [1, 0.26]]); });
        t.part(P('M64 322C56 250 54 180 60 128C64 84 88 46 112 46C136 46 160 84 164 128C170 180 168 250 160 322Z'), () => {
          t.fill('c0'); t.chart(STAR, 'c1', 69.5, 106, 0, 17); t.chart(STAR, 'c1', 69.5, 200, 0, 17); t.chart(['X..X..'], 'c1', 52, 192, 0, 26); t.chart(['X..X..'], 'c1', 52, 286, 0, 26); t.chart(['X..X..'], 'c1', 52, 98, 0, 26); t.chart(TEETH, 'c1', 52, 300, 0, 26); t.chart(ROWS, 'c1', 42, 318, 0, 30);
          t.chart(DIAMOND.slice(2, 7), 'c1', 84.5, 66, 0, 11);
          t.texture(t.knit, 5); t.shade(58, 0, 166, 0, side); t.shade(0, 44, 0, 90, [[0, 0.14], [1, 0]]);
        });
        t.part(P('M66 316Q112 324 158 316Q156 350 162 384Q112 394 62 384Q68 350 66 316Z'), () => { t.fill('c2'); t.texture(t.rib, 6); t.shade(62, 0, 162, 0, side); t.shade(0, 318, 0, 334, [[0, 0.24], [1, 0]]); });
      }));
    },
  },

  socks: {
    box: { half: 172, y0: 46, y1: 352 },
    paint(x, t) {
      const sock = P('M112 90L186 90C186 150 184 200 190 246C196 286 182 312 150 318C128 322 112 332 88 340C56 350 30 334 34 308C38 286 70 280 92 262C112 246 114 200 112 90Z');
      for (const dx of [158, 0]) {
        x.save(); x.translate(dx, 0);
        t.part(sock, () => {
          t.fill('c0'); x.fillStyle = t.color('c1');
          for (let y = 100; y < 230; y += 27) x.fillRect(90, y, 120, 13.5);
          for (const a of [0, 0.575]) { x.beginPath(); x.moveTo(84, 235); x.arc(84, 235, 200, a, a + 0.2875); x.fill(); } // the stripes turn at the ankle
          turned(x, 84, 235, 1.15, () => { for (let k = 0; k < 4; k++) x.fillRect(-60, k * 27, 220, 13.5); });
          t.texture(t.knit, 5);
          t.shade(108, 0, 192, 0, [[0, 0.24], [0.2, 0.04], [0.5, -0.07], [0.8, 0.05], [1, 0.28]]); t.shade(0, 270, 0, 345, [[0, 0], [1, 0.2]]);
          t.fold([112, 236, 134, 250, 150, 244], 0.028); t.fold([108, 250, 128, 266, 144, 264], 0.018);
        });
        const inside = (d, ax, ay, turn) => { x.save(); x.clip(sock); t.part(P(d), () => { t.fill('c2'); turned(x, ax, ay, turn, () => t.texture(t.knit, 5)); t.shade(108, 0, 196, 0, [[0, 0], [0.6, 0], [1, 0.26]]); t.shade(0, 280, 0, 345, [[0, 0], [1, 0.2]]); }); x.restore(); };
        inside('M204 226L186 232C162 240 146 268 140 326L204 330Z', 180, 280, 0.5); inside('M20 270L66 278Q86 308 74 350L20 356Z', 50, 310, 1.3);
        t.part(P('M108 54Q149 46 190 54Q188 74 190 96Q149 104 108 96Q110 74 108 54Z'), () => { t.fill('c2'); t.texture(t.rib, 5.5); t.shade(106, 0, 192, 0, side); t.shade(0, 48, 0, 100, [[0, -0.06], [1, 0.1]]); });
        x.restore();
      }
    },
  },

  scarf: {
    box: { half: 124, y0: 30, y1: 418 },
    paint(x, t) {
      const tail = (d, ax, ay, a, w, len) => {
        const n = 13; x.lineCap = 'round'; // fringe first, so the knitted edge covers the knots
        turned(x, ax, ay, a, () => { for (let i = 0; i < n; i++) for (const s of [-1.6, 1.6]) { const u = -w / 2 + 4 + (i * (w - 8)) / (n - 1); const l = P(`M${u} ${len - 4}Q${u + s * 1.5} ${len + 16} ${u + s} ${len + 34 + ((i * 5) % 4)}`); if (!t.flat) { x.lineWidth = 3.6; x.strokeStyle = 'rgba(40,25,15,.35)'; x.stroke(l); } x.lineWidth = 2.6; x.strokeStyle = t.color('c2'); x.stroke(l); } });
        turned(x, ax, ay, a, () => t.part(P(d), () => {
          t.fill('c0'); x.fillStyle = t.color('c1'); for (const k of [22, 46, 70, 118, 142]) x.fillRect(-w, len - k, w * 2, 12);
          t.texture(t.rib, 7);
          if (!t.flat) { const g = x.createLinearGradient(-w / 2, 0, w / 2, 0); for (const [o, c] of [[0, 'rgba(40,25,15,.3)'], [0.25, 'rgba(40,25,15,.03)'], [0.5, 'rgba(255,255,255,.07)'], [0.8, 'rgba(40,25,15,.05)'], [1, 'rgba(40,25,15,.3)']]) g.addColorStop(o, c); x.fillStyle = g; x.fillRect(-w, -40, w * 2, len + 80); const h = x.createLinearGradient(0, 0, 0, 90); h.addColorStop(0, 'rgba(40,25,15,.45)'); h.addColorStop(1, 'rgba(40,25,15,0)'); x.fillStyle = h; x.fillRect(-w, 0, w * 2, 90); }
        }));
      };
      t.part(P('M112 88C112 24 288 24 288 88C288 118 112 118 112 88Z'), () => { t.fill('c0'); t.texture(t.rib, 6); t.shade(0, 38, 0, 100, [[0, 0.08], [0.35, 0.3], [1, 0.62]]); }); // inside of the loop
      tail('M-31 0L31 0L35 214L-35 214Z', 232, 120, -0.13, 70, 214);
      tail('M-33 0L33 0L37 244L-37 244Z', 172, 122, 0.06, 74, 244);
      const wrap = (d, a) => t.part(P(d), () => { t.fill('c0'); turned(x, 200, 120, a, () => t.texture(t.rib, 7)); t.shade(100, 0, 300, 0, side); t.shade(0, 70, 0, 172, [[0, -0.08], [0.45, 0], [1, 0.28]]); });
      wrap('M104 92C102 66 122 50 146 45C134 58 132 70 142 82C160 104 240 104 258 82C268 70 266 58 254 45C278 50 298 66 296 92C292 134 250 152 200 152C150 152 108 134 104 92Z', 1.57);
      wrap('M112 112C140 146 214 150 270 128C286 122 294 112 296 100C302 138 270 172 208 178C156 182 112 160 112 112Z', 1.5);
      t.fold([124, 128, 180, 164, 262, 140], 0.022); t.fold([134, 104, 196, 134, 270, 106], 0.02);
    },
  },
};
