'use strict';
(async () => {
  const $ = (s, r = document) => r.querySelector(s);
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => e.append(c));
    return e;
  };
  const cfg = await SD.config();
  const ev = cfg.event, PK = Object.fromEntries(ev.packages.map((p) => [p.id, p]));
  /* ---- link di prenotazione: senza un link valido con posti liberi si vedono solo le informazioni ---- */
  const token = (new URLSearchParams(location.search).get('l') || '').trim();
  let link = null, why = 'nolink';
  if (token && /^[A-Za-z0-9]{12,64}$/.test(token)) {
    try { link = await SD.links.get(cfg, token); } catch { link = null; }
    why = !link ? 'invalid' : !link.active ? 'invalid' : link.used >= link.max ? 'full' : 'ok';
  } else if (token) why = 'invalid';
  /* scuola: dal link, oppure dall'indirizzo (es. snowday.astraevents.net/gullaci) */
  const seg = ev.pathLinks ? (location.pathname.split('/').filter(Boolean)[0] || '').toLowerCase() : '';
  const slugOk = /^[a-z0-9-]{2,40}$/.test(seg) && !['admin', 'scuola', 'snowday', 'index', 'widget'].includes(seg);
  let schoolId = (link && link.school) || (slugOk ? seg : 'mirai');
  let school = null;
  const esterni = schoolId === 'esterni'; // link per esterni: pagina Astra, prenotazioni visibili solo nel pannello Astra
  if (schoolId !== 'mirai' && !esterni) {
    try { school = await SD.schools.get(cfg, schoolId); } catch { school = null; }
    if (!school && !link && slugOk) { try { const f = await SD.where(cfg, 'snowday_schools', 'slug', 'EQUAL', seg); if (f[0]) { school = f[0]; schoolId = f[0].id; } } catch { school = null; } } // indirizzo diverso dal codice interno
  }
  const isMirai = !esterni && (schoolId === 'mirai' || !school);
  const custom = !!(school && school.page === true && !isMirai); // pagina personalizzata: solo per le scuole che l'hanno attivata
  /* sul sito di Astra Events (defaultBrand = astra) la home generale è solo Astra; ogni scuola ha la sua pagina */
  const neutral = ev.defaultBrand === 'astra' && !custom && !(schoolId === 'mirai' && (link || (slugOk && seg === 'mirai')));
  const showMirai = isMirai && !neutral;
  const pre = []; // immagini da caricare prima di mostrare la pagina (niente "scatti")
  if (custom) { // grafica dedicata alla scuola (img/title-<indirizzo>.webp), se esiste
    const ti = document.querySelector('.title img'), sn0 = document.querySelector('#school-name'), pic = new Image(), file = 'img/title-' + (school.slug || schoolId) + '.webp';
    pre.push(new Promise((res) => { pic.onload = () => { ti.src = file; if (sn0) { sn0.hidden = true; sn0.dataset.off = '1'; } (ti.decode ? ti.decode() : Promise.resolve()).catch(() => {}).then(res); }; pic.onerror = res; setTimeout(res, 2500); pic.src = file; }));
  }
  if (neutral) { const ti = document.querySelector('.title img'); if (ti) { ti.src = 'img/title-home.webp'; pre.push((ti.decode ? ti.decode() : Promise.resolve()).catch(() => {})); } const kk = document.querySelector('.kicker'); if (kk) kk.hidden = true; }
  const SC = isMirai ? { name: ev.school, phone: ev.contactPhone, phoneIntl: ev.contactPhoneIntl, instagram: ev.contactInstagram, handle: ev.contactInstagramHandle }
    : esterni ? { name: '', phone: ev.contactPhone, phoneIntl: ev.contactPhoneIntl, instagram: ev.contactInstagram, handle: ev.contactInstagramHandle }
    : { name: school.name, phone: school.phone || '', phoneIntl: school.phoneIntl || '', instagram: '', handle: '' }; // le scuole: mai il numero di Astra o Mirai
  const remaining = link && why === 'ok' ? link.max - link.used : 0;
  const locked = why !== 'ok';
  const MAX = Math.max(1, Math.min(ev.maxPeople, remaining || ev.maxPeople));

  /* ---- testi dall'evento ---- */
  $('#ev-date').textContent = SD.dateIT(ev.date);
  $('#venue-d').textContent = SD.dateIT(ev.date).toUpperCase();
  document.querySelectorAll('[data-ev="deadline"]').forEach((n) => (n.textContent = SD.dateIT(ev.deadline)));
  document.querySelectorAll('[data-ev="minAge"]').forEach((n) => (n.textContent = ev.minAge));
  $('#c-pay-t').textContent = `Ho capito che si paga in contanti e che soldi e modulo di adesione firmato vanno consegnati entro il ${SD.dateIT(ev.deadline)}, fino a esaurimento dei posti.`;
  $('#foot-contact').append('Domande? ', h('a', { href: 'mailto:' + ev.contactEmail }, ev.contactEmail), ...(isMirai ? [' · ', h('a', { href: SC.instagram, rel: 'noopener' }, SC.handle)] : []));
  /* contatti dell'avviso "posti in esaurimento" e marchio della scuola */
  const gt = $('#gate-tel'); gt.textContent = SC.phone; gt.href = 'tel:+' + SC.phoneIntl;
  const gi = $('#gate-ig'); gi.textContent = SC.handle; gi.href = SC.instagram; $('#gate-ig2').href = SC.instagram; $('#gate-wa').href = 'https://wa.me/' + SC.phoneIntl;
  /* home generale di Astra (nessun link, nessuna scuola): invito a scriverci */
  if (neutral && !link) {
    const g = $('#gate'), t = g.querySelector('h3'); if (t) t.textContent = 'Vuoi portare lo Snow Day nella tua scuola?';
    $('#gate-tel').closest('p').replaceChildren('Sei rappresentante di istituto, ne conosci uno o vuoi partecipare come esterno? Scrivici al ', h('b', {}, h('a', { href: 'tel:+' + SC.phoneIntl }, SC.phone)), h('br'), 'oppure su Instagram a ', h('b', {}, h('a', { href: SC.instagram, target: '_blank', rel: 'noopener' }, SC.handle)));
  }
  /* titolo della scheda e icona: SnowDay · nome della scuola (l'icona di Mirai resta solo su Mirai) */
  if (!isMirai && !esterni) document.title = 'SnowDay · ' + SC.name; else if (neutral || esterni) document.title = 'SnowDay · Astra Events';
  if (ev.favicon && !showMirai) { const lk = document.querySelector('link[rel=icon]'); if (lk) lk.href = ev.favicon; }
  /* le scuole: solo numeri di telefono (anche più di uno), niente Instagram */
  if (!isMirai && !esterni) {
    const intl = (t) => { const d = String(t).replace(/\D/g, ''); return d.startsWith('39') && d.length > 10 ? d : '39' + d; };
    const parse = (t) => { const str = String(t), m = str.match(/\+?\d[\d\s.\-]{6,}\d/); const num = (m ? m[0] : str).replace(/\s+/g, ' ').trim(); const label = m ? (str.slice(0, m.index) + ' ' + str.slice(m.index + m[0].length)).replace(/[,;:–\-\s]+$/g, '').replace(/^[,;:–\-\s]+/g, '').trim() : ''; return { label, num, intl: intl(num) }; };
    const raw = Array.isArray(school.phones) && school.phones.length ? school.phones.flatMap((x) => String(x).split(/[;\n]|,(?=\s*[A-Za-zÀ-ÿ+\d])/)).map((x) => x.trim()).filter(Boolean) : [];
    const list = (raw.length ? raw.map(parse) : school.phone ? [{ label: '', num: school.phone, intl: school.phoneIntl || intl(school.phone) }] : []).filter((x) => x.num); // senza numeri della scuola, niente numeri di Astra/Mirai
    const gp = $('#gate-tel').closest('p'), gb = document.querySelector('#gate .gate-btns');
    if (!list.length) { gp.replaceChildren('Se vuoi partecipare scrivi ai rappresentanti di istituto.'); gb.replaceChildren(); } else {
    gp.replaceChildren('Per prenotare scrivi o chiama:', ...list.map((x) => h('div', { style: 'margin-top:6px' }, x.label ? x.label + ' · ' : '', h('b', {}, h('a', { href: 'tel:+' + x.intl }, x.num)))));
    gb.replaceChildren(...list.map((x, i) => h('a', { class: 'btn ' + (i ? 'btn-line' : 'btn-gold'), href: 'https://wa.me/' + x.intl, target: '_blank', rel: 'noopener' }, list.length > 1 ? 'WhatsApp · ' + (x.label || x.num) : 'Scrivici su WhatsApp'))); }
  }
  if (!showMirai) { const lm = $('#lg-mirai'); if (lm) lm.hidden = true; $('#foot-mirai').hidden = true; $('#foot-logo').src = 'img/astra.png'; $('#foot-logo').style.cssText = 'width:auto;height:34px'; }
  if (neutral || !SC.name) { $('#school-name').hidden = true; $('#foot-collab').hidden = true; }
  $('#foot-school').textContent = SC.name;
  if (SC.name) { const sn = $('#school-name'); sn.textContent = SC.name.toUpperCase();
    const fit = () => { const w = sn.parentElement.getBoundingClientRect().width; sn.style.fontSize = w * 0.06 + 'px'; let fs = w * 0.06; while (sn.scrollWidth > w * 0.56 && fs > 8) { fs -= 0.5; sn.style.fontSize = fs + 'px'; } };
    fit(); addEventListener('resize', fit); if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); }

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Math.round((new Date(ev.date + 'T00:00:00') - today) / 864e5);
  if (days >= 0) { const c = $('#count'); c.hidden = false; c.innerHTML = days === 0 ? '<b>È oggi!</b>' : days === 1 ? '<b>Domani!</b>' : `Mancano <b>${days}</b> giorni`; }

  /* ---- pacchetti ---- */
  const grid = $('#pk-grid');
  ev.packages.forEach((p) => grid.append(
    h('article', { class: 'pk' + (p.best ? ' best' : '') },
      p.best ? h('span', { class: 'pk-tag' }, 'Più completo') : '',
      h('span', { class: 'pk-letter' }, 'Pacchetto ' + p.id),
      h('h3', {}, p.name),
      h('p', { class: 'pk-for' }, p.for),
      h('div', { class: 'pk-price' }, String(p.price), h('small', {}, '€ a persona')),
      h('ul', {}, p.items.map((t) => h('li', {}, t))),
      h('button', { class: 'btn ' + (p.best ? 'btn-gold' : 'btn-ghost'), type: 'button', onclick: () => { people[0].pacchetto = p.id; render(); $('#prenota').scrollIntoView(); } }, 'Scegli il pacchetto ' + p.id),
    )));

  /* ---- stato del modulo ---- */
  const blank = () => ({ nome: '', cognome: '', telefono: '', nascita: '', fascia: '', pacchetto: '' });
  // età il giorno dell'evento, da una data AAAA-MM-GG
  const ageOn = (iso) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return null;
    const [y, mo, d] = [+m[1], +m[2], +m[3]]; if (y < 1930 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const [ey, em, ed] = ev.date.split('-').map(Number);
    return ey - y - (em < mo || (em === mo && ed < d) ? 1 : 0);
  };
  const fasciaOf = (iso) => { const a = ageOn(iso); return a === null || a < ev.minAge ? '' : a >= 18 ? 'maggiorenne' : 'minorenne'; };
  const ageNote = (iso) => { const a = ageOn(iso); if (a === null) return ''; if (a < 0) return 'Data non valida'; if (a < ev.minAge) return `Servono almeno ${ev.minAge} anni il giorno dell’evento`; return a >= 18 ? 'Maggiorenne · documenti per maggiorenni' : 'Minorenne · firmano i genitori'; };
  const FASCE = [['maggiorenne'], ['minorenne']];
  let mode = 'solo', people = [blank()], errs = {}, sent = false;
  const peopleBox = $('#people');

  const phoneOk = (v) => /^\+?\d{8,15}$/.test(v.replace(/[\s.\-()]/g, ''));
  const clean = (s) => s.replace(/\s+/g, ' ').trim();

  function field(i, key, label, type, ph, ac) {
    const e = errs[i + key];
    return h('div', { class: 'f' + (e ? ' bad' : '') },
      h('label', { for: `p${i}${key}` }, label),
      h('input', { id: `p${i}${key}`, type, value: people[i][key], placeholder: ph, autocomplete: ac, maxlength: key === 'telefono' ? 20 : 40, inputmode: key === 'telefono' ? 'tel' : false, 'data-i': i, 'data-k': key, 'aria-invalid': e ? 'true' : 'false' }),
      h('div', { class: 'e' }, e || ''),
    );
  }

  function render() {
    const focus = document.activeElement && document.activeElement.id;
    peopleBox.replaceChildren(...people.map((p, i) => {
      const e = errs[i + 'pacchetto'];
      return h('section', { class: 'person', 'aria-label': 'Partecipante ' + (i + 1) },
        h('div', { class: 'person-h' },
          h('h3', {}, h('span', { class: 'n' }, String(i + 1)), mode === 'solo' ? 'I tuoi dati' : i === 0 ? 'Partecipante 1 (tu)' : 'Partecipante ' + (i + 1)),
          mode === 'gruppo' && people.length > 1 ? h('button', { type: 'button', class: 'rm', 'data-rm': i }, 'Rimuovi') : ''),
        h('div', { class: 'row' },
          field(i, 'nome', 'Nome', 'text', 'Mario', i === 0 ? 'given-name' : 'off'),
          field(i, 'cognome', 'Cognome', 'text', 'Rossi', i === 0 ? 'family-name' : 'off'),
          field(i, 'telefono', 'Numero di telefono', 'tel', '333 1234567', i === 0 ? 'tel' : 'off'),
          h('div', { class: 'f' + (errs[i + 'nascita'] ? ' bad' : '') },
            h('label', { for: `p${i}nascita` }, 'Data di nascita'),
            h('input', { id: `p${i}nascita`, type: 'date', value: p.nascita, min: '1930-01-01', max: (() => { const d = new Date(ev.date + 'T12:00:00'); d.setFullYear(d.getFullYear() - (ev.minAge || 14)); return d.toISOString().slice(0, 10); })(), 'data-i': i, 'data-k': 'nascita', autocomplete: i === 0 ? 'bday' : 'off', 'aria-invalid': errs[i + 'nascita'] ? 'true' : 'false' }),
            h('div', { class: 'e' }, errs[i + 'nascita'] || ''),
            h('div', { class: 'agebadge' + (p.fascia ? ' ok' : ''), id: 'ab' + i }, ageNote(p.nascita))),
          h('div', { class: 'f full' + (e ? ' bad' : '') },
            h('span', { class: 'lab' }, 'Pacchetto'),
            h('div', { class: 'pkg', role: 'radiogroup', 'aria-label': 'Pacchetto del partecipante ' + (i + 1) },
              ev.packages.map((k) => h('label', {},
                h('input', { type: 'radio', name: 'pk' + i, value: k.id, checked: p.pacchetto === k.id, 'data-i': i, 'data-k': 'pacchetto' }),
                h('span', { class: 'opt' }, h('i', {}, 'PACCHETTO ' + k.id), h('b', {}, k.price + ' €'), h('span', {}, k.name)))),
            ),
            h('div', { class: 'pkcap', id: 'pc' + i }, PK[p.pacchetto] ? `${PK[p.pacchetto].name} · ${PK[p.pacchetto].for}` : 'Tocca il pacchetto che vuoi'),
            h('div', { class: 'e' }, e || ''))));
    }));
    $('#group-tools').hidden = mode !== 'gruppo';
    $('#same').hidden = people.length < 2;
    $('#add').disabled = people.length >= MAX;
    const lim = $('#limit'); lim.hidden = people.length < MAX; lim.textContent = `Massimo ${MAX} persone per prenotazione: per altre persone fai una seconda prenotazione.`;
    document.querySelectorAll('.mode-btn').forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === mode));
    totals(); renderDocs();
    if (focus) { const f = document.getElementById(focus); if (f) { f.focus(); try { const l = f.value.length; f.setSelectionRange(l, l); } catch { /* radio */ } } }
  }

  function totals() {
    const by = {}; let sum = 0;
    people.forEach((p) => { if (PK[p.pacchetto]) { by[p.pacchetto] = (by[p.pacchetto] || 0) + 1; sum += PK[p.pacchetto].price; } });
    $('#total-lines').replaceChildren(...Object.keys(by).sort().map((id) => h('div', {}, h('span', {}, `${by[id]} × Pacchetto ${id} · ${PK[id].name}`), h('span', {}, SD.euro(by[id] * PK[id].price)))));
    $('#total').textContent = SD.euro(sum);
    return sum;
  }

  /* ---- eventi ---- */
  peopleBox.addEventListener('input', (e) => {
    const t = e.target, i = +t.dataset.i, k = t.dataset.k;
    if (k == null) return;
    people[i][k] = t.value;
    if (errs[i + k]) { delete errs[i + k]; const f = t.closest('.f'); f.classList.remove('bad'); t.setAttribute('aria-invalid', 'false'); }
    if (k === 'pacchetto') { totals(); const c = document.getElementById('pc' + i); if (c && PK[t.value]) c.textContent = `${PK[t.value].name} · ${PK[t.value].for}`; }
    if (k === 'nascita') { people[i].fascia = fasciaOf(t.value); const b = document.getElementById('ab' + i); if (b) { b.textContent = ageNote(t.value); b.classList.toggle('ok', !!people[i].fascia); } renderDocs(); }
  });
  peopleBox.addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { people.splice(+b.dataset.rm, 1); errs = {}; render(); } });
  document.querySelectorAll('.mode-btn').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.mode === mode) return;
    mode = b.dataset.mode; errs = {};
    if (mode === 'solo') people = people.slice(0, 1); else while (people.length < 2) people.push(blank());
    render();
  }));
  $('#add').addEventListener('click', () => { if (people.length < MAX) { people.push(blank()); render(); const last = people.length - 1; document.getElementById(`p${last}nome`).focus(); } });
  $('#same').addEventListener('click', () => { const id = people[0].pacchetto; if (!id) { people[0] && (errs['0pacchetto'] = 'Scegli prima il pacchetto del primo partecipante'); render(); return; } people.forEach((p) => (p.pacchetto = id)); errs = {}; render(); });

  /* ---- documenti obbligatori ---- */
  const readDocs = new Set();
  const cats = () => [...new Set(people.map((p) => p.fascia).filter((f) => ev.documents[f]))].sort();
  const needed = () => cats().flatMap((c) => ev.documents[c].read.map((d) => ({ ...d, cat: c, key: `${c}-${d.id}` })));
  function renderDocs() {
    const box = $('#docs-list'), list = needed();
    if (!list.length) { box.replaceChildren(h('p', { class: 'small' }, 'Inserisci la data di nascita: qui compaiono i documenti da leggere.')); return; }
    box.replaceChildren(...cats().map((c) => h('div', { class: 'dgrp' },
      h('h4', {}, ev.documents[c].label),
      ev.documents[c].read.map((d) => { const key = `${c}-${d.id}`, ok = readDocs.has(key);
        return h('div', { class: 'doc' + (ok ? ' ok' : '') },
          h('span', { class: 'dico', 'aria-hidden': 'true' }, ok ? '✓' : 'DOC'),
          h('span', { class: 'dt' }, d.title, h('small', {}, ok ? 'Letto' : 'Da leggere')),
          h('button', { type: 'button', class: 'btn ' + (ok ? 'btn-line' : 'btn-violet-s'), onclick: () => openReader({ ...d, kind: ev.documents[c].label, key, gate: true }) }, ok ? 'Rileggi' : 'Leggi')); }))));
    const missing = list.filter((d) => !readDocs.has(d.key)).length;
    $('#docs').classList.toggle('complete', missing === 0);
    if (!missing) $('#docs').classList.remove('bad');
  }

  const rd = { el: $('#reader'), body: $('#rd-body'), ok: $('#rd-ok'), bar: $('#rd-bar'), cache: {}, cur: null, last: null };
  async function openReader(d) {
    rd.cur = d; rd.last = document.activeElement;
    $('#rd-title').textContent = d.title; $('#rd-kind').textContent = d.kind;
    const pdf = $('#rd-pdf'); pdf.href = d.pdf; pdf.setAttribute('download', '');
    rd.body.innerHTML = '<p class="small">Caricamento…</p>';
    rd.el.hidden = false; document.body.style.overflow = 'hidden';
    rd.ok.disabled = true; rd.ok.textContent = d.gate ? 'Scorri fino in fondo per continuare' : 'Chiudi';
    rd.bar.style.width = '0%';
    $('#rd-close').focus();
    try {
      rd.cache[d.file] ||= await fetch(SD.ROOT + d.file).then((r) => { if (!r.ok) throw new Error(); return r.text(); });
      if (rd.cur !== d) return;
      rd.body.innerHTML = '<article class="legal">' + rd.cache[d.file] + '</article>';
    } catch { rd.body.innerHTML = '<p class="alert err">Non riesco a caricare il documento. Controlla la connessione e riprova.</p>'; return; }
    rd.body.scrollTop = 0; readCheck();
  }
  function readCheck() {
    const b = rd.body, max = b.scrollHeight - b.clientHeight, p = max <= 0 ? 1 : b.scrollTop / max;
    rd.bar.style.width = Math.min(100, p * 100) + '%';
    if (!rd.cur) return;
    if (!rd.cur.gate) { rd.ok.disabled = false; return; }
    if (p >= 0.985 && b.querySelector('.legal')) { rd.ok.disabled = false; rd.ok.textContent = 'Ho letto e capito'; }
  }
  rd.body.addEventListener('scroll', readCheck, { passive: true });
  window.addEventListener('resize', readCheck);
  function closeReader() { rd.el.hidden = true; document.body.style.overflow = ''; rd.cur = null; if (rd.last) rd.last.focus(); }
  $('#rd-close').addEventListener('click', closeReader);
  rd.el.addEventListener('click', (e) => { if (e.target === rd.el) closeReader(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !rd.el.hidden) closeReader(); });
  rd.ok.addEventListener('click', () => { const d = rd.cur; if (d && d.gate) { readDocs.add(d.key); closeReader(); renderDocs(); } else closeReader(); });

  // elenco documenti nella sezione "Da sapere" (lettura libera + moduli da stampare)
  $('#docs-static').replaceChildren(...Object.entries(ev.documents).map(([c, g]) => h('div', { class: 'dgrp' },
    h('h4', {}, g.label),
    g.read.map((d) => h('div', { class: 'doc' }, h('span', { class: 'dico', 'aria-hidden': 'true' }, 'DOC'), h('span', { class: 'dt' }, d.title), h('button', { type: 'button', class: 'btn btn-line', onclick: () => openReader({ ...d, kind: g.label, key: `${c}-${d.id}`, gate: false }) }, 'Leggi'))),
    h('div', { class: 'doc sign' }, h('span', { class: 'dico', 'aria-hidden': 'true' }, 'PDF'), h('span', { class: 'dt' }, g.sign.title), h('a', { class: 'btn btn-violet-s', href: g.sign.pdf, target: '_blank', rel: 'noopener', download: '' }, 'Scarica PDF')))));

  /* ---- chiuso? ---- */
  const deadline = new Date(ev.deadline + 'T23:59:59');
  const closed = !ev.bookingsOpen || new Date() > deadline;
  function showGate(reason) {
    $('#form').hidden = true; $('#gate').hidden = false; $('#sticky').hidden = true;
    $('#gate-why').textContent = reason === 'full' ? 'Il link che hai usato ha già raggiunto il numero di posti disponibili.' : reason === 'invalid' ? 'Questo link non è valido o non è più attivo.' : '';
    $('#gate-why').hidden = !$('#gate-why').textContent;
  }
  if (!closed && locked) showGate(why);
  if (!closed && !locked) {
    const li = $('#linkinfo'); li.hidden = false;
    li.textContent = remaining === 1 ? 'Con questo link puoi prenotare ancora 1 posto.' : `Con questo link puoi prenotare ancora ${remaining} posti.`;
    if (remaining < 2) { document.querySelector('.mode').hidden = true; }
  }
  if (closed) {
    const c = $('#closed'); c.hidden = false;
    c.textContent = ev.bookingsOpen ? 'Le prenotazioni sono chiuse.' : 'Le prenotazioni non sono ancora aperte.';
    $('#form').hidden = true;
  }

  /* ---- invio ---- */
  const REFCH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newRef = () => 'SD-' + [...crypto.getRandomValues(new Uint8Array(6))].map((b) => REFCH[b % REFCH.length]).join('');

  function validate() {
    errs = {};
    people.forEach((p, i) => {
      if (clean(p.nome).length < 2) errs[i + 'nome'] = 'Scrivi il nome';
      if (clean(p.cognome).length < 2) errs[i + 'cognome'] = 'Scrivi il cognome';
      if (!phoneOk(p.telefono)) errs[i + 'telefono'] = 'Numero non valido (solo cifre, es. 333 1234567)';
      const a = ageOn(p.nascita);
      if (a === null || a < 0) errs[i + 'nascita'] = 'Inserisci la data di nascita';
      else if (a < ev.minAge) errs[i + 'nascita'] = `Età minima: ${ev.minAge} anni (compiuti entro il giorno dell’evento)`;
      if (!PK[p.pacchetto]) errs[i + 'pacchetto'] = 'Scegli un pacchetto';
    });
    const bad = [];
    ['pay', 'priv'].forEach((k) => { const c = $('#c-' + k); const ok = c.checked; c.closest('.check').classList.toggle('bad', !ok); if (!ok) bad.push(k); });
    const missing = needed().filter((d) => !readDocs.has(d.key)).length;
    $('#docs').classList.toggle('bad', missing > 0);
    return { fields: Object.keys(errs).length, checks: bad.length, docs: missing };
  }

  $('#form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sent) return;
    const box = $('#form-err'); box.hidden = true;
    if ($('#hp').value) return; // trappola anti-bot
    const v = validate(); render();
    if (v.fields || v.checks || v.docs) {
      box.textContent = v.fields ? 'Controlla i campi evidenziati.' : v.docs ? 'Prima di inviare devi leggere tutti i documenti obbligatori (riquadro “Documenti da leggere”).' : 'Per inviare devi spuntare le conferme qui sopra.';
      box.hidden = false;
      const first = document.querySelector('.f.bad input, .f.bad .pkg input') || document.querySelector('#docs.bad') || document.querySelector('.check.bad input');
      if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const list = people.map((p) => ({ nome: clean(p.nome), cognome: clean(p.cognome), telefono: p.telefono.replace(/[\s.\-()]/g, ''), nascita: p.nascita, fascia: fasciaOf(p.nascita), pacchetto: p.pacchetto }));
    const totale = list.reduce((s, p) => s + PK[p.pacchetto].price, 0);
    const doc = { ref: newRef(), link: token, ...(isMirai ? {} : { school: schoolId }), people: list, count: list.length, totale, status: 'nuova', pagato: false, autorizzazione: false, note: '', docs: `v${ev.docsVersion}:` + needed().map((d) => d.key).sort().join(',') };
    const btn = $('#send'); btn.disabled = true; btn.textContent = 'Invio in corso…';
    try {
      await SD.book(cfg, doc);
      sent = true;
      showDone(doc);
    } catch (err) {
      if (err.status === 403 || err.status === 409 || err.status === 400) {
        // forse nel frattempo i posti del link sono finiti
        let l2 = null; try { l2 = await SD.links.get(cfg, token); } catch { /* */ }
        if (!l2 || !l2.active || l2.used + doc.count > l2.max) { showGate(!l2 || !l2.active ? 'invalid' : 'full'); btn.disabled = false; btn.textContent = 'Invia la prenotazione'; $('#gate').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      }
      box.textContent = (err.status === 403 || err.status === 401) ? 'Le prenotazioni non sono ancora attive. Riprova tra poco o scrivici.' : 'Non sono riuscito a inviare: controlla la connessione e riprova.';
      box.hidden = false; btn.disabled = false; btn.textContent = 'Invia la prenotazione';
    }
  });

  /* striscia "modulo obbligatorio" sempre visibile in cima al sito */
  const mb = $('#modbar');
  if (mb && ev.documents) mb.replaceChildren(
    h('div', { class: 'wrap mb-in' },
      h('div', { class: 'mb-t' }, h('b', {}, 'Hai già prenotato?'), h('span', {}, 'Scarica il modulo, stampalo e firmalo.')),
      h('div', { class: 'mb-b' }, ['maggiorenne', 'minorenne'].filter((f) => ev.documents[f]).map((f) => h('a', { class: 'btn', href: ev.documents[f].sign.pdf, target: '_blank', rel: 'noopener', download: '' }, f === 'minorenne' ? 'Modulo minorenni' : 'Modulo maggiorenni')))));

  function showDone(doc) {
    const d = $('#done');
    const tick = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    d.replaceChildren(
      h('div', { class: 'tick', 'aria-hidden': 'true' }),
      h('h3', {}, 'Prenotazione inviata!'),
      h('div', { class: 'must' },
        h('div', { class: 'must-h' }, h('span', { class: 'must-i' }, '!'), h('b', {}, 'MODULO OBBLIGATORIO')),
        h('p', {}, 'Senza il modulo firmato il posto non è valido. Scaricalo ora, stampalo, firmalo e consegnalo insieme ai soldi.'),
        [...new Set(doc.people.map((p) => p.fascia))].map((f) => {
          const who = doc.people.filter((p) => p.fascia === f).map((p) => p.nome).join(', ');
          return h('a', { class: 'btn btn-gold must-b', href: ev.documents[f].sign.pdf, target: '_blank', rel: 'noopener', download: '' },
            h('span', {}, h('b', {}, `Scarica il modulo ${f === 'minorenne' ? 'MINORENNI' : 'MAGGIORENNI'}`), h('small', {}, `per ${who} · PDF`)));
        }),
        h('p', { class: 'must-s' }, 'Lo ritrovi sempre in cima al sito, nella striscia gialla “Modulo obbligatorio”.')),
      h('p', { class: 'small' }, 'Il tuo codice (fai uno screenshot):'),
      h('div', { class: 'code' }, doc.ref),
      h('table', {}, h('tbody', {}, doc.people.map((p) => h('tr', {}, h('td', {}, `${p.nome} ${p.cognome} · Pacchetto ${p.pacchetto}`), h('td', {}, SD.euro(PK[p.pacchetto].price)))))),
      h('div', { class: 'sum' }, h('span', {}, 'Da pagare'), h('span', {}, SD.euro(doc.totale))),
      h('div', { class: 'todo' }, h('b', {}, 'Ora manca poco, il posto non è ancora tuo finché non consegni:'),
        h('ol', {}, h('li', {}, `i soldi in contanti (${SD.euro(doc.totale)})`), h('li', {}, 'il modulo di adesione stampato, compilato e firmato (per i minorenni firmano i genitori)'), h('li', {}, `al rappresentante di istituto della tua scuola, entro il ${SD.dateIT(ev.deadline)} (fino a esaurimento dei posti)`))),
      h('div', { class: 'copies' }, h('b', {}, 'Tieni una copia dei documenti'),
        [...new Set(doc.people.map((p) => p.fascia))].flatMap((f) => ev.documents[f].read.map((d) => h('a', { class: 'link', href: d.pdf, target: '_blank', rel: 'noopener', download: '' }, `${d.title.split(' ').slice(0, 3).join(' ')} · ${f === 'minorenne' ? 'minorenni' : 'maggiorenni'} (PDF)`)))),
      h('button', { class: 'btn btn-line', type: 'button', onclick: () => location.reload() }, 'Nuova prenotazione'),
    );
    d.querySelector('.tick').innerHTML = tick;
    $('#form').hidden = true; d.hidden = false; d.focus(); d.scrollIntoView({ block: 'start', behavior: 'smooth' });
    $('#sticky').hidden = true;
  }

  render();

  /* ---- pulsante fisso su mobile ---- */
  if (!closed && !locked && 'IntersectionObserver' in window) {
    const st = $('#sticky'); st.hidden = false;
    const seen = new Set();
    const upd = () => st.classList.toggle('show', seen.size === 0 && !sent);
    const io = new IntersectionObserver((es) => { es.forEach((x) => (x.isIntersecting ? seen.add(x.target.id || 'cta') : seen.delete(x.target.id || 'cta'))); upd(); });
    io.observe($('.hero .cta-row')); io.observe($('#prenota'));
    $('.hero .cta-row').id = 'cta';
  }
  /* mostra la pagina solo ora che logo, titolo e scritte sono quelli giusti */
  await Promise.race([Promise.all(pre), new Promise((r) => setTimeout(r, 2500))]);
  try { if (document.fonts && document.fonts.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]); } catch { /* */ }
  requestAnimationFrame(() => document.documentElement.classList.remove('boot'));
})();
