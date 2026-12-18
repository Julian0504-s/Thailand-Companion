// Startseite: Kacheln mit dem Wichtigsten für heute.
(() => {
  'use strict';
  const { $, h, store, fmt } = window.TC;
  const P = () => window.TC.plan;

  const shortDay = (iso) => P().fmtDay(iso, { weekday: 'short', day: 'numeric', month: 'numeric' });
  const daysUntil = (iso) => Math.round((new Date(iso + 'T00:00') - new Date(P().todayISO() + 'T00:00')) / 86400000);
  function relDay(iso) {
    const n = daysUntil(iso);
    if (n === 0) return 'heute';
    if (n === 1) return 'morgen';
    return `in ${n} Tagen`;
  }
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const pill = (text, props) => h(props.href ? 'a' : 'button', {
    class: 'tile-btn', type: props.href ? null : 'button',
    target: props.href && !props.href.startsWith('tel:') ? '_blank' : null, rel: props.href ? 'noopener' : null,
    ...props, onclick: props.onclick ? stop(props.onclick) : (e) => e.stopPropagation()
  }, text);

  // Unterkunft: aktuell oder als Nächstes
  function stayTile(bookings) {
    const p = P(), today = p.todayISO();
    const hotels = bookings.filter((b) => b.type === 'hotel').sort((a, b) => a.date.localeCompare(b.date));
    const cur = hotels.find((b) => b.date <= today && today < (b.endDate || b.date));
    const leaving = hotels.find((b) => b.endDate === today);
    const next = hotels.find((b) => b.date > today);
    const b = cur || leaving || next;
    if (!b) {
      return h('div', { class: 'tile wide t-hotel', role: 'button', tabindex: '0', 'data-go': 'plan' },
        h('span', { class: 'tile-label', text: '🏨 Unterkunft' }),
        h('span', { class: 'tile-name', text: 'Noch keine Unterkunft' }),
        h('span', { class: 'tile-sub', text: 'Im Plan anlegen oder Buchung importieren' }));
    }
    let label, line;
    if (cur) {
      const n = daysUntil(cur.endDate || cur.date);
      label = '🏨 Heute schläfst du hier';
      line = cur.endDate ? `Check-out ${shortDay(cur.endDate)} ${p.coWin(cur)} · noch ${n} ${n === 1 ? 'Nacht' : 'Nächte'}` : '';
    } else if (leaving) {
      label = '🧳 Heute Check-out';
      line = p.coWin(leaving) ? 'Check-out ' + p.coWin(leaving) : 'Check-out heute';
    } else {
      label = '🏨 Nächste Unterkunft · ' + relDay(next.date);
      line = `Check-in ${shortDay(next.date)} ${p.ciWin(next)}`;
    }
    return h('div', { class: 'tile wide t-hotel', role: 'button', tabindex: '0', 'data-go': 'plan' },
      h('span', { class: 'tile-label', text: label }),
      h('span', { class: 'tile-name', text: b.name }),
      h('span', { class: 'tile-sub', text: [b.city, line].filter(Boolean).join(' · ') }),
      h('span', { class: 'tile-actions' },
        pill('🗺 Maps', { href: p.mapsUrl(p.hotelQuery(b)) }),
        pill('🚕 Fahrer', { onclick: () => p.showForDriver(b) }),
        b.phone ? pill('📞 Anrufen', { href: p.telHref(b.phone) }) : null));
  }

  // Nächster Flug / Transport / Aktivität
  function nextTile(bookings) {
    const p = P(), today = p.todayISO();
    const nowHM = new Date().toTimeString().slice(0, 5);
    const b = bookings.filter((x) => x.type !== 'hotel' && (x.date > today || (x.date === today && (p.startTime(x) || '23:59') >= nowHM)))
      .sort((a, c) => (a.date + p.startTime(a)).localeCompare(c.date + p.startTime(c)))[0];
    if (!b) return null;
    const when = `${relDay(b.date)} · ${shortDay(b.date)}${p.startTime(b) ? ', ' + p.startTime(b) : ''}`;
    if (b.type === 'flight') {
      return h('div', { class: 'tile wide t-flight', role: 'button', tabindex: '0', 'data-go': 'plan' },
        h('span', { class: 'tile-label', text: '✈️ Nächster Flug · ' + when }),
        h('span', { class: 'tile-route' },
          h('b', { text: b.from || '—' }), h('i', { 'aria-hidden': 'true' }), h('b', { text: b.to || '—' })),
        h('span', { class: 'tile-sub', text: [b.flightNo, b.airline, b.depTime && b.arrTime ? `${b.depTime} → ${b.arrTime}` : ''].filter(Boolean).join(' · ') }),
        h('span', { class: 'tile-actions' },
          pill('📡 Flugstatus', { href: 'https://www.flightradar24.com/data/flights/' + p.flightKey(b.flightNo).toLowerCase() }),
          b.pnr ? pill('📋 ' + b.pnr, { onclick: () => navigator.clipboard && navigator.clipboard.writeText(b.pnr).then(() => window.TC.toast('Buchungscode kopiert')) }) : null));
    }
    return h('div', { class: `tile wide t-${b.type === 'transport' ? 'transport' : 'activity'}`, role: 'button', tabindex: '0', 'data-go': 'plan' },
      h('span', { class: 'tile-label', text: p.iconOf(b) + ' Als Nächstes · ' + when }),
      h('span', { class: 'tile-name', text: p.titleOf(b) }),
      h('span', { class: 'tile-sub', text: b.meeting || b.place || b.provider || '' }));
  }

  function renderSmallTiles() {
    const r = window.TC.rate();
    $('#tile-rate').replaceChildren(
      h('span', { class: 'tile-label', text: '💱 Wechselkurs' }),
      h('span', { class: 'tile-big', text: fmt(r, 2) + ' ฿' }),
      h('span', { class: 'tile-sub', text: 'für 1 €' }),
      h('span', { class: 'tile-foot', text: `100 ฿ ≈ ${fmt(100 / r, 2)} €` }));

    const pack = store.get('pack', null);
    const total = pack ? pack.length : 0, done = pack ? pack.filter((i) => i.done).length : 0;
    const pct = total ? Math.round((done / total) * 100) : 0;
    $('#tile-pack').replaceChildren(
      h('span', { class: 'tile-label', text: '🎒 Packliste' }),
      h('span', { class: 'tile-big', text: pct + ' %' }),
      h('span', { class: 'tile-bar' }, h('span', { style: `width:${pct}%` })),
      h('span', { class: 'tile-foot', text: total ? `${done} von ${total} gepackt` : 'Noch nichts abgehakt' }));
    const more = $('#more-pack');
    if (more) more.textContent = total ? `${pct} % gepackt` : 'Was muss mit?';

    const today = P().todayISO();
    const exp = store.get('expenses', []).filter((e) => e.date === today && e.cat !== 'settle');
    const sum = exp.reduce((a, e) => a + (e.cur === 'EUR' ? e.amount * (e.rate || r) : e.amount), 0);
    const budget = Number(store.get('cashBudget', 0)) || 0;
    const left = budget - sum;
    $('#tile-cash').replaceChildren(
      h('span', { class: 'tile-label', text: '👛 Heute ausgegeben' }),
      h('span', { class: 'cash-row' },
        h('span', { class: 'tile-big', text: fmt(Math.round(sum), 0) + ' ฿' }),
        h('span', { class: 'tile-sub', text: `≈ ${fmt(sum / r, 2)} €` })),
      budget ? h('span', { class: 'tile-bar' + (left < 0 ? ' over' : '') }, h('span', { style: `width:${Math.min(100, (sum / budget) * 100)}%` })) : null,
      h('span', { class: 'tile-foot' },
        budget
          ? (left >= 0 ? `Noch ${fmt(Math.round(left), 0)} ฿ vom Tagesbudget` : `${fmt(Math.round(-left), 0)} ฿ über dem Tagesbudget`)
          : (exp.length ? `${exp.length} ${exp.length === 1 ? 'Ausgabe' : 'Ausgaben'} heute` : 'Noch nichts ausgegeben')),
      h('span', { class: 'tile-actions' },
        pill('＋ Ausgabe erfassen', {
          onclick: () => {
            window.TC.go('money');
            const v = document.querySelector('[data-money-view="cash"]');
            if (v) v.click();
            setTimeout(() => { const a = $('#cash-amount'); if (a) a.focus(); }, 50);
          }
        })));

    const g = window.GENDER_FORMS[store.get('gender', 'm')];
    $('#tile-thai').replaceChildren(
      h('span', { class: 'tile-label', text: 'ก Thai' }),
      h('span', { class: 'tile-big thai', text: 'ขอบคุณ' + g.s_th }),
      h('span', { class: 'tile-sub', text: 'khòp khun ' + g.s_tr }),
      h('span', { class: 'tile-foot', text: '„Danke“ · mehr Sätze' }));
  }

  function render() {
    if (!window.TC.plan) return;
    const bookings = P().all();
    $('#home-main').replaceChildren(...[stayTile(bookings), nextTile(bookings)].filter(Boolean));
    renderSmallTiles();
  }

  document.addEventListener('tc:tab', (e) => { if (e.detail === 'countdown') render(); });
  document.addEventListener('tc:plan', render);
  document.addEventListener('tc:rate', renderSmallTiles);
  render();
  setInterval(render, 60 * 1000);
})();

// Kacheln mit role="button" auch per Tastatur bedienbar
document.addEventListener('keydown', (e) => {
  const el = e.target.closest && e.target.closest('[role="button"][data-go]');
  if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); }
});
