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
  const t = { persone: 0, pren: bookings.length, min: 0, pagati: 0, senzaMod: 0, tot: 0, inc: 0, oggi: 0 };
  const per = {};
  const oggi = new Date().toDateString();
  for (const b of bookings) {
    const sid = b.school || 'mirai';
    const s = (per[sid] = per[sid] || { nome: schools[sid] || sid, n: 0 });
    if (b.createTime && new Date(b.createTime).toDateString() === oggi) t.oggi += b.people.length;
    for (const p of b.people) {
      const pr = price[p.pacchetto] || 0, pagato = typeof p.pagato === 'boolean' ? p.pagato : !!b.pagato, mod = typeof p.modulo === 'boolean' ? p.modulo : !!b.autorizzazione;
      t.persone++; s.n++; t.tot += pr;
      if (p.fascia === 'minorenne') t.min++;
      if (pagato) { t.inc += pr; t.pagati++; }
      if (!mod) t.senzaMod++;
    }
  }
  t.scuole = Object.values(per).sort((a, c) => c.n - a.n);
  return t;
}

const eur = (n) => Math.round(n).toLocaleString('it-IT') + ' €';
function testo(w, s, size, colore, bold) { const x = w.addText(s); x.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size); x.textColor = new Color(colore || '#ffffff'); x.lineLimit = 1; x.minimumScaleFactor = 0.6; return x; }

function disegna(t, errore) {
  const w = new ListWidget();
  const g = new LinearGradient(); g.colors = [new Color('#0a0720'), new Color('#1d1650')]; g.locations = [0, 1];
  w.backgroundGradient = g; w.setPadding(14, 14, 12, 14);
  w.url = SITE + '/admin/';
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const fam = config.widgetFamily || 'medium';
  if (errore) { testo(w, '❄ SnowDay', 14, '#f6b422', true); w.addSpacer(6); const e = w.addText(errore); e.font = Font.systemFont(12); e.textColor = new Color('#ffb4c0'); return w; }

  const sx = w.addStack(); sx.layoutHorizontally();
  const sinistra = sx.addStack(); sinistra.layoutVertically();
  testo(sinistra, '❄ SnowDay', 12, '#f6b422', true);
  sinistra.addSpacer(2);
  testo(sinistra, String(t.persone), fam === 'small' ? 44 : 50, '#ffffff', true);
  testo(sinistra, t.persone === 1 ? 'persona prenotata' : 'persone prenotate', 12, '#b9b0f5');
  sinistra.addSpacer(6);
  testo(sinistra, `${t.pren} prenotazioni${t.oggi ? ' · +' + t.oggi + ' oggi' : ''}`, 11, '#b9b0f5');
  testo(sinistra, `${eur(t.inc)} su ${eur(t.tot)}`, 12, '#34d399', true);
  if (fam !== 'small') {
    sx.addSpacer();
    const destra = sx.addStack(); destra.layoutVertically(); destra.size = new Size(fam === 'large' ? 170 : 150, 0);
    testo(destra, 'SCUOLE', 10, '#8e86c8', true); destra.addSpacer(3);
    const max = fam === 'large' ? 8 : 4;
    t.scuole.slice(0, max).forEach((s) => { const r = destra.addStack(); r.layoutHorizontally(); testo(r, s.nome, 12, '#ffffff'); r.addSpacer(); testo(r, String(s.n), 12, '#f6b422', true); destra.addSpacer(2); });
    destra.addSpacer();
    testo(destra, `${t.min} minorenni · ${t.senzaMod} senza modulo`, 10, '#b9b0f5');
  }
  return w;
}

async function main() {
  if (config.runsInApp && args.queryParameters && args.queryParameters.reset) await credenziali(true);
  let w;
  try { w = disegna(calcola(await carica())); } catch (e) { w = disegna(null, String(e.message || e)); }
  if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
  Script.complete();
}
await main();
