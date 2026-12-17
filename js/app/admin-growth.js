/* Alimun admin: growth (owner, 17 Dec 2026: "lead funnels must be clear, we need to know who brings who"). English only.
   #/growth   Where learners come from, from their first visit to paying, for a period (7, 30, 90 or 365 days):
              visits (the cookieless counter, js/visit.js) and, for the learners who signed up in the period, how far
              each source's learners got: confirmed, profile, used the dashboard, booked a class or place, came to a
              live class, paid, paying now, revenue in EUR. Visits by day and landing page, the places that ever sent
              visitors (each new one also alerts the ops hub), countries and devices, teacher applications by source,
              and the people, filtered by source with a click on its row. From admin_growth() (admins only).
   A sign-up's source is what their first recorded visit says (a link tag or a referring site), otherwise their
   answer at sign-up. Your own and test accounts are left out. */
(function () {
  'use strict';
  var A = null, root = null, G = null, DAYS = 30, CH = null, no = 0, DAYMS = 86400000;
  var CHANNEL = {
    chatgpt: 'ChatGPT', perplexity: 'Perplexity', gemini: 'Gemini', copilot: 'Copilot', claude: 'Claude', google: 'Google',
    other_search: 'Other search engines', search: 'A search engine (their answer)', facebook: 'Facebook', instagram: 'Instagram',
    tiktok: 'TikTok', youtube: 'YouTube', x: 'X', linkedin: 'LinkedIn', reddit: 'Reddit', whatsapp: 'WhatsApp', telegram: 'Telegram',
    linktree: 'Linktree', email: 'Email', campaign: 'Other tagged links', site: 'Other websites', word_of_mouth: 'A friend or family member',
    school: 'Their school or teacher', other: 'Somewhere else (their answer)', direct: 'Typed the address or a saved link', unknown: 'Not known'
  };
  var STAGE = { signed_up: 'Created an account', confirmed: 'Confirmed their email', profile: 'Finished their profile', active: 'Used the dashboard',
    booked: 'Booked a class or a place', attended: 'Came to a live class', paid: 'Paid', paying: 'Paying now' };
  var COLS = [['visits', 'Visits'], ['signups', 'Sign-ups'], ['confirmed', 'Confirmed'], ['profile', 'Profile'], ['active', 'Used it'],
    ['booked', 'Booked'], ['attended', 'Came to class'], ['paid', 'Paid'], ['paying_now', 'Paying now']];

  function esc(s) { return A.esc(s); }
  function real() { return A.mode() === 'real'; }
  function chName(c) { return CHANNEL[c] || A.cap(String(c || 'Not known').replace(/_/g, ' ')); }
  function eur(n) { return (Number(n) || 0).toLocaleString('en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: (Number(n) || 0) % 1 ? 2 : 0 }); }
  function pct(a, b) { return b ? Math.round(100 * a / b) + '%' : '–'; }
  function day(d) { return A.fmt(d + 'T12:00:00', { day: 'numeric', month: 'short' }); }
  function when(at) { return A.fmt(at, { day: 'numeric', month: 'short', year: 'numeric' }); }
  function loading() { return '<div class="rd-loading"><div class="loader" style="--w:56px" role="img" aria-label="Loading">' + A.loaderInner() + '</div></div>'; }
  function stat(n, label) { return '<div class="ac-stat"><b>' + esc(String(n)) + '</b><span>' + esc(label) + '</span></div>'; }
  function seg(cur) {
    return '<div class="feed-tools" role="group" aria-label="Period">' + [[7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '12 months']].map(function (o) {
      return '<button type="button" data-gr-days="' + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + esc(o[1]) + '</button>';
    }).join('') + '</div>';
  }

  /* ---------- Sample data (preview) ---------- */
  function sample() {
    var n = Date.now(), days = [];
    for (var k = DAYS - 1; k >= 0; k--) days.push({ day: new Date(n - k * DAYMS).toISOString().slice(0, 10), visits: Math.round(30 + 14 * Math.sin(k / 2) + (k % 5) * 3) });
    var at = function (h) { return new Date(n - h * 3600000).toISOString(); };
    return { sample: true, since: new Date(n - DAYS * DAYMS).toISOString(), counting_since: days[0].day,
      channels: [
        { channel: 'chatgpt', visits: 412, signups: 31, confirmed: 30, profile: 28, active: 26, booked: 6, attended: 4, paid: 3, paying_now: 3, revenue_eur: 446 },
        { channel: 'google', visits: 233, signups: 9, confirmed: 9, profile: 8, active: 7, booked: 2, attended: 1, paid: 1, paying_now: 1, revenue_eur: 64 },
        { channel: 'instagram', visits: 120, signups: 4, confirmed: 4, profile: 3, active: 3, booked: 1, attended: 1, paid: 0, paying_now: 0, revenue_eur: 0 },
        { channel: 'word_of_mouth', visits: 0, signups: 3, confirmed: 3, profile: 3, active: 3, booked: 2, attended: 2, paid: 2, paying_now: 2, revenue_eur: 218 },
        { channel: 'direct', visits: 301, signups: 2, confirmed: 2, profile: 2, active: 1, booked: 0, attended: 0, paid: 0, paying_now: 0, revenue_eur: 0 },
        { channel: 'facebook', visits: 96, signups: 0, confirmed: 0, profile: 0, active: 0, booked: 0, attended: 0, paid: 0, paying_now: 0, revenue_eur: 0 }
      ],
      days: days,
      landings: [{ landing: '/', visits: 520 }, { landing: '/english-course-online', visits: 211 }, { landing: '/careers', visits: 104 }, { landing: '/blog/german-a1', visits: 66 }],
      countries: [{ country: 'ES', visits: 240 }, { country: 'FR', visits: 190 }, { country: 'PT', visits: 120 }, { country: 'MA', visits: 88 }],
      devices: { phone: 690, desktop: 420, tablet: 52 },
      sites: [{ source: 'lm.facebook.com', channel: 'facebook', first_seen: at(30), first_landing: '/careers', visits: 96 },
        { source: 'instagram / bio', channel: 'instagram', first_seen: at(200), first_landing: '/', visits: 120 },
        { source: 'google.com', channel: 'google', first_seen: at(900), first_landing: '/corporate', visits: 233 },
        { source: 'chatgpt.com', channel: 'chatgpt', first_seen: at(950), first_landing: '/', visits: 412 }],
      teachers: [{ channel: 'facebook', applications: 7 }, { channel: 'chatgpt', applications: 2 }, { channel: 'google', applications: 1 }],
      people: [
        { student_id: 's1', name: 'Marco Rossi', created_at: at(5), channel: 'chatgpt', site: 'chatgpt.com', landing_path: '/', language: 'English', level: 'B1', stage: 'paying', revenue_eur: 179 },
        { student_id: 's2', name: 'Aya Benali', created_at: at(30), channel: 'google', site: 'google.com', landing_path: '/english-course-online', language: 'English', level: 'A2', stage: 'booked', revenue_eur: 0 },
        { student_id: 's3', name: 'Lea Martin', created_at: at(60), channel: 'word_of_mouth', heard_from: 'friend', language: 'German', level: 'A1', stage: 'paid', revenue_eur: 82 },
        { student_id: 's4', name: 'Juan Pérez', created_at: at(80), channel: 'instagram', site: 'instagram / bio', landing_path: '/', language: 'German', level: 'A1', stage: 'active', revenue_eur: 0 }
      ] };
  }

  /* ---------- The page ---------- */
  function totals(list) {
    var t = { revenue_eur: 0 };
    COLS.forEach(function (c) { t[c[0]] = 0; });
    list.forEach(function (r) { COLS.forEach(function (c) { t[c[0]] += Number(r[c[0]]) || 0; }); t.revenue_eur += Number(r.revenue_eur) || 0; });
    return t;
  }
  function sourcesCard(g, i) {
    var list = (g.channels || []).slice(), t = totals(list);
    var head = '<tr><th>Source</th>' + COLS.map(function (c) { return '<th class="r">' + esc(c[1]) + '</th>'; }).join('') + '<th class="r">Revenue</th><th class="r">Sign-up to paid</th></tr>';
    var row = function (r, total) {
      var sel = !total && CH === r.channel;
      var name = total ? 'Everyone' : chName(r.channel);
      return '<tr' + (total ? ' class="gr-total"' : ' data-gr-ch="' + esc(r.channel) + '" tabindex="0" aria-selected="' + sel + '"' + (sel ? ' class="is-new"' : '')) + '><td><b>' + esc(name) + '</b></td>' +
        COLS.map(function (c) { return '<td class="r">' + esc(A.num(Number(r[c[0]]) || 0)) + '</td>'; }).join('') +
        '<td class="r">' + esc(eur(r.revenue_eur)) + '</td><td class="r">' + esc(pct(Number(r.paid) || 0, Number(r.signups) || 0)) + '</td></tr>';
    };
    return '<section class="card span-12" style="--i:' + i + '"><h2 class="t-h2">By source</h2>' +
      '<p class="t-small" style="margin-top:6px">Visits in the period, and the learners who signed up in it: how far they have got so far. Click a source to see its people below.</p>' +
      (list.length ? '<div class="dt-wrap"><table class="dt gr-table"><thead>' + head + '</thead><tbody>' + list.map(function (r) { return row(r, false); }).join('') + row(t, true) + '</tbody></table></div>'
        : '<p class="t-body" style="margin-top:8px">No visits or sign-ups in this period.</p>') + '</section>';
  }
  function daysBars(g) {
    var by = {}, out = [], n = Math.min(DAYS, 90), today = new Date();
    (g.days || []).forEach(function (d) { by[String(d.day).slice(0, 10)] = Number(d.visits) || 0; });
    for (var k = n - 1; k >= 0; k--) { var d = new Date(today.getTime() - k * DAYMS).toISOString().slice(0, 10); out.push([d, by[d] || 0]); }
    var max = Math.max.apply(null, out.map(function (x) { return x[1]; }).concat([1]));
    return '<div class="bars" role="img" aria-label="Visits each day">' + out.map(function (x) {
      return '<i style="--h:' + Math.round(x[1] / max * 100) + '%" title="' + esc(day(x[0]) + ': ' + x[1] + (x[1] === 1 ? ' visit' : ' visits')) + '"></i>';
    }).join('') + '</div><div class="bars-axis"><span>' + esc(day(out[0][0])) + '</span><span>Today</span></div>';
  }
  function countList(list, label, value) {
    return '<div class="tt-week">' + list.map(function (r) {
      return '<div class="tt-row tt-row--wide"><span class="tt-row__time">' + esc(A.num(value(r))) + '</span><span><b>' + esc(label(r)) + '</b></span></div>';
    }).join('') + '</div>';
  }
  function countryName(c) { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c) || c; } catch (e) { return c; } }
  function visitsCards(g, i) {
    var visits = (g.days || []).reduce(function (s, d) { return s + (Number(d.visits) || 0); }, 0);
    var html = '<section class="card span-6" style="--i:' + i + '"><h2 class="t-h2">Visits each day</h2><p class="t-small" style="margin-top:6px">' +
      esc(A.num(visits) + (visits === 1 ? ' arrival' : ' arrivals') + ' from outside the site in the period. Moving between pages and reloading are not counted.') + '</p>' +
      (visits ? daysBars(g) : '<p class="t-body" style="margin-top:8px">No visits counted in this period yet.</p>') + '</section>';
    html += '<section class="card span-6" style="--i:' + (i + 1) + '"><h2 class="t-h2">Pages people land on</h2>' +
      ((g.landings || []).length ? countList(g.landings, function (r) { return r.landing === '/' ? 'Home page' : r.landing; }, function (r) { return r.visits; })
        : '<p class="t-body" style="margin-top:8px">Nothing counted yet.</p>') + '</section>';
    var sites = g.sites || [];
    html += '<section class="card span-6" style="--i:' + (i + 2) + '"><h2 class="t-h2">Places that sent visitors</h2><p class="t-small" style="margin-top:6px">Every website, app or tagged link that ever sent someone, newest first. The first visit from a new one also alerts you on Telegram.</p>' +
      (sites.length ? '<div class="tt-week">' + sites.map(function (s) {
        return '<div class="tt-row tt-row--wide"><span class="tt-row__time">' + esc(A.num(Number(s.visits) || 0)) + '</span><span><b>' + esc(s.source) + '</b><small>' +
          esc(chName(s.channel) + '. First seen ' + when(s.first_seen) + (s.first_landing ? ', on ' + (s.first_landing === '/' ? 'the home page' : s.first_landing) : '') + '. Visits in the period on the left.') + '</small></span></div>';
      }).join('') + '</div>' : '<p class="t-body" style="margin-top:8px">None yet.</p>') + '</section>';
    var dev = g.devices || {}, devs = ['phone', 'desktop', 'tablet', 'unknown'].filter(function (k) { return dev[k]; });
    html += '<section class="card span-6" style="--i:' + (i + 3) + '"><h2 class="t-h2">Countries and devices</h2>' +
      ((g.countries || []).length ? countList(g.countries, function (r) { return countryName(r.country); }, function (r) { return r.visits; }) : '<p class="t-body" style="margin-top:8px">No countries counted yet.</p>') +
      (devs.length ? '<p class="t-small" style="margin-top:12px">' + esc(devs.map(function (k) { return A.num(dev[k]) + ' on ' + (k === 'unknown' ? 'an unknown device' : k === 'phone' ? 'a phone' : k === 'tablet' ? 'a tablet' : 'a computer'); }).join(', ') + '.') + '</p>' : '') + '</section>';
    return html;
  }
  function teachersCard(g, i) {
    var list = g.teachers || [];
    var n = list.reduce(function (s, r) { return s + (Number(r.applications) || 0); }, 0);
    return '<section class="card span-6" style="--i:' + i + '"><h2 class="t-h2">Teacher applications by source</h2><p class="t-small" style="margin-top:6px">' +
      esc(A.num(n) + (n === 1 ? ' application' : ' applications') + ' in the period. Teachers are left out of the learner figures.') + '</p>' +
      (list.length ? countList(list, function (r) { return chName(r.channel); }, function (r) { return r.applications; }) : '<p class="t-body" style="margin-top:8px">None in this period.</p>') + '</section>';
  }
  function detail(p) {
    var bits = [];
    if (p.site) bits.push('from ' + p.site);
    if (p.campaign) bits.push('campaign ' + p.campaign);
    if (p.landing_path) bits.push('landed on ' + (p.landing_path === '/' ? 'the home page' : p.landing_path));
    return bits.join(', ');
  }
  function peopleCard(g, i) {
    var all = g.people || [], list = CH ? all.filter(function (p) { return p.channel === CH; }) : all;
    var title = CH ? 'People from ' + chName(CH) : 'People who signed up';
    var html = '<section class="card span-6" style="--i:' + i + '" data-gr-people><div class="panel-h"><h2 class="t-h2">' + esc(title) + '</h2>' +
      (CH ? '<button class="btn btn--ghost btn--sm" type="button" data-gr-all>Show everyone</button>' : '') + '</div>' +
      '<p class="t-small" style="margin-top:6px">' + esc(A.num(list.length) + (list.length === 1 ? ' learner' : ' learners') + ', newest first, with the furthest step each has reached.') + '</p>';
    if (!list.length) return html + '<p class="t-body" style="margin-top:8px">Nobody in this period.</p></section>';
    return html + '<div class="tt-week">' + list.slice(0, 150).map(function (p) {
      var course = [p.language, p.level].filter(Boolean).join(' ');
      var small = [STAGE[p.stage] || p.stage, Number(p.revenue_eur) ? eur(p.revenue_eur) + ' paid' : '', CH ? '' : chName(p.channel), detail(p), course].filter(Boolean).join('. ') + '.';
      var inner = '<span class="tt-row__time">' + esc(A.fmt(p.created_at, { day: 'numeric', month: 'short' })) + '</span><span><b>' + esc(p.name || p.email || 'A learner') + '</b><small>' + esc(small) + '</small></span>';
      return p.student_id ? '<a class="tt-row tt-row--wide" href="#/students/' + esc(p.student_id) + '">' + inner + '</a>' : '<div class="tt-row tt-row--wide">' + inner + '</div>';
    }).join('') + '</div></section>';
  }
  function view() {
    var g = G, list = g.channels || [], t = totals(list);
    var counting = g.counting_since ? 'Visits are counted without cookies since ' + when(g.counting_since + 'T12:00:00') + '.' : 'Visits are counted without cookies from today.';
    var html = '<div class="view__head"><div><h1 class="t-h1">Growth</h1><p class="t-lead">Where learners come from, from their first visit to paying. ' + esc(counting) +
      ' A learner\u2019s source is what their first visit showed (a tagged link or the site that sent them), otherwise what they answered at sign-up.</p></div></div>';
    html += '<div class="grid rise"><section class="card span-12" style="--i:0"><div class="panel-h"><h2 class="t-h2">The period</h2>' + seg(DAYS) + '</div><div class="ac-stats">' +
      stat(A.num(t.visits), 'visits') + stat(A.num(t.signups), 'learners signed up') + stat(A.num(t.booked), 'booked a class or a place') +
      stat(A.num(t.paid), 'paid') + stat(eur(t.revenue_eur), 'paid by them so far') + '</div></section>';
    html += sourcesCard(g, 1);
    html += visitsCards(g, 2);
    html += peopleCard(g, 6) + teachersCard(g, 7);
    if (g.sample) html += '<p class="t-tiny span-12">This is sample data.</p>';
    return html + '</div>';
  }
  function paint() { if (root && G) root.innerHTML = view(); }
  function wire() {
    if (root.__gr) return;
    root.__gr = true;
    var pick = function (tr) { var c = tr.getAttribute('data-gr-ch'); CH = CH === c ? null : c; paint(); var p = root.querySelector('[data-gr-people]'); if (p && CH) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    root.addEventListener('click', function (e) {
      var d = e.target.closest('[data-gr-days]');
      if (d) { var v = +d.getAttribute('data-gr-days'); if (v !== DAYS) { DAYS = v; CH = null; load(); } return; }
      if (e.target.closest('[data-gr-all]')) { CH = null; paint(); return; }
      var tr = e.target.closest('tr[data-gr-ch]');
      if (tr) pick(tr);
    });
    root.addEventListener('keydown', function (e) {
      var tr = e.target.closest && e.target.closest('tr[data-gr-ch]');
      if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(tr); }
    });
  }
  function load() {
    var my = ++no;
    if (root) root.innerHTML = loading();
    var get = real() ? window.AlimunData.adminGrowth(DAYS) : Promise.resolve(sample());
    return get.then(function (g) {
      if (my !== no) return { stale: true };
      G = g || sample(); paint(); wire();
      return { title: 'Growth' };
    }, function (e) {
      if (my === no) root.innerHTML = '<div class="card"><p class="t-body">Growth did not load: ' + esc((e && e.message) || 'please try again') + '.</p></div>';
      return { stale: true };
    });
  }
  function mount(v, parts, helpers) { A = helpers; root = v; return load(); }
  window.AlimunAdminGrowth = { mount: mount, reset: function () { no++; } };
})();
