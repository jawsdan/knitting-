// Knit Nook: tabs, storage and screens. The color studio loads on demand.
import { shop, plank, drop, kindOf, shelfOf, paint, ORDER, COLORS, GOALS } from './pile.js';
import { FEELS } from './feel.js';
import { trace, same } from './stripes.js';
import { THEMES, setTheme } from './themes.js';
import { GARMENTS } from './garments.js';
import { CARE, CARE_ICON, careText, hasCare, strictest, careForFiber } from './care.js';

const KEY = 'knitnook.v1';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const round = (n) => Math.round(n * 100) / 100;
const fmt = (n) => String(round(Number(n) || 0));

const DEFAULT_DESIGN = () => ({
  garment: 'classic', yarns: {},
  fit: 'regular', length: 'regular', neck: 'crew', pattern: null,
  zones: { body: '#f3e6cf', sleeves: '#f3e6cf', collar: '#f3e6cf', cuffs: '#f3e6cf', hem: '#f3e6cf' },
});

let db = { name: '', projects: [], yarn: [], mats: [], tools: [], patterns: [], designs: [], used: [], codes: {}, current: DEFAULT_DESIGN() };
try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* start fresh */ }
setTheme(db.theme);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Storage is full. Delete a saved design to make room.'); } };

const CRAFTS = ['Knitting', 'Crochet', 'Sewing', 'Felting', 'Other'];
const UNIT = { Knitting: 'Row', Crochet: 'Round', Sewing: 'Step', Felting: 'Step', Other: 'Step' };
const WEIGHTS = ['Lace', 'Fingering', 'Sport', 'DK', 'Worsted', 'Aran', 'Bulky'];

// Bring older saved data up to date.
const RENAMED = { Rad: 'Row', Omgang: 'Round', Steg: 'Step', Stoff: 'Fabric', 'Kardet ull': 'Carded wool', Filt: 'Felt', 'Tråd': 'Thread', 'Glidelås og knapper': 'Zips and buttons', Annet: 'Other', stk: 'pcs' };
for (const p of db.projects) {
  p.counters ||= [{ id: uid(), name: UNIT[p.craft] || 'Row', n: p.rows || 0, goal: 0 }];
  p.uses ||= []; p.photos ||= []; p.log ||= []; p.ms ||= 0;
  for (const c of p.counters) c.name = RENAMED[c.name] || c.name;
}
for (const m of db.mats) { m.kind = RENAMED[m.kind] || m.kind; m.unit = RENAMED[m.unit] || m.unit; }
for (const y of [...db.yarn, ...Object.values(db.codes)]) if (y.colors && /^\d+$/.test(y.shade) && /^Snow ./.test(y.name)) { y.shade += y.name.slice(4); y.name = 'Snow'; } // prints were yarns of their own for a short while
for (const y of [...db.yarn, ...Object.values(db.codes), ...db.projects.flatMap((p) => p.uses || [])]) { const m = y.colors && !y.hue && /^(\d+)\s+(.+)$/.exec(y.shade || ''); if (m) [, y.shade, y.hue] = m; } // the number and the name of a color have a field each
if (!db.current.pattern && Object.values(db.current.zones).every((c) => c === '#7f9fe0')) db.current = DEFAULT_DESIGN();

const view = $('#view');
let tab = 'home', studio = null, ui = { undo: [], page: 0, brush: 2, tool: 'edges', erase: false, compare: false, stash: 'yarn', q: '', sort: 'new', mode: 'colors', area: 'body', photo: null, open: null, filter: 'all', fin: 'projects' };

/* ---------- icons ---------- */
const I = {
  code: '<svg viewBox="0 0 24 24"><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 8v8M11 8v8M13.500 8v8M16 8v8"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7"/></svg>',
  mix: '<svg viewBox="0 0 24 24"><path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c5 0 5-10 10-10h3M17.500 4.500 20 7l-2.500 2.500M17.500 14.500 20 17l-2.500 2.500"/></svg>',
  undo: '<svg viewBox="0 0 24 24"><path d="M9 7 4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 20V5m-7 7 7-7 7 7"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 4v15m-7-7 7 7 7-7"/></svg>',
  ruler: '<svg viewBox="0 0 24 24"><path d="M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v0"/></svg>',
  split: '<svg viewBox="0 0 24 24"><path d="M12 3v18M8 8l-4 4 4 4M16 8l4 4-4 4"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  pen: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>',
  camera: '<svg viewBox="0 0 24 24"><path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.300l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.2-1.300L14 3h-4l-.4 2.500a7 7 0 0 0-2.2 1.300l-2.3-1-2 3.4 2 1.500a7 7 0 0 0 0 2.600l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.2 1.300L10 21h4l.4-2.500a7 7 0 0 0 2.2-1.300l2.3 1 2-3.4-2-1.500c.1-.4.1-.9.1-1.300z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  sort: '<svg viewBox="0 0 24 24"><path d="M8 5v14m0 0-3-3m3 3 3-3M16 19V5m0 0-3 3m3-3 3 3"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M6 4h12v17l-6-4-6 4z"/></svg>',
  reset: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.5-5.800M4 4v5h5"/></svg>',
  yarn: '<svg viewBox="0 0 64 64"><circle cx="30" cy="30" r="22" fill="#f3e6cf"/><g fill="none" stroke="#a5835c" stroke-width="2.6" stroke-linecap="round"><path d="M12 22c12-8 30-8 40 2M9 32c14-9 34-8 43 3M12 42c12-8 28-7 37 1M22 10c-6 12-5 30 4 41M34 8c-7 13-6 31 3 43M45 13c-6 10-5 26 2 35"/><path d="M40 50c6 6 14 8 20 4"/></g></svg>',
  sweater: '<svg viewBox="0 0 64 64"><path d="M24 8c2 3 5 5 8 5s6-2 8-5l16 8-5 14-6-2v28H19V28l-6 2-5-14z" fill="#f3e6cf" stroke="#8a6a48" stroke-width="2.5" stroke-linejoin="round"/><path d="M19 50h26M24 8c2 5 5 7 8 7s6-2 8-7" fill="none" stroke="#8a6a48" stroke-width="2.5"/></svg>',
  needle: '<svg viewBox="0 0 24 24"><path d="m4 20 13-13 1.5 1.5-13 13zM18 3a2 2 0 1 1 3 3 2 2 0 0 1-3-3z"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M11 6.500C9 5 6 4.5 3 5v13c3-.5 6 0 8 1.500zm2 0C15 5 18 4.5 21 5v13c-3-.5-6 0-8 1.500z"/></svg>',
};

/* ---------- helpers ---------- */
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

function sheet(html, mount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="scrim"><div class="sheet" role="dialog" aria-modal="true">${html.includes('id="shop-x"') ? '' : `<button class="round sheet-x" type="button" aria-label="Close">${I.close}</button>`}${html}</div></div>`;
  const close = () => { root.innerHTML = ''; }; if ($('.sheet-x', root)) $('.sheet-x', root).onclick = close;
  $('.scrim', root).addEventListener('click', (e) => { if (e.target.classList.contains('scrim')) close(); });
  mount?.($('.sheet', root), close); guard();
  return close;
}
// The first tap asks for confirmation, the second one acts.
function confirmTap(btn, fn) {
  btn?.addEventListener('click', () => {
    if (btn.dataset.sure) { fn(); return; }
    const old = btn.innerHTML; btn.dataset.sure = 1; btn.textContent = 'Tap again to confirm';
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.innerHTML = old; } }, 3500);
  });
}

const careFields = (c = {}) => `<fieldset class="care-f"><legend>How to wash it</legend><p class="muted" data-care-note>${c.guess ? 'Typical for this fiber. Check your label.' : 'Copy it from the label, or let the app read it.'}</p>${Object.entries(CARE).map(([k, [label, opts]]) => `<label class="field"><span class="care-l">${CARE_ICON[k]}${label}</span><select name="care_${k}"><option value="">Not set</option>${opts.map(([id, l]) => `<option value="${id}"${c[k] === id ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`).join('')}<input type="hidden" name="care_guess" value="${c.guess ? 1 : ''}"><button class="btn sm ghost" type="button" data-care-guess>Suggest from the fiber</button></fieldset>`;
function putCare(form, c) {
  for (const k in CARE) if (c[k]) form.elements['care_' + k].value = c[k];
  form.elements.care_guess.value = c.guess ? 1 : ''; $('[data-care-note]', form).textContent = c.guess ? 'Typical for this fiber. Check your label.' : 'Read from the label. Check that it is right.';
}
const stitches = (v) => (String(v ?? '').match(/\d+(?:[.,]\d+)?/) || [''])[0].replace(',', '.'); // older yarn has "22 sts = 10 cm"
function formSheet({ title, fields, value = {}, onSave, onDelete, intro = '', top = '', mount }) {
  value ||= {};
  const f = fields.map((x) => {
    if (x.type === 'care') return careFields(value.care);
    const v = x.type === 'gauge' ? stitches(value[x.key]) : value[x.key] ?? x.def ?? '';
    const input = x.type === 'select'
      ? `<select id="f-${x.key}" name="${x.key}">${x.options.map((o) => { const [k, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`
      : x.type === 'textarea'
        ? `<textarea id="f-${x.key}" name="${x.key}" rows="3" placeholder="${esc(x.ph || '')}">${esc(v)}</textarea>`
        : `<input id="f-${x.key}" name="${x.key}" type="${x.type || 'text'}" value="${esc(v)}" placeholder="${esc(x.ph || '')}" ${x.req ? 'required' : ''} ${x.type === 'number' ? 'min="0" step="any" inputmode="decimal"' : ''} autocomplete="off">`;
    if (x.type === 'gauge') return `<label class="field">${esc(x.label)}<span class="unit"><input id="f-${x.key}" name="${x.key}" type="number" min="1" max="99" step="any" inputmode="decimal" value="${esc(v)}" placeholder="22" autocomplete="off"><span>stitches = 10 cm</span></span></label>`;
    if (x.type === 'color') return `<div class="field"><label for="f-${x.key}">${esc(x.label)}</label><div class="pick">${input}<button type="button" data-aim="${x.key}" aria-label="Scan the color with the camera">${I.camera}</button></div></div>`;
    return `<label class="field">${esc(x.label)}${input}</label>`;
  });
  const out = [];
  for (let i = 0; i < fields.length; i++) {
    if (fields[i].half && fields[i + 1]?.half) { out.push(`<div class="two">${f[i]}${f[i + 1]}</div>`); i++; } else out.push(f[i]);
  }
  sheet(`<h2>${esc(title)}</h2>${top}${intro}<form class="stack">${out.join('')}
    <button class="btn block" type="submit">Save</button>
    ${onDelete ? '<button class="btn sm danger block" type="button" data-del>Delete</button>' : ''}</form>`, (el, close) => {
    $('form', el).addEventListener('submit', (e) => {
      e.preventDefault();
      const o = Object.fromEntries(new FormData(e.target));
      for (const x of fields) if (x.type === 'number') o[x.key] = Number(o[x.key]) || 0;
      if ('care_wash' in o) { o.care = {}; for (const k of [...Object.keys(CARE), 'guess']) { const v = o['care_' + k]; if (v) o.care[k] = k === 'guess' ? true : v; delete o['care_' + k]; } }
      close(); onSave(o); save(); render();
    });
    confirmTap($('[data-del]', el), () => { close(); onDelete(); save(); render(); });
    const cg = $('[data-care-guess]', el), form = $('form', el);
    $$('[data-aim]', el).forEach((b) => (b.onclick = () => scanColor((hex) => { const i = form.elements[b.dataset.aim]; i.value = hex; i.dispatchEvent(new Event('input', { bubbles: true })); })));
    if (cg) {
      cg.onclick = () => { const c = careForFiber([form.elements.fiber?.value, form.elements.kind?.value, form.elements.name.value].join(' ')); if (c) putCare(form, c); else toast('Write the fiber first, for example wool or cotton'); };
      $$('.care-f select', el).forEach((s) => (s.onchange = () => { form.elements.care_guess.value = ''; $('[data-care-note]', el).textContent = 'Set by you.'; }));
    }
    mount?.(el, close);
  });
}

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const statusPill = (s) => `<span class="pill ${s === 'In progress' ? 'wip' : s === 'Finished' ? '' : 'idle'}">${esc(s)}</span>`;
const searchBar = (ph) => `<div class="search"><label>${I.search}<input id="q" type="search" placeholder="${ph}" value="${esc(ui.q)}" aria-label="${ph}"></label>
  <button class="sq" id="sort" aria-label="Change sort order">${I.sort}</button></div>`;
const sorted = (list, key = 'name') => {
  const q = ui.q.trim().toLowerCase();
  const l = list.filter((x) => !q || ['name', 'designer', 'brand', 'yarn', 'notes', 'kind', 'craft', 'weight', 'size', 'fiber', 'shade', 'hue', 'barcode'].some((k) => typeof x[k] === 'string' && x[k].toLowerCase().includes(q)));
  return ui.sort === 'az' ? l.sort((a, b) => (a[key] || '').localeCompare(b[key] || '')) : l.sort((a, b) => (b.at || 0) - (a.at || 0));
};
// The yarn stash under headings: [heading, yarns]. Type is the yarn itself, like Daisy or Alpaca Bris. Quality (wool, cotton) and color are the same as in the yarn shop.
const LOTS = [[10, '10 skeins or more'], [5, '5 to 9 skeins'], [2, '2 to 4 skeins'], [1, '1 skein']];
const PARTS = [[50, '50 g or more'], [20, '20 to 49 g'], [0, 'Less than 20 g']];
function stashGroups(list, by, scraps) {
  const n = (x) => (scraps ? grams(x) : Number(x.skeins) || 0), lots = scraps ? PARTS : LOTS, put = (names, of) => names.map((g) => [g, list.filter((x) => of(x) === g)]).filter(([, l]) => l.length);
  const inColor = ([g, l]) => [g, l.sort((a, b) => COLORS.indexOf(shelfOf(a)) - COLORS.indexOf(shelfOf(b)))], low = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (by === 'quality') return put(ORDER, kindOf).map(inColor);
  if (by === 'type') {
    const types = new Map(); for (const x of list) { const k = `${low(x.name)}|${low(x.brand)}`; types.set(k, [...(types.get(k) || []), x]); }
    const all = [...types.values()], twin = (x) => all.filter(([y]) => low(y.name) === low(x.name)).length > 1; // two makers can have a Baby Merino
    return all.map((l) => inColor([twin(l[0]) && l[0].brand ? `${l[0].name.trim()}, ${l[0].brand.trim()}` : l[0].name.trim(), l])).sort((a, b) => a[0].localeCompare(b[0]));
  }
  if (by === 'color') return put(COLORS, shelfOf);
  if (by !== 'amount') return [['', list]];
  list.sort((a, b) => (ui.few ? n(a) - n(b) : n(b) - n(a)));
  const l = put(lots.map(([, t]) => t), (x) => lots.find(([least]) => n(x) >= least)[1]); return ui.few ? l.reverse() : l;
}
const skeinSum = (l) => { const n = round(l.reduce((s, x) => s + Number(x.skeins), 0)); return `${fmt(n)} ${META.yarn.unit({}, n)}`; };
function bindSearch() {
  const q = $('#q');
  q?.addEventListener('input', () => { ui.q = q.value; const pos = q.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); });
  $('#sort')?.addEventListener('click', () => {
    if (tab === 'stash' && ['yarn', 'scraps'].includes(ui.stash) && db.stashBy === 'amount') { ui.few = !ui.few; toast(ui.few ? 'Least first' : 'Most first'); render(); return; }
    ui.sort = ui.sort === 'new' ? 'az' : 'new'; toast(ui.sort === 'new' ? 'Newest first' : 'A to Z'); render(); });
}
const chips = (opts, cur, attr) => `<div class="scroller flush">${opts.map(([k, l]) => `<button class="chip ${k === cur ? 'on' : ''}" data-${attr}="${k}">${esc(l)}</button>`).join('')}</div>`;

/* ---------- files (PDFs, text and photos live in IndexedDB) ---------- */
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open('knitnook', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const fileOp = async (mode, fn) => {
  const d = await idb();
  return new Promise((res, rej) => { const tx = d.transaction('files', mode), rq = fn(tx.objectStore('files')); tx.oncomplete = () => { d.close(); res(rq.result); }; tx.onerror = tx.onabort = () => { d.close(); rej(tx.error); }; });
};
const filePut = (k, buf) => fileOp('readwrite', (st) => st.put(buf, k));
const fileGet = (k) => fileOp('readonly', (st) => st.get(k));
const fileDel = (k) => fileOp('readwrite', (st) => st.delete(k)).catch(() => {});

function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function shrink(file, max, q = 0.85) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url), s = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}
async function addPhotos(p, files) {
  let n = 0;
  for (const file of files) try { const id = 'img-' + uid(); await filePut(id, await shrink(file, 1400)); p.photos.push(id); n++; } catch { toast('The photo could not be saved'); }
  if (n) await setThumb(p); return n;
}
// The photo that stands for the project: the one you chose, or else the newest.
const coverOf = (p) => (p.photos.includes(p.cover) ? p.cover : p.photos.at(-1));
async function setThumb(p) {
  const id = coverOf(p); if (!id) { delete p.thumb; delete p.cover; save(); return; }
  try { p.thumb = await shrink(await (await fetch(await fileGet(id))).blob(), 160, 0.7); } catch { /* keeps the old one */ } save();
}
async function shareCanvas(canvas, name) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92)), file = new File([blob], name, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* cancelled */ } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- stash ---------- */
const META = {
  yarn: { list: 'yarn', title: 'Yarn stash', one: 'yarn', amount: 'skeins', unit: (x, n = x.skeins) => (Number(n) === 1 ? 'skein' : 'skeins') },
  mats: { list: 'mats', title: 'Fabric and wool', one: 'material', amount: 'amount', unit: (x) => x.unit || 'm' },
  tools: { list: 'tools', title: 'Tools', one: 'tool' },
};
const STASH_FIELDS = {
  yarn: [
    { key: 'name', label: 'Name', ph: 'Search or type, for example Air', req: true }, { key: 'brand', label: 'Brand', ph: 'Who makes it?' },
    { key: 'color', label: 'Color', type: 'color', def: '#68b9ad', half: true }, { key: 'skeins', label: 'Full skeins', type: 'number', def: 1, half: true },
    { key: 'shade', label: 'Color number', ph: '136', half: true }, { key: 'hue', label: 'Color name', ph: 'Dusty rose', half: true },
    { key: 'weight', label: 'Weight', type: 'select', options: WEIGHTS, def: 'DK', half: true }, { key: 'meters', label: 'Meters per skein', type: 'number', half: true },
    { key: 'grams', label: 'Grams per skein', type: 'number', half: true }, { key: 'needles', label: 'Needles', ph: '4 mm', half: true },
    { key: 'fiber', label: 'Fiber', ph: '100% wool' }, { key: 'gauge', label: 'Gauge', type: 'gauge' },
    { key: 'lot', label: 'Dye lot' },
    { key: 'care', type: 'care' }, { key: 'barcode', label: 'Barcode', ph: 'Scan it, or type the number' },
  ],
  mats: [
    { key: 'name', label: 'Name', ph: 'Blue linen', req: true },
    { key: 'kind', label: 'Type', type: 'select', options: ['Fabric', 'Carded wool', 'Felt', 'Thread', 'Zips and buttons', 'Other'], half: true }, { key: 'color', label: 'Color', type: 'color', def: '#7f9fe0', half: true },
    { key: 'amount', label: 'Amount', type: 'number', def: 1, half: true }, { key: 'unit', label: 'Unit', type: 'select', options: ['m', 'g', 'pcs'], half: true },
    { key: 'fiber', label: 'Fiber', ph: '100% cotton' }, { key: 'care', type: 'care' },
  ],
};
const CODE_KEYS = ['name', 'brand', 'weight', 'meters', 'grams', 'needles', 'fiber', 'gauge', 'shade', 'hue', 'colors', 'care']; // what a barcode remembers (not dye lot)
const pickKeys = (o) => Object.fromEntries(CODE_KEYS.filter((k) => o[k] && (k !== 'care' || hasCare(o.care)) && !(k === 'grams' && o.loose)).map((k) => [k, structuredClone(o[k])]));
// Printed yarn keeps all its colors. A color you pick yourself afterwards replaces them.
function setPrint(form, colors) {
  const c = form.elements.color, was = form.elements.colors.value, strip = $('.mix', form); form.elements.colors.value = colors || ''; strip.hidden = !colors; strip.style.background = colors ? paint({ colors }) : '';
  if (colors) { c.value = colors.split(',')[0]; strip.textContent = 'Print'; } else if (was) for (const k of ['shade', 'hue']) if (form.elements[k]) form.elements[k].value = '';
}
// Our own color chooser: a grid, and under it the printed colors of the yarn, if it has any.
const HUES = (() => {
  const hex = (h, s, l) => { const a = s * Math.min(l, 1 - l); return '#' + [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }).join(''); };
  const rows = [Array.from({ length: 10 }, (_, i) => hex(0, 0, 1 - i / 9)), '#fbf6ea #f3e9d6 #e6d6ba #d6bf9a #c3a377 #a98358 #8a6440 #6c4a2e #4e3422 #35231a'.split(' ')];
  for (const [l, s] of [[0.9, 0.62], [0.8, 0.6], [0.7, 0.58], [0.58, 0.56], [0.46, 0.58], [0.35, 0.56], [0.24, 0.5]]) rows.push([0, 20, 38, 50, 82, 140, 176, 208, 262, 330].map((h) => hex(h, s, l)));
  return rows.flat();
})();
function colorPanel(form, printsOf, done) {
  const input = form.elements.color, box = document.createElement('div'); box.className = 'hues'; box.hidden = true; input.closest('.two').after(box); let native = false, prints = [];
  const open = (show = true) => {
    if (!show) { box.hidden = true; return; }
    prints = printsOf(form.elements.brand?.value, form.elements.name.value); const own = form.elements.colors.value;
    box.innerHTML = `<div class="hue-g" role="group" aria-label="Colors">${HUES.map((c) => `<button type="button" data-hue="${c}" aria-label="${c}" class="${!own && c === input.value ? 'on' : ''}" style="background:${c}"></button>`).join('')}</div>
      ${prints.length ? `<b>Print colors</b><div class="hue-p">${prints.map((p, i) => `<button type="button" data-print="${i}" class="${p.colors === own ? 'on' : ''}"><i style="background:${esc(paint(p))}"></i>${esc(p.shade.replace(/^\d+\s/, ''))}<small>${parseInt(p.shade, 10)}</small></button>`).join('')}</div>` : ''}
      <div class="two"><button type="button" class="btn sm" data-scan>${I.camera}Scan</button><button type="button" class="btn sm ghost" data-other>Exact color</button></div>`;
    box.hidden = false;
  };
  const shut = () => { box.hidden = true; input.closest('.two').scrollIntoView({ block: 'nearest' }); done(); };
  input.addEventListener('click', (e) => { if (native) { native = false; return; } e.preventDefault(); open(box.hidden); if (!box.hidden) box.scrollIntoView({ block: 'nearest' }); });
  input.addEventListener('input', shut);
  box.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.hue) { input.value = b.dataset.hue; input.dispatchEvent(new Event('input', { bubbles: true })); return; }
    if (b.dataset.print) { const p = prints[b.dataset.print]; setPrint(form, p.colors); [, form.elements.shade.value, form.elements.hue.value] = /^(\d+)\s+(.+)$/.exec(p.shade); shut(); return; }
    if ('scan' in b.dataset) $('[data-aim=color]', form).click(); else { native = true; input.click(); }
  };
  return open;
}
// Fills only what the person has not typed or picked. Returns how many fields were filled.
function fillForm(form, info) {
  let n = 0;
  for (const [k, v] of Object.entries(info)) {
    if (k === 'care') { if (!Object.keys(CARE).some((c) => form.elements['care_' + c].value) || (form.elements.care_guess.value && !v.guess)) { putCare(form, v); n++; } continue; }
    const el = form.elements[k]; if (!el || !v || el.dataset.touched || el.dataset.filled || (el.value && !(k === 'weight' && !form.dataset.old))) continue;
    if (k === 'colors') { setPrint(form, v); n++; continue; }
    el.value = k === 'gauge' ? stitches(v) : v; el.dataset.filled = 1; el.classList.add('filled'); n++;
  }
  return n;
}
/* ---------- tools: tap the type and the sizes you have ---------- */
const NEEDLES = [1, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], HOOKS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, ...NEEDLES.slice(1)];
const TOOLS = { 'Circular needles': NEEDLES, 'Double-pointed needles': NEEDLES, 'CraSy Trio needles': NEEDLES, 'Crochet hook': HOOKS, 'Tunisian crochet hook': HOOKS, 'Straight needles': NEEDLES, 'Other tool': null };
const LENGTHS = [40, 60, 80, 100, 120], OLD_KIND = { 'Double-pointed': 'Double-pointed needles' };
const toolSize = (t) => [t.mm ? `${t.mm} mm` : t.size, t.cm && `${t.cm} cm`].filter(Boolean).join(' · ');
function editTool(x) {
  const old = x && (OLD_KIND[x.kind] || x.kind), was = x && (TOOLS[old] ? old : 'Other tool'), first = x ? was : ui.toolKind || 'Circular needles';
  const chip = (type, name, v, l, on) => `<label class="rchip"><input type="${type}" name="${name}" value="${esc(v)}"${on ? ' checked' : ''}><span>${esc(l)}</span></label>`;
  sheet(`<h2>${x ? 'Edit tool' : 'Add tools'}</h2><form class="stack">
    <div class="field">Type<div class="rchips two-up">${Object.keys(TOOLS).map((k) => chip('radio', 'kind', k, k, k === first)).join('')}</div></div>
    <div id="t-rest" class="stack"></div><button class="btn block" type="submit">Save</button>
    ${x ? '<button class="btn sm danger block" type="button" data-del>Delete</button>' : ''}</form>`, (el, close) => {
    const form = $('form', el), rest = $('#t-rest', el), kind = () => form.elements.kind.value;
    const draw = () => {
      const sizes = TOOLS[kind()], mm = x?.mm || parseFloat(String(x?.size || '').replace(',', '.')) || 0, cm = x?.cm || Number(String(x?.size || '').match(/(\d+)\s*cm/)?.[1]), note = x?.note || (x && !x.mm && was !== 'Other tool' ? x.name : '');
      rest.innerHTML = sizes ? `<div class="field">${x ? 'Size' : 'Sizes. Tap all the ones you have'}<div class="rchips tsizes">${sizes.map((n) => chip(x ? 'radio' : 'checkbox', 'mm', n, `${n}`, n === mm)).join('')}</div></div>
        <label class="field">Another size in mm (optional)<input name="other" inputmode="decimal" placeholder="3.75" autocomplete="off" value="${mm && !sizes.includes(mm) ? mm : ''}"></label>
        ${kind() === 'Circular needles' ? `<div class="field">Length in cm (optional)<div class="rchips tsizes">${LENGTHS.map((n) => chip('radio', 'cm', n, `${n}`, n === cm)).join('')}</div></div>` : ''}
        <label class="field">Brand or note (optional)<input name="note" autocomplete="off" placeholder="Bamboo" value="${esc(note)}"></label>`
        : `<label class="field">What is it?<input name="name" id="f-name" required autocomplete="off" placeholder="Stitch markers" value="${esc(was === 'Other tool' ? x.name : '')}"></label><label class="field">Size or note (optional)<input name="size" autocomplete="off" value="${esc(x?.size || '')}"></label>`;
    };
    draw(); $$('[name=kind]', el).forEach((i) => (i.onchange = draw));
    form.onsubmit = (e) => {
      e.preventDefault(); const o = new FormData(form), k = o.get('kind'), set = (t, v) => { for (const key of ['mm', 'cm', 'note', 'size']) delete t[key]; return Object.assign(t, v); }; let list;
      if (!TOOLS[k]) list = [{ kind: k, name: o.get('name').trim() || 'Tool', size: o.get('size').trim() }];
      else {
        const text = o.get('other').trim(), extra = Number(text.replace(',', '.')); if (text && !(extra > 0 && extra <= 50)) { toast('Write the other size as a number, like 3.75'); return; }
        const sizes = x ? [extra || Number(o.get('mm'))] : [...new Set([...o.getAll('mm').map(Number), extra])]; if (!sizes.some(Boolean)) { toast('Tap the size first'); return; }
        list = sizes.filter(Boolean).map((mm) => { const t = { kind: k, name: k, mm }; if (o.get('cm')) t.cm = Number(o.get('cm')); if (o.get('note').trim()) t.note = o.get('note').trim(); return t; });
      }
      if (x) { set(x, list[0]); toast('Saved'); } else {
        const fresh = list.filter((a) => !a.mm || !db.tools.some((b) => b.kind === a.kind && b.mm === a.mm && b.cm === a.cm && (b.note || '') === (a.note || '')));
        fresh.forEach((t) => db.tools.push({ id: uid(), at: Date.now(), ...t })); ui.toolKind = k; toast(!fresh.length ? 'You already have these' : fresh.length === 1 ? 'Added' : `Added ${fresh.length} tools`);
      }
      close(); save(); render();
    };
    confirmTap($('[data-del]', el), () => { db.tools = db.tools.filter((t) => t !== x); close(); save(); render(); });
  });
}
// One group per type, with the sizes in order.
function toolCase(list) {
  const kindOf = (t) => { const k = OLD_KIND[t.kind] || t.kind; return TOOLS[k] ? k : 'Other tool'; };
  return Object.keys(TOOLS).map((k) => [k, list.filter((t) => kindOf(t) === k)]).filter(([, l]) => l.length).map(([k, l]) => `<div class="card case"><b>${k === 'Other tool' ? 'Other tools' : k}</b><div>${l.sort((a, b) => (a.mm || parseFloat(a.size) || 99) - (b.mm || parseFloat(b.size) || 99) || (a.cm || 0) - (b.cm || 0)).map((t) => `<button class="chip" data-id="${t.id}">${esc([k === 'Other tool' || !toolSize(t) ? t.name : '', toolSize(t)].filter(Boolean).join(' · '))}${t.note ? `<small>${esc(t.note)}</small>` : ''}</button>`).join('')}</div></div>`).join('');
}

/* ---------- used yarn ---------- */
// All yarn that has been used: from finished projects, and what was taken out of the stash by hand. Oldest first.
function usedYarn() {
  const list = db.used.map((u) => ({ ...u, own: true, fiber: u.fiber || db.yarn.find((y) => y.id === u.y)?.fiber }));
  for (const p of db.projects) for (const u of p.uses) if (u.t === 'yarn' && u.taken > 0) { const y = stashItem(u) || {}; list.push({ name: y.name ? called(y) : called(u), color: u.color || y.color, colors: u.color ? u.colors : y.colors, meters: u.meters || y.meters, fiber: u.fiber || y.fiber, n: u.taken, at: p.doneAt || p.at, from: p.name, use: u }); }
  return list.sort((a, b) => (a.at || 0) - (b.at || 0));
}
const usedSum = (l) => round(l.reduce((s, u) => s + u.n, 0));
const km = (l) => { const m = l.reduce((s, u) => s + u.n * (u.meters || 0), 0); return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`; };
// Yarn is counted in skeins, but part of a skein is shown in grams, which is what a kitchen scale says.
const fine = (n) => Math.round(n * 10000) / 10000;
const grams = (x, n = x.skeins) => (Number(x.grams) > 0 ? Math.round((Number(n) || 0) * x.grams) : 0);
// Leftovers are kept in grams. Without the weight of a full skein, 50 g is used for counting skeins (`loose`).
// A print is shown with its name: Snow Hagefest
const called = (x) => [x.name, x.colors && x.hue].filter(Boolean).join(' ');
// With the name of the color too, where many of the same yarn can stand together: Daisy, Dusty rose
const hued = (x) => called(x) + (x.hue && !x.colors ? `, ${x.hue}` : '');
const isRest = (x) => !!x.rest || (x.skeins > 0 && x.skeins < 0.996);
// A yarn can be both: 2.4 skeins of 50 g are 2 full skeins, shown under Yarn, and 20 g, shown under Scraps. It stays one yarn in the stash.
const whole = (x, n = x.skeins) => (x.rest ? 0 : Number(x.grams) > 0 ? Math.floor((Number(n) || 0) + 0.004) : n > 0 && n < 0.996 ? 0 : Number(n) || 0);
const bit = (x, n = x.skeins) => { const b = fine((Number(n) || 0) - whole(x, n)); return b > 0.004 && (x.rest || !grams(x, n) || Math.round(b * x.grams) > 0) ? b : 0; };
const amount = (t, x, n = x[META[t].amount]) => {
  const full = t === 'yarn' && Number(x.grams) > 0 ? whole(x, n) : n, g = t === 'yarn' && Number(x.grams) > 0 ? grams(x, bit(x, n)) : 0;
  return [full || !(g || x.rest) ? `${fmt(full)} ${META[t].unit(x, full)}` : '', g || (x.rest && !full) ? `${g} g` : ''].filter(Boolean).join(' + ');
};
const inFull = (x) => amount('yarn', x) + (grams(x) && whole(x) ? ` (${grams(x)} g)` : '');
function takeOut(kind, x) { // yarn or fabric that was used without a project
  const k = META[kind].amount, have = Number(x[k]) || 0, yarn = kind === 'yarn', scale = yarn && grams(x) > 0, part = scale && whole(x) ? bit(x) : 0, inG = scale && !whole(x);
  sheet(`<h2>How much did you use?</h2><p class="sub">${esc(x.name)}: you have ${esc(yarn ? inFull(x) : amount(kind, x))}</p><form class="stack" novalidate><div class="two used"><button class="btn" type="button" id="t-all">All of it</button><label class="unit"><input name="n" type="number" min="0" step="any" inputmode="decimal" placeholder="0" aria-label="How much you used"><span>${esc(inG ? 'g' : yarn ? 'skeins' : META[kind].unit(x))} used</span></label></div>${part ? `<button class="btn ghost block" type="button" id="t-bit">Only the scraps (${grams(x, part)} g)</button>` : ''}
    ${scale ? `<b>Or write what is left</b><div class="two">${whole(x) ? `<label class="field">Full skeins<input name="full" type="number" min="0" step="any" inputmode="decimal" placeholder="0"></label>` : ''}<label class="field">${whole(x) ? '+ grams' : 'Grams'}<input name="left" type="number" min="0" step="any" inputmode="decimal" placeholder="0"></label></div>` : ''}
    <p class="muted" id="t-sum" role="status" hidden></p><button class="btn block" type="submit">Save</button></form>
    <p class="muted">${yarn ? 'Yarn you use for a project comes off by itself when you finish the project. Use this for the rest.' : 'What you link to a project comes off when you finish it.'}</p>`, (el, close) => {
    const take = (n) => {
      n = Math.min(fine(n), have); if (!(n > 0)) { toast('Write how much you used'); return; }
      x[k] = fine(have - n); if (yarn) db.used.push({ id: uid(), y: x.id, name: called(x), color: x.color, colors: x.colors, meters: x.meters, fiber: x.fiber, n, at: Date.now() });
      save(); close(); render(); if (yarn) openShop(1); toast(`${x.name}: ${x[k] ? `${amount(kind, x)} left` : 'used up'}`);
    };
    $('#t-all', el).onclick = () => take(have); if (part) $('#t-bit', el).onclick = () => take(part); 
    const form = $('form', el), f = form.elements, sum = $('#t-sum', el);
    // → the amount used, or a text that says what is wrong
    const used = () => {
      if (f.n.value !== '') { const n = f.n.value / (inG ? x.grams : 1); return !(n > 0) ? 'Write how much you used' : n > have + 0.004 ? `You only have ${amount(kind, x)}` : n; }
      if (!f.left?.value && !f.full?.value) return scale ? 'Write how much you used, or what is left' : 'Write how much you used';
      const left = (Number(f.full?.value) || 0) + f.left.value / x.grams; return left > have - 0.004 ? `You had ${amount(kind, x)}. What is left must be less` : left < 0 ? 'Write a number above 0' : have - left;
    };
    form.oninput = (e) => { for (const i of [f.n, f.full, f.left]) if (i && (i === f.n) !== (e.target === f.n)) i.value = ''; const n = used(), rest = fine(have - n); sum.hidden = typeof n === 'string'; sum.textContent = sum.hidden ? '' : rest > 0 ? `Then you have ${amount(kind, x, rest)} left` : 'Then it is used up'; };
    form.onsubmit = (e) => { e.preventDefault(); const n = used(); if (typeof n === 'string') { toast(n); f.n.focus(); } else take(n); };
  });
}
// Your own yarn shop. The last `fresh` entries were just used, so they fall into their shelves. `then` is what comes after.
// It lives under Finished; this sheet is for the moment the yarn falls into place.
function shopWall(fresh = 0) {
  let list = usedYarn(); if (Array.isArray(fresh)) { const now = list.filter((q) => fresh.includes(q.use)); list = [...list.filter((q) => !now.includes(q)), ...now]; fresh = now.length; }
  const sum = usedSum(list), before = usedSum(list.slice(0, list.length - fresh)), next = GOALS.find((g) => g > sum), prev = GOALS.filter((g) => g <= sum).at(-1) || 0, wall = shop(list, fresh);
  return { list, sum, before, fresh, reached: fresh && prev > before ? prev : 0, html: `${sum ? '' : '<p>Every skein you use gets its own place here, sorted by the kind of yarn and by color. Finish a project with yarn from your stash, add yarn to something you made before, or open a yarn in your stash and tap <b>I used this yarn</b>.</p>'}${wall.html}
    ${sum ? `<div class="stack tight">${next ? `<p class="muted">${fmt(round(next - sum))} more to reach ${next} ${next === 1 ? 'skein' : 'skeins'}</p><div class="bar"><i style="width:${((sum - prev) / (next - prev)) * 100}%"></i></div>` : ''}</div>
    <div class="goals">${GOALS.filter((g) => g <= Math.max(50, next || 0)).map((g) => `<span class="${g <= sum ? 'got' : ''}">${g <= sum ? I.check : ''}${g}</span>`).join('')}</div>` : ''}` };
}
function openShop(just = 0, then) {
  const { list, sum, before, fresh, reached, html } = shopWall(just);
  const close = sheet(`<div class="shop-top"><h2>Your yarn shop</h2><button class="round" id="shop-x" aria-label="Close">${I.close}</button></div>${html}
    <div class="till"><span><b id="shop-n">${fmt(before)}</b> ${esc(META.yarn.unit({}, sum))} used</span>${sum && !then ? `<span>${km(list)} of yarn</span>` : ''}${then ? '<button class="btn sm" id="shop-go">Continue</button>' : ''}</div>`, (el, shut) => {
    el.classList.add('full'); $('#shop-x', el).onclick = () => { shut(); then?.(); }; if (then) $('#shop-go', el).onclick = () => { shut(); then(); };
    $$('[data-shelf]', el).forEach((b) => (b.onclick = () => openShelf(b.dataset.shelf.split('|'))));
    const n = $('#shop-n', el), made = Math.max(1, $$('.fresh', el).length);
    drop(el, (k) => { n.textContent = fmt(k >= made || !fresh ? sum : round(before + Math.floor((sum - before) * k / made))); }).then(() => { if (el.isConnected && reached) toast(reached === 1 ? 'Your first skein is on the shelf!' : `Goal reached: ${reached} skeins!`); });
  });
  return close;
}
const inShop = () => tab === 'finished' && ui.fin === 'shop' && !ui.open;
const toShop = () => { ui.fin = 'shop'; go('finished'); };
// What is on one shelf: the yarns, what they became, and a way to put them back.
function openShelf([kind, color]) {
  const list = usedYarn().filter((u) => kindOf(u) === kind && shelfOf(u) === color).reverse();
  sheet(`<h2>${esc(kind)}, ${esc(color.toLowerCase())}</h2><p class="sub">${fmt(usedSum(list))} ${META.yarn.unit({}, usedSum(list))} used</p><div class="list">${list.map((u) => `<div class="card item"><span class="dot" style="background:${esc(paint(u) || '#d8c4a8')}"></span><span class="txt"><b>${esc(u.name)}</b><span>${fmt(u.n)} ${META.yarn.unit(u, u.n)}${u.from ? ` · ${esc(u.from)}` : ''}</span></span>${u.own ? `<button class="btn sm ghost" data-back="${u.id}">Put back</button>` : ''}</div>`).join('')}</div><button class="btn ghost block" id="shelf-x">Back to the shop</button>`, (el, close) => {
    $('#shelf-x', el).onclick = () => { close(); if (!inShop()) openShop(); };
    $$('[data-back]', el).forEach((b) => (b.onclick = () => {
      const u = db.used.find((z) => z.id === b.dataset.back), y = db.yarn.find((z) => z.id === u.y); db.used = db.used.filter((z) => z !== u); if (y) y.skeins = fine((Number(y.skeins) || 0) + u.n);
      save(); close(); render(); toast(y ? `${y.name} is back in your stash` : 'Removed from the shop'); if (!inShop()) openShop();
    }));
  });
}
function editStash(kind, x, preset, added = []) {
  let more = () => false;
  if (kind === 'tools') { editTool(x); return; }
  const status = (el, t) => { $('#scan-s', el).textContent = t; };
  formSheet({
    title: x ? x.name : added.length ? `Next color of ${preset.name}` : `Add ${META[kind].one}`, value: x || preset, fields: STASH_FIELDS[kind],
    intro: kind === 'yarn' ? `<div class="seg wide" role="group" aria-label="How do you count it?"><button type="button" data-rest="">Full skeins</button><button type="button" data-rest="1">Scraps</button></div><div class="two"><button class="btn sm" type="button" id="scan-c">${I.code}Scan barcode</button><label class="btn sm ghost" for="scan-p" role="button">${I.camera}Photo of label</label></div><input type="file" id="scan-p" accept="image/*" hidden><p class="muted" id="scan-s" role="status">${preset?.barcode ? 'New barcode. Take a photo of the label to fill in the rest. Next time the barcode is enough.' : 'Let the app fill in the form for you.'}</p>` : '',
    top: x && x[META[kind].amount] > 0 ? `<button class="btn block" type="button" id="take">I used this ${kind === 'yarn' ? 'yarn' : 'material'}</button>${kind === 'yarn' ? `<button class="btn ghost block" type="button" id="hold">${esc(heldBy(x).length ? `Reserved for ${heldBy(x).map((h) => h.name).join(', ')}` : 'Reserve for a project')}</button>` : ''}` : soFar(added),
    mount: (el, close) => {
      const form = $('form', el); if (x) form.dataset.old = 1; if ($('#take', el)) $('#take', el).onclick = () => { close(); takeOut(kind, x); }; if ($('#hold', el)) $('#hold', el).onclick = () => { close(); reserveYarn(x); };
      form.addEventListener('input', (e) => { e.target.dataset.touched = 1; e.target.classList.remove('filled'); });
      if (kind !== 'yarn') return;
      if (!x) more = another(el, close); yarnPicker(form, x || preset || {}, null, '', added.length > 0);
      const from = x || preset || {}, full = form.elements.grams, fullLabel = full.closest('label').firstChild; let rest = false; if (from.loose) full.value = '';
      // Full skeins and grams stand next to each other under the color. Scraps have only the grams, next to the color.
      const sk = form.elements.skeins, skBox = sk.closest('label'), top = skBox.closest('.two'), pair = document.createElement('div'); pair.className = 'two'; top.after(pair);
      skBox.insertAdjacentHTML('afterend', '<label class="field"><span></span><input name="left" type="number" min="0" step="any" inputmode="decimal" autocomplete="off"><small></small></label><input type="hidden" name="rest">');
      const left = form.elements.left, leftBox = left.closest('label'), about = left.nextElementSibling, per = () => Number(full.value) || 0, tidy = (n) => Math.round(n * 10) / 10;
      if (x) { left.value = tidy((x.rest ? x.skeins : bit(x)) * (x.grams || 0)) || (x.rest ? 0 : ''); if (x.grams > 0) sk.value = whole(x); }
      const count = (r) => {
        if (x && r !== rest && per()) { const g = Number(left.value) || 0; if (r) left.value = tidy(sk.value * per() + g); else { const n = { skeins: g / per(), grams: per() }; sk.value = whole(n); left.value = tidy(bit(n) * per()) || ''; } }
        rest = r; $$('[data-rest]', el).forEach((b) => { const on = !!b.dataset.rest === r; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
        skBox.hidden = pair.hidden = r; if (r) top.append(leftBox); else pair.append(skBox, leftBox); leftBox.firstChild.textContent = r ? 'Grams left' : '+ grams'; left.placeholder = r ? '35' : '0';
        fullLabel.data = r ? 'Full skein weighs (g)' : 'Grams per skein'; full.placeholder = r ? 'If you know it' : ''; form.elements.rest.value = r ? 1 : '';
      };
      $$('[data-rest]', el).forEach((b) => (b.onclick = () => count(!!b.dataset.rest))); rest = !!from.rest || (!!x && isRest(x)); if (x && rest && !x.rest) left.value = grams(x) || ''; count(rest);
      el.addEventListener('submit', (e) => { const stop = (text, i) => { e.preventDefault(); e.stopPropagation(); toast(text); i.focus(); }; if (!rest) { if (left.value > 0 && !per()) stop('Write what one full skein weighs', full); return; } if (left.value === '' || (!x && !(left.value > 0))) stop('Write how many grams you have', left); else if (form.elements.meters.value > 0 && !(full.value > 0)) stop('Write what a full skein weighs, so the meters are right', full); }, true);
      const note = document.createElement('small'); sk.after(note); const weigh = () => { const g = (sk.value || 0) * per() + (per() ? Number(left.value) || 0 : 0); note.textContent = g ? `${Math.round(g)} g in all` : ''; const m = (left.value / form.elements.grams.value) * form.elements.meters.value; about.textContent = rest && m > 0 && m < 1e6 ? `About ${Math.round(m)} m` : ''; }; form.addEventListener('input', weigh); form.addEventListener('click', () => setTimeout(weigh)); weigh();
      const gotCode = (code) => {
        const known = !x && db.yarn.find((y) => y.barcode === code), info = db.codes[code];
        if (known) { close(); alreadyHave(known, code, rest); return; }
        form.elements.barcode.value = code;
        status(el, info ? `Found it: ${info.name}. ${fillForm(form, info) ? 'The form is filled in.' : ''}` : 'New barcode. Take a photo of the label to fill in the rest. Next time the barcode is enough.');
      };
      $('#scan-c', el).onclick = () => scanBarcode(gotCode);
      $('#scan-p', el).onchange = async (e) => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        el.classList.add('busy'); status(el, 'Reading the label. The first time can take a little longer…');
        const url = URL.createObjectURL(f);
        try {
          const { readLabel } = await import('./scan.js'), info = await readLabel(await loadImage(url)); if (!el.isConnected) return;
          const code = info.barcode; delete info.barcode;
          if (code && db.codes[code]) Object.assign(info, db.codes[code]);
          if (code && !form.elements.barcode.value) form.elements.barcode.value = code;
          if (!info.care) { const g = careForFiber(info.fiber); if (g) info.care = g; }
          const n = fillForm(form, info);
          status(el, n ? `Filled in ${n} ${n === 1 ? 'field' : 'fields'}. Please check them, a photo can be misread. The other side of the label may have more.` : code ? 'Found the barcode, but no more text I could read. Try a closer, sharper photo.' : 'I could not read this one. Try closer, in good light, with the label flat.');
        } catch { status(el, 'The label reader could not start. Check your connection the first time you use it.'); }
        finally { URL.revokeObjectURL(url); el.classList.remove('busy'); }
      };
    },
    onSave: (o) => { if (o.barcode !== undefined) { o.barcode = o.barcode.replace(/\D/g, ''); if (o.barcode.length === 12) o.barcode = '0' + o.barcode; if (o.barcode) db.codes[o.barcode] = pickKeys(o); } if (kind === 'yarn') { const g = Number(o.left) || 0; o.rest = o.rest === '1'; o.loose = o.rest && !(o.grams > 0); delete o.left; if (o.rest) { if (o.loose) o.grams = 50; o.skeins = fine(g / o.grams); } else if (g && o.grams > 0) o.skeins = fine(o.skeins + g / o.grams); } if (x) Object.assign(x, o); else { db[kind].push({ id: uid(), at: Date.now(), ...o }); if (kind === 'yarn') recall(o); } const both = kind === 'yarn' && whole(o) && o.grams > 0 ? grams(o, bit(o)) : 0; if (kind === 'yarn' && tab === 'stash') { if (isRest(o)) ui.stash = 'scraps'; else if (!both || !x) ui.stash = 'yarn'; } toast(both ? `Saved. ${both} g of it is under Scraps` : 'Saved'); if (more()) { const { shade, hue, colors, ...same } = pickKeys(o); editStash('yarn', null, { ...same, rest: o.rest }, [...added, { t: 'yarn', id: db.yarn.at(-1).id, n: o.skeins }]); } }, // show the tab it is in
    onDelete: x ? () => { for (const p of db.projects) for (const u of p.uses) if (u.id === x.id) u.care = x.care; db[kind] = db[kind].filter((y) => y !== x); for (const p of db.patterns) if (p.holds) { p.holds = p.holds.filter((h) => h.id !== x.id); if (!p.holds.length) delete p.holds; } } : null, // projects keep the washing advice
  });
}
// The yarn chosen last is first in the list next time, so more colors of it are quick to add.
const recall = (y) => { const k = `${y.brand || ''}|${y.name}`; db.recent = [k, ...(db.recent || []).filter((q) => q !== k)].slice(0, 5); };
// Choose the yarn by name and everything except the color is filled in.
// With `fromStash` your own yarn comes first, also what is used up, and the yarn that was tapped is passed on (null when it is another one).
function yarnPicker(form, { colors, shade, hue } = {}, fromStash, near = '', again = false) {
  const low = (t) => String(t || '').toLowerCase(), mineOf = (test) => (fromStash ? db.yarn.filter(test).sort((a, b) => (low(b.name) === low(near)) - (low(a.name) === low(near)) || (b.skeins > 0) - (a.skeins > 0) || (b.at || 0) - (a.at || 0)) : []);
  const mineRows = (l) => l.map((y) => `<button type="button" class="own-y" data-mine="${y.id}"><span class="dot" style="background:${esc(paint(y))}"></span><span><b>${esc(hued(y))}</b><span>${esc([y.brand, y.shade && `no. ${y.shade}`, y.skeins > 0 ? amount('yarn', y) : 'used up', !y.hue && !y.shade && 'no color name'].filter(Boolean).join(' · '))}</span></span></button>`).join('') + (l.length > 1 ? `<button type="button" class="own-y" data-compare><span class="dot">${I.camera}</span><span><b>Not sure which one?</b><span>Compare them with your project in a photo</span></span></button>` : '');
  const name = form.elements.name, box = document.createElement('div'), old = !!form.dataset.old; box.className = 'found'; box.hidden = true; name.closest('.field').after(box); name.setAttribute('aria-controls', 'found'); box.id = 'found';
  $('.pick', form).insertAdjacentHTML('afterend', '<span class="mix" hidden></span><input type="hidden" name="colors">' + (form.elements.shade ? '' : `<input type="hidden" name="shade" value="${esc(shade || '')}"><input type="hidden" name="hue" value="${esc(hue || '')}">`)); if (colors) setPrint(form, colors); form.elements.color.addEventListener('input', () => setPrint(form, ''));
  import('./yarns.js').then(({ findYarn, BRANDS, printsOf }) => {
    const pickColor = colorPanel(form, printsOf, () => { if (box.className !== 'found') box.hidden = true; });
    let list = [], done = '', brand = '';
    const show = () => {
      const at = $('.makers', box)?.scrollLeft || 0;
      if (old && !name.dataset.touched) return; if (name.value === done && done) return;
      list = findYarn(name.value, [...db.yarn, ...Object.values(db.codes)].map(pickKeys), brand, db.recent); const words = low(name.value).split(/\s+/).filter(Boolean), mine = mineOf((y) => (!brand || y.brand === brand) && words.every((w) => low([y.brand, y.name, y.hue, y.shade].join(' ')).includes(w)));
      box.hidden = !list.length && !brand && !mine.length; box.className = 'found';
      box.innerHTML = `<div class="makers">${['', ...BRANDS].map((b) => `<button type="button" class="chip ${b === brand ? 'on' : ''}" data-maker="${b}">${b.replace(/ (Garn|Yarns)$/, '') || 'All'}</button>`).join('')}</div>` + (mine.length ? `<h3>From your stash</h3>${mineRows(mine)}${list.length ? '<h3>All yarn</h3>' : ''}` : '') + (list.length || mine.length ? '' : '<p class="muted">No yarn with that name here.</p>') + list.map((y, i) => `<button type="button" data-y="${i}"><b>${esc(y.name)}</b><span>${esc([y.brand, y.fiber, y.meters && `${fmt(y.meters)}\u00a0m`].filter(Boolean).join(' · '))}${y.own ? ' · your own' : ''}${!name.value && !i && db.recent?.[0] === `${y.brand || ''}|${y.name}` ? ' · last one' : ''}</span></button>`).join(''); box.scrollTop = 0; $('.makers', box).scrollLeft = at;
    };
    name.addEventListener('focus', show); name.addEventListener('input', () => { done = ''; fromStash?.(null); show(); });
    name.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) { box.hidden = true; e.stopPropagation(); } });
    let down = false; // closing the list in the middle of a press would move the button away from the finger
    const close = () => { const at = document.activeElement; if (box.className === 'found' && at !== name && form.contains(at) && !box.contains(at)) box.hidden = true; };
    form.addEventListener('mousedown', () => { down = true; addEventListener('mouseup', () => { down = false; setTimeout(close); }, { once: true }); });
    form.addEventListener('focusin', () => { if (!down) close(); });
    box.onclick = (e) => {
      if (e.target.closest('[data-compare]')) { compareColors(); return; }
      const m = e.target.closest('[data-maker]'); if (m) { brand = m.dataset.maker; show(); $('.chip.on', box).focus({ preventScroll: true }); return; }
      const own = db.yarn.find((q) => q.id === e.target.closest('[data-mine]')?.dataset.mine);
      if (own) {
        for (const k of ['name', 'meters', 'grams', 'fiber', 'color']) if (form.elements[k] && own[k]) { form.elements[k].value = own[k]; form.elements[k].classList.toggle('filled', k !== 'color'); }
        setPrint(form, own.colors || ''); for (const k of ['shade', 'hue']) form.elements[k].value = own[k] || '';
        done = name.value; name.blur(); pickColor(false); box.className = 'found picked'; box.hidden = false; box.innerHTML = `<p role="status">${esc(hued(own))} from your stash. Now add how much you used.</p>`; fromStash(own); return;
      }
      const y = list[e.target.closest('[data-y]')?.dataset.y]; if (!y) return; recall(y); save(); fromStash?.(null);
      for (const k of CODE_KEYS) { const i = form.elements[k]; if (k === 'care' || k === 'shade' || k === 'hue' || k === 'colors' || !i) continue; i.value = k === 'gauge' ? stitches(y[k]) : y[k] || (k === 'weight' ? i.value : ''); i.classList.toggle('filled', !!y[k]); i.dataset.filled = 1; delete i.dataset.touched; }
      setPrint(form, '');
      const cares = !!form.elements.care_wash, c = cares && (y.care || careForFiber(y.fiber)); if (cares) for (const k in CARE) form.elements['care_' + k].value = ''; if (c) { putCare(form, c); if (!c.guess) $('[data-care-note]', form).textContent = 'From the maker. Check your label.'; }
      done = name.value; name.blur(); box.className = 'found picked'; box.innerHTML = `<p role="status">${esc([y.brand, y.name].filter(Boolean).join(' '))} is filled in. ${!form.elements.gauge ? 'Now add how much you used, and choose the color.' : y.gauge && y.needles || y.own ? 'Now choose the color.' : `Look at your label for the ${y.needles ? 'gauge' : 'needles and gauge'}, and choose the color.`}</p>`; pickColor();
      const same = mineOf((q) => low(q.name) === low(y.name) && (!q.brand || low(q.brand) === low(y.brand))); if (same.length) box.innerHTML += `<h3>In your stash</h3>${mineRows(same)}`;
    };
    if (again) { done = name.value; pickColor(); return; } // the same yarn in another color
    if (document.activeElement === name || (fromStash && !old && db.yarn.length)) show();
  });
}
function alreadyHave(y, code, rest) {
  sheet(`<h2>You already have this</h2><div class="card item"><span class="dot" style="background:${esc(paint(y))}"></span><span class="txt"><b>${esc(called(y))}</b><span>${esc(inFull(y))} in your stash</span></span></div>
    <button class="btn block" data-n="1">Add 1 skein</button><button class="btn ghost block" data-new>Add as another color or dye lot</button><button class="btn ghost block" data-see>Open it</button>`, (el, close) => {
    $('[data-n]', el).onclick = () => { y.skeins = fine((Number(y.skeins) || 0) + 1); y.rest = false; save(); close(); render(); toast(`${y.name}: ${amount('yarn', y)}`); };
    $('[data-new]', el).onclick = () => { close(); editStash('yarn', null, { ...(db.codes[code] || pickKeys(y)), barcode: code, rest }); };
    $('[data-see]', el).onclick = () => { close(); editStash('yarn', y); };
  });
}
function scanBarcode(done) {
  const el = document.createElement('div'); el.className = 'viewer cam'; let stop = null, open = true;
  el.innerHTML = `<header><button class="round" data-x aria-label="Close">${I.close}</button><b>Scan barcode</b></header><div class="cam-v"><video playsinline muted></video><i></i><p id="cam-s">Hold the barcode inside the frame</p></div>
    <form class="cam-f"><input inputmode="numeric" aria-label="Barcode number" placeholder="Or type the number" autocomplete="off"><button class="btn sm">Use</button></form>`;
  document.body.append(el); guard();
  const close = () => { open = false; stop?.(); el.remove(); }, use = (code) => { close(); navigator.vibrate?.(30); done(code); };
  $('[data-x]', el).onclick = close;
  $('form', el).onsubmit = (e) => { e.preventDefault(); const d = $('input', el).value.replace(/\D/g, ''); if (d.length < 8 || d.length > 14) { toast('A barcode has 8 to 14 digits'); return; } use(d.length === 12 ? '0' + d : d); };
  import('./scan.js').then((s) => open && s.startCamera($('video', el), use)).then((s) => { if (open) stop = s; else s?.(); })
    .catch((e) => { if (open) $('#cam-s', el).textContent = e?.name === 'NotAllowedError' ? 'The camera is blocked. Allow it in your browser settings, or type the number below.' : 'The camera could not start. Type the number below.'; });
}
// Hold the ring over the yarn and its color is read live. Works from a photo too.
function scanColor(done) {
  const el = document.createElement('div'); el.className = 'viewer cam aim'; let a = null, open = true, now = null, white = false, note = 0;
  el.innerHTML = `<header><button class="round" data-x aria-label="Close">${I.close}</button><b>Scan the color</b><button class="btn sm ghost" id="aim-l" aria-pressed="false" hidden>Light</button></header><div class="cam-v"><video playsinline muted></video><canvas hidden></canvas><i class="ring"></i><i class="dot-w" hidden></i><p id="cam-s" role="status">Fill the ring with yarn</p></div>
    <div class="aim-f"><div><span class="shade" id="aim-c"></span><button class="btn block" id="aim-ok" disabled>Use this color</button></div><label class="aim-t"><span>Darker</span><input type="range" id="aim-t" min="-1.2" max="1.2" step="0.05" value="0" aria-label="Darker or lighter"><span>Lighter</span></label><div class="two"><button class="btn sm ghost" id="aim-w" aria-pressed="false">Tap white paper</button><label class="btn sm ghost" for="aim-p" role="button">Use a photo</label></div><input type="file" id="aim-p" accept="image/*" hidden></div>`;
  document.body.append(el); guard();
  const say = (t, ms = 0) => { $('#cam-s', el).textContent = t; note = Date.now() + ms; }, box = $('.cam-v', el), w = $('#aim-w', el), press = (v) => { white = v; w.setAttribute('aria-pressed', v); };
  const close = () => { open = false; a?.stop(); el.remove(); }; $('[data-x]', el).onclick = close;
  const show = (s) => { now = s; if (!white) w.textContent = s?.white ? 'Undo white' : 'Tap white paper'; $('#aim-ok', el).disabled = !s; $('#aim-c', el).style.background = s ? s.hex : ''; $('#aim-c', el).title = s?.hex || ''; if (s && !white && Date.now() > note) say(s.light < 0.004 ? 'It is dark here. More light gives a truer color.' : s.hot > 0.3 ? 'Too bright. Move out of the strong light.' : s.mixed > 0.075 ? 'Several colors in the ring. Move closer to one of them.' : s.white === 'auto' ? 'Found something white and adjusted to your light' : s.white ? 'Adjusted to your light' : 'Fill the ring with yarn. For a truer color, let some white paper show beside it.'); };
  w.onclick = () => { if (now?.white) { a.plain(); w.textContent = 'Tap white paper'; press(false); return; } press(!white); say(white ? 'Tap white paper that lies in the same light' : 'Fill the ring with yarn'); };
  $('#aim-t', el).oninput = (e) => a?.tune(+e.target.value);
  $('#aim-l', el).onclick = (e) => { const b = e.currentTarget, v = b.getAttribute('aria-pressed') !== 'true'; a?.lamp?.(v).then(() => b.setAttribute('aria-pressed', v)).catch(() => toast('The light could not be turned on')); };
  box.onclick = (e) => { if (!a) return; const b = box.getBoundingClientRect(), p = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; if (!white) { a.move(p); return; }
    if (a.white(p)) { press(false); w.textContent = 'Undo white'; say('Adjusted to your light', 1500); } else say('That spot is not white. Try white paper.'); };
  $('#aim-ok', el).onclick = () => { const hex = now?.hex; if (!hex) return; close(); navigator.vibrate?.(30); done(hex); };
  $('#aim-p', el).onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f || !a) return; const url = URL.createObjectURL(f); try { const img = await loadImage(url); if (!open) return; a.photo(img); $('#aim-l', el).hidden = true; press(false); w.textContent = 'Tap white paper'; say('Tap the yarn in the photo', 2500); } catch { toast('That file could not be opened as a photo'); } finally { URL.revokeObjectURL(url); } };
  import('./shade.js').then(async (m) => { const t = await m.aim(box, $('.ring', el), $('.dot-w', el), show); if (!open) { t.stop(); return; } a = t; await a.start(); $('#aim-l', el).hidden = !a.lamp; })
    .catch((e) => { if (open) say(e?.name === 'NotAllowedError' ? 'The camera is blocked. Allow it in your browser settings, or use a photo.' : 'The camera could not start. Use a photo instead.', 6e5); });
}
// One photo with the project and the skeins next to each other. Tap the project first, then every skein.
function compareColors() {
  const el = document.createElement('div'); el.className = 'viewer cam aim cmp'; let px = null, taps = [], K = null;
  el.innerHTML = `<header><button class="round" data-x aria-label="Close">${I.close}</button><b>Which yarn is it?</b></header><div class="cam-v"><canvas hidden></canvas><div class="cmp-i"><p>Lay the skeins right next to the finished piece, in daylight and without shadows. Take one photo of all of it.</p></div></div>
    <div class="aim-f"><p class="cmp-s" role="status">The light is the same for all of them in one photo, so the colors can be compared.</p><div class="two"><label class="btn sm" for="cmp-p" role="button">${I.camera}<span>Add photo</span></label><button class="btn sm ghost" id="cmp-u" disabled>Undo tap</button></div><input type="file" id="cmp-p" accept="image/*" hidden></div>`;
  document.body.append(el); guard(); $('[data-x]', el).onclick = () => el.remove(); const c = $('canvas', el), g = c.getContext('2d', { willReadFrequently: true }), box = $('.cam-v', el);
  const size = () => Math.max(c.width, c.height) * 0.028;
  const show = () => {
    $$('.tap', el).forEach((t) => t.remove()); const s = Math.min(box.clientWidth / c.width, box.clientHeight / c.height), skeins = taps.slice(1), R = skeins.length ? K.rank(taps[0].c, skeins.map((t) => t.c)) : null, best = R && R.sure === 'yes' && skeins.length > 1 ? R.order[0].i : -1;
    taps.forEach((t, i) => { const d = document.createElement('span'); d.className = 'tap' + (i - 1 === best ? ' best' : ''); d.textContent = i || '★'; d.style.left = `${box.clientWidth / 2 + (t.x - c.width / 2) * s}px`; d.style.top = `${box.clientHeight / 2 + (t.y - c.height / 2) * s}px`; box.append(d); });
    $('#cmp-u', el).disabled = !taps.length;
    $('.cmp-s', el).textContent = !taps.length ? 'Tap the finished piece' : !skeins.length ? 'Now tap the first skein' : skeins.length < 2 ? 'Tap the next skein' : R.sure === 'yes' ? `Skein ${best + 1} matches best.` : R.sure === 'none' ? 'None of them match well. Was the piece made with another yarn?' : `Skein ${R.order[0].i + 1} and ${R.order[1].i + 1} are too close to tell apart here. Check the color number on the labels.`;
  };
  addEventListener('resize', function again() { if (!el.isConnected) removeEventListener('resize', again); else if (px) show(); });
  c.onclick = (e) => { if (!px || taps.length > 8) return; const b = c.getBoundingClientRect(), s = Math.min(b.width / c.width, b.height / c.height), x = (e.clientX - b.left - b.width / 2) / s + c.width / 2, y = (e.clientY - b.top - b.height / 2) / s + c.height / 2; if (x < 0 || y < 0 || x >= c.width || y >= c.height) return; taps.push({ x, y, c: K.spotColor(px, x, y, size()) }); show(); };
  $('#cmp-u', el).onclick = () => { taps.pop(); show(); };
  $('#cmp-p', el).onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return; const url = URL.createObjectURL(f);
    try { K ||= await import('./compare.js'); const img = await loadImage(url), z = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)); c.width = Math.round(img.naturalWidth * z); c.height = Math.round(img.naturalHeight * z); g.drawImage(img, 0, 0, c.width, c.height); px = g.getImageData(0, 0, c.width, c.height); taps = []; c.hidden = false; $('.cmp-i', el).hidden = true; $('[for=cmp-p] span', el).textContent = 'New photo'; show(); } catch { toast('That file could not be opened as a photo'); } finally { URL.revokeObjectURL(url); }
  };
}
const stashItem = (u) => db[u.t]?.find((x) => x.id === u.id);

// Does the stash cover this pattern? null = the pattern has no amounts to compare.
/* ---------- reserved yarn ---------- */
// Yarn can be kept for a pattern (`holds` of the pattern) or for a project that is not finished (its `uses`). It stays in the stash until it is used.
function heldBy(y) {
  const out = []; let left = Number(y.skeins) || 0;
  const add = (type, of, name, n) => { n = Math.min(Number(n) || 0, left); left = fine(left - n); out.push({ type, of, name, n }); };
  for (const p of db.projects) if (p.status !== 'Finished') for (const u of p.uses) if (u.t === 'yarn' && u.id === y.id) add('project', p, p.name, u.n);
  for (const p of db.patterns) for (const h of p.holds || []) if (h.id === y.id) add('pattern', p, p.name, h.n);
  return out;
}
// What is free, or kept for this pattern already.
const spare = (y, pt) => fine((Number(y.skeins) || 0) - heldBy(y).filter((h) => !pt || (h.type === 'pattern' ? h.of !== pt : h.of.patternId !== pt.id)).reduce((s, h) => s + h.n, 0));
const amountOf = (y, n) => amount('yarn', y, n);
const release = (y, h) => { if (h.type === 'pattern') { h.of.holds = h.of.holds.filter((q) => q.id !== y.id); if (!h.of.holds.length) delete h.of.holds; } else h.of.uses = h.of.uses.filter((u) => u.id !== y.id); };
// Two fields, full skeins and grams, filled in with n. Scraps have only grams, and without the weight of a skein there are only skeins.
const amountIn = (y, n) => `<div class="two">${y.rest ? '' : `<label class="field">Skeins<input name="n" type="number" min="0" step="any" inputmode="decimal" placeholder="0" value="${whole(y, n) || (y.grams > 0 ? '' : n || '')}"></label>`}${y.grams > 0 ? `<label class="field">${y.rest ? 'Grams' : '+ grams'}<input name="g" type="number" min="0" step="any" inputmode="decimal" placeholder="0" value="${grams(y, bit(y, n)) || ''}"></label>` : ''}</div>`;
const readAmount = (f, y) => { const n = (Number(f.n?.value) || 0) + (Number(f.g?.value) || 0) / (y.grams || 1), free = spare(y); return n > 0 && n > free && n - free < 0.02 ? free : fine(n); };
const tooMuch = (n, y) => (!(n > 0) ? 'Write how much to reserve' : n > spare(y) + 0.004 ? (spare(y) > 0 ? `You only have ${amountOf(y, spare(y))} free` : 'All of this yarn is reserved already') : '');
function keep(y, type, of, n) {
  const list = type === 'pattern' ? (of.holds ||= []) : of.uses, old = list.find((q) => q.id === y.id);
  if (old) old.n = fine(old.n + n); else list.push(type === 'pattern' ? { id: y.id, n } : { t: 'yarn', id: y.id, n, name: called(y) });
}
// From the yarn: keep it for a pattern, a project, or something new that becomes a planned project.
function reserveYarn(y) {
  const held = heldBy(y), free = spare(y), open = db.projects.filter((p) => p.status !== 'Finished'), opt = (t, l) => l.map((x) => `<option value="${t}:${x.id}">${esc(x.name)}</option>`).join('');
  sheet(`<h2>Reserve this yarn</h2><p class="sub">${esc(hued(y))}: ${esc(amountOf(y))}${held.length ? `, ${free > 0 ? `${esc(amountOf(y, free))} free` : 'all reserved'}` : ''}</p>
    ${held.length ? `<div class="list">${held.map((h, i) => `<div class="card item"><span class="txt"><b>${esc(h.name)}</b><span>${esc(amountOf(y, h.n))} · ${h.type}</span></span><button class="btn sm ghost" type="button" data-free="${i}">Release</button></div>`).join('')}</div>` : ''}
    ${free > 0 ? `<form class="stack" novalidate><label class="field">What is it for?<select name="to"><option value="new">Something new</option>${db.patterns.length ? `<optgroup label="Patterns">${opt('pattern', db.patterns)}</optgroup>` : ''}${open.length ? `<optgroup label="Projects">${opt('project', open)}</optgroup>` : ''}</select></label>
    <label class="field" id="r-new">What will you make?<input name="name" autocomplete="off" placeholder="Blue raglan sweater"></label>${amountIn(y, free)}<button class="btn block" type="submit">Reserve</button></form>` : ''}`, (el, close) => {
    $$('[data-free]', el).forEach((b) => (b.onclick = () => { release(y, held[b.dataset.free]); save(); close(); render(); reserveYarn(y); toast('The yarn is free again'); }));
    const form = $('form', el); if (!form) return; const f = form.elements; f.to.onchange = () => { $('#r-new', el).hidden = f.to.value !== 'new'; };
    form.onsubmit = (e) => {
      e.preventDefault(); const n = readAmount(f, y), bad = tooMuch(n, y); if (bad) { toast(bad); return; }
      const [type, id] = f.to.value.split(':'); let of;
      if (type === 'new') { const name = f.name.value.trim(); if (!name) { toast('Write what you will make'); f.name.focus(); return; } of = { id: uid(), at: Date.now(), ms: 0, name, craft: 'Knitting', status: 'Planned', uses: [], photos: [], log: [], counters: [{ id: uid(), name: UNIT.Knitting, n: 0, goal: 0 }] }; db.projects.push(of); }
      else of = (type === 'pattern' ? db.patterns : db.projects).find((x) => x.id === id);
      keep(y, type === 'pattern' ? 'pattern' : 'project', of, n); save(); close(); render(); toast(`Reserved for ${of.name}`);
    };
  });
}
// From the pattern: choose which yarn to keep for it.
function reserveFor(pt) {
  const list = db.yarn.filter((y) => spare(y) > 0).sort((a, b) => (b.weight === pt.weight) - (a.weight === pt.weight));
  if (!list.length) { toast(db.yarn.length ? 'All your yarn is reserved or used up' : 'Add yarn to your stash first'); return; }
  const start = (y) => { const need = pt.meters && y.meters ? Math.ceil(pt.meters / y.meters) : 0; return need ? Math.min(need, spare(y)) : spare(y); };
  sheet(`<h2>Reserve yarn</h2><p class="sub">For ${esc(pt.name)}</p><form class="stack" novalidate><label class="field">Yarn from your stash<select name="y">${list.map((y) => `<option value="${y.id}">${esc(hued(y))} (${esc(amountOf(y, spare(y)))} free)</option>`).join('')}</select></label><div id="r-n"></div><button class="btn block" type="submit">Reserve</button></form>`, (el, close) => {
    const form = $('form', el), f = form.elements, cur = () => list.find((y) => y.id === f.y.value), show = () => { $('#r-n', el).innerHTML = amountIn(cur(), start(cur())); }; f.y.onchange = show; show();
    form.onsubmit = (e) => { e.preventDefault(); const y = cur(), n = readAmount(f, y), bad = tooMuch(n, y); if (bad) { toast(bad); return; } keep(y, 'pattern', pt, n); save(); close(); render(); toast(`Reserved for ${pt.name}`); };
  });
}
function match(pt) {
  const need = Number(pt.meters) || 0, fab = Number(pt.fabric) || 0;
  if (!need && !fab) return null;
  const msg = []; let ok = true, best = null;
  if (need) {
    const c = db.yarn.map((y) => ({ y, n: spare(y, pt) })).filter(({ y, n }) => (!pt.weight || y.weight === pt.weight) && y.meters > 0 && n > 0).map(({ y, n }) => ({ y, n, m: y.meters * n })).sort((a, b) => a.m - b.m);
    const one = c.find((x) => x.m >= need), sum = c.reduce((s, x) => s + x.m, 0);
    if (one) { best = one.y; msg.push(`You have enough ${one.y.name} (${grams(one.y, one.n) ? `${grams(one.y, one.n)} g, ` : ''}${fmt(Math.round(one.m))} m, and it takes ${fmt(need)} m)`); }
    else { ok = false; msg.push(sum >= need ? 'You have enough yarn in total, but not enough of any single one' : `You need ${fmt(need - sum)} m more ${pt.weight ? `${pt.weight} ` : ''}yarn`); }
  }
  if (fab) {
    const top = db.mats.filter((m) => m.kind === 'Fabric' && m.unit === 'm').sort((a, b) => b.amount - a.amount)[0];
    if (top && top.amount >= fab) msg.push(`You have enough ${top.name}`); else { ok = false; msg.push(`You need ${fmt(fab - (top?.amount || 0))} m more fabric`); }
  }
  return { ok, best, text: msg.join('. ') };
}

/* ---------- projects ---------- */
const spent = (p) => (p.ms || 0) + (p.started ? Date.now() - p.started : 0);
const clock = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600); return `${h}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const hours = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
const stopTimer = (p) => { if (p.started) { p.ms = spent(p); p.started = 0; } };
const wake = (p) => { if (p.status === 'Planned') p.status = 'In progress'; }; // working on a planned project starts it
function toggleTimer(p) {
  if (p.started) stopTimer(p); else { db.projects.forEach(stopTimer); p.started = Date.now(); wake(p); }
  save();
}
// The row counter and the place in the pattern move together. plan = rows per step (-1 = heading, 0 = unknown).
function moveGuide(g, d) {
  const next = (i, by) => { do i += by; while (g.plan[i] === -1); return i; };
  if (d > 0) { while (g.plan[g.step] === -3 && g.plan[next(g.step, 1)] !== undefined) { g.step = next(g.step, 1); g.row = 0; } g.row = (g.row || 0) + d; if (g.plan[g.step] > 0 && g.row >= g.plan[g.step]) { const n = next(g.step, 1); if (g.plan[n] !== undefined) { g.step = n; g.row = 0; } else g.row = g.plan[g.step]; } }
  else if (g.row > 0) g.row--;
  else { let n = next(g.step, -1); while (g.plan[n] === -3) n = next(n, -1); if (g.plan[n] > 0) { g.step = n; g.row = g.plan[n] - 1; } }
}
function count(p, c, d) {
  const to = Math.max(0, c.n + d); if (to === c.n) return;
  const g = c === p.counters[0] && p.guide?.plan ? p.guide : null;
  p.log = [...(p.log || []).slice(-49), { c: c.id, n: c.n, ...(g && { g: [g.step, g.row || 0] }) }]; c.n = to; if (g) moveGuide(g, d); if (d > 0) wake(p); save(); navigator.vibrate?.(8);
  if (c.goal && to === c.goal && d > 0) toast(`${c.name}: you reached your goal of ${c.goal}!`);
}
function undo(p) {
  const l = p.log.pop(), c = l && p.counters.find((x) => x.id === l.c);
  if (!c) { toast('Nothing to undo'); return; }
  c.n = l.n; if (l.g && p.guide) [p.guide.step, p.guide.row] = l.g; save(); render(); toast(`${c.name} is back to ${c.n}`);
}

const PATTERN = { key: 'patternName', label: 'Pattern', ph: 'Write its name, or choose from yours' };
// Write the name of the pattern and choose it by its picture. A name that is not among your patterns is kept as written.
function patternPicker(form, id) {
  const f = form.elements, input = f.patternName, box = document.createElement('div'); let auto = {}; box.className = 'found pats'; box.hidden = true; input.closest('.field').after(box); input.insertAdjacentHTML('afterend', '<input type="hidden" name="patternId">');
  const one = () => db.patterns.find((x) => x.id === f.patternId.value), line = (x) => [x.designer, x.craft, x.pdf && `${x.pdf.pages} ${x.pdf.pages === 1 ? 'page' : 'pages'}`].filter(Boolean).join(' · ');
  const list = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean), l = db.patterns.filter((x) => words.every((w) => `${x.name} ${x.designer || ''} ${x.craft || ''} ${x.kind || ''}`.toLowerCase().includes(w))).sort((a, b) => (b.at || 0) - (a.at || 0));
    box.className = 'found pats'; box.hidden = !db.patterns.length; box.scrollTop = 0;
    box.innerHTML = l.length ? l.map((x) => `<button type="button" data-pat="${x.id}">${thumb(x, I.book)}<span><b>${esc(x.name)}</b><span>${esc(line(x))}</span></span></button>`).join('') : '<p class="muted">Not among your patterns. The name is saved as you write it.</p>';
  };
  const picked = () => {
    const x = one(); if (!x) { box.hidden = true; return; } input.value = x.name; box.className = 'found picked pats'; box.hidden = false;
    box.innerHTML = `<div class="item">${thumb(x, I.book)}<span class="txt"><b>${esc(x.name)}</b><span>${esc(line(x))}</span></span></div><div class="row">${x.pdf ? '<button type="button" class="btn sm" data-look>Look at it</button>' : ''}<button type="button" class="btn sm ghost" data-none>Change</button></div>`;
  };
  input.addEventListener('focus', () => { if (!one()) list(); }); input.addEventListener('input', () => { f.patternId.value = ''; list(); });
  let down = false; const shut = () => { const at = document.activeElement; if (!one() && at !== input && form.contains(at) && !box.contains(at)) box.hidden = true; };
  form.addEventListener('mousedown', () => { down = true; addEventListener('mouseup', () => { down = false; setTimeout(shut); }, { once: true }); }); form.addEventListener('focusin', () => { if (!down) shut(); });
  box.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('look' in b.dataset) { openPdf(one()); return; }
    if ('none' in b.dataset) { f.patternId.value = input.value = ''; input.focus(); list(); return; }
    f.patternId.value = b.dataset.pat; input.blur(); picked(); const x = one(); // the rest follows, except what you wrote yourself
    for (const [k, v] of [['name', x.name], ['craft', x.craft], ['needles', x.tools]]) { const i = f[k]; if (i && v && (!i.value || i.value === auto[k] || (k === 'craft' && !i.dataset.mine))) i.value = auto[k] = v; }
  };
  f.craft.addEventListener('change', () => { f.craft.dataset.mine = 1; });
  f.patternId.value = id || ''; picked();
}
// The name of one of your patterns, written in full, is that pattern.
function tiePattern(o) { const t = (o.patternName || '').trim(); o.patternId ||= (t && db.patterns.find((x) => x.name.toLowerCase() === t.toLowerCase())?.id) || ''; o.patternName = o.patternId ? '' : t; }
function editProject(p, preset = {}) {
  formSheet({
    title: p ? 'Edit project' : 'New project', value: p ? { ...p, done: dayOf(p.doneAt) } : { status: 'In progress', ...preset },
    fields: [
      PATTERN, { key: 'name', label: 'Name', ph: 'Blue raglan sweater', req: true },
      { key: 'craft', label: 'Craft', type: 'select', options: CRAFTS, half: true },
      { key: 'status', label: 'Status', type: 'select', options: p?.status === 'Finished' ? ['Finished'] : ['In progress', 'Planned'], half: true },
      { key: 'recipient', label: 'Who is it for?', ph: 'Me', half: true }, p?.status === 'Finished' ? { key: 'done', label: 'Finished on', type: 'date', half: true } : { key: 'due', label: 'Due date', type: 'date', half: true },
      { key: 'needles', label: 'Needles, hook or tools', ph: '4 mm circular' },
      { key: 'notes', label: 'Notes', type: 'textarea', ph: 'Gauge, size, changes…' },
    ],
    mount: (el) => patternPicker($('form', el), p ? p.patternId : preset.patternId),
    onSave: (o) => {
      tiePattern(o); if (o.done) p.doneAt = noon(o.done); delete o.done;
      if (p) { if (o.patternId !== (p.patternId || '')) delete p.guide; Object.assign(p, o); if (p.status === 'Planned') stopTimer(p); toast('Saved'); return; }
      const n = { id: uid(), at: Date.now(), ms: 0, uses: [], photos: [], log: [], ...preset, ...o, counters: [{ id: uid(), name: UNIT[o.craft], n: 0, goal: 0 }] };
      const pt = db.patterns.find((x) => x.id === o.patternId); if (pt?.holds) { for (const h of pt.holds) { const y = db.yarn.find((x) => x.id === h.id); if (y && !n.uses.some((u) => u.id === h.id)) n.uses.push({ t: 'yarn', id: y.id, n: h.n, name: called(y) }); } delete pt.holds; } // what was reserved for the pattern comes along
      db.projects.push(n); go('projects', n.id); toast('Project added');
    },
    onDelete: p ? () => { p.photos.forEach(fileDel); for (const u of p.uses) if (u.t === 'yarn' && u.taken > 0) db.used.push({ id: uid(), name: called(u), color: u.color || stashItem(u)?.color, colors: u.color ? u.colors : stashItem(u)?.colors, meters: u.meters || stashItem(u)?.meters, fiber: u.fiber || stashItem(u)?.fiber, n: u.taken, at: p.doneAt || Date.now() }); db.projects = db.projects.filter((x) => x !== p); go(p.status === 'Finished' ? 'finished' : 'projects'); } : null,
  });
}
const dayOf = (t) => { const d = new Date(t || Date.now()); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const noon = (day) => new Date(day + 'T12:00').getTime();
// Something you made before you had the app, straight into the gallery.
function addFinished() {
  let files = [], yarn = false;
  formSheet({
    title: 'Add a finished project', top: `<label class="attach" for="f-photo">${I.camera}<span id="ph-l">Add photos</span></label><input type="file" id="f-photo" accept="image/*" multiple hidden>`,
    fields: [
      PATTERN, { key: 'name', label: 'Name', ph: 'Blue raglan sweater', req: true }, { key: 'craft', label: 'Craft', type: 'select', options: CRAFTS, half: true }, { key: 'done', label: 'Finished on', type: 'date', def: dayOf(), half: true },
      { key: 'recipient', label: 'Who is it for?', ph: 'Me', half: true }, { key: 'needles', label: 'Needles, hook or tools', ph: '4 mm', half: true }, { key: 'notes', label: 'Notes', type: 'textarea', ph: 'Size, changes…' },
    ],
    mount: (el) => { patternPicker($('form', el)); $('[type=submit]', el).insertAdjacentHTML('afterend', '<button class="btn ghost block" type="submit" id="and-yarn">Save and add the yarn</button>'); $('#and-yarn', el).onclick = () => { yarn = true; }; $('[type=submit]', el).onclick = () => { yarn = false; };
      $('#f-photo', el).onchange = (e) => { files = [...e.target.files]; $('#ph-l', el).textContent = files.length > 1 ? `${files.length} photos` : files[0]?.name || 'Add photos'; }; },
    onSave: ({ done, ...o }) => {
      tiePattern(o);
      const p = { id: uid(), at: Date.now(), ms: 0, uses: [], photos: [], log: [], ...o, status: 'Finished', doneAt: noon(done || dayOf()), counters: [{ id: uid(), name: UNIT[o.craft], n: 0, goal: 0 }] };
      db.projects.push(p); ui.fin = 'projects'; toast('Added to your finished projects'); if (files.length) addPhotos(p, files).then(render); if (yarn) { go('finished', p.id); pastYarn(p); }
    },
  });
}
// Yarn that went into something you made before. It can be one from the stash, which only changes if you ask for it. It goes straight to the yarn shop.
// Stripes take many colors, so the next one can be added right away. `added` are the ones from this round.
const soFar = (added) => (added.length ? `<div class="sofar"><div class="list">${added.map((u) => `<div class="item"><span class="dot" style="background:${esc(paint(u.past ? u : stashItem(u)) || '#ccc')}"></span><span class="txt"><b>${esc(hued(u.past ? u : stashItem(u)))}</b><span>${esc(amount(u.t, u.past ? u : stashItem(u), u.n))}</span></span></div>`).join('')}</div><button type="button" class="btn sm" id="enough">That was all</button></div>` : '');
// Puts "Save and add another color" under Save. → a function that tells if it was tapped
function another(el, onDone, label = 'Save and add another color') {
  let more = false; const main = $('form [type=submit]', el); main.insertAdjacentHTML('afterend', `<button class="btn ghost block" type="submit" id="more">${I.plus}${label}</button>`);
  main.addEventListener('click', () => { more = false; }); $('#more', el).addEventListener('click', () => { more = true; }); if ($('#enough', el)) $('#enough', el).onclick = onDone; return () => more;
}
const unlink = (u) => { const y = u?.off && db.yarn.find((q) => q.id === u.y); if (y) y.skeins = fine((Number(y.skeins) || 0) + u.off); }; // what it took from the stash goes back
function pastYarn(p, u, added = []) {
  let more = () => false;
  formSheet({
    title: u ? u.name : added.length ? 'Next yarn' : 'Which yarn did you use?', top: soFar(added), value: u && { ...u, n: whole(u, u.n) || (u.grams > 0 ? '' : u.n), g: u.grams > 0 && Math.round(bit(u, u.n) * u.grams * 10) / 10 || '' }, intro: '<p class="muted">Choose from your stash, or search for any other yarn.</p>',
    fields: [
      { key: 'name', label: 'Name', ph: 'Search or type, for example Air', req: true },
      { key: 'n', label: 'Skeins used', type: 'number', half: true }, { key: 'g', label: '+ grams', type: 'number', ph: '0', half: true },
      { key: 'color', label: 'Color', type: 'color', def: '#68b9ad', half: true }, { key: 'grams', label: 'Grams per skein', type: 'number', half: true },
      { key: 'shade', label: 'Color number', ph: '136', half: true }, { key: 'hue', label: 'Color name', ph: 'Dusty rose', half: true },
      { key: 'meters', label: 'Meters per skein', type: 'number', half: true }, { key: 'fiber', label: 'Fiber', ph: '100% wool', half: true },
    ],
    mount: (el, close) => {
      const form = $('form', el), f = form.elements; if (u) form.dataset.old = 1; else if (added.length < 14) more = another(el, () => { close(); openShop(added); }, 'Add another yarn'); else $('#enough', el).onclick = () => { close(); openShop(added); }; form.addEventListener('input', (e) => { e.target.dataset.touched = 1; e.target.classList.remove('filled'); }); let own = u?.y && db.yarn.find((y) => y.id === u.y);
      f.n.closest('.two').insertAdjacentHTML('afterend', '<div class="stack tight" id="rem"><b>Or write what is left</b><div class="two"><label class="field">Full skeins<input name="ln" type="number" min="0" step="any" inputmode="decimal" placeholder="0"></label><label class="field">+ grams<input name="lg" type="number" min="0" step="any" inputmode="decimal" placeholder="0"></label></div><p class="muted" id="rem-s" role="status" hidden></p></div><label class="tick" id="off"><input type="checkbox" name="off" value="1"><span></span></label><input type="hidden" name="y">');
      let have = 0, wrong = ''; const say = (t) => { $('#rem-s', el).textContent = t; $('#rem-s', el).hidden = !t; };
      const link = (y) => { if (own && !y) f.shade.value = f.hue.value = ''; own = y; f.y.value = y ? y.id : ''; have = y ? fine((Number(y.skeins) || 0) + (u?.y === y.id ? u.off || 0 : 0)) : 0; f.ln.value = f.lg.value = ''; wrong = ''; say('');
        $('#rem', el).hidden = !(have > 0); f.ln.closest('label').hidden = !!y && y.grams > 0 && !whole(y, have); f.lg.closest('label').hidden = !(y?.grams > 0); f.lg.closest('label').firstChild.data = f.ln.closest('label').hidden ? 'Grams' : '+ grams';
        $('#off', el).hidden = !(have > 0); if (!(have > 0)) f.off.checked = false; else $('#off span', el).textContent = `Take it off my stash too (${amount('yarn', y, have)} there)`; };
      link(own || null); f.off.checked = !!u?.off; yarnPicker(form, u, link, added.at(-1)?.name);
      // What is left tells what was used, and then the stash follows along.
      form.addEventListener('input', (e) => {
        const t = e.target; if (t === f.n || t === f.g || (t === f.off && !f.off.checked)) { f.ln.value = f.lg.value = ''; wrong = ''; say(''); return; }
        if ((t !== f.ln && t !== f.lg) || !own) return; if (f.ln.value === '' && f.lg.value === '') { f.n.value = f.g.value = ''; wrong = ''; say(''); return; }
        const q = { skeins: 0, grams: own.grams }, used = fine(have - (Number(f.ln.value) || 0) - (own.grams > 0 ? (Number(f.lg.value) || 0) / own.grams : 0));
        wrong = used < -0.004 ? `There is only ${amount('yarn', own, have)} in your stash` : used < 0.004 ? 'That is all of it, so nothing was used' : ''; f.n.value = f.g.value = '';
        if (!wrong) { f.n.value = whole(q, used) || ''; f.g.value = Math.round(bit(q, used) * (own.grams || 0) * 10) / 10 || ''; if (own.grams > 0) f.grams.value = own.grams; else f.n.value = used; f.off.checked = true; }
        say(wrong || `You used ${amount('yarn', q, used)}. Your stash changes to ${used > have - 0.004 ? 'used up' : amount('yarn', own, fine(have - used))}.`);
      });
      const stop = (e, text, k) => { e.preventDefault(); e.stopPropagation(); toast(text); f[k].focus(); };
      el.addEventListener('submit', (e) => { if (wrong) stop(e, wrong, f.ln.closest('label').hidden ? 'lg' : 'ln'); else if (!(Number(f.n.value) + Number(f.g.value) > 0)) stop(e, 'Write how much you used', 'n'); else if (f.g.value > 0 && !(Number(f.grams.value) > 0)) stop(e, 'Write what one full skein weighs', 'grams'); }, true);
    },
    onSave: (o) => {
      o.n = fine(o.n + (o.g ? o.g / o.grams : 0)); delete o.g; delete o.ln; delete o.lg; if (u) delete u.unit; o.taken = o.n;
      unlink(u); const y = db.yarn.find((q) => q.id === o.y), off = y && o.off ? Math.min(o.n, Number(y.skeins) || 0) : 0; if (y) y.skeins = fine(y.skeins - off); o.off = off; if (y) for (const k of ['shade', 'hue']) if (o[k] && !y[k]) y[k] = o[k]; // the name is learned for the stash too
      o.care = y?.care || careForFiber(o.fiber || o.name) || undefined;
      if (u) { Object.assign(u, o); toast('Saved'); return; }
      const x = { t: 'yarn', id: uid(), past: true, ...o }; p.uses.push(x); if (more()) pastYarn(p, undefined, [...added, x]); else openShop([...added, x]);
    },
    onDelete: u && (() => { unlink(u); p.uses = p.uses.filter((x) => x !== u); toast('Removed from the project and the yarn shop'); }),
  });
}
function editCounter(p, c) {
  formSheet({
    title: c ? c.name : 'New counter', value: c,
    fields: [{ key: 'name', label: 'Name', ph: 'Sleeve, pattern repeat…', req: true }, { key: 'n', label: 'Now at', type: 'number', def: 0, half: true }, { key: 'goal', label: 'Goal (optional)', type: 'number', half: true }],
    onSave: (o) => {
      o.n = Math.round(o.n); o.goal = Math.round(o.goal);
      if (!c) p.counters.push({ id: uid(), ...o });
      else { if (o.n !== c.n) p.log = [...p.log.slice(-49), { c: c.id, n: c.n }]; Object.assign(c, o); }
    },
    onDelete: c && p.counters.length > 1 ? () => { p.counters = p.counters.filter((x) => x !== c); p.log = p.log.filter((l) => l.c !== c.id); } : null,
  });
}
function addUse(p, added = []) {
  let more = () => false; const last = added.at(-1) && stashItem(added.at(-1));
  const free = ['yarn', 'mats'].flatMap((t) => db[t].filter((x) => !p.uses.some((u) => u.id === x.id)).map((x) => [`${t}:${x.id}`, `${hued(x)} (${amount(t, x)}${t === 'yarn' && spare(x) < x.skeins - 0.004 ? `, ${spare(x) > 0 ? `${amount(t, x, spare(x))} free` : 'all reserved'}` : ''})`]));
  if (!free.length) { toast(added.length ? 'That was everything in your stash' : 'Add yarn or fabric to your stash first'); return; }
  if (last) free.sort(([a], [b]) => { const same = (k) => stashItem({ t: k.split(':')[0], id: k.split(':')[1] })?.name === last.name; return same(b) - same(a); }); // the next color is often the same yarn
  formSheet({
    title: added.length ? 'Next yarn' : 'Add from stash', top: soFar(added), fields: [{ key: 'ref', label: 'Material', type: 'select', options: free }, { key: 'n', label: 'How much do you expect to use?', type: 'number', def: 1 }],
    mount: (el, close) => { more = another(el, close, 'Add another yarn'); // leftovers are counted in grams here too
      const { ref, n } = $('form', el).elements, label = n.closest('label').firstChild, show = () => { const [t, id] = ref.value.split(':'), x = stashItem({ t, id }), r = t === 'yarn' && x.rest; label.data = r ? 'How many grams do you expect to use?' : 'How much do you expect to use?'; n.value = r ? grams(x) : 1; }; ref.onchange = show; show();
    },
    onSave: (o) => { const [t, id] = o.ref.split(':'), x = stashItem({ t, id }); if (t === 'yarn' && x.rest) o.n = fine(o.n / x.grams); const use = { t, id, n: o.n, name: called(x) }; p.uses.push(use); if (more()) addUse(p, [...added, use]); },
  });
}
function finish(p) {
  stopTimer(p); save();
  sheet(`<h2>All done!</h2><p class="sub">${esc(p.name)}</p><form class="stack">
    <label class="attach" for="f-photo">${I.camera}<span id="ph-l">Add photos of the result</span></label><input type="file" id="f-photo" accept="image/*" multiple hidden>
    <div class="stack tight" id="yarns"></div>
    <button class="btn block" type="submit">Finish project</button></form>`, (el, close) => {
    let files = []; const uses = [...p.uses], box = $('#yarns', el), MOST = 15; let open = false;
    const show = () => { // every + is one more yarn
      const rest = db.yarn.filter((y) => y.skeins > 0 && !uses.some((u) => u.id === y.id)).sort((a, b) => (b.at || 0) - (a.at || 0)), name = (u) => (u.past ? hued(u) : stashItem(u) ? hued(stashItem(u)) : u.name);
      box.innerHTML = `<b>Yarn you used</b>${uses.map((u, i) => `<div class="card item"><span class="dot" style="background:${esc(paint(u.past ? u : stashItem(u) || u) || '#ccc')}"></span><span class="txt"><b>${esc(name(u))}</b><span>${stashItem(u) ? `you have ${esc(amount(u.t, stashItem(u)))}` : 'not in your stash'}</span></span><button type="button" class="x" data-un="${i}" aria-label="Remove ${esc(name(u))}">${I.close}</button></div>`).join('')}
        ${open ? `<div class="found" id="which">${rest.map((y) => `<button type="button" class="own-y" data-add="${y.id}"><span class="dot" style="background:${esc(paint(y))}"></span><span><b>${esc(hued(y))}</b><span>${esc([y.brand, amount('yarn', y)].filter(Boolean).join(' · '))}</span></span></button>`).join('')}</div>` : uses.length >= MOST ? `<p class="muted">${MOST} is the most.</p>` : rest.length ? `<button type="button" class="plus" id="one-more">${I.plus}<span>${uses.length ? 'Add another yarn' : 'Choose yarn'}</span></button>` : `<p class="muted">${uses.length ? 'There is no more yarn in your stash.' : 'Your stash is empty. You can add yarn to the project after it is finished.'}</p>`}`;
      if ($('#one-more', el)) $('#one-more', el).onclick = () => { open = true; show(); $('#which', el).scrollIntoView({ block: 'nearest' }); };
      $$('[data-add]', box).forEach((b) => (b.onclick = () => { const y = db.yarn.find((q) => q.id === b.dataset.add); uses.push({ t: 'yarn', id: y.id, n: 0, name: called(y) }); open = false; show(); }));
      $$('[data-un]', box).forEach((b) => (b.onclick = () => { uses.splice(Number(b.dataset.un), 1); open = false; show(); }));
    }; show();
    $('#f-photo', el).onchange = (e) => { if (e.target.files.length) files = [...e.target.files]; if (files.length) $('#ph-l', el).textContent = files.length > 1 ? `${files.length} photos` : files[0].name; };
    $('form', el).onsubmit = async (e) => { e.preventDefault(); $('[type=submit]', e.target).disabled = true; p.uses = uses; save(); if (files.length) await addPhotos(p, files); close(); if (p.uses.some(stashItem)) whatIsLeft(p); else finished(p); };
  });
}
// used[i] = how much of material i went into the project
function finished(p, used = []) {
  p.uses.forEach((u, i) => { const x = stashItem(u); if (!x) return; const k = META[u.t].amount, have = Number(x[k]) || 0; u.n = used[i] ?? u.n; u.taken = Math.min(u.n, have); x[k] = fine(have - u.taken); if (u.t === 'yarn') { u.color = x.color; u.colors = x.colors; u.meters = x.meters; u.fiber = x.fiber; } });
  p.status = 'Finished'; p.doneAt = Date.now(); save(); ui.fin = 'projects'; go('finished', p.id);
  const fresh = p.uses.filter((u) => u.t === 'yarn' && u.taken > 0 && !u.past); if (fresh.length) openShop(fresh, () => summary(p)); else summary(p);
}
// What is left is easy to weigh, what was used is not. So ask for that, in grams.
function whatIsLeft(p) {
  const list = p.uses.map((u, i) => ({ u, i, x: stashItem(u) })).filter(({ u, x }) => x && x[META[u.t].amount] > 0), yarn = list.some(({ u }) => u.t === 'yarn'); if (!list.length) { finished(p); return; }
  sheet(`<h2>How much do you have left?</h2><p class="sub">${yarn ? 'Count the full skeins and weigh the started one on a kitchen scale. It goes to Scraps, so you can see if there is enough of the color for a scrap yarn project.' : 'Then your stash stays right.'}</p><form class="stack" novalidate>${list.map(({ u, i, x }) => `<div class="left-r"><div class="item"><span class="dot" style="background:${esc(paint(x))}"></span><span class="txt"><b>${esc(hued(x))}</b><span>You had ${esc(u.t === 'yarn' ? inFull(x) : amount(u.t, x))}</span></span></div>
      ${u.t === 'yarn' && !grams(x) ? `<label class="unit"><span>One full skein weighs</span><input name="g${i}" type="number" min="1" step="any" inputmode="decimal" placeholder="50"><span>g</span></label>` : ''}
      <div class="unit">${u.t === 'yarn' && whole(x) ? `<input name="s${i}" type="number" min="0" step="any" inputmode="decimal" placeholder="0" aria-label="${esc(x.name)}: full skeins left"><span>full skeins</span><i></i>` : ''}<input name="u${i}" type="number" min="0" step="any" inputmode="decimal" placeholder="0" aria-label="${esc(x.name)}: left"><span>${u.t === 'yarn' ? 'grams' : esc(META[u.t].unit(x))} left</span><button type="button" class="chip" data-none="${i}">Nothing left</button></div><small data-sum="${i}" role="status"></small></div>`).join('')}
    <button class="btn block" type="submit">Save</button><button class="btn sm ghost block" type="button" id="later">I don't know, use my estimate</button></form>`, (el, close) => {
    const f = $('form', el).elements;
    // → the amount used, or a text that says what is wrong
    const used = ({ u, i, x }) => {
      const have = Number(x[META[u.t].amount]), v = f['u' + i].value, s = f['s' + i]?.value || ''; if (v === '' && s === '') return `Write how much ${x.name} you have left`; if (!Number(v) && !Number(s)) return have;
      const per = u.t === 'yarn' ? Number(x.grams) || Number(f['g' + i]?.value) : 1; if (!per && Number(v)) return `Write what one full skein of ${x.name} weighs`;
      const left = Number(s) + (Number(v) ? v / per : 0); return left < 0 ? 'Write a number above 0' : left > have + 0.0001 ? `You had ${u.t === 'yarn' && per ? `${Math.round(have * per)} g` : amount(u.t, x)} of ${x.name}. Check the number` : fine(have - left);
    };
    const show = () => list.forEach((q) => { const n = used(q), t = $(`[data-sum="${q.i}"]`, el), per = Number(q.x.grams) || Number(f['g' + q.i]?.value); t.textContent = f['u' + q.i].value === '' && !f['s' + q.i]?.value ? '' : typeof n === 'string' ? n : q.u.t === 'yarn' ? `You used ${per ? `${Math.round(n * per)} g` : ''}${q.x.rest ? '' : `${per ? ', ' : ''}${fmt(n)} ${META.yarn.unit(q.x, n)}`}` : `You used ${amount(q.u.t, q.x, n)}`; });
    $('form', el).oninput = show; $$('[data-none]', el).forEach((b) => (b.onclick = () => { const k = b.dataset.none; f['u' + k].value = 0; if (f['s' + k]) f['s' + k].value = 0; show(); }));
    $('#later', el).onclick = () => { close(); finished(p); };
    $('form', el).onsubmit = (e) => {
      e.preventDefault(); const out = []; for (const q of list) { const n = used(q); if (typeof n === 'string') { toast(n); f['u' + q.i].focus(); return; } out[q.i] = n; }
      for (const { i, x } of list) if (Number(f['g' + i]?.value) > 0) x.grams = f['g' + i].value * 1; close(); finished(p, out);
    };
  });
}
function reopen(p) { // materials go back, so they are never deducted twice
  p.uses.forEach((u) => { const x = stashItem(u); if (x && u.taken) x[META[u.t].amount] = fine((Number(x[META[u.t].amount]) || 0) + u.taken); if (!u.past) delete u.taken; });
  p.status = 'In progress'; delete p.doneAt; save(); go('projects', p.id); toast('Project reopened. The materials are back in your stash.');
}
async function summary(p) {
  const css = getComputedStyle(document.documentElement), tint = (v) => css.getPropertyValue(v).trim(), W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); await Promise.all([document.fonts.load('600 60px Fredoka'), document.fonts.load('700 32px Nunito')]).catch(() => {});
  x.fillStyle = tint('--moss'); x.fillRect(0, 0, W, H); x.fillStyle = tint('--card'); x.beginPath(); x.roundRect(40, 40, W - 80, H - 80, 64); x.fill();
  let img = null; try { const last = coverOf(p); if (last) img = await loadImage(await fileGet(last)); } catch { /* no photo */ }
  x.save(); x.beginPath(); x.roundRect(72, 72, W - 144, 748, 44); x.clip();
  if (img) { const s = Math.max((W - 120) / img.width, 760 / img.height), w = img.width * s, h = img.height * s; x.drawImage(img, W / 2 - w / 2, 440 - h / 2, w, h); }
  else { x.fillStyle = tint('--green-soft'); x.fillRect(60, 60, W - 120, 760); x.drawImage(await loadImage('data:image/svg+xml,' + encodeURIComponent(I.yarn.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"'))), W / 2 - 210, 230, 420, 420); }
  x.restore();
  x.fillStyle = tint('--ink'); x.textAlign = 'center';
  let fs = 70; do { x.font = `600 ${fs}px Fredoka, sans-serif`; fs -= 4; } while (x.measureText(p.name).width > W - 140 && fs > 26);
  x.fillText(p.name, W / 2, 930);
  const total = p.counters.reduce((s, k) => s + k.n, 0), used = p.uses.filter((u) => u.taken).map((u) => `${u.t === 'yarn' ? amount('yarn', stashItem(u) || u, u.taken) : `${fmt(u.taken)} ${stashItem(u)?.unit || ''}`} ${u.name}`);
  const stats = [spent(p) >= 60000 && [hours(spent(p)), 'spent'], total && [String(total), (`${UNIT[p.craft].toLowerCase()}s`)], [new Date(p.doneAt || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), 'finished']].filter(Boolean);
  stats.forEach(([a, b], i) => { const cx = W / 2 + (i - (stats.length - 1) / 2) * 310; x.font = '600 46px Fredoka, sans-serif'; x.fillStyle = tint('--ink'); x.fillText(a, cx, 1040); x.font = '700 32px Nunito, sans-serif'; x.fillStyle = tint('--green'); x.fillText(b, cx, 1088); });
  x.font = '700 32px Nunito, sans-serif'; used.slice(0, 3).forEach((t, i) => x.fillText(t.length > 55 ? t.slice(0, 54) + '…' : t, W / 2, 1170 + i * 46));
  sheet(`<h2>Summary</h2><img class="sum" src="${c.toDataURL('image/jpeg', 0.85)}" alt="Summary of ${esc(p.name)}"><button class="btn block" id="share">Share or save the image</button>`, (el) => { $('#share', el).onclick = () => shareCanvas(c, 'summary.jpg'); });
}

// The advice for a garment: what you set yourself, or the strictest of its yarns and fabrics.
function careOf(p) {
  if (hasCare(p.care)) return { care: p.care, own: true, from: [], missing: [] };
  const all = p.uses.map((u) => { const x = stashItem(u); return { name: x?.name || u.name, care: x ? x.care : u.care }; });
  return { care: strictest(all.filter((a) => hasCare(a.care)).map((a) => a.care)), from: all.filter((a) => hasCare(a.care)).map((a) => a.name), missing: all.filter((a) => !hasCare(a.care)).map((a) => a.name) };
}
function editCare(p) {
  formSheet({ title: 'How to wash it', value: { name: p.name, care: careOf(p).care }, fields: [{ key: 'care', type: 'care' }], intro: '<p class="muted">This is for the finished garment and replaces the advice from your yarn.</p>',
    mount: (el) => { $('[data-care-guess]', el).remove(); }, onSave: (o) => { p.care = o.care; }, });
}
function careCard(p) {
  const { care, own, from, missing } = careOf(p);
  if (!hasCare(care)) return `<p class="muted">${p.uses.length ? 'Add washing advice to your yarn in the stash, and it shows up here.' : p.status === 'Finished' ? 'Tap Edit to write down how this one should be washed.' : 'Link your yarn under Materials and its washing advice shows up here.'}</p>`;
  const notes = [own ? 'Set by you.' : `From ${from.join(' and ')}.${from.length > 1 ? ' The most careful advice counts.' : ''}`, missing.length && `No advice for ${missing.join(' and ')} yet.`, care.guess && 'Typical for the fiber, so check your label.'].filter(Boolean).join(' ');
  return `<div class="card care">${Object.keys(CARE).filter((k) => care[k]).map((k) => `<div>${CARE_ICON[k]}<span>${esc(careText(k, care[k]))}</span></div>`).join('')}<p class="muted">${esc(notes)}</p></div>`;
}

const chartOf = (p) => (p.chartImg?.rows ? p.chartImg : p.chart?.rows ? p.chart : null);
function projectPage(p) {
  const pt = db.patterns.find((x) => x.id === p.patternId), done = p.status === 'Finished';
  view.innerHTML = `<div class="page">
    <div class="top"><button class="round" id="back" aria-label="Back">${I.back}</button>${statusPill(p.status)}<button class="round" id="edit" aria-label="Edit">${I.pen}</button></div>
    <div><h1>${esc(p.name)}</h1><p class="sub">${esc([p.craft, p.needles, p.recipient && `for ${p.recipient}`, p.due && !done && `due ${new Date(p.due + 'T00:00').toLocaleDateString('en-GB')}`].filter(Boolean).join(' · '))}</p></div>
    ${done ? `${p.photos.length ? `<div class="shots${p.photos.length > 1 ? ' many' : ''}">${[coverOf(p), ...p.photos.filter((id) => id !== coverOf(p)).reverse()].map((id) => `<button data-ph="${id}" aria-label="View photo"></button>`).join('')}</div>` : ''}
      <label class="${p.photos.length ? 'btn sm ghost block' : 'attach tall'}" for="ph" role="button">${I.camera}<span>${p.photos.length ? 'Add more photos' : 'Add photos of it'}</span></label><input type="file" id="ph" accept="image/*" multiple hidden>
      <button class="btn block" id="sum">View summary</button>` : `<div class="card timer"><div><b id="clock">${clock(spent(p))}</b><span>time spent</span></div><button class="btn sm ${p.started ? 'ghost' : ''}" id="time">${p.started ? 'Pause' : 'Start timer'}</button></div>`}
    ${pt ? `<div class="card item">${thumb(pt, I.book)}<button class="txt" id="pt"><b>${esc(pt.name)}</b><span>${p.guide ? 'You are here' : 'Pattern'}</span></button><button class="btn sm" id="guide">Follow</button></div><button class="card here-card" id="here" hidden></button>` : p.patternName ? `<div class="card item"><span class="dot">${I.book}</span><span class="txt"><b>${esc(p.patternName)}</b><span>Pattern</span></span></div>` : ''}
    ${done ? '' : `<button class="btn sm ghost block" id="chart">${I.ruler}${chartOf(p) ? `Chart: row ${chartOf(p).row} of ${chartOf(p).rows} · repeat ${chartOf(p).rep}` : 'Chart ruler'}</button>`}
    ${done && !p.counters.some((c) => c.n) ? '' : `<div class="head"><h2>Counters</h2><span class="row">${done ? '' : `<button class="btn sm ghost" id="undo">Undo</button><button class="btn sm" id="newc">New</button>`}</span></div>
    ${p.counters.map((c) => `<div class="card cnt"><button class="cnt-h" data-ce="${c.id}"><b>${esc(c.name)}</b><span>${c.goal ? `goal ${c.goal}` : 'edit'}</span></button>
      <div class="counter"><button class="minus" data-c="${c.id}" data-d="-1" aria-label="${esc(c.name)} minus 1" ${done ? 'disabled' : ''}>−</button><b>${c.n}</b><button data-c="${c.id}" data-d="1" aria-label="${esc(c.name)} plus 1" ${done ? 'disabled' : ''}>+</button></div>
      ${c.goal ? `<div class="bar"><i style="width:${Math.min(100, (c.n / c.goal) * 100)}%"></i></div>` : ''}</div>`).join('')}`}
    <div class="head"><h2>Materials</h2>${done ? '<button class="btn sm" id="past">Add yarn</button>' : '<button class="btn sm" id="use">From stash</button>'}</div>
    ${p.uses.length ? `<div class="list">${p.uses.map((u, i) => { const x = stashItem(u); if (u.past) return `<div class="card item"><button class="item grow" data-past="${i}"><span class="dot" style="background:${esc(paint(u))}"></span><span class="txt"><b>${esc(hued(u))}</b><span>used ${esc(amount('yarn', u, u.taken))}</span></span><i class="pen">${I.pen}</i></button></div>`; return `<div class="card item"><span class="dot" style="background:${esc(paint(x) || paint(u) || '#ccc')}"></span><span class="txt"><b>${esc(x ? hued(x) : u.name)}</b><span>${done && !(u.taken ?? u.n) ? 'amount not written' : `${done ? 'used' : p.status === 'Planned' ? 'reserved' : 'using'} ${x ? esc(amount(u.t, x, done ? u.taken ?? u.n : u.n)) : fmt(done ? u.taken ?? u.n : u.n)}`}${x ? ` · ${esc(amount(u.t, x))} in stash` : ' · removed from stash'}</span></span>${done ? '' : `<button class="x" data-ru="${i}" aria-label="Remove">${I.close}</button>`}</div>`; }).join('')}</div>` : `<p class="muted">${esc(p.yarn || (done ? 'Add the yarn you used, and it gets its own place in your yarn shop.' : 'Link yarn or fabric and it comes off your stash when you finish.'))}</p>`}
    <div class="head"><h2>How to wash it</h2><button class="btn sm ghost" id="care">Edit</button></div>${careCard(p)}
    ${done ? '' : `<div class="head"><h2>Photos</h2><label class="btn sm" for="ph">Add photo</label><input type="file" id="ph" accept="image/*" multiple hidden></div>
    <div class="grid3">${p.photos.map((id) => `<button data-ph="${id}" aria-label="View photo"></button>`).join('')}</div>`}
    ${p.notes ? `<h2>Notes</h2><p class="notes">${esc(p.notes)}</p>` : ''}
    ${done ? '<button class="btn ghost block" id="reopen">Reopen project</button>' : '<button class="btn hot block" id="done">I finished it!</button>'}
  </div>`;
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('back', () => go(tab)); on('edit', () => editProject(p));
  on('time', () => { toggleTimer(p); render(); }); on('undo', () => undo(p)); on('newc', () => editCounter(p));
  on('use', () => addUse(p)); on('past', () => pastYarn(p)); $$('[data-past]').forEach((b) => (b.onclick = () => pastYarn(p, p.uses[b.dataset.past]))); on('care', () => editCare(p)); on('done', () => finish(p)); on('sum', () => summary(p)); on('reopen', () => reopen(p));
  on('pt', () => go('patterns', pt.id)); on('guide', () => openGuide(pt, p)); on('chart', () => openChart(p, pt)); on('here', () => openGuide(pt, p));
  if (pt && p.guide && !done) hereCard(pt, p);
  $$('[data-c]').forEach((b) => (b.onclick = () => { count(p, p.counters.find((c) => c.id === b.dataset.c), Number(b.dataset.d)); render(); }));
  if (!done) $$('[data-ce]').forEach((b) => (b.onclick = () => editCounter(p, p.counters.find((c) => c.id === b.dataset.ce))));
  $$('[data-ru]').forEach((b) => (b.onclick = () => { p.uses.splice(Number(b.dataset.ru), 1); save(); render(); }));
  $('#ph').onchange = async (e) => { if (await addPhotos(p, e.target.files)) render(); };
  $$('[data-ph]').forEach(async (b) => {
    const id = b.dataset.ph, src = await fileGet(id).catch(() => null); if (!src) return;
    b.style.backgroundImage = `url(${src})`;
    b.onclick = () => sheet(`<img class="sum" src="${src}" alt="">${p.photos.length > 1 && id !== coverOf(p) ? '<button class="btn sm ghost block" id="cover">Show this one first</button>' : ''}<button class="btn sm danger block" data-del>Delete photo</button>`, (el, close) => {
      if ($('#cover', el)) $('#cover', el).onclick = async () => { p.cover = id; close(); await setThumb(p); render(); };
      confirmTap($('[data-del]', el), async () => { fileDel(id); p.photos = p.photos.filter((x) => x !== id); close(); await setThumb(p); render(); });
    });
  });
}
setInterval(() => { const el = $('#clock'), p = db.projects.find((x) => x.id === ui.open); if (el && p?.started) el.textContent = clock(spent(p)); }, 1000);

/* ---------- patterns ---------- */
// The chart ruler: on the pattern's PDF, or on a photo of the chart.
async function openChart(holder, pt) {
  const key = holder.id + ':chart', img = await fileGet(key).catch(() => null), own = img && (!pt?.pdf || holder.chartImg);
  if (own && holder.chartImg) { openPdf({ id: holder.id, name: 'Chart' }, null, null, { holder, img: key }); return; }
  if (pt?.pdf && holder.chart?.rows) { openPdf(pt, null, null, { holder }); return; }
  sheet(`<h2>Chart ruler</h2><p class="sub">A ruler marks the row you are on. Tap the arrow when a row is done, and Repeat when you start the chart again.</p>${pt?.pdf ? '<button class="btn block" id="c-pdf">Use the chart in the PDF</button><p class="muted">Scroll to the page with the chart, then tap the ruler at the top.</p>' : ''}<label class="btn ${pt?.pdf ? 'ghost' : ''} block" for="c-file" role="button">Use a photo of the chart</label><input type="file" id="c-file" accept="image/*" hidden>`, (el, close) => {
    if ($('#c-pdf', el)) $('#c-pdf', el).onclick = () => { close(); openPdf(pt, null, { steps: [], g: null, holder, plain: true }); };
    $('#c-file', el).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { await filePut(key, await shrink(f, 1800, 0.9)); } catch { toast('The photo could not be opened'); return; } close(); delete holder.chartImg; openPdf({ id: holder.id, name: 'Chart' }, null, null, { holder, img: key }); };
  });
}
// at: the open guide, to show and move your place on the page. ch: { holder, img } opens with the chart ruler on.
async function openPdf(p, buf, at, ch) {
  const holder = ch?.holder || (at && at.holder) || p;
  try { buf = buf || await fileGet(ch?.img || p.id); } catch { buf = null; }
  if (!buf) { toast('The PDF is not on this device'); return; }
  const el = document.createElement('div'); el.className = $('.scrim') ? 'viewer over' : 'viewer'; // a look from a form lies on top of it
  el.innerHTML = `<header><button class="round" data-x aria-label="Close">${I.close}</button><b>${esc(p.name || 'Pattern')}</b><span class="row">${p.id ? `<button class="round" data-rul aria-label="Chart ruler" aria-pressed="false">${I.ruler}</button>` : ''}<button class="round" data-z="-1" aria-label="Zoom out">${I.minus}</button><button class="round" data-z="1" aria-label="Zoom in">${I.plus}</button></span></header><div class="pages"><p class="sub it">Opening the PDF…</p></div>`;
  document.body.append(el); guard();
  const box = $('.pages', el); let zoom = 1, handle = null, rul = null;
  const inView = () => { const m = box.getBoundingClientRect(), y = m.top + m.height / 2; return Number(($$('.pg', box).find((g) => g.getBoundingClientRect().bottom > y) || $('.pg', box)).dataset.n); };
  const toggle = async (on) => {
    if (!on) { rul?.close(); rul = null; } else if (!rul) {
      const { ruler } = await import('./chart.js'), key = ch?.img ? 'chartImg' : 'chart', state = (holder[key] ||= {}); if (state.page) box.children[state.page - 1]?.scrollIntoView();
      const n = state.page || inView(); for (let i = 0; i < 40 && !$(`.pg[data-n="${n}"] canvas, .pg[data-n="${n}"] img`, box); i++) await new Promise((q) => setTimeout(q, 80));
      if (!el.isConnected || rul) return; const c0 = holder.counters?.[0];
      rul = ruler({ el, box, zoom: (v) => { if (v > zoom) { zoom = Math.min(3, v); box.style.setProperty('--z', zoom); } }, state, page: inView, save, toast, I, count: (d) => { if (c0) { count(holder, c0, d); render(); } else navigator.vibrate?.(8); } });
    }
    $('[data-rul]', el)?.setAttribute('aria-pressed', !!rul);
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) { rul?.close(); handle?.close(); el.remove(); if (tab !== 'studio') render(); }
    if ('rul' in b.dataset) toggle(!rul);
    if (b.dataset.z) { zoom = Math.max(1, Math.min(3, zoom + Number(b.dataset.z) * 0.5)); box.style.setProperty('--z', zoom); }
  });
  try {
    if (ch?.img) { const im = await loadImage(buf); im.alt = 'Chart'; box.innerHTML = '<div class="pg" data-n="1"></div>'; box.firstChild.append(im); await toggle(true); return; }
    const { view: show } = await import('./pdf.js');
    box.innerHTML = '';
    const spots = at?.g && p.id && await fileGet(spotKey(p.id)).catch(() => null);
    handle = await show(buf, box, at?.g && ((i) => { if (at.steps[i].head) return; if (at.g.plan[i] === -1) { toast('This row is counted where the pattern says to work it'); return; } at.g.step = i; at.g.row = 0; at.moved(); handle.mark(i); toast('Marked. You are here now'); }), spots ? JSON.parse(spots) : null);
    if (!el.isConnected) { handle.close(); return; }
    if (ch) { await toggle(true); return; }
    if (at?.g) { zoom = 1.5; box.style.setProperty('--z', zoom); await handle.place(at.steps.map((s) => s.t)); toast(await handle.mark(at.g.step, true) ? 'You are here. Tap a line to move the marker' : 'Your place was not found in the PDF. Tap a line to mark it'); }
  } catch { box.innerHTML = '<p class="sub">This PDF could not be opened.</p>'; }
}

const textKey = (id) => id + ':text', spotKey = (id) => id + ':spots';
async function patternText(pt) {
  const t = await fileGet(textKey(pt.id)).catch(() => null); if (t) return t;
  const buf = pt.pdf && await fileGet(pt.id).catch(() => null); if (!buf) return '';
  const s = await (await import('./pdf.js')).text(buf);
  if (s.trim().length > 80) { await filePut(textKey(pt.id), s).catch(() => {}); return s; }
  return '';
}
// Pages that are pictures: read them on the phone, once, and keep the text and where each line is.
async function readScan(id, buf, note) {
  const r = await (await import('./pdf.js')).readPictures(buf, note); if (!r || r.text.replace(/\s/g, '').length < 80) return r && '';
  if (id) { await filePut(textKey(id), r.text); await filePut(spotKey(id), JSON.stringify(r.spots)); } return id ? r.text : r;
}
// The pattern cut into steps. Kept in memory, so the project page can show your place at once.
const read = new Map();
async function patternSteps(pt) {
  const G = await import('./guide.js'), text = await patternText(pt).catch(() => ''), old = read.get(pt.id); if (!text) return null;
  if (old?.text === text && old.own === pt.sizes) return old;
  let sizes = G.parseSizes(pt.sizes); if (!sizes.length) sizes = G.findSizes(text);
  const r = { G, text, own: pt.sizes, sizes, steps: G.splitSteps(text), lang: G.language(text), words: G.ownWords(text), plans: {} }; r.cut = {}; read.set(pt.id, r); return r;
}
// The parts of the pattern for one size. `begin` is the first one where something is made, before that comes yarn, gauge and the like.
function partsFor(r, g) {
  return (r.cut[g.size] ||= (() => { const plan = planFor(r, g.size), l = r.G.partsOf(r.steps, (i) => !!plan[i].skip), first = r.G.firstStep(r.steps); l.begin = Math.max(0, l.findIndex((q) => first < q.to)); return l; })());
}
const partAt = (l, step) => Math.max(0, l.findIndex((q) => step >= q.from && step < q.to));
const partName = (q) => (q.t || 'Pattern') + (q.n > 1 ? ` (${q.k} of ${q.n})` : '');
const partNo = (l, k) => (k < l.begin ? 'Before you start' : `Part ${k - l.begin + 1} of ${l.length - l.begin}`);
const stepsIn = (g, q) => { const out = []; for (let i = q.from; i < q.to; i++) if (g.plan[i] !== -1) out.push(i); return out; };
// Goes to part k. The place in the part you leave is kept. → false when there is none
function turnPart(r, g, k) {
  const l = partsFor(r, g), at = partAt(l, g.step), q = l[k]; if (!q || k === at) return false;
  (g.been ||= {})[l[at].from] = [g.step, g.row || 0]; const own = stepsIn(g, q), was = g.been[q.from]; [g.step, g.row] = was && own.includes(was[0]) ? was : [own[0], 0]; return true;
}
const forSize = (r, t, size) => r.G.pickSize(t, r.sizes.length, size).map((x) => x.t).join('');
const planFor = (r, size) => (r.plans[size] ||= r.G.plan(r.steps, r.sizes, size));
// Puts the saved place in step with how the pattern is read now.
function syncGuide(r, g) {
  if (g.size >= r.sizes.length) g.size = 0; const { steps } = r, same = (i) => steps[i]?.t.startsWith(g.t); let moved = false;
  // g.t is the text of step g.tAt. It only tells that the pattern is read differently now if you have not moved on since it was written.
  const fresh = g.tAt === undefined ? g.of !== steps.length : g.tAt === g.step;
  if (g.t && fresh && !same(g.step)) { let best = -1; steps.forEach((_, i) => { if (same(i) && (best < 0 || Math.abs(i - g.step) < Math.abs(best - g.step))) best = i; }); if (best >= 0) g.step = best; else moved = true; delete g.been; }
  else if (!g.t && g.of && g.of !== steps.length) moved = true;
  const plan = planFor(r, g.size); g.plan = plan.map((x) => (x.note ? -3 : x.rows)); g.step = Math.min(g.step, steps.length - 1); g.of = steps.length;
  let i = g.step; while (g.plan[i] === -1 && i < steps.length - 1) i++; if (g.plan[i] === -1) while (i > 0 && g.plan[i] === -1) i--; if (i !== g.step) { g.step = i; g.row = 0; } g.t = steps[i].t.slice(0, 50); g.tAt = i; return moved;
}
// Your place in words: section, step, row and what this row says.
function placeOf(r, g) {
  const plan = planFor(r, g.size), s = r.steps[g.step]; if (!s) return null;
  const t = forSize(r, s.t, g.size), info = plan[g.step], row = Math.min(g.row || 0, info.rows ? info.rows - 1 : Infinity);
  const at = row + (info.start ? info.start - 1 : 0), nth = info.len ? (at % info.len) + 1 : 0, turns = info.times || (info.len && !info.open ? Math.round(info.rows / info.len) : 0);
  const from = info.from && info.len ? info.from + nth - 1 : 0, n = from || (info.own ? info.from + row : 0), text = n ? r.G.rowText(r.steps, info.own ? g.step + 1 : g.step, n) : '', say = text === s.t ? '' : text; // an own row only when it points to another one
  const l = partsFor(r, g), k = partAt(l, g.step), mine = stepsIn(g, l[k]);
  return { t, info, row, k, part: partName(l[k]), nth: partNo(l, k), no: mine.indexOf(g.step) + 1, of: mine.length,
    rows: info.rows > 1 ? `Row ${row + 1} of ${info.rows} in this step` : info.open ? `Row ${row + 1}. Go on until the measurement is right` : '', turn: info.len > 1 && (turns !== 1 || info.open) ? (info.times && at >= info.len * info.times ? `All ${info.times} done` : `Repeat ${Math.floor(at / info.len) + 1}${turns ? ` of ${turns}` : ''}${info.from ? '' : ` · row ${nth} of ${info.len}`}`) : '', now: say && `${forSize(r, say, g.size)}` };
}
async function hereCard(pt, p) {
  const r = await patternSteps(pt), el = $('#here'); if (r && p.guide) syncGuide(r, p.guide); const w = r && el && placeOf(r, p.guide); if (!w || ui.open !== p.id) return;
  el.innerHTML = `<b>${esc([w.part, w.nth, `step ${w.no} of ${w.of}`].filter(Boolean).join(' · '))}</b><span class="here-t">${esc(w.t)}</span>${w.rows || w.turn ? `<span class="muted">${esc([w.rows, w.turn].filter(Boolean).join(' · '))}</span>${w.info.rows ? `<span class="bar"><i style="width:${(w.row / w.info.rows) * 100}%"></i></span>` : ''}` : ''}${w.now ? `<span class="here-t"><b>Now:</b> ${esc(w.now)}</span>` : ''}`; el.hidden = false;
}

// The guide: one step at a time, with the numbers for your size and abbreviations explained.
async function openGuide(pt, project) {
  const holder = project || pt; let r = await patternSteps(pt), G = r?.G, text = r?.text || '';
  const el = document.createElement('div'); el.className = 'viewer guide'; document.body.append(el); guard();
  const close = () => { el.remove(); render(); };
  const head = `<header><button class="round" data-x aria-label="Close">${I.close}</button><b>${esc(pt.name)}</b>${pt.pdf ? '<button class="btn sm" data-pdf>PDF</button>' : ''}</header>`;
  const paste = () => {
    el.innerHTML = `${head}<div class="pages pad"><h2>Paste the pattern</h2><p class="muted">${pt.pdf ? 'No text found in the PDF. It is probably scanned or made of images. Paste the text here to use the guide.' : 'This pattern has no PDF. Paste or type the text here.'}</p><textarea id="g-text" rows="14">${esc(text)}</textarea><button class="btn block" data-save>Make guide</button></div>`;
  };
  let steps, lang, sizes, g;
  if (!text) { const buf = pt.pdf && await fileGet(pt.id).catch(() => null); if (!buf) paste(); else scan(buf); }
  async function scan(buf) { // the pages are pictures
    el.innerHTML = `${head}<div class="pages pad"><h2>Reading the pages</h2><p class="muted">This PDF is made of pictures, so your phone reads the letters. It takes a little while, and only the first time. Nothing is sent anywhere.</p><p id="g-read" role="status"></p><div class="bar"><i style="width:0"></i></div><button class="link" data-edit>Paste the text instead</button></div>`;
    let ok = ''; try { ok = await readScan(pt.id, buf, (n, of) => { const s = $('#g-read', el); if (!s) return false; s.textContent = `Page ${n} of ${of}`; $('.pages .bar i', el).style.width = `${((n - 1) / of) * 100}%`; }); } catch { /* offered to paste below */ }
    if (!$('#g-read', el)) return; if (ok) { text = ok; start(); } else paste();
  }
  const start = async () => {
    r = await patternSteps(pt); if (!r) { paste(); return; } ({ G, steps, lang, sizes } = r);
    g = holder.guide ||= { step: G.firstStep(steps), row: 0, size: 0 };
    if (syncGuide(r, g)) toast('The guide reads this pattern better now. Check that your place is right');
    save(); paint(true);
  };
  const paint = (jump) => {
    g.t = steps[g.step].t.slice(0, 50); g.tAt = g.step; const plan = planFor(r, g.size), c = project?.counters[0], w = placeOf(r, g), parts = partsFor(r, g), q = parts[w.k], next = parts[w.k + 1], last = parts[w.k - 1], part = (t) => G.pickSize(t, sizes.length, g.size).map((x) => (x.hit ? `<mark>${esc(x.t)}</mark>` : esc(x.t))).join('');
    const top = $('.pages', el)?.scrollTop || 0;
    el.innerHTML = `${head}<div class="g-bar"><div class="g-part"><button class="round" data-part="-1" aria-label="${last ? `Back to ${esc(partName(last))}` : 'This is the first part'}" ${last ? '' : 'disabled'}>${I.back}</button><label class="g-where"><b>${esc(w.part)}${parts.length > 1 ? ' ▾' : ''}</b><span>${esc(w.nth)} · step ${w.no} of ${w.of}</span>${parts.length > 1 ? `<select data-jump aria-label="Go to a part">${parts.map((x, i) => `<option value="${i}"${i === w.k ? ' selected' : ''}>${i >= parts.begin && i < w.k ? '✓ ' : ''}${esc(partName(x))}</option>`).join('')}</select>` : ''}</label><button class="round go" data-part="1" aria-label="${next ? `Next part: ${esc(partName(next))}` : 'This is the last part'}" ${next ? '' : 'disabled'}>${I.back}</button></div><div class="bar"><i style="width:${(w.no / w.of) * 100}%"></i></div>
      ${sizes.length ? `<div class="scroller">${sizes.map((s, i) => `<button class="chip ${i === g.size ? 'on' : ''}" data-size="${i}">${esc(s)}</button>`).join('')}</div>` : G.ONE_SIZE.test(text) || (pt.craft || 'Knitting') !== 'Knitting' ? '' : '<button class="link" data-sizes>No sizes found. Add them yourself</button>'}</div>
      <div class="pages pad">${steps.slice(q.from, q.to).map((s, n) => {
        const i = q.from + n; if (s.head) return `<h3 class="g-head">${esc(s.t)}</h3>`;
        const skip = plan[i].skip; if (skip) return `<div class="step off"><p>${part(s.t)}</p><small>${skip === 'ref' ? 'Counted where the pattern says to work this row' : `Not for size ${esc(sizes[g.size] || '')}`}</small></div>`;
        const cur = i === g.step, body = part(s.t), ex = cur ? G.explain(s.t + (w.now ? ' ' + w.now : ''), pt.craft || 'Knitting', lang, r.words) : [];
        return `<div class="step ${cur ? 'cur' : i < g.step ? 'past' : ''}" data-i="${i}" role="button" tabindex="0"><p>${body}</p>${cur && (w.rows || w.turn) ? `<div class="g-rows"><b>${esc(w.rows)}</b>${w.turn ? `<span>${esc(w.turn)}</span>` : ''}${w.info.rows ? `<span class="bar"><i style="width:${(w.row / w.info.rows) * 100}%"></i></span>` : ''}${w.now ? `<p>Now: ${esc(w.now)}</p>` : ''}</div>` : ''}${cur && body.includes('<mark>') ? `<small>In the pattern: ${esc(s.t)}</small>` : ''}${ex.length ? `<dl>${ex.map((x) => `<dt>${esc(x.term)}</dt><dd>${esc(x.say)}</dd>`).join('')}</dl>` : ''}</div>`;
      }).join('')}${next ? `<button class="btn block g-next" data-part="1">Next: ${esc(partName(next))} <i>${I.back}</i></button>` : '<p class="g-end"><b>This is the last part.</b></p>'}<button class="link" data-edit>Edit the text</button><p class="muted">The guide is read automatically and can be wrong. Check the original when in doubt.</p></div>
      <footer><button class="btn sm ghost" data-go-step="-1">Back</button>${c && project.log?.length ? `<button class="btn sm ghost" data-undo aria-label="Undo the last row">Undo</button>` : ''}${plan[g.step].note ? '<button class="btn sm grow" data-go-step="1">Done, next step</button>' : `<button class="btn sm grow" data-row>${c ? `${esc(c.name)} ${c.n}` : `Row ${w.row}`} <b>+1</b></button><button class="btn sm ghost" data-go-step="1">Next</button>`}</footer>`;
    if (jump) { if (w.no === 1) $('.pages', el).scrollTop = 0; else $('.step.cur', el)?.scrollIntoView({ block: 'center' }); } else $('.pages', el).scrollTop = top;
  };
  el.addEventListener('change', (e) => { if ('jump' in e.target.dataset && e.target.value) { if (turnPart(r, g, Number(e.target.value))) { save(); paint(true); } } });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.i) e.target.click(); });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button, .step'); if (!b) return; const d = b.dataset;
    if ('x' in d) close();
    else if ('pdf' in d) openPdf(pt, null, g && { steps, g, holder, moved: () => { save(); paint(true); } });
    else if ('save' in d) { text = $('#g-text', el).value.trim(); if (text.length < 10) { toast('That text is too short'); return; } await filePut(textKey(pt.id), text).catch(() => toast('The text could not be saved')); start(); }
    else if ('edit' in d) paste();
    else if ('sizes' in d) formSheet({ title: 'Sizes', fields: [{ key: 'sizes', label: 'In the same order as in the pattern', ph: 'S, M, L, XL' }], onSave: (o) => { pt.sizes = o.sizes; start(); } });
    else if (d.size) { g.size = Number(d.size); syncGuide(r, g); save(); paint(); }
    else if ('row' in d) { const was = g.step; if (project) count(project, project.counters[0], 1); else { moveGuide(g, 1); save(); } paint(g.step !== was); if (g.step !== was) toast('Step done. Here is the next one'); }
    else if ('undo' in d) { const l = project.log.pop(), k = l && project.counters.find((x) => x.id === l.c); if (k) { k.n = l.n; if (l.g) [g.step, g.row] = l.g; save(); paint(true); } }
    else if (d.part) { if (turnPart(r, g, partAt(partsFor(r, g), g.step) + Number(d.part))) { save(); paint(true); } }
    else if (d.goStep) { let i = g.step + Number(d.goStep); while (g.plan[i] === -1) i += Number(d.goStep); if (steps[i]) { g.step = i; g.row = 0; save(); paint(true); } else if (d.goStep > 0) toast('That was the last step!'); }
    else if (d.i) { if (g.step !== Number(d.i)) { g.step = Number(d.i); g.row = 0; } save(); paint(); }
  });
  if (text) start();
}

const LEVELS = [['Unspecified', '#9a9a9a'], ['Beginner', '#7cc4ee'], ['Easy', '#8ddc8a'], ['Intermediate', '#f5d21f'], ['Advanced', '#f5a623'], ['Expert', '#ef5b45']];
const CATEGORIES = ['Sweater', 'Cardigan', 'Top', 'Dress', 'Skirt', 'Trousers', 'Hat', 'Socks', 'Scarf or shawl', 'Mittens', 'Blanket', 'Bag', 'Toy', 'Home', 'Picture', 'Other'];
function editPattern(p) {
  const v = p || { craft: 'Knitting', kind: 'Other', level: 'Unspecified' };
  let pdf, savedAs, craftSet = !!p; // pdf: undefined = unchanged, null = removed, object = new
  const radios = (name, opts, cur) => `<div class="rchips">${opts.map(([o, dot]) => `<label class="rchip"><input type="radio" name="${name}" value="${o}" ${o === (cur || opts[0][0]) ? 'checked' : ''}><span>${dot ? `<i style="background:${dot}"></i>` : ''}${o}</span></label>`).join('')}</div>`;
  const text = (key, label, ph, area) => `<label class="field">${label}${area ? `<textarea id="f-${key}" name="${key}" rows="2" placeholder="${esc(ph)}">${esc(v[key] || '')}</textarea>` : `<input id="f-${key}" name="${key}" value="${esc(v[key] || '')}" placeholder="${esc(ph)}" autocomplete="off">`}</label>`;
  const num = (key, label, ph) => `<label class="field">${label}<input id="f-${key}" name="${key}" type="number" min="0" step="any" inputmode="decimal" value="${v[key] || ''}" placeholder="${ph}"></label>`;
  sheet(`<h2>${p ? 'Edit pattern' : 'New pattern'}</h2><form class="stack">
    <div class="field">Pattern PDF
      <label class="attach" for="f-pdf"><svg viewBox="0 0 24 24"><path d="M6 3h8l5 5v13H6zM14 3v5h5"/></svg><span id="pdf-label"></span></label>
      <input type="file" id="f-pdf" accept="application/pdf,.pdf" ${p ? '' : 'multiple '}hidden>
      <p class="muted">The app reads the PDF and fills in what it finds. Check it before you save.</p>
      <p class="muted" id="pdf-read" role="status" hidden></p><div class="row" id="pdf-actions"></div></div>
    ${text('name', 'Name *', 'e.g., Cozy cable sweater').replace('<input', '<input required')}
    ${text('designer', 'Designer', 'Who made it?')}
    <div class="field">Craft${radios('craft', CRAFTS.map((c) => [c]), v.craft)}</div>
    <label class="field">Category<select id="f-kind" name="kind">${(CATEGORIES.includes(v.kind) ? CATEGORIES : [v.kind, ...CATEGORIES]).map((o) => `<option value="${esc(o)}"${o === v.kind ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>
    <div class="field">Difficulty${radios('level', LEVELS, v.level)}</div>
    ${text('sizes', 'Sizes', 'e.g., XS, S, M, L, XL')}
    <p class="muted">Enter the amount for your size to see if your stash covers it:</p>
    <div class="two"><label class="field">Yarn weight<select id="f-weight" name="weight"><option value="">Any</option>${WEIGHTS.map((o) => `<option${o === v.weight ? ' selected' : ''}>${o}</option>`).join('')}</select></label>${num('meters', 'Meters of yarn', '1000')}</div>
    ${num('fabric', 'Meters of fabric (sewing)', '1.5')}
    ${text('gauge', 'Gauge', 'e.g., 20 sts x 28 rows = 10 cm')}
    ${text('tools', 'Tools', 'Needles, hooks, markers…')}
    ${text('yarn', 'Yarn and materials', 'The yarn the pattern suggests', true)}
    ${text('notes', 'Notes', 'Description or your own notes', true)}
    <label class="field">Link<input id="f-link" name="link" type="url" value="${esc(v.link || '')}" placeholder="https://…" autocomplete="off"></label>
    <button class="btn block" type="submit">Save</button>
    ${p ? '<button class="btn sm danger block" type="button" data-del>Delete</button>' : ''}</form>`, (el, close) => {
    const paint = () => {
      const cur = pdf === undefined ? p?.pdf : pdf;
      $('#pdf-label', el).textContent = cur ? `${cur.name} · ${cur.pages} ${cur.pages === 1 ? 'page' : 'pages'}` : 'Attach PDF';
      $('#pdf-actions', el).innerHTML = cur ? '<button class="btn sm grow" type="button" data-open>Open</button><button class="btn sm ghost grow" type="button" data-rm>Remove</button>' : '';
    };
    paint();
    $$('[name=craft]', el).forEach((i) => (i.onchange = () => { craftSet = true; }));
    $('#f-pdf', el).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return; if (e.target.files.length > 1) { const all = [...e.target.files]; close(); addMany(all); return; }
      if (f.size > 60e6) { toast('That PDF is over 60 MB, which is too big'); return; }
      $('#pdf-label', el).textContent = 'Reading the PDF…';
      try {
        const buf = await f.arrayBuffer(), P = await import('./pdf.js'), info = await P.cover(buf), G = await import('./guide.js');
        const txt = await P.text(buf).catch(() => '');
        pdf = { buf, name: f.name, pages: info.pages, thumb: info.thumb, text: txt.trim().length > 80 ? txt : '' };
        const fill = (k, val) => { const i = $('#f-' + k, el); if (val && !i.value.trim()) { i.value = val; return 1; } return 0; };
        fill('name', pdfName(info, f));
        const use = (t) => {
          const found = G.details(t), c = found.craft && $(`[name=craft][value=${found.craft}]`, el); if (c && !craftSet) c.checked = true;
          const n = fill('sizes', found.sizes.join(', ')) + fill('gauge', found.gauge) + fill('tools', found.tools) + fill('weight', found.weight); toast(n ? `Filled in ${n} fields from the PDF` : 'PDF added');
        };
        if (pdf.text) use(txt);
        else { // the pages are pictures: read them while the form is being filled in
          const mine = pdf; paint(); const s = $('#pdf-read', el); s.hidden = false;
          readScan(null, buf, (n, of) => { if (pdf !== mine) return false; s.textContent = `The pages are pictures. Reading page ${n} of ${of}…`; }).then(async (r) => {
            if (!r || pdf !== mine) return; mine.text = r.text; mine.spots = r.spots;
            if (savedAs) { const rec = db.patterns.find((x) => x.id === savedAs); if (!rec) return; await filePut(textKey(savedAs), r.text); await filePut(spotKey(savedAs), JSON.stringify(r.spots));
              const { details } = await import('./guide.js'), found = details(r.text); if (found.craft && !craftSet) rec.craft = found.craft; rec.sizes ||= found.sizes.join(', '); for (const k of ['gauge', 'tools', 'weight']) rec[k] ||= found[k]; save(); if (tab === 'patterns' && !$('.viewer')) render(); toast(`${rec.name} is read and ready to follow`); } else use(r.text);
          }).catch(() => { if (!savedAs) toast('The pages could not be read. You can paste the text later'); }).finally(() => { s.hidden = true; });
        }
      } catch { toast('That file could not be read as a PDF'); }
      e.target.value = ''; paint();
    };
    el.addEventListener('click', (e) => {
      if ('rm' in e.target.dataset) { pdf = null; paint(); }
      if ('open' in e.target.dataset) openPdf({ id: p?.id, name: $('#f-name', el).value }, pdf?.buf);
    });
    $('form', el).addEventListener('submit', async (e) => {
      e.preventDefault();
      const o = Object.fromEntries(new FormData(e.target)), rec = p || { id: uid(), at: Date.now() };
      o.meters = Number(o.meters) || 0; o.fabric = Number(o.fabric) || 0;
      try {
        if (pdf) { await filePut(rec.id, pdf.buf); await (pdf.text ? filePut(textKey(rec.id), pdf.text) : fileDel(textKey(rec.id))); await (pdf.spots ? filePut(spotKey(rec.id), JSON.stringify(pdf.spots)) : fileDel(spotKey(rec.id))); savedAs = rec.id; rec.pdf = { name: pdf.name, pages: pdf.pages }; rec.thumb = pdf.thumb; navigator.storage?.persist?.(); }
        if (pdf === null) { await fileDel(rec.id); await fileDel(textKey(rec.id)); await fileDel(spotKey(rec.id)); delete rec.pdf; delete rec.thumb; }
      } catch { toast('The PDF could not be saved. Your phone may be full.'); return; }
      if (pdf !== undefined) [rec, ...db.projects.filter((x) => x.patternId === rec.id)].forEach((x) => { delete x.guide; delete x.chart; }); // new text, new steps
      Object.assign(rec, o);
      if (!p) db.patterns.push(rec);
      close(); save(); go('patterns', rec.id); toast('Pattern saved');
    });
    confirmTap($('[data-del]', el), () => { fileDel(p.id); fileDel(textKey(p.id)); fileDel(spotKey(p.id)); fileDel(p.id + ':chart'); db.patterns = db.patterns.filter((x) => x !== p); close(); save(); go('patterns'); });
  });
}
// One shelf per craft, so knitting and crochet patterns are kept apart. A single craft needs no heading.
function shelves(list) {
  const by = CRAFTS.map((c) => [c, list.filter((p) => (p.craft || 'Knitting') === c)]).filter(([, l]) => l.length); return by.length > 1 ? by : [['', list]];
}
/* ---------- many PDFs at once ---------- */
const pdfName = (info, f) => (/[0-9a-f]{8}-[0-9a-f]{4}|^untitled|^microsoft word/i.test(info.title) ? '' : info.title) || f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
// What the text of a pattern says about itself, without writing over what is there.
function learn(rec, found) { if (found.craft) rec.craft = found.craft; rec.sizes ||= found.sizes.join(', '); for (const k of ['gauge', 'tools', 'weight']) rec[k] ||= found[k]; }
let adding = false;
// Every PDF becomes a pattern of its own, without a form. One at a time, so the phone keeps up. It goes on if the window is closed.
async function addMany(files) {
  if (adding) { toast('Still adding the last ones'); return; } adding = true;
  const jobs = files.map((f) => ({ f, name: f.name.replace(/\.pdf$/i, ''), say: 'Waiting…' })), scans = []; let el, over = false;
  const added = () => jobs.filter((j) => j.ok).length, many = (n) => `${n} ${n === 1 ? 'pattern' : 'patterns'}`;
  const paint = () => { if (!el?.isConnected) return; $('h2', el).textContent = over ? `${many(added())} added` : `Adding ${many(jobs.length)}`; $('#many-d', el).textContent = over ? 'Done' : 'Hide this';
    $$('[data-j]', el).forEach((b, i) => { const j = jobs[i]; b.disabled = !j.rec; $('b', b).textContent = j.rec?.name || j.name; $('.txt span', b).textContent = j.say; if (j.rec?.thumb && !$('img', b)) $('.cover', b).innerHTML = `<img src="${j.rec.thumb}" alt="">`; }); };
  const close = sheet(`<h2></h2><p class="muted">Name, craft, sizes and gauge are read from each PDF. Tap one to look at it.</p><div class="list" role="status">${jobs.map((_, i) => `<button class="card item" data-j="${i}" disabled><span class="cover">${I.book}</span><span class="txt"><b></b><span></span></span></button>`).join('')}</div><button class="btn block" id="many-d"></button>`, (box) => { el = box; });
  $('#many-d', el).onclick = close; $$('[data-j]', el).forEach((b, i) => (b.onclick = () => { close(); ui.pat = 'mine'; go('patterns', jobs[i].rec.id); })); paint();
  try {
    const P = await import('./pdf.js'), G = await import('./guide.js');
    for (const j of jobs) {
      j.say = 'Reading…'; paint(); let info, buf;
      if (j.f.size > 60e6) { j.say = 'Over 60 MB, which is too big'; continue; }
      try { buf = await j.f.arrayBuffer(); info = await P.cover(buf); } catch { j.say = 'Could not be read as a PDF'; continue; }
      const same = db.patterns.find((p) => p.pdf?.name === j.f.name && p.pdf.pages === info.pages); if (same) { j.rec = same; j.say = 'You have this already'; continue; }
      const txt = await P.text(buf).catch(() => ''), rec = { id: uid(), at: Date.now(), name: pdfName(info, j.f), designer: '', craft: 'Knitting', kind: 'Other', level: 'Unspecified', pdf: { name: j.f.name, pages: info.pages }, thumb: info.thumb };
      const good = txt.trim().length > 80; if (good) learn(rec, G.details(txt));
      try { await filePut(rec.id, buf); if (good) await filePut(textKey(rec.id), txt); } catch { fileDel(rec.id).catch(() => {}); j.say = 'Could not be saved. Your phone may be full.'; continue; }
      db.patterns.push(rec); save(); j.rec = rec; j.ok = true; j.say = [rec.craft, `${info.pages} ${info.pages === 1 ? 'page' : 'pages'}`].join(' · '); if (!good) { scans.push(j); j.say += ' · pictures, read in a moment'; } paint();
    }
    navigator.storage?.persist?.(); over = true; paint(); if (tab === 'patterns' && !ui.open && !$('.viewer')) render(); if (!el.isConnected) toast(`${many(added())} added`);
    for (const j of scans) { // pages that are pictures take longer
      const { rec } = j, here = () => db.patterns.includes(rec);
      const t = await readScan(rec.id, await fileGet(rec.id), (n, of) => { if (!here()) return false; j.say = `Reading page ${n} of ${of}…`; paint(); }).catch(() => '');
      if (!here()) { fileDel(textKey(rec.id)).catch(() => {}); fileDel(spotKey(rec.id)).catch(() => {}); continue; } if (t) { learn(rec, G.details(t)); save(); } j.say = t ? `${rec.craft} · ready to follow` : 'The pages could not be read, but you can open the PDF'; paint();
    }
  } catch { toast('The PDF reader could not start. Check your connection the first time you use it.'); close(); } finally { adding = false; }
}
/* ---------- find patterns ---------- */
// The app opens the search of the site. The pattern stays with its designer: only the link, the name and the designer are saved here.
const webLink = (s) => { try { const u = new URL(String(s || '').trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
const nameOf = (link) => { try { const t = decodeURIComponent(new URL(link).pathname.split('/').filter(Boolean).at(-1) || '').replace(/\.\w+$/, '').replace(/-\d+$/, ''); return /[a-z]{3}/i.test(t) && /[-_]/.test(t) || /\/library\//.test(link) ? t.replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase()) : ''; } catch { return ''; } };
const SITES = [
  ['Ravelry', 'The biggest collection. You need a free account.', (q) => { const o = new URLSearchParams(); if (/knit|crochet/i.test(q.craft)) o.set('craft', q.craft.toLowerCase()); if (q.free) o.set('availability', 'free'); if (q.weight) o.set('weight', q.weight.toLowerCase()); if (q.text) o.set('query', q.text); o.set('sort', 'best'); return 'https://www.ravelry.com/patterns/search#' + o; }],
  ['DROPS Design', 'Free patterns for DROPS yarn.', (q) => web(q, 'site:garnstudio.com')],
  ['The whole web', 'Every shop and blog, through Google.', (q) => web(q)],
];
const web = (q, site = '') => 'https://www.google.com/search?' + new URLSearchParams({ q: [q.free && !site && 'free', q.craft.toLowerCase(), q.text, q.weight, 'pattern', site].filter(Boolean).join(' ') });
function findPage() {
  const q = ui.find ||= { text: '', craft: 'Knitting', weight: '', free: true }, ready = db.yarn.filter((y) => spare(y) > 0 && y.weight);
  view.innerHTML = `<div class="page"><div class="head"><h1>Patterns</h1><button class="round" id="add" aria-label="New pattern">${I.plus}</button></div>${patternTabs('find')}
    <form class="card stack" id="find"><label class="field">What do you want to make?<input name="text" type="search" value="${esc(q.text)}" placeholder="Sweater, hat, baby blanket…" autocomplete="off"></label>
      <div class="rchips">${CRAFTS.slice(0, 4).map((c) => `<label class="rchip"><input type="radio" name="craft" value="${c}" ${c === q.craft ? 'checked' : ''}><span>${c}</span></label>`).join('')}</div>
      <label class="field">Yarn weight<select name="weight"><option value="">Any</option>${WEIGHTS.map((w) => `<option${w === q.weight ? ' selected' : ''}>${w}</option>`).join('')}</select></label>
      ${ready.length ? `<label class="field">Or start from a yarn you have<select name="from"><option value="">Choose yarn</option>${ready.map((y) => `<option value="${y.id}"${y.id === q.from ? ' selected' : ''}>${esc(hued(y))} (${esc(amountOf(y, spare(y)))})</option>`).join('')}</select></label>` : ''}
      <label class="tick"><input type="checkbox" name="free" ${q.free ? 'checked' : ''}><span>Only free patterns</span></label></form>
    <h2>Search on</h2><div class="list">${SITES.map(([n, t], i) => `<a class="card item" data-site="${i}" target="_blank" rel="noopener"><span class="txt"><b>${n}</b><span class="wrap">${t}</span></span><span class="pill">Search ›</span></a>`).join('')}</div>
    <div class="card promo"><div class="grow"><h3>Found one you like?</h3><p>Copy the link to the pattern and save it here. You can add the PDF too, it stays on your phone.</p><button class="btn sm" id="save-link">Save a pattern</button></div></div></div>`;
  const form = $('#find'), f = form.elements, aim = () => { q.text = f.text.value.trim(); q.craft = f.craft.value; q.weight = f.weight.value; q.free = f.free.checked; $$('[data-site]').forEach((a) => (a.href = SITES[a.dataset.site][2](q))); };
  form.oninput = form.onchange = (e) => { if (e.target === f.from) { q.from = f.from.value; f.weight.value = db.yarn.find((y) => y.id === q.from)?.weight || ''; } else if (e.target === f.weight && f.from) { f.from.value = q.from = ''; } aim(); };
  form.onsubmit = (e) => { e.preventDefault(); document.activeElement.blur(); }; aim();
  $('#add').onclick = () => editPattern(); $('#save-link').onclick = () => saveLink(q.craft); bindTabs();
}
const patternTabs = (on) => `<div class="seg wide">${[['mine', 'My patterns'], ['find', 'Find patterns']].map(([k, l]) => `<button data-pt="${k}" class="${k === on ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const bindTabs = () => $$('[data-pt]').forEach((b) => (b.onclick = () => { ui.pat = b.dataset.pt; ui.q = ''; view.scrollTop = 0; render(); }));
function saveLink(craft) {
  formSheet({
    title: 'Save a pattern', fields: [{ key: 'link', label: 'Link', type: 'url', ph: 'https://www.ravelry.com/patterns/…', req: true }, { key: 'name', label: 'Name', ph: 'Filled in from the link if it can', req: true }, { key: 'designer', label: 'Designer', ph: 'Who made it?' }, { key: 'craft', label: 'Craft', type: 'select', options: CRAFTS, def: craft }],
    mount: (el) => { const { link, name } = $('form', el).elements; name.oninput = () => { name.dataset.mine = name.value ? 1 : ''; }; link.oninput = () => { if (!name.dataset.mine) name.value = nameOf(link.value); }; },
    onSave: (o) => {
      o.link = webLink(o.link) || o.link; const old = db.patterns.find((p) => p.link === o.link); if (old) { go('patterns', old.id); toast('You have this pattern already'); return; }
      const p = { id: uid(), at: Date.now(), ...o, kind: 'Other', level: 'Unspecified' }; db.patterns.push(p); ui.pat = 'mine'; go('patterns', p.id); toast('Pattern saved');
    },
  });
}
function patternPage(p) {
  const m = match(p), rows = [['Sizes', p.sizes], ['Yarn weight', p.weight], ['Yarn needed', p.meters && `${fmt(p.meters)} m`], ['Fabric', p.fabric && `${fmt(p.fabric)} m`], ['Gauge', p.gauge], ['Tools', p.tools], ['Materials', p.yarn], ['Notes', p.notes]].filter(([, v]) => v);
  const link = webLink(p.link);
  view.innerHTML = `<div class="page">
    <div class="top"><button class="round" id="back" aria-label="Back">${I.back}</button><span class="pill idle">${esc(p.craft || 'Knitting')}</span><button class="round" id="edit" aria-label="Edit">${I.pen}</button></div>
    ${p.thumb ? `<img class="bigcover" src="${p.thumb}" alt="">` : ''}
    <div><h1>${esc(p.name)}</h1><p class="sub">${esc([p.designer, p.kind, p.level !== 'Unspecified' && p.level].filter(Boolean).join(' · '))}</p></div>
    <div class="card fit ${m ? (m.ok ? 'yes' : 'nope') : ''}">${m ? `<b>${m.ok ? 'You can make this now' : 'Not enough in your stash'}</b><span>${esc(m.text)}.</span>` : '<b>Does your stash cover it?</b><span>Edit the pattern and enter meters of yarn or fabric, and the app will check.</span>'}</div>
    ${db.yarn.some((y) => grams(y)) ? `<div class="card scrap"><b>Do I have enough of the color?</b><label class="unit"><input id="need" type="number" min="0" step="any" inputmode="decimal" value="${esc(p.need || '')}" placeholder="30"><span>grams needed of one color</span></label><div class="list" id="need-l"></div></div>` : ''}
    <div class="card keep"><b>${p.holds ? 'Reserved yarn' : 'Know which yarn you will use?'}</b>${p.holds ? `<div class="list">${p.holds.map((h) => { const y = db.yarn.find((x) => x.id === h.id); return y ? `<div class="item"><span class="dot" style="background:${esc(paint(y))}"></span><span class="txt"><b>${esc(hued(y))}</b><span>${esc(amountOf(y, heldBy(y).find((q) => q.of === p)?.n || 0))}${y.meters ? ` · ${fmt(Math.round(h.n * y.meters))} m` : ''}</span></span><button class="x" data-free="${y.id}" aria-label="Release">${I.close}</button></div>` : ''; }).join('')}</div>` : '<span>Reserve it, so you do not use it for something else.</span>'}<button class="btn sm ghost" id="keep">${p.holds ? 'Reserve more' : 'Reserve yarn'}</button></div>
    <button class="btn hot block" id="start">Start project</button>
    <div class="two"><button class="btn sm" id="guide">Open guide</button><button class="btn sm ghost" id="queue">${p.queue ? 'In queue ✓' : 'Want to make'}</button></div>
    <div class="two">${p.pdf ? '<button class="btn sm ghost" id="pdf">View PDF</button>' : link ? '<button class="btn sm ghost" id="add-pdf">Add the PDF</button>' : ''}<button class="btn sm ghost" id="chart">${I.ruler}${chartOf(p) ? `Chart: row ${chartOf(p).row} of ${chartOf(p).rows} · repeat ${chartOf(p).rep}` : 'Chart ruler'}</button></div>
    ${rows.length ? `<dl class="card facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
    ${link ? `<a class="btn sm ghost" href="${esc(link)}" target="_blank" rel="noopener">${/(^|\.)ravelry\.com$/.test(new URL(link).hostname) ? 'Open on Ravelry' : 'Open link'}</a>` : ''}</div>`;
  const enough = () => { // without a number the meters of the pattern decide
    const list = db.yarn.filter((y) => grams(y) && (!p.weight || !y.weight || y.weight === p.weight)).map((y) => ({ y, g: grams(y, spare(y, p)), need: p.need || (p.meters && y.meters ? Math.ceil((p.meters / y.meters) * y.grams) : 0) })).filter((q) => q.need && q.g > 0).sort((a, b) => (b.g >= b.need) - (a.g >= a.need) || a.g - b.g);
    $('#need-l').innerHTML = list.length ? list.slice(0, 12).map(({ y, g, need }) => `<div class="item"><span class="dot" style="background:${esc(paint(y))}"></span><span class="txt"><b>${esc(hued(y))}</b><span>${g} g ${spare(y, p) < y.skeins - 0.004 ? 'free' : 'left'}</span></span><span class="pill ${g >= need ? '' : 'wip'}">${g >= need ? 'Enough' : `${need - g} g short`}</span></div>`).join('') : `<p class="muted">${p.need || p.meters ? `No ${esc(p.weight || '')} yarn in your stash.` : 'Write how much one color takes, and see which of your yarns are enough.'}</p>`;
  };
  if ($('#need')) { enough(); $('#need').oninput = (e) => { p.need = Number(e.target.value) || 0; save(); enough(); }; }
  $('#back').onclick = () => go(tab); $('#edit').onclick = () => editPattern(p); if ($('#add-pdf')) $('#add-pdf').onclick = () => editPattern(p);
  $('#keep').onclick = () => reserveFor(p); $$('.keep [data-free]').forEach((b) => (b.onclick = () => { release({ id: b.dataset.free }, { type: 'pattern', of: p }); save(); render(); toast('The yarn is free again'); }));
  $('#guide').onclick = () => openGuide(p); if ($('#pdf')) $('#pdf').onclick = () => openPdf(p);
  $('#chart').onclick = () => openChart(p, p);
  $('#queue').onclick = () => { p.queue = !p.queue; save(); render(); toast(p.queue ? 'Added to your queue' : 'Removed from your queue'); };
  $('#start').onclick = () => {
    const y = m?.best;
    editProject(null, { name: p.name, craft: p.craft || 'Knitting', patternId: p.id, needles: p.tools || '', uses: p.holds ? [] : y ? [{ t: 'yarn', id: y.id, name: y.name, n: Math.ceil(p.meters / y.meters) }] : [] });
  };
}

/* ---------- backup: everything in one file ---------- */
const toText = (buf) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = rej; r.readAsDataURL(new Blob([buf])); });
async function saveBackup() {
  const keys = await fileOp('readonly', (st) => st.getAllKeys()), parts = [`{"app":"knitnook","v":1,"at":${Date.now()},"db":${JSON.stringify(db)},"files":{`];
  for (const [i, k] of keys.entries()) { const v = await fileGet(k); parts.push(`${i ? ',' : ''}${JSON.stringify(k)}:${JSON.stringify(typeof v === 'string' ? { s: v } : { b: await toText(v) })}`); }
  parts.push('}}');
  const name = `knitnook-backup-${new Date().toISOString().slice(0, 10)}.json`, file = new File(parts, name, { type: 'application/json' });
  db.backupAt = Date.now(); save();
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
// Reads and checks a backup before anything is replaced.
async function readBackup(file) {
  const o = JSON.parse(await file.text()), lists = ['projects', 'yarn', 'mats', 'tools', 'patterns', 'designs'];
  if (o.app !== 'knitnook' || !o.db || !o.files || !lists.every((k) => Array.isArray(o.db[k]))) throw new Error('not a backup');
  const ok = (v, k) => (v && typeof v === 'object' ? Object.entries(v).every(([a, b]) => ok(b, Array.isArray(v) ? k : a)) : !(typeof v === 'string' && (['id', 'patternId', 'photos', 'cover'].includes(k) ? /[^\w-]/.test(v) : k === 'thumb' && !/^data:image\/[\w+;=,/-]+$/.test(v))));
  if (!ok(o.db) || !Object.values(o.files).every((f) => typeof f?.s === 'string' || typeof f?.b === 'string')) throw new Error('damaged');
  return o;
}
async function restoreBackup(o) {
  const files = []; for (const [k, f] of Object.entries(o.files)) files.push([k, 's' in f ? f.s : await (await fetch('data:application/octet-stream;base64,' + f.b)).arrayBuffer()]);
  const old = localStorage.getItem(KEY); localStorage.setItem(KEY, JSON.stringify(o.db));
  try { await fileOp('readwrite', (st) => { const r = st.clear(); files.forEach(([k, v]) => st.put(v, k)); return r; }); } catch (e) { if (old === null) localStorage.removeItem(KEY); else localStorage.setItem(KEY, old); throw e; }
  location.reload();
}
function chooseBackup(file) {
  readBackup(file).then((o) => sheet(`<h2>Restore this backup?</h2><p class="sub">From ${esc(new Date(o.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }))}: ${o.db.projects.length} projects, ${o.db.yarn.length} yarns and ${o.db.patterns.length} patterns.</p><p>It replaces everything that is in the app on this phone now.</p><button class="btn hot block" id="b-yes">Replace everything</button><button class="btn ghost block" id="b-no">Cancel</button>`, (el, close) => {
    $('#b-no', el).onclick = close;
    $('#b-yes', el).onclick = (e) => { e.target.disabled = true; restoreBackup(o).catch(() => { close(); toast('There was not enough room to restore. Nothing was changed.'); }); };
  })).catch(() => toast('That file is not a Knit Nook backup'));
}

function settings() {
  sheet(`<h2>Settings</h2><form class="stack"><label class="field">Your name<input id="f-name" name="name" value="${esc(db.name)}" placeholder="What should I call you?" autocomplete="given-name"></label>
    <button class="btn block">Save</button></form>
    <h3>Theme</h3><div class="themes">${THEMES.map(([id, name]) => `<button type="button" data-swatch="${id}" aria-pressed="${id === (document.documentElement.dataset.theme || 'beige')}"><span><i style="background:var(--moss)"></i><i style="background:var(--hero)"></i><i style="background:var(--green)"></i></span>${name}</button>`).join('')}</div>
    <h3>Backup</h3><p class="muted">Everything is stored on this phone only. Save a backup file now and then, for example to your cloud storage. ${db.backupAt ? `Last one: ${new Date(db.backupAt).toLocaleDateString('en-GB')}.` : 'You have not made one yet.'}</p>
    <button class="btn sm block" id="b-save">Save a backup</button><label class="btn sm ghost block" for="b-file" role="button">Restore a backup</label><input type="file" id="b-file" accept="application/json,.json" hidden>
    <p class="muted" style="text-align:center">To install: open the share menu and choose <b>Add to Home Screen</b>.</p>`, (el, close) => {
    $$('[data-swatch]', el).forEach((b) => (b.onclick = () => { db.theme = b.dataset.swatch; save(); setTheme(db.theme); $$('[data-swatch]', el).forEach((o) => o.setAttribute('aria-pressed', o === b)); }));
    $('#b-save', el).onclick = () => saveBackup().catch(() => toast('The backup could not be made'));
    $('#b-file', el).onchange = (e) => { const f = e.target.files[0]; if (f) chooseBackup(f); };
    $('form', el).addEventListener('submit', (e) => { e.preventDefault(); db.name = $('#f-name', el).value.trim(); save(); close(); render(); });
  });
}

/* ---------- screens ---------- */
const thumb = (x, icon) => (x.thumb ? `<img class="cover" src="${x.thumb}" alt="">` : `<span class="dot">${icon}</span>`);
const sub = (p) => `${esc(p.counters[0].name)} ${p.counters[0].n}${p.counters[0].goal ? ` of ${p.counters[0].goal}` : ''} · ${esc(p.craft)}`;
const screens = {
  home() {
    const active = db.projects.filter((p) => p.status === 'In progress').sort((a, b) => (b.started || b.at) - (a.started || a.at)), [top, ...rest] = active;
    const skeins = db.yarn.reduce((s, y) => s + whole(y), 0), can = db.patterns.filter((p) => match(p)?.ok), c = top?.counters[0], used = usedYarn();
    view.innerHTML = `<div class="page">
      <div class="head hello"><div><p class="muted">${greeting()}${db.name ? ', ' + esc(db.name) : ''}</p><h1>What are we making today?</h1></div><button class="round" id="gear" aria-label="Settings">${I.gear}</button></div>
      ${top ? `<section class="hero"><button class="h-top" data-p="${top.id}"><span>${top.started ? 'Timer running' : 'Pick up where you left off'}</span><b>${esc(top.name)}</b><span>${esc([top.craft, hours(spent(top))].join(' · '))}</span></button>
        <div class="h-count"><div><b>${c.n}</b><span>${esc(c.name)}${c.goal ? ` of ${c.goal}` : ''}</span></div><button class="plus1" data-row="${top.id}" aria-label="Add 1 to ${esc(top.name)}">+1</button></div></section>`
        : `<section class="hero empty">${I.yarn}<b>${db.projects.length ? 'Ready for something new?' : 'Start your first project'}</b><p>Knit, crochet, sew or felt. Keep track of rows, time and materials.</p><button class="btn cream block" id="add">Start a project</button></section>`}
      ${top ? `<div class="head"><h2>${rest.length ? 'Also in progress' : 'Something new?'}</h2><button class="btn sm" id="add">New project</button></div>` : ''}
      ${rest.length ? `<div class="list">${rest.map((p) => `<div class="card item"><button class="item grow" data-p="${p.id}">${thumb(p, I.folder)}<span class="txt"><b>${esc(p.name)}</b><span>${sub(p)}</span></span></button><button class="plus1" data-row="${p.id}" aria-label="Add 1 to ${esc(p.name)}">+1</button></div>`).join('')}</div>` : ''}
      ${can.length ? `<h2>You can make these now</h2><div class="list">${can.slice(0, 3).map((p) => `<button class="card item" data-t="${p.id}">${thumb(p, I.book)}<span class="txt"><b>${esc(p.name)}</b><span>Your stash covers it</span></span></button>`).join('')}</div>` : ''}
      <button class="card promo" data-go="studio"><span class="grow"><b>Color lab</b><span>Sweaters, socks, hats and more in your own colors, or recolor a photo.</span></span>${I.sweater}</button>
      ${used.length ? `<button class="card pile-card" id="pile"><span><b>Your yarn shop</b><span>${fmt(usedSum(used))} ${META.yarn.unit({}, usedSum(used))} used</span></span>${plank(used)}</button>` : ''}
      <div class="stats"><button data-go="finished"><b>${db.projects.filter((p) => p.status === 'Finished').length}</b><span>finished ›</span></button><div><b>${fmt(skeins)}</b><span>skeins</span></div><div><b>${Math.round(db.projects.reduce((s, p) => s + spent(p), 0) / 3600000)}</b><span>hours</span></div></div>
    </div>`;
    if ($('#pile')) $('#pile').onclick = toShop; $('#gear').onclick = settings; $('#add').onclick = () => editProject();
    $$('[data-p]').forEach((b) => (b.onclick = () => go('projects', b.dataset.p)));
    $$('[data-t]').forEach((b) => (b.onclick = () => go('patterns', b.dataset.t)));
    $$('[data-row]').forEach((b) => (b.onclick = () => { const p = db.projects.find((x) => x.id === b.dataset.row); count(p, p.counters[0], 1); render(); }));
  },

  stash() {
    const scraps = ui.stash === 'scraps', k = scraps ? 'yarn' : ui.stash, M = META[k], mine = k === 'yarn' ? scraps ? db.yarn.filter((y) => y.rest || bit(y)).map((y) => ({ ...y, rest: y.rest || y.grams > 0, skeins: y.rest ? y.skeins : bit(y) })) : db.yarn.filter((y) => !isRest(y)).map((y) => ({ ...y, skeins: whole(y) })) : db[k], list = sorted(mine), by = db.stashBy === 'rest' ? '' : db.stashBy || '', add = () => editStash(k, null, scraps ? { rest: true } : undefined);
    const kept = (x) => { if (k !== 'yarn') return ''; const y = db.yarn.find((q) => q.id === x.id), held = heldBy(y).filter((h) => h.n > 0), sum = fine(held.reduce((s, h) => s + h.n, 0)); if (!held.length || (scraps && !y.rest && sum <= whole(y))) return ''; return `<span class="held">${sum < y.skeins - 0.004 ? `${esc(amountOf(y, sum))} reserved: ` : 'Reserved: '}${esc(held.map((h) => h.name).join(', '))}</span>`; };
    const row = (x) => `<button class="card item" data-id="${x.id}"><span class="dot" style="background:${esc(paint(x))}"></span><span class="txt"><b${x.colors ? ' class="whole"' : ''}>${esc(called(x))}</b><span>${esc((k === 'yarn' ? [!x.colors && x.hue, x.brand, x.weight, x.meters ? `${x.meters} m` : '', x.care?.wash === 'hand' ? 'hand wash' : ''] : [x.kind, x.size]).filter(Boolean).join(' · '))}</span>${kept(x)}</span>${M.amount ? `<span class="pill ${x[M.amount] > 0 ? 'idle' : 'wip'}">${x[M.amount] > 0 ? esc(amount(k, x)) : 'Used up'}</span>` : ''}</button>`, left = list.filter((x) => !M.amount || x[M.amount] > 0), gone = list.filter((x) => !left.includes(x));
    const skeins = mine.reduce((s, y) => s + (Number(y.skeins) || 0), 0), weight = mine.reduce((s, y) => s + grams(y), 0), meters = mine.reduce((s, y) => s + (y.skeins * y.meters || 0), 0);
    view.innerHTML = `<div class="page">
      <div class="head"><h1>${scraps ? 'Scrap yarn' : M.title}</h1><button class="round" id="add" aria-label="Add">${I.plus}</button></div>
      <div class="seg wide">${[['yarn', 'Yarn'], ['scraps', 'Scraps'], ['mats', 'Fabric'], ['tools', 'Tools']].map(([s, l]) => `<button data-s="${s}" class="${s === ui.stash ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${k === 'yarn' ? `<div class="stats">${scraps ? `<div><b>${weight}</b><span>grams</span></div>` : `<div><b>${fmt(skeins)}</b><span>skeins</span></div>`}<div><b>${fmt(Math.round(meters))}</b><span>meters</span></div><button id="pile"><b>${fmt(usedSum(usedYarn()))}</b><span>used ›</span></button></div>` : ''}
      ${searchBar(scraps ? 'Search your scraps' : 'Search your stash')}
      ${k === 'yarn' && mine.length > 1 ? chips([['', ui.sort === 'az' ? 'A to Z' : 'Newest'], ['type', 'Type'], ['quality', 'Quality'], ['color', 'Color'], ['amount', 'Amount']], by, 'by').replace('scroller flush', 'by-row') : ''}
      ${list.length ? (k === 'tools' ? toolCase(list) : `${(k === 'yarn' ? stashGroups(left, mine.length > 1 ? by : '', scraps) : [['', left]]).filter(([, l]) => l.length).map(([g, l]) => `${g ? `<div class="shelf"><h2>${esc(g)}</h2><span>${by === 'amount' ? l.length : scraps ? `${l.reduce((s, x) => s + grams(x), 0)} g` : skeinSum(l)}</span></div>` : ''}<div class="list">${l.map(row).join('')}</div>`).join('')}${gone.length ? `<div class="shelf"><h2>Used up</h2><span>${gone.length}</span></div><div class="list gone">${gone.map(row).join('')}</div>` : ''}`)
        : `<div class="dashed"><h2>${ui.q ? 'Nothing matches' : scraps ? 'No scraps yet' : 'Nothing here yet'}</h2>${scraps && !ui.q ? '<p class="muted">Put a leftover ball on the kitchen scale and write the grams. What is less than a full skein comes here by itself.</p>' : ''}<button class="btn" id="add2">Add ${scraps ? 'scrap yarn' : M.one}</button></div>`}
    </div>`;
    if ($('#pile')) $('#pile').onclick = toShop; $('#add').onclick = add; if ($('#add2')) $('#add2').onclick = add;
    $$('[data-by]').forEach((b) => (b.onclick = () => { db.stashBy = b.dataset.by; save(); render(); }));
    $$('[data-s]').forEach((b) => (b.onclick = () => { ui.stash = b.dataset.s; ui.q = ''; render(); }));
    $$('[data-id]').forEach((b) => (b.onclick = () => editStash(k, db[k].find((y) => y.id === b.dataset.id))));
    bindSearch();
  },

  projects() {
    const cur = db.projects.find((p) => p.id === ui.open); if (cur?.status === 'Finished') { go('finished', cur.id); return; } if (cur) { projectPage(cur); return; }
    const list = sorted(db.projects.filter((p) => p.status !== 'Finished')), made = db.projects.filter((p) => p.status === 'Finished').length;
    view.innerHTML = `<div class="page">
      <div class="head"><h1>Projects</h1><button class="round" id="add" aria-label="New project">${I.plus}</button></div>
      ${searchBar('Search projects')}
      ${list.length ? `<div class="list">${list.map((p) => `<button class="card item" data-id="${p.id}">${thumb(p, I.folder)}<span class="txt"><b>${esc(p.name)}</b><span>${sub(p)}</span></span>${statusPill(p.status)}</button>`).join('')}</div>`
        : `<p class="sub">${ui.q ? 'No projects match your search' : 'Knitting, crochet, sewing and felting in one place'}</p><div class="stack" style="align-items:center"><button class="btn" id="add2">New project</button></div>`}
      ${made && !ui.q ? `<button class="btn sm ghost block" data-go="finished">${made} finished ${made === 1 ? 'project' : 'projects'} ›</button>` : ''}
    </div>`;
    $('#add').onclick = () => editProject(); if ($('#add2')) $('#add2').onclick = () => editProject();
    $$('[data-id]').forEach((b) => (b.onclick = () => go(tab, b.dataset.id)));
    bindSearch();
  },

  // Everything you have made, with photos, and the yarn it took.
  finished() {
    const all = db.projects.filter((p) => p.status === 'Finished'), cur = db.projects.find((p) => p.id === ui.open); if (cur && !all.includes(cur)) { go('projects', cur.id); return; } if (cur) { projectPage(cur); return; }
    const inside = ui.fin === 'shop', head = `<div class="head"><h1>Finished</h1>${inside ? '' : `<button class="round" id="add" aria-label="Add a finished project">${I.plus}</button>`}</div>
      <div class="seg wide">${[['projects', 'Projects'], ['shop', 'Yarn shop']].map(([s, l]) => `<button data-s="${s}" class="${s === ui.fin ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (inside) {
      const { list, sum, html } = shopWall();
      view.innerHTML = `<div class="page">${head}${html}${sum ? `<div class="till inline" id="shop-sum"><span><b>${fmt(sum)}</b> ${META.yarn.unit({}, sum)} used</span><span>${km(list)} of yarn</span></div>` : ''}</div>`;
      $$('[data-shelf]', view).forEach((b) => (b.onclick = () => openShelf(b.dataset.shelf.split('|'))));
    } else {
      const list = sorted(all); if (ui.sort !== 'az') list.sort((a, b) => (b.doneAt || b.at) - (a.doneAt || a.at));
      const years = new Map(); for (const p of list) { const y = ui.sort === 'az' ? '' : new Date(p.doneAt || p.at).getFullYear(); if (!years.has(y)) years.set(y, []); years.get(y).push(p); }
      view.innerHTML = `<div class="page">${head}${all.length > 5 ? searchBar('Search finished projects') : ''}
        ${all.length ? (list.length ? [...years].map(([y, own]) => `${y ? `<div class="shelf"><h2>${y}</h2><span>${own.length}</span></div>` : ''}<div class="grid2">${own.map((p) => `<button class="frame" data-id="${p.id}"><span class="pic">${p.photos.length ? `<img src="${p.thumb || ''}" data-full="${coverOf(p)}" alt="">` : `${I.yarn}<i>Add a photo</i>`}${p.photos.length > 1 ? `<em>${p.photos.length}</em>` : ''}</span><b>${esc(p.name)}</b><small>${esc([new Date(p.doneAt || p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), p.recipient && `for ${p.recipient}`].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>`).join('') : '<p class="sub">No finished projects match your search</p>')
          : `<div class="dashed">${I.sweater}<h2>Your own gallery</h2><p>When you finish a project it moves here, with its photos. You can also add things you made before.</p><button class="btn" id="add2">Add a finished project</button></div>`}</div>`;
      $('#add').onclick = addFinished; if ($('#add2')) $('#add2').onclick = addFinished;
      $$('[data-id]').forEach((b) => (b.onclick = () => go(tab, b.dataset.id)));
      // the small picture is there at once, the sharp one is fetched when it is about to be seen
      const eye = new IntersectionObserver((es) => es.forEach(async (e) => { if (!e.isIntersecting) return; eye.unobserve(e.target); const src = await fileGet(e.target.dataset.full).catch(() => null); if (src) e.target.src = src; }), { root: view, rootMargin: '300px' });
      $$('[data-full]').forEach((i) => eye.observe(i)); bindSearch();
    }
    $$('[data-s]').forEach((b) => (b.onclick = () => { ui.fin = b.dataset.s; ui.q = ''; view.scrollTop = 0; render(); }));
  },

  patterns() {
    const cur = db.patterns.find((p) => p.id === ui.open); if (cur) { patternPage(cur); return; } if (ui.pat === 'find') { findPage(); return; }
    const f = ui.filter, list = sorted(db.patterns).filter((p) => f === 'all' || (f === 'can' ? match(p)?.ok : f === 'queue' ? p.queue : (p.craft || 'Knitting') === f));
    view.innerHTML = `<div class="page">
      <div class="head"><h1>Patterns</h1><button class="round" id="add" aria-label="New pattern">${I.plus}</button></div>${patternTabs('mine')}
      <label class="btn sm ghost block" for="many" role="button">${I.plus}Add several PDFs</label><input type="file" id="many" accept="application/pdf,.pdf" multiple hidden>
      ${searchBar('Search patterns')}
      ${chips([['all', 'All'], ['can', 'From my stash'], ['queue', 'Want to make'], ...CRAFTS.slice(0, 4).map((c) => [c, c])], f, 'f')}
      ${list.length ? shelves(list).map(([craft, own]) => `${craft ? `<div class="shelf"><h2>${esc(craft)}</h2><span>${own.length}</span></div>` : ''}<div class="list">${own.map((p) => `<button class="card item" data-id="${p.id}">${thumb(p, I.book)}<span class="txt"><b>${esc(p.name)}</b><span>${esc([p.designer, p.craft, p.kind].filter(Boolean).join(' · '))}</span></span>${p.holds ? '<span class="pill">Yarn reserved</span>' : match(p)?.ok ? '<span class="pill">In stash</span>' : ''}</button>`).join('')}</div>`).join('')
        : `<div class="card promo"><div class="grow"><h3>${db.patterns.length ? 'Nothing matches' : 'No patterns yet'}</h3><p>${f === 'can' ? 'Patterns show up here once you have entered meters of yarn or fabric and your stash covers them.' : 'Add a PDF and it becomes a step by step guide.'}</p><button class="btn sm" id="add2">New pattern</button></div></div>`}
      <div class="head"><h2>My designs</h2><button class="btn sm ghost" data-go="studio">Open studio</button></div>
      ${db.designs.length ? `<div class="grid2">${db.designs.slice().reverse().map((d) => `<button class="design" data-d="${d.id}"><img src="${d.thumb}" alt=""><b>${esc(d.name)}</b></button>`).join('')}</div>`
        : '<p class="muted">Designs you save in the studio show up here.</p>'}
    </div>`;
    bindTabs(); $('#many').onchange = (e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length) addMany(l); }; $('#add').onclick = () => editPattern(); if ($('#add2')) $('#add2').onclick = () => editPattern();
    $$('[data-f]').forEach((b) => (b.onclick = () => { ui.filter = b.dataset.f; const x = $('.scroller').scrollLeft; render(); $('.scroller').scrollLeft = x; }));
    $$('[data-id]').forEach((b) => (b.onclick = () => go(tab, b.dataset.id)));
    $$('[data-d]').forEach((b) => (b.onclick = () => openDesign(db.designs.find((d) => d.id === b.dataset.d))));
    bindSearch();
  },

  studio: renderStudio,
};

function openDesign(d) {
  sheet(`<h2>${esc(d.name)}</h2><img src="${d.thumb}" alt="" style="width:60%;align-self:center">
    <button class="btn block" id="d-open">Open in studio</button>
    <button class="btn ghost block" id="d-pro">Start a project</button>
    <button class="btn sm danger block" id="d-del">Delete</button>`, (el, close) => {
    $('#d-open', el).onclick = async () => { db.current = structuredClone(d.design); ui.photo = null; ui.seg = null; ui.onPhoto = false; ui.undo = []; ui.compare = false; ui.mode = 'colors'; db.lab = 0; if (d.photo && await openShot(d.id + ':photo').catch(() => false)) keepShot(); save(); close(); go('studio'); paintPhoto(); };
    $('#d-pro', el).onclick = () => { close(); const c = d.design, used = (d.photo ? c.shot : c.yarns?.[c.garment] || (c.pattern ? c.pattern.palette : Object.values(c.zones))).map((q) => q.toLowerCase()); editProject(null, { name: d.name, uses: db.yarn.filter((y) => used.includes(y.color?.toLowerCase())).map((y) => ({ t: 'yarn', id: y.id, name: y.name, n: 1 })) }); };
    confirmTap($('#d-del', el), () => { fileDel(d.id + ':photo'); db.designs = db.designs.filter((x) => x !== d); save(); close(); render(); });
  });
}

/* ---------- studio ---------- */
const SWATCHES = ['#f3e6cf', '#e8d5b5', '#f2c94c', '#f2994a', '#f4511e', '#d7263d', '#6b1d22', '#f3a6b8', '#b06ab3', '#5b3f8c', '#7f9fe0', '#2f5aa8', '#1d2f55', '#68b9ad', '#2e8b6f', '#93ab6b', '#5a6e3c', '#8a6a4f', '#513126', '#9aa0a6', '#2b2b2e'];
const ZONE_LABEL = { body: 'Body', sleeves: 'Sleeves', collar: 'Collar', cuffs: 'Cuffs', hem: 'Hem' };

const template = () => GARMENTS[db.current.garment]?.yarns && GARMENTS[db.current.garment];
const yarnsOf = () => { const d = db.current; d.yarns ||= {}; return (d.yarns[d.garment] ||= [...template().colors]); };
const onShot = () => !!(ui.onPhoto && ui.photo && ui.seg && db.current.shot);
function areas() {
  const d = db.current, t = template();
  if (onShot()) return d.shot.map((c, i) => ({ id: 'p' + i, label: d.names?.[i] || (d.shot.length > 1 ? 'Color ' + (i + 1) : 'Garment'), color: c }));
  if (t) return yarnsOf().map((c, i) => ({ id: 'c' + i, label: t.yarns[i], color: c }));
  const ribs = ['collar', 'cuffs', 'hem'].map((z) => ({ id: z, label: ZONE_LABEL[z], color: d.zones[z] }));
  if (!d.pattern) return [{ id: 'body', label: 'Body', color: d.zones.body }, { id: 'sleeves', label: 'Sleeves', color: d.zones.sleeves }, ...ribs];
  const word = d.pattern.kind === 'photo' ? 'Color ' : 'Stripe ';
  return [...d.pattern.palette.map((c, i) => ({ id: 'p' + i, label: word + (i + 1), color: c })), ...(d.pattern.rib ? [] : ribs)];
}
function paintPhoto() {
  if (!ui.photo || !ui.seg || !db.current.shot) return;
  Promise.all([import('./photo.js'), import('./feel.js'), import('./lab.js')]).then(([{ recolor }, { feelOf }, { setLight }]) => { const d = db.current; if (!ui.seg || ui.seg.means.length !== d.shot?.length) return; setLight(ui.seg, d.light); recolor(ui.photo, ui.seg, d.shot, d.feel, d.still, feelOf); });
}
// A whole set of colors at once: on the photo, or on a drawn garment. Used by the ideas, on a copy for their pictures.
const slots = () => { const d = db.current; return onShot() ? Math.max(1, d.shot.length - (d.still?.length || 0)) : template() ? template().yarns.length : d.pattern ? d.pattern.palette.length : 2; };
function dress(d, colors) {
  if (onShot()) { const free = d.shot.map((_, i) => i).filter((i) => !d.still?.includes(i)); free.forEach((i, k) => { d.shot[i] = colors[k % colors.length]; }); drawAlike(d); return d; }
  if (template()) { d.yarns ||= {}; d.yarns[d.garment] = colors.slice(); } else if (d.pattern) { d.pattern.palette = colors.slice(); if (!d.pattern.rib) for (const z of ['collar', 'cuffs', 'hem']) d.zones[z] = colors[0]; } else d.zones = { body: colors[0], sleeves: colors[0], collar: colors[1], cuffs: colors[1], hem: colors[1] };
  return d;
}
const worn = () => { const d = db.current; return (onShot() ? d.shot.filter((_, i) => !d.still?.includes(i)) : template() ? yarnsOf() : d.pattern ? d.pattern.palette : [d.zones.body, d.zones.collar]).map((c) => c.toLowerCase()); };
// The drawing takes the photo's colors for as long as it still shows the photo's pattern.
function drawAlike(d) { if (d.pattern?.kind === 'photo') d.shot.forEach((c, i) => { if (i < d.pattern.palette.length) d.pattern.palette[i] = c; }); else if (d.shot.length === 1 && !d.pattern) for (const z in d.zones) d.zones[z] = d.shot[0]; }
// Undo: call snap() before a change. `full` also keeps the areas of the photo.
// Two areas became one: forget the color of the one that is gone.
function joined(gone) {
  const d = db.current; d.ask = null; d.shot.splice(gone, 1); d.names?.splice(gone, 1); if (d.still) d.still = d.still.filter((k) => k !== gone).map((k) => (k > gone ? k - 1 : k)); if (d.pattern?.kind === 'photo') d.pattern = null;
  if (!ui.seg.palette[Number(ui.area.slice(1))]) ui.area = 'p0'; save(); keepShot(); refresh(); studio?.build(); panel();
}
function snap(full) { const g = ui.seg; ui.undo.push({ cur: JSON.stringify(db.current), photo: ui.photo, ...(full && g && { seg: { labels: g.labels.slice(), alpha: g.alpha.slice(), means: g.means.slice(), palette: g.palette.slice() } }) }); if (ui.undo.length > 15) ui.undo.shift(); const b = $('#st-undo'); if (b) b.disabled = false; }
function undoLab(quiet) {
  const u = ui.undo.pop(); if (!u) return; const kept = db.current.kept; db.current = JSON.parse(u.cur); if (kept) db.current.kept = kept;
  if (u.seg && ui.seg) { Object.assign(ui.seg, u.seg, { tone: null, share: null, small: null }); keepShot(); }
  save(); if (studio) { studio.design = db.current; studio.build(); } paintPhoto(); panel(); if (!quiet) toast('Undone');
}
// The photo and its areas are stored, so the work is still there the next time the app is opened.
let shotT; function keepShot() { clearTimeout(shotT); shotT = setTimeout(async () => { if (!ui.seg) return; try { const { pack } = await import('./lab.js'); await filePut('lab', await pack(ui.seg)); db.lab = 1; save(); } catch { /* the photo still works for now */ } }, 500); }
async function openShot(key) {
  const buf = await fileGet(key).catch(() => null); if (!buf || !db.current.shot) return false;
  const { unpack } = await import('./lab.js'), r = await unpack(buf); if (r.seg.means.length !== db.current.shot.length) return false;
  ui.photo = r.canvas; ui.seg = r.seg; ui.onPhoto = true; ui.undo = []; return true;
}
const refresh = () => { studio?.applyColors(); paintPhoto(); };
function putColor(hex) {
  const d = db.current;
  if (onShot()) { const k = Number(ui.area.slice(1)); d.shot[k] = hex; if (d.still) d.still = d.still.filter((q) => q !== k); drawAlike(d); }
  else if (template()) yarnsOf()[Number(ui.area.slice(1))] = hex;
  else if (ui.area === 'all') { for (const z in d.zones) d.zones[z] = hex; d.pattern = null; }
  else if (ui.area[0] === 'p' && d.pattern) d.pattern.palette[Number(ui.area.slice(1))] = hex;
  else d.zones[ui.area] = hex;
  refresh();
}
function setColor(hex) { snap(); putColor(hex); save(); panel(); }
function setPattern(kind) {
  snap(); const d = db.current, R = 48;
  const base = d.pattern ? d.pattern.palette[0] : d.zones.body;
  const second = d.pattern?.palette[1] || (base.toLowerCase() === '#f3e6cf' ? '#68b9ad' : '#f3e6cf');
  if (kind === 'solid') { d.zones.body = d.zones.sleeves = base; d.pattern = null; ui.area = 'body'; }
  else {
    const rows = Array.from({ length: R }, (_, i) => (kind === 'stripes' ? Math.floor(i / 4) % 2 : kind === 'wide' ? Math.floor(i / 9) % 2 : i < 19 ? 0 : 1));
    d.pattern = { kind, rows, palette: [base, second] }; ui.area = 'p1';
  }
  save(); refresh(); panel();
}

const d_still = (a) => onShot() && !!db.current.still?.includes(Number(a.id.slice(1)));
function colorRows(list) {
  const cur = (list.find((a) => a.id === ui.area) || {}).color?.toLowerCase(), pct = onShot() && list.length > 1 ? ui.share : null, own = db.yarn.filter((y) => y.color);
  return `<div class="scroller" role="tablist" aria-label="Area to color">
      ${template() || onShot() ? '' : `<button class="chip ${ui.area === 'all' ? 'on' : ''}" data-a="all">Whole garment</button>`}
      ${list.map((a) => `<button class="chip ${a.id === ui.area ? 'on' : ''}" data-a="${a.id}"><i style="background:${esc(a.color)}"></i>${a.label}${d_still(a) ? ' <small>as is</small>' : pct ? ` <small>${Math.round(pct[Number(a.id.slice(1))] * 100)}%</small>` : ''}</button>`).join('')}</div>
    <div class="scroller"><label class="sw custom" title="Any color"><input type="color" id="st-custom" value="${esc(cur || '#7f9fe0')}" aria-label="Pick any color"></label>${onShot() && list.length > 1 ? `<button class="chip ${d_still(list.find((a) => a.id === ui.area) || list[0]) ? 'on' : ''}" id="st-still">Leave as is</button>` : ''}
      ${SWATCHES.map((c) => `<button class="sw ${c === cur ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
    ${own.length ? `<div class="scroller" aria-label="Colors from my yarn"><span class="lbl">My yarn</span>${own.map((y) => `<button class="chip ${y.color.toLowerCase() === cur ? 'on' : ''}" data-c="${esc(y.color)}"><i style="background:${esc(y.colors ? paint(y) : y.color)}"></i>${esc(called(y))}</button>`).join('')}</div>` : ''}`;
}
function bindColorRows(body) {
  $$('[data-a]', body).forEach((b) => (b.onclick = () => { ui.area = b.dataset.a; panel(); }));
  $$('[data-c]', body).forEach((b) => (b.onclick = () => setColor(b.dataset.c)));
  const custom = $('#st-custom');
  let first = true; custom.oninput = () => { if (first) { snap(); first = false; } putColor(custom.value); }; // live, without rebuilding the panel (keeps the picker open)
  custom.onchange = () => { save(); panel(); };
  $('#st-tabs .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); $('.chip.on', body)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

const EMPTY = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==', pictures = {}; // garment pictures are drawn once, on first use
const TABS = [['garment', 'Garment'], ['colors', 'Color'], ['ideas', 'Ideas'], ['fix', 'Fix areas'], ['pattern', 'Pattern'], ['fit', 'Fit'], ['length', 'Length'], ['neck', 'Neck']];
const CHOICES = {
  pattern: [['solid', 'Solid'], ['stripes', 'Thin stripes'], ['wide', 'Wide stripes'], ['block', 'Color block']],
  fit: [['slim', 'Slim'], ['regular', 'Regular'], ['oversized', 'Oversized']],
  length: [['cropped', 'Cropped'], ['regular', 'Regular'], ['long', 'Long']],
  neck: [['crew', 'Crew neck'], ['turtle', 'Turtleneck']],
};
function panel() {
  const body = $('#st-body'); if (!body) return;
  const d = db.current, onPhoto = !!(ui.onPhoto && ui.photo), tabs = TABS.filter(([k]) => (onPhoto ? onShot() && ['colors', 'ideas', 'fix'] : ['ideas', ...(GARMENTS[d.garment] || GARMENTS.classic).tabs]).includes?.(k)), list = areas();
  if ((ui.area !== 'all' || template() || onPhoto) && !list.some((a) => a.id === ui.area)) ui.area = list[0].id;
  if (!tabs.some(([k]) => k === ui.mode)) ui.mode = 'colors';
  if (ui.mode === 'fix') ui.compare = false; else ui.pick = false; if (ui.mode !== 'colors') ui.white = false;
  $('#stage').classList.toggle('photo-on', onPhoto);
  $('#st-tabs').innerHTML = tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === ui.mode}" class="${k === ui.mode ? 'on' : ''}" data-m="${k}">${l}</button>`).join('');
  $$('#st-tabs button').forEach((b) => (b.onclick = () => { ui.mode = b.dataset.m; panel(); }));
  $('#st-view').innerHTML = I.camera + (onPhoto ? 'Show drawing' : ui.photo ? 'Show from photo' : 'Use your own photo');
  $('#st-undo').disabled = !ui.undo.length; $('#st-cmp').hidden = !onShot() || ui.mode === 'fix'; $('#st-cmp').setAttribute('aria-pressed', ui.compare); $('#st-mix').hidden = ui.mode === 'fix' || (onPhoto && !onShot());
  $('#st-view').hidden = ui.mode === 'fix'; $('#stage').classList.toggle('fixing', ui.mode === 'fix'); compare();
  if (onShot() && !ui.seg.share) { import('./lab.js').then(({ shares }) => { if (ui.seg) { ui.share = shares(ui.seg); if (ui.mode === 'colors') panel(); } }); } ui.share = ui.seg?.share;
  if (ui.mode === 'ideas') { ideasPanel(body); return; }
  if (ui.mode === 'fix') { fixPanel(body, list); return; }
  if (ui.mode === 'colors') {
    const lamp = Array.isArray(d.light) ? 'white' : d.light || '', pair = onShot() && d.ask?.every((k) => ui.seg.palette[k]) ? d.ask : null;
    body.innerHTML = (pair ? `<div class="ask" role="group" aria-label="Shadow or another yarn"><p>${pair.map((k) => `<i style="background:${esc(ui.seg.palette[k])}"></i>`).join('')}Same yarn, just in shadow?</p><button class="btn sm" id="ask-y">Yes, one color</button><button class="btn sm ghost" id="ask-n">No, two</button></div>` : '') + colorRows(list) + (onShot() ? `<div class="scroller" role="group" aria-label="Light in the photo"><span class="lbl">Light</span>${[['', 'As in photo'], ['white', ui.white ? 'Now tap it' : 'Tap something white'], ['off', 'Daylight']].map(([k, n]) => `<button class="chip ${(ui.white ? 'white' : lamp) === k ? 'on' : ''}" data-light="${k}" aria-pressed="${(ui.white ? 'white' : lamp) === k}">${n}</button>`).join('')}</div>` : '') + (onShot() ? `<div class="scroller" role="group" aria-label="Kind of yarn"><span class="lbl">Yarn type</span>${FEELS.map(([k, n]) => `<button class="chip ${(db.current.feel || '') === k ? 'on' : ''}" data-feel="${k}" aria-pressed="${(db.current.feel || '') === k}">${n}</button>`).join('')}</div>` : '') + (onPhoto ? `<div class="photo-pane"><label class="btn sm ghost" for="st-file">New photo</label>${onShot() ? '<button class="btn sm ghost" id="st-orig">Reset</button><button class="btn sm" id="st-dl">Share</button>' : ''}</div>` : '');
    bindColorRows(body);
    if (pair) { $('#ask-y').onclick = async () => { const L = await import('./lab.js'); snap(true); L.join(ui.seg, ...pair); joined(pair[1]); toast('Now one color'); }; $('#ask-n').onclick = () => { snap(); d.ask = null; save(); panel(); }; }
    $$('[data-light]', body).forEach((b) => (b.onclick = () => { const k = b.dataset.light; if (k === 'white') { ui.white = !ui.white; if (ui.white) { ui.compare = false; toast('Tap paper, a wall or yarn that is white in real life'); } } else { ui.white = false; snap(); d.light = k; save(); refresh(); } panel(); }));
    $$('[data-feel]', body).forEach((b) => (b.onclick = () => { snap(); db.current.feel = b.dataset.feel; save(); refresh(); $$('[data-feel]', body).forEach((q) => { q.classList.toggle('on', q === b); q.setAttribute('aria-pressed', q === b); }); }));
    if (onShot()) { $('#st-orig').onclick = () => { snap(); d.shot = ui.seg.palette.slice(); d.feel = ''; drawAlike(d); save(); refresh(); panel(); };
      if ($('#st-still')) $('#st-still').onclick = () => { const k = Number(ui.area.slice(1)); snap(); if (d.still?.includes(k)) d.still = d.still.filter((q) => q !== k); else { d.still = [...(d.still || []), k]; d.shot[k] = ui.seg.palette[k]; drawAlike(d); toast('This part keeps its own color'); } save(); refresh(); panel(); }; $('#st-dl').onclick = shareLab; }
  } else if (ui.mode === 'garment') {
    const cur = d.garment || 'classic';
    body.innerHTML = `<div class="scroller garments" role="radiogroup" aria-label="Garment">${Object.entries(GARMENTS).map(([k, g]) => `<button role="radio" aria-checked="${k === cur}" class="${k === cur ? 'on' : ''}" data-v="${k}"><img alt="" src="${pictures[k] || EMPTY}">${esc(g.label)}</button>`).join('')}</div>`;
    $('.on', body)?.scrollIntoView({ block: 'nearest', inline: 'center' });
    $$('[data-v]', body).forEach((b) => (b.onclick = () => { d.garment = b.dataset.v; save(); studio?.build(); const x = $('.garments').scrollLeft; panel(); $('.garments').scrollLeft = x; }));
    if (!pictures.classic) import('./sweater.js').then(({ Sweater }) => {
      for (const k in GARMENTS) { pictures[k] = Sweater.picture({ ...DEFAULT_DESIGN(), garment: k }, 144); const i = $(`.garments [data-v=${k}] img`); if (i) i.src = pictures[k]; }
    });
  } else {
    const key = ui.mode, cur = key === 'pattern' ? d.pattern?.kind || 'solid' : d[key] || 'classic';
    body.innerHTML = `<div class="choices" role="radiogroup">${CHOICES[key].map(([k, l]) => `<button role="radio" aria-checked="${k === cur}" class="${k === cur ? 'on' : ''}" data-v="${k}">${l}<i>${k === cur ? I.check : ''}</i></button>`).join('')}</div>`;
    $$('[data-v]', body).forEach((b) => (b.onclick = () => {
      if (key === 'pattern') { setPattern(b.dataset.v); return; }
      d[key] = b.dataset.v; save(); studio?.build(); panel();
    }));
  }
}
// Ready-made color sets shown on the garment itself, and the ones you kept.
async function ideasPanel(body) {
  const run = (ui.run = (ui.run || 0) + 1), L = await import('./lab.js'), S = onShot() ? null : (await import('./sweater.js')).Sweater; if (ui.seg) L.setLight(ui.seg, db.current.light); if (run !== ui.run || ui.mode !== 'ideas' || !body.isConnected) return;
  const d = db.current, n = slots(), kept = (d.kept || []).filter((k) => k.length === n), now = worn().join(), list = [...kept.map((colors, i) => ({ name: 'Kept ' + (i + 1), colors, kept: 1 })), ...(onShot() ? L.steps(ui.seg.palette.filter((_, i) => !d.still?.includes(i)), ui.page) : []), ...L.ideas(n, ui.page, db.yarn)];
  const pic = (c) => (S ? S.picture(dress(structuredClone(d), c), 150) : L.thumb(ui.seg, dress(structuredClone(d), c).shot, 0.8, d.feel, d.still)), x = $('.ideas', body)?.scrollLeft || 0;
  body.innerHTML = `<div class="scroller ideas">${list.map((q, i) => `<button data-i="${i}" class="${q.colors.join() === now ? 'on' : ''} ${q.kept || q.own ? 'mine' : ''}"><img alt="" src="${EMPTY}"><span>${esc(q.name)}</span></button>`).join('')}<button data-more class="more">${I.mix}<span>More ideas</span></button></div>
    <div class="photo-pane"><button class="btn sm ghost" id="i-keep">${kept.some((k) => k.join() === now) ? 'Remove from kept' : 'Keep this one'}</button><button class="btn sm" id="i-share">Share</button></div>`;
  $('.ideas', body).scrollLeft = x;
  $$('[data-i]', body).forEach((b) => (b.onclick = () => { snap(); dress(d, list[b.dataset.i].colors); save(); refresh(); $$('[data-i]', body).forEach((o) => o.classList.toggle('on', o === b)); $('#i-keep').textContent = list[b.dataset.i].kept ? 'Remove from kept' : 'Keep this one'; }));
  $('[data-more]', body).onclick = () => { ui.page++; $('.ideas', body).scrollLeft = 0; panel(); };
  $('#i-keep').onclick = () => { const c = worn(), all = d.kept || [], at = all.findIndex((k) => k.join() === c.join()); if (at >= 0) all.splice(at, 1); else { all.push(c); if (all.length > 8) all.shift(); } d.kept = all; save(); toast(at >= 0 ? 'Removed' : kept.length ? 'Kept. Share to ask friends which one to make' : 'Kept. Keep one more to compare them'); panel(); };
  $('#i-share').onclick = shareLab;
  for (const [i, q] of list.entries()) { if (run !== ui.run || !body.isConnected) return; const im = $(`[data-i="${i}"] img`, body); if (im) im.src = pic(q.colors); await new Promise((r) => setTimeout(r)); }
}
// Correct the areas the app found: paint with a finger.
function fixPanel(body, list) {
  body.innerHTML = `<div class="scroller" role="tablist" aria-label="What to paint">${list.map((a) => `<button class="chip ${!ui.erase && a.id === ui.area ? 'on' : ''}" data-a="${a.id}"><i style="background:${esc(a.color)}"></i>${a.label}</button>`).join('')}${list.length < 8 ? '<button class="chip" data-new>+ New area</button>' : ''}<button class="chip ${ui.erase ? 'on' : ''}" data-er>Not the garment</button></div>
    <div class="photo-pane"><span class="sizes" role="radiogroup" aria-label="Brush size">${[1, 2, 3].map((n) => `<button role="radio" aria-checked="${ui.brush === n}" data-b="${n}" aria-label="${['Small', 'Medium', 'Large'][n - 1]}"><i style="width:${n * 8}px;height:${n * 8}px"></i></button>`).join('')}</span></div>
    <div class="scroller" role="radiogroup" aria-label="How to paint">${[['edges', 'Follow edges'], ['same', 'Same color'], ['light', 'Light stripe'], ['dark', 'Dark stripe'], ['free', 'Paint freely']].map(([k, n]) => `<button class="chip ${ui.tool === k ? 'on' : ''}" role="radio" aria-checked="${ui.tool === k}" data-tool="${k}">${n}</button>`).join('')}</div>
    <div class="photo-pane"><button class="btn sm ghost" id="x-pick" aria-pressed="${!!ui.pick}">${ui.pick ? 'Now tap it' : 'Wrong garment?'}</button>${list.length > 1 ? '<button class="btn sm ghost" id="x-few">Fewer colors</button>' : ''}</div>
    <p class="muted">${ui.tool === 'light' || ui.tool === 'dark' ? `Swipe along a stripe. Only stitches ${ui.tool === 'light' ? 'lighter' : 'darker'} than the yarn around them change.` : ui.tool === 'same' ? 'Swipe over stitches of one color. Only stitches like the ones under your finger change.' : 'Pick an area, then paint on the photo. Pinch to zoom in.'}</p>`;
  $('#x-pick').onclick = () => { ui.pick = !ui.pick; panel(); if (ui.pick) toast('Tap the garment you want to color'); };
  if ($('#x-few')) $('#x-few').onclick = async () => { const L = await import('./lab.js'); snap(true); joined(L.fewer(ui.seg)[1]); toast('The two most alike are now one color'); };
  $$('[data-a]', body).forEach((b) => (b.onclick = () => { ui.area = b.dataset.a; ui.erase = false; panel(); }));
  $$('[data-b]', body).forEach((b) => (b.onclick = () => { ui.brush = Number(b.dataset.b); panel(); }));
  $('[data-er]', body).onclick = () => { ui.erase = true; panel(); }; $$('[data-tool]', body).forEach((b) => (b.onclick = () => { ui.tool = b.dataset.tool; panel(); }));
  if ($('[data-new]', body)) $('[data-new]', body).onclick = () => { snap(true); const d = db.current, used = worn(), c = ['#d7263d', '#f2c94c', '#2f5aa8', '#2e8b6f', '#f3a6b8', '#5b3f8c', '#f2994a', '#f3e6cf'].find((q) => !used.includes(q)) || '#2b2b2e'; d.shot.push(c); ui.seg.means.push([128, 128, 128]); ui.seg.palette.push('#808080'); ui.seg.tone = ui.seg.share = ui.seg.small = null; ui.area = 'p' + (d.shot.length - 1); ui.erase = false; save(); keepShot(); panel(); toast('Now paint the new area'); };
  $('.chip.on', body)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// Before and after on top of each other, with a line to drag.
async function compare() {
  const z = $('.photo .zoom'); if (!z) return; const old = $('.before', z); if (!ui.compare || !onShot()) { old?.remove(); $('.cut', z)?.remove(); return; } if (old) return;
  const { full } = await import('./lab.js'); if (!ui.compare || !ui.seg || $('.before', z) || !z.isConnected) return; const b = full(ui.seg), l = document.createElement('div'); b.className = 'before'; l.className = 'cut'; l.innerHTML = '<span>Before</span><span>After</span>'; z.append(b, l); z.style.setProperty('--cut', '50%');
}
// Share cards: the photo, before and after, or several versions to ask friends about.
async function shareLab() {
  const L = await import('./lab.js'), S = onShot() ? null : (await import('./sweater.js')).Sweater, d = db.current, seg = onShot() ? ui.seg : null, n = slots(), now = worn(), kept = (d.kept || []).filter((k) => k.length === n);
  const vote = (kept.some((k) => k.join() === now.join()) ? kept : [...kept, now]).slice(-4), draw = async (c) => (seg ? L.full(seg, dress(structuredClone(d), c).shot, d.feel, d.still) : loadImage(S.picture(dress(structuredClone(d), c), 900))), focus = seg && L.bounds(seg);
  const kinds = [...(seg ? [['ba', 'Before and after']] : []), ['one', seg ? 'Just the photo' : 'My colors'], ['vote', 'Help me choose']]; let canvas = null;
  sheet(`<h2>Share</h2>${chips(kinds, kinds[0][0], 'k')}<img class="sum" alt="Preview" src="${EMPTY}"><p class="muted" id="s-note" hidden></p><button class="btn block" id="s-go">Share or save the image</button>`, (el) => {
    let run = 0; const pick = async (k) => {
      const me = ++run; $$('[data-k]', el).forEach((b) => b.classList.toggle('on', b.dataset.k === k)); const few = k === 'vote' && vote.length < 2; $('#s-note', el).hidden = !few; $('.sum', el).hidden = few; $('#s-go', el).disabled = true; canvas = null;
      if (few) { $('#s-note', el).textContent = 'Go to Ideas and tap Keep this one on the colors you like. Then your friends can vote between up to four.'; return; }
      await document.fonts?.load('600 40px Fredoka').catch(() => {});
      const c = k === 'one' && seg ? L.full(seg, d.shot, d.feel, d.still) : k === 'ba' ? L.card([{ img: L.full(seg), colors: seg.palette.filter((_, i) => !d.still?.includes(i)), tag: 'Before' }, { img: L.full(seg, d.shot, d.feel, d.still), colors: now, tag: 'After' }], 'New colors, same knit', focus) : k === 'one' ? L.card([{ img: await draw(now), colors: now }], 'My colors') : L.card(await Promise.all(vote.map(async (v, i) => ({ img: await draw(v), colors: v, tag: String(i + 1) }))), 'Which one should I make?', focus);
      if (me !== run) return; canvas = c; $('.sum', el).src = c.toDataURL('image/jpeg', 0.85); $('#s-go', el).disabled = false;
    };
    $$('[data-k]', el).forEach((b) => (b.onclick = () => pick(b.dataset.k))); pick(kinds[0][0]); $('#s-go', el).onclick = () => canvas && shareCanvas(canvas, 'knit-nook-colors.jpg');
  });
}
// New random colors for every area, keeping the pattern and shape.
function mixColors() {
  const d = db.current, pool = SWATCHES.slice().sort(() => Math.random() - 0.5);
  snap(); if (onShot()) { dress(d, pool.slice(0, slots())); save(); refresh(); panel(); return; }
  if (template()) { d.yarns[d.garment] = yarnsOf().map((_, i) => pool[i]); save(); refresh(); panel(); return; }
  if (d.pattern) d.pattern.palette = d.pattern.palette.map((_, i) => pool[i % pool.length]);
  d.zones = { body: pool[0], sleeves: pool[0], collar: pool[d.pattern ? 0 : 1], cuffs: pool[d.pattern ? 0 : 1], hem: pool[d.pattern ? 0 : 1] };
  save(); refresh(); panel();
}

async function usePhoto(file) {
  const { loadPhoto } = await import('./photo.js');
  let c; try { c = await loadPhoto(file, 1200); c.small = await loadPhoto(file); } catch { toast('That file could not be opened as a photo'); return; }
  ui.photo = c; ui.seg = null; ui.undo = []; ui.compare = false; ui.erase = false; ui.onPhoto = true; ui.mode = 'colors'; ui.white = false; delete db.current.shot; delete db.current.light; showPhoto(); $('.photo')?.classList.add('busy'); panel();
  await new Promise((r) => setTimeout(r, 60)); await readPhoto(c);
}
// Finds the garment at a point of the photo and the colors in it, and starts over with those.
async function readPhoto(c, x, y) {
  const slow = setTimeout(() => toast('Getting the photo tool ready. This only happens the first time.'), 2500);
  const { analyze, enlarge } = await import('./photo.js'), z = Math.min(1, 800 / Math.max(c.width, c.height)), s = c.small || document.createElement('canvas'); // areas are found in a smaller copy
  if (!c.small) { s.width = Math.round(c.width * z); s.height = Math.round(c.height * z); const g = s.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); }
  const found = await import('./look.js').then((m) => m.findGarment(s, x, y)).catch(() => null); clearTimeout(slow); if (ui.photo !== c) return;
  if (found) await import('./waist.js').then((m) => { // trousers and skirts under the sweater are left out, unless you tapped them
    const under = m.waist(s, found), low = under && x !== undefined ? under[Math.min(s.height - 1, Math.floor(y * s.height)) * s.width + Math.min(s.width - 1, Math.floor(x * s.width))] : 0; if (under) for (let i = 0; i < found.length; i++) if (under[i] !== low) found[i] = 0; }).catch(() => {});
  const r = analyze(s, found); if (r) { enlarge(r.seg, c); await Promise.all([import('./bands.js'), import('./motifs.js'), import('./lab.js')]).then(([b, m, { touched }]) => { if (b.tidy(r.seg) || m.small(r.seg)) r.seg.palette.forEach((_, k) => touched(r.seg, k)); }).catch(() => {}); } if (ui.photo !== c) return; $('.photo')?.classList.remove('busy');
  if (!r) { toast('Could not find the garment in this photo. Try one with a plain background.'); panel(); return; }
  const d = db.current; d.garment = 'classic'; d.zones = r.zones; d.pattern = r.pattern; d.shot = r.seg.palette.slice(); d.kept = []; d.still = []; d.feel = ''; d.ask = r.seg.ask || null; d.names = r.seg.names || null; ui.seg = r.seg; ui.share = null; ui.area = 'p0'; studio?.build(); $('.photo')?.closer?.();
  save(); keepShot(); refresh(); panel();
  toast(d.names ? 'Found the stripes. Pick a color for the main yarn, the stripes and what is between them.' : d.shot.length > 1 ? `Found ${d.shot.length} colors. Tap one in the photo, then pick a new one.` : 'Pick a new color for the garment');
}
// The photo on the stage: tap to choose an area, paint in Fix areas, drag the line in Compare, pinch to zoom.
function showPhoto() {
  const stage = $('#stage'); if (!stage) return;
  $('.photo', stage)?.remove();
  if (!ui.photo || !ui.onPhoto) return;
  const box = document.createElement('div'), z = document.createElement('div'), cv = ui.photo; box.className = 'photo'; z.className = 'zoom'; z.style.setProperty('--r', cv.width / cv.height); z.append(cv); box.append(z); stage.append(box);
  let L; import('./lab.js').then((m) => { L = m; box.closer(); });
  const at = { s: 1, x: 0, y: 0 }, put = () => { const w = box.clientWidth, h = box.clientHeight; at.x = Math.min(w * (at.s - 1) / 2, Math.max(-w * (at.s - 1) / 2, at.x)); at.y = Math.min(h * (at.s - 1) / 2, Math.max(-h * (at.s - 1) / 2, at.y)); z.style.transform = `translate(${at.x}px, ${at.y}px) scale(${at.s})`; };
  // start close to the garment, so it fills the stage
  box.closer = () => { if (!L || !ui.seg || at.free || !box.clientHeight) return; const [x, y, w, h] = L.bounds(ui.seg), W = z.clientWidth, H = z.clientHeight; at.s = Math.min(3, Math.max(1, Math.min(box.clientWidth / (w * W * 1.08), box.clientHeight / (h * H * 1.2)))); at.x = (0.5 - x - w / 2) * W * at.s; at.y = (0.5 - y - h / 2) * H * at.s; put(); };
  new ResizeObserver(() => box.closer()).observe(box);
  const pts = new Map(); let act = null, last = null, stay = false, moved = false, pinch = null;
  const spot = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height, cv.width / r.width]; };
  let trail = [];
  const striping = () => (ui.tool === 'same' || ui.tool === 'light' || ui.tool === 'dark');
  const paint = (e) => {
    const [x, y, k] = spot(e), r = [9, 18, 34][ui.brush - 1] * k, to = ui.erase ? 255 : Number(ui.area.slice(1)), from = last || [x, y], n = Math.max(1, Math.ceil(Math.hypot(x - from[0], y - from[1]) / (r * 0.6)));
    if (striping()) { // only mark the way now; the stripe is found when the finger lifts
      const m = Math.max(1, Math.ceil(Math.hypot(x - from[0], y - from[1]) / (r * 0.35))), g = cv.getContext('2d'); for (let i = 1; i <= m; i++) trail.push([from[0] + (x - from[0]) * i / m, from[1] + (y - from[1]) * i / m]); trail.r = r;
      g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = r * 2; g.beginPath(); g.moveTo(...from); g.lineTo(x, y); g.stroke(); last = [x, y]; return;
    }
    for (let i = 1; i <= n; i++) { const b = L.dab(ui.seg, from[0] + (x - from[0]) * i / n, from[1] + (y - from[1]) * i / n, r, to, ui.tool === 'edges', stay); if (b) L.quick(cv, ui.seg, db.current.shot, b); } last = [x, y];
  };
  const cut = (e) => { const r = cv.getBoundingClientRect(); z.style.setProperty('--cut', Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)) + '%'); };
  const two = () => { const [a, b] = [...pts.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  box.onpointerdown = (e) => {
    pts.set(e.pointerId, [e.clientX, e.clientY]); try { box.setPointerCapture(e.pointerId); } catch { /* fine without */ }
    if (pts.size === 2) { if (act === 'paint' && last) undoLab(true); trail = []; act = 'pinch'; last = null; const r = box.getBoundingClientRect(); pinch = { ...two(), at: { ...at }, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; return; }
    if (pts.size > 1 || !ui.seg || !L) return; moved = false; last = null; act = ui.mode === 'fix' ? (ui.pick ? 'pick' : 'paint') : ui.white ? 'white' : ui.compare ? 'cut' : 'tap'; if (act === 'cut') cut(e); if (act === 'paint') { const [x, y] = spot(e); stay = !ui.erase && x >= 0 && y >= 0 && x < cv.width && y < cv.height && ui.seg.alpha[Math.floor(y) * cv.width + Math.floor(x)] === 255; } // a stroke that starts on the garment stays on it
  };
  box.onpointermove = (e) => {
    const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
    if (act === 'pinch') { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size < 2) return; const t = two(), s = Math.min(6, Math.max(1, pinch.at.s * t.d / pinch.d)); at.x = t.x - pinch.cx - (pinch.x - pinch.cx - pinch.at.x) * s / pinch.at.s; at.y = t.y - pinch.cy - (pinch.y - pinch.cy - pinch.at.y) * s / pinch.at.s; at.s = s; at.free = 1; put(); return; }
    if (!moved && Math.hypot(dx, dy) < 6) return;
    if (act === 'paint') { if (!last) { snap(true); const o = spot({ clientX: p[0], clientY: p[1] }); last = [o[0], o[1]]; } moved = true; paint(e); return; }
    moved = true; pts.set(e.pointerId, [e.clientX, e.clientY]); if (act === 'cut') cut(e); else if (act === 'tap' && at.s > 1) { at.x += dx; at.y += dy; at.free = 1; put(); }
  };
  box.onpointerup = box.onpointercancel = (e) => {
    if (!pts.delete(e.pointerId)) return; const was = act; if (pts.size) return; act = null;
    if (was === 'paint') { if (!last) { if (e.type === 'pointercancel') return; snap(true); paint(e); } last = null; if (trail.length) { const path = trail; trail = []; if (path.length < 3 || !(ui.tool === 'same' ? same : trace)(ui.seg, path, path.r, ui.erase ? 255 : Number(ui.area.slice(1)), ui.tool === 'dark')) toast('Swipe along a stripe to pick it out'); } L.touched(ui.seg, ui.erase ? undefined : fresh()); save(); keepShot(); paintPhoto(); $('#st-undo').disabled = false; return; }
    if (was === 'pick' && !moved && e.type !== 'pointercancel') { const [x, y] = spot(e); ui.pick = false; if (x < 0 || y < 0 || x > cv.width || y > cv.height) { panel(); return; } if (ui.seg) cv.getContext('2d').putImageData(ui.seg.orig, 0, 0); ui.undo = []; $('.photo').classList.add('busy'); setTimeout(() => readPhoto(cv, x / cv.width, y / cv.height), 60); return; }
    if (was === 'white' && !moved && e.type !== 'pointercancel') { const [x, y] = spot(e); import('./light.js').then(({ lightAt }) => { const l = x < 0 || y < 0 || x > cv.width || y > cv.height || !ui.seg ? null : lightAt(ui.seg.orig, x, y); if (!l) { toast('That spot is too bright, dark or colorful. Try another white spot'); return; } snap(); db.current.light = l; ui.white = false; save(); refresh(); panel(); toast('Colors now follow the light in the photo'); }); return; }
    if (was !== 'tap' || moved || e.type === 'pointercancel' || !ui.seg) return;
    const [x, y] = spot(e), i = Math.round(y) * cv.width + Math.round(x), k = x >= 0 && y >= 0 && x < cv.width && y < cv.height && ui.seg.alpha[i] === 255 ? ui.seg.labels[i] : 255;
    if (k === 255) { toast('Tap on the garment itself'); return; } ui.area = 'p' + k; ui.mode = 'colors'; panel();
  };
  // a new area gets its real color from what was painted
  const fresh = () => { const k = Number(ui.area.slice(1)); return ui.seg.palette[k] === '#808080' ? k : undefined; };
}

function renderStudio() {
  view.innerHTML = `<div class="studio">
    <div class="head"><h1>Color lab</h1><span class="row"><button class="round" id="st-undo" aria-label="Undo">${I.undo}</button><button class="round" id="st-reset" aria-label="Start over">${I.reset}</button><button class="round" id="st-save" aria-label="Save design">${I.save}</button></span></div>
    <div class="stage" id="stage"><button class="btn sm ghost" id="st-view"></button><button class="round" id="st-cmp" aria-label="Compare before and after" aria-pressed="false">${I.split}</button><button class="round" id="st-mix" aria-label="Random colors">${I.mix}</button></div>
    <input type="file" id="st-file" accept="image/*" hidden>
    <div class="st-tabs" id="st-tabs" role="tablist"></div>
    <div class="panel" id="st-body"></div>
  </div>`;
  $('#st-file').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) usePhoto(f); };
  $('#st-view').onclick = () => { if (!ui.photo) { $('#st-file').click(); return; } ui.onPhoto = !ui.onPhoto; ui.compare = false; showPhoto(); panel(); };
  $('#st-undo').onclick = () => undoLab(); $('#st-cmp').onclick = () => { ui.compare = !ui.compare; panel(); };
  $('#st-mix').onclick = mixColors;
  $('#st-reset').onclick = () => { snap(); clearTimeout(shotT); fileDel('lab'); db.lab = 0; ui.undo = []; ui.compare = false; ui.mode = 'colors'; db.current = DEFAULT_DESIGN(); ui.photo = null; ui.seg = null; ui.onPhoto = false; ui.area = 'body'; save(); showPhoto(); if (studio) { studio.design = db.current; studio.build(); } panel(); toast('Started over'); };
  $('#st-save').onclick = async () => {
    if (!studio) return; const seg = onShot() ? ui.seg : null, L = seg && await import('./lab.js');
    const thumb = seg ? L.thumb(seg, db.current.shot, 0.8, db.current.feel, db.current.still) : studio.snapshot();
    sheet(`<h2>Save design</h2><img src="${thumb}" alt="" style="width:55%;align-self:center"><form class="stack"><label class="field">Name<input id="f-dname" required value="${esc((GARMENTS[db.current.garment] || GARMENTS.classic).label)} ${db.designs.length + 1}" autocomplete="off"></label><button class="btn block">Save to My designs</button></form>`, (el, close) => {
      $('form', el).addEventListener('submit', (e) => {
        e.preventDefault();
        const id = uid(); if (seg) L.pack(seg).then((b) => filePut(id + ':photo', b)).catch(() => toast('The photo could not be saved with the design'));
        db.designs.push({ id, photo: !!seg, at: Date.now(), name: $('#f-dname', el).value.trim() || 'Design', thumb, design: structuredClone(db.current) });
        save(); close(); toast('Saved to Patterns → My designs');
      });
    });
  };
  if (!ui.photo && db.lab && db.current.shot) openShot('lab').then((ok) => { if (ok && tab === 'studio') { showPhoto(); paintPhoto(); panel(); } }).catch(() => {});
  panel(); showPhoto();
  const stage = $('#stage');
  import('./sweater.js').then(({ Sweater }) => {
    if (tab !== 'studio' || !stage.isConnected) return;
    studio = new Sweater(stage, db.current, (area) => { ui.area = area; ui.mode = 'colors'; panel(); });
  }).catch(() => toast('The studio could not be loaded'));
}

/* ---------- routing ---------- */
function render() {
  if (studio && tab !== 'studio') { studio.dispose(); studio = null; }
  if (tab === 'studio' && studio) { panel(); return; }
  view.classList.toggle('studio-on', tab === 'studio');
  $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  const y = view.scrollTop; screens[tab](); view.scrollTop = y;
  $$('[data-go]', view).forEach((b) => (b.onclick = () => go(b.dataset.go)));
}
function go(t, id = null) {
  if (!screens[t]) t = 'home';
  if (t !== tab || id !== ui.open) { ui.q = ''; view.scrollTop = 0; }
  tab = t; ui.open = id; guard(); history.replaceState(history.state || { root: 1 }, '', '#' + t + (id ? '/' + id : '')); render();
}
$$('#tabs button').forEach((b) => (b.onclick = () => go(b.dataset.tab)));
const fromHash = () => { const [t, id] = location.hash.slice(1).split('/'); go(t || 'home', id || null); };
// The phone's back button: close what is open, then go to the list, then home, and only then leave the app.
// guard() keeps one extra history entry above the first one for as long as there is something to go back from.
function guard() { if (!history.state?.up && (ui.open || tab !== 'home' || $('.scrim, .viewer'))) history.pushState({ up: 1 }, '', location.hash); }
window.addEventListener('popstate', (e) => {
  if (!e.state) { history.replaceState({ root: 1 }, ''); fromHash(); return; } // the address was changed by hand
  if (e.state.up) { guard(); render(); return; }
  const top = $$('.viewer').at(-1);
  const cam = $('.viewer.cam, .viewer.over'); if (cam && $('.scrim')) { $('[data-x]', cam).click(); guard(); return; } // back to the form behind the camera
  if ($('.scrim')) { $('#sheet-root').innerHTML = ''; go(tab, ui.open); } else if (top) { $('[data-x]', top).click(); go(tab, ui.open); } else go(ui.open ? tab : 'home');
});
history.replaceState(history.state || { root: 1 }, '', location.href);
fromHash();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // A new version takes over quietly when nothing is open; otherwise the next time the app is opened.
  let had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !$('.scrim, .viewer') && !ui.photo && !adding) location.reload(); had = true; });
  navigator.serviceWorker.register('sw.js').then((r) => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
}
