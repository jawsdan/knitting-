// Knit Nook: faner, lagring og skjermer. 3D-studioet lastes ved behov.
const KEY = 'knitnook.v1';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const round = (n) => Math.round(n * 100) / 100;
const fmt = (n) => String(round(Number(n) || 0)).replace('.', ',');

const DEFAULT_DESIGN = () => ({
  fit: 'regular', length: 'regular', neck: 'crew', pattern: null,
  zones: { body: '#7f9fe0', sleeves: '#7f9fe0', collar: '#7f9fe0', cuffs: '#7f9fe0', hem: '#7f9fe0' },
});

let db = { name: '', projects: [], yarn: [], mats: [], tools: [], patterns: [], designs: [], current: DEFAULT_DESIGN() };
try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* start på nytt */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Lagringen er full. Slett et lagret design for å få plass.'); } };

// Lagrede verdier er på engelsk (gamle data virker fortsatt). Dette er det som vises.
const NO = {
  Knitting: 'Strikking', Crochet: 'Hekling', Sewing: 'Sying', Felting: 'Filting og toving', Other: 'Annet',
  'In progress': 'I gang', Planned: 'Planlagt', Finished: 'Ferdig',
  Unspecified: 'Ikke satt', Beginner: 'Nybegynner', Easy: 'Lett', Intermediate: 'Middels', Advanced: 'Avansert', Expert: 'Ekspert',
  Sweater: 'Genser', Cardigan: 'Jakke', Top: 'Topp', Dress: 'Kjole', Skirt: 'Skjørt', Trousers: 'Bukse', Hat: 'Lue', Socks: 'Sokker', Scarf: 'Skjerf', 'Scarf or shawl': 'Skjerf eller sjal', Mittens: 'Votter', Blanket: 'Teppe', Bag: 'Veske', Toy: 'Leke eller figur', Home: 'Til hjemmet', Picture: 'Bilde',
  'Circular needles': 'Rundpinne', 'Straight needles': 'Rette pinner', 'Double-pointed': 'Strømpepinner', 'Crochet hook': 'Heklenål', 'Sewing machine': 'Symaskin', 'Felting needle': 'Filtenål',
};
const no = (x) => NO[x] || x || '';
const CRAFTS = ['Knitting', 'Crochet', 'Sewing', 'Felting', 'Other'];
const UNIT = { Knitting: 'Rad', Crochet: 'Omgang', Sewing: 'Steg', Felting: 'Steg', Other: 'Steg' };
const WEIGHTS = ['Lace', 'Fingering', 'Sport', 'DK', 'Worsted', 'Aran', 'Bulky'];

for (const p of db.projects) { // eldre prosjekter hadde bare ett tall
  p.counters ||= [{ id: uid(), name: UNIT[p.craft] || 'Rad', n: p.rows || 0, goal: 0 }];
  p.uses ||= []; p.photos ||= []; p.log ||= []; p.ms ||= 0;
}

const view = $('#view');
let tab = 'home', studio = null, ui = { stash: 'yarn', q: '', sort: 'new', mode: 'colors', area: 'body', photo: null, open: null, filter: 'all' };

/* ---------- icons ---------- */
const I = {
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
  yarn: '<svg viewBox="0 0 64 64"><circle cx="30" cy="30" r="22" fill="#d9603b"/><g fill="none" stroke="#8f2d1c" stroke-width="2.6" stroke-linecap="round"><path d="M12 22c12-8 30-8 40 2M9 32c14-9 34-8 43 3M12 42c12-8 28-7 37 1M22 10c-6 12-5 30 4 41M34 8c-7 13-6 31 3 43M45 13c-6 10-5 26 2 35"/><path d="M40 50c6 6 14 8 20 4"/></g></svg>',
  sweater: '<svg viewBox="0 0 64 64"><path d="M24 8c2 3 5 5 8 5s6-2 8-5l16 8-5 14-6-2v28H19V28l-6 2-5-14z" fill="#7f9fe0" stroke="#4c66a8" stroke-width="2.5" stroke-linejoin="round"/><path d="M19 50h26M24 8c2 5 5 7 8 7s6-2 8-7" fill="none" stroke="#4c66a8" stroke-width="2.5"/></svg>',
  needle: '<svg viewBox="0 0 24 24"><path d="m4 20 13-13 1.5 1.5-13 13zM18 3a2 2 0 1 1 3 3 2 2 0 0 1-3-3z"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M11 6.500C9 5 6 4.5 3 5v13c3-.5 6 0 8 1.500zm2 0C15 5 18 4.5 21 5v13c-3-.5-6 0-8 1.500z"/></svg>',
};

/* ---------- hjelpere ---------- */
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}

function sheet(html, mount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="scrim"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  const close = () => { root.innerHTML = ''; };
  $('.scrim', root).addEventListener('click', (e) => { if (e.target.classList.contains('scrim')) close(); });
  mount?.($('.sheet', root), close);
  return close;
}
// Første trykk ber om bekreftelse, andre utfører.
function confirmTap(btn, fn) {
  btn?.addEventListener('click', () => {
    if (btn.dataset.sure) { fn(); return; }
    const old = btn.innerHTML; btn.dataset.sure = 1; btn.textContent = 'Trykk igjen for å bekrefte';
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.sure; btn.innerHTML = old; } }, 3500);
  });
}

function formSheet({ title, fields, value = {}, onSave, onDelete, intro = '' }) {
  const f = fields.map((x) => {
    const v = value[x.key] ?? x.def ?? '';
    const input = x.type === 'select'
      ? `<select id="f-${x.key}" name="${x.key}">${x.options.map((o) => { const [k, l] = Array.isArray(o) ? o : [o, no(o)]; return `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`
      : x.type === 'textarea'
        ? `<textarea id="f-${x.key}" name="${x.key}" rows="3" placeholder="${esc(x.ph || '')}">${esc(v)}</textarea>`
        : `<input id="f-${x.key}" name="${x.key}" type="${x.type || 'text'}" value="${esc(v)}" placeholder="${esc(x.ph || '')}" ${x.req ? 'required' : ''} ${x.type === 'number' ? 'min="0" step="any" inputmode="decimal"' : ''} autocomplete="off">`;
    return `<label class="field">${esc(x.label)}${input}</label>`;
  });
  const out = [];
  for (let i = 0; i < fields.length; i++) {
    if (fields[i].half && fields[i + 1]?.half) { out.push(`<div class="two">${f[i]}${f[i + 1]}</div>`); i++; } else out.push(f[i]);
  }
  sheet(`<h2>${esc(title)}</h2>${intro}<form class="stack">${out.join('')}
    <button class="btn block" type="submit">Lagre</button>
    ${onDelete ? '<button class="btn sm danger block" type="button" data-del>Slett</button>' : ''}</form>`, (el, close) => {
    $('form', el).addEventListener('submit', (e) => {
      e.preventDefault();
      const o = Object.fromEntries(new FormData(e.target));
      for (const x of fields) if (x.type === 'number') o[x.key] = Number(o[x.key]) || 0;
      close(); onSave(o); save(); render();
    });
    confirmTap($('[data-del]', el), () => { close(); onDelete(); save(); render(); });
  });
}

const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'God natt' : h < 12 ? 'God morgen' : h < 18 ? 'God dag' : 'God kveld'; };
const statusPill = (s) => `<span class="pill ${s === 'In progress' ? 'wip' : s === 'Finished' ? '' : 'idle'}">${esc(no(s))}</span>`;
const searchBar = (ph) => `<div class="search"><label>${I.search}<input id="q" type="search" placeholder="${ph}" value="${esc(ui.q)}" aria-label="${ph}"></label>
  <button class="sq" id="sort" aria-label="Bytt sortering">${I.sort}</button></div>`;
const sorted = (list, key = 'name') => {
  const q = ui.q.trim().toLowerCase();
  const l = list.filter((x) => !q || ['name', 'designer', 'brand', 'yarn', 'notes', 'kind', 'craft', 'weight', 'size'].some((k) => typeof x[k] === 'string' && `${x[k]} ${no(x[k])}`.toLowerCase().includes(q)));
  return ui.sort === 'az' ? l.sort((a, b) => (a[key] || '').localeCompare(b[key] || '', 'no')) : l.sort((a, b) => (b.at || 0) - (a.at || 0));
};
function bindSearch() {
  const q = $('#q');
  q?.addEventListener('input', () => { ui.q = q.value; const pos = q.selectionStart; render(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); });
  $('#sort')?.addEventListener('click', () => { ui.sort = ui.sort === 'new' ? 'az' : 'new'; toast(ui.sort === 'new' ? 'Nyeste først' : 'A til Å'); render(); });
}
const chips = (opts, cur, attr) => `<div class="scroller flush">${opts.map(([k, l]) => `<button class="chip ${k === cur ? 'on' : ''}" data-${attr}="${k}">${esc(l)}</button>`).join('')}</div>`;

/* ---------- filer (PDF, tekst og bilder ligger i IndexedDB) ---------- */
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
async function addPhoto(p, file) {
  try {
    const id = 'img-' + uid();
    await filePut(id, await shrink(file, 1400)); p.photos.push(id);
    p.thumb = await shrink(file, 160, 0.7); save(); return true;
  } catch { toast('Bildet kunne ikke lagres'); return false; }
}
async function shareCanvas(canvas, name) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92)), file = new File([blob], name, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* avbrutt */ } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/* ---------- lager ---------- */
const META = {
  yarn: { list: 'yarn', title: 'Mitt garn', one: 'garn', amount: 'skeins', unit: () => 'nøster' },
  mats: { list: 'mats', title: 'Stoff og ull', one: 'materiale', amount: 'amount', unit: (x) => x.unit || 'm' },
  tools: { list: 'tools', title: 'Mine verktøy', one: 'verktøy' },
};
const STASH_FIELDS = {
  yarn: [
    { key: 'name', label: 'Navn', ph: 'Myk merino', req: true }, { key: 'brand', label: 'Merke', ph: 'Sandnes Garn' },
    { key: 'color', label: 'Farge', type: 'color', def: '#b8434a', half: true }, { key: 'skeins', label: 'Antall nøster', type: 'number', def: 1, half: true },
    { key: 'weight', label: 'Tykkelse', type: 'select', options: WEIGHTS, def: 'DK', half: true }, { key: 'meters', label: 'Meter per nøste', type: 'number', half: true },
  ],
  mats: [
    { key: 'name', label: 'Navn', ph: 'Blå lin', req: true },
    { key: 'kind', label: 'Type', type: 'select', options: ['Stoff', 'Kardet ull', 'Filt', 'Tråd', 'Glidelås og knapper', 'Annet'], half: true }, { key: 'color', label: 'Farge', type: 'color', def: '#7f9fe0', half: true },
    { key: 'amount', label: 'Mengde', type: 'number', def: 1, half: true }, { key: 'unit', label: 'Enhet', type: 'select', options: ['m', 'g', 'stk'], half: true },
  ],
  tools: [
    { key: 'name', label: 'Verktøy', ph: 'Bambuspinner', req: true },
    { key: 'kind', label: 'Type', type: 'select', options: ['Circular needles', 'Straight needles', 'Double-pointed', 'Crochet hook', 'Sewing machine', 'Felting needle', 'Other'], half: true }, { key: 'size', label: 'Størrelse', ph: '4 mm / 80 cm', half: true },
  ],
};
function editStash(kind, x) {
  formSheet({
    title: x ? x.name : `Legg til ${META[kind].one}`, value: x, fields: STASH_FIELDS[kind],
    onSave: (o) => { if (x) Object.assign(x, o); else db[kind].push({ id: uid(), at: Date.now(), ...o }); toast('Lagret'); },
    onDelete: x ? () => { db[kind] = db[kind].filter((y) => y !== x); } : null,
  });
}
const stashItem = (u) => db[u.t]?.find((x) => x.id === u.id);

// Holder lageret til denne oppskriften? null = oppskriften mangler tall å regne med.
function match(pt) {
  const need = Number(pt.meters) || 0, fab = Number(pt.fabric) || 0;
  if (!need && !fab) return null;
  const msg = []; let ok = true, best = null;
  if (need) {
    const c = db.yarn.filter((y) => (!pt.weight || y.weight === pt.weight) && y.meters > 0 && y.skeins > 0).map((y) => ({ y, m: y.meters * y.skeins })).sort((a, b) => a.m - b.m);
    const one = c.find((x) => x.m >= need), sum = c.reduce((s, x) => s + x.m, 0);
    if (one) { best = one.y; msg.push(`Du har nok ${one.y.name} (${fmt(one.m)} av ${fmt(need)} m)`); }
    else { ok = false; msg.push(sum >= need ? 'Du har nok garn til sammen, men ikke nok av ett og samme' : `Du mangler ${fmt(need - sum)} m garn${pt.weight ? ` i ${pt.weight}` : ''}`); }
  }
  if (fab) {
    const top = db.mats.filter((m) => m.kind === 'Stoff' && m.unit === 'm').sort((a, b) => b.amount - a.amount)[0];
    if (top && top.amount >= fab) msg.push(`Du har nok ${top.name}`); else { ok = false; msg.push(`Du mangler ${fmt(fab - (top?.amount || 0))} m stoff`); }
  }
  return { ok, best, text: msg.join('. ') };
}

/* ---------- prosjekter ---------- */
const spent = (p) => (p.ms || 0) + (p.started ? Date.now() - p.started : 0);
const clock = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600); return `${h}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const hours = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} t ${m % 60} min`; };
const stopTimer = (p) => { if (p.started) { p.ms = spent(p); p.started = 0; } };
function toggleTimer(p) {
  if (p.started) stopTimer(p); else { db.projects.forEach(stopTimer); p.started = Date.now(); }
  save();
}
function count(p, c, d) {
  const to = Math.max(0, c.n + d); if (to === c.n) return;
  p.log = [...(p.log || []).slice(-49), { c: c.id, n: c.n }]; c.n = to; save(); navigator.vibrate?.(8);
  if (c.goal && to === c.goal && d > 0) toast(`${c.name}: målet på ${c.goal} er nådd!`);
}
function undo(p) {
  const l = p.log.pop(), c = l && p.counters.find((x) => x.id === l.c);
  if (!c) { toast('Ingenting å angre'); return; }
  c.n = l.n; save(); render(); toast(`${c.name} er tilbake på ${c.n}`);
}

function editProject(p, preset = {}) {
  const pats = [['', 'Ingen'], ...db.patterns.map((x) => [x.id, x.name])];
  formSheet({
    title: p ? 'Rediger prosjekt' : 'Nytt prosjekt', value: p || { status: 'In progress', ...preset },
    fields: [
      { key: 'name', label: 'Navn', ph: 'Blå raglangenser', req: true },
      { key: 'craft', label: 'Håndverk', type: 'select', options: CRAFTS, half: true },
      { key: 'status', label: 'Status', type: 'select', options: p?.status === 'Finished' ? ['Finished'] : ['In progress', 'Planned'], half: true },
      { key: 'patternId', label: 'Oppskrift', type: 'select', options: pats },
      { key: 'recipient', label: 'Til hvem', ph: 'Meg selv', half: true }, { key: 'due', label: 'Frist', type: 'date', half: true },
      { key: 'needles', label: 'Pinner, nål eller verktøy', ph: '4 mm rundpinne' },
      { key: 'notes', label: 'Notater', type: 'textarea', ph: 'Strikkefasthet, størrelse, endringer…' },
    ],
    onSave: (o) => {
      if (p) { Object.assign(p, o); toast('Lagret'); return; }
      const n = { id: uid(), at: Date.now(), ms: 0, uses: [], photos: [], log: [], ...preset, ...o, counters: [{ id: uid(), name: UNIT[o.craft], n: 0, goal: 0 }] };
      db.projects.push(n); go('projects', n.id); toast('Prosjektet er lagt til');
    },
    onDelete: p ? () => { p.photos.forEach(fileDel); db.projects = db.projects.filter((x) => x !== p); go('projects'); } : null,
  });
}
function editCounter(p, c) {
  formSheet({
    title: c ? c.name : 'Ny teller', value: c,
    fields: [{ key: 'name', label: 'Navn', ph: 'Erme, mønsterrapport…', req: true }, { key: 'n', label: 'Står på', type: 'number', def: 0, half: true }, { key: 'goal', label: 'Mål (valgfritt)', type: 'number', half: true }],
    onSave: (o) => {
      o.n = Math.round(o.n); o.goal = Math.round(o.goal);
      if (!c) p.counters.push({ id: uid(), ...o });
      else { if (o.n !== c.n) p.log = [...p.log.slice(-49), { c: c.id, n: c.n }]; Object.assign(c, o); }
    },
    onDelete: c && p.counters.length > 1 ? () => { p.counters = p.counters.filter((x) => x !== c); } : null,
  });
}
function addUse(p) {
  const free = ['yarn', 'mats'].flatMap((t) => db[t].filter((x) => !p.uses.some((u) => u.id === x.id)).map((x) => [`${t}:${x.id}`, `${x.name} (${fmt(x[META[t].amount])} ${META[t].unit(x)})`]));
  if (!free.length) { toast('Legg inn garn eller stoff i lageret først'); return; }
  formSheet({
    title: 'Hent fra lageret', fields: [{ key: 'ref', label: 'Materiale', type: 'select', options: free }, { key: 'n', label: 'Hvor mye regner du med å bruke?', type: 'number', def: 1 }],
    onSave: (o) => { const [t, id] = o.ref.split(':'); p.uses.push({ t, id, n: o.n, name: stashItem({ t, id }).name }); },
  });
}
function finish(p) {
  stopTimer(p); save();
  const rows = p.uses.map((u, i) => { const x = stashItem(u); return x ? `<label class="field">${esc(x.name)}: brukt (${esc(META[u.t].unit(x))}, du har ${fmt(x[META[u.t].amount])})<input name="u${i}" type="number" min="0" step="any" inputmode="decimal" value="${u.n}"></label>` : ''; }).join('');
  sheet(`<h2>Ferdig!</h2><p class="sub">${esc(p.name)}</p><form class="stack">
    <label class="attach" for="f-photo">${I.camera}<span id="ph-l">Legg til bilde av resultatet</span></label><input type="file" id="f-photo" accept="image/*" hidden>
    ${rows ? `<p class="muted">Dette trekkes fra lageret ditt:</p>${rows}` : '<p class="muted">Ingen materialer er koblet til prosjektet, så lageret endres ikke.</p>'}
    <button class="btn block">Fullfør prosjektet</button></form>`, (el, close) => {
    let file = null;
    $('#f-photo', el).onchange = (e) => { file = e.target.files[0] || file; if (file) $('#ph-l', el).textContent = file.name; };
    $('form', el).onsubmit = async (e) => {
      e.preventDefault(); $('.btn', e.target).disabled = true;
      if (file) await addPhoto(p, file);
      p.uses.forEach((u, i) => {
        const x = stashItem(u), k = META[u.t].amount, v = Number(e.target.elements[`u${i}`]?.value) || 0; if (!x) return;
        u.n = v; u.taken = Math.min(v, x[k]); x[k] = round(x[k] - u.taken);
      });
      p.status = 'Finished'; p.doneAt = Date.now(); save(); close(); render(); summary(p);
    };
  });
}
function reopen(p) { // materialene legges tilbake, så de ikke trekkes to ganger
  p.uses.forEach((u) => { const x = stashItem(u); if (x && u.taken) x[META[u.t].amount] = round(x[META[u.t].amount] + u.taken); delete u.taken; });
  p.status = 'In progress'; delete p.doneAt; save(); render(); toast('Prosjektet er åpnet igjen, og materialene er tilbake på lageret');
}
async function summary(p) {
  const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); await document.fonts.load('60px "Bowlby One"').catch(() => {});
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#b5d6f7'); g.addColorStop(0.6, '#f7ebe4'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  let img = null; try { const last = p.photos.at(-1); if (last) img = await loadImage(await fileGet(last)); } catch { /* uten bilde */ }
  x.save(); x.beginPath(); x.roundRect(60, 60, W - 120, 760, 48); x.clip();
  if (img) { const s = Math.max((W - 120) / img.width, 760 / img.height), w = img.width * s, h = img.height * s; x.drawImage(img, W / 2 - w / 2, 440 - h / 2, w, h); }
  else { x.fillStyle = '#f3b8b8'; x.fillRect(60, 60, W - 120, 760); x.drawImage(await loadImage('data:image/svg+xml,' + encodeURIComponent(I.yarn.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="420" height="420"'))), W / 2 - 210, 230, 420, 420); }
  x.restore();
  x.fillStyle = '#6b1d22'; x.textAlign = 'center';
  let fs = 70; do { x.font = `${fs}px "Bowlby One", sans-serif`; fs -= 4; } while (x.measureText(p.name).width > W - 140 && fs > 26);
  x.fillText(p.name, W / 2, 930);
  const total = p.counters.reduce((s, k) => s + k.n, 0), used = p.uses.filter((u) => u.taken).map((u) => `${fmt(u.taken)} ${u.t === 'yarn' ? 'nøster' : stashItem(u)?.unit || ''} ${u.name}`);
  const stats = [[hours(spent(p)), 'brukt tid'], [String(total), (UNIT[p.craft] === 'Rad' ? 'rader' : UNIT[p.craft] === 'Omgang' ? 'omganger' : 'steg')], [new Date(p.doneAt || Date.now()).toLocaleDateString('no-NO', { day: 'numeric', month: 'short', year: 'numeric' }), 'ferdig']];
  stats.forEach(([a, b], i) => { const cx = W / 6 + (i * W) / 3; x.font = '700 42px system-ui, sans-serif'; x.fillStyle = '#6b1d22'; x.fillText(a, cx, 1040); x.font = '32px system-ui, sans-serif'; x.fillStyle = '#b8434a'; x.fillText(b, cx, 1088); });
  x.font = '32px system-ui, sans-serif'; used.slice(0, 3).forEach((t, i) => x.fillText(t.length > 55 ? t.slice(0, 54) + '…' : t, W / 2, 1170 + i * 46));
  sheet(`<h2>Oppsummering</h2><img class="sum" src="${c.toDataURL('image/jpeg', 0.85)}" alt="Oppsummering av ${esc(p.name)}"><button class="btn block" id="share">Del eller lagre bildet</button>`, (el) => { $('#share', el).onclick = () => shareCanvas(c, 'oppsummering.jpg'); });
}

function projectPage(p) {
  const pt = db.patterns.find((x) => x.id === p.patternId), done = p.status === 'Finished';
  view.innerHTML = `<div class="page">
    <div class="top"><button class="round" id="back" aria-label="Tilbake">${I.back}</button>${statusPill(p.status)}<button class="round" id="edit" aria-label="Rediger">${I.pen}</button></div>
    <div><h1>${esc(p.name)}</h1><p class="sub">${esc([no(p.craft), p.needles, p.recipient && `til ${p.recipient}`, p.due && !done && `frist ${new Date(p.due).toLocaleDateString('no-NO')}`].filter(Boolean).join(' · '))}</p></div>
    ${done ? `<button class="btn block" id="sum">Se oppsummering</button>` : `<div class="card timer"><div><b id="clock">${clock(spent(p))}</b><span>brukt tid</span></div><button class="btn sm ${p.started ? 'ghost' : ''}" id="time">${p.started ? 'Pause' : 'Start tidtaking'}</button></div>`}
    ${pt ? `<div class="card item"><span class="dot">${I.book}</span><button class="txt" id="pt"><b>${esc(pt.name)}</b><span>${p.guide ? `Steg ${p.guide.step + 1}${p.guide.of ? ` av ${p.guide.of}` : ''}` : 'Oppskrift'}</span></button><button class="btn sm" id="guide">Følg</button></div>` : ''}
    <div class="head"><h2>Tellere</h2><span class="row">${done ? '' : `<button class="btn sm ghost" id="undo">Angre</button><button class="btn sm" id="newc">+ Ny</button>`}</span></div>
    ${p.counters.map((c) => `<div class="card cnt"><button class="cnt-h" data-ce="${c.id}"><b>${esc(c.name)}</b><span>${c.goal ? `mål ${c.goal}` : 'endre'}</span></button>
      <div class="counter"><button class="minus" data-c="${c.id}" data-d="-1" aria-label="${esc(c.name)} minus 1" ${done ? 'disabled' : ''}>−</button><b>${c.n}</b><button data-c="${c.id}" data-d="1" aria-label="${esc(c.name)} pluss 1" ${done ? 'disabled' : ''}>+</button></div>
      ${c.goal ? `<div class="bar"><i style="width:${Math.min(100, (c.n / c.goal) * 100)}%"></i></div>` : ''}</div>`).join('')}
    <div class="head"><h2>Materialer</h2>${done ? '' : '<button class="btn sm" id="use">+ Fra lager</button>'}</div>
    ${p.uses.length ? `<div class="list">${p.uses.map((u, i) => { const x = stashItem(u); return `<div class="card item"><span class="dot" style="background:${esc(x?.color || '#ccc')}"></span><span class="txt"><b>${esc(x?.name || u.name)}</b><span>${done ? 'brukte' : 'bruker'} ${fmt(done ? u.taken ?? u.n : u.n)} ${x ? esc(META[u.t].unit(x)) : ''}${x ? ` · ${fmt(x[META[u.t].amount])} på lager` : ' · slettet fra lageret'}</span></span>${done ? '' : `<button class="x" data-ru="${i}" aria-label="Fjern">${I.close}</button>`}</div>`; }).join('')}</div>` : `<p class="muted">${esc(p.yarn || 'Koble til garn eller stoff, så trekkes det fra lageret når du er ferdig.')}</p>`}
    <div class="head"><h2>Bilder</h2><label class="btn sm" for="ph">+ Bilde</label><input type="file" id="ph" accept="image/*" hidden></div>
    <div class="grid3">${p.photos.map((id) => `<button data-ph="${id}" aria-label="Vis bilde"></button>`).join('')}</div>
    ${p.notes ? `<h2>Notater</h2><p class="notes">${esc(p.notes)}</p>` : ''}
    ${done ? '<button class="btn ghost block" id="reopen">Åpne prosjektet igjen</button>' : '<button class="btn hot block" id="done">Jeg er ferdig!</button>'}
  </div>`;
  const on = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
  on('back', () => go(tab)); on('edit', () => editProject(p));
  on('time', () => { toggleTimer(p); render(); }); on('undo', () => undo(p)); on('newc', () => editCounter(p));
  on('use', () => addUse(p)); on('done', () => finish(p)); on('sum', () => summary(p)); on('reopen', () => reopen(p));
  on('pt', () => go('patterns', pt.id)); on('guide', () => openGuide(pt, p));
  $$('[data-c]').forEach((b) => (b.onclick = () => { count(p, p.counters.find((c) => c.id === b.dataset.c), Number(b.dataset.d)); render(); }));
  if (!done) $$('[data-ce]').forEach((b) => (b.onclick = () => editCounter(p, p.counters.find((c) => c.id === b.dataset.ce))));
  $$('[data-ru]').forEach((b) => (b.onclick = () => { p.uses.splice(Number(b.dataset.ru), 1); save(); render(); }));
  $('#ph').onchange = async (e) => { if (e.target.files[0] && await addPhoto(p, e.target.files[0])) render(); };
  $$('[data-ph]').forEach(async (b) => {
    const id = b.dataset.ph, src = await fileGet(id).catch(() => null); if (!src) return;
    b.style.backgroundImage = `url(${src})`;
    b.onclick = () => sheet(`<img class="sum" src="${src}" alt=""><button class="btn sm danger block" data-del>Slett bildet</button>`, (el, close) => confirmTap($('[data-del]', el), () => { fileDel(id); p.photos = p.photos.filter((x) => x !== id); if (!p.photos.length) delete p.thumb; save(); close(); render(); }));
  });
}
setInterval(() => { const el = $('#clock'), p = db.projects.find((x) => x.id === ui.open); if (el && p?.started) el.textContent = clock(spent(p)); }, 1000);

/* ---------- oppskrifter ---------- */
async function openPdf(p, buf) {
  try { buf = buf || await fileGet(p.id); } catch { buf = null; }
  if (!buf) { toast('PDF-en ligger ikke på denne enheten'); return; }
  const el = document.createElement('div'); el.className = 'viewer';
  el.innerHTML = `<header><button class="round" data-x aria-label="Lukk">${I.close}</button><b>${esc(p.name || 'Oppskrift')}</b><span class="row"><button class="round" data-z="-1" aria-label="Zoom ut">${I.minus}</button><button class="round" data-z="1" aria-label="Zoom inn">${I.plus}</button></span></header><div class="pages"><p class="sub it">Åpner PDF-en…</p></div>`;
  document.body.append(el);
  const box = $('.pages', el); let zoom = 1, handle = null;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if ('x' in b.dataset) { handle?.close(); el.remove(); }
    if (b.dataset.z) { zoom = Math.max(1, Math.min(3, zoom + Number(b.dataset.z) * 0.5)); box.style.setProperty('--z', zoom); }
  });
  try {
    const { view: show } = await import('./pdf.js');
    box.innerHTML = '';
    handle = await show(buf, box);
    if (!el.isConnected) handle.close();
  } catch { box.innerHTML = '<p class="sub">PDF-en kunne ikke åpnes.</p>'; }
}

const textKey = (id) => id + ':text';
async function patternText(pt) {
  const t = await fileGet(textKey(pt.id)).catch(() => null); if (t) return t;
  const buf = pt.pdf && await fileGet(pt.id).catch(() => null); if (!buf) return '';
  const s = await (await import('./pdf.js')).text(buf);
  if (s.trim().length > 80) { await filePut(textKey(pt.id), s).catch(() => {}); return s; }
  return '';
}
// Guiden: ett steg om gangen, med tallene for din størrelse og forklaring på forkortelser.
async function openGuide(pt, project) {
  const G = await import('./guide.js'), holder = project || pt;
  let text = ''; try { text = await patternText(pt); } catch { /* håndteres under */ }
  const el = document.createElement('div'); el.className = 'viewer guide'; document.body.append(el);
  const close = () => { el.remove(); render(); };
  const head = `<header><button class="round" data-x aria-label="Lukk">${I.close}</button><b>${esc(pt.name)}</b>${pt.pdf ? '<button class="btn sm" data-pdf>PDF</button>' : ''}</header>`;
  const paste = () => {
    el.innerHTML = `${head}<div class="pages pad"><h2>Lim inn oppskriften</h2><p class="muted">${pt.pdf ? 'Fant ingen tekst i PDF-en. Den er trolig skannet eller laget som bilder. Lim inn teksten her for å bruke guiden.' : 'Oppskriften har ingen PDF. Lim inn eller skriv teksten her.'}</p><textarea id="g-text" rows="14">${esc(text)}</textarea><button class="btn block" data-save>Lag guide</button></div>`;
  };
  if (!text) paste();
  let steps, lang, sizes, g;
  const start = () => {
    steps = G.splitSteps(text); lang = G.language(text);
    sizes = G.parseSizes(pt.sizes); if (!sizes.length) sizes = G.findSizes(text);
    g = holder.guide ||= { step: 0, size: 0 };
    g.step = Math.min(g.step, Math.max(0, steps.length - 1)); g.of = steps.length; if (g.size >= sizes.length) g.size = 0;
    if (steps[g.step]?.head && g.step < steps.length - 1) g.step++;
    save(); paint(true);
  };
  const paint = (jump) => {
    const c = project?.counters[0], part = (t) => G.pickSize(t, sizes.length, g.size).map((x) => (x.hit ? `<mark>${esc(x.t)}</mark>` : esc(x.t))).join('');
    const top = $('.pages', el)?.scrollTop || 0;
    el.innerHTML = `${head}<div class="g-bar"><div class="bar"><i style="width:${((g.step + 1) / steps.length) * 100}%"></i></div>
      ${sizes.length ? `<div class="scroller">${sizes.map((s, i) => `<button class="chip ${i === g.size ? 'on' : ''}" data-size="${i}">${esc(s)}</button>`).join('')}</div>` : '<button class="link" data-sizes>Fant ingen størrelser. Legg dem inn selv</button>'}</div>
      <div class="pages pad">${steps.map((s, i) => {
        if (s.head) return `<h3 class="g-head">${esc(s.t)}</h3>`;
        const cur = i === g.step, body = part(s.t), ex = cur ? G.explain(s.t, pt.craft || 'Knitting', lang) : [];
        return `<div class="step ${cur ? 'cur' : i < g.step ? 'past' : ''}" data-i="${i}" role="button" tabindex="0"><p>${body}</p>${cur && body.includes('<mark>') ? `<small>I oppskriften: ${esc(s.t)}</small>` : ''}${ex.length ? `<dl>${ex.map((x) => `<dt>${esc(x.term)}</dt><dd>${esc(x.say)}</dd>`).join('')}</dl>` : ''}</div>`;
      }).join('')}<button class="link" data-edit>Rett teksten</button><p class="muted">Guiden leses automatisk og kan ta feil. Sjekk mot originalen ved tvil.</p></div>
      <footer><button class="btn sm ghost" data-go-step="-1">Forrige</button>${c ? `<button class="btn sm ghost grow" data-row>${esc(c.name)} ${c.n} +1</button>` : '<span class="grow"></span>'}<button class="btn sm" data-go-step="1">Neste</button></footer>`;
    if (jump) $('.step.cur', el)?.scrollIntoView({ block: 'center' }); else $('.pages', el).scrollTop = top;
  };
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.i) e.target.click(); });
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button, .step'); if (!b) return; const d = b.dataset;
    if ('x' in d) close();
    else if ('pdf' in d) openPdf(pt);
    else if ('save' in d) { text = $('#g-text', el).value.trim(); if (text.length < 10) { toast('Teksten er for kort'); return; } await filePut(textKey(pt.id), text).catch(() => toast('Teksten kunne ikke lagres')); start(); }
    else if ('edit' in d) paste();
    else if ('sizes' in d) formSheet({ title: 'Størrelser', fields: [{ key: 'sizes', label: 'I samme rekkefølge som i oppskriften', ph: 'S, M, L, XL' }], onSave: (o) => { pt.sizes = o.sizes; start(); } });
    else if (d.size) { g.size = Number(d.size); save(); paint(); }
    else if ('row' in d) { count(project, project.counters[0], 1); paint(); }
    else if (d.goStep) { let i = g.step + Number(d.goStep); while (steps[i]?.head) i += Number(d.goStep); if (steps[i]) { g.step = i; save(); paint(true); } else if (d.goStep > 0) toast('Det var siste steg!'); }
    else if (d.i) { g.step = Number(d.i); save(); paint(); }
  });
  if (text) start();
}

const LEVELS = [['Unspecified', '#9a9a9a'], ['Beginner', '#7cc4ee'], ['Easy', '#8ddc8a'], ['Intermediate', '#f5d21f'], ['Advanced', '#f5a623'], ['Expert', '#ef5b45']];
const CATEGORIES = ['Sweater', 'Cardigan', 'Top', 'Dress', 'Skirt', 'Trousers', 'Hat', 'Socks', 'Scarf or shawl', 'Mittens', 'Blanket', 'Bag', 'Toy', 'Home', 'Picture', 'Other'];
function editPattern(p) {
  const v = p || { craft: 'Knitting', kind: 'Other', level: 'Unspecified' };
  let pdf; // undefined = uendret, null = fjernet, objekt = ny
  const radios = (name, opts, cur) => `<div class="rchips">${opts.map(([o, dot]) => `<label class="rchip"><input type="radio" name="${name}" value="${o}" ${o === (cur || opts[0][0]) ? 'checked' : ''}><span>${dot ? `<i style="background:${dot}"></i>` : ''}${no(o).replace(' og toving', '')}</span></label>`).join('')}</div>`;
  const text = (key, label, ph, area) => `<label class="field">${label}${area ? `<textarea id="f-${key}" name="${key}" rows="2" placeholder="${esc(ph)}">${esc(v[key] || '')}</textarea>` : `<input id="f-${key}" name="${key}" value="${esc(v[key] || '')}" placeholder="${esc(ph)}" autocomplete="off">`}</label>`;
  const num = (key, label, ph) => `<label class="field">${label}<input id="f-${key}" name="${key}" type="number" min="0" step="any" inputmode="decimal" value="${v[key] || ''}" placeholder="${ph}"></label>`;
  sheet(`<h2>${p ? 'Rediger oppskrift' : 'Ny oppskrift'}</h2><form class="stack">
    <div class="field">Oppskriften som PDF
      <label class="attach" for="f-pdf"><svg viewBox="0 0 24 24"><path d="M6 3h8l5 5v13H6zM14 3v5h5"/></svg><span id="pdf-label"></span></label>
      <input type="file" id="f-pdf" accept="application/pdf,.pdf" hidden>
      <p class="muted">Appen leser PDF-en og fyller ut det den finner. Se over før du lagrer.</p>
      <div class="row" id="pdf-actions"></div></div>
    ${text('name', 'Navn *', 'f.eks. Myk flettegenser').replace('<input', '<input required')}
    ${text('designer', 'Designer', 'Hvem har laget den?')}
    <div class="field">Håndverk${radios('craft', CRAFTS.map((c) => [c]), v.craft)}</div>
    <label class="field">Kategori<select id="f-kind" name="kind">${(CATEGORIES.includes(v.kind) ? CATEGORIES : [v.kind, ...CATEGORIES]).map((o) => `<option value="${esc(o)}"${o === v.kind ? ' selected' : ''}>${esc(no(o))}</option>`).join('')}</select></label>
    <div class="field">Vanskelighetsgrad${radios('level', LEVELS, v.level)}</div>
    ${text('sizes', 'Størrelser', 'f.eks. XS, S, M, L, XL')}
    <p class="muted">Fyll ut mengden for din størrelse, så ser du om lageret ditt holder:</p>
    <div class="two"><label class="field">Garntykkelse<select id="f-weight" name="weight"><option value="">Alle</option>${WEIGHTS.map((o) => `<option${o === v.weight ? ' selected' : ''}>${o}</option>`).join('')}</select></label>${num('meters', 'Meter garn', '1000')}</div>
    ${num('fabric', 'Meter stoff (sying)', '1,5')}
    ${text('gauge', 'Strikkefasthet', 'f.eks. 20 m x 28 p = 10 cm')}
    ${text('tools', 'Verktøy', 'Pinner, nåler, markører…')}
    ${text('yarn', 'Garn og materialer', 'Garnet oppskriften foreslår', true)}
    ${text('notes', 'Notater', 'Beskrivelse eller egne notater', true)}
    <label class="field">Lenke<input id="f-link" name="link" type="url" value="${esc(v.link || '')}" placeholder="https://…" autocomplete="off"></label>
    <button class="btn block" type="submit">Lagre</button>
    ${p ? '<button class="btn sm danger block" type="button" data-del>Slett</button>' : ''}</form>`, (el, close) => {
    const paint = () => {
      const cur = pdf === undefined ? p?.pdf : pdf;
      $('#pdf-label', el).textContent = cur ? `${cur.name} · ${cur.pages} ${cur.pages === 1 ? 'side' : 'sider'}` : 'Legg ved PDF';
      $('#pdf-actions', el).innerHTML = cur ? '<button class="btn sm grow" type="button" data-open>Åpne</button><button class="btn sm ghost grow" type="button" data-rm>Fjern</button>' : '';
    };
    paint();
    $('#f-pdf', el).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 60e6) { toast('PDF-en er over 60 MB, og det er for stort'); return; }
      $('#pdf-label', el).textContent = 'Leser PDF-en…';
      try {
        const buf = await f.arrayBuffer(), P = await import('./pdf.js'), info = await P.cover(buf), G = await import('./guide.js');
        const txt = await P.text(buf).catch(() => ''), found = G.details(txt);
        pdf = { buf, name: f.name, pages: info.pages, thumb: info.thumb, text: txt.trim().length > 80 ? txt : '' };
        const fill = (k, val) => { const i = $('#f-' + k, el); if (val && !i.value.trim()) { i.value = val; return 1; } return 0; };
        fill('name', info.title || f.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '));
        const n = fill('sizes', found.sizes.join(', ')) + fill('gauge', found.gauge) + fill('tools', found.tools) + fill('weight', found.weight);
        toast(!pdf.text ? 'PDF-en er lagt til, men har ingen lesbar tekst' : n ? `Fylte ut ${n} felt fra PDF-en` : 'PDF-en er lagt til');
      } catch { toast('Filen kunne ikke leses som PDF'); }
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
        if (pdf) { await filePut(rec.id, pdf.buf); await (pdf.text ? filePut(textKey(rec.id), pdf.text) : fileDel(textKey(rec.id))); rec.pdf = { name: pdf.name, pages: pdf.pages }; rec.thumb = pdf.thumb; navigator.storage?.persist?.(); }
        if (pdf === null) { await fileDel(rec.id); await fileDel(textKey(rec.id)); delete rec.pdf; delete rec.thumb; }
      } catch { toast('PDF-en kunne ikke lagres. Telefonen kan være full.'); return; }
      if (pdf !== undefined) [rec, ...db.projects.filter((x) => x.patternId === rec.id)].forEach((x) => delete x.guide); // ny tekst, nye steg
      Object.assign(rec, o);
      if (!p) db.patterns.push(rec);
      close(); save(); go('patterns', rec.id); toast('Oppskriften er lagret');
    });
    confirmTap($('[data-del]', el), () => { fileDel(p.id); fileDel(textKey(p.id)); db.patterns = db.patterns.filter((x) => x !== p); close(); save(); go('patterns'); });
  });
}
function patternPage(p) {
  const m = match(p), rows = [['Størrelser', p.sizes], ['Garntykkelse', p.weight], ['Garnmengde', p.meters && `${fmt(p.meters)} m`], ['Stoff', p.fabric && `${fmt(p.fabric)} m`], ['Strikkefasthet', p.gauge], ['Verktøy', p.tools], ['Materialer', p.yarn], ['Notater', p.notes]].filter(([, v]) => v);
  const link = /^https?:\/\//i.test(p.link || '') ? p.link : '';
  view.innerHTML = `<div class="page">
    <div class="top"><button class="round" id="back" aria-label="Tilbake">${I.back}</button><span class="pill idle">${esc(no(p.craft || 'Knitting'))}</span><button class="round" id="edit" aria-label="Rediger">${I.pen}</button></div>
    ${p.thumb ? `<img class="bigcover" src="${p.thumb}" alt="">` : ''}
    <div><h1>${esc(p.name)}</h1><p class="sub">${esc([p.designer, no(p.kind), p.level !== 'Unspecified' && no(p.level)].filter(Boolean).join(' · '))}</p></div>
    <div class="card fit ${m ? (m.ok ? 'yes' : 'nope') : ''}">${m ? `<b>${m.ok ? 'Du kan lage denne nå' : 'Ikke nok på lager'}</b><span>${esc(m.text)}.</span>` : '<b>Holder lageret ditt?</b><span>Rediger oppskriften og legg inn meter garn eller stoff, så sjekker appen det.</span>'}</div>
    <button class="btn hot block" id="start">Start prosjekt</button>
    <div class="two"><button class="btn sm" id="guide">Åpne guide</button><button class="btn sm ghost" id="queue">${p.queue ? 'I køen ✓' : 'Vil lage'}</button></div>
    ${p.pdf ? '<button class="btn sm ghost block" id="pdf">Se PDF-en</button>' : ''}
    ${rows.length ? `<dl class="card facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
    ${link ? `<a class="btn sm ghost" href="${esc(link)}" target="_blank" rel="noopener">Åpne lenken</a>` : ''}</div>`;
  $('#back').onclick = () => go(tab); $('#edit').onclick = () => editPattern(p);
  $('#guide').onclick = () => openGuide(p); if ($('#pdf')) $('#pdf').onclick = () => openPdf(p);
  $('#queue').onclick = () => { p.queue = !p.queue; save(); render(); toast(p.queue ? 'Lagt i køen' : 'Fjernet fra køen'); };
  $('#start').onclick = () => {
    const y = m?.best;
    editProject(null, { name: p.name, craft: p.craft || 'Knitting', patternId: p.id, needles: p.tools || '', uses: y ? [{ t: 'yarn', id: y.id, name: y.name, n: Math.ceil(p.meters / y.meters) }] : [] });
  };
}

function settings() {
  sheet(`<h2>Innstillinger</h2><form class="stack"><label class="field">Navnet ditt<input id="f-name" name="name" value="${esc(db.name)}" placeholder="Hva skal jeg kalle deg?" autocomplete="given-name"></label>
    <button class="btn block">Lagre</button></form>
    <p class="muted" style="text-align:center">Alt du legger inn, lagres bare på denne enheten.<br>For å installere: åpne delemenyen og velg <b>Legg til på Hjem-skjerm</b>.</p>`, (el, close) => {
    $('form', el).addEventListener('submit', (e) => { e.preventDefault(); db.name = $('#f-name', el).value.trim(); save(); close(); render(); });
  });
}

/* ---------- skjermer ---------- */
const thumb = (x, icon) => (x.thumb ? `<img class="cover" src="${x.thumb}" alt="">` : `<span class="dot">${icon}</span>`);
const sub = (p) => `${esc(p.counters[0].name)} ${p.counters[0].n}${p.counters[0].goal ? ` av ${p.counters[0].goal}` : ''} · ${esc(no(p.craft))}`;
const screens = {
  home() {
    const active = db.projects.filter((p) => p.status === 'In progress').sort((a, b) => (b.started || b.at) - (a.started || a.at));
    const skeins = db.yarn.reduce((s, y) => s + (Number(y.skeins) || 0), 0), can = db.patterns.filter((p) => match(p)?.ok);
    view.innerHTML = `<div class="page">
      <div class="top"><span></span><span class="mascot">${I.yarn}</span><button class="round" id="gear" aria-label="Innstillinger">${I.gear}</button></div>
      <div><h1>${greeting()}${db.name ? ', ' + esc(db.name) : ''}!</h1><p class="sub it">Hva skal vi lage i dag?</p></div>
      ${active.length ? `<div class="head"><h2>I gang</h2><button class="btn sm" id="add">+ Nytt</button></div>
        <div class="list">${active.map((p) => `<div class="card item"><button class="item grow" data-p="${p.id}">${thumb(p, I.folder)}<span class="txt"><b>${esc(p.name)}</b><span>${sub(p)}${p.started ? ' · tar tid' : ''}</span></span></button><button class="plus1" data-row="${p.id}" aria-label="Pluss 1 på ${esc(p.name)}">+1</button></div>`).join('')}</div>`
        : `<div class="dashed"><span class="bubble">${I.yarn}</span><h2>${db.projects.length ? 'Klar for noe nytt?' : 'Start ditt første prosjekt'}</h2><p class="sub">Strikk, hekle, sy eller filt. Hold styr på rader, tid og materialer.</p><button class="btn hot" id="add">Start et prosjekt →</button></div>`}
      ${can.length ? `<h2>Kan lages nå</h2><div class="list">${can.slice(0, 3).map((p) => `<button class="card item" data-t="${p.id}">${thumb(p, I.book)}<span class="txt"><b>${esc(p.name)}</b><span>Du har nok på lager</span></span></button>`).join('')}</div>` : ''}
      <div class="card promo">${I.sweater}<div class="grow"><h3>Prøv farger i 3D</h3><p>Snurr genseren, bytt farger, eller hent dem fra et bilde.</p><button class="btn sm" data-go="studio">Åpne studio</button></div></div>
      <div class="stats"><div><b>${db.projects.filter((p) => p.status === 'Finished').length}</b><span>ferdige</span></div><div><b>${fmt(skeins)}</b><span>nøster</span></div><div><b>${Math.round(db.projects.reduce((s, p) => s + spent(p), 0) / 3600000)}</b><span>timer</span></div></div>
    </div>`;
    $('#gear').onclick = settings; $('#add').onclick = () => editProject();
    $$('[data-p]').forEach((b) => (b.onclick = () => go('projects', b.dataset.p)));
    $$('[data-t]').forEach((b) => (b.onclick = () => go('patterns', b.dataset.t)));
    $$('[data-row]').forEach((b) => (b.onclick = () => { const p = db.projects.find((x) => x.id === b.dataset.row); count(p, p.counters[0], 1); render(); }));
  },

  stash() {
    const k = ui.stash, M = META[k], list = sorted(db[k]);
    const skeins = db.yarn.reduce((s, y) => s + (Number(y.skeins) || 0), 0), meters = db.yarn.reduce((s, y) => s + (y.skeins * y.meters || 0), 0);
    view.innerHTML = `<div class="page">
      <div class="top"><span></span><div class="seg">${[['yarn', 'Garn'], ['mats', 'Stoff'], ['tools', 'Verktøy']].map(([s, l]) => `<button data-s="${s}" class="${s === k ? 'on' : ''}">${l}</button>`).join('')}</div><button class="round" id="add" aria-label="Legg til">${I.plus}</button></div>
      <h1>${M.title}</h1>
      ${k === 'yarn' ? `<div class="stats"><div><b>${fmt(skeins)}</b><span>nøster</span></div><div><b>${fmt(Math.round(meters))}</b><span>meter</span></div></div>` : ''}
      ${searchBar('Søk i lageret')}
      ${list.length ? `<div class="list">${list.map((x) => `<button class="card item" data-id="${x.id}">${k === 'tools' ? `<span class="dot">${I.needle}</span>` : `<span class="dot" style="background:${esc(x.color)}"></span>`}<span class="txt"><b>${esc(x.name)}</b><span>${esc((k === 'yarn' ? [x.brand, x.weight, x.meters ? `${x.meters} m` : ''] : [no(x.kind), x.size]).filter(Boolean).join(' · '))}</span></span>${M.amount ? `<span class="pill ${x[M.amount] > 0 ? 'idle' : 'wip'}">${x[M.amount] > 0 ? `${fmt(x[M.amount])} ${esc(M.unit(x))}` : 'Tomt'}</span>` : ''}</button>`).join('')}</div>`
        : `<div class="dashed"><h2>${ui.q ? 'Ingen treff' : 'Her er det tomt'}</h2><button class="btn" id="add2">Legg til ${M.one}</button></div>`}
    </div>`;
    $('#add').onclick = () => editStash(k); if ($('#add2')) $('#add2').onclick = () => editStash(k);
    $$('[data-s]').forEach((b) => (b.onclick = () => { ui.stash = b.dataset.s; ui.q = ''; render(); }));
    $$('[data-id]').forEach((b) => (b.onclick = () => editStash(k, db[k].find((y) => y.id === b.dataset.id))));
    bindSearch();
  },

  projects() {
    const cur = db.projects.find((p) => p.id === ui.open); if (cur) { projectPage(cur); return; }
    const list = sorted(db.projects);
    view.innerHTML = `<div class="page">
      <div class="top"><span></span><span class="mascot">${I.yarn}</span><button class="round" id="add" aria-label="Nytt prosjekt">${I.plus}</button></div>
      <h1>Mine prosjekter</h1>
      ${searchBar('Søk i prosjekter')}
      ${list.length ? `<div class="list">${list.map((p) => `<button class="card item" data-id="${p.id}">${thumb(p, I.folder)}<span class="txt"><b>${esc(p.name)}</b><span>${sub(p)}</span></span>${statusPill(p.status)}</button>`).join('')}</div>`
        : `<p class="sub">${ui.q ? 'Ingen prosjekter passer søket' : 'Strikking, hekling, sying og filting på ett sted'}</p><div class="stack" style="align-items:center"><button class="btn" id="add2">+ Nytt prosjekt</button></div>`}
    </div>`;
    $('#add').onclick = () => editProject(); if ($('#add2')) $('#add2').onclick = () => editProject();
    $$('[data-id]').forEach((b) => (b.onclick = () => go(tab, b.dataset.id)));
    bindSearch();
  },

  patterns() {
    const cur = db.patterns.find((p) => p.id === ui.open); if (cur) { patternPage(cur); return; }
    const f = ui.filter, list = sorted(db.patterns).filter((p) => f === 'all' || (f === 'can' ? match(p)?.ok : f === 'queue' ? p.queue : (p.craft || 'Knitting') === f));
    view.innerHTML = `<div class="page">
      <div class="head"><h1 style="text-align:left">Oppskrifter</h1><button class="round" id="add" aria-label="Ny oppskrift">${I.plus}</button></div>
      ${searchBar('Søk i oppskrifter')}
      ${chips([['all', 'Alle'], ['can', 'Med det jeg har'], ['queue', 'Vil lage'], ...CRAFTS.slice(0, 4).map((c) => [c, no(c)])], f, 'f')}
      ${list.length ? `<div class="list">${list.map((p) => `<button class="card item" data-id="${p.id}">${thumb(p, I.book)}<span class="txt"><b>${esc(p.name)}</b><span>${esc([p.designer, no(p.craft), no(p.kind)].filter(Boolean).join(' · '))}</span></span>${match(p)?.ok ? '<span class="pill">Har nok</span>' : ''}</button>`).join('')}</div>`
        : `<div class="card promo"><div class="grow"><h3>${db.patterns.length ? 'Ingen treff' : 'Ingen oppskrifter ennå'}</h3><p>${f === 'can' ? 'Oppskrifter vises her når du har lagt inn meter garn eller stoff, og lageret ditt holder.' : 'Legg inn en PDF, så blir den til en guide steg for steg.'}</p><button class="btn sm" id="add2">Ny oppskrift</button></div></div>`}
      <div class="head"><h2>Mine design</h2><button class="btn sm ghost" data-go="studio">Åpne studio</button></div>
      ${db.designs.length ? `<div class="grid2">${db.designs.slice().reverse().map((d) => `<button class="design" data-d="${d.id}"><img src="${d.thumb}" alt=""><b>${esc(d.name)}</b></button>`).join('')}</div>`
        : '<p class="muted">Gensere du lagrer i studioet, havner her.</p>'}
    </div>`;
    $('#add').onclick = () => editPattern(); if ($('#add2')) $('#add2').onclick = () => editPattern();
    $$('[data-f]').forEach((b) => (b.onclick = () => { ui.filter = b.dataset.f; const x = $('.scroller').scrollLeft; render(); $('.scroller').scrollLeft = x; }));
    $$('[data-id]').forEach((b) => (b.onclick = () => go(tab, b.dataset.id)));
    $$('[data-d]').forEach((b) => (b.onclick = () => openDesign(db.designs.find((d) => d.id === b.dataset.d))));
    bindSearch();
  },

  studio: renderStudio,
};

function openDesign(d) {
  sheet(`<h2>${esc(d.name)}</h2><img src="${d.thumb}" alt="" style="width:60%;align-self:center">
    <button class="btn block" id="d-open">Åpne i studio</button>
    <button class="btn ghost block" id="d-pro">Start et prosjekt</button>
    <button class="btn sm danger block" id="d-del">Slett</button>`, (el, close) => {
    $('#d-open', el).onclick = () => { db.current = structuredClone(d.design); ui.photo = null; ui.seg = null; save(); close(); go('studio'); };
    $('#d-pro', el).onclick = () => { close(); editProject(null, { name: d.name }); };
    confirmTap($('#d-del', el), () => { db.designs = db.designs.filter((x) => x !== d); save(); close(); render(); });
  });
}

/* ---------- studio ---------- */
const SWATCHES = ['#f7ebe4', '#e8d5b5', '#f2c94c', '#f2994a', '#f4511e', '#d7263d', '#6b1d22', '#f3a6b8', '#b06ab3', '#5b3f8c', '#7f9fe0', '#2f5aa8', '#1d2f55', '#7ecbc0', '#2e8b6f', '#3d5a35', '#8a6a4f', '#4a3528', '#9aa0a6', '#2b2b2e'];
const ZONE_LABEL = { body: 'Bol', sleeves: 'Ermer', collar: 'Hals', cuffs: 'Mansjetter', hem: 'Vrangbord' };

function areas() {
  const d = db.current;
  const ribs = ['collar', 'cuffs', 'hem'].map((z) => ({ id: z, label: ZONE_LABEL[z], color: d.zones[z] }));
  if (!d.pattern) return [{ id: 'body', label: 'Bol', color: d.zones.body }, { id: 'sleeves', label: 'Ermer', color: d.zones.sleeves }, ...ribs];
  const word = d.pattern.kind === 'photo' ? 'Farge ' : 'Stripe ';
  return [...d.pattern.palette.map((c, i) => ({ id: 'p' + i, label: word + (i + 1), color: c })), ...(d.pattern.rib ? [] : ribs)];
}
function paintPhoto() {
  if (!ui.photo || !ui.seg) return;
  const d = db.current;
  const colors = ui.seg.areas.map((a) => (a[0] === 'p' || a === 'body'
    ? (d.pattern ? d.pattern.palette[(Number(a.slice(1)) || 0) % d.pattern.palette.length] : d.zones.body) : d.zones[a]));
  import('./photo.js').then(({ recolor }) => recolor(ui.photo, ui.seg, colors));
}
const refresh = () => { studio?.applyColors(); paintPhoto(); };
function putColor(hex) {
  const d = db.current;
  if (ui.area === 'all') { for (const z in d.zones) d.zones[z] = hex; d.pattern = null; }
  else if (ui.area[0] === 'p' && d.pattern) d.pattern.palette[Number(ui.area.slice(1))] = hex;
  else d.zones[ui.area] = hex;
  refresh();
}
function setColor(hex) { putColor(hex); save(); panel(); }
function setPattern(kind) {
  const d = db.current, R = 48;
  const base = d.pattern ? d.pattern.palette[0] : d.zones.body;
  const second = d.pattern?.palette[1] || (base.toLowerCase() === '#f7ebe4' ? '#6b1d22' : '#f7ebe4');
  if (kind === 'solid') { d.zones.body = d.zones.sleeves = base; d.pattern = null; ui.area = 'body'; }
  else {
    const rows = Array.from({ length: R }, (_, i) => (kind === 'stripes' ? Math.floor(i / 4) % 2 : kind === 'wide' ? Math.floor(i / 9) % 2 : i < 19 ? 0 : 1));
    d.pattern = { kind, rows, palette: [base, second] }; ui.area = 'p1';
  }
  save(); refresh(); panel();
}

function colorRows(list) {
  const cur = (list.find((a) => a.id === ui.area) || {}).color?.toLowerCase();
  return `<div class="scroller" role="tablist" aria-label="Del som skal farges">
      <button class="chip ${ui.area === 'all' ? 'on' : ''}" data-a="all">Hele genseren</button>
      ${list.map((a) => `<button class="chip ${a.id === ui.area ? 'on' : ''}" data-a="${a.id}"><i style="background:${esc(a.color)}"></i>${a.label}</button>`).join('')}</div>
    <div class="scroller"><label class="sw custom" title="Valgfri farge"><input type="color" id="st-custom" value="${esc(cur || '#7f9fe0')}" aria-label="Velg valgfri farge"></label>
      ${SWATCHES.map((c) => `<button class="sw ${c === cur ? 'on' : ''}" data-c="${c}" style="background:${c}" aria-label="Farge ${c}"></button>`).join('')}</div>`;
}
function bindColorRows(body) {
  $$('[data-a]', body).forEach((b) => (b.onclick = () => { ui.area = b.dataset.a; panel(); }));
  $$('[data-c]', body).forEach((b) => (b.onclick = () => setColor(b.dataset.c)));
  const custom = $('#st-custom');
  custom.oninput = () => putColor(custom.value); // live, without rebuilding the panel (keeps the picker open)
  custom.onchange = () => { save(); panel(); };
  $('.chip.on', body)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

function panel() {
  const body = $('#st-body'); if (!body) return;
  const d = db.current, list = areas();
  if (ui.area !== 'all' && !list.some((a) => a.id === ui.area)) ui.area = list[0].id;
  $$('.modes button').forEach((b) => b.classList.toggle('on', b.dataset.m === ui.mode));
  const big = ui.mode === 'photo' && !!ui.photo;
  $('.photo')?.classList.toggle('big', big);
  $('#stage')?.classList.toggle('photo-on', big);
  if (ui.mode === 'colors') {
    const kind = d.pattern?.kind || 'solid';
    body.innerHTML = colorRows(list) + `<div class="opt"><span>Mønster</span><div class="seg">${[['solid', 'Ensfarget'], ['stripes', 'Striper'], ['wide', 'Brede'], ['block', 'Blokk']].map(([k, l]) => `<button data-k="${k}" class="${k === kind ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
    $$('[data-k]', body).forEach((b) => (b.onclick = () => setPattern(b.dataset.k)));
    bindColorRows(body);
  } else if (ui.mode === 'shape') {
    const seg = (label, key, opts) => `<div class="opt"><span>${label}</span><div class="seg">${opts.map(([k, l]) => `<button data-key="${key}" data-v="${k}" class="${d[key] === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
    body.innerHTML = seg('Passform', 'fit', [['slim', 'Smal'], ['regular', 'Vanlig'], ['oversized', 'Vid']])
      + seg('Lengde', 'length', [['cropped', 'Kort'], ['regular', 'Vanlig'], ['long', 'Lang']])
      + seg('Hals', 'neck', [['crew', 'Rund hals'], ['turtle', 'Høy hals']]);
    $$('[data-key]', body).forEach((b) => (b.onclick = () => { d[b.dataset.key] = b.dataset.v; save(); studio?.build(); panel(); }));
  } else if (ui.photo) {
    body.innerHTML = colorRows(list) + `<div class="photo-pane"><div class="row">
      <label class="btn sm ghost grow" for="st-file">Nytt bilde</label><button class="btn sm ghost grow" id="st-orig">Nullstill</button><button class="btn sm grow" id="st-dl">Lagre</button></div>
      <input type="file" id="st-file" accept="image/*" hidden></div>`;
    bindColorRows(body);
    $('#st-file').onchange = (e) => e.target.files[0] && usePhoto(e.target.files[0]);
    $('#st-orig').onclick = () => applyPhoto();
    $('#st-dl').onclick = savePhoto;
  } else {
    body.innerHTML = `<div class="photo-pane">
      <p>Last opp et bilde med plagget i midten. Appen finner plagget og fargene i mønsteret. Trykk på en farge i bildet og velg en ny, så endres bare plagget. 3D-genseren får samme mønster.</p>
      <label class="btn sm" for="st-file">Last opp bilde</label>
      <input type="file" id="st-file" accept="image/*" hidden></div>`;
    $('#st-file').onchange = (e) => e.target.files[0] && usePhoto(e.target.files[0]);
  }
}

async function usePhoto(file) {
  const { loadPhoto } = await import('./photo.js');
  try { ui.photo = await loadPhoto(file); } catch { toast('Filen kunne ikke åpnes som bilde'); return; }
  ui.seg = null; showPhoto(); applyPhoto();
}
async function applyPhoto() {
  const { analyze } = await import('./photo.js');
  if (ui.seg) ui.photo.getContext('2d').putImageData(ui.seg.orig, 0, 0); // analyze the untouched photo
  const r = analyze(ui.photo);
  if (!r) { toast('Fant ikke plagget i bildet. Prøv et med rolig bakgrunn.'); panel(); return; }
  const d = db.current; d.zones = r.zones; d.pattern = r.pattern; ui.seg = r.seg;
  ui.area = r.pattern ? 'p0' : 'all';
  save(); refresh(); panel();
  toast(r.pattern ? `Fant ${r.pattern.palette.length} farger. Trykk på en i bildet og velg en ny.` : 'Velg en ny farge til plagget');
}
const savePhoto = () => shareCanvas(ui.photo, 'genser-ny-farge.jpg');
function showPhoto() {
  const stage = $('#stage'); if (!stage) return;
  $('.photo', stage)?.remove();
  if (!ui.photo) return;
  const box = document.createElement('div'); box.className = 'photo';
  box.append(ui.photo); box.insertAdjacentHTML('beforeend', '<span>bildet ditt</span>');
  stage.append(box);
  ui.photo.onpointerdown = async (e) => {
    e.stopPropagation();
    if (!ui.seg) return;
    if (ui.mode !== 'photo') { ui.mode = 'photo'; panel(); return; }
    const { labelAt } = await import('./photo.js');
    const r = ui.photo.getBoundingClientRect();
    const k = labelAt(ui.photo, ui.seg, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (k === 255) { toast('Trykk på selve plagget'); return; }
    const a = ui.seg.areas[k], pat = db.current.pattern;
    ui.area = a[0] === 'p' || a === 'body' ? (pat ? 'p' + ((Number(a.slice(1)) || 0) % pat.palette.length) : 'all') : a;
    panel();
  };
}

function renderStudio() {
  view.innerHTML = `<div class="studio">
    <div class="top"><button class="round" id="st-reset" aria-label="Start på nytt">${I.reset}</button><h2>Fargestudio</h2><button class="round" id="st-save" aria-label="Lagre design">${I.save}</button></div>
    <div class="stage" id="stage"><div class="loading">Nøster garnet…</div><div class="hint">Dra for å snurre · trykk på en del</div></div>
    <div class="panel"><div class="body" id="st-body"></div>
      <div class="modes"><button data-m="colors">Farger</button><button data-m="shape">Form</button><button data-m="photo">Fra bilde</button></div></div>
  </div>`;
  $$('.modes button').forEach((b) => (b.onclick = () => { ui.mode = b.dataset.m; panel(); }));
  $('#st-reset').onclick = () => { db.current = DEFAULT_DESIGN(); ui.photo = null; ui.seg = null; ui.area = 'body'; save(); showPhoto(); studio.design = db.current; studio.build(); panel(); toast('Ny genser er klar'); };
  $('#st-save').onclick = () => {
    if (!studio) return;
    const thumb = studio.snapshot();
    sheet(`<h2>Lagre design</h2><img src="${thumb}" alt="" style="width:55%;align-self:center"><form class="stack"><label class="field">Navn<input id="f-dname" required value="Genser ${db.designs.length + 1}" autocomplete="off"></label><button class="btn block">Lagre i Mine design</button></form>`, (el, close) => {
      $('form', el).addEventListener('submit', (e) => {
        e.preventDefault();
        db.designs.push({ id: uid(), at: Date.now(), name: $('#f-dname', el).value.trim() || 'Genser', thumb, design: structuredClone(db.current) });
        save(); close(); toast('Lagret under Oppskrifter → Mine design');
      });
    });
  };
  panel();
  const stage = $('#stage');
  import('./studio.js').then(({ Studio }) => {
    if (tab !== 'studio' || !stage.isConnected) return;
    $('.loading', stage)?.remove();
    studio = new Studio(stage, db.current, (area) => {
      ui.area = area; if (ui.mode === 'shape') ui.mode = 'colors';
      panel(); $('.hint', stage).style.opacity = 0;
    });
    stage.addEventListener('pointerdown', () => { $('.hint', stage).style.opacity = 0; }, { once: true });
    showPhoto(); panel();
  }).catch(() => { $('.loading', stage).textContent = '3D-visningen kunne ikke starte på denne enheten.'; });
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
  tab = t; ui.open = id; history.replaceState(null, '', '#' + t + (id ? '/' + id : '')); render();
}
$$('#tabs button').forEach((b) => (b.onclick = () => go(b.dataset.tab)));
const fromHash = () => { const [t, id] = location.hash.slice(1).split('/'); go(t || 'home', id || null); };
window.addEventListener('hashchange', fromHash);
fromHash();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
