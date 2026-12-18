'use strict';
const $ = (s) => document.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v); }
  kids.flat().forEach((c) => e.append(c));
  return e;
};
/* stessa sessione dell'area admin di Mirai (se le due pagine sono sullo stesso dominio, basta entrare una volta) */
const KEY = 'mira-admin';
let cfg, PK = {}, bookings = [], filter = 'tutte', query = '';

const saved = () => { for (const st of [localStorage, sessionStorage]) { try { const v = JSON.parse(st.getItem(KEY)); if (v) return v; } catch { /* */ } } return null; };
const persist = (v) => {
  for (const st of [localStorage, sessionStorage]) { try { st.removeItem(KEY); } catch { /* */ } }
  if (v) { try { (v.remember === false ? sessionStorage : localStorage).setItem(KEY, JSON.stringify(v)); } catch { /* */ } }
};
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
    if (e.status === 403) { const v = saved(); throw new Error('Permesso negato per “' + (v ? email(v.token) : '?') + '”. Controlla che le regole Firestore siano pubblicate (file firestore.rules) e che l’email admin sia giusta.'); }
    throw e;
  }
}
function flash(text, ok = false, ms = 4500) { const m = $('#msg'); m.textContent = text; m.className = 'msg ' + (ok ? 'ok' : 'err'); m.hidden = false; clearTimeout(m._t); if (ms) m._t = setTimeout(() => (m.hidden = true), ms); }
function showLogin() { persist(null); $('#app').hidden = true; $('#login').hidden = false; $('#em').focus(); }

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const err = $('#login-err'); err.hidden = true;
  try {
    const d = await SD.signIn(cfg, $('#em').value.trim(), $('#pw').value); $('#pw').value = '';
    persist({ token: d.idToken, refresh: d.refreshToken, remember: $('#remember').checked, exp: Date.now() + (Number(d.expiresIn) - 60) * 1000 });
    start();
  } catch { err.textContent = 'Email o password errata.'; err.hidden = false; }
});
$('#logout').addEventListener('click', showLogin);
$('#refresh').addEventListener('click', () => load(true));

/* ---- dati ---- */
const when = (iso) => new Date(iso).toLocaleString('it-IT', { dateStyle: 'medium', timeStyle: 'short' });
const total = (b) => b.people.reduce((s, p) => s + (PK[p.pacchetto] ? PK[p.pacchetto].price : 0), 0);
const isDone = (b) => b.status !== 'annullata' && b.pagato && b.autorizzazione;
const matches = (b) => {
  if (filter === 'dapagare' && !(b.status !== 'annullata' && !b.pagato)) return false;
  if (filter === 'senzaaut' && !(b.status !== 'annullata' && !b.autorizzazione)) return false;
  if (filter === 'complete' && !isDone(b)) return false;
  if (filter === 'annullate' && b.status !== 'annullata') return false;
  if (filter === 'tutte' && false) return false;
  if (query) {
    const t = (b.ref + ' ' + b.people.map((p) => `${p.nome} ${p.cognome} ${p.telefono}`).join(' ')).toLowerCase();
    if (!query.toLowerCase().split(/\s+/).every((w) => t.includes(w))) return false;
  }
  return true;
};

async function load(manual) {
  try {
    const docs = await api((t) => SD.db.list(cfg, t));
    bookings = docs.filter((d) => Array.isArray(d.people)).sort((a, b) => b.createTime.localeCompare(a.createTime));
    render();
    if (manual) flash('Aggiornato.', true, 1800);
  } catch (e) { if (e.message !== 'auth') flash(e.message); }
}

function render() {
  const live = bookings.filter((b) => b.status !== 'annullata');
  const persone = live.reduce((s, b) => s + b.people.length, 0);
  const byPk = {}; live.forEach((b) => b.people.forEach((p) => (byPk[p.pacchetto] = (byPk[p.pacchetto] || 0) + 1)));
  const atteso = live.reduce((s, b) => s + total(b), 0), incassato = live.filter((b) => b.pagato).reduce((s, b) => s + total(b), 0);
  const kp = (v, l, cls = '') => h('div', { class: 'kpi ' + cls }, h('b', {}, String(v)), h('span', {}, l));
  $('#kpis').replaceChildren(
    kp(persone, 'persone'), kp(live.length, 'prenotazioni'),
    kp(SD.euro(incassato), 'incassato', 'gold'), kp(SD.euro(atteso - incassato), 'da incassare'),
    ...Object.values(PK).map((p) => kp(byPk[p.id] || 0, `Pacchetto ${p.id}`, 'pk')),
    kp(live.filter((b) => !b.autorizzazione).reduce((s, b) => s + b.people.length, 0), 'senza modulo firmato'));
  const list = bookings.filter(matches);
  $('#count').textContent = `${list.length} ${list.length === 1 ? 'prenotazione' : 'prenotazioni'}`;
  $('#list').replaceChildren(...(list.length ? list.map(card) : [h('p', { class: 'empty' }, bookings.length ? 'Nessuna prenotazione con questo filtro.' : 'Ancora nessuna prenotazione.')]));
}

function card(b) {
  const tot = total(b), cancelled = b.status === 'annullata';
  const save = async (data, okMsg) => {
    try { await api((t) => SD.db.update(cfg, b.id, data, t)); Object.assign(b, data); render(); if (okMsg) flash(okMsg, true, 1800); }
    catch (e) { if (e.message !== 'auth') flash(e.message); }
  };
  const toggle = (label, key) => h('label', { class: 'tog' + (b[key] ? ' on' : '') }, h('input', { type: 'checkbox', checked: !!b[key], onchange: (e) => save({ [key]: e.target.checked }) }), h('span', {}, label));
  const note = h('textarea', { rows: 2, placeholder: 'Nota (es. ha pagato metà, consegna lunedì…)', maxlength: 300 }, b.note || '');
  note.value = b.note || '';
  return h('article', { class: 'bk' + (cancelled ? ' off' : '') + (isDone(b) ? ' done' : '') },
    h('div', { class: 'bk-h' },
      h('div', {}, h('span', { class: 'ref' }, b.ref), h('time', {}, when(b.createTime))),
      h('div', { class: 'bk-tot' }, h('b', {}, SD.euro(tot)), h('small', {}, b.people.length + (b.people.length === 1 ? ' persona' : ' persone')))),
    h('ul', { class: 'ppl' }, b.people.map((p) => h('li', {},
      h('span', { class: 'nm' }, `${p.nome} ${p.cognome}`),
      h('span', { class: 'pkb' }, 'Pacc. ' + p.pacchetto + (p.fascia === 'minorenne' ? ' · minorenne' : p.fascia ? ' · 18+' : '')),
      h('a', { class: 'tel', href: 'tel:' + p.telefono }, p.telefono + (p.nascita ? ' · nato/a ' + p.nascita.split('-').reverse().join('/') : '')),
      h('a', { class: 'wa', href: 'https://wa.me/' + waNum(p.telefono), target: '_blank', rel: 'noopener', 'aria-label': 'WhatsApp a ' + p.nome }, 'WhatsApp')))),
    b.docs ? h('p', { class: 'docs-ok' }, 'Documenti letti: ' + b.docs.replace(/^v[^:]*:/, '').replace(/maggiorenne/g, 'magg.').replace(/minorenne/g, 'min.').replace(/-L/g, ' lettera').replace(/-R/g, ' liberatoria').split(',').join(' · ')) : '',
    h('div', { class: 'ctl' }, toggle('Pagato', 'pagato'), toggle('Modulo firmato consegnato', 'autorizzazione'),
      h('select', { 'aria-label': 'Stato', onchange: (e) => save({ status: e.target.value }) }, ['nuova', 'confermata', 'annullata'].map((s) => h('option', { value: s, selected: b.status === s }, s[0].toUpperCase() + s.slice(1))))),
    note,
    h('div', { class: 'bk-f' },
      h('button', { class: 'btn line sm', type: 'button', onclick: () => save({ note: note.value.trim() }, 'Nota salvata') }, 'Salva nota'),
      h('button', { class: 'btn danger sm', type: 'button', onclick: async () => {
        if (!confirm(`Eliminare per sempre la prenotazione ${b.ref} (${b.people.map((p) => p.nome).join(', ')})?`)) return;
        try { await api((t) => SD.db.remove(cfg, b.id, t)); bookings = bookings.filter((x) => x !== b); render(); flash('Eliminata.', true, 1800); } catch (e) { if (e.message !== 'auth') flash(e.message); }
      } }, 'Elimina')));
}
const waNum = (t) => { const d = t.replace(/\D/g, ''); return d.startsWith('39') || t.startsWith('+') ? d : '39' + d; };

/* ---- filtri / ricerca / export ---- */
$('#filters').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; document.querySelectorAll('#filters button').forEach((x) => x.setAttribute('aria-selected', x === b)); render(); });
$('#q').addEventListener('input', (e) => { query = e.target.value.trim(); render(); });
const rows = () => bookings.filter(matches).flatMap((b) => b.people.map((p, i) => [b.ref, when(b.createTime), p.nome, p.cognome, p.telefono, p.nascita ? p.nascita.split('-').reverse().join('/') : '', p.fascia || '', p.pacchetto, PK[p.pacchetto] ? PK[p.pacchetto].price : '', i === 0 ? (b.pagato ? 'sì' : 'no') : '', i === 0 ? (b.autorizzazione ? 'sì' : 'no') : '', b.status, b.note || '']));
$('#csv').addEventListener('click', () => {
  const head = ['Codice', 'Data prenotazione', 'Nome', 'Cognome', 'Telefono', 'Data di nascita', 'Età', 'Pacchetto', 'Prezzo €', 'Pagato (gruppo)', 'Modulo firmato consegnato (gruppo)', 'Stato', 'Nota'];
  const esc = (v) => '"' + String(v).replace(/"/g, '""') + '"';
  const csv = '\ufeff' + [head, ...rows()].map((r) => r.map(esc).join(';')).join('\r\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: 'snowday-prenotazioni.csv' });
  document.body.append(a); a.click(); a.remove();
});
$('#phones').addEventListener('click', async () => {
  const txt = bookings.filter(matches).flatMap((b) => b.people.map((p) => `${p.nome} ${p.cognome}: ${p.telefono}`)).join('\n');
  try { await navigator.clipboard.writeText(txt); flash('Telefoni copiati.', true, 1800); } catch { flash('Non riesco a copiare su questo dispositivo.'); }
});

async function start() {
  const v = saved(); if (!v) return showLogin();
  $('#login').hidden = true; $('#app').hidden = false; $('#who').textContent = email(v.token);
  await load();
}
(async () => {
  cfg = await SD.config(); PK = Object.fromEntries(cfg.event.packages.map((p) => [p.id, p]));
  start();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('#app').hidden) load(); });
})();
