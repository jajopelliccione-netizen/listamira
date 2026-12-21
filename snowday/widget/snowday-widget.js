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
const ORO = '#ffc83d', VERDE = '#3ddc97', ROSA = '#ff6b8b', DIM = '#8d86c9', MUT = '#bdb6f2', BIANCO = '#ffffff';
const num = (size) => Font.boldRoundedSystemFont(size);
function testo(w, s, size, colore, bold, align, rounded) {
  const x = w.addText(String(s));
  x.font = rounded ? num(size) : bold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  x.textColor = new Color(colore || BIANCO); x.lineLimit = 1; x.minimumScaleFactor = 0.6;
  if (align === 'r') x.rightAlignText(); else if (align === 'c') x.centerAlignText();
  return x;
}
// anello di avanzamento con la percentuale al centro
function anello(w, frac, colore, d) {
  const S = d * 3, lw = S * 0.13, c = S / 2, r = c - lw / 2 - 2;
  const dc = new DrawContext(); dc.size = new Size(S, S); dc.opaque = false; dc.respectScreenScale = false;
  dc.setLineWidth(lw);
  dc.setStrokeColor(new Color('#ffffff', 0.12)); dc.strokeEllipse(new Rect(c - r, c - r, r * 2, r * 2));
  const f = Math.max(0, Math.min(1, frac || 0));
  if (f > 0) {
    const pts = [], n = Math.max(2, Math.round(120 * f));
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + 2 * Math.PI * f * (i / n); pts.push(new Point(c + r * Math.cos(a), c + r * Math.sin(a))); }
    const path = new Path(); path.addLines(pts); dc.addPath(path); dc.setStrokeColor(new Color(colore)); dc.strokePath();
  }
  dc.setFont(Font.boldRoundedSystemFont(S * 0.22)); dc.setTextColor(new Color(BIANCO)); dc.setTextAlignedCenter();
  dc.drawTextInRect(Math.round(f * 100) + '%', new Rect(0, c - S * 0.14, S, S * 0.3));
  const im = w.addImage(dc.getImage()); im.imageSize = new Size(d, d); return im;
}
// barra sottile
function barra(w, frac, colore, largh, alt) {
  const dc = new DrawContext(); dc.size = new Size(largh * 3, alt * 3); dc.opaque = false; dc.respectScreenScale = false;
  const R = alt * 1.5;
  dc.setFillColor(new Color('#ffffff', 0.1)); const bg = new Path(); bg.addRoundedRect(new Rect(0, 0, largh * 3, alt * 3), R, R); dc.addPath(bg); dc.fillPath();
  const f = Math.max(0, Math.min(1, frac || 0));
  if (f > 0) { dc.setFillColor(new Color(colore)); const fg = new Path(); fg.addRoundedRect(new Rect(0, 0, Math.max(alt * 3, largh * 3 * f), alt * 3), R, R); dc.addPath(fg); dc.fillPath(); }
  const im = w.addImage(dc.getImage()); im.imageSize = new Size(largh, alt); return im;
}
// riquadro "vetro" con numero grande
function vetro(w, valore, etichetta, colore, largh) {
  const c = w.addStack(); c.layoutVertically(); c.setPadding(9, 11, 9, 11); c.cornerRadius = 16;
  c.backgroundColor = new Color('#ffffff', 0.08); c.borderColor = new Color('#ffffff', 0.1); c.borderWidth = 1; c.size = new Size(largh, 0);
  testo(c, valore, 24, colore, true, null, true); testo(c, etichetta, 10, MUT);
  return c;
}
function riga(w, nome, n, max, largh) {
  const r = w.addStack(); r.layoutHorizontally(); r.centerAlignContent();
  testo(r, nome, 12, BIANCO); r.addSpacer(); testo(r, n, 12, ORO, true, null, true);
  w.addSpacer(3); barra(w, max ? n / max : 0, ORO, largh, 5); w.addSpacer(7);
}

function disegna(t, errore) {
  const w = new ListWidget();
  const g = new LinearGradient(); g.colors = [new Color('#0b0826'), new Color('#1a1360'), new Color('#2b1d7a')]; g.locations = [0, 0.6, 1]; g.startPoint = new Point(0, 0); g.endPoint = new Point(1, 1);
  w.backgroundGradient = g; w.setPadding(16, 16, 14, 16);
  w.url = SITE + '/admin/';
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const fam = config.widgetFamily || 'large';
  if (errore) { testo(w, '❄ SnowDay', 14, ORO, true); w.addSpacer(6); const e = w.addText(errore); e.font = Font.systemFont(12); e.textColor = new Color('#ffb4c0'); return w; }
  const pct = t.tot ? t.inc / t.tot : 0;
  const df = new DateFormatter(); df.dateFormat = 'HH:mm';
  const W = fam === 'small' ? 118 : 290;
  const da = t.persone - t.pagati;

  const top = w.addStack(); top.layoutHorizontally(); top.centerAlignContent();
  testo(top, '❄ SnowDay', 13, ORO, true); top.addSpacer(); testo(top, df.string(new Date()), 10, DIM);
  w.addSpacer(fam === 'small' ? 4 : 8);

  if (fam === 'small') {
    const r = w.addStack(); r.layoutHorizontally(); r.centerAlignContent();
    const L = r.addStack(); L.layoutVertically();
    testo(L, t.persone, 40, BIANCO, true, null, true); testo(L, t.persone === 1 ? 'persona' : 'persone', 11, MUT);
    r.addSpacer(); anello(r, pct, VERDE, 46);
    w.addSpacer(8);
    testo(w, `${t.pren} prenotazioni`, 11, MUT);
    testo(w, `${eur(t.inc)} incassati`, 11, VERDE, true);
    return w;
  }

  if (fam === 'medium') {
    const sx = w.addStack(); sx.layoutHorizontally(); sx.centerAlignContent();
    const L = sx.addStack(); L.layoutVertically(); L.size = new Size(110, 0);
    testo(L, t.persone, 54, BIANCO, true, null, true); testo(L, t.persone === 1 ? 'persona prenotata' : 'persone prenotate', 11, MUT);
    sx.addSpacer(8); anello(sx, pct, VERDE, 62); sx.addSpacer(12);
    const R = sx.addStack(); R.layoutVertically(); R.size = new Size(110, 0);
    const max = t.scuole.length ? t.scuole[0].n : 1;
    t.scuole.slice(0, 3).forEach((s) => riga(R, s.nome, s.n, max, 105));
    return w;
  }

  // GRANDE
  const hx = w.addStack(); hx.layoutHorizontally(); hx.centerAlignContent();
  const L = hx.addStack(); L.layoutVertically();
  testo(L, t.persone, 62, BIANCO, true, null, true); testo(L, t.persone === 1 ? 'persona prenotata' : 'persone prenotate', 12, MUT);
  hx.addSpacer(); anello(hx, pct, VERDE, 84);
  w.addSpacer(4);
  testo(w, `${eur(t.inc)} incassati su ${eur(t.tot)}`, 11, VERDE, true);
  w.addSpacer(10);

  const r1 = w.addStack(); r1.layoutHorizontally(); r1.spacing = 8;
  const lw3 = (W - 16) / 3;
  vetro(r1, t.pren, 'prenotazioni', BIANCO, lw3); vetro(r1, t.min, 'minorenni', ORO, lw3); vetro(r1, t.oggi ? '+' + t.oggi : '0', 'oggi', t.oggi ? VERDE : DIM, lw3);
  w.addSpacer(8);
  const r2 = w.addStack(); r2.layoutHorizontally(); r2.spacing = 8;
  vetro(r2, da, 'da pagare', da ? ROSA : VERDE, (W - 8) / 2); vetro(r2, t.senzaMod, 'senza modulo', t.senzaMod ? ROSA : VERDE, (W - 8) / 2);
  w.addSpacer(12);

  const max = t.scuole.length ? t.scuole[0].n : 1;
  t.scuole.slice(0, 3).forEach((s) => riga(w, s.nome, s.n, max, W));
  w.addSpacer();
  const pk = Object.keys(t.pk).sort();
  if (pk.length) {
    const ps = w.addStack(); ps.layoutHorizontally(); ps.spacing = 8;
    pk.forEach((k) => { const c = ps.addStack(); c.setPadding(3, 9, 3, 9); c.cornerRadius = 10; c.backgroundColor = new Color('#ffffff', 0.1); c.layoutHorizontally(); c.spacing = 5; testo(c, k, 11, ORO, true); testo(c, t.pk[k], 11, BIANCO, true); });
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
