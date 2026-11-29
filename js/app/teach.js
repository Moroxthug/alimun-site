/* Alimun teacher dashboard (docs/DASHBOARD_PLAN.md, step 15), page /app/teach.
   Part 1: the shell (same look as the student dashboard: sidebar on desktop, bottom bar plus "More" on phones) and
   Today: the next class with Start, what needs doing (notes to write, homework to mark, messages, 1:1 notes), the
   next seven days, the teacher's classes and the homework waiting longest. Sections of later parts show their character
   and say which part builds them. Signed in as an approved teacher it reads their own data (AlimunData.teacherToday);
   a teacher still being reviewed sees that; anyone else, or ?sample=1, sees a sample. Text: app_t_* keys. */
(function () {
  'use strict';
  var Cast = window.AlimunCast;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  /* ---------- Language ---------- */
  var LANGS = ['en', 'es', 'fr', 'de', 'pt', 'it', 'zh', 'ar', 'ma'];
  var LOCALES = { en: 'en-GB', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-PT', it: 'it-IT', zh: 'zh-CN', ar: 'ar', ma: 'fr-MA' };
  var lang = (function () {
    var q = (location.search.match(/[?&]lang=([a-z]{2})/) || [])[1];
    if (q && LANGS.indexOf(q) > -1) return q;
    try { var s = localStorage.getItem('alimun-lang'); if (s && LANGS.indexOf(s) > -1) return s; } catch (e) { /* storage blocked */ }
    var b = (navigator.language || 'en').slice(0, 2);
    return LANGS.indexOf(b) > -1 ? b : 'en';
  })();
  var locale = LOCALES[lang];

  function loadScript(src) {
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = resolve;
      document.head.appendChild(s);
    });
  }
  function loadText() {
    var files = ['/js/i18n/en.app.js'];
    if (lang !== 'en') files.push('/js/i18n/' + lang + '.app.js');
    return Promise.all(files.map(loadScript));
  }
  function t(key, vars) {
    var T = window.ALIMUN_TRANSLATIONS || {};
    var s = (T[lang] && T[lang][key]) || (T.en && T.en[key]) || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    return s;
  }
  /* Every plural form written out, so the translation split files them with the dashboard text */
  var PLURALS = {
    app_t_notes_n: ['app_t_notes_n_zero', 'app_t_notes_n_one', 'app_t_notes_n_two', 'app_t_notes_n_few', 'app_t_notes_n_many', 'app_t_notes_n_other'],
    app_t_grade_n: ['app_t_grade_n_zero', 'app_t_grade_n_one', 'app_t_grade_n_two', 'app_t_grade_n_few', 'app_t_grade_n_many', 'app_t_grade_n_other'],
    app_t_unread_n: ['app_t_unread_n_zero', 'app_t_unread_n_one', 'app_t_unread_n_two', 'app_t_unread_n_few', 'app_t_unread_n_many', 'app_t_unread_n_other'],
    app_t_students_n: ['app_t_students_n_zero', 'app_t_students_n_one', 'app_t_students_n_two', 'app_t_students_n_few', 'app_t_students_n_many', 'app_t_students_n_other'],
    app_t_classes_n: ['app_t_classes_n_zero', 'app_t_classes_n_one', 'app_t_classes_n_two', 'app_t_classes_n_few', 'app_t_classes_n_many', 'app_t_classes_n_other'],
    app_pg_words: ['app_pg_words_zero', 'app_pg_words_one', 'app_pg_words_two', 'app_pg_words_few', 'app_pg_words_many', 'app_pg_words_other'],
    app_pg_words_of: ['app_pg_words_of_zero', 'app_pg_words_of_one', 'app_pg_words_of_two', 'app_pg_words_of_few', 'app_pg_words_of_many', 'app_pg_words_of_other'],
    app_pg_days: ['app_pg_days_zero', 'app_pg_days_one', 'app_pg_days_two', 'app_pg_days_few', 'app_pg_days_many', 'app_pg_days_other'],
    app_pg_n_answers: ['app_pg_n_answers_zero', 'app_pg_n_answers_one', 'app_pg_n_answers_two', 'app_pg_n_answers_few', 'app_pg_n_answers_many', 'app_pg_n_answers_other'],
    app_pg_n_pieces: ['app_pg_n_pieces_zero', 'app_pg_n_pieces_one', 'app_pg_n_pieces_two', 'app_pg_n_pieces_few', 'app_pg_n_pieces_many', 'app_pg_n_pieces_other'],
    app_pg_n_papers: ['app_pg_n_papers_zero', 'app_pg_n_papers_one', 'app_pg_n_papers_two', 'app_pg_n_papers_few', 'app_pg_n_papers_many', 'app_pg_n_papers_other'],
    app_pg_n_hw: ['app_pg_n_hw_zero', 'app_pg_n_hw_one', 'app_pg_n_hw_two', 'app_pg_n_hw_few', 'app_pg_n_hw_many', 'app_pg_n_hw_other'],
    app_ts_r_idle: ['app_ts_r_idle_zero', 'app_ts_r_idle_one', 'app_ts_r_idle_two', 'app_ts_r_idle_few', 'app_ts_r_idle_many', 'app_ts_r_idle_other'],
    app_hw_words: ['app_hw_words_zero', 'app_hw_words_one', 'app_hw_words_two', 'app_hw_words_few', 'app_hw_words_many', 'app_hw_words_other'],
    app_pr_teacher_n: ['app_pr_teacher_n_zero', 'app_pr_teacher_n_one', 'app_pr_teacher_n_two', 'app_pr_teacher_n_few', 'app_pr_teacher_n_many', 'app_pr_teacher_n_other'],
    app_tm2_problems: ['app_tm2_problems_zero', 'app_tm2_problems_one', 'app_tm2_problems_two', 'app_tm2_problems_few', 'app_tm2_problems_many', 'app_tm2_problems_other'],
    app_tm2_drafted_n: ['app_tm2_drafted_n_zero', 'app_tm2_drafted_n_one', 'app_tm2_drafted_n_two', 'app_tm2_drafted_n_few', 'app_tm2_drafted_n_many', 'app_tm2_drafted_n_other'],
    app_t_classes_taught_n: ['app_t_classes_taught_n_zero', 'app_t_classes_taught_n_one', 'app_t_classes_taught_n_two', 'app_t_classes_taught_n_few', 'app_t_classes_taught_n_many', 'app_t_classes_taught_n_other'],
    app_tp_oto_n: ['app_tp_oto_n_zero', 'app_tp_oto_n_one', 'app_tp_oto_n_two', 'app_tp_oto_n_few', 'app_tp_oto_n_many', 'app_tp_oto_n_other'],
    app_ms_new: ['app_ms_new_zero', 'app_ms_new_one', 'app_ms_new_two', 'app_ms_new_few', 'app_ms_new_many', 'app_ms_new_other'],
    app_tc_created_n: ['app_tc_created_n_zero', 'app_tc_created_n_one', 'app_tc_created_n_two', 'app_tc_created_n_few', 'app_tc_created_n_many', 'app_tc_created_n_other'],
    app_t_oto_notes_n: ['app_t_oto_notes_n_zero', 'app_t_oto_notes_n_one', 'app_t_oto_notes_n_two', 'app_t_oto_notes_n_few', 'app_t_oto_notes_n_many', 'app_t_oto_notes_n_other']
  };
  var plural = window.Intl && Intl.PluralRules ? new Intl.PluralRules(locale) : null;
  function tn(key, n, vars) {
    var T = window.ALIMUN_TRANSLATIONS || {};
    var cat = plural ? plural.select(n) : (n === 1 ? 'one' : 'other');
    var k = PLURALS[key].filter(function (f) { return f === key + '_' + cat; })[0];
    if (!k || !((T[lang] && T[lang][k]) || (T.en && T.en[k]))) k = key + '_other';
    var v = { n: new Intl.NumberFormat(locale).format(n) };
    for (var x in vars || {}) v[x] = vars[x];
    return t(k, v);
  }
  function cap(s) { s = String(s || ''); return s.charAt(0).toLocaleUpperCase(locale) + s.slice(1); }
  function languageName(english) {
    var code = window.AlimunData && AlimunData.langCode(english);
    try { if (code && Intl.DisplayNames) return cap(new Intl.DisplayNames([locale], { type: 'language' }).of(code)); } catch (e) { /* old browser */ }
    return english || '';
  }
  function listOf(items) {
    try { if (Intl.ListFormat) return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items); } catch (e) { /* old browser */ }
    return items.join(', ');
  }
  function fmt(d, o) { return new Intl.DateTimeFormat(locale, o).format(new Date(d)); }

  /* Line icons: the student dashboard's set, plus students and payouts */
  var P = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var ICONS = {
    book: '<path d="M12 6.5C10.4 5 8.2 4.5 4 4.8v13.4c4.2-.3 6.4.2 8 1.8 1.6-1.6 3.8-2.1 8-1.8V4.8c-4.2-.3-6.4.2-8 1.7z"/><path d="M12 6.5V20"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
    classes: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10.5 5-3v9l-5-3"/>',
    students: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="16.8" cy="9.5" r="2.5"/><path d="M15.5 14.6c2.6-.3 4.4 1.3 5 4.4"/>',
    homework: '<path d="M14.5 4.5 19.5 9.5 9 20H4v-5z"/><path d="m12.5 6.5 5 5"/>',
    material: '<path d="M12 6.5C10.4 5 8.2 4.5 4 4.8v13.4c4.2-.3 6.4.2 8 1.8 1.6-1.6 3.8-2.1 8-1.8V4.8c-4.2-.3-6.4.2-8 1.7z"/><path d="M12 6.5V20"/>',
    messages: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.2A8 8 0 1 1 20 12z"/>',
    payouts: '<rect x="3" y="6.5" width="18" height="12" rx="2.5"/><path d="M3 10.5h18M7 15h3"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    help: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="m6 6 3.5 3.5M14.5 14.5 18 18M18 6l-3.5 3.5M9.5 14.5 6 18"/>',
    support: '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="3.5" y="13" width="4" height="6" rx="1.6"/><rect x="16.5" y="13" width="4" height="6" rx="1.6"/><path d="M18.5 19c0 1.3-1.6 2-4 2H13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    question: '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.5a2.4 2.4 0 0 1 4.7.7c0 1.6-2.4 2.1-2.4 3.6"/><path d="M12 16.8h.01"/>'
  };
  function loaderInner() {
    return '<div class="whirl whirl--outer"></div><div class="whirl whirl--inner"></div><div class="spark"></div>' +
      '<div class="mark"><svg viewBox="290 360 445 445" aria-hidden="true">' + Cast.logoPath +
      '<circle fill="#d5af33" cx="453" cy="605" r="19"/><circle fill="#d5af33" cx="574" cy="605" r="19"/></svg></div>';
  }
  function icon(name) { return '<svg class="i-' + name + '" viewBox="0 0 24 24" ' + P + ' aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>'; }

  /* ---------- Sections ---------- */
  var ROUTES = [
    { id: 'today', label: 'app_t_nav_today', icon: 'home', group: 'teach' },
    { id: 'classes', label: 'app_t_nav_classes', icon: 'classes', group: 'teach', part: 2, art: 'mug', tint: 'leaf', kind: 'think', text: 'app_t_soon_classes_text', bub: 'app_t_soon_classes_bub' },
    { id: 'students', label: 'app_t_nav_students', icon: 'students', group: 'teach', part: 3, art: 'parrot', tint: 'mint', kind: 'say', text: 'app_t_soon_students_text', bub: 'app_t_soon_students_bub' },
    { id: 'homework', label: 'app_t_nav_homework', icon: 'homework', group: 'teach', part: 4, art: 'monster', tint: 'coral', kind: 'say', text: 'app_t_soon_homework_text', bub: 'app_t_soon_homework_bub' },
    { id: 'lessons', label: 'app_t_nav_lessons', icon: 'book', group: 'make' },
    { id: 'material', label: 'app_t_nav_material', icon: 'material', group: 'make', part: 5, art: 'owl', tint: 'sun', kind: 'think', text: 'app_t_soon_material_text', bub: 'app_t_soon_material_bub' },
    { id: 'messages', label: 'app_t_nav_messages', icon: 'messages', group: 'account', part: 6, art: 'alien', tint: 'mint', kind: 'say', text: 'app_t_soon_messages_text', bub: 'app_t_soon_messages_bub' },
    { id: 'payouts', label: 'app_t_nav_payouts', icon: 'payouts', group: 'account', part: 6, art: 'suitcase', tint: 'sun', kind: 'think', text: 'app_t_soon_payouts_text', bub: 'app_t_soon_payouts_bub' },
    { id: 'settings', label: 'app_t_nav_settings', icon: 'settings', group: 'account', part: 6, art: 'cat', tint: 'bone', kind: 'think', text: 'app_t_soon_settings_text', bub: 'app_t_soon_settings_bub' },
    { id: 'tour', label: 'app_tour_nav', icon: 'play', group: 'account' },
    { id: 'help', label: 'app_nav_help', icon: 'help', group: 'account' },
    { id: 'support', label: 'app_nav_support', icon: 'support', group: 'account' }
  ];
  var GROUPS = { teach: 'app_t_group_teach', make: 'app_t_group_make', account: 'app_t_group_account' };
  var TINTS = { sun: 'var(--t-sun)', mint: 'var(--t-mint)', coral: 'var(--t-coral)', leaf: 'var(--t-lime)', bone: 'var(--bone)' };
  var BAR = ['today', 'classes', 'students', 'homework'];
  var byId = {}; ROUTES.forEach(function (r) { byId[r.id] = r; });
  var TIERS = { community: 'app_tier_community', focused: 'app_tier_focused', intensive: 'app_tier_intensive', onetoone: 'app_tier_onetoone', private: 'app_tier_private', daily: 'app_tier_daily' };
  var DAYS = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };

  var app, view, top, sheet, loadingScreen;
  var D = null;
  var mode = 'sample'; /* 'real', 'sample' (signed out), 'forced' (?sample=1), 'noprofile', 'admin', 'pending', 'error' */

  var MIN = 60000, HOUR = 3600000, DAY = 86400000;
  function firstName(n) { n = String(n || '').trim().split(/\s+/)[0] || ''; return cap(n); }
  function initials(n) {
    var p = String(n || '').trim().split(/\s+/).filter(Boolean);
    return ((p[0] || '').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toLocaleUpperCase(locale) || 'A';
  }
  function cohortOf(id) { return (D.cohorts || []).filter(function (c) { return c.id === id; })[0] || {}; }
  function className(co) {
    var n = (languageName(co.language) + ' ' + (co.level || '')).trim();
    return TIERS[co.tier] ? t('app_t_class_tier', { course: n, tier: t(TIERS[co.tier]) }) : n;
  }
  function time(d) { return fmt(d, { hour: '2-digit', minute: '2-digit' }); }
  function dayName(d) {
    var x = new Date(d), today = new Date(); today.setHours(0, 0, 0, 0);
    var days = Math.round((new Date(x).setHours(0, 0, 0, 0) - today) / DAY);
    if (days >= -1 && days <= 1) return cap(new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day'));
    return cap(fmt(x, days > 1 && days < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' }));
  }
  function relative(ms) {
    var rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
    var a = Math.abs(ms), s = ms < 0 ? -1 : 1;
    if (a < HOUR) return rtf.format(s * Math.max(1, Math.round(a / MIN)), 'minute');
    if (a < DAY) return rtf.format(s * Math.round(a / HOUR), 'hour');
    return rtf.format(s * Math.round(a / DAY), 'day');
  }
  function weekday(n) { return fmt(Date.UTC(2024, 0, 7 + n, 12), { weekday: 'long', timeZone: 'UTC' }); }
  function browserZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }

  /* ---------- Shell ---------- */
  function navLinks() {
    var html = '';
    Object.keys(GROUPS).forEach(function (g) {
      html += '<div class="nav__group"><div class="nav__label">' + esc(t(GROUPS[g])) + '</div>';
      ROUTES.filter(function (r) { return r.group === g; }).forEach(function (r) {
        html += '<a href="#/' + r.id + '" data-route="' + r.id + '">' + icon(r.icon) + '<span>' + esc(t(r.label)) + '</span></a>';
      });
      html += '</div>';
    });
    return html;
  }
  function renderShell() {
    var tp = D.teacher || {}, students = (D.cohorts || []).reduce(function (n, c) { return n + (c.enrolled_count || 0); }, 0);
    app.innerHTML =
      '<a class="skip" href="#view">' + esc(t('app_skip')) + '</a>' +
      '<aside class="side" aria-label="' + esc(t('app_main')) + '">' +
        '<a class="brand" href="#/today" aria-label="' + esc(t('app_home_link')) + '">' + Cast.book('idle') + Cast.wordmark() + '</a>' +
        '<nav class="nav" aria-label="' + esc(t('app_sections')) + '">' + navLinks() + '</nav>' +
        '<div class="side__foot"><a class="buddy-card" href="#/classes">' + Cast.drawing('owl') +
          '<div><b>' + esc(tp.full_name || '') + '</b><small>' + esc(tn('app_t_classes_n', (D.cohorts || []).length) + ', ' + tn('app_t_students_n', students)) + '</small></div></a></div>' +
      '</aside>' +
      '<div class="main">' +
        '<header class="top">' +
          '<a class="top__brand" href="#/today" aria-label="' + esc(t('app_home_link')) + '">' + Cast.book('idle') + Cast.wordmark() + '</a>' +
          '<p class="top__title" aria-hidden="true"></p>' +
          '<div class="top__actions">' + (mode === 'pending' ? '' : '<a class="icon-btn" href="#/help" data-pagehelp aria-label="' + esc(t('app_help_page')) + '" title="' + esc(t('app_help_page')) + '">' + icon('question') + '</a>') + (mode === 'pending' ? '' : '<button class="icon-btn" type="button" data-bell aria-label="' + esc(t('app_notifications')) + '">' + icon('bell') + '</button>') + '<a class="avatar" href="#/settings" aria-label="' + esc(t('app_account')) + '">' + esc(initials(tp.full_name)) + '</a></div>' +
        '</header>' +
        '<main class="view" id="view" tabindex="-1"></main>' +
      '</div>' +
      '<nav class="bar" aria-label="' + esc(t('app_sections')) + '">' +
        BAR.map(function (id) { var r = byId[id]; return '<a href="#/' + id + '" data-route="' + id + '">' + icon(r.icon) + '<span>' + esc(t(r.label)) + '</span></a>'; }).join('') +
        '<button type="button" data-more aria-haspopup="dialog" aria-expanded="false">' + icon('more') + '<span>' + esc(t('app_nav_more')) + '</span></button>' +
      '</nav>' +
      '<div class="sheet-scrim" data-close></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(t('app_more_sections')) + '"><div class="sheet__grip"></div><nav class="nav">' + navLinks() + '</nav></div>';
    view = app.querySelector('.view');
    top = app.querySelector('.top');
    sheet = app.querySelector('.sheet');
  }

  /* ---------- Today ---------- */
  function greeting(name) {
    var h = new Date().getHours();
    var g = t(h < 12 ? 'app_greet_morning' : h < 18 ? 'app_greet_afternoon' : 'app_greet_evening');
    return name ? t('app_greet_named', { greeting: g, name: name }) : g;
  }
  function live(s) { return s.status !== 'cancelled' && s.status !== 'completed'; }
  function isOpen(s) { var a = new Date(s.at).getTime(), now = Date.now(); return s.status === 'live' || (now >= a - 15 * MIN && now <= a + 90 * MIN); }
  function nextSession() { var now = Date.now(); return (D.sessions || []).filter(function (s) { return live(s) && new Date(s.at).getTime() + 90 * MIN > now; })[0] || null; }
  /* Classes that have ended (an hour after the start) without published notes, in the last two weeks */
  function notesDue() {
    var now = Date.now();
    return (D.sessions || []).filter(function (s) { return s.status !== 'cancelled' && new Date(s.at).getTime() + HOUR < now && s.notes !== 'published'; });
  }
  function otoNotesDue() { var now = Date.now(); return (D.oto || []).filter(function (b) { return b.status === 'booked' && !b.noted && new Date(b.at).getTime() < now; }); }

  function checkIn(btn) {
    var id = btn.getAttribute('data-checkin'), msg = app.querySelector('[data-checkin-msg]'), s = (D.sessions || []).filter(function (x) { return x.id === id; })[0];
    if (mode !== 'real') { if (s) s.checkedIn = new Date().toISOString(); render(current, false); return; }
    btn.disabled = true;
    window.AlimunData.teacherCheckIn(id).then(function (r) { if (s) s.checkedIn = r.checked_in_at || new Date().toISOString(); render(current, false); },
      function () { btn.disabled = false; if (msg) msg.textContent = t('app_t_checkin_err'); });
  }
  function nextCard() {
    var s = nextSession();
    var head = '<section class="card card--forest span-8' + (s ? '' : ' card--center') + '" style="--i:1" aria-labelledby="h-next">';
    if (!s) {
      var none = (D.cohorts || []).length ? ['app_t_next_none_h', 'app_t_next_none_p'] : ['app_t_next_noclass_h', 'app_t_next_noclass_p'];
      return head + '<div class="card__row card__row--split"><div><h2 class="t-h1" id="h-next">' + esc(t(none[0])) + '</h2>' +
        '<p class="t-lead" style="margin-top:12px">' + esc(t(none[1])) + '</p></div><div class="card__art card__art--lg">' + Cast.drawing('mug') + '</div></div></section>';
    }
    var co = cohortOf(s.cohortId), start = new Date(s.at).getTime(), now = Date.now(), open = isOpen(s);
    var when = s.status === 'live' ? t('app_t_live_now') : start > now ? t('app_t_starts', { when: relative(start - now) }) : t('app_t_started');
    var btn = !open ? '' : mode === 'real'
      ? '<a class="btn btn--lime" href="#/classes/live/' + esc(s.id) + '" data-start>' + icon('play') + esc(t('app_t_start')) + '</a>'
      : '<button class="btn btn--lime" type="button" data-start-sample>' + icon('play') + esc(t('app_t_start')) + '</button>';
    /* Check-in (owner, 13 Nov 2026): from an hour before; at least 5 minutes before the start, or the owner is told */
    var canCheck = s.status !== 'cancelled' && now >= start - HOUR && now <= start + HOUR;
    var check = s.checkedIn ? '<p class="t-small tc-check is-done" role="status">' + esc(t('app_t_checked_in', { time: time(s.checkedIn) })) + '</p>'
      : canCheck ? '<div class="tc-check"><button class="btn btn--on-forest" type="button" data-checkin="' + esc(s.id) + '">' + esc(t('app_t_checkin')) + '</button><p class="t-small" data-checkin-msg>' + esc(t('app_t_checkin_hint')) + '</p></div>'
      : start - now < 24 * HOUR ? '<p class="t-small tc-check">' + esc(t('app_t_checkin_later')) + '</p>' : '';
    return head + '<h2 class="t-h1" id="h-next">' + esc(t('app_t_next_when', { day: dayName(s.at), time: time(s.at) })) + '</h2>' +
      '<p class="t-lead" style="margin-top:12px">' + esc(t('app_t_next_line', { class: className(co), students: tn('app_t_students_n', co.enrolled_count || 0), when: when })) + '</p>' +
      check +
      '<div class="btn-row" style="margin-top:26px">' + btn +
        '<a class="btn btn--ghost btn--on-forest" href="#/classes/notes/' + esc(s.id) + '">' + esc(t('app_t_prepare')) + '</a></div></section>';
  }
  function stage() {
    var s = nextSession(), key;
    if (s && isOpen(s)) key = 'app_t_bub_live';
    else if (!notesDue().length && !(D.waiting || []).length) key = 'app_t_bub_clear';
    else key = ['app_t_bub_1', 'app_t_bub_2', 'app_t_bub_3'][new Date().getDate() % 3];
    return '<section class="stage span-4" style="--i:2;background:var(--t-sun)" aria-hidden="true"><div class="bub say">' + esc(t(key)) + '</div>' + Cast.drawing('owl') + '</section>';
  }
  function todo() {
    var items = [], nd = notesDue(), w = D.waiting || [], od = otoNotesDue();
    if (nd.length) {
      var s = nd[nd.length - 1];
      items.push({ art: 'pencil', tint: 'mint', href: '#/classes/notes/' + s.id, h: tn('app_t_notes_n', nd.length), p: t('app_t_notes_p', { class: className(cohortOf(s.cohortId)), day: dayName(s.at) }) });
    }
    if (w.length) items.push({ art: 'monster', tint: 'coral', href: '#/homework/mark/' + w[0].id, h: tn('app_t_grade_n', w.length), p: t('app_t_grade_p', { name: firstName(w[0].student), when: relative(new Date(w[0].at).getTime() - Date.now()) }) });
    if (D.unread) items.push({ art: 'alien', tint: 'sun', href: '#/messages', h: tn('app_t_unread_n', D.unread), p: t('app_t_unread_p') });
    if (od.length) items.push({ art: 'mug', tint: 'leaf', href: '#/classes/oto/' + od[0].id, h: tn('app_t_oto_notes_n', od.length), p: t('app_t_oto_notes_p', { name: firstName(od[0].student) }) });
    if (!items.length) items.push({ art: 'sun', tint: 'leaf', href: '#/material', h: t('app_t_clear_h'), p: t('app_t_clear_p') });
    var span = items.length === 1 ? 12 : items.length === 3 ? 4 : 6;
    return '<h2 class="t-h2 span-12 home__section" style="--i:3">' + esc(t('app_t_todo_h')) + '</h2>' +
      items.map(function (it, i) {
        var art = it.art === 'pencil' && Cast.spot ? Cast.spot('pencil') : Cast.drawing(it.art === 'pencil' ? 'owl' : it.art);
        return '<a class="card card--' + it.tint + ' span-' + span + '" style="--i:' + (4 + i) + '" href="' + it.href + '">' +
          '<div class="card__row"><div class="card__art">' + art + '</div>' +
          '<div><h3 class="t-h3">' + esc(it.h) + '</h3><p class="t-small" style="margin-top:8px">' + esc(it.p) + '</p></div></div></a>';
      }).join('');
  }
  /* The next seven days: classes and 1:1s, day by day */
  function weekCard() {
    var now = Date.now(), end = now + 7 * DAY, ev = [];
    (D.sessions || []).forEach(function (s) {
      var a = new Date(s.at).getTime();
      if (s.status !== 'cancelled' && a + 90 * MIN > now && a < end) { var co = cohortOf(s.cohortId); ev.push({ at: s.at, h: className(co), p: tn('app_t_students_n', co.enrolled_count || 0), href: '#/classes/notes/' + s.id }); }
    });
    (D.oto || []).forEach(function (b) {
      var a = new Date(b.at).getTime();
      if (b.status === 'booked' && a + (b.minutes + 15) * MIN > now && a < end) ev.push({ at: b.at, h: t(b.kind === 'followup' ? 'app_t_oto_followup' : 'app_t_oto_private', { name: b.student }), p: t('app_t_minutes', { n: b.minutes }), href: '#/classes' });
    });
    ev.sort(function (a, b) { return new Date(a.at) - new Date(b.at); });
    var html = '<section class="card span-7" style="--i:8" aria-labelledby="h-week"><h2 class="t-h2" id="h-week">' + esc(t('app_t_week_h')) + '</h2>';
    if (!ev.length) return html + '<p class="t-body" style="margin-top:12px">' + esc(t('app_t_week_none')) + '</p></section>';
    var last = '';
    html += '<div class="tt-week">';
    ev.forEach(function (e) {
      var d = new Date(e.at).toDateString();
      if (d !== last) { html += '<h3 class="t-small tt-week__day">' + esc(dayName(e.at)) + '</h3>'; last = d; }
      html += '<a class="tt-row" href="' + e.href + '"><span class="tt-row__time">' + esc(time(e.at)) + '</span><span><b>' + esc(e.h) + '</b><small>' + esc(e.p) + '</small></span></a>';
    });
    return html + '</div></section>';
  }
  function classesCard() {
    var cos = (D.cohorts || []).filter(function (c) { return c.status !== 'closed' && c.status !== 'cancelled'; });
    var html = '<section class="card span-5" style="--i:9" aria-labelledby="h-classes"><h2 class="t-h2" id="h-classes">' + esc(t('app_t_classes_h')) + '</h2>';
    if (!cos.length) return html + '<p class="t-body" style="margin-top:12px">' + esc(t('app_t_classes_none')) + '</p><div class="btn-row" style="margin-top:18px"><a class="btn btn--primary btn--sm" href="#/classes">' + esc(t('app_t_classes_create')) + '</a></div></section>';
    var bz = browserZone();
    return html + '<div class="tt-week">' + cos.map(function (co) {
      var days = (co.schedule_days || []).map(function (d) { return DAYS[d] != null ? weekday(DAYS[d]) : d; });
      var at = co.schedule_time ? String(co.schedule_time).slice(0, 5) : '';
      var when = days.length && at ? t('app_t_schedule', { days: listOf(days), time: at }) + (co.timezone && co.timezone !== bz ? ' (' + co.timezone.replace(/_/g, ' ') + ')' : '') : '';
      return '<a class="tt-row" href="#/students"><span class="tt-row__time">' + esc(String(co.enrolled_count || 0) + '/' + String(co.max_students || '')) + '</span>' +
        '<span><b>' + esc(className(co)) + '</b><small>' + esc(when) + '</small></span></a>';
    }).join('') + '</div></section>';
  }
  function waitingCard() {
    var w = D.waiting || [];
    if (!w.length) return '';
    return '<section class="card span-12" style="--i:10" aria-labelledby="h-wait"><div class="card__row card__row--split"><div style="flex:1;min-width:0"><h2 class="t-h2" id="h-wait">' + esc(t('app_t_wait_h')) + '</h2>' +
      '<div class="tt-week">' + w.slice(0, 4).map(function (s) {
        return '<a class="tt-row tt-row--wide" href="#/homework/mark/' + esc(s.id) + '"><span class="tt-row__time">' + esc(cap(relative(new Date(s.at).getTime() - Date.now()))) + '</span>' +
          '<span><b>' + esc(s.student) + '</b><small>' + esc(s.title) + '</small></span></a>';
      }).join('') + '</div></div><div class="card__art card__art--lg">' + Cast.drawing('monster') + '</div></div></section>';
  }
  function sampleNote() {
    if (mode === 'real') return '';
    var p, btn = '';
    if (mode === 'forced') { p = t('app_t_sample_forced'); btn = '<a class="btn btn--primary btn--sm" href="' + esc(location.pathname + location.hash) + '">' + esc(t('app_t_sample_mine')) + '</a>'; }
    else if (mode === 'noprofile') { p = t('app_t_sample_noprofile'); btn = '<a class="btn btn--primary btn--sm" href="/app">' + esc(t('app_t_sample_student')) + '</a>'; }
    else if (mode === 'admin') p = t('app_t_sample_admin');
    else if (mode === 'error') { p = t('app_sample_error'); btn = '<button class="btn btn--primary btn--sm" type="button" data-retry>' + esc(t('app_retry')) + '</button>'; }
    else { p = t('app_t_sample_p'); btn = '<a class="btn btn--primary btn--sm" href="/signin.html">' + esc(t('app_sample_signin')) + '</a>'; }
    return '<section class="card card--bone span-12 sample-note" style="--i:0" role="note">' +
      '<div class="card__row" style="flex-wrap:wrap"><div style="flex:1;min-width:220px"><h2 class="t-h3">' + esc(t('app_sample_h')) + '</h2>' +
      '<p class="t-small" style="margin-top:6px">' + esc(p) + '</p></div>' + btn + '</div></section>';
  }
  /* The help article for the page on show: the "?" in the top bar */
  var PAGE_HELP = { today: 'teacher-dashboard-at-a-glance', classes: 'availability-classes-and-contracts', students: 'students-and-messages', homework: 'set-and-mark-homework',
    lessons: 'lessons-and-the-classroom-board', material: 'set-and-mark-homework', messages: 'students-and-messages', payouts: 'teacher-account-and-payouts',
    settings: 'teacher-account-and-payouts' };
  var CLASS_HELP = { live: 'start-your-live-class', notes: 'class-notes-after-class', oto: 'class-notes-after-class', availability: 'availability-classes-and-contracts', 'new': 'availability-classes-and-contracts', practice: 'lessons-and-the-classroom-board' };
  function pageHelp(id) {
    var a = app.querySelector('[data-pagehelp]');
    if (!a) return;
    var sub = partsOf(id)[0], slug = id === 'classes' && CLASS_HELP[sub] ? CLASS_HELP[sub] : PAGE_HELP[id];
    a.hidden = id === 'help' || id === 'support';
    a.setAttribute('href', slug ? '#/help/a/' + slug : '#/help');
  }
  function todayView() {
    return '<div class="view__head"><div><h1 class="t-h1">' + esc(greeting(firstName((D.teacher || {}).full_name))) + '</h1>' +
        '<p class="t-lead">' + esc(cap(fmt(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }))) + '</p></div></div>' +
      '<div class="grid rise">' + sampleNote() + nextCard() + stage() + todo() + weekCard() + classesCard() + waitingCard() + '</div>';
  }
  /* A teacher whose application is still being reviewed */
  /* A teacher waiting for review (docs/TEACHER_HIRING_PLAN.md, step 1): the application under review, then, once
     invited, the times for the interview call with Alimun, the booked call with Join (from 10 minutes before) and
     Change (until 12 hours before), then the next step after a good interview */
  var IVS = null, IVPICK = false, TRTICK = null;
  function pendingView() {
    return '<div class="view__head"><div><h1 class="t-h1">' + esc(greeting(firstName((D.teacher || {}).full_name))) + '</h1></div></div>' +
      '<div class="soon rise"><div class="stage" style="--i:0;background:var(--t-mint)"><div class="bub think">' + esc(t('app_t_pending_bub')) + '</div>' + Cast.drawing('owl') + '</div>' +
      '<div class="card" style="--i:1" data-iv>' + ivHtml() + '</div></div>';
  }
  function myZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } }
  function ivWhen(at) { return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(at)); }
  function ivHtml() {
    var S = IVS, stage = S ? S.stage : (D.teacher || {}).hiring_stage;
    var base = '<h2 class="t-h2">' + esc(t('app_t_pending_h')) + '</h2><p class="t-body">' + esc(t('app_t_pending_p')) + '</p><div class="btn-row"><a class="btn btn--primary" href="/contact">' + esc(t('app_t_pending_contact')) + '</a></div>';
    if (!S) return stage === 'interview_invited' || stage === 'interview_booked' || stage === 'trial_scheduled' || stage === 'trial_done' ? '<p class="t-body">' + esc(t('app_loading_open')) + '</p>' : base;
    if (stage === 'pre_approved') return '<h2 class="t-h2">' + esc(t('app_iv_passed_h')) + '</h2><p class="t-body">' + esc(t('app_iv_passed_p')) + '</p>';
    if (stage === 'trial_scheduled' || stage === 'trial_done') return trialHtml(S.trial, stage);
    if (stage !== 'interview_invited' && stage !== 'interview_booked') return base;
    var iv = S.interview, html = '';
    if (iv && !IVPICK) {
      var start = new Date(iv.scheduled_at).getTime(), now = Date.now(), canJoin = now >= start - 10 * 60000 && now <= start + (iv.minutes + 30) * 60000;
      html = '<h2 class="t-h2">' + esc(t('app_iv_booked_h', { when: ivWhen(iv.scheduled_at) })) + '</h2><p class="t-body">' + esc(t('app_iv_booked_p', { n: iv.minutes })) + '</p>' +
        '<div class="btn-row">' + (canJoin ? '<button class="btn btn--primary" type="button" data-iv-join>' + esc(t('app_iv_join')) + '</button>' : '<span class="btn btn--primary is-off" aria-disabled="true">' + esc(t('app_iv_join')) + '</span>') +
        (start - now > 12 * 3600000 ? '<button class="btn btn--ghost" type="button" data-iv-change>' + esc(t('app_iv_change')) + '</button>' : '') + '</div>' +
        '<p class="t-small" style="margin-top:8px">' + esc(t('app_iv_join_when')) + '</p>';
    } else {
      var days = {}, order = [];
      (S.slots || []).forEach(function (x) { var k = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(x)); if (!days[k]) { days[k] = []; order.push(k); } days[k].push(x); });
      html = '<h2 class="t-h2">' + esc(t('app_iv_choose_h')) + '</h2><p class="t-body">' + esc(t('app_iv_choose_p', { n: S.minutes || 30 })) + '</p>' +
        '<p class="t-small" style="margin-top:6px">' + esc(t('app_iv_zone', { zone: myZone().replace(/_/g, ' ') })) + '</p>' +
        (order.length ? '<div class="iv-days">' + order.map(function (k) {
          return '<div class="iv-day"><b>' + esc(k) + '</b><div class="iv-times">' + days[k].map(function (x) {
            return '<button class="btn btn--quiet btn--sm" type="button" data-iv-at="' + esc(x) + '">' + esc(new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(x))) + '</button>';
          }).join('') + '</div></div>';
        }).join('') + '</div>' : '<p class="t-body" style="margin-top:10px">' + esc(t('app_iv_none')) + '</p>') +
        (iv ? '<div class="btn-row"><button class="btn btn--ghost btn--sm" type="button" data-iv-keep>' + esc(t('app_iv_keep')) + '</button></div>' : '');
    }
    return html + '<p class="t-small st-msg" data-iv-msg aria-live="polite"></p>';
  }
  /* Step 2: the trial class (docs/TEACHER_HIRING_PLAN.md). Check in from an hour before; the room opens 15 minutes before
     and is the class's Daily room, joined through /api/join-session like any class (the teacher's own trial date only) */
  function trialHtml(tr, stage) {
    if (!tr || stage === 'trial_done' || tr.status === 'done') return '<h2 class="t-h2">' + esc(t('app_tr_done_h')) + '</h2><p class="t-body">' + esc(t('app_tr_done_p')) + '</p>';
    var start = new Date(tr.scheduled_at).getTime(), now = Date.now(), end = start + tr.minutes * 60000;
    var canCheck = !tr.checked_in_at && now >= start - 3600000 && now <= end, canJoin = now >= start - 15 * 60000 && now <= end + 30 * 60000;
    return '<h2 class="t-h2">' + esc(t('app_tr_h', { when: ivWhen(tr.scheduled_at) })) + '</h2>' +
      '<p class="t-body">' + esc(t('app_tr_p', { 'class': languageName(tr.language) + ' ' + tr.level })) + '</p>' +
      '<p class="t-small" style="margin-top:6px">' + esc(t('app_tr_places', { n: tr.learners || 0, max: tr.places || 8 })) + '</p>' +
      '<div class="btn-row">' +
        (tr.checked_in_at ? '<span class="btn btn--quiet is-off" aria-disabled="true">' + esc(t('app_tr_checked', { time: time(tr.checked_in_at) })) + '</span>'
          : canCheck ? '<button class="btn btn--ghost" type="button" data-tr-checkin="' + esc(tr.session_id) + '">' + esc(t('app_tr_checkin')) + '</button>' : '') +
        (canJoin ? '<button class="btn btn--primary" type="button" data-tr-join="' + esc(tr.session_id) + '">' + esc(t('app_tr_join')) + '</button>' : '<span class="btn btn--primary is-off" aria-disabled="true">' + esc(t('app_tr_join')) + '</span>') +
      '</div><p class="t-small" style="margin-top:8px">' + esc(t('app_tr_join_when')) + '</p>';
  }
  function ivDraw() { var box = app && app.querySelector('[data-iv]'); if (box) box.innerHTML = ivHtml(); }
  function ivLoad() {
    if (mode !== 'pending' || !window.AlimunData.teacherInterview) return;
    window.AlimunData.teacherInterview().then(function (r) { IVS = r; ivDraw(); if (r && r.trial && !TRTICK) TRTICK = setInterval(function () { if (mode === 'pending') ivDraw(); }, 60000); }, function () { IVS = null; ivDraw(); });
  }
  function ivClick(e) {
    var msg = function (k) { var m = app.querySelector('[data-iv-msg]'); if (m) m.textContent = t(k); };
    var at = e.target.closest('[data-iv-at]');
    if (at) {
      var when = at.getAttribute('data-iv-at');
      if (at.getAttribute('data-sure') !== '1') { app.querySelectorAll('[data-iv-at]').forEach(function (b) { b.removeAttribute('data-sure'); b.classList.remove('btn--primary'); b.classList.add('btn--quiet'); }); at.setAttribute('data-sure', '1'); at.classList.add('btn--primary'); at.classList.remove('btn--quiet'); var m = app.querySelector('[data-iv-msg]'); if (m) m.textContent = t('app_iv_confirm', { when: ivWhen(when) }); return true; }
      at.disabled = true;
      window.AlimunData.teacherInterviewBook(when, myZone()).then(function () { IVPICK = false; ivLoad(); }, function (er) { at.disabled = false; msg(er && er.body && er.body.error === 'taken' ? 'app_iv_taken' : 'app_iv_err'); if (er && er.body && er.body.error === 'taken') ivLoad(); });
      return true;
    }
    var ck = e.target.closest('[data-tr-checkin]');
    if (ck && !ck.disabled) {
      ck.disabled = true;
      window.AlimunData.teacherCheckIn(ck.getAttribute('data-tr-checkin')).then(function (r) { if (IVS && IVS.trial) IVS.trial.checked_in_at = r.checked_in_at || new Date().toISOString(); ivDraw(); }, function () { ck.disabled = false; msg('app_tr_err'); });
      return true;
    }
    var tj = e.target.closest('[data-tr-join]');
    if (tj && !tj.disabled) {
      var tw = window.open('', '_blank'); tj.disabled = true;
      window.AlimunData.teacherTrialJoin(tj.getAttribute('data-tr-join')).then(function (r) {
        var u = new URL(r.url); if (u.protocol !== 'https:' || !/\.daily\.co$/.test(u.hostname)) throw new Error('room');
        if (r.token) u.searchParams.set('t', r.token);
        if (tw) { tw.opener = null; tw.location.href = u.href; } else location.href = u.href;
        tj.disabled = false; if (IVS && IVS.trial && !IVS.trial.checked_in_at) { IVS.trial.checked_in_at = new Date().toISOString(); ivDraw(); }
      }).catch(function () { if (tw) tw.close(); tj.disabled = false; msg('app_tr_err'); });
      return true;
    }
    if (e.target.closest('[data-iv-change]')) { IVPICK = true; ivDraw(); return true; }
    if (e.target.closest('[data-iv-keep]')) { IVPICK = false; ivDraw(); return true; }
    var j = e.target.closest('[data-iv-join]');
    if (j && !j.disabled) {
      var win = window.open('', '_blank'); j.disabled = true;
      window.AlimunData.teacherInterviewJoin().then(function (r) {
        var u = new URL(r.url); if (u.protocol !== 'https:' || !/\.daily\.co$/.test(u.hostname)) throw new Error('room');
        u.searchParams.set('t', r.token); if (win) { win.opener = null; win.location.href = u.href; } else location.href = u.href; j.disabled = false;
      }).catch(function () { if (win) win.close(); j.disabled = false; msg('app_iv_err'); });
      return true;
    }
    return false;
  }
  var SPOTS = { classes: 'calendar', students: 'chart', homework: 'pencil', material: 'books', messages: 'envelope', payouts: 'plant', settings: 'plant' };
  function soonView(r) {
    var spot = SPOTS[r.id] && Cast.spot ? '<div class="soon__spot">' + Cast.spot(SPOTS[r.id]) + '</div>' : '';
    return '<div class="view__head"><div><h1 class="t-h1">' + esc(t(r.label)) + '</h1><p class="t-lead">' + esc(t(r.text)) + '</p></div></div>' +
      '<div class="soon rise">' +
        '<div class="stage" style="--i:0;background:' + TINTS[r.tint] + '"><div class="bub ' + r.kind + '">' + esc(t(r.bub)) + '</div>' + Cast.drawing(r.art) + '</div>' +
        '<div class="card" style="--i:1">' + spot + '<h2 class="t-h2">' + esc(t('app_t_soon_h', { part: r.part })) + '</h2>' +
          '<p class="t-body">' + esc(t('app_t_soon_p')) + '</p>' +
          '<div class="btn-row"><a class="btn btn--primary" href="#/today">' + esc(t('app_t_soon_back')) + '</a></div></div>' +
      '</div>';
  }

  /* ---------- Loader ---------- */
  function showLoader(message, ms) {
    loadingScreen.querySelector('p').textContent = message || '';
    loadingScreen.classList.remove('is-done');
    loadingScreen.setAttribute('aria-hidden', 'false');
    if (ms) setTimeout(hideLoader, ms);
  }
  function hideLoader() {
    loadingScreen.classList.add('is-done');
    loadingScreen.setAttribute('aria-hidden', 'true');
  }
  function setSheet(open) {
    document.body.classList.toggle('is-sheet-open', open);
    app.querySelector('[data-more]').setAttribute('aria-expanded', String(open));
    if (open) { var a = sheet.querySelector('a'); if (a) a.focus(); }
  }

  /* ---------- Sections drawn by their own files ---------- */
  /* Helpers for js/app/teach-classes.js and the parts after it */
  var helpers = {
    t: t, tn: tn, esc: esc, icon: icon, Cast: Cast, lang: lang, locale: locale, cap: cap, languageName: languageName, listOf: listOf, fmt: fmt,
    loaderInner: loaderInner, dayName: dayName, relative: relative, className: className, weekday: weekday, browserZone: browserZone,
    mode: function () { return mode; }, rerender: function () { render(current, false); }, role: 'teacher'
  };
  var MODULES = { classes: function () { return window.AlimunTeachClasses; }, students: function () { return window.AlimunTeachStudents; }, homework: function () { return window.AlimunTeachHomework; }, material: function () { return window.AlimunTeachMaterial; }, lessons: function () { return window.AlimunTeachLessons; },
    messages: function () { return window.AlimunTeachMessages; }, payouts: function () { return window.AlimunTeachPayouts; }, settings: function () { return window.AlimunTeachSettings; },
    help: function () { return window.AlimunHelp; }, support: function () { return window.AlimunSupport; } };
  function partsOf(id) { return location.hash.replace(new RegExp('^#\\/' + id + '\\/?'), '').split('/').filter(Boolean); }

  /* ---------- Routing ---------- */
  var current = null;
  function routeFromHash() {
    var id = (location.hash.match(/^#\/([a-z]+)/) || [])[1];
    return byId[id] ? id : 'today';
  }
  function render(id, animate) {
    if (id === 'tour') { history.replaceState(null, '', location.pathname + location.search + '#/today'); id = 'today'; setTimeout(function () { startTour(false); }, 400); }
    var r = byId[id];
    if (window.AlimunData && window.AlimunData.track) window.AlimunData.track('view', { dashboard: 'teacher', section: id });
    if (window.AlimunLive) window.AlimunLive.online('teacher', id, mode === 'real');
    var mod = mode !== 'pending' && MODULES[id] ? MODULES[id]() : null;
    var html = mode === 'pending' ? pendingView() : id === 'today' ? todayView() : mod ? '' : soonView(r);
    var swap = function () {
      Object.keys(MODULES).forEach(function (k) { var m = MODULES[k](); if (m) m.reset(); });
      view.innerHTML = html;
      view.classList.remove('is-leaving');
      if (mode === 'pending' && !IVS) ivLoad();
      document.title = t(r.label) + ' – Alimun';
      if (mod) mod.mount(view, partsOf(id), helpers).then(function (res) { if (current === id && res && !res.stale && res.title) { document.title = res.title + ' – Alimun'; top.querySelector('.top__title').textContent = res.title; } });
      top.querySelector('.top__title').textContent = t(r.label);
      pageHelp(id);
      app.querySelectorAll('[data-route]').forEach(function (a) {
        if (a.getAttribute('data-route') === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      app.querySelector('[data-more]').classList.toggle('is-active', BAR.indexOf(id) === -1);
      if (animate) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
    };
    if (animate && current) { view.classList.add('is-leaving'); setTimeout(swap, 150); } else swap();
    current = id;
  }

  /* ---------- Data ---------- */
  /* A week of a teacher with two classes, built around now */
  function sample() {
    var now = Math.ceil(Date.now() / (5 * MIN)) * 5 * MIN, h = function (x) { return new Date(now + Math.round(x * 12) * 5 * MIN).toISOString(); };
    var a = { id: 'c1', language: 'German', level: 'B1', goal_track: 'relocation', tier: 'focused', max_students: 17, enrolled_count: 9, schedule_days: ['Tuesday', 'Thursday'], schedule_time: '18:30', timezone: browserZone(), status: 'open' };
    var b = { id: 'c2', language: 'German', level: 'A2', goal_track: 'foundations', tier: 'intensive', max_students: 6, enrolled_count: 5, schedule_days: ['Monday', 'Wednesday', 'Friday'], schedule_time: '09:00', timezone: browserZone(), status: 'open' };
    return {
      teacher: { full_name: 'Ana Weber' }, cohorts: [a, b],
      sessions: [
        { id: 's1', cohortId: 'c1', at: h(-50), status: 'completed', notes: null },
        { id: 's2', cohortId: 'c2', at: h(-26), status: 'completed', notes: 'published' },
        { id: 's3', cohortId: 'c1', at: h(0.1), status: 'scheduled', notes: null },
        { id: 's4', cohortId: 'c2', at: h(20), status: 'scheduled', notes: null },
        { id: 's5', cohortId: 'c1', at: h(48), status: 'scheduled', notes: null },
        { id: 's6', cohortId: 'c2', at: h(68), status: 'scheduled', notes: null }
      ],
      waiting: [
        { id: 'w1', at: h(-40), student: 'Lukas Brandt', title: 'Ein Brief an den Vermieter', type: 'Essay', cohortId: 'c1' },
        { id: 'w2', at: h(-30), student: 'Mei Chen', title: 'Ein Brief an den Vermieter', type: 'Essay', cohortId: 'c1' },
        { id: 'w3', at: h(-5), student: 'Omar Haddad', title: 'Mein Wochenende', type: 'Speaking', cohortId: 'c2' }
      ],
      oto: [
        { id: 'o1', kind: 'followup', at: h(-22), minutes: 20, status: 'booked', noted: false, student: 'Sara Rossi' },
        { id: 'o2', kind: 'followup', at: h(26), minutes: 20, status: 'booked', noted: false, student: 'Mei Chen' }
      ],
      unread: 2
    };
  }
  function loadData() {
    if (/[?&]sample=1/.test(location.search)) { mode = 'forced'; return Promise.resolve(sample()); }
    return window.AlimunData.teacherToday().then(function (d) {
      if (d && d.teacher && d.pending) { mode = 'pending'; return d; }
      if (d && d.teacher) { mode = 'real'; return d; }
      mode = !d || !d.signedIn ? 'sample' : d.role === 'admin' ? 'admin' : 'noprofile';
      return sample();
    }, function (err) {
      console.warn('[Alimun] Teacher data did not load', err && err.message);
      mode = 'error';
      return sample();
    });
  }

  /* The dashboard tour (js/app/teach-tour.js): by itself the first time an approved teacher opens the dashboard,
     and from "Dashboard tour" in the menu. Finished or closed is saved, so it does not open by itself again. */
  function startTour(first) {
    if (!window.AlimunTeachTour || window.AlimunTeachTour.running() || mode === 'pending') return;
    window.AlimunTeachTour.start({ A: helpers, onEnd: function (done) {
      if (window.AlimunData && window.AlimunData.track) window.AlimunData.track('teacher_tour', { done: done, first: !!first });
      if (mode === 'real' && window.AlimunData.tourSeen) window.AlimunData.tourSeen(done).catch(function () { /* opens again next time */ });
    } });
  }
  function maybeTour() {
    if (mode !== 'real' || !window.AlimunData.onboardingState || current !== 'today') return;
    window.AlimunData.onboardingState(lang).then(function (st) { if (st && !st.tour_seen_at && current === 'today') startTour(true); }, function () { /* no tour this time */ });
  }

  /* ---------- Boot ---------- */
  /* ---------- Live Today (owner, 25 Nov 2026: "make the teacher Today page live too") ----------
     The next class, what to mark, unread messages, this week, the classes and who is waiting follow the database:
     a class date moved, cancelled or going live, a student joining or leaving, a 1 on 1 booked, homework handed in or
     a new message reload Today's data quietly (at most every 4 seconds) and Today is drawn again in place, without
     the entrance animation and keeping the scroll. Coming back to Today from another section loads it again too
     (messages read meanwhile). Row rules send each teacher their own classes and conversations only. The refresh every
     five minutes below stays as a safety net. */
  var todayStop = null, todayIds = '', todayBusy = false, todayAgain = false, todayLast = 0, todayTimer = null;
  function quietToday() {
    if (mode !== 'real') return;
    if (todayBusy) { todayAgain = true; return; }
    var wait = todayLast + 4000 - Date.now();
    if (wait > 0 || document.hidden) { clearTimeout(todayTimer); todayTimer = setTimeout(quietToday, Math.max(wait, 5000)); return; }
    todayBusy = true; todayLast = Date.now();
    window.AlimunData.teacherToday().then(function (d) {
      if (!d || !d.teacher || d.pending) return;
      D = d;
      if (current === 'today' && !document.body.classList.contains('is-sheet-open')) {
        var y = window.scrollY;
        view.classList.add('is-quiet');
        render('today', false);
        window.scrollTo(0, y);
        setTimeout(function () { view.classList.remove('is-quiet'); }, 50);
      }
      liveToday();
    }, function () { /* keep what is shown */ }).then(function () {
      todayBusy = false;
      if (todayAgain) { todayAgain = false; quietToday(); }
    });
  }
  function liveToday() {
    if (mode !== 'real' || !window.AlimunLive || !D || !D.teacher || !/^[0-9a-f-]{36}$/i.test(D.teacher.id || '')) return;
    if (window.AlimunData.viewingAs && window.AlimunData.viewingAs()) return;
    var ids = (D.cohorts || []).map(function (c) { return c.id; }).filter(function (x) { return /^[0-9a-f-]{36}$/i.test(x || ''); }).slice(0, 90).sort().join(',');
    if (todayStop && ids === todayIds) return;
    if (todayStop) todayStop();
    todayIds = ids;
    var specs = [{ table: 'cohorts', event: '*', filter: 'teacher_id=eq.' + D.teacher.id }, { table: 'one_on_one_bookings', event: '*', filter: 'teacher_id=eq.' + D.teacher.id },
      { table: 'assignment_submissions', event: '*' }, { table: 'messages', event: 'INSERT' }];
    if (ids) specs.push({ table: 'sessions', event: '*', filter: 'cohort_id=in.(' + ids + ')' }, { table: 'enrollments', event: '*', filter: 'cohort_id=in.(' + ids + ')' });
    todayStop = window.AlimunLive.watch('teach-today', specs, quietToday, { wait: 700 });
  }

  function start() {
    renderShell();
    if (mode === 'real' && window.AlimunData && window.AlimunData.rememberUiLang) window.AlimunData.rememberUiLang(lang, 'teacher');
    if (window.AlimunBell) window.AlimunBell.attach(document.querySelector('[data-bell]'), helpers, mode === 'real' && !(window.AlimunData && window.AlimunData.viewingAs && window.AlimunData.viewingAs()));
    render(routeFromHash(), false);
    liveToday();
    /* Back from the check-in link in a reminder email (/api/ops?action=checkin-link) */
    var ck = (location.search.match(/[?&]checkin=([a-z_]+)/) || [])[1];
    if (ck) {
      history.replaceState(null, '', location.pathname + location.hash);
      var key = { done: 'app_t_checkin_done', too_early: 'app_t_checkin_later', over: 'app_t_checkin_over' }[ck] || 'app_t_checkin_bad';
      var note = document.createElement('p'); note.className = 't-body tc-checknote'; note.setAttribute('role', 'status'); note.textContent = t(key);
      view.insertBefore(note, view.firstChild);
    }
  }
  function boot() {
    if (window.AlimunData && window.AlimunData.track) window.AlimunData.track('open_dashboard', { dashboard: 'teacher' });
    app = document.getElementById('app');
    loadingScreen = document.getElementById('loading');
    document.documentElement.lang = lang === 'ma' ? 'fr-MA' : lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    var started = Date.now();
    var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    loadText().then(function () {
      loadingScreen.querySelector('p').textContent = t('app_loading_open');
      return Promise.all([loadData(), fonts]);
    }).then(function (res) {
      D = res[0];
      start();
      setTimeout(maybeTour, 1200);
      setTimeout(hideLoader, Math.max(0, 900 - (Date.now() - started)));
    });
    window.addEventListener('hashchange', function () { if (!D) return; setSheet(false); var id = routeFromHash(); var back = id === 'today' && current !== 'today'; if (id !== current || MODULES[id]) render(id, true); if (back) quietToday(); });
    window.addEventListener('scroll', function () { if (top) top.classList.toggle('is-scrolled', window.scrollY > 8); }, { passive: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && D) setSheet(false); });
    /* Today is drawn from the data loaded at the start: refresh it every five minutes so counts and Start stay right */
    setInterval(function () {
      if (mode !== 'real' || document.hidden) return;
      quietToday();
    }, 5 * MIN);
    app.addEventListener('click', function (e) {
      if (mode === 'pending' && ivClick(e)) return;
      var ck = e.target.closest('[data-checkin]');
      if (ck && !ck.disabled) { checkIn(ck); return; }
      var el = e.target.closest('[data-more],[data-close],[data-start],[data-start-sample],[data-retry]');
      if (!el) return;
      if (el.hasAttribute('data-more')) setSheet(!document.body.classList.contains('is-sheet-open'));
      else if (el.hasAttribute('data-close')) setSheet(false);
      else if (el.hasAttribute('data-start-sample')) showLoader(t('app_t_loading_start'), 2200);
      else if (el.hasAttribute('data-start')) showLoader(t('app_t_loading_start'), 1600);
      else if (el.hasAttribute('data-retry')) {
        showLoader(t('app_loading_open'));
        loadData().then(function (d) { D = d; current = null; start(); hideLoader(); });
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
