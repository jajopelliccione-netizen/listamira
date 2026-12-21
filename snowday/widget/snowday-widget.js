// SnowDay · widget live per Scriptable (iPhone)
// Mostra persone prenotate, incassato e scuole. Si aggiorna da solo.
const SITE = '__SITE__';
const KEY_EMAIL = 'snowday_email', KEY_PW = 'snowday_pw';

async function credenziali(forza) {
  if (forza || !Keychain.contains(KEY_EMAIL) || !Keychain.contains(KEY_PW)) {
    if (!config.runsInApp) return null;
    const a = new Alert();
    a.title = 'SnowDay';
    a.message = 'Inserisci email e password del tuo pannello. Restano salvate solo su questo iPhone.';
    a.addTextField('Email', Keychain.contains(KEY_EMAIL) ? Keychain.get(KEY_EMAIL) : '');
    a.addSecureTextField('Password');
    a.addAction('Salva');
    a.addCancelAction('Annulla');
    if ((await a.present()) === -1) return null;
    Keychain.set(KEY_EMAIL, a.textFieldValue(0).trim());
    Keychain.set(KEY_PW, a.textFieldValue(1));
  }
  return { email: Keychain.get(KEY_EMAIL), pw: Keychain.get(KEY_PW) };
}

const dec = (v) => {
  if (!v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(dec);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)]));
  return null;
};
const doc = (d) => ({ id: d.name.split('/').pop(), ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, dec(v)])) });

async function chiama(url, opt = {}) {
  const r = new Request(url);
  r.method = opt.method || 'GET';
  r.headers = { 'Content-Type': 'application/json', ...(opt.token ? { Authorization: 'Bearer ' + opt.token } : {}) };
  if (opt.body) r.body = JSON.stringify(opt.body);
  let data = null;
  try { data = await r.loadJSON(); } catch (e) { data = null; }
  return { status: r.response ? r.response.statusCode : 0, data };
}

async function carica() {
  const cred = await credenziali(false);
  if (!cred) throw new Error('Apri lo script una volta in Scriptable e inserisci email e password.');
  const cfg = (await chiama(SITE + '/config.json')).data;
  if (!cfg) throw new Error('Non riesco a leggere il sito.');
  const key = cfg.firebase.apiKey, pid = cfg.firebase.projectId;
  const base = `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents`;
  const login = await chiama(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${key}`, { method: 'POST', body: { email: cred.email, password: cred.pw, returnSecureToken: true } });
  if (!login.data || !login.data.idToken) throw new Error('Email o password non corrette.');
  const token = login.data.idToken;

  let bookings = [], schools = {};
  // scuole (pubbliche)
  const sc = await chiama(`${base}/snowday_schools?pageSize=100&key=${key}`);
  if (sc.data && sc.data.documents) sc.data.documents.map(doc).forEach((s) => (schools[s.id] = s.name));
  schools.mirai = schools.mirai || 'Mirai';

  // pannello principale: tutte le prenotazioni
  let page = '', ok = true;
  do {
    const r = await chiama(`${base}/snowday_bookings?pageSize=300&key=${key}${page}`, { token });
    if (r.status !== 200 || !r.data) { ok = false; break; }
    bookings.push(...(r.data.documents || []).map(doc));
    page = r.data.nextPageToken ? '&pageToken=' + encodeURIComponent(r.data.nextPageToken) : '';
  } while (page);

  // pannello di una scuola: solo le sue prenotazioni
  if (!ok) {
    bookings = [];
    const q = await chiama(`${base}:runQuery?key=${key}`, { method: 'POST', token, body: { structuredQuery: { from: [{ collectionId: 'snowday_access' }], where: { fieldFilter: { field: { fieldPath: 'admins' }, op: 'ARRAY_CONTAINS', value: { stringValue: cred.email.toLowerCase() } } } } } });
    const ids = (q.data || []).filter((x) => x.document).map((x) => doc(x.document).id);
    for (const id of ids) {
      const r = await chiama(`${base}:runQuery?key=${key}`, { method: 'POST', token, body: { structuredQuery: { from: [{ collectionId: 'snowday_bookings' }], where: { fieldFilter: { field: { fieldPath: 'school' }, op: 'EQUAL', value: { stringValue: id } } } } } });
      bookings.push(...(r.data || []).filter((x) => x.document).map((x) => doc(x.document)));
    }
  }
  return { cfg, bookings: bookings.filter((b) => Array.isArray(b.people)), schools };
}

function calcola({ cfg, bookings, schools }) {
  const price = {}; cfg.event.packages.forEach((p) => (price[p.id] = p.price));
  const t = { persone: 0, pren: bookings.length, min: 0, pagati: 0, senzaMod: 0, tot: 0, inc: 0, oggi: 0, pk: {}, ultime: [] };
  const per = {};
  const oggi = new Date().toDateString();
  for (const b of bookings) {
    const sid = b.school || 'mirai';
    const s = (per[sid] = per[sid] || { nome: schools[sid] || sid, n: 0 });
    if (b.createTime && new Date(b.createTime).toDateString() === oggi) t.oggi += b.people.length;
    for (const p of b.people) {
      const pr = price[p.pacchetto] || 0, pagato = typeof p.pagato === 'boolean' ? p.pagato : !!b.pagato, mod = typeof p.modulo === 'boolean' ? p.modulo : !!b.autorizzazione;
      t.persone++; s.n++; t.tot += pr; t.pk[p.pacchetto] = (t.pk[p.pacchetto] || 0) + 1;
      t.ultime.push({ nome: `${p.nome} ${p.cognome}`, quando: b.createTime || '', scuola: s.nome });
      if (p.fascia === 'minorenne') t.min++;
      if (pagato) { t.inc += pr; t.pagati++; }
      if (!mod) t.senzaMod++;
    }
  }
  t.ultime = t.ultime.sort((a, c) => String(c.quando).localeCompare(String(a.quando))).slice(0, 4);
  t.scuole = Object.values(per).sort((a, c) => c.n - a.n);
  return t;
}

const eur = (n) => Math.round(n).toLocaleString('it-IT') + ' €';
const ORO = '#f6b422', VERDE = '#34d399', ROSA = '#fb7185', DIM = '#8e86c8', MUT = '#b9b0f5';
function testo(w, s, size, colore, bold, align) {
  const x = w.addText(String(s));
  x.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  x.textColor = new Color(colore || '#ffffff'); x.lineLimit = 1; x.minimumScaleFactor = 0.6;
  if (align === 'r') x.rightAlignText(); else if (align === 'c') x.centerAlignText();
  return x;
}
// barra di avanzamento disegnata come immagine
function barra(w, frac, colore, largh, alt) {
  const dc = new DrawContext(); dc.size = new Size(largh * 3, alt * 3); dc.opaque = false; dc.respectScreenScale = false;
  const R = alt * 1.5;
  dc.setFillColor(new Color('#ffffff', 0.12)); const bg = new Path(); bg.addRoundedRect(new Rect(0, 0, largh * 3, alt * 3), R, R); dc.addPath(bg); dc.fillPath();
  const f = Math.max(0, Math.min(1, frac || 0));
  if (f > 0) { dc.setFillColor(new Color(colore)); const fg = new Path(); fg.addRoundedRect(new Rect(0, 0, Math.max(alt * 3, largh * 3 * f), alt * 3), R, R); dc.addPath(fg); dc.fillPath(); }
  const im = w.addImage(dc.getImage()); im.imageSize = new Size(largh, alt); return im;
}
function tessera(w, num, etichetta, colore, largh) {
  const c = w.addStack(); c.layoutVertically(); c.setPadding(8, 10, 8, 10); c.cornerRadius = 12; c.backgroundColor = new Color('#ffffff', 0.07); c.size = new Size(largh, 0);
  testo(c, num, 22, colore, true); testo(c, etichetta, 10, MUT);
  return c;
}
function riga(w, nome, n, max, largh) {
  const r = w.addStack(); r.layoutHorizontally(); r.centerAlignContent();
  testo(r, nome, 12, '#ffffff'); r.addSpacer(); testo(r, n, 12, ORO, true);
  w.addSpacer(2); barra(w, max ? n / max : 0, ORO, largh, 5); w.addSpacer(6);
}

function disegna(t, errore) {
  const w = new ListWidget();
  const g = new LinearGradient(); g.colors = [new Color('#0a0720'), new Color('#211a63')]; g.locations = [0, 1];
  w.backgroundGradient = g; w.setPadding(16, 16, 14, 16);
  w.url = SITE + '/admin/';
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const fam = config.widgetFamily || 'large';
  if (errore) { testo(w, '❄ SnowDay', 14, ORO, true); w.addSpacer(6); const e = w.addText(errore); e.font = Font.systemFont(12); e.textColor = new Color('#ffb4c0'); return w; }
  const pct = t.tot ? t.inc / t.tot : 0;
  const df = new DateFormatter(); df.dateFormat = 'HH:mm';
  const W = fam === 'small' ? 118 : 290;

  // intestazione
  const top = w.addStack(); top.layoutHorizontally(); top.centerAlignContent();
  testo(top, '❄ SnowDay', 13, ORO, true); top.addSpacer(); testo(top, 'agg. ' + df.string(new Date()), 10, DIM);
  w.addSpacer(fam === 'small' ? 2 : 6);

  if (fam === 'small') {
    testo(w, t.persone, 46, '#ffffff', true);
    testo(w, t.persone === 1 ? 'persona prenotata' : 'persone prenotate', 11, MUT);
    w.addSpacer(8); barra(w, pct, VERDE, 118, 7); w.addSpacer(4);
    testo(w, `${eur(t.inc)} su ${eur(t.tot)}`, 11, VERDE, true);
    return w;
  }

  if (fam === 'medium') {
    const sx = w.addStack(); sx.layoutHorizontally();
    const L = sx.addStack(); L.layoutVertically(); L.size = new Size(140, 0);
    testo(L, t.persone, 50, '#ffffff', true); testo(L, t.persone === 1 ? 'persona prenotata' : 'persone prenotate', 11, MUT);
    L.addSpacer(6); barra(L, pct, VERDE, 125, 7); L.addSpacer(3); testo(L, `${eur(t.inc)} su ${eur(t.tot)}`, 11, VERDE, true);
    sx.addSpacer(14);
    const R = sx.addStack(); R.layoutVertically();
    testo(R, 'SCUOLE', 10, DIM, true); R.addSpacer(3);
    const max = t.scuole.length ? t.scuole[0].n : 1;
    t.scuole.slice(0, 3).forEach((s) => riga(R, s.nome, s.n, max, 125));
    return w;
  }

  // GRANDE
  const sx = w.addStack(); sx.layoutHorizontally(); sx.centerAlignContent();
  const L = sx.addStack(); L.layoutVertically();
  testo(L, t.persone, 58, '#ffffff', true); testo(L, t.persone === 1 ? 'persona prenotata' : 'persone prenotate', 12, MUT);
  sx.addSpacer();
  const R = sx.addStack(); R.layoutVertically();
  testo(R, `${t.pren} prenotazioni`, 12, '#ffffff', true, 'r');
  testo(R, `${t.min} minorenni`, 12, ORO, true, 'r');
  testo(R, t.oggi ? `+${t.oggi} oggi` : 'nessuna oggi', 12, t.oggi ? VERDE : DIM, true, 'r');
  w.addSpacer(8);

  const inc = w.addStack(); inc.layoutHorizontally(); inc.centerAlignContent();
  testo(inc, 'Incassato', 11, MUT); inc.addSpacer(); testo(inc, `${eur(t.inc)} su ${eur(t.tot)} · ${Math.round(pct * 100)}%`, 11, VERDE, true);
  w.addSpacer(4); barra(w, pct, VERDE, W, 8); w.addSpacer(10);

  const tx = w.addStack(); tx.layoutHorizontally(); tx.spacing = 8;
  const da = t.persone - t.pagati;
  tessera(tx, da, 'da pagare', da ? ROSA : VERDE, (W - 8) / 2);
  tessera(tx, t.senzaMod, 'senza modulo', t.senzaMod ? ROSA : VERDE, (W - 8) / 2);
  w.addSpacer(10);

  testo(w, 'SCUOLE', 10, DIM, true); w.addSpacer(3);
  const max = t.scuole.length ? t.scuole[0].n : 1;
  t.scuole.slice(0, 3).forEach((s) => riga(w, s.nome, s.n, max, W));

  const pk = Object.keys(t.pk).sort();
  if (pk.length) {
    const ps = w.addStack(); ps.layoutHorizontally(); ps.spacing = 14;
    pk.forEach((k) => { const c = ps.addStack(); c.layoutHorizontally(); c.spacing = 4; testo(c, 'Pacc. ' + k, 11, MUT); testo(c, t.pk[k], 11, '#ffffff', true); });
  }
  w.addSpacer();
  if (t.ultime.length) {
    testo(w, 'ULTIME', 10, DIM, true); w.addSpacer(2);
    t.ultime.slice(0, 2).forEach((u) => { const r = w.addStack(); r.layoutHorizontally(); testo(r, u.nome, 11, '#ffffff'); r.addSpacer(); testo(r, u.scuola, 10, DIM); });
  }
  return w;
}

async function main() {
  if (config.runsInApp && args.queryParameters && args.queryParameters.reset) await credenziali(true);
  let w;
  try { w = disegna(calcola(await carica())); } catch (e) { w = disegna(null, String(e.message || e)); }
  if (config.runsInWidget) Script.setWidget(w); else await w.presentLarge();
  Script.complete();
}
await main();
