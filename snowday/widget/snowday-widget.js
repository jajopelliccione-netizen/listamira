// SnowDay · widget live per Scriptable (iPhone)
// Mostra persone prenotate, incassato e scuole. Si aggiorna da solo.
const SITE = '__SITE__';
// Facoltativo: nome di un Comando Rapido che apre la web app (vedi istruzioni). Vuoto = apre il pannello nel browser.
const COMANDO = '';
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
  return { cfg, bookings: bookings.filter((b) => Array.isArray(b.people)), schools, master: ok };
}

function calcola({ cfg, bookings, schools, master }) {
  const price = {}; cfg.event.packages.forEach((p) => (price[p.id] = p.price));
  const t = { persone: 0, pren: bookings.length, min: 0, pagati: 0, senzaMod: 0, tot: 0, inc: 0, oggi: 0, pk: {}, ultime: [] };
  const per = {};
  if (master) Object.keys(schools).forEach((id) => (per[id] = { nome: schools[id], n: 0 }));
  const oggi = new Date().toDateString();
  for (const b of bookings) {
    const sid = b.school || 'mirai';
    const s = (per[sid] = per[sid] || { nome: schools[sid] || (sid === 'esterni' ? 'Esterni' : sid), n: 0 });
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
  const ult = (x) => (String(x.nome).toLowerCase() === 'esterni' ? 1 : 0); // "Esterni" sempre per ultimo
  t.scuole = Object.values(per).sort((a, c) => ult(a) - ult(c) || c.n - a.n);
  return t;
}

const eur = (n) => Math.round(n).toLocaleString('it-IT') + ' €';
const ORO = '#ffc83d', VERDE = '#3ddc97', ROSA = '#ff6b8b', DIM = '#7f78bd', MUT = '#aaa3e6', BIANCO = '#ffffff';
const COL_PK = { A: '#7aa2ff', B: '#b794f6', C: '#ffc83d' };
const rounded = (n) => Font.boldRoundedSystemFont(n);
function testo(w, s, size, colore, stile, align) {
  const x = w.addText(String(s));
  x.font = stile === 'num' ? rounded(size) : stile === 'b' ? Font.semiboldSystemFont(size) : stile === 'l' ? Font.lightSystemFont(size) : Font.systemFont(size);
  x.textColor = new Color(colore || BIANCO); x.lineLimit = 1; x.minimumScaleFactor = 0.6;
  if (align === 'r') x.rightAlignText(); else if (align === 'c') x.centerAlignText();
  return x;
}
function disegnaBarra(segm, largh, alt) { // segm: [{f, c}] frazioni colorate su fondo tenue
  const dc = new DrawContext(); dc.size = new Size(largh * 3, alt * 3); dc.opaque = false; dc.respectScreenScale = false;
  const R = alt * 1.5, Wd = largh * 3, H = alt * 3;
  dc.setFillColor(new Color('#ffffff', 0.1)); const bg = new Path(); bg.addRoundedRect(new Rect(0, 0, Wd, H), R, R); dc.addPath(bg); dc.fillPath();
  let x = 0; const tot = segm.reduce((a, b) => a + b.f, 0) || 1;
  segm.forEach((sg, i) => { const wd = Wd * Math.max(0, sg.f); if (wd <= 0) return; dc.setFillColor(new Color(sg.c)); const pth = new Path(); pth.addRoundedRect(new Rect(x, 0, Math.max(H, wd), H), R, R); dc.addPath(pth); dc.fillPath(); x += wd; });
  return dc.getImage();
}
function barra(w, segm, largh, alt) { const im = w.addImage(disegnaBarra(segm, largh, alt)); im.imageSize = new Size(largh, alt); return im; }
function linea(w, largh) { const d = w.addStack(); d.size = new Size(largh, 1); d.backgroundColor = new Color('#ffffff', 0.09); }
function etichetta(w, s) { testo(w, s.toUpperCase(), 10, DIM, 'b'); }
function statistica(w, valore, nome, colore) { const c = w.addStack(); c.layoutVertically(); testo(c, valore, 30, colore, 'num'); testo(c, nome, 11, MUT); return c; }
function riga(w, nome, n, max, largh) {
  const r = w.addStack(); r.layoutHorizontally(); r.centerAlignContent();
  testo(r, nome, 13, BIANCO); r.addSpacer(); testo(r, n, 13, n ? ORO : DIM, 'num');
  w.addSpacer(3); barra(w, [{ f: max ? n / max : 0, c: ORO }], largh, 4); w.addSpacer(8);
}
function breve(n) { // nome scuola più corto: toglie Liceo, ITIS, IISS...
  const x = String(n || '').replace(/^(Liceo|ITIS|IISS|IIS|ITC|IPSIA|Istituto|Scientifico|Classico|Statale|Tecnico|Professionale)\s+/i, '').replace(/^(Liceo|ITIS|IISS|IIS)\s+/i, '').trim();
  return (x || n || '').replace(/^./, (c) => c.toUpperCase());
}
function fa(iso) { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 60 ? m + ' min fa' : m < 1440 ? Math.round(m / 60) + ' h fa' : Math.round(m / 1440) + ' g fa'; }

function anello(perc, dim) { // anello di avanzamento con la percentuale al centro
  const S = dim * 3, dc = new DrawContext(); dc.size = new Size(S, S); dc.opaque = false; dc.respectScreenScale = false;
  const cx = S / 2, cy = S / 2, lw = S * 0.13, r = S / 2 - lw / 2 - 2;
  const arco = (da, a, col) => {
    const p = new Path(); const n = 90;
    for (let i = 0; i <= n; i++) { const ang = da + (a - da) * i / n; const pt = new Point(cx + r * Math.cos(ang), cy + r * Math.sin(ang)); if (i === 0) p.move(pt); else p.addLine(pt); }
    dc.setStrokeColor(col); dc.setLineWidth(lw); dc.addPath(p); dc.strokePath();
  };
  arco(0, Math.PI * 2, new Color('#ffffff', 0.12));
  const f = Math.max(0, Math.min(1, perc));
  if (f > 0) arco(-Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f, new Color(VERDE));
  dc.setFont(Font.boldRoundedSystemFont(S * 0.24)); dc.setTextColor(new Color(BIANCO)); dc.setTextAlignedCenter();
  dc.drawTextInRect(Math.round(f * 100) + '%', new Rect(0, cy - S * 0.15, S, S * 0.3));
  return dc.getImage();
}
function scheda(parent, w, h, raggio) { const c = parent.addStack(); c.size = new Size(w, h); c.backgroundColor = new Color('#ffffff', 0.07); c.cornerRadius = raggio || 18; return c; }
function tessera(parent, tw, th, valore, nome, colore) {
  const c = scheda(parent, tw, th, 16); c.layoutHorizontally(); c.centerAlignContent(); c.setPadding(0, 12, 0, 8);
  const p = c.addStack(); p.size = new Size(4, Math.round(th * 0.52)); p.backgroundColor = new Color(colore); p.cornerRadius = 2;
  c.addSpacer(10);
  const v = c.addStack(); v.layoutVertically();
  testo(v, valore, 22, BIANCO, 'num'); testo(v, nome, 11, MUT);
  c.addSpacer();
  return c;
}
function rigaScuola(parent, nome, n, max, larghezzaTot) {
  const r = parent.addStack(); r.layoutHorizontally(); r.centerAlignContent(); r.size = new Size(larghezzaTot, 17);
  const nm = r.addStack(); nm.size = new Size(Math.round(larghezzaTot * 0.4), 0); testo(nm, nome, 12, BIANCO);
  r.addSpacer(6);
  const bw = Math.round(larghezzaTot * 0.4); barra(r, [{ f: max ? n / max : 0, c: ORO }], bw, 5);
  r.addSpacer();
  testo(r, n, 13, n ? ORO : DIM, 'num', 'r');
}

function disegna(t, errore) {
  const w = new ListWidget();
  const g = new LinearGradient(); g.colors = [new Color('#07061a'), new Color('#100c36'), new Color('#1b1457')]; g.locations = [0, 0.55, 1]; g.startPoint = new Point(0.2, 0); g.endPoint = new Point(0.8, 1);
  w.backgroundGradient = g; w.setPadding(14, 14, 14, 14);
  w.url = COMANDO ? 'shortcuts://run-shortcut?name=' + encodeURIComponent(COMANDO) : SITE + '/admin/';
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  const fam = config.widgetFamily || 'large';
  if (errore) { testo(w, '❄ SnowDay', 14, ORO, 'b'); w.addSpacer(6); const e = w.addText(errore); e.font = Font.systemFont(12); e.textColor = new Color('#ffb4c0'); return w; }
  const pct = t.tot ? t.inc / t.tot : 0, da = t.persone - t.pagati, magg = t.persone - t.min;
  const df = new DateFormatter(); df.dateFormat = 'HH:mm';
  const W = fam === 'small' ? 134 : Math.round(Device.screenSize().width * 0.87 - 28);

  if (fam === 'small') { // quadrato piccolo: solo le scuole
    w.setPadding(12, 12, 8, 12);
    const hd = w.addStack(); hd.layoutHorizontally(); hd.centerAlignContent(); hd.size = new Size(W - 8, 14);
    etichetta(hd, 'Scuole'); hd.addSpacer(); testo(hd, t.persone, 11, ORO, 'num');
    w.addSpacer(5);
    const MAXR = 7, tutte = t.scuole, vis = tutte.length > MAXR ? tutte.slice(0, MAXR - 1) : tutte;
    vis.forEach((s2) => {
      const r = w.addStack(); r.layoutHorizontally(); r.centerAlignContent(); r.size = new Size(W - 8, 17);
      const nm = r.addStack(); nm.size = new Size(W - 8 - 30, 0); testo(nm, breve(s2.nome), 11.5, BIANCO);
      r.addSpacer(); testo(r, s2.n, 12.5, s2.n ? ORO : DIM, 'num', 'r');
    });
    if (tutte.length > MAXR) { const resto = tutte.slice(MAXR - 1); testo(w, `+ ${resto.length} altre · ${resto.reduce((a2, x) => a2 + x.n, 0)}`, 10.5, DIM); }
    return w;
  }

  const top = w.addStack(); top.layoutHorizontally(); top.centerAlignContent(); top.size = new Size(W, 16);
  testo(top, '❄  SnowDay', 13, ORO, 'b'); top.addSpacer(); testo(top, df.string(new Date()), 11, DIM);
  w.addSpacer(8);

  const maxS = Math.max(1, ...t.scuole.map((s) => s.n));

  if (fam === 'medium') {
    const sx = w.addStack(); sx.layoutHorizontally();
    const lw = Math.round(W * 0.46);
    const L = scheda(sx, lw, 0, 20); L.layoutVertically(); L.setPadding(10, 14, 10, 12);
    etichetta(L, 'Prenotati'); L.addSpacer(2);
    testo(L, t.persone, 44, BIANCO, 'num'); L.addSpacer();
    testo(L, `${eur(t.inc)} incassati`, 11, VERDE, 'b');
    sx.addSpacer(8);
    const R = scheda(sx, W - lw - 8, 0, 20); R.layoutVertically(); R.setPadding(10, 12, 10, 12);
    etichetta(R, 'Scuole'); R.addSpacer(6);
    t.scuole.slice(0, 4).forEach((s) => { rigaScuola(R, s.nome, s.n, maxS, W - lw - 8 - 24); R.addSpacer(3); });
    R.addSpacer();
    return w;
  }

  // GRANDE: tante schede ordinate
  const hero = scheda(w, W, 82, 22); hero.layoutHorizontally(); hero.centerAlignContent(); hero.setPadding(0, 16, 0, 14);
  const hl = hero.addStack(); hl.layoutVertically();
  etichetta(hl, 'Persone prenotate'); hl.addSpacer(1);
  testo(hl, t.persone, 40, BIANCO, 'num'); hl.addSpacer(1);
  testo(hl, `${eur(t.inc)} su ${eur(t.tot)}`, 11, VERDE, 'b');
  hero.addSpacer();
  const im = hero.addImage(anello(pct, 62)); im.imageSize = new Size(62, 62);
  w.addSpacer(8);

  const tw = Math.round((W - 8) / 2), th = 46;
  const g1 = w.addStack(); g1.layoutHorizontally();
  tessera(g1, tw, th, magg, 'maggiorenni', '#7aa2ff'); g1.addSpacer(8); tessera(g1, tw, th, t.min, 'minorenni', ORO);
  w.addSpacer(8);
  const g2 = w.addStack(); g2.layoutHorizontally();
  tessera(g2, tw, th, da, 'da pagare', da ? ROSA : VERDE); g2.addSpacer(8); tessera(g2, tw, th, t.senzaMod, 'senza modulo', t.senzaMod ? ROSA : VERDE);
  w.addSpacer(8);

  const hw = Math.round((W - 8) / 2);
  const row2 = w.addStack(); row2.layoutHorizontally();
  const cp = scheda(row2, hw, 0, 20); cp.layoutVertically(); cp.setPadding(10, 14, 10, 12);
  etichetta(cp, 'Pacchetti'); cp.addSpacer(6);
  const pk = Object.keys(t.pk).sort(), tp = pk.reduce((x, k) => x + t.pk[k], 0) || 1;
  pk.forEach((k) => {
    const r = cp.addStack(); r.layoutHorizontally(); r.centerAlignContent();
    const d = r.addStack(); d.size = new Size(8, 8); d.cornerRadius = 4; d.backgroundColor = new Color(COL_PK[k] || MUT); r.addSpacer(7);
    testo(r, 'Pacchetto ' + k, 12, BIANCO); r.addSpacer(); testo(r, t.pk[k], 14, COL_PK[k] || MUT, 'num', 'r');
    cp.addSpacer(3);
  });
  cp.addSpacer();
  row2.addSpacer(8);
  const cu = scheda(row2, hw, 0, 20); cu.layoutVertically(); cu.setPadding(10, 12, 10, 14);
  etichetta(cu, 'Ultime'); cu.addSpacer(6);
  (t.ultime.length ? t.ultime.slice(0, 3) : []).forEach((u) => {
    const r = cu.addStack(); r.layoutHorizontally(); r.centerAlignContent();
    const nm = r.addStack(); nm.size = new Size(Math.round(hw * 0.5), 0); testo(nm, u.nome, 11.5, BIANCO);
    r.addSpacer(); testo(r, u.quando ? fa(u.quando).replace(' fa', '') : '', 10.5, DIM, 'b', 'r');
    cu.addSpacer(4);
  });
  cu.addSpacer();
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
