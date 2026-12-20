'use strict';
/* Snow Day — funzioni condivise (configurazione, Firestore REST, login Firebase).
   Cartella autonoma: non dipende dal resto del sito, così può stare anche su snowday.listamirai.com. */
const SD = (() => {
  const ROOT = new URL('.', document.currentScript.src).href;
  let cfgP;
  const config = () => (cfgP ||= fetch(ROOT + 'config.json', { cache: 'no-cache' }).then((r) => r.json()));
  const COL = 'snowday_bookings';

  /* valori Firestore (stringhe, numeri, booleani, liste di oggetti) */
  const enc = (v) => {
    if (typeof v === 'string') return { stringValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return { integerValue: String(Math.round(v)) };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(enc) } };
    return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } };
  };
  const dec = (v) => {
    if ('stringValue' in v) return v.stringValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(dec);
    if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields || {}).map(([k, x]) => [k, dec(x)]));
    return null;
  };
  const fields = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, enc(v)]));
  const fromDoc = (d) => ({ id: d.name.split('/').pop(), createTime: d.createTime, ...Object.fromEntries(Object.entries(d.fields || {}).map(([k, v]) => [k, dec(v)])) });

  async function call(url, { method = 'GET', body, token, form } = {}) {
    const res = await fetch(url, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: form || (body === undefined ? undefined : JSON.stringify(body)),
    });
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) { const e = new Error((data && data.error && data.error.message) || 'Errore ' + res.status); e.status = res.status; throw e; }
    return data;
  }
  const docsRoot = (c) => `projects/${c.firebase.projectId}/databases/(default)/documents`;
  const base = (c, col) => `https://firestore.googleapis.com/v1/${docsRoot(c)}/${col}`;

  // una "collezione" con le operazioni base
  const coll = (col) => ({
    async get(c, id, token) {
      try { return fromDoc(await call(`${base(c, col)}/${encodeURIComponent(id)}?key=${c.firebase.apiKey}`, { token })); }
      catch (e) { if (e.status === 404 || e.status === 403) return null; throw e; }
    },
    create: async (c, data, { id, token } = {}) => fromDoc(await call(`${base(c, col)}?key=${c.firebase.apiKey}${id ? '&documentId=' + encodeURIComponent(id) : ''}`, { method: 'POST', body: { fields: fields(data) }, token })),
    update: (c, id, data, token) => call(`${base(c, col)}/${encodeURIComponent(id)}?${Object.keys(data).map((k) => 'updateMask.fieldPaths=' + k).join('&')}&key=${c.firebase.apiKey}`, { method: 'PATCH', body: { fields: fields(data) }, token }),
    remove: (c, id, token) => call(`${base(c, col)}/${encodeURIComponent(id)}?key=${c.firebase.apiKey}`, { method: 'DELETE', token }),
    async list(c, token) {
      let out = [], page = '';
      do {
        const d = await call(`${base(c, col)}?pageSize=300&key=${c.firebase.apiKey}${page}`, { token });
        out = out.concat((d.documents || []).map(fromDoc));
        page = d.nextPageToken ? '&pageToken=' + encodeURIComponent(d.nextPageToken) : '';
      } while (page);
      return out;
    },
  });
  const db = coll(COL), links = coll('snowday_links'), schools = coll('snowday_schools'), access = coll('snowday_access');

  // elenco filtrato (per i rappresentanti delle scuole: vedono solo i documenti della propria scuola)
  async function where(c, col, field, op, value, token) {
    const rs = await call(`https://firestore.googleapis.com/v1/${docsRoot(c)}:runQuery?key=${c.firebase.apiKey}`, { method: 'POST', token,
      body: { structuredQuery: { from: [{ collectionId: col }], where: { fieldFilter: { field: { fieldPath: field }, op, value: enc(value) } } } } });
    return (rs || []).filter((r) => r.document).map((r) => fromDoc(r.document));
  }
  // account di accesso per un rappresentante (email + password) e invio del link per reimpostare la password
  const createUser = (c, email, password) => call(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${c.firebase.apiKey}`, { method: 'POST', body: { email, password, returnSecureToken: false } });
  const sendReset = (c, email) => call(`https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${c.firebase.apiKey}`, { method: 'POST', body: { requestType: 'PASSWORD_RESET', email } });

  // prenotazione + conteggio dei posti del link in un'unica operazione (o entrambe o nessuna)
  const book = (c, doc) => call(`https://firestore.googleapis.com/v1/${docsRoot(c)}:commit?key=${c.firebase.apiKey}`, {
    method: 'POST',
    body: { writes: [
      { update: { name: `${docsRoot(c)}/${COL}/${doc.ref}`, fields: fields(doc) }, currentDocument: { exists: false } },
      { transform: { document: `${docsRoot(c)}/snowday_links/${doc.link}`, fieldTransforms: [{ fieldPath: 'used', increment: { integerValue: String(doc.count) } }] } },
    ] },
  });

  const signIn = (c, email, password) => call(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${c.firebase.apiKey}`, { method: 'POST', body: { email, password, returnSecureToken: true } });
  async function refreshToken(c, refresh) {
    const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${c.firebase.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(refresh) });
    const d = await res.json().catch(() => null);
    if (!res.ok || !d) throw Object.assign(new Error('refresh'), { status: 401 });
    return d;
  }

  const euro = (n) => n.toLocaleString('it-IT') + ' €';
  const dateIT = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long' });
  return { ROOT, config, db, links, schools, access, where, createUser, sendReset, COL, book, signIn, refreshToken, euro, dateIT };
})();
