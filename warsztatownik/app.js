'use strict';
const $ = s => document.querySelector(s), app = $('#app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + '-' + Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
const norm = s => String(s ?? '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const num = s => { const t = String(s).trim().replace(',', '.'); return t === '' ? NaN : Number(t); };
const pl = (n, d = 2) => n.toLocaleString('pl-PL', { maximumFractionDigits: d });
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* brak dostępu */ } } };

/* ---------- baza w telefonie ---------- */
const STORES = ['cars', 'items', 'files', 'shop'];
let dbp;
const db = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open('warsztatownik', 1);
  r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const all = async s => req((await db()).transaction(s).objectStore(s).getAll());
const get = async (s, id) => id ? req((await db()).transaction(s).objectStore(s).get(id)) : undefined;
// Wszystkie zmiany idą w jednej transakcji: albo zapisze się całość, albo nic.
async function write({ put = {}, del = {} }) {
  const d = await db();
  return new Promise((ok, no) => {
    const t = d.transaction(STORES, 'readwrite');
    for (const s in put) put[s].forEach(o => t.objectStore(s).put(o));
    for (const s in del) del[s].forEach(id => t.objectStore(s).delete(id));
    t.oncomplete = ok; t.onerror = t.onabort = () => no(t.error);
  });
}

/* ---------- działy ---------- */
const src = [['source', 'Źródło', 'text', 'np. instrukcja producenta, str. 12'], ['verified', 'Sprawdzone w dokumentacji', 'tick']];
const TYPES = {
  schemat: { n: 'Schematy', one: 'schemat', c: '#2f9a4b', f: [['name', 'Nazwa *', 'text', 'np. Pasek rozrządu'], ['kind', 'Rodzaj', ['Mechaniczny', 'Elektryczny', 'Inny']], ['file', 'Zdjęcie lub PDF *', 'file'], ['note', 'Uwagi', 'area']] },
  moment: { n: 'Momenty dokręcania', one: 'moment', c: '#cf2e2e', f: [['name', 'Śruba lub część *', 'text', 'np. Śruby kół'], ['value', 'Moment w Nm *', 'dec'], ['angle', 'Dociągnięcie kątem', 'text', 'np. + 90°'], ...src, ['note', 'Uwagi', 'area', 'np. śruba jednorazowa'], ['photos', 'Zdjęcia', 'photos']] },
  bezpiecznik: { n: 'Bezpieczniki', one: 'bezpiecznik', c: '#f2c61f', f: [['name', 'Numer *', 'text', 'np. F12'], ['amp', 'Prąd', ['', ...FUSES.map(f => f[0])]], ['circuit', 'Co zabezpiecza *', 'text', 'np. Pompa paliwa'], ['place', 'Gdzie jest', 'text', 'np. pod maską'], ...src, ['note', 'Uwagi', 'area']] },
  plyn: { n: 'Płyny i oleje', one: 'płyn', c: '#2673c9', f: [['name', 'Płyn *', 'text', 'np. Olej silnikowy'], ['value', 'Ilość', 'text', 'np. 4,3 l'], ['spec', 'Rodzaj lub norma', 'text', 'np. 5W-30'], ...src, ['note', 'Uwagi', 'area']] },
  naprawa: { n: 'Naprawy krok po kroku', one: 'naprawę', c: '#ef8a1d', f: [['name', 'Co robimy *', 'text', 'np. Wymiana klocków'], ['tools', 'Narzędzia i części', 'area'], ['danger', 'Na co uważać', 'area'], ['steps', 'Kroki, każdy w nowej linii', 'steps'], ['photos', 'Zdjęcia', 'photos']] },
  historia: { n: 'Historia auta', one: 'wpis', c: '#7a4a2b', f: [['name', 'Co zrobiono *', 'text', 'np. Wymiana oleju i filtrów'], ['date', 'Data', 'date'], ['km', 'Przebieg w km', 'dec'], ['cost', 'Koszt części w zł', 'dec'], ['note', 'Uwagi', 'area'], ['photos', 'Zdjęcia', 'photos']] },
  notatka: { n: 'Notatki', one: 'notatkę', c: '#7b4fa3', f: [['name', 'Tytuł *', 'text'], ['note', 'Treść', 'area'], ['photos', 'Zdjęcia', 'photos']] }
};
const CAR_F = [['brand', 'Marka *', 'text', 'np. Volkswagen'], ['model', 'Model *', 'text', 'np. Golf V'], ['engine', 'Silnik', 'text', 'np. 1.9 TDI, kod silnika'], ['year', 'Rocznik', 'dec'], ['plate', 'Numer rejestracyjny', 'text'], ['vin', 'VIN', 'text'], ['note', 'Uwagi', 'area']];
const carName = c => c ? `${c.brand} ${c.model}` : 'Usunięte auto';
const carSub = c => [c.engine, c.year].filter(Boolean).join(', ');
const filesOf = i => [...(i.file ? [i.file] : []), ...(i.photos || [])];
const fuse = c => `<svg class="fuse" viewBox="0 0 34 42" aria-hidden="true"><path d="M7 20h6v20H7zM21 20h6v20h-6z" fill="#9ba7ad"/><path d="M2 2h30v22h-7v-3H9v3H2z" fill="${c}" stroke="#0005"/><path d="M10 15V9h14v6" fill="none" stroke="#fffb" stroke-width="2.5"/></svg>`;
const I = {
  car: 'M3 13l2-6h14l2 6v5H3zM3 13h18M7 18v2M17 18v2', find: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', tool: 'M14 6a5 5 0 016 6L10 21l-5-5zM5 16a5 5 0 01-2-6l4 3 3-3-3-4a5 5 0 017 0',
  shop: 'M4 6h2M4 12h2M4 18h2M10 6h10M10 12h10M10 18h10', set: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', back: 'M15 5l-7 7 7 7'
};
const ic = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;

/* ---------- pomocnicze ---------- */
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3500); };
const fail = e => { console.error(e); toast(e?.name === 'QuotaExceededError' ? 'Brak miejsca w telefonie. Zwolnij pamięć i spróbuj ponownie.' : (e?.user || 'Nie udało się. Spróbuj ponownie.')); };
const userError = m => Object.assign(new Error(m), { user: m });
let urls = [];
const urlOf = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };
async function fileUrl(id) { const f = await get('files', id); return f ? urlOf(f.blob) : ''; }
const head = (title, back, right = '', extra = '') => `<header class="head"><div class="row">${back ? `<a class="icon" href="${esc(back)}" aria-label="Wróć">${ic('back')}</a>` : ''}<h1>${title}</h1>${right}</div>${extra}</header>`;
const verified = i => i.verified ? '<span class="ok small">Sprawdzone</span>' : '<span class="no small">Niesprawdzone</span>';
const ampBox = a => { const f = FUSES.find(x => x[0] === a); return `<span class="amp" style="background:${f ? f[1] : 'transparent'};color:${['4', '5', '20', '25', '40', '2', '35'].includes(a) ? '#111' : f ? '#fff' : 'inherit'}">${f ? esc(a.replace('.', ',')) : '?'}</span>`; };
const link = i => i.type === 'schemat' ? '#/schemat/' + esc(i.id) : ['naprawa', 'notatka', 'historia'].includes(i.type) ? '#/wpis/' + esc(i.id) : '#/edytuj/' + esc(i.id);
const go = h => { if (location.hash === h) route(); else location.hash = h; };
async function thumb(id) {
  const f = await get('files', id);
  if (!f) return '';
  return f.blob.type === 'application/pdf' ? '<span class="pdf">PDF</span>' : `<img class="thumb" src="${urlOf(f.blob)}" alt="">`;
}
async function row(i, car) {
  let left = '', right = '', sub = [];
  if (i.type === 'moment') { right = `<span class="val">${esc(i.value)} Nm${i.angle ? `<small>${esc(i.angle)}</small>` : ''}</span>`; sub = [i.source && 'Źródło: ' + i.source, i.note]; }
  if (i.type === 'plyn') { right = i.value ? `<span class="val">${esc(i.value)}</span>` : ''; sub = [i.spec, i.source && 'Źródło: ' + i.source, i.note]; }
  if (i.type === 'bezpiecznik') { left = ampBox(i.amp); sub = [i.circuit, i.place, i.source && 'Źródło: ' + i.source, i.note]; }
  if (i.type === 'schemat') { left = await thumb(i.file); sub = [i.kind, (i.pins || []).length ? 'Punkty: ' + i.pins.length : '']; }
  if (i.type === 'naprawa') { const s = i.steps || []; sub = [s.length ? `Zrobione kroki: ${s.filter(x => x.done).length} z ${s.length}` : 'Bez kroków']; }
  if (i.type === 'historia') sub = [i.date && new Date(i.date + 'T12:00').toLocaleDateString('pl-PL'), i.km && i.km + ' km', i.cost && i.cost + ' zł'];
  if (i.type === 'notatka') sub = [(i.note || '').slice(0, 100)];
  if (car !== undefined) sub.unshift(`${carName(car)}, ${TYPES[i.type].n.toLowerCase()}`);
  return `<li><a class="item" href="${link(i)}">${left}<div><b>${esc(i.name)}</b>${sub.filter(Boolean).map(s => `<span class="muted small">${esc(s)}</span>`).join('')}${['moment', 'plyn', 'bezpiecznik'].includes(i.type) ? verified(i) : ''}</div>${right}</a></li>`;
}
const rows = async (l, car) => l.length ? `<ul class="list">${(await Promise.all(l.map(i => row(i, car)))).join('')}</ul>` : '';

/* ---------- ekrany ---------- */
const V = {};
V.auta = async () => {
  const cars = (await all('cars')).sort((a, b) => (b.t || 0) - (a.t || 0));
  app.innerHTML = head('Warsztatownik', '', '<a class="icon" href="#/auto-nowe">Dodaj auto</a>', '<input class="search" type="search" placeholder="Szukaj części, auta, kodu błędu" aria-label="Szukaj" data-go-search>') +
    `<div class="body">${cars.length ? cars.map(c => `<a class="car" href="#/auto/${esc(c.id)}"><h2>${esc(carName(c))}</h2>${carSub(c) ? `<span class="muted">${esc(carSub(c))}</span>` : ''}${c.plate ? `<span class="plate"><span>${esc(c.plate)}</span></span>` : ''}</a>`).join('') : '<div class="empty"><h2>Nie ma jeszcze żadnego auta</h2><p>Dodaj pierwsze, a potem wrzuć do niego schematy, momenty i notatki.</p><a class="btn" href="#/auto-nowe">Dodaj auto</a></div>'}</div>`;
};
V.auto = async id => {
  const c = await get('cars', id); if (!c) return go('#/auta');
  const items = (await all('items')).filter(i => i.carId === id);
  const n = t => items.filter(i => i.type === t).length;
  app.innerHTML = head(esc(carName(c)), '#/auta', `<a class="icon" href="#/auto-edytuj/${esc(id)}">Edytuj</a>`, (carSub(c) ? `<p>${esc(carSub(c))}</p>` : '') + (c.plate ? `<span class="plate"><span>${esc(c.plate)}</span></span>` : '') + (c.vin ? `<p class="small">VIN: ${esc(c.vin)}</p>` : '')) +
    `<div class="body">${c.demo ? '<p class="warn">To auto pokazowe. Wartości są zmyślone, nie używaj ich przy naprawie. Możesz je usunąć w edycji auta.</p>' : ''}${c.note ? `<p class="pre">${esc(c.note)}</p>` : ''}<div class="drawers">${Object.entries(TYPES).map(([k, t]) => `<a href="#/dzial/${esc(id)}/${k}">${fuse(t.c)}<b>${t.n}</b><span>${n(k) || 'pusto'}</span></a>`).join('')}</div></div>`;
};
V.dzial = async (cid, type) => {
  const c = await get('cars', cid), t = TYPES[type]; if (!c || !t) return go('#/auta');
  const l = (await all('items')).filter(i => i.carId === cid && i.type === type);
  l.sort((a, b) => type === 'historia' ? String(b.date).localeCompare(String(a.date)) : a.name.localeCompare(b.name, 'pl', { numeric: true }));
  app.innerHTML = head(t.n, '#/auto/' + cid, `<a class="icon" href="#/nowy/${esc(cid)}/${type}">Dodaj</a>`, `<p>${esc(carName(c))}</p>`) +
    `<div class="body">${await rows(l) || `<div class="empty"><h2>Tu jest jeszcze pusto</h2><a class="btn" href="#/nowy/${esc(cid)}/${type}">Dodaj ${t.one}</a></div>`}</div>`;
};
V.wpis = async id => {
  const i = await get('items', id); if (!i) return go('#/auta');
  const c = await get('cars', i.carId), ph = await Promise.all((i.photos || []).map(async p => `<a href="#/foto/${esc(p)}/${esc(id)}"><img src="${await fileUrl(p)}" alt="Zdjęcie do wpisu"></a>`));
  const sect = (h, t) => t ? `<section><h3>${h}</h3><p class="pre">${esc(t)}</p></section>` : '';
  const facts = i.type === 'historia' ? [i.date && new Date(i.date + 'T12:00').toLocaleDateString('pl-PL'), i.km && i.km + ' km', i.cost && 'części: ' + i.cost + ' zł'].filter(Boolean).join(', ') : '';
  app.innerHTML = head(esc(i.name), `#/dzial/${i.carId}/${i.type}`, `<a class="icon" href="#/edytuj/${esc(id)}">Edytuj</a>`, `<p>${esc(carName(c))}</p>`) +
    `<div class="body">${i.danger ? `<div class="warn"><b>Uwaga</b><p class="pre">${esc(i.danger)}</p></div>` : ''}${facts ? `<p><b>${esc(facts)}</b></p>` : ''}${sect('Narzędzia i części', i.tools)}${i.note ? `<p class="pre">${esc(i.note)}</p>` : ''}
    ${(i.steps || []).length ? `<ol class="list">${i.steps.map((s, n) => `<li><label class="check"><input type="checkbox" data-step="${n}" data-id="${esc(id)}" ${s.done ? 'checked' : ''}><span>${n + 1}. ${esc(s.text)}</span></label></li>`).join('')}</ol><button class="btn alt" data-act="resetSteps" data-id="${esc(id)}">Odznacz wszystkie kroki</button>` : ''}
    ${ph.length ? `<div class="photos">${ph.join('')}</div>` : ''}</div>`;
  if (i.type === 'naprawa') awake();
};

/* formularze */
let form = null;
async function field([k, label, t, ph = ''], o) {
  const v = o[k];
  if (t === 'tick') return `<label class="check tick"><input type="checkbox" name="${k}" ${v ? 'checked' : ''}><b>${label}</b></label>`;
  if (Array.isArray(t)) return `<label class="f"><span>${label}</span><select name="${k}">${t.map(x => `<option value="${x}" ${x === v ? 'selected' : ''}>${k === 'amp' ? (x ? x.replace('.', ',') + ' A' : 'nie wiem') : x}</option>`).join('')}</select></label>`;
  if (t === 'area' || t === 'steps') return `<label class="f"><span>${label}</span><textarea name="${k}" placeholder="${esc(ph)}">${esc(t === 'steps' ? (v || []).map(s => s.text).join('\n') : v)}</textarea></label>`;
  if (t === 'file') return `<label class="f"><span>${label}</span><input type="file" accept="image/*,application/pdf" data-file>${v ? '<small class="muted">Plik jest dodany. Wybierz nowy tylko wtedy, gdy chcesz go zamienić. Punkty wtedy znikną.</small>' : ''}</label>`;
  if (t === 'photos') return `<div class="f"><label class="f"><span>${label}</span><input type="file" accept="image/*" multiple data-photos></label><div class="photos" id="ph"></div></div>`;
  return `<label class="f"><span>${label}</span><input name="${k}" type="${t === 'date' ? 'date' : 'text'}" ${t === 'dec' ? 'inputmode="decimal"' : ''} value="${esc(v)}" placeholder="${esc(ph)}" autocomplete="off" ${k === 'plate' || k === 'vin' ? 'autocapitalize="characters"' : ''}></label>`;
}
async function drawPhotos() {
  const box = $('#ph'), mine = form; if (!box) return;
  const h = await Promise.all(form.photos.map(async (p, n) => `<div><img src="${p.blob ? urlOf(p.blob) : await fileUrl(p.id)}" alt="Zdjęcie ${n + 1}"><button type="button" data-act="rmPhoto" data-n="${n}" aria-label="Usuń zdjęcie ${n + 1}">×</button></div>`));
  if (form === mine) box.innerHTML = h.join('');
}
async function showForm(kind, o, fields, title, back) {
  form = { kind, o, fields, back, photos: (o.photos || []).map(id => ({ id })), file: null, busy: 0 };
  app.innerHTML = head(title, back) + `<div class="body"><form novalidate data-form>${(await Promise.all(fields.map(f => field(f, o)))).join('')}<button class="btn" type="submit">Zapisz</button></form>${o.id ? `<button class="btn bad" data-act="${kind === 'car' ? 'delCar' : 'delItem'}" data-id="${esc(o.id)}">Usuń</button>` : ''}</div>`;
  await drawPhotos();
}
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
V['auto-nowe'] = () => showForm('car', {}, CAR_F, 'Nowe auto', '#/auta');
V['auto-edytuj'] = async id => { const c = await get('cars', id); return c ? showForm('car', c, CAR_F, 'Edytuj auto', '#/auto/' + id) : go('#/auta'); };
V.nowy = async (cid, type) => TYPES[type] && await get('cars', cid) ? showForm('item', { carId: cid, type, ...(type === 'historia' ? { date: today() } : {}) }, TYPES[type].f, 'Dodaj ' + TYPES[type].one, `#/dzial/${cid}/${type}`) : go('#/auta');
V.edytuj = async id => { const i = await get('items', id); return i ? showForm('item', i, TYPES[i.type].f, 'Edytuj', i.type === 'schemat' || ['naprawa', 'notatka', 'historia'].includes(i.type) ? link(i) : `#/dzial/${i.carId}/${i.type}`) : go('#/auta'); };

async function shrink(file) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return new Blob([await file.arrayBuffer()], { type: 'application/pdf' });
  const u = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = u;
    await im.decode().catch(() => { throw userError('Telefon nie umie otworzyć tego zdjęcia. Zrób zrzut ekranu i dodaj go zamiast oryginału.'); });
    const k = Math.min(1, 2600 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height);
    const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', .86)); if (!b) throw userError('Nie udało się zapisać zdjęcia.');
    return b;
  } finally { URL.revokeObjectURL(u); }
}
async function save(el) {
  const f = form; if (f.busy) return toast('Poczekaj, wczytuję zdjęcie.');
  const o = { ...f.o }, d = new FormData(el), put = { files: [] }, del = { files: [] };
  for (const [k, , t] of f.fields) {
    if (t === 'file' || t === 'photos') continue;
    if (t === 'tick') o[k] = d.has(k);
    else if (t === 'steps') { const old = [...(o.steps || [])]; o.steps = d.get(k).split('\n').map(s => s.trim()).filter(Boolean).map(text => { const n = old.findIndex(s => s.text === text); return { text, done: n >= 0 ? old.splice(n, 1)[0].done : false }; }); }
    else o[k] = String(d.get(k) ?? '').trim();
  }
  for (const [k, l, t] of f.fields) if (l.endsWith('*') && !(t === 'file' ? f.file || o.file : o[k])) { toast(`Uzupełnij: ${l.replace(' *', '')}`); el.elements[k]?.focus(); return; }
  if (o.type === 'moment' && !(num(o.value) > 0)) { toast('Moment wpisz jako samą liczbę, np. 12,5'); el.elements.value.focus(); return; }
  f.busy++;
  try {
    o.id ||= uid(); o.t = Date.now();
    if (f.file) { const id = uid(); put.files.push({ id, blob: f.file }); if (o.file) del.files.push(o.file); o.file = id; o.pins = []; }
    if (f.fields.some(x => x[2] === 'photos')) {
      const keep = f.photos.map(p => { if (!p.blob) return p.id; const id = uid(); put.files.push({ id, blob: p.blob }); return id; });
      del.files.push(...(o.photos || []).filter(p => !keep.includes(p))); o.photos = keep;
    }
    put[f.kind === 'car' ? 'cars' : 'items'] = [o];
    await write({ put, del });
    navigator.storage?.persist?.().catch(() => {});
    toast('Zapisano'); location.replace(f.kind === 'car' ? '#/auto/' + o.id : o.type === 'schemat' || ['naprawa', 'notatka', 'historia'].includes(o.type) ? link(o) : f.back);
  } finally { f.busy--; }
}

/* ---------- przeglądarka schematów ---------- */
let vw = null, pdfLib;
async function openPdf(blob) {
  pdfLib ||= import('./lib/pdf.js').then(m => { m.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.js', document.baseURI).href; return m; }).catch(e => { pdfLib = null; throw e; });
  const lib = await pdfLib;
  return lib.getDocument({ data: await blob.arrayBuffer(), isEvalSupported: false }).promise.catch(() => { throw userError('Nie można otworzyć tego PDF. Może być uszkodzony lub zabezpieczony hasłem.'); });
}
async function viewer(fileId, item, back) {
  const f = await get('files', fileId); if (!f) { toast('Nie ma tego pliku'); return go(back); }
  document.body.classList.add('full');
  app.innerHTML = `<div class="viewer"><div class="vtop"><a class="icon" href="${esc(back)}" aria-label="Wróć">${ic('back')}</a><h2>${esc(item ? item.name : 'Zdjęcie')}</h2><button class="icon" data-act="fit">Całość</button>${item ? `<a class="icon" href="#/edytuj/${esc(item.id)}">Edytuj</a>` : ''}</div><div class="stagebox"><div class="stage"></div></div><div class="vbot"></div></div>`;
  const me = vw = { item, page: 1, pages: 1, sel: null, add: false, x: 0, y: 0, k: 1, w: 1, h: 1, box: $('.stagebox'), stage: $('.stage'), pts: new Map(), pdf: null };
  gestures(me);
  if (f.blob.type === 'application/pdf') { $('.vbot').textContent = 'Otwieram PDF…'; const pdf = await openPdf(f.blob); if (vw !== me) return pdf.destroy(); me.pdf = pdf; me.pages = pdf.numPages; await drawPage(); }
  else { const im = new Image(); im.alt = item ? item.name : 'Zdjęcie'; im.src = urlOf(f.blob); await im.decode().catch(() => { throw userError('Nie można otworzyć zdjęcia.'); }); if (vw !== me) return; me.w = im.naturalWidth; me.h = im.naturalHeight; me.media = im; fit(); drawPins(); }
  if (item) awake();
}
async function drawPage() {
  const v = vw, n = v.page, tok = v.tok = {}, p = await v.pdf.getPage(n), base = p.getViewport({ scale: 1 });
  const vp = p.getViewport({ scale: Math.min(4, 2600 / Math.max(base.width, base.height)) }), cv = document.createElement('canvas');
  cv.width = vp.width; cv.height = vp.height; await p.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
  if (vw !== v || v.tok !== tok) return;
  v.w = cv.width; v.h = cv.height; v.media = cv; fit(); drawPins();
}
function place() { const v = vw; if (!v) return; v.stage.style.cssText = `width:${v.w}px;height:${v.h}px;transform:translate(${v.x}px,${v.y}px) scale(${v.k});--inv:${1 / v.k}`; }
function fit() { const v = vw, r = v.box.getBoundingClientRect(); v.min = Math.min(r.width / v.w, r.height / v.h); v.k = v.min; v.x = (r.width - v.w * v.k) / 2; v.y = (r.height - v.h * v.k) / 2; place(); }
function clamp(v) { const r = v.box.getBoundingClientRect(), m = 60; v.x = Math.min(r.width - m, Math.max(m - v.w * v.k, v.x)); v.y = Math.min(r.height - m, Math.max(m - v.h * v.k, v.y)); }
function zoom(v, k, cx, cy) { k = Math.min(Math.max(k, v.min * .8), Math.max(4, v.min * 8)); v.x = cx - (cx - v.x) * k / v.k; v.y = cy - (cy - v.y) * k / v.k; v.k = k; }
const pins = () => vw.item?.pins || [];
function drawPins() {
  const v = vw; v.stage.replaceChildren(v.media);
  pins().forEach((p, n) => { if ((p.page || 1) !== v.page) return; const b = document.createElement('button'); b.className = 'pin' + (p.id === v.sel ? ' on' : ''); b.dataset.pin = p.id; b.style.left = p.x * 100 + '%'; b.style.top = p.y * 100 + '%'; b.setAttribute('aria-label', p.name); b.innerHTML = `<i>${n + 1}</i>`; v.stage.append(b); });
  const s = pins().find(p => p.id === v.sel), before = v.box.clientHeight;
  $('.vbot').innerHTML = (v.pages > 1 ? `<div class="pager"><button class="btn alt" data-act="page" data-d="-1" ${v.page < 2 ? 'disabled' : ''}>Poprzednia</button><b>${v.page} z ${v.pages}</b><button class="btn alt" data-act="page" data-d="1" ${v.page >= v.pages ? 'disabled' : ''}>Następna</button></div>` : '') +
    (!v.item ? '<span class="muted">Rozsuń palce, żeby powiększyć.</span>' : v.edit ? `<form data-pinform novalidate><label class="f"><span>Nazwa części</span><input name="name" value="${esc(v.edit.name)}" autocomplete="off"></label><label class="f"><span>Moment lub inna wartość</span><input name="value" value="${esc(v.edit.value)}" placeholder="np. 40 Nm" autocomplete="off"></label><label class="f"><span>Uwagi</span><input name="note" value="${esc(v.edit.note)}" autocomplete="off"></label><div class="btns"><button class="btn">Zapisz punkt</button><button type="button" class="btn alt" data-act="pinCancel">Anuluj</button></div></form>` :
      v.add ? '<b>Dotknij części na schemacie</b><button class="btn alt" data-act="pinCancel">Anuluj</button>' :
        (s ? `<div class="split"><div style="flex:1;min-width:0"><h3>${esc(s.name)}</h3>${s.value ? `<p class="result ok">${esc(s.value)}</p>` : ''}${s.note ? `<p class="pre">${esc(s.note)}</p>` : ''}</div></div><div class="btns"><button class="btn alt" data-act="pinEdit">Popraw punkt</button><button class="btn bad" data-act="pinDel">Usuń punkt</button></div>` : v.item.note ? `<p class="pre">${esc(v.item.note)}</p>` : '') +
        (pins().length ? `<div class="chips">${pins().map((p, n) => `<button data-chip="${esc(p.id)}" aria-pressed="${p.id === v.sel}">${n + 1}. ${esc(p.name)}</button>`).join('')}</div>` : '') + '<button class="btn" data-act="pinAdd">Dodaj punkt</button>');
  const near = Math.abs(v.k - v.min) < 1e-6;
  if (near) fit(); else { v.y += (v.box.clientHeight - before) / 2; clamp(v); place(); }
  $('.chips [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
async function selectPin(id, center) {
  const v = vw, p = pins().find(x => x.id === id); if (!p || v.edit) return;
  v.sel = id; v.add = false;
  if ((p.page || 1) !== v.page) { v.page = p.page; await drawPage(); } else drawPins();
  if (center && vw === v) { const r = v.box.getBoundingClientRect(); v.k = Math.max(v.k, v.min * 2); v.x = r.width / 2 - p.x * v.w * v.k; v.y = r.height / 2 - p.y * v.h * v.k; place(); }
}
async function savePins(list) { const it = { ...vw.item, pins: list, t: Date.now() }; await write({ put: { items: [it] } }); if (vw) vw.item = it; }
function gestures(v) {
  const at = e => { const r = v.box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  let moved = 0, multi = false, start = null;
  v.box.onpointerdown = e => { v.box.setPointerCapture(e.pointerId); const p = at(e); if (!v.pts.size) { moved = 0; multi = false; start = e.target.closest('.pin')?.dataset.pin; } else multi = true; v.pts.set(e.pointerId, p); };
  v.box.onpointermove = e => {
    const o = v.pts.get(e.pointerId); if (!o) return; const p = at(e), other = [...v.pts].find(([i]) => i !== e.pointerId)?.[1];
    if (other) { const d0 = Math.hypot(o.x - other.x, o.y - other.y), d1 = Math.hypot(p.x - other.x, p.y - other.y); v.x += (p.x - o.x) / 2; v.y += (p.y - o.y) / 2; if (d0 > 1) zoom(v, v.k * d1 / d0, (p.x + other.x) / 2, (p.y + other.y) / 2); }
    else { moved += Math.hypot(p.x - o.x, p.y - o.y); if (moved > 8 || multi) { v.x += p.x - o.x; v.y += p.y - o.y; } }
    v.pts.set(e.pointerId, p); clamp(v); place();
  };
  const end = e => {
    if (!v.pts.delete(e.pointerId) || e.type !== 'pointerup' || v.pts.size || multi || moved > 8 || !v.media) return;
    if (v.add) { const p = at(e), x = (p.x - v.x) / v.k / v.w, y = (p.y - v.y) / v.k / v.h; if (x < 0 || y < 0 || x > 1 || y > 1) return toast('Dotknij wewnątrz schematu'); v.add = false; v.edit = { x, y, page: v.page }; drawPins(); $('[data-pinform] input').focus(); }
    else if (start) selectPin(start).catch(fail);
    else if (v.sel && !v.edit) { v.sel = null; drawPins(); }
  };
  v.box.onpointerup = v.box.onpointercancel = end;
  v.box.onwheel = e => { e.preventDefault(); const p = at(e); zoom(v, v.k * Math.exp(-e.deltaY / 400), p.x, p.y); clamp(v); place(); };
}
addEventListener('resize', () => { if (vw?.media && !vw.edit) fit(); });
V.schemat = async id => { const i = await get('items', id); return i ? viewer(i.file, i, `#/dzial/${i.carId}/schemat`) : go('#/auta'); };
V.foto = (fid, iid) => viewer(fid, null, '#/wpis/' + iid);

/* ---------- szukanie ---------- */
let q = '';
V.szukaj = async () => {
  app.innerHTML = head('Szukaj', '', '', `<input class="search" type="search" id="q" value="${esc(q)}" placeholder="np. golf rozrząd albo P0420" aria-label="Szukaj" autocomplete="off">`) + '<div class="body" id="res"></div>';
  $('#q').focus(); await search();
};
let sTok;
async function search() {
  const box = $('#res'), tok = sTok = {}, w = norm(q).split(/\s+/).filter(Boolean); if (!box) return;
  if (!w.length) { box.innerHTML = '<p class="muted">Szuka w autach, schematach, punktach, naprawach, notatkach i kodach błędów.</p>'; return; }
  const cars = await all('cars'), items = await all('items'), hit = t => { const s = norm(t); return w.every(x => s.includes(x)); }, byId = new Map(cars.map(c => [c.id, c]));
  const carText = c => c ? [c.brand, c.model, c.engine, c.year, c.plate, c.vin].join(' ') : '';
  const ch = cars.filter(c => hit(carText(c) + ' ' + (c.note || '')));
  // Trafienie musi dotyczyć samego wpisu, inaczej nazwa auta wyświetliłaby wszystkie jego wpisy.
  const ih = items.map(i => { const own = norm([TYPES[i.type].n, i.name, i.value, i.angle, i.source, i.note, i.kind, i.circuit, i.place, i.spec, i.tools, i.danger, ...(i.steps || []).map(s => s.text), ...(i.pins || []).flatMap(p => [p.name, p.value, p.note])].join(' ')); return { i, own }; })
    .filter(({ i, own }) => hit(own + ' ' + carText(byId.get(i.carId))) && w.some(x => own.includes(x))).map(x => x.i);
  const oh = OBD.filter(o => hit(o.join(' ')));
  const shown = ih.slice(0, 80), il = (await Promise.all(shown.map(i => row(i, byId.get(i.carId) || null)))).join('');
  if (tok !== sTok || !$('#res')) return;
  box.innerHTML = (ch.length ? `<h2>Auta</h2><ul class="list">${ch.map(c => `<li><a class="item" href="#/auto/${esc(c.id)}"><div><b>${esc(carName(c))}</b><span class="muted small">${esc([carSub(c), c.plate].filter(Boolean).join(', '))}</span></div></a></li>`).join('')}</ul>` : '') +
    (il ? `<h2>Wpisy</h2><ul class="list">${il}</ul>${ih.length > 80 ? '<p class="muted">Pokazuję pierwsze 80. Dopisz kolejne słowo.</p>' : ''}` : '') + (oh.length ? `<h2>Kody błędów</h2>${table(oh)}` : '') ||
    '<div class="empty"><h2>Nic nie znalazłem</h2><p>Spróbuj krótszego słowa.</p></div>';
}
const table = l => `<table class="tbl"><tbody>${l.map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

/* ---------- narzędzia ---------- */
const TOOLS = { obd: ['Kody błędów OBD', '#cf2e2e'], przelicznik: ['Przeliczniki', '#2673c9'], prad: ['Prąd i spadek napięcia', '#f2c61f'], opony: ['Porównanie opon', '#7a4a2b'], kolory: ['Kolory bezpieczników', '#2f9a4b'], zaciski: ['Oznaczenia zacisków', '#7b4fa3'], akumulator: ['Napięcie akumulatora', '#ef8a1d'] };
const inp = (id, l, v = '', ph = '') => `<label class="f"><span>${l}</span><input id="${id}" data-calc inputmode="decimal" value="${v}" placeholder="${ph}" autocomplete="off"></label>`;
const UNITS = { nm: ['Nm', 1], ft: ['ft-lb', 1.3558179483], kgm: ['kGm', 9.80665], bar: ['bar', 1], psi: ['psi', .0689475729], kpa: ['kPa', .01] };
V.narzedzia = async t => {
  if (!TOOLS[t]) { app.innerHTML = head('Narzędzia') + `<div class="body"><div class="drawers">${Object.entries(TOOLS).map(([k, [n, c]]) => `<a href="#/narzedzia/${k}">${fuse(c)}<b>${n}</b></a>`).join('')}</div></div>`; return; }
  const u = k => `<label class="f"><span>${UNITS[k][0]}</span><input data-unit="${k}" inputmode="decimal" autocomplete="off"></label>`;
  const b = {
    obd: () => `<label class="f"><span>Kod lub objaw</span><input id="obdq" placeholder="np. P0301 albo katalizator" autocomplete="off" autocapitalize="characters"></label><p class="muted small">Popularne kody ogólne. Pozostałe, zwłaszcza kody producenta (np. P1xxx), sprawdź w dokumentacji auta.</p><div id="obd">${table(OBD)}</div>`,
    przelicznik: () => `<h2>Moment</h2><div class="fields">${['nm', 'ft', 'kgm'].map(u).join('')}</div><h2>Ciśnienie</h2><div class="fields">${['bar', 'psi', 'kpa'].map(u).join('')}</div>`,
    prad: () => `<h2>Ile amperów bierze odbiornik</h2><div class="two">${inp('w', 'Moc w W', '', '55')}${inp('v', 'Napięcie w V', '12')}</div><p class="result" id="r1"></p><h2>Spadek napięcia na przewodzie</h2><div class="two">${inp('a', 'Prąd w A', '', '10')}${inp('l', 'Długość w m', '', '4')}</div>${inp('s', 'Przekrój miedzi w mm²', '', '2,5')}<p class="result" id="r2"></p><p class="muted small">Długość w jedną stronę. Liczę przewód tam i z powrotem, miedź w temperaturze około 20°C.</p>`,
    opony: () => `<h2>Obecna</h2>${tyre('o', ['205', '55', '16'])}<h2>Nowa</h2>${tyre('n', ['', '', ''])}<p class="result" id="r3"></p><p class="muted small">To tylko porównanie średnicy. Dopuszczone rozmiary sprawdź w dokumentacji auta.</p>`,
    kolory: () => `<ul class="list">${FUSES.map(f => `<li class="item">${ampBox(f[0])}<div><b>${f[0].replace('.', ',')} A</b><span class="muted">${f[2]}</span></div></li>`).join('')}</ul><p class="muted small">Typowe kolory bezpieczników płytkowych. Zawsze sprawdź też liczbę na bezpieczniku.</p>`,
    zaciski: () => table(DIN) + '<p class="muted small">Oznaczenia według DIN 72552. Część producentów używa własnych.</p>',
    akumulator: () => table(BATT) + '<p class="muted small">Orientacyjnie dla zwykłego akumulatora kwasowego 12 V po kilku godzinach postoju. Typ AGM i temperatura zmieniają te wartości.</p>'
  };
  app.innerHTML = head(TOOLS[t][0], '#/narzedzia') + `<div class="body">${b[t]()}</div>`; calc();
};
const tyre = (p, v) => `<div class="two" style="grid-template-columns:repeat(3,1fr)">${inp(p + 'w', 'Szerokość', v[0], '225')}${inp(p + 'p', 'Profil', v[1], '45')}${inp(p + 'r', 'Felga w calach', v[2], '17')}</div>`;
function calc() {
  const g = id => { const e = document.getElementById(id); return e ? num(e.value) : NaN; }, pos = (...x) => x.every(n => n > 0 && isFinite(n)), out = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
  const [w, v, a, l, s] = ['w', 'v', 'a', 'l', 's'].map(g);
  out('r1', pos(w, v) ? pl(w / v) + ' A' : 'Wpisz moc i napięcie');
  const dv = 2 * l * a * .0175 / s; out('r2', pos(a, l, s) ? pl(dv) + ' V' + (pos(v) ? `, czyli ${pl(dv / v * 100, 1)}% z ${pl(v)} V` : '') : 'Wpisz prąd, długość i przekrój');
  const dia = p => { const x = ['w', 'p', 'r'].map(k => g(p + k)); return pos(...x) ? 2 * x[0] * x[1] / 100 + x[2] * 25.4 : NaN; }, o = dia('o'), n = dia('n');
  out('r3', pos(o, n) ? `Średnica ${pl(o, 0)} mm i ${pl(n, 0)} mm, różnica ${n > o ? '+' : ''}${pl((n / o - 1) * 100, 1)}%. Przy 100 km/h na liczniku zmiana daje około ${pl(100 * n / o, 1)} km/h.` : 'Wpisz oba rozmiary');
}

/* ---------- zakupy i ustawienia ---------- */
V.zakupy = async () => {
  const l = (await all('shop')).sort((a, b) => a.done - b.done || b.t - a.t);
  app.innerHTML = head('Do kupienia') + `<div class="body"><form data-shop novalidate><label class="f"><span>Część lub materiał</span><input name="text" placeholder="np. klocki przód, Golf" autocomplete="off"></label><button class="btn">Dodaj do listy</button></form>${l.length ? `<ul class="list">${l.map(s => `<li class="split"><label class="check"><input type="checkbox" data-shopid="${esc(s.id)}" ${s.done ? 'checked' : ''}><span>${esc(s.text)}</span></label><button class="del" data-act="delShop" data-id="${esc(s.id)}" aria-label="Usuń ${esc(s.text)}">×</button></li>`).join('')}</ul>` : '<p class="muted">Lista jest pusta.</p>'}</div>`;
};
V.ustawienia = async () => {
  const th = store.get('motyw') || 'auto', last = store.get('kopia'), e = await navigator.storage?.estimate?.().catch(() => null);
  backup = null;
  app.innerHTML = head('Ustawienia') + `<div class="body"><h2>Kopia zapasowa</h2><p>Wszystkie dane są tylko w tym telefonie. Zgubiony telefon albo wyczyszczona przeglądarka oznacza utratę danych, dlatego rób kopię regularnie.</p><p class="muted">Ostatnia kopia: ${last ? new Date(+last).toLocaleDateString('pl-PL') : 'jeszcze nie było'}</p><button class="btn" data-act="backup">Przygotuj kopię</button><label class="f"><span>Wczytaj kopię</span><input type="file" data-restore></label>
  <h2>Wygląd</h2><label class="f"><span>Motyw</span><select data-theme-sel>${[['auto', 'Jak w telefonie'], ['light', 'Jasny'], ['dark', 'Ciemny']].map(([k, n]) => `<option value="${k}" ${k === th ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <h2>Miejsce</h2><p>${e?.usage != null ? 'Zajęte: około ' + pl(e.usage / 1048576, 1) + ' MB' : 'Telefon nie podaje zajętego miejsca.'}</p></div>`;
};
let backup = null;
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
async function makeBackup() {
  const parts = [`{"app":"warsztatownik","v":1,"cars":${JSON.stringify(await all('cars'))},"items":${JSON.stringify(await all('items'))},"shop":${JSON.stringify(await all('shop'))},"files":[`];
  const fs = await all('files');
  for (let n = 0; n < fs.length; n++) parts.push(new Blob([(n ? ',' : '') + JSON.stringify({ id: fs[n].id, type: fs[n].blob.type, data: await b64(fs[n].blob) })]));
  parts.push(']}'); return new File(parts, `warsztatownik-${today()}.json`, { type: 'application/json' });
}
async function restore(file) {
  let d; const bad = () => userError('To nie jest kopia z Warsztatownika albo plik jest uszkodzony.');
  try { d = JSON.parse(await file.text()); } catch { throw bad(); }
  const id = o => o && typeof o.id === 'string' && /^[\w-]{1,80}$/.test(o.id), arr = x => x === undefined || Array.isArray(x);
  if (d?.app !== 'warsztatownik' || d.v !== 1 || !STORES.every(s => Array.isArray(d[s]) && d[s].every(id)) || !d.items.every(i => TYPES[i.type] && typeof i.name === 'string' && [i.pins, i.steps, i.photos].every(arr)) || !d.files.every(f => typeof f.data === 'string')) throw bad();
  if (!confirm(`W kopii: auta ${d.cars.length}, wpisy ${d.items.length}. Dołączyć do danych w telefonie? Te same wpisy zostaną zastąpione wersją z kopii.`)) return;
  let files; try { files = d.files.map(f => ({ id: f.id, blob: new Blob([Uint8Array.from(atob(f.data), c => c.charCodeAt(0))], { type: f.type === 'application/pdf' ? f.type : /^image\//.test(f.type) ? f.type : 'image/jpeg' }) })); } catch { throw bad(); }
  await write({ put: { cars: d.cars, items: d.items, shop: d.shop, files } }); toast('Kopia wczytana'); go('#/auta');
}

/* ---------- akcje ---------- */
const A = {
  async delCar({ id }) { if (!confirm('Usunąć auto ze wszystkimi wpisami i zdjęciami? Tego nie da się cofnąć.')) return; const its = (await all('items')).filter(i => i.carId === id); await write({ del: { cars: [id], items: its.map(i => i.id), files: its.flatMap(filesOf) } }); toast('Usunięto auto'); location.replace('#/auta'); },
  async delItem({ id }) { if (!confirm('Usunąć ten wpis? Tego nie da się cofnąć.')) return; const i = await get('items', id); await write({ del: { items: [id], files: filesOf(i) } }); toast('Usunięto'); location.replace(`#/dzial/${i.carId}/${i.type}`); },
  rmPhoto({ n }) { form.photos.splice(+n, 1); return drawPhotos(); },
  async resetSteps({ id }) { const i = await get('items', id); i.steps.forEach(s => s.done = false); await write({ put: { items: [i] } }); await route(); },
  async delShop({ id }) { await write({ del: { shop: [id] } }); await route(); },
  fit() { if (vw.media) fit(); },
  async page({ d }) { vw.page = Math.min(vw.pages, Math.max(1, vw.page + +d)); vw.sel = null; vw.add = false; vw.edit = null; await drawPage(); },
  pinAdd() { vw.add = true; vw.sel = null; drawPins(); }, pinCancel() { vw.add = false; vw.edit = null; drawPins(); },
  pinEdit() { vw.edit = { ...pins().find(p => p.id === vw.sel) }; drawPins(); },
  async pinDel() { if (!confirm('Usunąć punkt?')) return; await savePins(pins().filter(p => p.id !== vw.sel)); vw.sel = null; drawPins(); },
  async backup(_, b) {
    if (!backup) { b.disabled = true; b.textContent = 'Przygotowuję…'; try { backup = await makeBackup(); b.textContent = 'Zapisz plik kopii'; } catch (e) { b.textContent = 'Przygotuj kopię'; throw e; } finally { b.disabled = false; } return; }
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (ios && navigator.canShare?.({ files: [backup] })) { try { await navigator.share({ files: [backup] }); } catch (e) { if (e.name === 'AbortError') return; throw e; } }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(backup); a.download = backup.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    store.set('kopia', Date.now()); toast('Trzymaj plik kopii też poza telefonem');
  }
};
document.addEventListener('click', e => {
  const c = e.target.closest('[data-chip]'); if (c) return void selectPin(c.dataset.chip, true).catch(fail);
  if (e.target.matches?.('.pin') && e.detail === 0) return void selectPin(e.target.dataset.pin).catch(fail); // klawiatura
  const b = e.target.closest('[data-act]'); if (b) Promise.resolve().then(() => A[b.dataset.act](b.dataset, b)).catch(fail);
});
document.addEventListener('focusin', e => { if (e.target.matches('[data-go-search]')) { q = ''; go('#/szukaj'); } });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target;
  try {
    if (f.matches('[data-form]')) await save(f);
    if (f.matches('[data-shop]')) { const text = f.elements.text.value.trim(); if (!text) return toast('Wpisz, co kupić'); await write({ put: { shop: [{ id: uid(), text, done: false, t: Date.now() }] } }); await route(); }
    if (f.matches('[data-pinform]')) { const d = Object.fromEntries(new FormData(f)), name = d.name.trim(); if (!name) return toast('Wpisz nazwę części'); const p = { ...vw.edit, id: vw.edit.id || uid(), name, value: d.value.trim(), note: d.note.trim() }, l = pins(); await savePins(l.some(x => x.id === p.id) ? l.map(x => x.id === p.id ? p : x) : [...l, p]); vw.edit = null; vw.sel = p.id; drawPins(); }
  } catch (x) { fail(x); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { q = t.value; search().catch(fail); }
  if (t.id === 'obdq') { const w = norm(t.value).split(/\s+/).filter(Boolean), l = OBD.filter(o => w.every(x => norm(o.join(' ')).includes(x))); $('#obd').innerHTML = l.length ? table(l) : '<p>Nie ma tego kodu na liście. Sprawdź go w dokumentacji auta.</p>'; }
  if (t.dataset.calc !== undefined) calc();
  if (t.dataset.unit) { const [, k] = UNITS[t.dataset.unit], n = num(t.value), grp = ['nm', 'ft', 'kgm'].includes(t.dataset.unit) ? ['nm', 'ft', 'kgm'] : ['bar', 'psi', 'kpa']; grp.filter(x => x !== t.dataset.unit).forEach(x => { $(`[data-unit=${x}]`).value = isFinite(n) ? String(+(n * k / UNITS[x][1]).toFixed(2)).replace('.', ',') : ''; }); }
});
document.addEventListener('change', async e => {
  const t = e.target, f = form;
  try {
    if (t.dataset.step !== undefined) { const i = await get('items', t.dataset.id); i.steps[+t.dataset.step].done = t.checked; await write({ put: { items: [i] } }); }
    if (t.dataset.shopid) { const s = await get('shop', t.dataset.shopid); s.done = t.checked; await write({ put: { shop: [s] } }); }
    if (t.dataset.themeSel !== undefined) { store.set('motyw', t.value); theme(); }
    if (t.dataset.restore !== undefined && t.files[0]) await restore(t.files[0]);
    if (t.dataset.file !== undefined) { f.file = null; if (t.files[0]) { f.busy++; try { f.file = await shrink(t.files[0]); } catch (x) { t.value = ''; throw x; } finally { f.busy--; } } }
    if (t.dataset.photos !== undefined) { f.busy++; try { for (const x of [...t.files]) f.photos.push({ blob: await shrink(x) }); } finally { f.busy--; t.value = ''; if (form === f) await drawPhotos(); } }
  } catch (x) { fail(x); }
});

/* ---------- start ---------- */
let lock = null;
async function awake() { try { const l = await navigator.wakeLock?.request('screen'); if (/^#\/(schemat|wpis)/.test(location.hash)) lock = l; else l?.release(); } catch { /* telefon nie pozwala */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && lock) awake(); });
const mq = matchMedia('(prefers-color-scheme: dark)');
function theme() { const m = store.get('motyw') || 'auto'; document.documentElement.dataset.theme = m === 'auto' ? (mq.matches ? 'dark' : 'light') : m; }
mq.addEventListener?.('change', theme);
const NAV = [['auta', 'Auta', 'car'], ['szukaj', 'Szukaj', 'find'], ['narzedzia', 'Narzędzia', 'tool'], ['zakupy', 'Zakupy', 'shop'], ['ustawienia', 'Ustawienia', 'set']];
async function route() {
  const [v, ...a] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent), name = Object.hasOwn(V, v) ? v : 'auta';
  const old = urls; urls = []; form = null; sTok = null; if (vw) { vw.pdf?.destroy(); vw = null; } lock?.release().catch(() => {}); lock = null;
  document.body.classList.remove('full');
  const cur = NAV.some(n => n[0] === name) ? name : 'auta';
  $('#nav').innerHTML = NAV.map(([k, n, i]) => `<a href="#/${k}" ${k === cur ? 'aria-current="page"' : ''}>${ic(i)}${n}</a>`).join('');
  try { await V[name](...a); } catch (e) { fail(e); }
  old.forEach(u => URL.revokeObjectURL(u));
}
addEventListener('hashchange', () => { scrollTo(0, 0); route(); });
async function demo() {
  if (store.get('start') || (await all('cars')).length) return;
  const c = 'demo-auto', f = 'demo-plik', x = 'przykład, nie używać', it = (id, type, o) => ({ id: 'demo-' + id, carId: c, type, t: 1, ...o });
  await write({ put: {
    cars: [{ id: c, brand: 'Auto', model: 'pokazowe', engine: 'zmyślony 1.0', year: '2000', plate: 'WZ 0R123', demo: true, t: 1 }],
    files: [{ id: f, blob: new Blob([DEMO_SVG], { type: 'image/svg+xml' }) }],
    items: [
      it('s', 'schemat', { name: 'Napęd rozrządu', kind: 'Mechaniczny', file: f, note: 'Dotknij numeru, żeby podświetlić część.', pins: [{ id: 'p1', x: .5, y: .233, page: 1, name: 'Koło wałka rozrządu', value: '11 Nm', note: x }, { id: 'p2', x: .7, y: .467, page: 1, name: 'Napinacz', value: '22 Nm', note: x }, { id: 'p3', x: .279, y: .507, page: 1, name: 'Rolka prowadząca', value: '', note: '' }, { id: 'p4', x: .5, y: .74, page: 1, name: 'Koło wału korbowego', value: '33 Nm', note: x }] }),
      it('m', 'moment', { name: 'Napinacz paska', value: '22', angle: '', source: x, verified: false }),
      it('b', 'bezpiecznik', { name: 'F1', amp: '15', circuit: 'Gniazdo zapalniczki', place: 'Pod kierownicą', source: x, verified: false }),
      it('p', 'plyn', { name: 'Olej silnikowy', value: '1 l', spec: 'według dokumentacji', source: x, verified: false }),
      it('n', 'naprawa', { name: 'Wymiana filtra kabinowego', tools: 'Nowy filtr, śrubokręt', danger: 'Zapamiętaj kierunek przepływu powietrza na filtrze.', steps: ['Zdejmij osłonę filtra', 'Wyjmij stary filtr', 'Oczyść obudowę', 'Włóż nowy filtr zgodnie ze strzałką', 'Załóż osłonę'].map(text => ({ text, done: false })) }),
      it('o', 'notatka', { name: 'Przykładowa notatka', note: 'Tu zapisz to, o czym warto pamiętać następnym razem.' })
    ] } });
  store.set('start', '1');
}
theme();
demo().then(route).catch(e => { console.error(e); app.innerHTML = head('Warsztatownik') + '<div class="body"><p class="warn">Przeglądarka blokuje zapis danych. Wyłącz tryb prywatny i otwórz stronę ponownie.</p></div>'; });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn(e));
