// Reiseplan: Flüge, Unterkünfte, Transport und Aktivitäten als Zeitleiste,
// inkl. Bordkarten-Scan (IATA-BCBP-Barcode über die BarcodeDetector-API).
(() => {
  'use strict';
  const { $, $$, h, store, uid, toast } = window.TC;

  const AIRPORTS = {
    BKK: 'Bangkok Suvarnabhumi', DMK: 'Bangkok Don Mueang', HKT: 'Phuket', CNX: 'Chiang Mai',
    CEI: 'Chiang Rai', KBV: 'Krabi', USM: 'Koh Samui', URT: 'Surat Thani', HDY: 'Hat Yai',
    UTP: 'Pattaya U-Tapao', TDX: 'Trat', NST: 'Nakhon Si Thammarat', UTH: 'Udon Thani',
    KKC: 'Khon Kaen', UBP: 'Ubon Ratchathani', HHQ: 'Hua Hin', TST: 'Trang', NNT: 'Nan',
    VIE: 'Wien', SZG: 'Salzburg', INN: 'Innsbruck', GRZ: 'Graz', LNZ: 'Linz', MUC: 'München',
    FRA: 'Frankfurt', ZRH: 'Zürich', IST: 'Istanbul', DOH: 'Doha', DXB: 'Dubai', AUH: 'Abu Dhabi',
    SIN: 'Singapur', KUL: 'Kuala Lumpur', HKG: 'Hongkong', CMB: 'Colombo', DEL: 'Delhi'
  };
  const AIRLINES = {
    TG: 'Thai Airways', PG: 'Bangkok Airways', FD: 'Thai AirAsia', DD: 'Nok Air', SL: 'Thai Lion Air',
    VZ: 'Thai Vietjet', OS: 'Austrian', LH: 'Lufthansa', LX: 'Swiss', QR: 'Qatar Airways',
    EK: 'Emirates', EY: 'Etihad', TK: 'Turkish Airlines', SQ: 'Singapore Airlines', CX: 'Cathay Pacific',
    AK: 'AirAsia', MH: 'Malaysia Airlines', UL: 'SriLankan', AI: 'Air India', EW: 'Eurowings'
  };

  const TYPES = {
    flight: { icon: '✈️', label: 'Flug', plural: 'Flüge' },
    hotel: { icon: '🏨', label: 'Unterkunft', plural: 'Unterkünfte' },
    transport: { icon: '🚌', label: 'Transport', plural: 'Transport' },
    activity: { icon: '🎟️', label: 'Aktivität', plural: 'Aktivitäten' }
  };
  const TRANSPORT_ICONS = {
    'Bus': '🚌', 'Minivan': '🚐', 'Zug': '🚆', 'Fähre / Boot': '⛴️',
    'Transfer': '🚗', 'Taxi / Grab': '🚕', 'Sonstiges': '🧭'
  };

  const FIELDS = {
    flight: [
      { row: [{ k: 'flightNo', label: 'Flugnummer', req: true, ph: 'TG 921', upper: true }, { k: 'date', label: 'Datum', type: 'date', req: true }] },
      { k: 'airline', label: 'Airline', ph: 'wird bei bekannter Flugnummer ergänzt' },
      { row: [{ k: 'from', label: 'Von (Code)', ph: 'VIE', upper: true }, { k: 'to', label: 'Nach (Code)', ph: 'BKK', upper: true }] },
      { row: [{ k: 'depTime', label: 'Abflug', type: 'time' }, { k: 'arrTime', label: 'Ankunft', type: 'time' }] },
      { row: [{ k: 'pnr', label: 'Buchungscode', upper: true }, { k: 'seat', label: 'Sitz', upper: true }] },
      { row: [{ k: 'terminal', label: 'Terminal / Gate' }, { k: 'passenger', label: 'Passagier' }] },
      { k: 'notes', label: 'Notizen', type: 'textarea', ph: 'Gepäck, Check-in, Umstieg…' }
    ],
    hotel: [
      { k: 'name', label: 'Name der Unterkunft', req: true },
      { k: 'city', label: 'Ort', ph: 'z. B. Krabi' },
      { group: 'Check-in', row: [{ k: 'date', label: 'Datum', type: 'date', req: true }, { k: 'checkinTime', label: 'von', type: 'time' }, { k: 'checkinTimeTo', label: 'bis', type: 'time' }] },
      { group: 'Check-out', row: [{ k: 'endDate', label: 'Datum', type: 'date' }, { k: 'checkoutTimeFrom', label: 'von', type: 'time' }, { k: 'checkoutTime', label: 'bis', type: 'time' }] },
      { k: 'address', label: 'Adresse (gern auch auf Thai – zum Zeigen für Fahrer)', type: 'textarea', rows: 2 },
      { k: 'phone', label: 'Telefon', type: 'tel' },
      { k: 'ref', label: 'Buchungsnummer' },
      { k: 'url', label: 'Link zur Buchung', type: 'url', ph: 'https://…' },
      { k: 'notes', label: 'Notizen', type: 'textarea' }
    ],
    transport: [
      { k: 'kind', label: 'Art', type: 'select', options: Object.keys(TRANSPORT_ICONS) },
      { row: [{ k: 'from', label: 'Von', req: true }, { k: 'to', label: 'Nach', req: true }] },
      { row: [{ k: 'date', label: 'Datum', type: 'date', req: true }, { k: 'time', label: 'Abfahrt', type: 'time' }] },
      { k: 'provider', label: 'Anbieter', ph: 'z. B. 12Go, Lomprayah' },
      { k: 'ref', label: 'Buchungsnummer' },
      { k: 'meeting', label: 'Treffpunkt / Abholung' },
      { k: 'url', label: 'Link zum Ticket', type: 'url', ph: 'https://…' },
      { k: 'notes', label: 'Notizen', type: 'textarea' }
    ],
    activity: [
      { k: 'title', label: 'Was?', req: true, ph: 'z. B. Kochkurs, Inselhopping' },
      { k: 'place', label: 'Ort / Treffpunkt' },
      { row: [{ k: 'date', label: 'Datum', type: 'date', req: true }, { k: 'time', label: 'Uhrzeit', type: 'time' }] },
      { k: 'ref', label: 'Buchungsnummer' },
      { k: 'url', label: 'Link', type: 'url', ph: 'https://…' },
      { k: 'notes', label: 'Notizen', type: 'textarea' }
    ]
  };

  // ---------- Daten ----------
  let bookings = store.get('bookings', null);
  if (!bookings) {
    // Übernahme der Stationen aus der ersten App-Version
    bookings = store.get('plan', []).map((s) => ({
      id: s.id, type: 'hotel', name: s.stay || s.place, city: s.stay ? s.place : '',
      date: s.from, endDate: s.to || '', notes: s.notes || ''
    }));
    store.set('bookings', bookings);
  }
  const save = () => store.set('bookings', bookings);

  const localISO = (d) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const todayISO = () => localISO(new Date());
  const fmtDay = (iso, opts) => new Date(iso + 'T00:00').toLocaleDateString('de-AT', opts || { weekday: 'short', day: 'numeric', month: 'short' });
  const nightsOf = (b) => (b.endDate ? Math.round((new Date(b.endDate + 'T00:00') - new Date(b.date + 'T00:00')) / 86400000) : 0);
  const startTime = (b) => b.depTime || b.time || (b.type === 'hotel' ? (b.checkinTime || '14:00') : '');
  const sortKey = (b) => b.date + 'T' + (startTime(b) || '12:00');
  const endDateOf = (b) => (b.type === 'hotel' && b.endDate) ? b.endDate : b.date;
  const isPast = (b) => endDateOf(b) < todayISO();
  const airportName = (code) => AIRPORTS[(code || '').toUpperCase()] || '';
  const flightKey = (no) => (no || '').replace(/\s+/g, '').toUpperCase();

  function titleOf(b) {
    if (b.type === 'flight') return `${b.flightNo}${b.from && b.to ? ' · ' + b.from + ' → ' + b.to : ''}`;
    if (b.type === 'hotel') return b.name;
    if (b.type === 'transport') return `${b.from} → ${b.to}`;
    return b.title;
  }
  function iconOf(b) {
    return b.type === 'transport' ? (TRANSPORT_ICONS[b.kind] || '🚌') : TYPES[b.type].icon;
  }

  // ---------- Darstellung ----------
  let filter = store.get('planFilter', 'all');
  let showPast = false;
  let planView = store.get('planView', 'timeline');

  function copyChip(label, value) {
    if (!value) return null;
    return h('button', {
      class: 'info-chip', type: 'button', title: 'Antippen zum Kopieren',
      onclick: () => {
        if (navigator.clipboard) navigator.clipboard.writeText(value).then(() => toast(label + ' kopiert'), () => {});
      }
    }, h('small', { text: label }), value);
  }
  const mapsUrl = (q) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

  const timeWin = (a, b) => (a && b ? `${a}–${b}` : a ? `ab ${a}` : b ? `bis ${b}` : '');
  const ciWin = (b) => timeWin(b.checkinTime, b.checkinTimeTo);
  const coWin = (b) => timeWin(b.checkoutTimeFrom, b.checkoutTime);
  const nightsText = (n) => `${n} ${n === 1 ? 'Nacht' : 'Nächte'}`;
  const telHref = (p) => 'tel:' + p.replace(/[^\d+]/g, '');
  const hotelQuery = (b) => b.address || [b.name, b.city].filter(Boolean).join(', ');

  // Kompakte Aktions-Schaltfläche (Link oder Button)
  function act(icon, text, props) {
    const isLink = !!props.href;
    return h(isLink ? 'a' : 'button', {
      class: 'act', type: isLink ? null : 'button',
      target: isLink && !props.href.startsWith('tel:') ? '_blank' : null,
      rel: isLink ? 'noopener' : null, ...props
    }, h('span', { class: 'act-ico', 'aria-hidden': 'true', text: icon }), text);
  }
  const calAct = (b) => act('📅', 'Kalender', { onclick: () => window.TC.calendar.openFor(b) });
  const editBtns = (b) => h('div', { class: 'card-tools' },
    h('button', { class: 'mini-btn', type: 'button', 'aria-label': 'Bearbeiten', onclick: () => openForm(b.type, b) }, '✎'),
    h('button', { class: 'mini-btn', type: 'button', 'aria-label': 'Löschen', onclick: () => deleteBooking(b) }, '🗑'));

  // Aufenthalt: Check-in → Nächte → Check-out
  function stayBar(b) {
    const n = nightsOf(b);
    return h('div', { class: 'stay' },
      h('div', { class: 'stay-end' }, h('small', { text: 'Check-in' }), h('b', { text: fmtDay(b.date, { weekday: 'short', day: 'numeric', month: 'numeric' }) }), h('span', { text: ciWin(b) || 'Zeit offen' })),
      h('div', { class: 'stay-nights', text: n ? nightsText(n) : '–' }),
      h('div', { class: 'stay-end out' }, h('small', { text: 'Check-out' }), h('b', { text: b.endDate ? fmtDay(b.endDate, { weekday: 'short', day: 'numeric', month: 'numeric' }) : 'offen' }), h('span', { text: coWin(b) || 'Zeit offen' })));
  }

  function card(b) {
    const past = isPast(b);
    const today = todayISO();
    const now = b.type === 'hotel' ? (b.date <= today && today <= endDateOf(b)) : b.date === today;
    const badge = now ? h('span', { class: 'now-badge', text: b.type === 'hotel' ? 'Jetzt hier' : 'Heute' }) : null;
    let body = [], chips = [], actions = [];

    if (b.type === 'flight') {
      const nextDay = b.depTime && b.arrTime && b.arrTime < b.depTime;
      body.push(
        h('div', { class: 'card-kicker' }, h('span', { text: '✈ ' + [b.flightNo, b.airline].filter(Boolean).join(' · ') }), badge),
        h('div', { class: 'route' },
          h('div', {}, h('b', { text: b.from || '—' }), h('span', { class: 'route-time', text: b.depTime || '' }), h('small', { text: airportName(b.from) })),
          h('div', { class: 'route-line', 'aria-hidden': 'true' }, h('span', { text: '✈' })),
          h('div', {}, h('b', { text: b.to || '—' }), h('span', { class: 'route-time', text: (b.arrTime || '') + (nextDay ? ' +1' : '') }), h('small', { text: airportName(b.to) }))
        )
      );
      chips = [copyChip('Buchung', b.pnr), copyChip('Sitz', b.seat), copyChip('Terminal/Gate', b.terminal), copyChip('Passagier', b.passenger)];
      actions.push(act('📡', 'Flugstatus', { href: 'https://www.flightradar24.com/data/flights/' + flightKey(b.flightNo).toLowerCase() }));
    } else if (b.type === 'hotel') {
      body.push(
        h('div', { class: 'card-kicker' }, h('span', { text: '🏨 ' + (b.city || 'Unterkunft') }), badge),
        h('div', { class: 'card-title', text: b.name }),
        stayBar(b),
        b.address ? h('div', { class: 'booking-sub addr', text: b.address }) : null
      );
      chips = [copyChip('Buchung', b.ref)];
      actions.push(act('🗺', 'Maps', { href: mapsUrl(hotelQuery(b)) }));
      if (b.phone) actions.push(act('📞', 'Anrufen', { href: telHref(b.phone) }));
      actions.push(act('🚕', 'Fahrer', { onclick: () => showForDriver(b) }));
      if (b.url) actions.push(act('🔗', 'Buchung', { href: b.url }));
    } else if (b.type === 'transport') {
      body.push(
        h('div', { class: 'card-kicker' }, h('span', { text: iconOf(b) + ' ' + [b.kind, b.provider].filter(Boolean).join(' · ') }), badge),
        h('div', { class: 'card-title', text: `${b.from} → ${b.to}` }),
        b.time ? h('div', { class: 'booking-sub', text: 'Abfahrt ' + b.time }) : null,
        b.meeting ? h('div', { class: 'booking-sub addr', text: b.meeting }) : null
      );
      chips = [copyChip('Buchung', b.ref)];
      if (b.meeting) actions.push(act('🗺', 'Treffpunkt', { href: mapsUrl(b.meeting) }));
      if (b.url) actions.push(act('🎫', 'Ticket', { href: b.url }));
    } else {
      body.push(
        h('div', { class: 'card-kicker' }, h('span', { text: '🎟 ' + (b.time ? b.time + ' Uhr' : 'Aktivität') }), badge),
        h('div', { class: 'card-title', text: b.title }),
        b.place ? h('div', { class: 'booking-sub addr', text: b.place }) : null
      );
      chips = [copyChip('Buchung', b.ref)];
      if (b.place) actions.push(act('🗺', 'Karte', { href: mapsUrl(b.place) }));
      if (b.url) actions.push(act('🔗', 'Link', { href: b.url }));
    }
    actions.push(calAct(b));

    return h('article', { class: `booking ${b.type}${past ? ' past' : ''}${now ? ' now' : ''}` },
      editBtns(b),
      body,
      chips.some(Boolean) ? h('div', { class: 'chip-row' }, chips) : null,
      b.notes ? h('div', { class: 'stop-notes', text: b.notes }) : null,
      fileRow(b),
      h('div', { class: 'booking-actions' }, actions)
    );
  }

  function fileRow(b) {
    if (!b.files || !b.files.length) return null;
    const F = window.TC.files;
    return h('div', { class: 'file-row' }, b.files.map((f) => h('button', {
      class: 'file-chip', type: 'button', onclick: () => F.view(f)
    }, h('span', { text: F.iconFor(f) }), h('span', { class: 'file-chip-name', text: f.name }))));
  }

  function deleteBooking(b) {
    const n = (b.files || []).length;
    if (!confirm(`„${titleOf(b)}“ löschen?${n ? `\n${n} angehängte Datei${n > 1 ? 'en werden' : ' wird'} mitgelöscht.` : ''}`)) return;
    for (const f of b.files || []) window.TC.files.remove(f.id).catch(() => {});
    bookings = bookings.filter((x) => x.id !== b.id); save(); render();
  }

  function renderFilter() {
    const counts = {};
    for (const b of bookings) counts[b.type] = (counts[b.type] || 0) + 1;
    const opts = [['all', 'Alle', bookings.length], ...Object.entries(TYPES).map(([k, t]) => [k, t.icon + ' ' + t.plural, counts[k] || 0])];
    $('#plan-filter').replaceChildren(...opts.map(([k, label, n]) => h('button', {
      class: 'chip alt', type: 'button', role: 'tab', 'aria-selected': String(filter === k),
      onclick: () => { filter = k; store.set('planFilter', k); render(); }
    }, `${label} (${n})`)));
  }

  // Kopfzeile des Plans: Zeitraum, Nächte, Anzahl
  function renderSummary() {
    const box = $('#plan-summary');
    if (!bookings.length) { box.replaceChildren(); return; }
    const first = bookings[0].date;
    const last = bookings.reduce((m, b) => (endDateOf(b) > m ? endDateOf(b) : m), first);
    const days = Math.round((new Date(last + 'T00:00') - new Date(first + 'T00:00')) / 86400000) + 1;
    const count = (t) => bookings.filter((b) => b.type === t).length;
    const nights = bookings.filter((b) => b.type === 'hotel').reduce((a, b) => a + nightsOf(b), 0);
    const opt = { day: 'numeric', month: 'short' };
    box.replaceChildren(
      h('div', { class: 'sum-range' },
        h('b', { text: `${fmtDay(first, opt)} – ${fmtDay(last, opt)}` }),
        h('span', { text: `${days} ${days === 1 ? 'Tag' : 'Tage'}` })),
      h('div', { class: 'sum-stats' },
        h('span', {}, h('b', { text: String(count('flight')) }), ' Flüge'),
        h('span', {}, h('b', { text: String(count('hotel')) }), count('hotel') === 1 ? ' Unterkunft' : ' Unterkünfte'),
        h('span', {}, h('b', { text: String(nights) }), ' Nächte'))
    );
  }

  // Reisetag relativ zum Abflug (Tag 1 = Abflugtag)
  function tripDay(iso) {
    const start = (store.get('trip', {}).start || '').slice(0, 10);
    if (!start) return 0;
    const d = Math.round((new Date(iso + 'T00:00') - new Date(start + 'T00:00')) / 86400000) + 1;
    return d >= 1 ? d : 0;
  }

  function checkoutRow(b) {
    return h('div', { class: 'itin-mini' + (b.endDate < todayISO() ? ' past' : '') },
      h('span', { class: 'mini-ico', 'aria-hidden': 'true', text: '🧳' }),
      h('span', { class: 'mini-text' }, h('b', { text: 'Check-out' }), ' ' + b.name),
      h('span', { class: 'mini-time', text: coWin(b) }));
  }

  function render() {
    bookings.sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    renderFilter();
    renderSummary();
    const filtered = bookings.filter((b) => filter === 'all' || b.type === filter);
    const pastCount = filtered.filter(isPast).length;
    const visible = filtered.filter((b) => showPast || !isPast(b));
    const toggle = $('#plan-past-toggle');
    toggle.hidden = pastCount === 0;
    toggle.textContent = showPast ? 'Vergangene ausblenden' : `Vergangene anzeigen (${pastCount})`;

    const list = $('#plan-list');
    if (!visible.length) {
      list.replaceChildren(h('div', { class: 'empty' },
        h('span', { class: 'big', text: '🗺️' }),
        h('b', { text: bookings.length ? 'Hier ist nichts mehr offen.' : 'Noch nichts geplant.' }),
        h('span', { text: bookings.length ? 'Andere Ansicht wählen oder vergangene Einträge einblenden.' : 'Lege mit „Neu“ Flüge und Unterkünfte an oder importiere eine Buchungsbestätigung.' })));
    } else {
      const today = todayISO();
      const tomorrow = localISO(new Date(Date.now() + 86400000));
      // Einträge nach Tag gruppieren, Check-outs als eigene Zeile am Abreisetag
      const days = new Map();
      const add = (iso, el, order) => { if (!days.has(iso)) days.set(iso, []); days.get(iso).push([order, el]); };
      for (const b of visible) add(b.date, card(b), sortKey(b));
      const active = new Set(visible.filter((b) => !isPast(b)).map((b) => b.date));
      if (filter === 'all' || filter === 'hotel') {
        for (const b of visible) {
          if (b.type !== 'hotel' || !b.endDate || b.endDate === b.date) continue;
          if (!showPast && b.endDate < today) continue;
          add(b.endDate, checkoutRow(b), b.endDate + 'T' + (b.checkoutTime || '11:00') + '!');
        }
      }
      const out = [...days.keys()].sort().map((iso) => {
        const d = new Date(iso + 'T00:00');
        const rel = iso === today ? 'Heute' : iso === tomorrow ? 'Morgen' : '';
        const td = tripDay(iso);
        const items = days.get(iso).sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1]);
        return h('section', { class: `itin-day${iso === today ? ' today' : ''}${iso < today && !active.has(iso) ? ' past' : ''}` },
          h('div', { class: 'itin-date' },
            h('b', { text: String(d.getDate()) }),
            h('span', { text: d.toLocaleDateString('de-AT', { month: 'short' }).replace('.', '') }),
            h('small', { text: d.toLocaleDateString('de-AT', { weekday: 'short' }).replace('.', '') })),
          h('div', { class: 'itin-items' },
            h('div', { class: 'itin-label' },
              h('b', { text: rel || d.toLocaleDateString('de-AT', { weekday: 'long' }) }),
              td ? h('span', { text: 'Reisetag ' + td }) : null),
            items));
      });
      list.replaceChildren(h('div', { class: 'itin' }, out));
    }
    renderNextUp();
    if (planView === 'hotels') renderHotels();
  }

  // "Als Nächstes" auf der Startseite
  function renderNextUp() {
    const box = $('#next-up');
    const upcoming = bookings.filter((b) => !isPast(b)).slice(0, 3);
    if (!upcoming.length) { box.replaceChildren(); return; }
    box.replaceChildren(h('div', { class: 'card' },
      h('h2', { text: 'Als Nächstes' }),
      h('div', { class: 'next-list' }, upcoming.map((b) => {
        const d = new Date(b.date + 'T00:00');
        const when = b.type === 'hotel' ? 'Check-in ' + (ciWin(b) || '') : startTime(b);
        return h('button', {
          class: 'next-item ' + b.type, type: 'button',
          onclick: () => { history.replaceState(null, '', '#plan'); $('.tabbar [data-tab="plan"]').click(); }
        },
          h('span', { class: 'next-date' }, h('b', { text: String(d.getDate()) }), h('small', { text: d.toLocaleDateString('de-AT', { month: 'short' }).replace('.', '') })),
          h('span', { class: 'next-text' },
            h('b', { text: iconOf(b) + ' ' + titleOf(b) }),
            h('small', { text: [fmtDay(b.date), when].filter(Boolean).join(', ') })));
      }))
    ));
  }

  // ---------- Formular ----------
  const dlg = $('#booking-dialog');
  let editing = null; // { type, id }
  let formFiles = { existing: [], removed: new Set(), pending: [] };

  function renderFormFiles() {
    const F = window.TC.files;
    const items = [
      ...formFiles.existing.filter((f) => !formFiles.removed.has(f.id)).map((f) => ({ name: f.name, size: f.size, file: f, remove: () => formFiles.removed.add(f.id), open: () => F.view(f) })),
      ...formFiles.pending.map((f) => ({ name: f.name, size: f.size, file: f, remove: () => { formFiles.pending = formFiles.pending.filter((x) => x !== f); }, pending: true }))
    ];
    $('#booking-files').replaceChildren(
      h('div', { class: 'files-head' }, h('b', { text: '📎 Dateien' }), h('small', { text: 'PDFs oder Bilder – offline gespeichert' })),
      ...items.map((it) => h('div', { class: 'file-item' },
        h('span', { text: F.iconFor(it.file) }),
        it.open
          ? h('button', { class: 'file-item-name', type: 'button', onclick: it.open }, it.name)
          : h('span', { class: 'file-item-name', text: it.name + ' (neu)' }),
        h('small', { text: F.sizeText(it.size || 0) }),
        h('button', { class: 'del-btn', type: 'button', 'aria-label': it.name + ' entfernen', onclick: () => { it.remove(); renderFormFiles(); } }, '✕')
      )),
      h('label', { class: 'btn small block', for: 'booking-file-input' }, '＋ Datei anhängen')
    );
  }
  $('#booking-file-input').addEventListener('change', (e) => {
    formFiles.pending.push(...e.target.files);
    e.target.value = '';
    renderFormFiles();
  });

  // Speichert neue Dateien, entfernt gelöschte und gibt die Metadaten-Liste zurück.
  async function commitFiles() {
    const F = window.TC.files;
    for (const id of formFiles.removed) await F.remove(id).catch(() => {});
    const kept = formFiles.existing.filter((f) => !formFiles.removed.has(f.id));
    for (const f of formFiles.pending) kept.push(await F.put(f));
    return kept;
  }

  // Beim Import: passende bestehende Unterkunft finden (gleiches Datum und Name/Buchungsnummer)
  function findSameHotel(d) {
    const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9ก-๙]+/g, '');
    return bookings.find((b) => b.type === 'hotel' && b.date === d.date && (
      (d.ref && b.ref && norm(b.ref) === norm(d.ref)) ||
      (d.name && b.name && (norm(b.name).includes(norm(d.name)) || norm(d.name).includes(norm(b.name))))));
  }

  function fieldEl(f, data) {
    const id = 'bf-' + f.k;
    const val = data[f.k] || '';
    let input;
    if (f.type === 'textarea') input = h('textarea', { id, rows: f.rows || 3, placeholder: f.ph });
    else if (f.type === 'select') input = h('select', { id }, f.options.map((o) => h('option', { value: o, text: o })));
    else input = h('input', { id, type: f.type || 'text', placeholder: f.ph, autocomplete: 'off', required: f.req, autocapitalize: f.upper ? 'characters' : null });
    input.value = val || (f.type === 'select' ? f.options[0] : '');
    return h('label', {}, f.label + (f.req ? ' *' : ''), input);
  }

  function openForm(type, data, files, isImport) {
    if (isImport && type === 'hotel' && data) {
      const same = findSameHotel(data);
      if (same) {
        const merged = { ...same };
        for (const [k, v] of Object.entries(data)) if (v && !merged[k]) merged[k] = v;
        data = merged;
        toast('Bestehende Unterkunft wird ergänzt');
      }
    }
    editing = { type, id: data && data.id };
    formFiles = { existing: (data && data.files) || [], removed: new Set(), pending: [...(files || [])] };
    $('#booking-title').textContent = (data && data.id ? 'Bearbeiten: ' : isImport ? 'Import prüfen: ' : 'Neu: ') + TYPES[type].label;
    const d = { ...(data || {}) };
    if (!d.date) {
      const trip = store.get('trip', {});
      const last = bookings.filter((b) => !isPast(b)).slice(-1)[0];
      d.date = last ? endDateOf(last) : (trip.start || '').slice(0, 10);
    }
    $('#booking-fields').replaceChildren(...FIELDS[type].map((f) => {
      if (!f.row) return fieldEl(f, d);
      const row = h('div', { class: f.row.length === 3 ? 'time-row' : 'two-col' }, f.row.map((x) => fieldEl(x, d)));
      return f.group ? h('fieldset', { class: 'field-group' }, h('legend', { text: f.group }), row) : row;
    }));
    renderFormFiles();
    dlg.showModal();
  }

  const allFields = (type) => FIELDS[type].flatMap((f) => f.row || [f]);

  $('#booking-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { type, id } = editing;
    const data = { type };
    for (const f of allFields(type)) {
      let v = $('#bf-' + f.k).value.trim();
      if (f.upper) v = v.toUpperCase();
      data[f.k] = v;
    }
    if (type === 'hotel' && data.endDate && data.endDate < data.date) { toast('Check-out liegt vor Check-in'); return; }
    if (type === 'hotel' && ((data.checkinTime && data.checkinTimeTo && data.checkinTimeTo < data.checkinTime) ||
      (data.checkoutTimeFrom && data.checkoutTime && data.checkoutTime < data.checkoutTimeFrom))) { toast('„bis“ liegt vor „von“'); return; }
    if (type === 'flight') {
      data.flightNo = data.flightNo.replace(/^([A-Z0-9]{2})\s*0*(\d)/, '$1 $2');
      if (!data.airline) data.airline = AIRLINES[data.flightNo.slice(0, 2)] || '';
    }
    const btn = $('#booking-form button[type=submit]');
    btn.disabled = true;
    try {
      data.files = await commitFiles();
    } catch (err) {
      toast('Datei konnte nicht gespeichert werden');
      btn.disabled = false;
      return;
    }
    btn.disabled = false;
    if (id) Object.assign(bookings.find((b) => b.id === id), data);
    else bookings.push({ id: uid(), ...data });
    save(); render(); dlg.close();
    toast('Gespeichert');
  });
  $('#booking-cancel').addEventListener('click', () => dlg.close());
  for (const b of $$('[data-add]')) b.addEventListener('click', () => { $('#add-dialog').close(); openForm(b.dataset.add, null); });
  $('#add-open').addEventListener('click', () => $('#add-dialog').showModal());
  $('#add-close').addEventListener('click', () => $('#add-dialog').close());
  $('#plan-past-toggle').addEventListener('click', () => { showPast = !showPast; render(); });

  // ---------- Fahrer-Ansicht ----------
  function showForDriver(b) {
    $('#show-label').textContent = 'กรุณาพาไปที่ · Bitte bringen Sie mich zu:';
    $('#show-name').textContent = b.name;
    $('#show-text').textContent = [b.address, b.city, b.phone ? '☎ ' + b.phone : ''].filter(Boolean).join('\n');
    $('#show-dialog').showModal();
  }
  $('#show-close').addEventListener('click', () => $('#show-dialog').close());

  // ---------- Bordkarte (IATA BCBP) ----------
  function julianToISO(jd) {
    const n = parseInt(jd, 10);
    if (!(n >= 1 && n <= 366)) return '';
    const now = new Date();
    let d = new Date(now.getFullYear(), 0, n);
    if (d < new Date(now.getTime() - 60 * 86400000)) d = new Date(now.getFullYear() + 1, 0, n);
    return localISO(d);
  }

  function parseBCBP(raw) {
    raw = (raw || '').replace(/\r?\n/g, '');
    if (!/^M[1-4]/.test(raw) || raw.length < 60) return null;
    const legsCount = Number(raw[1]);
    const passenger = raw.slice(2, 22).trim();
    const legs = [];
    let pos = 23;
    const take = (len) => { const v = raw.substr(pos, len); pos += len; return v; };
    for (let i = 0; i < legsCount && raw.length >= pos + 37; i++) {
      const pnr = take(7).trim(), from = take(3).trim(), to = take(3).trim();
      const carrier = take(3).trim(), number = take(5).trim(), jd = take(3);
      take(1); // Beförderungsklasse
      const seat = take(4).trim().replace(/^0+/, '');
      take(5); take(1); // Check-in-Nummer, Status
      const varSize = parseInt(take(2), 16) || 0;
      pos += varSize; // variabler Teil überspringen
      if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) break;
      legs.push({
        type: 'flight',
        flightNo: `${carrier} ${number.replace(/^0+/, '')}`,
        airline: AIRLINES[carrier] || '',
        from, to, date: julianToISO(jd), pnr, seat, passenger,
        depTime: '', arrTime: '', terminal: '', notes: ''
      });
    }
    return legs.length ? legs : null;
  }

  async function addScannedLegs(legs, files) {
    let added = 0, updated = 0;
    for (const leg of legs) {
      const existing = bookings.find((b) => b.type === 'flight' && flightKey(b.flightNo) === flightKey(leg.flightNo)
        && b.date === leg.date && (!b.passenger || !leg.passenger || b.passenger === leg.passenger));
      const metas = [];
      for (const f of files || []) metas.push(await window.TC.files.put(f));
      if (existing) {
        for (const k of ['pnr', 'seat', 'passenger', 'from', 'to', 'airline', 'depTime', 'arrTime']) if (leg[k]) existing[k] = leg[k];
        existing.files = [...(existing.files || []), ...metas];
        updated++;
      } else { bookings.push({ id: uid(), ...leg, files: metas }); added++; }
    }
    save(); render();
    const last = bookings.find((b) => b.type === 'flight' && flightKey(b.flightNo) === flightKey(legs[0].flightNo) && b.date === legs[0].date);
    const missingTimes = legs.some((l) => !l.depTime);
    toast(added ? `${added} ${added > 1 ? 'Flüge' : 'Flug'} hinzugefügt${missingTimes ? ' – Uhrzeiten ergänzen' : ''}` : `${updated} Flug aktualisiert`);
    if (legs.length === 1 && last) openForm('flight', last);
  }

  // Scanner
  const scanDlg = $('#scan-dialog');
  const video = $('#scan-video');
  let stream = null, detector = null, scanning = false;

  async function getDetector() {
    if (detector) return detector;
    const supported = await window.BarcodeDetector.getSupportedFormats();
    const formats = ['pdf417', 'aztec', 'qr_code', 'data_matrix'].filter((f) => supported.includes(f));
    detector = new window.BarcodeDetector({ formats });
    return detector;
  }

  function stopCamera() {
    scanning = false;
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
    video.srcObject = null;
  }

  function handleCodes(codes) {
    for (const c of codes) {
      const legs = parseBCBP(c.rawValue);
      if (legs) { stopCamera(); scanDlg.close(); addScannedLegs(legs); return true; }
    }
    if (codes.length) $('#scan-status').textContent = 'Code erkannt, aber keine Bordkarte. Anderen Code versuchen.';
    return false;
  }

  async function loop() {
    if (!scanning) return;
    try {
      if (video.readyState >= 2 && handleCodes(await detector.detect(video))) return;
    } catch (e) { /* nächster Versuch */ }
    setTimeout(loop, 250);
  }

  $('#scan-start').addEventListener('click', async () => {
    if (!('BarcodeDetector' in window)) {
      alert('Scannen wird von diesem Browser nicht unterstützt. Am Android-Handy funktioniert es in Chrome. Du kannst den Flug aber manuell eintragen.');
      openForm('flight', null);
      return;
    }
    $('#scan-status').textContent = 'Barcode der Bordkarte (QR, Aztec oder PDF417) ins Bild halten.';
    scanDlg.showModal();
    try {
      await getDetector();
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 } } });
      video.srcObject = stream;
      await video.play();
      scanning = true;
      loop();
    } catch (e) {
      $('#scan-status').textContent = 'Kamera nicht verfügbar. Wähle stattdessen einen Screenshot der Bordkarte.';
    }
  });

  $('#scan-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const d = await getDetector();
      const img = await createImageBitmap(file);
      const codes = await d.detect(img);
      if (!handleCodes(codes) && !codes.length) $('#scan-status').textContent = 'Kein Barcode im Bild gefunden. Ausschnitt mit dem Barcode größer machen.';
    } catch (err) {
      $('#scan-status').textContent = 'Bild konnte nicht gelesen werden.';
    }
  });

  $('#scan-cancel').addEventListener('click', () => { stopCamera(); scanDlg.close(); });
  scanDlg.addEventListener('close', stopCamera);

  // ---------- Übersicht Unterkünfte ----------
  const addDaysISO = (iso, n) => localISO(new Date(new Date(iso + 'T12:00').getTime() + n * 86400000));

  function renderHotels() {
    const box = $('#hotel-overview');
    const hotels = bookings.filter((b) => b.type === 'hotel').sort((a, b) => a.date.localeCompare(b.date));
    if (!hotels.length) {
      box.replaceChildren(h('div', { class: 'empty' }, h('span', { class: 'big', text: '🏨' }),
        h('b', { text: 'Noch keine Unterkünfte.' }),
        h('span', { text: 'Importiere eine Buchungsbestätigung oder lege eine Unterkunft mit „Neu“ an.' })));
      return;
    }
    // Nächte mit Nachtflug gelten nicht als Lücke
    const overnight = new Set(bookings.filter((b) => b.type === 'flight' && b.depTime && b.arrTime && b.arrTime < b.depTime).map((b) => b.date));
    const today = todayISO();
    const out = [];
    let prev = null;
    for (const b of hotels) {
      if (prev && prev.endDate) {
        if (b.date > prev.endDate) {
          const gap = [];
          for (let d = prev.endDate; d < b.date; d = addDaysISO(d, 1)) if (!overnight.has(d)) gap.push(d);
          if (gap.length) out.push(h('div', { class: 'gap-warn' }, `${nightsText(gap.length)} ohne Unterkunft: ${fmtDay(gap[0])}${gap.length > 1 ? ' – ' + fmtDay(addDaysISO(gap[gap.length - 1], 1)) : ''}`));
        } else if (b.date < prev.endDate) {
          out.push(h('div', { class: 'gap-warn overlap' }, `Überschneidung: „${prev.name}“ und „${b.name}“`));
        }
      } else if (prev && !prev.endDate) {
        out.push(h('div', { class: 'gap-warn' }, `Bei „${prev.name}“ fehlt das Check-out-Datum`));
      }
      const now = b.date <= today && today <= endDateOf(b);
      out.push(h('article', { class: `booking hotel hotel-item${isPast(b) ? ' past' : ''}${now ? ' now' : ''}` },
        h('div', { class: 'card-tools' },
          h('button', { class: 'mini-btn', type: 'button', 'aria-label': 'Bearbeiten', onclick: () => openForm('hotel', b) }, '✎')),
        h('div', { class: 'card-kicker' }, h('span', { text: '🏨 ' + (b.city || 'Unterkunft') }), now ? h('span', { class: 'now-badge', text: 'Jetzt hier' }) : null),
        h('div', { class: 'card-title', text: b.name }),
        stayBar(b),
        b.address ? h('div', { class: 'booking-sub addr', text: b.address }) : null,
        b.ref ? h('div', { class: 'chip-row' }, copyChip('Buchung', b.ref)) : null,
        fileRow(b),
        h('div', { class: 'booking-actions' },
          act('🗺', 'Maps', { href: mapsUrl(hotelQuery(b)) }),
          b.phone ? act('📞', b.phone, { href: telHref(b.phone) }) : null,
          act('🚕', 'Fahrer', { onclick: () => showForDriver(b) }))
      ));
      if (!prev || !prev.endDate || endDateOf(b) > endDateOf(prev)) prev = b;
    }
    box.replaceChildren(...out);
  }

  function renderPlanView() {
    $('#plan-timeline').hidden = planView !== 'timeline';
    $('#hotel-overview').hidden = planView !== 'hotels';
    for (const b of $$('[data-plan-view]')) b.setAttribute('aria-selected', String(b.dataset.planView === planView));
    if (planView === 'hotels') renderHotels();
  }
  for (const b of $$('[data-plan-view]')) {
    b.addEventListener('click', () => { planView = b.dataset.planView; store.set('planView', planView); renderPlanView(); });
  }
  $('#cal-multi-btn').addEventListener('click', () => window.TC.calendar.openMulti());

  async function attachFiles(id, files) {
    const b = bookings.find((x) => x.id === id);
    if (!b) return;
    for (const f of files) (b.files = b.files || []).push(await window.TC.files.put(f));
    save(); render();
    toast(`${files.length === 1 ? 'Datei' : files.length + ' Dateien'} angehängt`);
  }

  // Schnittstelle für Import, Kalender und Datensicherung
  window.TC.parseBCBP = parseBCBP;
  window.TC.plan = {
    TYPES, AIRLINES, AIRPORTS, parseBCBP, openForm, attachFiles,
    addFlights: (legs, files) => addScannedLegs(legs, files),
    all: () => bookings, isPast, titleOf, iconOf, fmtDay, airportName, ciWin, coWin
  };

  render();
  renderPlanView();
  setInterval(render, 10 * 60 * 1000);
})();
