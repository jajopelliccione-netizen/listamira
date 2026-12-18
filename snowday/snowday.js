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
  const MAX = ev.maxPeople;

  /* ---- testi dall'evento ---- */
  $('#ev-date').textContent = SD.dateIT(ev.date);
  $('#venue-d').textContent = SD.dateIT(ev.date).toUpperCase();
  document.querySelectorAll('[data-ev="deadline"]').forEach((n) => (n.textContent = SD.dateIT(ev.deadline)));
  document.querySelectorAll('[data-ev="minAge"]').forEach((n) => (n.textContent = ev.minAge));
  $('#c-age-t').textContent = `Tutti i partecipanti hanno almeno ${ev.minAge} anni.`;
  $('#c-pay-t').textContent = `Ho capito che si paga in contanti e che soldi e autorizzazione firmata vanno consegnati entro il ${SD.dateIT(ev.deadline)}, fino a esaurimento dei posti.`;
  $('#foot-contact').append('Domande? ', h('a', { href: 'mailto:' + ev.contactEmail }, ev.contactEmail), ' · ', h('a', { href: ev.contactInstagram, rel: 'noopener' }, '@lista.mirai'));
  if (ev.authorizationUrl) { const a = $('#auth-btn'); a.href = ev.authorizationUrl; a.hidden = false; $('#auth-note').hidden = true; }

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
  const blank = () => ({ nome: '', cognome: '', telefono: '', pacchetto: '' });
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
          h('div', { class: 'full' }, field(i, 'telefono', 'Numero di telefono', 'tel', '333 1234567', i === 0 ? 'tel' : 'off')),
          h('div', { class: 'f full' + (e ? ' bad' : '') },
            h('span', { class: 'lab' }, 'Pacchetto'),
            h('div', { class: 'pkg', role: 'radiogroup', 'aria-label': 'Pacchetto del partecipante ' + (i + 1) },
              ev.packages.map((k) => h('label', {},
                h('input', { type: 'radio', name: 'pk' + i, value: k.id, checked: p.pacchetto === k.id, 'data-i': i, 'data-k': 'pacchetto' }),
                h('span', { class: 'opt' }, h('i', {}, 'PACCHETTO ' + k.id), h('b', {}, k.price + ' €'), h('span', {}, k.name)))),
            ),
            h('div', { class: 'e' }, e || ''))));
    }));
    $('#group-tools').hidden = mode !== 'gruppo';
    $('#same').hidden = people.length < 2;
    $('#add').disabled = people.length >= MAX;
    const lim = $('#limit'); lim.hidden = people.length < MAX; lim.textContent = `Massimo ${MAX} persone per prenotazione: per altre persone fai una seconda prenotazione.`;
    document.querySelectorAll('.mode-btn').forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === mode));
    totals();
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
    if (k === 'pacchetto') totals();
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

  /* ---- chiuso? ---- */
  const deadline = new Date(ev.deadline + 'T23:59:59');
  const closed = !ev.bookingsOpen || new Date() > deadline;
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
      if (!PK[p.pacchetto]) errs[i + 'pacchetto'] = 'Scegli un pacchetto';
    });
    const bad = [];
    ['age', 'pay', 'priv'].forEach((k) => { const c = $('#c-' + k); const ok = c.checked; c.closest('.check').classList.toggle('bad', !ok); if (!ok) bad.push(k); });
    return { fields: Object.keys(errs).length, checks: bad.length };
  }

  $('#form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sent) return;
    const box = $('#form-err'); box.hidden = true;
    if ($('#hp').value) return; // trappola anti-bot
    const v = validate(); render();
    if (v.fields || v.checks) {
      box.textContent = v.fields ? 'Controlla i campi evidenziati.' : 'Per inviare devi spuntare le conferme qui sopra.';
      box.hidden = false;
      const first = document.querySelector('.f.bad input, .f.bad .pkg input') || document.querySelector('.check.bad input');
      if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const list = people.map((p) => ({ nome: clean(p.nome), cognome: clean(p.cognome), telefono: p.telefono.replace(/[\s.\-()]/g, ''), pacchetto: p.pacchetto }));
    const totale = list.reduce((s, p) => s + PK[p.pacchetto].price, 0);
    const doc = { ref: newRef(), people: list, count: list.length, totale, status: 'nuova', pagato: false, autorizzazione: false, note: '' };
    const btn = $('#send'); btn.disabled = true; btn.textContent = 'Invio in corso…';
    try {
      await SD.db.create(cfg, doc);
      sent = true;
      showDone(doc);
    } catch (err) {
      box.textContent = (err.status === 403 || err.status === 401) ? 'Le prenotazioni non sono ancora attive. Riprova tra poco o scrivici.' : 'Non sono riuscito a inviare: controlla la connessione e riprova.';
      box.hidden = false; btn.disabled = false; btn.textContent = 'Invia la prenotazione';
    }
  });

  function showDone(doc) {
    const d = $('#done');
    const tick = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    d.replaceChildren(
      h('div', { class: 'tick', 'aria-hidden': 'true' }),
      h('h3', {}, 'Prenotazione inviata!'),
      h('p', { class: 'small' }, 'Il tuo codice (fai uno screenshot):'),
      h('div', { class: 'code' }, doc.ref),
      h('table', {}, h('tbody', {}, doc.people.map((p) => h('tr', {}, h('td', {}, `${p.nome} ${p.cognome} · Pacchetto ${p.pacchetto}`), h('td', {}, SD.euro(PK[p.pacchetto].price)))))),
      h('div', { class: 'sum' }, h('span', {}, 'Da pagare'), h('span', {}, SD.euro(doc.totale))),
      h('div', { class: 'todo' }, h('b', {}, 'Ora manca poco, il posto non è ancora tuo finché non consegni:'),
        h('ol', {}, h('li', {}, `i soldi in contanti (${SD.euro(doc.totale)})`), h('li', {}, 'l’autorizzazione cartacea firmata'), h('li', {}, `al rappresentante di istituto della tua scuola, entro il ${SD.dateIT(ev.deadline)} (fino a esaurimento dei posti)`))),
      h('button', { class: 'btn btn-line', type: 'button', onclick: () => location.reload() }, 'Nuova prenotazione'),
    );
    d.querySelector('.tick').innerHTML = tick;
    $('#form').hidden = true; d.hidden = false; d.focus(); d.scrollIntoView({ block: 'start', behavior: 'smooth' });
    $('#sticky').hidden = true;
  }

  render();

  /* ---- pulsante fisso su mobile ---- */
  if (!closed && 'IntersectionObserver' in window) {
    const st = $('#sticky'); st.hidden = false;
    const seen = new Set();
    const upd = () => st.classList.toggle('show', seen.size === 0 && !sent);
    const io = new IntersectionObserver((es) => { es.forEach((x) => (x.isIntersecting ? seen.add(x.target.id || 'cta') : seen.delete(x.target.id || 'cta'))); upd(); });
    io.observe($('.hero .cta-row')); io.observe($('#prenota'));
    $('.hero .cta-row').id = 'cta';
  }
})();
