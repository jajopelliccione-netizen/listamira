'use strict';
/* replaceChildren ignora null/false (altrimenti scrive la parola "null") */
{ const rc = Element.prototype.replaceChildren; Element.prototype.replaceChildren = function (...k) { return rc.apply(this, k.flat().filter((c) => c != null && c !== false)); }; }
const $ = (s, r = document) => r.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k.startsWith('aria-') && typeof v === 'boolean') e.setAttribute(k, String(v)); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach((c) => c != null && c !== false && e.append(c));
  return e;
};
const standalone = () => !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
async function copyText(t) { // copia anche nelle web app iPhone
  try { await copyText(t); return; } catch { /* provo l'altro metodo */ }
  const ta = h('textarea', { readonly: true, style: 'position:fixed;top:0;left:0;opacity:0' }); ta.value = t; document.body.append(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, t.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* */ } ta.remove(); if (!ok) throw new Error('copy');
}
async function shareText(title, text) { // condividi / salva dove stampare e scaricare non si può
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await copyText(text); flash('Elenco copiato: incollalo dove vuoi', true, 2500); } catch { flash('Non riesco a condividere da questo dispositivo.'); }
}
/* icone (solo SVG fissi, nessun dato utente) */
const IC = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  school: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6M12 10h.01"/>',
  tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  close: '<path d="M18 6L6 18M6 6l12 12"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2-5.4A8.5 8.5 0 1 1 21 11.5z"/>',
  euro: '<path d="M18 6.5A7 7 0 1 0 18 17.5M4 10h10M4 14h10"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6"/>',
  bell: '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2M6 14h12v7H6z"/>',
  down: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 21h16"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
};
const ic = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.9'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.innerHTML = IC[n]; return s; };

const MODE = document.body.dataset.mode === 'school' ? 'school' : 'master'; // pannello Mirai (tutte le scuole) o pannello di una scuola
const SINGLE = document.body.dataset.mode === 'mirai'; // pannello solo Mirai: niente scuole, vede solo le sue prenotazioni
const KEY = MODE === 'school' ? 'sd-school' : 'mira-admin';
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem('sd-' + k); localStorage.setItem('sd-' + k, v); } catch { /* */ } return null; };
let cfg, PK = {}, bookings = [], links = [], linksErr = '';
let ALLX = [], SCHN = {}, ALLB = [], ALLL = [], schools = [], access = {}, noAccess = false, schoolsErr = '';
const ui = { view: 'home', filter: 'tutte', q: '', sort: 'recenti', list: 'anagrafica', open: null, school: 'all' };
const schoolOf = (x) => x.school || 'mirai';
const schoolName = (id) => (id === 'esterni' ? 'Esterni' : (schools.find((x) => x.id === id) || {}).name || id);
/* mostra solo i dati della scuola scelta (o di tutte, per l'admin Mirai) */
function applySchool() {
  bookings = ui.school === 'all' ? ALLB : ALLB.filter((b) => schoolOf(b) === ui.school);
  links = ui.school === 'all' ? ALLL : ALLL.filter((l) => schoolOf(l) === ui.school);
}
const capKey = () => 'cap-' + ui.school;

/* ---------- sessione ---------- */
const saved = () => { for (const st of [localStorage, sessionStorage]) { try { const v = JSON.parse(st.getItem(KEY)); if (v) return v; } catch { /* */ } } return null; };
const persist = (v) => { for (const st of [localStorage, sessionStorage]) { try { st.removeItem(KEY); } catch { /* */ } } if (v) { try { (v.remember === false ? sessionStorage : localStorage).setItem(KEY, JSON.stringify(v)); } catch { /* */ } } };
const authErr = () => Object.assign(new Error('auth'), { status: 401 });
async function freshToken() {
  let v = saved(); if (!v) throw authErr();
  if (v.exp < Date.now() + 60000) {
    if (!v.refresh) throw authErr();
    const d = await SD.refreshToken(cfg, v.refresh);
    v = { token: d.id_token, refresh: d.refresh_token, remember: v.remember, exp: Date.now() + (Number(d.expires_in) - 60) * 1000 }; persist(v);
  }
  return v.token;
}
const email = (t) => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch { return ''; } };
async function api(fn) {
  try { return await fn(await freshToken()); }
  catch (e) {
    if (e.status === 401) { showLogin(); throw new Error('auth'); }
    if (e.status === 403) { const v = saved(); throw new Error('Permesso negato per “' + (v ? email(v.token) : '?') + '”. Controlla le regole Firestore pubblicate e l’email admin.'); }
    throw e;
  }
}
function flash(text, ok = false, ms = 4000) { const m = $('#msg'); m.textContent = text; m.className = 'msg ' + (ok ? 'ok' : 'err'); m.hidden = false; clearTimeout(m._t); if (ms) m._t = setTimeout(() => (m.hidden = true), ms); }
function showLogin() { persist(null); $('#app').hidden = true; $('#login').hidden = false; closeSheet(); $('#em').focus(); }
/* limite ai tentativi di accesso: dopo 5 errori si blocca (5, 15, 30, poi 60 minuti) */
const LKEY = 'sd-lock-' + KEY, LSTEPS = [5, 15, 30, 60];
const lockGet = () => { try { return JSON.parse(localStorage.getItem(LKEY)) || { n: 0, until: 0, lv: 0 }; } catch { return { n: 0, until: 0, lv: 0 }; } };
const lockSet = (v) => { try { localStorage.setItem(LKEY, JSON.stringify(v)); } catch { /* */ } };
let lockTimer = null;
function lockTick() {
  clearInterval(lockTimer); const st = lockGet(), btn = $('#login-form button[type=submit], #login-form button:not([type])'), err = $('#login-err');
  const upd = () => { const left = Math.ceil((st.until - Date.now()) / 1000);
    if (left <= 0) { clearInterval(lockTimer); if (btn) btn.disabled = false; if (st.until) { err.hidden = true; lockSet({ ...st, until: 0 }); } return false; }
    if (btn) btn.disabled = true; err.textContent = 'Troppi tentativi sbagliati. Riprova tra ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' minuti.'; err.hidden = false; return true; };
  if (upd()) lockTimer = setInterval(upd, 1000);
}
lockTick();
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const err = $('#login-err'); err.hidden = true;
  const st = lockGet(); if (st.until > Date.now()) return lockTick();
  try { const d = await SD.signIn(cfg, $('#em').value.trim(), $('#pw').value); $('#pw').value = ''; lockSet({ n: 0, until: 0, lv: 0 }); persist({ token: d.idToken, refresh: d.refreshToken, remember: $('#remember').checked, exp: Date.now() + (Number(d.expiresIn) - 60) * 1000 }); start(); }
  catch (ex) {
    $('#pw').value = ''; const tooMany = /TOO_MANY_ATTEMPTS/i.test(String(ex && ex.message));
    const n = st.n + 1;
    if (tooMany || n >= 5) { const lv = Math.min(st.lv, LSTEPS.length - 1); lockSet({ n: 0, lv: st.lv + 1, until: Date.now() + (tooMany ? 30 : LSTEPS[lv]) * 60000 }); lockTick(); }
    else { lockSet({ ...st, n }); await new Promise((r) => setTimeout(r, 1000)); err.textContent = 'Email o password errata. Ti restano ' + (5 - n) + (5 - n === 1 ? ' tentativo.' : ' tentativi.'); err.hidden = false; }
  }
});

/* ---------- dati e calcoli ---------- */
const price = (p) => (PK[p.pacchetto] ? PK[p.pacchetto].price : 0);
const total = (b) => b.people.reduce((s, p) => s + price(p), 0);
const live = () => bookings.filter((b) => b.status !== 'annullata');
const paidOf = (p, b) => (typeof p.pagato === 'boolean' ? p.pagato : !!b.pagato);
const modOf = (p, b) => (typeof p.modulo === 'boolean' ? p.modulo : !!b.autorizzazione);
const isDone = (p) => p.pagato && p.modulo;
const euro = SD.euro;
const dShort = (iso) => new Date(iso).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const dFull = (iso) => new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const fullName = (p) => `${p.nome} ${p.cognome}`;
const initials = (p) => ((p.nome[0] || '') + (p.cognome[0] || '')).toUpperCase();
const ageOf = (p) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.nascita || ''); if (!m) return null; const [ey, em, ed] = cfg.event.date.split('-').map(Number); return ey - +m[1] - (em < +m[2] || (em === +m[2] && ed < +m[3]) ? 1 : 0); };
const dob = (p) => (p.nascita ? p.nascita.split('-').reverse().join('/') : '—');
const waNum = (t) => { const d = t.replace(/\D/g, ''); return t.startsWith('+') || d.startsWith('39') ? d : '39' + d; };
const people = () => live().flatMap((b) => b.people.map((p, idx) => ({ ...p, idx, b, pagato: paidOf(p, b), modulo: modOf(p, b) })));
const byRecent = (a, c) => new Date(c.b.createTime) - new Date(a.b.createTime) || a.idx - c.idx;
/* pagato e modulo sono di ogni singola persona, anche nei gruppi */
function setPerson(b, idx, patch, msg) {
  const arr = b.people.map((p, k) => ({ ...p, pagato: paidOf(p, b), modulo: modOf(p, b), ...(k === idx ? patch : {}) }));
  return save(b, { people: arr, pagato: arr.every((p) => p.pagato), autorizzazione: arr.every((p) => p.modulo) }, msg, true);
}
const byName = (a, c) => a.cognome.localeCompare(c.cognome, 'it') || a.nome.localeCompare(c.nome, 'it');

const MIRAI = { name: 'ITIS Galileo Galilei', phone: '327 665 7718', phoneIntl: '393276657718', instagram: 'https://www.instagram.com/lista.mirai', handle: '@lista.mirai' };
async function load(manual) {
  const btn = $('#refresh'); btn.classList.add('spin');
  try {
    noAccess = false;
    if (SINGLE) {
      schools = [{ id: 'mirai', ...MIRAI }]; access = {}; schoolsErr = ''; ui.school = 'mirai';
      const docs = await api((t) => SD.db.list(cfg, t));
      ALLX = docs.filter((d) => Array.isArray(d.people));
      try { SCHN = Object.fromEntries((await SD.schools.list(cfg)).map((x) => [x.id, x.name])); } catch { SCHN = {}; }
      ALLB = docs.filter((d) => Array.isArray(d.people) && (d.school || 'mirai') === 'mirai').sort((a, c) => c.createTime.localeCompare(a.createTime));
      try { ALLL = (await api((t) => SD.links.list(cfg, t))).filter((l) => (l.school || 'mirai') === 'mirai'); linksErr = ''; } catch (e) { if (e.message === 'auth') throw e; ALLL = []; linksErr = e.message; }
    } else if (MODE === 'master') {
      schoolsErr = '';
      try { // senza le nuove regole Firestore le scuole non sono ancora attive: il pannello funziona come prima
        const accs = await api((t) => SD.access.list(cfg, t)); // solo l'admin Mirai può leggerlo
        access = Object.fromEntries(accs.map((a) => [a.id, a.admins || []]));
        schools = (await api((t) => SD.schools.list(cfg, t))).sort((a, c) => (a.id === 'mirai' ? -1 : c.id === 'mirai' ? 1 : a.name.localeCompare(c.name, 'it')));
        if (!schools.some((x) => x.id === 'mirai')) {
          await api((t) => SD.schools.create(cfg, MIRAI, { id: 'mirai', token: t }));
          if (!(access.mirai)) { await api((t) => SD.access.create(cfg, { admins: [] }, { id: 'mirai', token: t })); access.mirai = []; }
          schools.unshift({ id: 'mirai', ...MIRAI });
        }
      } catch (e) { if (e.message === 'auth') throw e; schoolsErr = e.message; access = {}; schools = [{ id: 'mirai', ...MIRAI }]; }
      const docs = await api((t) => SD.db.list(cfg, t));
      ALLB = docs.filter((d) => Array.isArray(d.people)).sort((a, c) => c.createTime.localeCompare(a.createTime));
      try { ALLL = await api((t) => SD.links.list(cfg, t)); linksErr = ''; } catch (e) { if (e.message === 'auth') throw e; ALLL = []; linksErr = e.message; }
      if (!schoolsErr) for (const x of [...ALLB, ...ALLL]) if (!x.school) { try { const col = x.people ? SD.db : SD.links; await api((t) => col.update(cfg, x.id, { school: 'mirai' }, t)); x.school = 'mirai'; } catch (e) { if (e.message === 'auth') throw e; } }
    } else {
      const me = email((saved() || {}).token || '').toLowerCase();
      const mine = await api((t) => SD.where(cfg, 'snowday_access', 'admins', 'ARRAY_CONTAINS', me, t));
      const ids = mine.map((x) => x.id);
      if (!ids.length) { noAccess = true; schools = []; ALLB = []; ALLL = []; }
      else {
        schools = (await Promise.all(ids.map((id) => SD.schools.get(cfg, id)))).filter(Boolean);
        ALLB = (await Promise.all(ids.map((id) => api((t) => SD.where(cfg, SD.COL, 'school', 'EQUAL', id, t))))).flat().filter((d) => Array.isArray(d.people)).sort((a, c) => c.createTime.localeCompare(a.createTime));
        try { ALLL = (await Promise.all(ids.map((id) => api((t) => SD.where(cfg, 'snowday_links', 'school', 'EQUAL', id, t))))).flat(); linksErr = ''; } catch (e) { if (e.message === 'auth') throw e; ALLL = []; linksErr = e.message; }
        if (!ids.includes(ui.school) || ui.school === 'all') ui.school = ids[0];
      }
    }
    applySchool(); renderSchoolSel(); renderAll(); if (manual) flash('Aggiornato', true, 1500);
  } catch (e) { if (e.message !== 'auth') flash(e.message); }
  btn.classList.remove('spin');
}
function renderSchoolSel() {
  const sel = $('#school-sel'); if (!sel) return;
  const opts = [...(MODE === 'master' ? [['all', 'Tutte le scuole']] : []), ...schools.map((x) => [x.id, x.name]), ...(MODE === 'master' && !SINGLE ? [['esterni', 'Esterni']] : [])];
  sel.replaceChildren(...opts.map(([v, t]) => h('option', { value: v, selected: ui.school === v }, t)));
  sel.value = ui.school; sel.hidden = SINGLE || (opts.length < 2 && MODE === 'school'); document.body.classList.toggle('has-sel', !sel.hidden);
  const nm = $('#school-name'); if (nm) { nm.textContent = MODE === 'school' && schools.length === 1 ? schools[0].name : ''; nm.hidden = !nm.textContent; }
  /* titolo della scheda e nome dell'app: SnowDay · nome della scuola */
  const tt = MODE === 'school' && schools.length === 1 ? 'SnowDay · ' + schools[0].name : SINGLE ? 'SnowDay' : MODE === 'master' ? 'SnowDay · Astra Events' : 'SnowDay Scuola';
  document.title = tt; const am = document.querySelector('meta[name="apple-mobile-web-app-title"]'); if (am) am.content = tt;
}
async function save(b, data, okMsg, keepSheet) {
  const prev = Object.fromEntries(Object.keys(data).map((k) => [k, b[k]]));
  Object.assign(b, data); renderAll(); if (ui.open === b.id && !keepSheet) renderSheet(); // subito, senza aspettare la rete
  try { await api((t) => SD.db.update(cfg, b.id, data, t)); if (data.status && b.link) await syncLink(b.link); if (data.status) renderAll(); if (okMsg) flash(okMsg, true, 1500); }
  catch (e) { Object.assign(b, prev); renderAll(); if (ui.open === b.id) renderSheet(); if (e.message !== 'auth') flash('Non salvato: ' + e.message); }
}

/* ---------- navigazione ---------- */
const VIEWS = [['home', 'Home', 'home'], ['book', 'Prenotazioni', 'users'], ['links', 'Link', 'link'], ...(MODE === 'master' && !SINGLE ? [['schools', 'Scuole', 'school']] : []), ['lists', 'Liste', 'list'], ['tools', 'Strumenti', 'tools']];
function badgeCount() { return people().filter((p) => !p.pagato).length; }
function renderNav() {
  const n = badgeCount();
  $('#tabbar').replaceChildren(...VIEWS.map(([id, label, icon]) => h('button', { class: 'tab', 'aria-current': ui.view === id ? 'page' : 'false', onclick: () => go(id) }, ic(icon), label, id === 'book' && n ? h('span', { class: 'dot' }, String(n)) : null)));
  $('#snav').replaceChildren(...VIEWS.map(([id, label, icon]) => h('button', { 'aria-current': ui.view === id ? 'page' : 'false', onclick: () => go(id) }, ic(icon), label, id === 'book' && n ? h('span', { class: 'n' }, String(n)) : null)));
}
function go(view, opts = {}) {
  Object.assign(ui, opts, { view });
  VIEWS.forEach(([id]) => ($('#v-' + id).hidden = id !== view));
  $('#vtitle').textContent = VIEWS.find((v) => v[0] === view)[1];
  closeSheet(); renderAll(); window.scrollTo(0, 0);
  try { history.replaceState(null, '', '#' + view); } catch { /* */ }
}
function renderAll() { renderNav(); if (noAccess) return renderNoAccess();
  ({ home: renderHome, book: renderBook, links: renderLinks, schools: renderSchools, lists: renderLists, tools: renderTools })[ui.view](); }
$('#refresh').append(ic('refresh')); $('#refresh').addEventListener('click', () => load(true));

/* ---------- RIEPILOGO ---------- */
function renderHome() {
  const L = live(), pp = people(), exp = pp.reduce((s, p) => s + price(p), 0), got = pp.filter((p) => p.pagato).reduce((s, p) => s + price(p), 0);
  const cap = Number(LS(capKey())) || 0, pct = exp ? Math.round((got / exp) * 100) : 0;
  const minors = pp.filter((p) => p.fascia === 'minorenne').length;
  const unpaid = pp.filter((p) => !p.pagato), nodoc = pp.filter((p) => !p.modulo);
  const todayN = bookings.filter((b) => new Date(b.createTime).toDateString() === new Date().toDateString()).reduce((s, b) => s + b.people.length, 0);
  const byPk = {}; pp.forEach((p) => (byPk[p.pacchetto] = (byPk[p.pacchetto] || 0) + 1));
  const days = [...Array(14)].map((_, i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (13 - i)); return d; });
  const perDay = days.map((d) => bookings.filter((b) => new Date(b.createTime).toDateString() === d.toDateString()).reduce((s, b) => s + b.people.length, 0));
  const mx = Math.max(1, ...perDay);
  const act = (icon, label, sub, fn, pri) => h('button', { class: 'act' + (pri ? ' pri' : ''), type: 'button', onclick: fn }, h('span', { class: 'ai' }, ic(icon)), h('b', {}, label), h('small', {}, sub));
  const todo = [
    [unpaid.length, 'Da pagare', unpaid.length === 1 ? '1 persona · ' : unpaid.length + ' persone · ', euro(unpaid.reduce((s, p) => s + price(p), 0)) + ' da incassare', 'euro', 'ic-warn', 'dapagare'],
    [nodoc.length, 'Modulo da ritirare', nodoc.length === 1 ? '1 persona ' : nodoc.length + ' persone ', 'senza modulo firmato', 'doc', 'ic-bad', 'senzamodulo'],
  ].filter((x) => x[0]);
  $('#v-home').replaceChildren(...[
    h('div', { class: 'card hero' },
      h('div', { class: 'lab' }, ui.school === 'all' && MODE === 'master' && !SINGLE ? 'Persone prenotate · tutte le scuole' : 'Persone prenotate'),
      h('div', { class: 'big' }, String(pp.length), cap ? h('small', {}, ' su ' + cap) : null),
      h('div', { class: 'sub' }, h('span', {}, `${L.length} ${L.length === 1 ? 'prenotazione' : 'prenotazioni'} · ${minors} ${minors === 1 ? 'minorenne' : 'minorenni'}`), h('span', {}, todayN ? '+' + todayN + ' oggi' : 'nessuna oggi')),
      cap ? h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, (pp.length / cap) * 100)}%` })) : null),
    h('div', { class: 'acts' },
      act('link', 'Crea link', 'per far prenotare', () => go('links'), true),
      act('users', 'Prenotazioni', pp.length + (pp.length === 1 ? ' persona' : ' persone'), () => go('book', { filter: 'tutte', q: '' })),
      ...(MODE === 'master' && !SINGLE ? [act('school', 'Scuole', schools.length + (schools.length === 1 ? ' scuola' : ' scuole'), () => go('schools'))] : [])),
    h('div', { class: 'card' }, h('h2', {}, 'Da fare'),
      h('div', { class: 'todo' }, todo.length ? todo.map(([n, t, s1, s2, icon, cls, f]) => h('button', { onclick: () => go('book', { filter: f, q: '' }) }, h('span', { class: 'ico ' + cls }, ic(icon)), h('span', { class: 't' }, t, h('small', {}, s1 + s2)), h('span', { class: 'c' }, String(n)), h('span', { class: 'go' }, ic('chev')))) : [h('div', { class: 'allok' }, bookings.length ? 'Tutto in regola ✓' : 'Nessuna prenotazione ancora')])),
    h('div', { class: 'card' }, h('h2', {}, 'Soldi incassati', h('span', {}, pct + '%')),
      h('div', { class: 'moneyl' }, h('b', {}, euro(got)), h('span', {}, 'su ' + euro(exp))),
      h('div', { class: 'bar', style: 'background:var(--s3)' }, h('i', { style: `width:${pct}%` }))),
    h('div', { class: 'grid g2d' },
      h('div', { class: 'card' }, h('h2', {}, 'Pacchetti'),
        h('div', { class: 'stack' }, Object.keys(PK).map((k) => h('i', { class: 'c-' + k.toLowerCase(), style: `flex:${byPk[k] || 0.001}` }))),
        h('div', { class: 'leg' }, Object.values(PK).map((p) => h('div', {}, h('span', { class: 'sq c-' + p.id.toLowerCase() }), `${p.id} · ${p.name}`, h('b', {}, String(byPk[p.id] || 0)), h('small', {}, euro((byPk[p.id] || 0) * p.price)))))),
      h('div', { class: 'card' }, h('h2', {}, 'Andamento', h('span', {}, 'persone al giorno · 14 gg')),
        h('div', { class: 'spark' }, perDay.map((n, i) => h('i', { class: n ? 'on' : '', style: `height:${Math.max(4, (n / mx) * 100)}%`, title: `${dShort(days[i])}: ${n}` }))),
        h('div', { class: 'sparkl' }, h('span', {}, dShort(days[0])), h('span', {}, 'oggi')))),
    SINGLE ? totalsCard() : null,
    MODE === 'master' && !SINGLE && ui.school === 'all' ? schoolsCard() : null,
    h('div', { class: 'card' }, h('h2', {}, 'Ultime prenotazioni', h('button', { class: 'btn sm ghost', onclick: () => go('book', { filter: 'tutte', q: '' }) }, 'Vedi tutte')),
      bookings.length ? h('div', { class: 'list', style: 'border:0;background:none' }, people().sort(byRecent).slice(0, 3).map((p) => rowOf(p))) : h('div', { class: 'empty' }, 'Ancora nessuna prenotazione.'))].filter(Boolean));
}

/* ---------- PRENOTAZIONI ---------- */
const FILTERS = [['tutte', 'Tutte', () => true], ['dapagare', 'Da pagare', (p) => !p.pagato], ['senzamodulo', 'Senza modulo', (p) => !p.modulo], ['complete', 'Complete', isDone]];
const matchQ = (p) => !ui.q || ui.q.toLowerCase().split(/\s+/).every((w) => `${p.b.ref} ${p.nome} ${p.cognome} ${p.telefono}`.toLowerCase().includes(w));
function ageTag(p) { return p.fascia === 'minorenne' ? h('span', { class: 'age min' }, 'Minorenne') : h('span', { class: 'age mag' }, 'Maggiorenne'); }
function rowOf(p, pos) {
  const b = p.b, g = b.people.length;
  /* nel pannello Astra, con "Tutte le scuole": il nome della scuola al posto del codice e un colore diverso per ogni scuola */
  const sc = MODE === 'master' && !SINGLE && ui.school === 'all' ? (() => { const id = schoolOf(b); let hue = id === 'esterni' ? 28 : 0; if (id !== 'esterni') for (const c of id) hue = (hue * 31 + c.charCodeAt(0)) % 360; return { name: id === 'esterni' ? 'Esterni' : schoolName(id), hue }; })() : null;
  let hue = 0; for (const c of b.ref) hue = (hue * 31 + c.charCodeAt(0)) % 360;
  const chip = (on, label, key) => h('button', { class: 'pill' + (on ? ' on' : ''), type: 'button', 'aria-label': label, onclick: (e) => { e.stopPropagation(); setPerson(b, p.idx, { [key]: !p[key] }); } }, label);
  return h('div', { class: 'row' + (isDone(p) ? ' ok' : '') + (pos ? ' g g-' + pos : ''), style: pos ? `--gc:hsl(${hue} 85% 65%)` : null, role: 'button', tabindex: 0, onclick: () => openSheet(b.id, p.idx), onkeydown: (e) => { if (e.key === 'Enter') openSheet(b.id, p.idx); } },
    h('span', { class: 'av', style: sc ? `background:hsl(${sc.hue} 55% 26%);color:hsl(${sc.hue} 90% 84%)` : null }, initials(p)),
    h('span', { class: 'rm' }, h('b', {}, fullName(p)), h('small', {}, ageTag(p), h('span', { style: 'white-space:nowrap' }, sc ? (g > 1 ? sc.name : `${sc.name} · ${dShort(b.createTime)}`) : g > 1 ? `${b.ref} · gruppo di ${g}` : `${b.ref} · ${dShort(b.createTime)}`))),
    h('span', { class: 'rr' }, h('b', {}, euro(price(p))), h('span', { class: 'pills' }, chip(p.pagato, '€', 'pagato'), chip(p.modulo, 'Modulo', 'modulo'))));
}
function bookList() {
  const f = FILTERS.find((x) => x[0] === ui.filter) || FILTERS[0];
  let list = people().filter((p) => f[2](p) && matchQ(p));
  list = ui.sort === 'nome' ? list.sort(byName) : ui.sort === 'importo' ? list.sort((a, c) => price(c) - price(a) || byName(a, c)) : list.sort(byRecent);
  return list;
}
/* aggiorna solo conteggi ed elenco, senza toccare la casella di ricerca (così la tastiera resta aperta) */
function updateBook() {
  const list = bookList();
  const cnt = (fn) => people().filter((p) => fn(p) && matchQ(p)).length;
  document.querySelectorAll('#v-book .fc').forEach((el, i) => { el.querySelector('em').textContent = String(cnt(FILTERS[i][2])); el.setAttribute('aria-pressed', String(ui.filter === FILTERS[i][0])); });
  $('#bk-count').textContent = `${list.length} ${list.length === 1 ? 'persona' : 'persone'}`;
  $('#bk-list').replaceChildren(...(list.length ? list.map((p, i) => { const same = (q) => q && q.b === p.b && q.b.people.length > 1; const pv = same(list[i - 1]), nx = same(list[i + 1]); return rowOf(p, p.b.people.length > 1 && (pv || nx) ? (pv && nx ? 'mid' : pv ? 'end' : 'start') : ''); }) : [h('div', { class: 'empty' }, bookings.length ? 'Nessuna persona con questi filtri.' : 'Ancora nessuna prenotazione.')]));
}
function renderBook() {
  const q = h('input', { type: 'search', placeholder: 'Cerca nome, telefono o codice', value: ui.q || '', 'aria-label': 'Cerca', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'search', oninput: (e) => { ui.q = e.target.value; updateBook(); } });
  $('#v-book').replaceChildren(
    h('div', { class: 'tools' }, h('div', { class: 'search' }, ic('search'), q),
      h('div', { class: 'chips', role: 'group', 'aria-label': 'Filtri' }, FILTERS.map(([id, label]) => h('button', { class: 'fc', type: 'button', 'aria-pressed': ui.filter === id, onclick: () => { ui.filter = id; updateBook(); } }, label, h('em', {}, '0'))))),
    h('div', { class: 'sortrow' }, h('span', { id: 'bk-count' }, ''),
      h('select', { 'aria-label': 'Ordina', onchange: (e) => { ui.sort = e.target.value; updateBook(); } }, [['recenti', 'Più recenti'], ['nome', 'Per cognome'], ['importo', 'Per importo']].map(([v, t]) => h('option', { value: v, selected: ui.sort === v }, t)))),
    h('div', { class: 'list', id: 'bk-list' }));
  updateBook();
}

/* ---------- DETTAGLIO ---------- */
function openSheet(id, idx) { ui.open = id; ui.hl = idx; ui.scrollHl = idx != null; $('#scrim').hidden = false; $('#sheet').hidden = false; document.body.style.overflow = 'hidden'; renderSheet(); }
function closeSheet() { ui.open = null; $('#scrim').hidden = true; $('#sheet').hidden = true; document.body.style.overflow = ''; }
$('#scrim').addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
function swipeClose() {
  const sh = $('#sheet'); let y0 = null, dy = 0;
  sh.addEventListener('touchstart', (e) => { if (e.target.closest('.sh-h') && innerWidth < 900) { y0 = e.touches[0].clientY; dy = 0; sh.style.transition = 'none'; } }, { passive: true });
  sh.addEventListener('touchmove', (e) => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  sh.addEventListener('touchend', () => { if (y0 == null) return; sh.style.transition = ''; sh.style.transform = ''; if (dy > 90) closeSheet(); y0 = null; });
}
swipeClose();
function renderSheet() {
  const b = bookings.find((x) => x.id === ui.open); if (!b) return closeSheet();
  const many = b.people.length > 1;
  const paidSum = () => b.people.reduce((s, p) => s + (paidOf(p, b) ? price(p) : 0), 0);
  const modSum = () => b.people.filter((p) => modOf(p, b)).length;
  const sumTxt = h('small', {}, '');
  const refreshTot = () => { const np = b.people.filter((p) => paidOf(p, b)).length; sumTxt.textContent = `pagato ${euro(paidSum())} · ${np}/${b.people.length} hanno pagato · ${modSum()}/${b.people.length} moduli`; };
  const tile = (i, label, onT, offT, key, icon) => {
    const p = b.people[i], cur = () => (key === 'pagato' ? paidOf(b.people[i], b) : modOf(b.people[i], b));
    const sub = h('span', { class: 'ts' }, cur() ? onT : offT);
    return h('button', { class: 'tile', type: 'button', 'aria-pressed': cur(), onclick: (e) => { const el = e.currentTarget, v = !cur(); el.setAttribute('aria-pressed', String(v)); sub.textContent = v ? onT : offT; setPerson(b, i, { [key]: v }, `${p.nome}: ${label.toLowerCase()} ${v ? '✓' : 'tolto'}`); refreshTot(); } },
      h('span', { class: 'tk' }, ic(icon), h('i', { class: 'ck' })), h('span', { class: 'tl' }, label), sub);
  };
  const note = h('textarea', { rows: 3, maxlength: 300, placeholder: 'Scrivi una nota (es. consegna lunedì, ha pagato metà…)' }); note.value = b.note || '';
  const saveNote = () => { if ((b.note || '') !== note.value.trim()) save(b, { note: note.value.trim() }, 'Nota salvata', true); };
  note.addEventListener('blur', saveNote);
  const setPk = (i, v) => { const arr = b.people.map((p, k) => (k === i ? { ...p, pacchetto: v } : p)); save(b, { people: arr, totale: arr.reduce((s, p) => s + price(p), 0) }, 'Pacchetto cambiato'); };
  const linkName = b.link ? ((links.find((l) => l.id === b.link) || {}).label || 'senza nome') : '';
  refreshTot();
  $('#sheet').replaceChildren(
    h('div', { class: 'sh-h' },
      h('div', { class: 'sh-t' }, h('span', { class: 'ref' }, b.ref), h('h3', {}, many ? `Gruppo di ${b.people.length}` : fullName(b.people[0])), h('small', {}, 'Prenotata il ' + dFull(b.createTime))),
      h('button', { class: 'ib big', type: 'button', 'aria-label': 'Chiudi', onclick: closeSheet }, ic('close'))),
    h('div', { class: 'sh-b' },
      many ? h('div', { class: 'grpnote' }, 'Ogni persona ha il suo “Pagato” e il suo “Modulo”: segnali separatamente, man mano che consegnano.') : null,
      b.people.map((p, i) => { const age = ageOf(p); return h('div', { class: 'person' + (ui.hl === i && many ? ' hl' : '') },
        h('div', { class: 'l1' }, h('div', {}, h('b', {}, fullName(p)), h('small', {}, `nato/a il ${dob(p)}${age != null ? ` · ${age} anni` : ''}`)), h('span', { class: 'badge' + (p.fascia === 'minorenne' ? ' min' : '') }, p.fascia === 'minorenne' ? 'Minorenne' : p.fascia ? 'Maggiorenne' : '—')),
        h('div', { class: 'tiles' }, tile(i, 'Pagato', 'Soldi ricevuti', 'Da incassare', 'pagato', 'euro'), tile(i, 'Modulo', 'Firmato e ritirato', 'Da ritirare', 'modulo', 'doc')),
        h('select', { 'aria-label': 'Pacchetto', onchange: (e) => setPk(i, e.target.value) }, Object.values(PK).map((k) => h('option', { value: k.id, selected: p.pacchetto === k.id }, `Pacchetto ${k.id} · ${k.name} · ${euro(k.price)}`))),
        h('div', { class: 'l2' },
          h('a', { class: 'lk', href: 'tel:' + p.telefono }, ic('phone'), 'Chiama'),
          h('a', { class: 'lk wa', href: 'https://wa.me/' + waNum(p.telefono), target: '_blank', rel: 'noopener' }, ic('chat'), 'WhatsApp')),
        h('div', { class: 'telrow' }, h('input', { type: 'tel', inputmode: 'tel', value: p.telefono, maxlength: 20, 'aria-label': 'Telefono di ' + p.nome, id: 'tel' + i }),
          h('button', { class: 'btn sm', type: 'button', onclick: () => { const v = $('#tel' + i).value.trim(); if (!/^\+?[0-9 ]{8,20}$/.test(v)) return flash('Numero non valido (solo cifre, spazi e un + iniziale).'); if (v === p.telefono) return flash('È già questo numero.', true, 1500); const arr = b.people.map((x, k) => (k === i ? { ...x, telefono: v } : x)); save(b, { people: arr }, 'Numero salvato'); } }, 'Salva numero'))); }),
      h('div', { class: 'sh-tot' }, h('span', {}, 'Totale prenotazione', h('small', {}, ` · ${b.people.length} ${many ? 'persone' : 'persona'}`), sumTxt), h('b', {}, euro(total(b)))),
      h('div', { class: 'sec-l' }, 'Nota'), note,
      h('button', { class: 'btn full', type: 'button', onclick: saveNote }, 'Salva nota'),
      (b.link || b.docs) ? h('div', { class: 'info' },
        b.link ? h('div', {}, h('span', {}, 'Link usato'), h('b', {}, linkName)) : null,
        b.docs ? h('div', {}, h('span', {}, 'Documenti letti'), h('b', {}, b.docs.replace(/^v[^:]*:/, '').replace(/maggiorenne/g, 'magg.').replace(/minorenne/g, 'min.').replace(/-L/g, ' lettera').replace(/-R/g, ' liberatoria').split(',').join(' · '))) : null) : null),
    h('div', { class: 'sh-f' }, h('button', { class: 'btn danger', type: 'button', onclick: async () => {
      if (!confirm(`Eliminare per sempre l'intera prenotazione ${b.ref} (${b.people.map((p) => p.nome).join(', ')})?`)) return;
      try { await api((t) => SD.db.remove(cfg, b.id, t)); ALLB = ALLB.filter((x) => x !== b); applySchool(); if (b.link) await syncLink(b.link); closeSheet(); renderAll(); flash('Eliminata', true, 1500); } catch (e) { if (e.message !== 'auth') flash(e.message); }
    } }, many ? 'Elimina gruppo' : 'Elimina'), h('button', { class: 'btn pri grow', type: 'button', onclick: () => { saveNote(); closeSheet(); } }, 'Fatto')));
  if (ui.scrollHl) { ui.scrollHl = false; requestAnimationFrame(() => { const el = $('#sheet .person.hl'); if (el) el.scrollIntoView({ block: 'center' }); }); }
}

/* ---------- LINK DI PRENOTAZIONE ---------- */
const PATHL = () => !!(cfg && cfg.event && cfg.event.pathLinks) && !SINGLE;
const pageOf = (sid) => PATHL() && !!(schools.find((x) => x.id === sid) || {}).page; // solo le scuole con pagina personalizzata
const chk = (label, on) => { const i = h('input', { type: 'checkbox' }); i.checked = !!on; return { i, row: h('label', { class: 'chkrow' }, i, h('span', {}, label)) }; };
const addrOf = (sid) => (schools.find((x) => x.id === sid) || {}).slug || sid;
const schoolUrl = (sid) => location.origin + '/' + addrOf(sid);
const linkUrl = (l) => pageOf(schoolOf(l)) ? schoolUrl(schoolOf(l)) + '?l=' + l.id : PATHL() ? location.origin + '/?l=' + l.id : new URL('../?l=' + l.id, location.href).href;
const usedBy = (id) => bookings.filter((b) => b.link === id && b.status !== 'annullata').reduce((s, b) => s + b.people.length, 0);
async function syncLink(id) {
  const l = links.find((x) => x.id === id); if (!l) return;
  const used = usedBy(id);
  if (used === l.used) return;
  try { await api((t) => SD.links.update(cfg, id, { used }, t)); l.used = used; } catch (e) { if (e.message !== 'auth') flash(e.message); }
}
const newToken = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
function renderLinks() {
  const lab = h('input', { type: 'text', placeholder: 'Nome del link (es. Classe 4A, Mario)', maxlength: 60, 'aria-label': 'Nome del link' });
  const schSel = MODE === 'master' && !SINGLE ? h('select', { 'aria-label': 'Scuola del link' }, [...schools.map((x) => h('option', { value: x.id, selected: ui.school === x.id }, x.name)), h('option', { value: 'esterni', selected: ui.school === 'esterni' }, 'Esterni (visibili solo da Astra)')]) : null;
  const max = h('input', { type: 'number', min: 1, max: 200, inputmode: 'numeric', value: '5', 'aria-label': 'Numero massimo di persone' });
  const create = async () => {
    const m = Math.round(Number(max.value));
    if (!(m >= 1 && m <= 200)) return flash('Scegli un numero di persone da 1 a 200.');
    const id = newToken(), sch = schSel ? schSel.value : (ui.school !== 'all' ? ui.school : (schools[0] || {}).id);
    if (!sch) return flash('Scegli la scuola.');
    try { await api((t) => SD.links.create(cfg, { label: lab.value.trim(), max: m, used: 0, active: true, school: sch }, { id, token: t })); ALLL.unshift({ id, label: lab.value.trim(), max: m, used: 0, active: true, school: sch }); applySchool(); renderLinks(); flash('Link creato', true, 1800); }
    catch (e) { if (e.message !== 'auth') flash(e.message); }
  };
  const copy = async (txt) => { try { await copyText(txt); flash('Link copiato', true, 1500); } catch { flash('Non riesco a copiare: tieni premuto sul link e copialo.'); } };
  const setMax = async (l, v) => { v = Math.max(l.used, Math.min(200, v)); if (v === l.max) return; try { await api((t) => SD.links.update(cfg, l.id, { max: v }, t)); l.max = v; renderLinks(); } catch (e) { if (e.message !== 'auth') flash(e.message); } };
  const card = (l) => {
    const used = usedBy(l.id), full = l.used >= l.max, pct = Math.min(100, (l.used / l.max) * 100), url = linkUrl(l);
    const nb = bookings.filter((b) => b.link === l.id).length;
    return h('div', { class: 'card lk-card' + (l.active ? '' : ' off') },
      h('div', { class: 'lk-h' }, h('div', {}, h('b', {}, l.label || 'Link senza nome'), h('small', {}, `${MODE === 'master' && ui.school === 'all' ? schoolName(schoolOf(l)) + ' · ' : ''}${nb} ${nb === 1 ? 'prenotazione' : 'prenotazioni'}`)),
        h('span', { class: 'pill ' + (!l.active ? '' : full ? '' : 'on') }, !l.active ? 'Disattivato' : full ? 'Esaurito' : 'Attivo')),
      h('div', { class: 'lk-n' }, h('b', {}, `${l.used} / ${l.max}`), h('span', {}, 'persone prenotate')),
      h('div', { class: 'bar', style: 'background:var(--s3)' }, h('i', { style: `width:${pct}%;background:${full ? 'var(--warn)' : ''}` })),
      used !== l.used ? h('small', { class: 'mut' }, `Conteggio da ricalcolare (${used}): apri “Modifica o elimina”.`) : null,
      h('div', { class: 'lk-act' },
        h('button', { class: 'btn pri', type: 'button', onclick: () => copy(url) }, 'Copia link'),
        h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: 'https://wa.me/?text=' + encodeURIComponent('Prenota il tuo posto per il Snow Day: ' + url) }, ic('chat'), 'Invia su WhatsApp')),
      h('div', { class: 'lk-link' }, url.replace(/^https?:\/\//, '')),
      h('details', { class: 'more' }, h('summary', {}, 'Modifica o elimina'),
        h('div', { class: 'lk-ctl' },
          h('div', { class: 'step' }, h('span', { class: 'mut' }, 'Posti massimi'), h('button', { class: 'btn', type: 'button', 'aria-label': 'Meno', onclick: () => setMax(l, l.max - 1) }, '−'), h('b', {}, String(l.max)), h('button', { class: 'btn', type: 'button', 'aria-label': 'Più', onclick: () => setMax(l, l.max + 1) }, '+')),
          h('div', { class: 'row2' },
            h('button', { class: 'btn', type: 'button', onclick: () => syncLink(l.id).then(renderLinks) }, 'Ricalcola posti'),
            h('button', { class: 'btn', type: 'button', onclick: async () => { try { await api((t) => SD.links.update(cfg, l.id, { active: !l.active }, t)); l.active = !l.active; renderLinks(); } catch (e) { if (e.message !== 'auth') flash(e.message); } } }, l.active ? 'Disattiva' : 'Riattiva')),
          h('button', { class: 'btn danger', type: 'button', onclick: async () => { if (!confirm(`Eliminare il link “${l.label || 'senza nome'}”? Chi lo apre non potrà più prenotare. Le prenotazioni già fatte restano.`)) return; try { await api((t) => SD.links.remove(cfg, l.id, t)); ALLL = ALLL.filter((x) => x !== l); applySchool(); renderLinks(); } catch (e) { if (e.message !== 'auth') flash(e.message); } } }, 'Elimina link'))));
  };
  $('#v-links').replaceChildren(...[
    linksErr ? h('div', { class: 'msg err' }, 'Non riesco a leggere i link: ' + linksErr) : null,
    h('div', { class: 'card' }, h('h2', {}, 'Nuovo link di prenotazione'),
      h('div', { class: 'frm' }, schSel ? h('label', {}, 'Scuola') : null, schSel, h('label', {}, 'Nome del link'), lab, h('label', {}, 'Quante persone?'), max, h('button', { class: 'btn pri block', type: 'button', onclick: create }, 'Crea link'))),
    ...(links.length ? links.map(card) : [h('div', { class: 'card empty' }, linksErr ? '' : 'Nessun link ancora. Crea il primo qui sopra.')])].filter(Boolean));
}

/* ---------- SCUOLE ---------- */
const stat = (sid) => {
  const bs = ALLB.filter((b) => schoolOf(b) === sid && b.status !== 'annullata'), ps = bs.flatMap((b) => b.people.map((p) => ({ p, b })));
  return { n: ps.length, bk: bs.length, exp: ps.reduce((a, x) => a + price(x.p), 0), got: ps.filter((x) => paidOf(x.p, x.b)).reduce((a, x) => a + price(x.p), 0), nolink: ALLL.filter((l) => schoolOf(l) === sid).length };
};
function totalsCard() {
  const by = {}; let n = 0;
  for (const b of ALLX.filter((x) => (x.school || 'mirai') !== 'esterni')) { const id = b.school || 'mirai', k = b.people.length; n += k; (by[id] = by[id] || { n: 0, bk: 0 }).n += k; by[id].bk++; }
  const rows = Object.entries(by).sort((a, c) => c[1].n - a[1].n);
  return h('div', { class: 'card', style: 'margin-top:12px' }, h('h2', {}, 'Posti occupati'),
    h('div', { class: 'card stats', style: 'grid-template-columns:1fr 1fr;margin:0 0 10px' }, h('div', { class: 'stat' }, h('b', {}, String(n)), h('span', {}, n === 1 ? 'posto occupato' : 'posti occupati'), h('small', {}, 'tutte le scuole')), h('div', { class: 'stat' }, h('b', {}, String(ALLX.filter((x) => (x.school || 'mirai') !== 'esterni').length)), h('span', {}, 'prenotazioni'), h('small', {}, 'totali'))),
    h('div', { class: 'sch-list' }, rows.length ? rows.map(([id, v]) => h('div', { class: 'sch-row' }, h('span', { class: 'sch-n' }, h('b', {}, id === 'mirai' ? 'Mirai (ITIS Galileo Galilei)' : SCHN[id] || id), h('small', {}, `${v.bk} ${v.bk === 1 ? 'prenotazione' : 'prenotazioni'}`)), h('span', { class: 'sch-e' }, h('b', {}, String(v.n)), h('small', {}, v.n === 1 ? 'posto' : 'posti')))) : h('p', { class: 'mut' }, 'Ancora nessuna prenotazione.')));
}
function schoolsCard() {
  return h('div', { class: 'card', style: 'margin-top:12px' }, h('h2', {}, 'Scuole', h('button', { class: 'btn sm ghost', type: 'button', onclick: () => go('schools') }, 'Gestisci')),
    h('div', { class: 'sch-list' }, [...schools, ...(stat('esterni').n || stat('esterni').nolink ? [{ id: 'esterni', name: 'Esterni' }] : [])].map((x) => { const st = stat(x.id); return h('button', { class: 'sch-row', type: 'button', onclick: () => { ui.school = x.id; applySchool(); renderSchoolSel(); renderAll(); } },
      h('span', { class: 'sch-n' }, h('b', {}, x.name), h('small', {}, `${st.n} ${st.n === 1 ? 'persona' : 'persone'} · ${st.nolink} link`)), h('span', { class: 'sch-e' }, h('b', {}, euro(st.got)), h('small', {}, 'su ' + euro(st.exp)))); })));
}
function renderNoAccess() {
  VIEWS.forEach(([id]) => ($('#v-' + id).hidden = id !== 'home'));
  $('#v-home').replaceChildren(h('div', { class: 'card empty' }, h('b', {}, 'Nessuna scuola associata a questo account'), h('p', { class: 'mut' }, 'Chiedi a chi gestisce Snow Day di darti l’accesso con questa email.'), h('button', { class: 'btn danger', type: 'button', onclick: showLogin }, 'Esci')));
}
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);
const genPw = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return [...crypto.getRandomValues(new Uint8Array(10))].map((b) => c[b % c.length]).join(''); };
const panelUrl = () => new URL('../scuola/', location.href).href;
const phonesArea = (v) => h('textarea', { rows: 2, placeholder: 'Numeri per prenotare, uno per riga (es. Mario 333 1234567)', maxlength: 400, 'aria-label': 'Numeri di telefono' }, v || '');
const phLines = (t) => t.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 10);
const phDoc = (t) => { const L = phLines(t), f = (L[0] || '').match(/\+?\d[\d\s]{6,}\s*$/); const n = f ? f[0].trim() : ''; return { phones: L, phone: n, phoneIntl: phoneIntl(n) }; };
const phoneIntl = (t) => { const d = (t || '').replace(/\D/g, ''); return !d ? '' : d.startsWith('39') && d.length > 10 ? d : '39' + d; };
let lastCred = null;
function renderSchools() {
  const nm = h('input', { type: 'text', placeholder: 'Nome della scuola (es. Liceo Fermi)', maxlength: 60, 'aria-label': 'Nome della scuola' });
  const pgc = chk('Pagina personalizzata con il nome della scuola', false);
  const ad = h('input', { type: 'text', placeholder: 'Indirizzo del sito (es. gullace)', maxlength: 30, autocapitalize: 'none', 'aria-label': 'Indirizzo del sito della scuola' });
  const ph = phonesArea('');
  const copy = async (txt, ok) => { try { await copyText(txt); flash(ok, true, 1500); } catch { flash('Non riesco a copiare su questo dispositivo.'); } };
  const create = async () => {
    const name = nm.value.trim(); if (name.length < 3) return flash('Scrivi il nome della scuola.');
    let id = slug((pgc.i.checked && ad.value.trim()) || name) || 'scuola'; if (['all', 'admin', 'scuola', 'snowday', 'index', 'widget'].includes(id)) id += '-s';
    if (schools.some((x) => x.id === id || x.slug === id)) return flash('L’indirizzo “' + id + '” è già usato da un’altra scuola: scegline uno diverso.');
    const doc = { name, ...(pgc.i.checked ? { page: true } : {}), ...phDoc(ph.value) };
    try {
      await api((t) => SD.schools.create(cfg, doc, { id, token: t })); await api((t) => SD.access.create(cfg, { admins: [] }, { id, token: t }));
      schools.push({ id, ...doc }); access[id] = []; renderSchoolSel(); renderSchools(); flash('Scuola aggiunta', true, 1800);
    } catch (e) { if (e.message !== 'auth') flash(e.message); }
  };
  const addAdmin = async (sid, emailV, pw) => {
    const em = emailV.trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(em)) return flash('Scrivi un’email valida.');
    let created = false;
    try { await SD.createUser(cfg, em, pw); created = true; } catch (e) { if (!/EMAIL_EXISTS/.test(e.message)) return flash('Account non creato: ' + e.message); }
    try {
      const list = [...new Set([...(access[sid] || []), em])];
      await api((t) => SD.access.update(cfg, sid, { admins: list }, t)); access[sid] = list;
      if (!created) { try { await SD.sendReset(cfg, em); } catch { /* */ } }
      lastCred = { sid, email: em, pw: created ? pw : null }; renderSchools(); flash(created ? 'Accesso creato' : 'Accesso dato: ha già un account, gli ho inviato il link per scegliere la password', true, 3500);
    } catch (e) { if (e.message !== 'auth') flash(e.message); }
  };
  const removeAdmin = async (sid, em) => { if (!confirm(`Togliere l’accesso a ${em}?`)) return; try { const list = (access[sid] || []).filter((x) => x !== em); await api((t) => SD.access.update(cfg, sid, { admins: list }, t)); access[sid] = list; renderSchools(); } catch (e) { if (e.message !== 'auth') flash(e.message); } };
  const card = (x) => {
    const st = stat(x.id), adm = access[x.id] || [];
    const eAd = h('input', { type: 'text', value: x.slug || x.id, maxlength: 30, autocapitalize: 'none', placeholder: 'Indirizzo del sito (es. gullace)', 'aria-label': 'Indirizzo del sito' });
    const ePg = chk('Pagina personalizzata (' + schoolUrl(x.id).replace(/^https?:\/\//, '') + ')', x.page);
    const nName = h('input', { type: 'text', value: x.name, maxlength: 60, 'aria-label': 'Nome' }), nPh = phonesArea((x.phones && x.phones.length ? x.phones : (x.phone ? [x.phone] : [])).join('\n'));
    const em = h('input', { type: 'text', inputmode: 'email', placeholder: 'Email del rappresentante', autocomplete: 'off', 'aria-label': 'Email' }), pw = h('input', { type: 'text', value: genPw(), 'aria-label': 'Password', autocomplete: 'off' });
    const cred = lastCred && lastCred.sid === x.id ? lastCred : null;
    const msg = cred ? `Accesso Snow Day per ${x.name}\nPannello: ${panelUrl()}\nEmail: ${cred.email}${cred.pw ? '\nPassword: ' + cred.pw : '\n(usa la password che hai già, o quella del link che ti è arrivato via email)'}` : '';
    return h('div', { class: 'card sch-card' },
      h('div', { class: 'sch-h' }, h('div', {}, h('b', {}, x.name), h('small', {}, `${st.n} persone · ${euro(st.got)} su ${euro(st.exp)} · ${st.nolink} link`)), h('button', { class: 'btn sm', type: 'button', onclick: () => { ui.school = x.id; applySchool(); renderSchoolSel(); go('book'); } }, 'Vedi dati')),
      pageOf(x.id) ? h('div', { class: 'schurl' }, h('span', {}, 'Pagina della scuola'), h('b', {}, schoolUrl(x.id).replace(/^https?:\/\//, '')), h('button', { class: 'btn sm', type: 'button', onclick: () => copy(schoolUrl(x.id), 'Indirizzo copiato') }, 'Copia')) : null,
      h('div', { class: 'sec-l' }, 'Chi può accedere'),
      adm.length ? h('div', { class: 'adm' }, adm.map((e) => h('div', {}, h('span', {}, e), h('span', {}, h('button', { class: 'btn sm ghost', type: 'button', onclick: async () => { try { await SD.sendReset(cfg, e); flash('Link per cambiare password inviato a ' + e, true, 2500); } catch (er) { flash(er.message); } } }, 'Reset password'), h('button', { class: 'btn sm danger', type: 'button', 'aria-label': 'Togli accesso', onclick: () => removeAdmin(x.id, e) }, 'Togli'))))) : h('p', { class: 'mut', style: 'margin:0;font-size:13px' }, 'Nessun accesso ancora. Aggiungi l’email di chi gestirà questa scuola.'),
      h('div', { class: 'frm' }, em, h('div', { class: 'inline' }, pw, h('button', { class: 'btn pri', type: 'button', onclick: () => addAdmin(x.id, em.value, pw.value) }, 'Crea accesso')),
        h('small', { class: 'mut' }, 'Crea un account con questa password (puoi cambiarla) e lo collega alla scuola. Poi mandagli i dati.')),
      cred ? h('div', { class: 'cred' }, h('b', {}, 'Dati da mandare al rappresentante'), h('pre', {}, msg), h('div', { class: 'lk-act' }, h('button', { class: 'btn sm pri', type: 'button', onclick: () => copy(msg, 'Dati copiati') }, 'Copia'), h('a', { class: 'btn sm', target: '_blank', rel: 'noopener', href: 'https://wa.me/?text=' + encodeURIComponent(msg) }, ic('chat'), 'WhatsApp'))) : null,
      h('details', { class: 'sch-edit' }, h('summary', {}, 'Modifica nome e contatti'),
        h('div', { class: 'frm' }, nName, nPh, PATHL() ? ePg.row : null, PATHL() ? eAd : null, h('button', { class: 'btn sm', type: 'button', onclick: async () => {
          const newAd = slug(eAd.value.trim()) || x.id;
          if (PATHL() && schools.some((y) => y.id !== x.id && (y.id === newAd || y.slug === newAd))) return flash('L’indirizzo “' + newAd + '” è già usato da un’altra scuola.');
          const d = { name: nName.value.trim() || x.name, ...(PATHL() ? { slug: newAd } : {}), page: PATHL() ? ePg.i.checked : !!x.page, ...phDoc(nPh.value) };
          try { await api((t) => SD.schools.update(cfg, x.id, d, t)); Object.assign(x, d); renderSchoolSel(); renderSchools(); flash('Salvato', true, 1500); } catch (e) { if (e.message !== 'auth') flash(e.message); } } }, 'Salva'),
          x.id !== 'mirai' && !st.bk && !st.nolink ? h('button', { class: 'btn sm danger', type: 'button', onclick: async () => { if (!confirm(`Eliminare la scuola “${x.name}”?`)) return; try { await api((t) => SD.schools.remove(cfg, x.id, t)); await api((t) => SD.access.remove(cfg, x.id, t)); schools = schools.filter((y) => y !== x); delete access[x.id]; if (ui.school === x.id) ui.school = 'all'; applySchool(); renderSchoolSel(); renderSchools(); } catch (e) { if (e.message !== 'auth') flash(e.message); } } }, 'Elimina scuola') : null)));
  };
  const adWrap = h('div', { hidden: true }, ad); pgc.i.addEventListener('change', () => { adWrap.hidden = !pgc.i.checked; });
  const newForm = h('details', { class: 'card fold', open: !schools.some((x) => x.id !== 'mirai') }, h('summary', {}, '＋ Nuova scuola'), h('div', { class: 'frm' }, nm, ph, pgc.row, adWrap, h('button', { class: 'btn pri block', type: 'button', onclick: create }, 'Aggiungi scuola')));
  $('#v-schools').replaceChildren(...[
    schoolsErr ? h('div', { class: 'msg err' }, 'Le scuole non sono ancora attive: servono le nuove regole del database (Firebase → Firestore → Regole). Dettaglio: ' + schoolsErr) : null,
    newForm,
    ...(schoolsErr ? [] : schools.map(card))].filter(Boolean));
}

/* ---------- LISTE ---------- */
const LISTS = [['anagrafica', 'Anagrafica'], ['pullman', 'Pullman'], ['pacchetti', 'Pacchetti'], ['minorenni', 'Minorenni'], ['noleggio', 'Noleggio']];
/* ---------- file Excel (.xlsx) ordinati e colorati, senza librerie ---------- */
const X_CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = X_CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) { // archivio .zip senza compressione
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const u16 = (n) => [n & 255, (n >> 8) & 255], u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  for (const [name, text] of files) {
    const nm = enc.encode(name), d = enc.encode(text), c = crc32(d);
    const lh = new Uint8Array([0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(nm.length), ...u16(0)]);
    parts.push(lh, nm, d);
    cen.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(d.length), ...u32(d.length), ...u16(nm.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nm);
    off += lh.length + nm.length + d.length;
  }
  const csz = cen.reduce((a, x) => a + x.length, 0);
  parts.push(...cen, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(csz), ...u32(off), 0, 0]));
  return new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xe = (v) => String(v ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const XCOL = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
/* foglio: { name, title, sub, cols:[{h, w, t}], rows:[[...]], tot:{label, sum:[indici colonne da sommare]} }
   t = tipo colonna: l testo a sinistra, c centrato, s sì/no colorato, e euro, b spazio vuoto da compilare a mano */
function sheetXml(sh) {
  const n = sh.cols.length, H = 4; let rows = '';
  const txt = (r, c, v, st) => `<c r="${XCOL(c)}${r}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
  const num = (r, c, v, st) => `<c r="${XCOL(c)}${r}" s="${st}"><v>${v}</v></c>`;
  const emp = (r, c, st) => `<c r="${XCOL(c)}${r}" s="${st}"/>`;
  rows += `<row r="1" ht="30" customHeight="1">${txt(1, 0, sh.title, 1)}</row><row r="2" ht="18" customHeight="1">${txt(2, 0, sh.sub, 2)}</row>`;
  rows += `<row r="${H}" ht="28" customHeight="1">${sh.cols.map((c, i) => txt(H, i, c.h, 3)).join('')}</row>`;
  sh.rows.forEach((row, ri) => {
    const r = H + 1 + ri, z = ri % 2; let cs = '';
    sh.cols.forEach((c, i) => {
      const v = row[i];
      if (c.t === 's') cs += txt(r, i, v ? 'Sì' : 'No', v ? 8 : 9);
      else if (c.t === 'b') cs += emp(r, i, 4 + z);
      else if (c.t === 'e') cs += typeof v === 'number' ? num(r, i, v, 10 + z) : emp(r, i, 10 + z);
      else if (typeof v === 'number') cs += num(r, i, v, 6 + z);
      else cs += txt(r, i, v, (c.t === 'c' ? 6 : 4) + z);
    });
    rows += `<row r="${r}" ht="20" customHeight="1">${cs}</row>`;
  });
  let last = H + sh.rows.length;
  if (sh.tot) {
    const r = ++last; let cs = '';
    sh.cols.forEach((c, i) => { cs += i === 0 ? txt(r, i, sh.tot.label, 12) : sh.tot.sum && sh.tot.sum.includes(i) ? num(r, i, sh.rows.reduce((a, x) => a + (Number(x[i]) || 0), 0), c.t === 'e' ? 14 : 13) : emp(r, i, 12); });
    rows += `<row r="${r}" ht="22" customHeight="1">${cs}</row>`;
  }
  const cols = sh.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c.w || 14}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${H}" topLeftCell="A${H + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${cols}</cols><sheetData>${rows}</sheetData>${sh.rows.length ? `<autoFilter ref="A${H}:${XCOL(n - 1)}${H + sh.rows.length}"/>` : ''}<mergeCells count="2"><mergeCell ref="A1:${XCOL(n - 1)}1"/><mergeCell ref="A2:${XCOL(n - 1)}2"/></mergeCells><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
const STILI = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0&quot; €&quot;"/></numFmts><fonts count="7"><font><sz val="11"/><color rgb="FF1F1B3A"/><name val="Calibri"/></font><font><b/><sz val="18"/><color rgb="FF1E1B4B"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF7A7699"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF16784A"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFB4234A"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF1E1B4B"/><name val="Calibri"/></font></fonts><fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1E1B4B"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3F2FB"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9F5E8"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFDE2E8"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3DFFB"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD4D0EE"/></left><right style="thin"><color rgb="FFD4D0EE"/></right><top style="thin"><color rgb="FFD4D0EE"/></top><bottom style="thin"><color rgb="FFD4D0EE"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="15"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="0" fontId="6" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" indent="1"/></xf><xf numFmtId="0" fontId="6" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="164" fontId="6" fillId="6" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
async function xlsx(sheets, fname) {
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${sheets.map((x, i) => `<sheet name="${xe(x.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STILI],
    ...sheets.map((x, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(x)]),
  ];
  const blob = zip(files);
  try { // iPhone/web app: il download diretto non funziona, si usa "Condividi" (Salva su File, Excel, Numbers...)
    const f = new File([blob], fname, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: fname }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: fname });
  document.body.append(a); a.click(); a.remove();
}
const scName = (id) => (id === 'mirai' ? 'Mirai' : SCHN[id] || schoolName(id));
function fogli() { // tutti i fogli Excel, ordinati
  const ev = cfg.event, P = people().sort(byName), showSc = MODE === 'master' && !SINGLE;
  const ambito = ui.school === 'all' ? (SINGLE ? 'Mirai' : 'Tutte le scuole') : scName(ui.school);
  const oggi = new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  const sub = (n, extra) => `${ambito} · ${n} ${n === 1 ? 'persona' : 'persone'}${extra ? ' · ' + extra : ''} · aggiornato al ${oggi}`;
  const titolo = (t) => `Snow Day ${SD.dateIT(ev.date)} · ${t}`;
  const sc = (p) => scName(schoolOf(p.b));
  const eta = (p) => { const x = ageOf(p); return x == null ? '' : x; };
  const nasc = (p) => (p.nascita ? dob(p) : '');
  const pick = (cols, f) => { const idx = cols.map((c, i) => (c.sc && !showSc ? -1 : i)).filter((i) => i >= 0); return { cols: idx.map((i) => cols[i]), row: (p, k) => { const r = f(p, k); return idx.map((i) => r[i]); } }; };
  const build = (name, title, cols, rowf, list, tot, extra) => { const t = pick(cols, rowf); return { name, title: titolo(title), sub: sub(list.length, extra), cols: t.cols, rows: list.map((p, i) => t.row(p, i)), tot: tot && { label: tot.label, sum: tot.sum.map((x) => t.cols.findIndex((c) => c.k === x)).filter((i) => i >= 0) } }; };
  const ana = build('Anagrafica', 'Elenco completo', [
    { h: 'Cognome', w: 20, k: 'cg' }, { h: 'Nome', w: 18, k: 'nm' }, { h: 'Data di nascita', w: 16, t: 'c', k: 'nas' }, { h: 'Età', w: 8, t: 'c', k: 'eta' }, { h: 'Telefono', w: 19, t: 'c', k: 'tel' }, { h: 'Pacchetto', w: 11, t: 'c', k: 'pk' }, { h: 'Scuola', w: 26, sc: 1, k: 'sc' }, { h: 'Soldi consegnati', w: 18, t: 's', k: 'pg' }, { h: 'Modulo consegnato', w: 20, t: 's', k: 'md' }, { h: 'Importo', w: 12, t: 'e', k: 'imp' }, { h: 'Codice', w: 14, t: 'c', k: 'cod' },
  ], (p) => [p.cognome, p.nome, nasc(p), eta(p), p.telefono, p.pacchetto, sc(p), p.pagato, p.modulo, price(p), p.b.ref], P, { label: 'Totale', sum: ['imp'] }, `${P.filter((p) => p.pagato).length} hanno pagato, ${P.filter((p) => p.modulo).length} hanno consegnato il modulo`);
  const pull = build('Pullman', 'Elenco pullman', [
    { h: 'N.', w: 6, t: 'c', k: 'n' }, { h: 'Cognome', w: 20, k: 'cg' }, { h: 'Nome', w: 18, k: 'nm' }, { h: 'Telefono', w: 19, t: 'c', k: 'tel' }, { h: 'Pacchetto', w: 11, t: 'c', k: 'pk' }, { h: 'Scuola', w: 26, sc: 1, k: 'sc' }, { h: 'Età', w: 8, t: 'c', k: 'eta' }, { h: 'Soldi', w: 11, t: 's', k: 'pg' }, { h: 'Modulo', w: 11, t: 's', k: 'md' }, { h: 'Presente', w: 12, t: 'b', k: 'pr' },
  ], (p, i) => [i + 1, p.cognome, p.nome, p.telefono, p.pacchetto, sc(p), eta(p), p.pagato, p.modulo, ''], P);
  const perPk = P.slice().sort((a, c) => a.pacchetto.localeCompare(c.pacchetto) || byName(a, c));
  const pac = build('Pacchetti', 'Persone per pacchetto', [
    { h: 'Pacchetto', w: 11, t: 'c', k: 'pk' }, { h: 'Cognome', w: 20, k: 'cg' }, { h: 'Nome', w: 18, k: 'nm' }, { h: 'Telefono', w: 19, t: 'c', k: 'tel' }, { h: 'Scuola', w: 26, sc: 1, k: 'sc' }, { h: 'Soldi consegnati', w: 18, t: 's', k: 'pg' }, { h: 'Modulo consegnato', w: 20, t: 's', k: 'md' }, { h: 'Importo', w: 12, t: 'e', k: 'imp' },
  ], (p) => [p.pacchetto, p.cognome, p.nome, p.telefono, sc(p), p.pagato, p.modulo, price(p)], perPk, { label: 'Totale', sum: ['imp'] }, Object.values(PK).map((k) => `${k.id}: ${P.filter((p) => p.pacchetto === k.id).length}`).join(', '));
  const M = P.filter((p) => p.fascia === 'minorenne');
  const min = build('Minorenni', 'Minorenni', [
    { h: 'Cognome', w: 20, k: 'cg' }, { h: 'Nome', w: 18, k: 'nm' }, { h: 'Data di nascita', w: 16, t: 'c', k: 'nas' }, { h: 'Età', w: 8, t: 'c', k: 'eta' }, { h: 'Telefono', w: 19, t: 'c', k: 'tel' }, { h: 'Scuola', w: 26, sc: 1, k: 'sc' }, { h: 'Modulo genitori', w: 20, t: 's', k: 'md' }, { h: 'Soldi', w: 11, t: 's', k: 'pg' },
  ], (p) => [p.cognome, p.nome, nasc(p), eta(p), p.telefono, sc(p), p.modulo, p.pagato], M);
  const C = P.filter((p) => p.pacchetto === 'C');
  const nol = build('Noleggio', 'Noleggio sci e snowboard (pacchetto C)', [
    { h: 'Cognome', w: 20, k: 'cg' }, { h: 'Nome', w: 18, k: 'nm' }, { h: 'Telefono', w: 19, t: 'c', k: 'tel' }, { h: 'Scuola', w: 26, sc: 1, k: 'sc' }, { h: 'Altezza (cm)', w: 14, t: 'b', k: 'a' }, { h: 'Peso (kg)', w: 12, t: 'b', k: 'p' }, { h: 'Scarpe', w: 10, t: 'b', k: 's' }, { h: 'Sci / Snowboard', w: 17, t: 'b', k: 'ss' },
  ], (p) => [p.cognome, p.nome, p.telefono, sc(p), '', '', '', ''], C);
  return { anagrafica: ana, pullman: pull, pacchetti: pac, minorenni: min, noleggio: nol };
}
const yesno = (v) => (v ? 'sì' : 'no');
function renderLists() {
  const all = people().sort(byName);
  const tabs = h('div', { class: 'segtop' }, LISTS.map(([id, t]) => h('button', { class: 'fc', 'aria-pressed': ui.list === id, onclick: () => { ui.list = id; renderLists(); } }, t)));
  const mrows = (rows, meta, right) => h('div', { class: 'list mlist' }, rows.map((p) => h('div', { class: 'row', style: 'cursor:default' },
    h('span', { class: 'av' }, initials(p)), h('span', { class: 'rm' }, h('b', {}, `${p.cognome} ${p.nome}`), h('small', {}, meta(p))), h('span', { class: 'rr' }, right(p)))));
  const tbl = (rows, cols, m) => h('div', {}, h('div', { class: 'card scroll-x tblwrap' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', {}, '#'), cols.map((c) => h('th', {}, c[0])))), h('tbody', {}, rows.map((p, i) => h('tr', {}, h('td', { class: 'n' }, String(i + 1)), cols.map((c) => h('td', { class: 'num' }, c[1](p)))))))), m ? mrows(rows, m[0], m[1]) : null);
  const phone = (p) => h('a', { href: 'tel:' + p.telefono, style: 'color:inherit' }, p.telefono);
  const nm = (p) => h('b', {}, `${p.cognome} ${p.nome}`);
  const pk = (p) => h('span', { class: 'badge' }, p.pacchetto);
  const ok = (v) => h('span', { class: 'pill' + (v ? ' on' : '') }, v ? 'sì' : 'no');
  let body, title, rows4csv;
  if (ui.list === 'anagrafica') {
    title = `Elenco completo · ${all.length} persone`;
    const sch = (p) => scName(schoolOf(p.b)), showSc = MODE === 'master' && !SINGLE;
    body = tbl(all, [['Cognome e nome', nm], ['Nascita', dob], ['Telefono', phone], ['Pacc.', pk], ...(showSc ? [['Scuola', sch]] : []), ['Soldi', (p) => ok(p.pagato)], ['Modulo', (p) => ok(p.modulo)]], [(p) => `${p.telefono} · ${p.pacchetto}${showSc ? ' · ' + sch(p) : ''}`, (p) => h('span', { class: 'pills' }, h('span', { class: 'pill' + (p.pagato ? ' on' : '') }, p.pagato ? '€ ✓' : '€ ✕'), h('span', { class: 'pill' + (p.modulo ? ' on' : '') }, p.modulo ? 'Modulo ✓' : 'Modulo ✕'))]);
    rows4csv = [['Cognome', 'Nome', 'Nascita', 'Telefono', 'Pacchetto', 'Scuola', 'Soldi', 'Modulo'], ...all.map((p) => [p.cognome, p.nome, dob(p), p.telefono, p.pacchetto, scName(schoolOf(p.b)), yesno(p.pagato), yesno(p.modulo)])];
  } else if (ui.list === 'pullman') {
    title = `Elenco per il pullman · ${all.length} persone`;
    body = tbl(all, [['Cognome e nome', nm], ['Telefono', phone], ['Pacc.', pk], ['Età', (p) => (p.fascia === 'minorenne' ? 'min.' : 'magg.')], ['Pagato', (p) => ok(p.pagato)], ['Modulo', (p) => ok(p.modulo)], ['Presente', () => h('span', { class: 'box' })]], [(p) => `${p.telefono} · ${p.pacchetto} · ${p.fascia === 'minorenne' ? 'minorenne' : 'maggiorenne'}`, (p) => h('span', { class: 'pills' }, h('span', { class: 'pill' + (p.pagato ? ' on' : '') }, p.pagato ? '€ ✓' : '€ ✕'), h('span', { class: 'pill' + (p.modulo ? ' on' : '') }, p.modulo ? 'Modulo ✓' : 'Modulo ✕'))]);
    rows4csv = [['Cognome', 'Nome', 'Telefono', 'Nascita', 'Pacchetto', 'Età', 'Pagato', 'Modulo', 'Codice'], ...all.map((p) => [p.cognome, p.nome, p.telefono, dob(p), p.pacchetto, p.fascia, yesno(p.pagato), yesno(p.modulo), p.b.ref])];
  } else if (ui.list === 'pacchetti') {
    title = 'Persone per pacchetto';
    body = h('div', {}, Object.values(PK).map((k) => { const rs = all.filter((p) => p.pacchetto === k.id); return h('div', { class: 'group' }, h('div', { class: 'lhead' }, h('b', {}, `Pacchetto ${k.id} · ${k.name}`), h('span', {}, `${rs.length} persone · ${euro(rs.length * k.price)}`)), rs.length ? tbl(rs, [['Cognome e nome', nm], ['Telefono', phone], ['Pagato', (p) => ok(p.pagato)], ['Modulo', (p) => ok(p.modulo)]], [(p) => p.telefono, (p) => h('span', { class: 'pills' }, h('span', { class: 'pill' + (p.pagato ? ' on' : '') }, p.pagato ? '€ ✓' : '€ ✕'), h('span', { class: 'pill' + (p.modulo ? ' on' : '') }, p.modulo ? 'Modulo ✓' : 'Modulo ✕'))]) : h('div', { class: 'card mut' }, 'Nessuno.')); }));
    rows4csv = [['Pacchetto', 'Cognome', 'Nome', 'Telefono', 'Pagato', 'Modulo'], ...all.sort((a, b) => a.pacchetto.localeCompare(b.pacchetto)).map((p) => [p.pacchetto, p.cognome, p.nome, p.telefono, yesno(p.pagato), yesno(p.modulo)])];
  } else if (ui.list === 'minorenni') {
    const rs = all.filter((p) => p.fascia === 'minorenne');
    title = `Minorenni · ${rs.length}`;
    body = rs.length ? tbl(rs, [['Cognome e nome', nm], ['Nascita', dob], ['Età', (p) => (ageOf(p) ?? '—') + ' anni'], ['Telefono', phone], ['Modulo genitori', (p) => ok(p.modulo)]], [(p) => `${dob(p)} · ${ageOf(p) ?? '—'} anni · ${p.telefono}`, (p) => h('span', { class: 'pill' + (p.modulo ? ' on' : '') }, p.modulo ? 'Modulo ✓' : 'Modulo ✕')]) : h('div', { class: 'card mut' }, 'Nessun minorenne.');
    rows4csv = [['Cognome', 'Nome', 'Nascita', 'Telefono', 'Modulo'], ...rs.map((p) => [p.cognome, p.nome, dob(p), p.telefono, yesno(p.modulo)])];
  } else {
    const rs = all.filter((p) => p.pacchetto === 'C');
    title = `Noleggio sci/snowboard (pacchetto C) · ${rs.length}`;
    body = rs.length ? tbl(rs, [['Cognome e nome', nm], ['Telefono', phone], ['Altezza', () => h('span', { class: 'blank' })], ['Peso', () => h('span', { class: 'blank' })], ['Scarpe', () => h('span', { class: 'blank' })], ['Sci/Snow', () => h('span', { class: 'blank' })]], [(p) => p.telefono, () => h('span', { class: 'badge' }, 'C')]) : h('div', { class: 'card mut' }, 'Nessuno ha il pacchetto C.');
    rows4csv = [['Cognome', 'Nome', 'Telefono', 'Altezza', 'Peso', 'Scarpe', 'Sci/Snow'], ...rs.map((p) => [p.cognome, p.nome, p.telefono, '', '', '', ''])];
  }
  $('#v-lists').replaceChildren(tabs,
    h('div', { class: 'lhead' }, h('b', {}, title), h('span', { class: 'no-print' }, h('button', { class: 'btn', type: 'button', onclick: () => (standalone() ? shareText(title, title + '\n' + rows4csv.map((r) => r.join(' · ')).join('\n')) : window.print()) }, ic('print'), standalone() ? 'Condividi' : 'Stampa'), ' ', h('button', { class: 'btn', type: 'button', onclick: () => xlsx([fogli()[ui.list]], `snowday-${ui.list}.xlsx`) }, ic('down'), 'Excel'))),
    body);
}

/* ---------- STRUMENTI ---------- */
const DEFAULT_MSG = 'Ciao {nome}! Ti scrivo per il Snow Day del {data}. La tua prenotazione ({codice}, {totale}) è ancora da completare: ci mancano {cosa}. Puoi consegnare tutto al rappresentante di istituto entro il {scadenza}. Grazie!';
function renderTools() {
  const ev = cfg.event, P = people();
  const target = LS('wa-target') || 'dapagare';
  const tmpl = LS('wa-msg') || DEFAULT_MSG;
  const targets = { dapagare: P.filter((p) => !p.pagato), senzamodulo: P.filter((p) => !p.modulo), incompleti: P.filter((p) => !p.pagato || !p.modulo) };
  const list = targets[target];
  const msgFor = (p) => { const cosa = [!p.pagato && 'i soldi', !p.modulo && 'il modulo di adesione firmato'].filter(Boolean).join(' e ') || 'nulla'; return (LS('wa-msg') || DEFAULT_MSG).replace(/\{nome\}/g, p.nome).replace(/\{codice\}/g, p.b.ref).replace(/\{totale\}/g, euro(price(p))).replace(/\{cosa\}/g, cosa).replace(/\{data\}/g, SD.dateIT(ev.date)).replace(/\{scadenza\}/g, SD.dateIT(ev.deadline)); };
  const tx = h('textarea', { rows: 5, 'aria-label': 'Testo del messaggio' }); tx.value = tmpl;
  const copy = async (txt, ok) => { try { await copyText(txt); flash(ok, true, 1500); } catch { flash('Non riesco a copiare su questo dispositivo.'); } };
  const phones = (arr) => arr.map((p) => `${fullName(p)}: ${p.telefono}`).join('\n');
  const capIn = h('input', { type: 'number', min: 0, inputmode: 'numeric', placeholder: 'es. 60', value: LS(capKey()) || '', 'aria-label': 'Posti totali' });
  const trow = (t, sub, btn) => h('div', { class: 'trow' }, h('div', { class: 't' }, h('b', {}, t), h('small', {}, sub)), btn);
  const exportAll = () => xlsx([fogli().anagrafica], 'snowday-anagrafica.xlsx');
  const exportTutto = () => { const f = fogli(); xlsx([f.anagrafica, f.pullman, f.pacchetti, f.minorenni, f.noleggio], 'snowday-tutti-gli-elenchi.xlsx'); };
  $('#v-tools').replaceChildren(
    h('div', { class: 'card' }, h('h2', {}, 'Avvisa su WhatsApp'),
      h('div', { class: 'chips grid3' }, [['dapagare', 'Non hanno pagato'], ['senzamodulo', 'Senza modulo'], ['incompleti', 'Incompleti']].map(([id, t]) => h('button', { class: 'fc', 'aria-pressed': target === id, onclick: () => { LS('wa-target', id); renderTools(); } }, t, h('em', {}, String(targets[id].length))))),
      h('div', { class: 'wa-list' }, list.length ? list.map((p) => h('div', { class: 'wa-item' }, h('span', { class: 'wn' }, h('b', {}, fullName(p)), h('small', {}, p.b.ref + ' · ' + euro(price(p)))), h('a', { class: 'lk wa', href: `https://wa.me/${waNum(p.telefono)}?text=${encodeURIComponent(msgFor(p))}`, target: '_blank', rel: 'noopener' }, ic('chat'), 'Invia'))) : [h('div', { class: 'mut', style: 'padding:10px 0' }, 'Nessuno da avvisare ✓')]),
      h('details', { class: 'more' }, h('summary', {}, 'Cambia il testo del messaggio'),
        h('div', { class: 'frm' }, h('label', {}, 'Puoi usare {nome} {codice} {totale} {cosa} {data} {scadenza}'), tx,
          h('div', { class: 'row2' }, h('button', { class: 'btn pri', type: 'button', onclick: () => { LS('wa-msg', tx.value); flash('Testo salvato', true, 1500); renderTools(); } }, 'Salva testo'), h('button', { class: 'btn', type: 'button', onclick: () => { LS('wa-msg', DEFAULT_MSG); renderTools(); } }, 'Ripristina'))))),
    h('div', { class: 'card' }, h('h2', {}, 'Numeri ed elenchi'),
      h('div', { class: 'tl' },
        trow('Copia tutti i telefoni', `${P.length} persone`, h('button', { class: 'btn', onclick: () => copy(phones(P), 'Telefoni copiati') }, 'Copia')),
        trow('Telefoni di chi non ha pagato', `${targets.dapagare.length} persone`, h('button', { class: 'btn', onclick: () => copy(phones(targets.dapagare), 'Telefoni copiati') }, 'Copia')),
        trow('Telefoni senza modulo', `${targets.senzamodulo.length} persone`, h('button', { class: 'btn', onclick: () => copy(phones(targets.senzamodulo), 'Telefoni copiati') }, 'Copia')),
        trow('Elenco completo in Excel', 'Nome, nascita, telefono, pacchetto, scuola, soldi e modulo', h('button', { class: 'btn pri', onclick: exportAll }, ic('down'), 'Scarica')),
        trow('Tutti gli elenchi in un file', 'Anagrafica, pullman, pacchetti, minorenni, noleggio', h('button', { class: 'btn', onclick: exportTutto }, ic('down'), 'Scarica')),
        ...(MODE === 'master' && !SINGLE ? [trow('Widget per la Home', 'Dati live sul telefono', h('a', { class: 'btn', href: '../widget/', target: '_blank', rel: 'noopener' }, 'Apri'))] : []),
        trow('Elenchi da stampare', 'Pullman, pacchetti, minorenni, noleggio', h('button', { class: 'btn', onclick: () => go('lists') }, 'Apri')))),
    h('details', { class: 'card fold' }, h('summary', {}, 'Altre impostazioni'),
      h('div', { class: 'frm' }, h('label', {}, 'Posti totali disponibili (solo per te, salvato su questo telefono)'), h('div', { class: 'inline' }, capIn, h('button', { class: 'btn pri', type: 'button', onclick: () => { LS(capKey(), String(Math.max(0, Number(capIn.value) || 0))); flash('Salvato', true, 1500); renderTools(); } }, 'Salva'))),
      h('div', { class: 'tip', style: 'margin-top:14px' }, h('span', {}, h('b', {}, 'Come installare l’app. '), 'iPhone: apri in Safari, tocca Condividi → “Aggiungi alla schermata Home”. Android: menu ⋮ → “Installa app”.'))),
    h('div', { class: 'card' }, h('h2', {}, 'Account'),
      h('div', { class: 'tl' },
        ...(SINGLE || MODE === 'school' ? [] : []),
        trow('Pagina di prenotazione', 'Quella che vedono gli studenti', h('a', { class: 'btn', href: '../', target: '_blank', rel: 'noopener' }, 'Apri')),
        trow('Esci', email((saved() || {}).token || ''), h('button', { class: 'btn danger', onclick: showLogin }, 'Esci')))));
}
$('#logout-s').addEventListener('click', showLogin);

async function start() {
  const v = saved(); if (!v) return showLogin();
  $('#login').hidden = true; $('#app').hidden = false; $('#who').textContent = email(v.token);
  $('#school-sel').addEventListener('change', (e) => { ui.school = e.target.value; applySchool(); renderAll(); });
  const hash = location.hash.slice(1); go(VIEWS.some((x) => x[0] === hash) ? hash : 'home');
  await load();
}
(async () => {
  cfg = await SD.config(); { const fv = cfg.event && cfg.event.favicon; const lk = document.querySelector('link[rel=icon]'); if (fv && lk) lk.href = '../' + fv; } PK = Object.fromEntries(cfg.event.packages.map((p) => [p.id, p]));
  start();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#app').hidden && ui.open == null) load(); });
})();

if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
