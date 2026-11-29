/* Alimun app shell (docs/DASHBOARD_PLAN.md, steps 2 to 4): navigation, routing, the loader, Home and the preview screens.
   The course book (#/book/...) is drawn by js/app/reader.js with the helpers below.
   Sidebar on desktop, bottom bar plus a "More" sheet on phones. Home reads the signed-in student's data (js/app/data.js);
   signed out, or with ?sample=1, it shows sample data. Screens marked for later steps show their character and say
   which step builds them. All text comes from js/translations.js (app_* keys) except the design kit. */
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
  /* Plurals: the form for the language's plural category (zero, one, two, few, many), falling back to other.
     Every form is written out so the translation split files them with the dashboard text. */
  var PLURALS = {
    app_home_days: ['app_home_days_zero', 'app_home_days_one', 'app_home_days_two', 'app_home_days_few', 'app_home_days_many', 'app_home_days_other'],
    app_home_cards: ['app_home_cards_zero', 'app_home_cards_one', 'app_home_cards_two', 'app_home_cards_few', 'app_home_cards_many', 'app_home_cards_other'],
    app_joke_streak: ['app_joke_streak_one', 'app_joke_streak_other'],
    app_cl_in_min: ['app_cl_in_min_zero', 'app_cl_in_min_one', 'app_cl_in_min_two', 'app_cl_in_min_few', 'app_cl_in_min_many', 'app_cl_in_min_other'],
    app_cl_in_h: ['app_cl_in_h_zero', 'app_cl_in_h_one', 'app_cl_in_h_two', 'app_cl_in_h_few', 'app_cl_in_h_many', 'app_cl_in_h_other'],
    app_cl_in_days: ['app_cl_in_days_zero', 'app_cl_in_days_one', 'app_cl_in_days_two', 'app_cl_in_days_few', 'app_cl_in_days_many', 'app_cl_in_days_other'],
    app_cl_minutes: ['app_cl_minutes_zero', 'app_cl_minutes_one', 'app_cl_minutes_two', 'app_cl_minutes_few', 'app_cl_minutes_many', 'app_cl_minutes_other'],
    app_cl_credits: ['app_cl_credits_zero', 'app_cl_credits_one', 'app_cl_credits_two', 'app_cl_credits_few', 'app_cl_credits_many', 'app_cl_credits_other'],
    app_cl_words_p: ['app_cl_words_p_zero', 'app_cl_words_p_one', 'app_cl_words_p_two', 'app_cl_words_p_few', 'app_cl_words_p_many', 'app_cl_words_p_other'],
    app_hw_todo_n: ['app_hw_todo_n_zero', 'app_hw_todo_n_one', 'app_hw_todo_n_two', 'app_hw_todo_n_few', 'app_hw_todo_n_many', 'app_hw_todo_n_other'],
    app_hw_late_n: ['app_hw_late_n_zero', 'app_hw_late_n_one', 'app_hw_late_n_two', 'app_hw_late_n_few', 'app_hw_late_n_many', 'app_hw_late_n_other'],
    app_hw_words: ['app_hw_words_zero', 'app_hw_words_one', 'app_hw_words_two', 'app_hw_words_few', 'app_hw_words_many', 'app_hw_words_other'],
    app_pr_teacher_n: ['app_pr_teacher_n_zero', 'app_pr_teacher_n_one', 'app_pr_teacher_n_two', 'app_pr_teacher_n_few', 'app_pr_teacher_n_many', 'app_pr_teacher_n_other'],
    app_pg_words: ['app_pg_words_zero', 'app_pg_words_one', 'app_pg_words_two', 'app_pg_words_few', 'app_pg_words_many', 'app_pg_words_other'],
    app_pg_words_of: ['app_pg_words_of_zero', 'app_pg_words_of_one', 'app_pg_words_of_two', 'app_pg_words_of_few', 'app_pg_words_of_many', 'app_pg_words_of_other'],
    app_pg_days: ['app_pg_days_zero', 'app_pg_days_one', 'app_pg_days_two', 'app_pg_days_few', 'app_pg_days_many', 'app_pg_days_other'],
    app_pg_n_answers: ['app_pg_n_answers_zero', 'app_pg_n_answers_one', 'app_pg_n_answers_two', 'app_pg_n_answers_few', 'app_pg_n_answers_many', 'app_pg_n_answers_other'],
    app_pg_n_pieces: ['app_pg_n_pieces_zero', 'app_pg_n_pieces_one', 'app_pg_n_pieces_two', 'app_pg_n_pieces_few', 'app_pg_n_pieces_many', 'app_pg_n_pieces_other'],
    app_pg_n_papers: ['app_pg_n_papers_zero', 'app_pg_n_papers_one', 'app_pg_n_papers_two', 'app_pg_n_papers_few', 'app_pg_n_papers_many', 'app_pg_n_papers_other'],
    app_pg_n_hw: ['app_pg_n_hw_zero', 'app_pg_n_hw_one', 'app_pg_n_hw_two', 'app_pg_n_hw_few', 'app_pg_n_hw_many', 'app_pg_n_hw_other'],
    app_ms_new: ['app_ms_new_zero', 'app_ms_new_one', 'app_ms_new_two', 'app_ms_new_few', 'app_ms_new_many', 'app_ms_new_other'],
    app_lb_cards_added: ['app_lb_cards_added_zero', 'app_lb_cards_added_one', 'app_lb_cards_added_two', 'app_lb_cards_added_few', 'app_lb_cards_added_many', 'app_lb_cards_added_other'],
    app_mt_questions: ['app_mt_questions_zero', 'app_mt_questions_one', 'app_mt_questions_two', 'app_mt_questions_few', 'app_mt_questions_many', 'app_mt_questions_other'],
    app_mt_tasks: ['app_mt_tasks_zero', 'app_mt_tasks_one', 'app_mt_tasks_two', 'app_mt_tasks_few', 'app_mt_tasks_many', 'app_mt_tasks_other'],
    app_mt_plays_left: ['app_mt_plays_left_zero', 'app_mt_plays_left_one', 'app_mt_plays_left_two', 'app_mt_plays_left_few', 'app_mt_plays_left_many', 'app_mt_plays_left_other'],
    app_fc_due: ['app_fc_due_zero', 'app_fc_due_one', 'app_fc_due_two', 'app_fc_due_few', 'app_fc_due_many', 'app_fc_due_other'],
    app_fc_words: ['app_fc_words_zero', 'app_fc_words_one', 'app_fc_words_two', 'app_fc_words_few', 'app_fc_words_many', 'app_fc_words_other'],
    app_fc_add_rest: ['app_fc_add_rest_zero', 'app_fc_add_rest_one', 'app_fc_add_rest_two', 'app_fc_add_rest_few', 'app_fc_add_rest_many', 'app_fc_add_rest_other'],
    app_fc_mine: ['app_fc_mine_zero', 'app_fc_mine_one', 'app_fc_mine_two', 'app_fc_mine_few', 'app_fc_mine_many', 'app_fc_mine_other'],
    app_qz_clock_end_p: ['app_qz_clock_end_p_zero', 'app_qz_clock_end_p_one', 'app_qz_clock_end_p_two', 'app_qz_clock_end_p_few', 'app_qz_clock_end_p_many', 'app_qz_clock_end_p_other'],
    app_pr_mistakes_n: ['app_pr_mistakes_n_zero', 'app_pr_mistakes_n_one', 'app_pr_mistakes_n_two', 'app_pr_mistakes_n_few', 'app_pr_mistakes_n_many', 'app_pr_mistakes_n_other'],
    app_fd_seats: ['app_fd_seats_zero', 'app_fd_seats_one', 'app_fd_seats_two', 'app_fd_seats_few', 'app_fd_seats_many', 'app_fd_seats_other'],
    app_fd_years: ['app_fd_years_zero', 'app_fd_years_one', 'app_fd_years_two', 'app_fd_years_few', 'app_fd_years_many', 'app_fd_years_other']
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

  /* Line icons drawn for Alimun: 24px grid, 2px rounded strokes, same weight as the drawings */
  var P = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  var ICONS = {
    help: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="m6 6 3.5 3.5M14.5 14.5 18 18M18 6l-3.5 3.5M9.5 14.5 6 18"/>',
    support: '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="3.5" y="13" width="4" height="6" rx="1.6"/><rect x="16.5" y="13" width="4" height="6" rx="1.6"/><path d="M18.5 19c0 1.3-1.6 2-4 2H13"/>',
    home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
    book: '<path d="M12 6.5C10.4 5 8.2 4.5 4 4.8v13.4c4.2-.3 6.4.2 8 1.8 1.6-1.6 3.8-2.1 8-1.8V4.8c-4.2-.3-6.4.2-8 1.7z"/><path d="M12 6.5V20"/>',
    practice: '<path d="M13 3 5.5 13.2H12L11 21l7.5-10.2H12z"/>',
    tests: '<path d="M7 3.5h10M8.5 3.5v3.2a3.5 3.5 0 0 0 7 0V3.5"/><path d="M12 10.2v3.3"/><path d="M8 20.5h8M9.5 20.5l.8-7h3.4l.8 7"/>',
    library: '<path d="M5 4v16M9.5 4v16"/><path d="m13.5 5.2 3.8-1 3.4 14.8-3.8 1z"/>',
    classes: '<rect x="3" y="6" width="13" height="12" rx="3"/><path d="m16 10.5 5-3v9l-5-3"/>',
    homework: '<path d="M14.5 4.5 19.5 9.5 9 20H4v-5z"/><path d="m12.5 6.5 5 5"/>',
    progress: '<path d="M4 20V13M10 20V8M16 20v-5M20 20H3"/><path d="m14.5 6.5 3-3 3 3M17.5 3.5V11"/>',
    messages: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.2A8 8 0 1 1 20 12z"/>',
    tutor: '<rect x="3" y="4" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16v4M7.5 9.5h5M7.5 12h3"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
    kit: '<circle cx="8" cy="8" r="3.5"/><rect x="13" y="4.5" width="7" height="7" rx="2"/><path d="M4.5 19.5 8 13.5l3.5 6z"/><circle cx="16.5" cy="16.5" r="3.5"/>',
    more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 21h4"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    cards: '<rect x="3.5" y="7" width="13" height="13" rx="2.5"/><path d="M8 4h10.5a2 2 0 0 1 2 2v10.5"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
    offline: '<path d="M4 9.5a12 12 0 0 1 16 0M7 13a7.5 7.5 0 0 1 10 0M10 16.5a3 3 0 0 1 4 0"/><path d="M4 4l16 16"/>'
  };
  function icon(name) { return '<svg class="i-' + name + '" viewBox="0 0 24 24" ' + P + ' aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>'; }

  /* Every section of the student dashboard, in the order of the plan's build steps.
     Text keys: app_nav_<id> (label), app_nav_<id>_short, app_soon_<id>_text and app_soon_<id>_bub. */
  var ROUTES = [
    { id: 'home', label: 'app_nav_home', icon: 'home', group: 'learn' },
    { id: 'book', label: 'app_nav_book', short: 'app_nav_book_short', icon: 'book', group: 'learn' },
    { id: 'practice', label: 'app_nav_practice', icon: 'practice', group: 'learn', step: 5, art: 'dog', tint: 'leaf', kind: 'say', text: 'app_soon_practice_text', bub: 'app_soon_practice_bub' },
    { id: 'cards', label: 'app_nav_cards', icon: 'cards', group: 'learn' },
    { id: 'tutor', label: 'app_nav_tutor', icon: 'tutor', group: 'learn' },
    { id: 'tests', label: 'app_nav_tests', short: 'app_nav_tests_short', icon: 'tests', group: 'learn', step: 8, art: 'dragon', tint: 'leaf', kind: 'say', text: 'app_soon_tests_text', bub: 'app_soon_tests_bub' },
    { id: 'library', label: 'app_nav_library', icon: 'library', group: 'learn', step: 9, art: 'teacup', tint: 'mint', kind: 'say', text: 'app_soon_library_text', bub: 'app_soon_library_bub' },
    { id: 'classes', label: 'app_nav_classes', icon: 'classes', group: 'class', step: 10, art: 'mug', tint: 'leaf', kind: 'think', text: 'app_soon_classes_text', bub: 'app_soon_classes_bub' },
    { id: 'homework', label: 'app_nav_homework', icon: 'homework', group: 'class', step: 11, art: 'monster', tint: 'coral', kind: 'say', text: 'app_soon_homework_text', bub: 'app_soon_homework_bub' },
    { id: 'progress', label: 'app_nav_progress', icon: 'progress', group: 'class', step: 12, art: 'snail', tint: 'coral', kind: 'think', text: 'app_soon_progress_text', bub: 'app_soon_progress_bub' },
    { id: 'messages', label: 'app_nav_messages', icon: 'messages', group: 'class', step: 13, art: 'alien', tint: 'mint', kind: 'say', text: 'app_soon_messages_text', bub: 'app_soon_messages_bub' },
    { id: 'settings', label: 'app_nav_settings', icon: 'settings', group: 'account', step: 14, art: 'cat', tint: 'bone', kind: 'think', text: 'app_soon_settings_text', bub: 'app_soon_settings_bub' },
    { id: 'help', label: 'app_nav_help', icon: 'help', group: 'account' },
    { id: 'support', label: 'app_nav_support', icon: 'support', group: 'account' },
    { id: 'kit', label: 'app_nav_kit', icon: 'kit', group: 'account' }
  ];
  var GROUPS = { learn: 'app_nav_group_learn', class: 'app_nav_group_class', account: 'app_nav_group_account' };
  var TINTS = { sun: 'var(--t-sun)', mint: 'var(--t-mint)', coral: 'var(--t-coral)', leaf: 'var(--t-lime)', bone: 'var(--bone)' };
  var BAR = ['home', 'book', 'practice', 'classes'];
  var byId = {}; ROUTES.forEach(function (r) { byId[r.id] = r; });

  /* The course buddy for each language (docs/DASHBOARD_PLAN.md section 1) and its jokes */
  var BUDDIES = { English: 'teacup', German: 'pretzel', French: 'croissant', Spanish: 'churro', Italian: 'pizza', Portuguese: 'nata' };
  var JOKES = {
    teacup: ['app_joke_teacup_1', 'app_joke_teacup_2', 'app_joke_teacup_3'],
    pretzel: ['app_joke_pretzel_1', 'app_joke_pretzel_2', 'app_joke_pretzel_3'],
    croissant: ['app_joke_croissant_1', 'app_joke_croissant_2', 'app_joke_croissant_3'],
    churro: ['app_joke_churro_1', 'app_joke_churro_2', 'app_joke_churro_3'],
    pizza: ['app_joke_pizza_1', 'app_joke_pizza_2', 'app_joke_pizza_3'],
    nata: ['app_joke_nata_1', 'app_joke_nata_2', 'app_joke_nata_3']
  };
  var TIERS = { free: 'app_tier_free', waitlist: 'app_tier_waitlist', community: 'app_tier_community', focused: 'app_tier_focused',
    intensive: 'app_tier_intensive', onetoone: 'app_tier_onetoone', private: 'app_tier_private', daily: 'app_tier_daily', founding_member: 'app_tier_founding' };
  var UNPAID = { free: true, waitlist: true };

  var app, view, top, sheet, loadingScreen;
  var D = null; /* what Home shows: real data or sample */
  var mode = 'sample'; /* 'real', 'sample' (signed out), 'forced' (?sample=1), 'noprofile', 'error' */

  function buddyOf(d) { return BUDDIES[d.profile.language] || 'teacup'; }
  function myBookId() { return (D.profile.language || 'English') + '-' + (D.profile.level || 'A1'); }
  function firstName(n) { n = String(n || '').trim().split(/\s+/)[0] || ''; return cap(n); }
  function initials(n) {
    var p = String(n || '').trim().split(/\s+/).filter(Boolean);
    return ((p[0] || '').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toLocaleUpperCase(locale) || 'A';
  }
  function courseName(d) { return (languageName(d.profile.language) + ' ' + (d.profile.level || '')).trim(); }

  /* ---------- Navigation markup ---------- */
  function navLinks() {
    var html = '';
    Object.keys(GROUPS).forEach(function (g) {
      html += '<div class="nav__group"><div class="nav__label">' + esc(t(GROUPS[g])) + '</div>';
      /* The design kit is an internal reference: not in a real student's menu */
      ROUTES.filter(function (r) { return r.group === g && !(r.id === 'kit' && mode === 'real'); }).forEach(function (r) {
        html += '<a href="#/' + r.id + '" data-route="' + r.id + '">' + icon(r.icon) + '<span>' + esc(t(r.label)) + '</span></a>';
      });
      html += '</div>';
    });
    return html;
  }

  function renderShell() {
    var buddySvg = Cast.drawing(buddyOf(D));
    var lng = languageName(D.profile.language);
    app.innerHTML =
      '<a class="skip" href="#view">' + esc(t('app_skip')) + '</a>' +
      '<aside class="side" aria-label="' + esc(t('app_main')) + '">' +
        '<a class="brand" href="#/home" aria-label="' + esc(t('app_home_link')) + '">' + Cast.book('idle') + Cast.wordmark() + '</a>' +
        '<nav class="nav" aria-label="' + esc(t('app_sections')) + '">' + navLinks() + '</nav>' +
        '<div class="side__foot"><a class="buddy-card" href="#/book">' + buddySvg +
          '<div><b>' + esc(courseName(D)) + '</b><small>' + esc(t(TIERS[D.profile.tier] || 'app_tier_free')) + '</small></div></a></div>' +
      '</aside>' +
      '<div class="main">' +
        '<header class="top">' +
          '<a class="top__brand" href="#/home" aria-label="' + esc(t('app_home_link')) + '">' + Cast.book('idle') + Cast.wordmark() + '</a>' +
          '<p class="top__title" aria-hidden="true"></p>' +
          '<div class="top__actions">' +
            '<button class="course-btn" type="button" aria-label="' + esc(t('app_course_label', { language: lng })) + '">' + buddySvg + '<span>' + esc(lng) + '</span></button>' +
            '<button class="icon-btn" type="button" data-bell aria-label="' + esc(t('app_notifications')) + '">' + icon('bell') + '</button>' +
            '<button class="avatar" type="button" aria-label="' + esc(t('app_account')) + '">' + esc(initials(D.profile.name)) + '</button>' +
          '</div>' +
        '</header>' +
        '<div class="app-note" data-appnote role="status" aria-live="polite"></div>' +
        '<main class="view" id="view" tabindex="-1"></main>' +
      '</div>' +
      '<nav class="bar" aria-label="' + esc(t('app_sections')) + '">' +
        BAR.map(function (id) { var r = byId[id]; return '<a href="#/' + id + '" data-route="' + id + '">' + icon(r.icon) + '<span>' + esc(t(r.short || r.label)) + '</span></a>'; }).join('') +
        '<button type="button" data-more aria-haspopup="dialog" aria-expanded="false">' + icon('more') + '<span>' + esc(t('app_nav_more')) + '</span></button>' +
      '</nav>' +
      '<div class="sheet-scrim" data-close></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(t('app_more_sections')) + '"><div class="sheet__grip"></div><nav class="nav">' + navLinks() + '</nav></div>';
    view = app.querySelector('.view');
    top = app.querySelector('.top');
    sheet = app.querySelector('.sheet');
  }

  /* ---------- Home ---------- */
  var MIN = 60000, HOUR = 3600000, DAY = 86400000;

  function greeting(name) {
    var h = new Date().getHours();
    var g = t(h < 12 ? 'app_greet_morning' : h < 18 ? 'app_greet_afternoon' : 'app_greet_evening');
    return name ? t('app_greet_named', { greeting: g, name: name }) : g;
  }

  /* "in 2 days", "in 3 hours", "in 20 minutes" */
  function relative(ms) {
    var rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'always' });
    if (ms < HOUR) return rtf.format(Math.max(1, Math.round(ms / MIN)), 'minute');
    if (ms < DAY) return rtf.format(Math.round(ms / HOUR), 'hour');
    return rtf.format(Math.floor(ms / DAY), 'day');
  }
  /* "Today, 18:30", "Tomorrow, 18:30", "Thursday, 18:30", or with the date when it is more than a week away */
  function classWhen(at) {
    var d = new Date(at), today = new Date(); today.setHours(0, 0, 0, 0);
    var days = Math.round((new Date(d).setHours(0, 0, 0, 0) - today) / DAY);
    var time = fmt(d, { hour: '2-digit', minute: '2-digit' });
    var day = days === 0 || days === 1 ? new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day')
      : fmt(d, days < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'long' });
    return t('app_home_when', { day: cap(day), time: time });
  }

  /* One joke a day, or the one that fits the moment */
  function buddyLine(d) {
    var s = d.streak, now = new Date();
    if (d.nextClass && new Date(d.nextClass.at).toDateString() === now.toDateString()) return { key: 'app_joke_class_today', kind: 'say' };
    if (s.days >= 3) return { text: tn('app_joke_streak', s.days), kind: 'say' };
    if (s.lastActive && Date.now() - new Date(s.lastActive).getTime() > 7 * DAY) return { key: 'app_joke_away', kind: 'think' };
    if (!s.lastActive) return { key: 'app_joke_first', kind: 'say' };
    var pool = (JOKES[buddyOf(d)] || []).concat(now.getHours() < 12 ? ['app_joke_morning'] : now.getHours() >= 18 ? ['app_joke_evening'] : []);
    var dayNo = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / DAY);
    return { key: pool[dayNo % pool.length], kind: dayNo % 2 ? 'think' : 'say' };
  }

  function nextClassCard(d) {
    var c = d.nextClass, tier = d.profile.tier;
    var head = '<section class="card card--forest' + (c ? '' : ' card--center') + ' span-8" style="--i:1" aria-labelledby="h-next">';
    if (c) {
      var start = new Date(c.at).getTime(), now = Date.now();
      var open = c.live || (now >= start - 15 * MIN && now <= start + 90 * MIN);
      var name = t('app_home_class_name', { course: (languageName(c.language) + ' ' + (c.level || '')).trim() });
      var line = c.teacher ? t('app_home_class_with', { class: name, teacher: c.teacher }) : name;
      var when = c.live ? t('app_home_live_now') : start > now ? t('app_home_starts', { when: relative(start - now) }) : t('app_home_started');
      return head + '<p class="t-small" id="h-next">' + esc(t('app_home_next')) + '</p>' +
        '<h2 class="t-h1" style="margin-top:10px">' + esc(classWhen(c.at)) + '</h2>' +
        '<p class="t-lead" style="margin-top:12px">' + esc(t('app_home_class_line', { line: line, when: when })) + '</p>' +
        '<div class="btn-row" style="margin-top:26px">' +
          (open ? (d.sample ? '<button class="btn btn--lime" type="button" data-join>' + icon('play') + esc(t('app_home_join')) + '</button>'
                            : '<a class="btn btn--lime" href="' + (c.id ? '#/classes/live/' + esc(c.id) : '#/classes') + '" data-join-real>' + icon('play') + esc(t('app_home_join')) + '</a>') : '') +
          '<a class="btn btn--ghost btn--on-forest" href="#/classes">' + esc(t('app_home_calendar')) + '</a></div>' +
      '</section>';
    }
    /* No class yet: waiting for a class to open, on the free plan, or paid with nothing scheduled */
    var k = tier === 'waitlist' ? ['app_home_forming_h', 'app_home_forming_p'] : tier === 'free' ? ['app_home_free_h', 'app_home_free_p'] : ['app_home_none_h', 'app_home_none_p'];
    return head + '<div class="card__row card__row--split"><div>' +
        '<p class="t-small" id="h-next">' + esc(t('app_home_next')) + '</p>' +
        '<h2 class="t-h1" style="margin-top:10px">' + esc(t(k[0])) + '</h2>' +
        '<p class="t-lead" style="margin-top:12px">' + esc(t(k[1], { course: courseName(d) })) + '</p>' +
        '<div class="btn-row" style="margin-top:20px"><a class="btn btn--lime" href="#/classes/find">' + esc(t('app_fd_title')) + '</a></div></div>' +
        '<div class="card__art card__art--lg">' + Cast.drawing('mug') + '</div></div>' +
      '</section>';
  }

  function buddyStage(d) {
    var b = buddyLine(d);
    return '<section class="stage span-4" style="--i:2;background:var(--t-sun)" aria-label="' + esc(t('app_home_buddy')) + '">' +
      '<div class="bub ' + b.kind + '">' + esc(b.text || t(b.key)) + '</div>' + Cast.drawing(buddyOf(d)) + '</section>';
  }

  function todayPlan(d) {
    var items = [];
    if (d.flashcardsDue > 0) items.push({ art: 'ghost', tint: 'coral', href: '#/cards/review', h: tn('app_home_cards', d.flashcardsDue), p: t('app_home_cards_p') });
    if (d.homework.length) {
      var hw = d.homework[0];
      items.push({ art: 'monster', tint: 'mint', href: hw.titleKey ? '#/homework' : '#/homework/' + hw.id, h: hw.titleKey ? t(hw.titleKey) : hw.title,
        p: hw.due_date ? t('app_home_hw_due', { date: fmt(hw.due_date + 'T12:00:00', { weekday: 'long', day: 'numeric', month: 'long' }) }) : t('app_home_hw_nodate') });
    }
    if (d.topics && d.topics.length) items.push({ art: 'dragon', tint: 'sun', href: '#/practice', h: t('app_home_topic_h', { topic: d.topics[0] }), p: t('app_home_topic_p') });
    if (!items.length) items.push({ art: 'sun', tint: 'leaf', href: '#/practice', h: t('app_home_clear_h'), p: t('app_home_clear_p') });
    var span = items.length === 1 ? 12 : items.length === 2 ? 6 : 4;
    return '<h2 class="t-h2 span-12 home__section" id="h-today" style="--i:3">' + esc(t('app_home_today_h')) + '</h2>' +
      items.map(function (it, i) {
        return '<a class="card card--' + it.tint + ' span-' + span + '" style="--i:' + (4 + i) + '" href="' + it.href + '">' +
          '<div class="card__row"><div class="card__art">' + Cast.drawing(it.art) + '</div>' +
          '<div><h3 class="t-h3">' + esc(it.h) + '</h3><p class="t-small" style="margin-top:8px">' + esc(it.p) + '</p></div></div></a>';
      }).join('');
  }

  function streakCard(d) {
    var s = d.streak;
    var days = [];
    for (var i = 0; i < 7; i++) days.push(fmt(new Date(s.monday).getTime() + i * DAY, { weekday: 'narrow' }));
    var line = s.days === 0 ? 'app_home_streak_zero' : s.activeToday ? 'app_home_streak_done' : 'app_home_streak_keep';
    return '<section class="card span-5" style="--i:7" aria-labelledby="h-streak">' +
      '<div class="card__row"><div><p class="t-small" id="h-streak">' + esc(t('app_home_streak')) + '</p><div class="t-num" style="margin-top:6px">' + esc(tn('app_home_days', s.days)) + '</div></div>' +
      '<div class="card__art card__art--end">' + Cast.drawing('snail') + '</div></div>' +
      '<div class="week" role="img" aria-label="' + esc(t('app_home_week')) + '">' + s.week.map(function (on, i) { return '<span class="' + (on ? 'on' : '') + (i === s.todayIndex ? ' today' : '') + '">' + esc(days[i]) + '</span>'; }).join('') + '</div>' +
      '<p class="t-small" style="margin-top:14px">' + esc(t(line)) + '</p>' +
    '</section>';
  }

  function focusCard(d) {
    var body, btn;
    if (d.placement && d.topics && d.topics.length) {
      /* Topic names in bold, joined the way the interface language joins a list */
      var list = esc(listOf(d.topics.map(function (x) { return '\u0001' + x + '\u0002'; }))).replace(/\u0001/g, '<b>').replace(/\u0002/g, '</b>');
      body = esc(t('app_home_focus_p', { level: d.placement.level })).replace('{topics}', list);
      btn = inApp() ? '' : '<a class="btn btn--ghost btn--sm" href="/level-test">' + esc(t('app_home_retake')) + '</a>';
    } else if (d.placement) {
      body = esc(t('app_home_focus_top', { level: d.placement.level }));
      btn = inApp() ? '' : '<a class="btn btn--ghost btn--sm" href="/level-test">' + esc(t('app_home_retake')) + '</a>';
    } else {
      body = esc(t('app_home_focus_none'));
      btn = inApp() ? '' : '<a class="btn btn--primary btn--sm" href="/level-test">' + esc(t('app_home_take')) + icon('arrow') + '</a>';
    }
    return '<section class="card span-7" style="--i:8" aria-labelledby="h-focus">' +
      '<div class="card__row card__row--split"><div><h2 class="t-h2" id="h-focus">' + esc(t('app_home_focus_h')) + '</h2>' +
      '<p class="t-body" style="margin-top:14px">' + body + '</p>' +
      '<div class="btn-row" style="margin-top:20px">' + btn + '</div></div>' +
      '<div class="card__art">' + Cast.drawing('owl') + '</div></div>' +
    '</section>';
  }

  /* AI tutor, part 5: the time left (the stored balance) and what the tutor suggested last time */
  function tutorCard(d) {
    var x = d.tutor;
    if (!x) return '';
    var left = new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(Math.floor((x.seconds || 0) / 60));
    var line = x.next ? t('app_home_tu_next', { next: x.next }) : x.last && x.last.title ? t('app_home_tu_last', { title: x.last.title }) : t('app_home_tu_none');
    return '<section class="card card--mint span-' + (d.lesson ? 7 : 12) + '" style="--i:9" aria-labelledby="h-tutor">' +
      '<div class="card__row card__row--split"><div><h2 class="t-h2" id="h-tutor">' + esc(t('app_home_tu_h')) + '</h2>' +
      '<p class="t-small" style="margin-top:10px">' + esc(t('app_home_tu_left')) + '</p><div class="t-num" style="margin-top:6px">' + esc(left) + '</div>' +
      '<p class="t-body" style="margin-top:12px" dir="auto">' + esc(line) + '</p>' +
      '<div class="btn-row" style="margin-top:18px"><a class="btn btn--primary btn--sm" href="#/tutor">' + esc(t('app_home_tu_go')) + icon('arrow') + '</a>' +
      (x.last && x.last.id ? '<a class="btn btn--ghost btn--sm" href="#/tutor/past/' + esc(x.last.id) + '">' + esc(t('app_home_tu_past')) + '</a>' : '') + '</div></div>' +
      '<div class="card__art">' + Cast.drawing(buddyOf(d)) + '</div></div></section>';
  }
  /* Part 5b: once the teacher has published the class notes, until the class's next lesson */
  function lessonCard(d) {
    var l = d.lesson;
    if (!l) return '';
    var today = new Date(l.at).toDateString() === new Date().toDateString();
    var code = (window.AlimunData && window.AlimunData.langCode(d.profile.language)) || 'en';
    return '<section class="card card--sun span-5" style="--i:10" aria-labelledby="h-lesson"><h2 class="t-h2" id="h-lesson">' + esc(t(today ? 'app_home_lesson_today_h' : 'app_home_lesson_h')) + '</h2>' +
      (l.grammar ? '<p class="t-body" style="margin-top:10px"><b lang="' + esc(code) + '">' + esc(l.grammar) + '</b></p>' : '') +
      '<p class="t-small" style="margin-top:8px">' + esc(t('app_home_lesson_p', { date: fmt(l.at, { weekday: 'long', day: 'numeric', month: 'long' }) })) + '</p>' +
      '<div class="btn-row" style="margin-top:16px"><a class="btn btn--primary btn--sm" href="#/tutor/lesson/' + esc(l.id) + '">' + esc(t('app_lesson_go')) + '</a></div></section>';
  }

  /* The welcome gift (js/app/poll.js): 10 EUR off the first plan or 1 on 1 class, applied at checkout by the server */
  function welcomeCard(d) {
    var w = d.welcome;
    if (!w) return '';
    if (!w.answered) {
      return '<section class="card card--mint span-12" style="--i:8" aria-labelledby="h-wpoll">' +
        '<div class="card__row" style="flex-wrap:wrap"><div style="flex:1;min-width:240px"><h2 class="t-h2" id="h-wpoll">' + esc(t('app_home_poll_h')) + '</h2>' +
        '<p class="t-body" style="margin-top:10px">' + esc(t('app_home_poll_p')) + '</p></div>' +
        '<button class="btn btn--primary" type="button" data-poll-open>' + esc(t('app_home_poll_go')) + '</button></div></section>';
    }
    // The welcome gift (10 EUR off) ended with the new price list (owner, 12 Nov 2026); the poll gives tutor minutes.
    return '';
  }

  function planCard(d) {
    var tier = d.profile.tier;
    if (!UNPAID[tier]) return '';
    var k = tier === 'waitlist' ? ['app_home_plan_wait_h', 'app_home_plan_wait_p'] : ['app_home_plan_free_h', 'app_home_plan_free_p'];
    return '<section class="card card--lime span-12" style="--i:9" aria-labelledby="h-plan">' +
      '<div class="card__row" style="flex-wrap:wrap"><div style="flex:1;min-width:240px"><h2 class="t-h2" id="h-plan">' + esc(t(k[0])) + '</h2>' +
      '<p class="t-body" style="margin-top:10px">' + esc(t(k[1])) + '</p><p class="t-body" style="margin-top:10px" data-offer hidden></p></div>' +
      '<a class="btn btn--primary" href="#/settings/plans" data-offer-go>' + esc(t('app_home_see_plans')) + '</a></div>' +
    '</section>';
  }

  /* Offers that point to a real room with real places (docs/LAUNCH_PRICING_SPEC.md section 8; pricing engine step 9):
     a learner without a plan sees the next level pack (the exam pack when their goal is study or an exam) at their
     level; a learner in an open class for more than two months sees the level pack, with the unused part of the month
     coming off its first payment. Rooms come from /api/pricing?action=rooms; nothing shows when there is no room. */
  function weekdaysOf(days) {
    var idx = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
    var f = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    var names = (days || []).map(function (x) { return idx[x] == null ? x : f.format(new Date(Date.UTC(2024, 0, 7 + idx[x]))); });
    try { return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(names); } catch (e) { return names.join(', '); }
  }
  function nextRoom(product, level) {
    return window.AlimunData.roomsFor(product).then(function (r) {
      return ((r && r.items) || []).filter(function (x) { return x.seatsLeft > 0 && (!level || x.level === level); })[0] || null;
    }, function () { return null; });
  }
  function offerLine(product, room) {
    var lang = '\u2068' + t(/_de$/.test(product) ? 'app_pp_lang_de' : 'app_pp_lang_en') + '\u2069';
    var name = t(/^exam_/.test(product) ? 'app_pp_exam_h' : 'app_pp_level_h', { lang: lang });
    var date = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(room.startsOn + 'T12:00:00Z'));
    return t('app_home_offer', { product: name, level: room.level, date: date, days: weekdaysOf(room.days), time: room.time, zone: room.timezone, n: room.seatsLeft });
  }
  function fillOffers() {
    if (mode !== 'real' || !D || !D.profile) return;
    var lang = String(D.profile.language || '').toLowerCase(), suffix = lang === 'german' ? 'de' : lang === 'english' ? 'en' : null;
    if (!suffix) return;
    var level = String(D.profile.level || '').slice(0, 2).toUpperCase() || null;
    var box = view.querySelector('[data-offer]');
    if (box) {
      var product = (D.profile.goal === 'academic' ? 'exam_' : 'level_') + suffix;
      nextRoom(product, level).then(function (room) {
        if (!room || !box.isConnected) return;
        box.textContent = offerLine(product, room);
        box.hidden = false;
        var go = view.querySelector('[data-offer-go]');
        if (go) { go.href = '#/settings/plans/pick/' + product + '/month'; go.textContent = t('app_home_offer_go'); }
      });
    }
    // The English classes offer (api/_lib/launch.js; js/app/launch-pop.js): a card in the bottom corner, never on top of
    // the welcome poll (25 Nov 2026: no more Home banner). English learners at A1 to B2.
    if (suffix === 'en' && /^(A1|A2|B1|B2)$/.test(level || '') && window.AlimunData.launchInfo) launchBanner(window.AlimunData.launchInfo());
    // In an open class for more than two months: the level pack, the month credited
    if (!window.AlimunData.myEntitlements) return;
    window.AlimunData.myEntitlements().then(function (rows) {
      rows = rows || [];
      if (rows.some(function (e) { return /^(level|exam|intensive)_/.test(e.product_key); })) return;
      var open = rows.filter(function (e) { return /^open_/.test(e.product_key) && e.status === 'active' && e.starts_at && Date.now() - Date.parse(e.starts_at) > 60 * 86400000; })[0];
      if (!open) return;
      var product = 'level_' + open.product_key.slice(-2);
      return nextRoom(product, level).then(function (room) {
        var grid = view.querySelector('.grid');
        if (!room || !grid || current !== 'home' || grid.querySelector('[data-moveup]')) return;
        grid.insertAdjacentHTML('afterbegin', '<section class="card card--lime span-12" data-moveup aria-labelledby="h-moveup"><div class="card__row" style="flex-wrap:wrap"><div style="flex:1;min-width:240px">' +
          '<h2 class="t-h2" id="h-moveup">' + esc(t('app_home_moveup_h')) + '</h2><p class="t-body" style="margin-top:10px">' + esc(offerLine(product, room) + ' ' + t('app_home_moveup_p')) + '</p></div>' +
          '<a class="btn btn--primary" href="#/settings/plans/pick/' + product + '/month">' + esc(t('app_home_offer_go')) + '</a></div></section>');
      });
    }, function () { /* no offer */ });
  }

  /* The launch class banner and window (js/app/launch-pop.js); ?sample=1&launch=1 shows them with sample data */
  function launchHelpers() {
    return { t: t, esc: esc, locale: locale, level: D && D.profile ? D.profile.level : '', real: mode === 'real',
      onChange: function () { /* the page and the banner read fresh data next time */ } };
  }
  function launchBanner(info) {
    var pollAnswered = mode === 'real' ? !!(D && D.welcome && D.welcome.answered) : !/[?&]poll=1/.test(location.search);
    Promise.all([info, window.AlimunLaunchPop ? null : loadScript('/js/app/launch-pop.js')]).then(function (r) {
      var L = r[0], grid = view.querySelector('.grid');
      if (!L || !window.AlimunLaunchPop || !grid || current !== 'home') return;
      var H = launchHelpers();
      if (!grid.querySelector('[data-launch]')) grid.insertAdjacentHTML('afterbegin', window.AlimunLaunchPop.card(L, H));
      window.AlimunLaunchPop.maybe(L, H, pollAnswered);
    }, function () { /* no launch class */ });
  }
  function sampleLaunch() {
    var sat = new Date(Date.now() + 2 * 86400000); sat.setUTCHours(16, 0, 0, 0);
    var mon = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
    var bfEnds = new Date(Date.now() + 3 * 86400000).toISOString();
    return { offer: { code: 'launch-en-a1', endsAt: mon + 'T04:00:00Z', active: true, eurOff: 1000, deal: { name: 'black-friday', endsAt: bfEnds, rooms: ['r3'] } }, seats: 3, min: 8, mine: [],
      rooms: [{ product_key: 'level_en', starts_on: mon, days: ['Monday', 'Wednesday', 'Thursday'], time: '19:00', timezone: 'Europe/Paris', state: 'published' },
        { product_key: 'open_en', starts_on: mon, days: ['Monday'], time: '19:00', timezone: 'Europe/Paris', state: 'published' }],
      dealRooms: [{ id: 'r3', product_key: 'intensive_en', level: 'B1', starts_on: mon, days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], time: '10:00', timezone: 'Europe/Dublin', state: 'published' }],
      intro: { session: 's1', at: sat.toISOString(), open: true, registered: false, registeredCount: 4 } };
  }

  /* Why sample data is showing, with the way to your own */
  function sampleNote() {
    if (mode === 'real') return '';
    var p, btn;
    if (mode === 'forced') { p = t('app_sample_forced'); btn = '<a class="btn btn--primary btn--sm" href="' + esc(location.pathname + location.hash) + '">' + esc(t('app_sample_mine')) + '</a>'; }
    else if (mode === 'noprofile') { p = t('app_sample_noprofile'); btn = ''; }
    else if (mode === 'error') { p = t('app_sample_error'); btn = '<button class="btn btn--primary btn--sm" type="button" data-retry>' + esc(t('app_retry')) + '</button>'; }
    else { p = t('app_sample_p'); btn = '<a class="btn btn--primary btn--sm" href="/signin.html">' + esc(t('app_sample_signin')) + '</a>'; }
    return '<section class="card card--bone span-12 sample-note" style="--i:0" role="note">' +
      '<div class="card__row" style="flex-wrap:wrap"><div style="flex:1;min-width:220px"><h2 class="t-h3">' + esc(t('app_sample_h')) + '</h2>' +
      '<p class="t-small" style="margin-top:6px">' + esc(p) + '</p></div>' + btn + '</div></section>';
  }

  function homeView() {
    var d = D;
    return '' +
      '<div class="view__head"><div><h1 class="t-h1">' + esc(greeting(firstName(d.profile.name))) + '</h1>' +
        '<p class="t-lead">' + esc(cap(fmt(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }))) + '</p></div></div>' +
      '<div class="grid rise">' +
        sampleNote() +
        (d.offer && window.AlimunFind ? AlimunFind.offerCard(d.offer, readerHelpers) : '') +
        nextClassCard(d) +
        buddyStage(d) +
        todayPlan(d) +
        streakCard(d) +
        focusCard(d) +
        tutorCard(d) +
        lessonCard(d) +
        welcomeCard(d) +
        planCard(d) +
      '</div>';
  }

  /* ---------- Screens built in later steps ---------- */
  /* Paper-cut drawings of the third cast for the sections (js/app/cast3.js) */
  var SPOTS = { library: 'books', classes: 'calendar', homework: 'pencil', progress: 'chart', messages: 'envelope', settings: 'plant' };
  function soonView(r) {
    var spot = SPOTS[r.id] && Cast.spot ? '<div class="soon__spot">' + Cast.spot(SPOTS[r.id]) + '</div>' : '';
    return '' +
      '<div class="view__head"><div><h1 class="t-h1">' + esc(t(r.label)) + '</h1><p class="t-lead">' + esc(t(r.text)) + '</p></div></div>' +
      '<div class="soon rise">' +
        '<div class="stage" style="--i:0;background:' + TINTS[r.tint] + '"><div class="bub ' + r.kind + '">' + esc(t(r.bub)) + '</div>' + Cast.drawing(r.art) + '</div>' +
        '<div class="card" style="--i:1">' + spot + '<h2 class="t-h2">' + esc(t('app_soon_h', { step: r.step })) + '</h2>' +
          '<p class="t-body">' + esc(t('app_soon_p')) + '</p>' +
          '<div class="btn-row"><a class="btn btn--primary" href="#/home">' + esc(t('app_soon_back')) + '</a><a class="btn btn--quiet" href="#/kit">' + esc(t('app_soon_kit')) + '</a></div></div>' +
      '</div>';
  }

  /* ---------- Design kit (internal reference, English only) ---------- */
  function kitView() {
    var colours = [
      ['Forest', '#1a443c', 'Logo, shell, primary buttons'], ['Gold', '#d5af33', 'Logo eyes, loader'], ['Lime', '#ceff65', 'Active state, highlights'],
      ['Ink', '#080808', 'Text'], ['Bone', '#f0efe9', 'Page background'], ['White', '#ffffff', 'Cards'],
      ['Coral', '#ff9f8a', 'Drawings'], ['Mint', '#9fd6c7', 'Drawings'], ['Sunflower', '#ffd166', 'Drawings']
    ];
    var moodNames = { idle: 'Idle, blinking', happy: 'Right answer', wow: 'New record', think: 'Almost, try again', sleep: 'You have been away' };
    return '' +
      '<div class="view__head"><div><h1 class="t-h1">Design kit</h1><p class="t-lead">The pieces every new screen is made of: colours, type, cards, buttons, bubbles, the book character and the loader.</p></div>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-replay>Replay the motion</button></div>' +
      '<div class="grid rise">' +
        '<section class="card span-12" style="--i:0"><h2 class="t-h2">Colours</h2><p class="t-small" style="margin:8px 0 20px">Site colours plus the approved drawing palette. Soft tints of sunflower, mint, coral and lime sit behind drawings.</p>' +
          '<div class="swatches">' + colours.map(function (c) { return '<div class="swatch"><i style="background:' + c[1] + (c[1] === '#ffffff' ? ';box-shadow:inset 0 -1px 0 var(--line)' : '') + '"></i><span>' + c[0] + ' <small>' + c[1] + ', ' + c[2] + '</small></span></div>'; }).join('') + '</div></section>' +
        '<section class="card span-7" style="--i:1"><h2 class="t-h2">Type</h2>' +
          '<div style="margin-top:12px">' +
          '<div class="type-row"><span class="t-tiny">Display, Coolvetica</span><span class="t-display">Guten Tag</span></div>' +
          '<div class="type-row"><span class="t-tiny">Heading 1</span><span class="t-h1">Your next class</span></div>' +
          '<div class="type-row"><span class="t-tiny">Heading 2</span><span class="t-h2">Unit 4: Making plans</span></div>' +
          '<div class="type-row"><span class="t-tiny">Heading 3</span><span class="t-h3">Separable verbs</span></div>' +
          '<div class="type-row"><span class="t-tiny">Lead, Satoshi 19</span><p class="t-lead">Every page teaches, then checks that you got it.</p></div>' +
          '<div class="type-row"><span class="t-tiny">Body, Satoshi 16</span><p class="t-body">Ich stehe jeden Tag um sieben Uhr auf.</p></div>' +
          '<div class="type-row"><span class="t-tiny">Small, Satoshi 14</span><p class="t-small">Words from Tuesday’s class</p></div>' +
          '</div></section>' +
        '<section class="card span-5" style="--i:2"><h2 class="t-h2">Buttons</h2>' +
          '<div class="btn-row" style="margin-top:22px"><button class="btn btn--primary" type="button">Continue</button><button class="btn btn--lime" type="button">Join class</button></div>' +
          '<div class="btn-row" style="margin-top:12px"><button class="btn btn--ghost" type="button">See the calendar</button><button class="btn btn--quiet" type="button">Not now</button></div>' +
          '<h2 class="t-h2" style="margin-top:34px">Progress</h2>' +
          '<div class="meter" style="margin-top:18px" aria-hidden="true"><i style="width:62%"></i></div>' +
          '<h2 class="t-h2" style="margin-top:34px">Bubbles</h2>' +
          '<div style="display:flex;flex-direction:column;gap:46px;margin-top:20px;padding-bottom:30px">' +
            '<div><span class="bub bub--inline say">A speech bubble says something.</span></div>' +
            '<div><span class="bub bub--inline think">A thought cloud thinks it.</span></div></div>' +
        '</section>' +
        '<section class="card span-12" style="--i:3"><h2 class="t-h2">The book character</h2><p class="t-small" style="margin:8px 0 20px">Reactions in every exercise. Lime cheeks when it is happy.</p>' +
          '<div class="moods">' + Cast.moods.map(function (m) { return '<div class="mood">' + Cast.book(m) + '<span class="t-small">' + moodNames[m] + '</span></div>'; }).join('') + '</div></section>' +
        '<section class="card span-4" style="--i:4"><h2 class="t-h2">Cards</h2><p class="t-small" style="margin-top:8px">White on bone with a soft shadow, 32px corners (24px on phones). Cards you can tap lift on hover.</p></section>' +
        '<a class="card card--forest span-4" style="--i:5" href="#/kit"><h2 class="t-h2">Forest card</h2><p class="t-small" style="margin-top:8px">For the one thing that matters most on a screen, like the next class.</p></a>' +
        '<a class="card card--mint span-4" style="--i:6" href="#/kit"><h2 class="t-h2">Tinted card</h2><p class="t-small" style="margin-top:8px">Behind drawings and tasks. Sunflower, mint, coral, lime and bone tints.</p></a>' +
        '<section class="card span-12" style="--i:7"><div class="card__row" style="flex-wrap:wrap;gap:28px">' +
          '<div class="loader" style="--w:120px" role="img" aria-label="The Alimun loader">' + loaderInner() + '</div>' +
          '<div style="flex:1;min-width:240px"><h2 class="t-h2">The loader</h2><p class="t-body" style="margin-top:10px">One loading animation everywhere: opening the dashboard, joining a class, tests and payment.</p>' +
          '<div class="btn-row" style="margin-top:18px"><button class="btn btn--primary btn--sm" type="button" data-demo-loader>Show it full screen</button></div></div>' +
        '</div></section>' +
      '</div>';
  }

  function loaderInner() {
    return '<div class="whirl whirl--outer"></div><div class="whirl whirl--inner"></div><div class="spark"></div>' +
      '<div class="mark"><svg viewBox="290 360 445 445" aria-hidden="true">' +
      Cast.logoPath +
      '<circle fill="#d5af33" cx="453" cy="605" r="19"/><circle fill="#d5af33" cx="574" cy="605" r="19"/></svg></div>';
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

  /* What the course book reader (js/app/reader.js) uses from the shell */
  var readerHelpers = {
    t: t, esc: esc, icon: icon, Cast: Cast, lang: lang, locale: locale, cap: cap, languageName: languageName, loaderInner: loaderInner,
    data: function () { return D; }, mode: function () { return mode; }, myBookId: function () { return myBookId(); },
    buddyFor: function (language) { return BUDDIES[language] || 'teacup'; }, courseName: function () { return courseName(D); },
    rerender: function () { render('book', false); }, tn: function (k, n) { return tn(k, n); }
  };
  /* The Practice screen (js/app/practice.js) uses the same helpers */
  var practiceHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('practice', false); } });
  var cardsHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('cards', false); } });
  var testsHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('tests', false); } });
  var libraryHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('library', false); } });
  var classesHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('classes', false); } });
  var homeworkHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('homework', false); } });
  var progressHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('progress', false); } });
  var messagesHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('messages', false); } });
  var settingsHelpers = Object.assign({}, readerHelpers, { rerender: function () { render('settings', false); } });
  var helpHelpers = Object.assign({}, readerHelpers, { role: 'student', rerender: function () { render(current, false); } });
  var tutorHelpers = Object.assign({}, readerHelpers, { listOf: listOf, rerender: function () { render('tutor', false); } });
  function tutorParts() { return location.hash.replace(/^#\/tutor\/?/, '').split('/').filter(Boolean); }
  function messagesParts() { return location.hash.replace(/^#\/messages\/?/, '').split('/').filter(Boolean); }
  function homeworkParts() { return location.hash.replace(/^#\/homework\/?/, '').split('/').filter(Boolean); }
  function classesParts() { return location.hash.replace(/^#\/classes\/?/, '').split('/').filter(Boolean); }
  function libraryParts() { return location.hash.replace(/^#\/library\/?/, '').split('/').filter(Boolean); }
  function testsParts() { return location.hash.replace(/^#\/tests\/?/, '').split('/').filter(Boolean); }
  function cardsParts() { return location.hash.replace(/^#\/cards\/?/, '').split('/').filter(Boolean); }
  function practiceParts() { return location.hash.replace(/^#\/practice\/?/, '').split('/').filter(Boolean); }
  function bookParts() { return location.hash.replace(/^#\/book\/?/, '').split('/').filter(Boolean); }

  /* ---------- Routing ---------- */
  var current = null;
  function routeFromHash() {
    var id = (location.hash.match(/^#\/([a-z]+)/) || [])[1];
    return byId[id] ? id : 'home';
  }
  /* ---------- Sections that need a connection (docs/APP_PLAN.md, step 2) ---------- */
  var offShown = null;
  function needsNet(id) {
    if (id === 'tutor' || id === 'messages' || id === 'classes' || id === 'progress' || id === 'support') return true;
    return id === 'settings' && /^#\/settings\/(plans|withdraw|delete)/.test(location.hash);
  }
  function offlineView(r) {
    return '<div class="view__head"><div><h1 class="t-h1">' + esc(t(r.label)) + '</h1></div></div>' +
      '<div class="soon rise"><div class="stage" style="--i:0;background:var(--t-mint)"><div class="bub think">' + esc(t('app_off_needs_bub')) + '</div>' + Cast.drawing('owl') + '</div>' +
      '<div class="card" style="--i:1"><h2 class="t-h2">' + esc(t('app_off_needs_h')) + '</h2><p class="t-body" style="margin-top:8px">' + esc(t('app_off_needs_p')) + '</p>' +
      '<div class="btn-row"><a class="btn btn--primary" href="#/book">' + esc(t('app_nav_book')) + icon('arrow') + '</a><a class="btn btn--ghost" href="#/practice">' + esc(t('app_nav_practice')) + '</a><a class="btn btn--ghost" href="#/library">' + esc(t('app_nav_library')) + '</a></div></div></div>';
  }
  /* Scripts loaded when first opened (js/app/lazy.js); nothing to load when the page has them already */
  function lazy(name) { return window.AlimunLazy ? window.AlimunLazy.need(name) : Promise.resolve(); }
  /* Back online on a section that needed it: draw it again */
  window.addEventListener('online', function () { if (offShown && offShown === current && D) render(current, false); });

  function render(id, animate, kind) {
    var r = byId[id];
    if (window.AlimunData && window.AlimunData.track && id !== 'kit') window.AlimunData.track('view', { dashboard: 'student', section: id });
    if (window.AlimunLive && id !== 'kit') window.AlimunLive.online('student', id, mode === 'real');
    /* Sections that need a connection say so when the device is offline (docs/APP_PLAN.md, step 2) */
    var off = mode === 'real' && navigator.onLine === false && needsNet(id);
    offShown = off ? id : null;
    var html = off ? offlineView(r) : id === 'home' ? homeView() : id === 'kit' ? kitView() : id === 'book' || id === 'practice' || id === 'cards' || id === 'tests' || id === 'library' || id === 'classes' || id === 'homework' || id === 'progress' || id === 'messages' || id === 'settings' || id === 'tutor' || id === 'help' || id === 'support' ? '' : soonView(r);
    var swap = function () {
      if (id !== 'book' && window.AlimunReader) window.AlimunReader.reset();
      if (id !== 'tests' && window.AlimunTests) window.AlimunTests.reset();
      if (window.AlimunLibrary) window.AlimunLibrary.reset();
      if (window.AlimunClasses) window.AlimunClasses.reset();
      if (window.AlimunHomework) window.AlimunHomework.reset();
      if (window.AlimunMessages) window.AlimunMessages.reset();
      if (window.AlimunHelp) window.AlimunHelp.reset();
      view.innerHTML = html;
      view.classList.remove('is-leaving');
      if (id === 'home') { fillOffers(); if (mode !== 'real' && /[?&]launch=1/.test(location.search)) launchBanner(Promise.resolve(sampleLaunch())); }
      document.body.classList.remove('is-reading');
      document.title = t(r.label) + ' – Alimun';
      if (!off && id === 'book') {
        window.AlimunReader.mount(view, bookParts(), readerHelpers).then(function (res) {
          if (current === 'book' && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      if (!off && id === 'cards') {
        window.AlimunCards.mount(view, cardsParts(), cardsHelpers).then(function (res) {
          if (current === 'cards' && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      if (!off && id === 'messages') {
        window.AlimunMessages.mount(view, messagesParts(), messagesHelpers).then(function (res) {
          if (current === 'messages' && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      if (!off && (id === 'help' || id === 'support')) {
        (id === 'help' ? window.AlimunHelp : window.AlimunSupport).mount(view, location.hash.replace(new RegExp('^#\\/' + id + '\\/?'), '').split('/').filter(Boolean), helpHelpers).then(function (res) {
          if (current === id && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      if (!off && id === 'settings') {
        window.AlimunSettings.mount(view, location.hash.replace(/^#\/settings\/?/, '').split('/').filter(Boolean), settingsHelpers);
      }
      if (!off && id === 'progress') {
        window.AlimunProgress.mount(view, [], progressHelpers);
      }
      if (!off && id === 'tutor') {
        /* The tutor is loaded the first time it is opened (js/app/lazy.js) */
        var tParts = tutorParts();
        view.innerHTML = '<div class="rd-loading"><div class="loader" style="--w:72px" aria-hidden="true">' + loaderInner() + '</div></div>';
        lazy('tutor').then(function () { if (current === 'tutor') window.AlimunTutor.mount(view, tParts, tutorHelpers); }, function () { if (current === 'tutor') view.innerHTML = offlineView(r, true); });
      }
      if (!off && id === 'homework') {
        window.AlimunHomework.mount(view, homeworkParts(), homeworkHelpers).then(function (res) {
          if (current === 'homework' && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      if (!off && id === 'classes') {
        window.AlimunClasses.mount(view, classesParts(), classesHelpers).then(function (res) {
          if (current === 'classes' && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      if (!off && id === 'library') {
        window.AlimunLibrary.mount(view, libraryParts(), libraryHelpers).then(function (res) {
          if (current === 'library' && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      if (!off && id === 'tests') {
        window.AlimunTests.mount(view, testsParts(), testsHelpers).then(function (res) {
          if (current === 'tests' && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      if (!off && id === 'practice') {
        window.AlimunPractice.mount(view, practiceParts(), practiceHelpers).then(function (res) {
          if (current === 'practice' && res && !res.stale && res.title) document.title = res.title + ' – Alimun';
        });
      }
      top.querySelector('.top__title').textContent = t(r.label);
      app.querySelectorAll('[data-route]').forEach(function (a) {
        if (a.getAttribute('data-route') === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      var more = app.querySelector('[data-more]');
      more.classList.toggle('is-active', BAR.indexOf(id) === -1);
      if (animate) { window.scrollTo(0, 0); view.focus({ preventScroll: true }); }
    };
    /* View Transitions where the browser has them (js/app/feel.js): the new screen at once, cross-faded */
    var F = window.AlimunFeel;
    if (animate && current && F && F.canTransition()) F.transition(swap, kind);
    else if (animate && current) { view.classList.add('is-leaving'); setTimeout(swap, 150); } else swap();
    current = id;
  }

  function setSheet(open) {
    document.body.classList.toggle('is-sheet-open', open);
    app.querySelector('[data-more]').setAttribute('aria-expanded', String(open));
    if (open) { var a = sheet.querySelector('a'); if (a) a.focus(); }
  }

  /* ---------- Data ---------- */
  function sample() {
    var s = window.ALIMUN_SAMPLE();
    return window.AlimunData.topicLabels(s.placement.language, s.placement.topics, lang).then(function (labels) { s.topics = labels; return s; });
  }
  /* /app is the students' dashboard (step 16): signed out goes to sign-in (and back here after), teachers and admins to
     their own pages, a student without a profile to the welcome steps. The sample only with ?sample=1. */
  function away(to) { location.replace(to); return new Promise(function () {}); }
  function inApp() { return !!(window.AlimunDevice && window.AlimunDevice.native); }
  function account(what) {
    lazy('native').then(function () {
      if (!window.AlimunAccount) throw new Error('account screens missing');
      window.AlimunAccount.open(readerHelpers, what);
      hideLoader();
      if (window.AlimunDevice.ready) window.AlimunDevice.ready();
    }).catch(function (err) { console.warn('[Alimun] Account screens did not load', err && err.message); hideLoader(); });
    return new Promise(function () {});
  }
  /* The app (docs/APP_PLAN.md, step 1): with a copy of Home saved at the last visit, the app opens on it at once and
     the fresh data replaces it a moment later (Home is drawn again only if it changed and is still on screen). Not when
     coming back from a payment or for an admin viewing someone. */
  var quick = false;
  function quickData() {
    if (/[?&](sample|as|checkout)=/.test(location.search) || !window.AlimunData.quickStart) return null;
    var snap = window.AlimunData.quickStart();
    if (!snap) return null;
    quick = true;
    window.AlimunData.load(lang).then(function (d) {
      if (!d || !d.profile || d.profile.id !== snap.profile.id) { location.reload(); return; }
      var changed = JSON.stringify(d) !== JSON.stringify(D);
      D = d;
      access();
      if (changed && current === 'home' && !document.body.classList.contains('is-sheet-open')) render('home', false);
    }, function (err) { console.warn('[Alimun] Home data did not refresh', err && err.message); });
    return snap;
  }
  function loadData() {
    if (/[?&]sample=1/.test(location.search)) { mode = 'forced'; return sample(); }
    var snap = quickData();
    if (snap) { mode = 'real'; return Promise.resolve(snap); }
    return window.AlimunData.load(lang).then(function (d) {
      if (d && d.profile) { mode = 'real'; return d; }
      /* The store app never opens a website page: signing in, creating an account and the first set-up are its own
         screens (js/app/account.js) */
      if (inApp()) return account(!d ? 'signin' : d.role === 'teacher' || d.role === 'admin' ? 'role' : 'setup');
      if (!d) return away('/signin?next=' + encodeURIComponent('/app' + (/^#\/[A-Za-z0-9\/_-]*$/.test(location.hash) ? location.hash : '')));
      if (d.role === 'teacher') return away('/app/teach');
      if (d.role === 'admin') return away('/app/admin');
      if (d.role === 'student' || !d.role) return away('/welcome');
      mode = 'noprofile';
      return sample();
    }, function (err) {
      console.warn('[Alimun] Home data did not load', err && err.message);
      mode = 'error';
      return sample();
    });
  }

  /* The free limit (docs/APP_PLAN.md): learners with a plan, and an admin viewing someone, get the complete material */
  function access() {
    var A0 = window.AlimunData;
    if (!A0 || !A0.setAccess) return;
    if (mode !== 'real' || !D || !D.profile) return A0.setAccess(null);
    A0.setAccess(!!(D.profile.paying || (A0.viewingAs && A0.viewingAs())));
  }

  /* ---------- Boot ---------- */
  function start() {
    access();
    /* For the speed budget (tests/smoke/app-speed.spec.js): the moment the app is drawn and answers taps */
    try { if (!performance.getEntriesByName('alimun-ready').length) performance.mark('alimun-ready'); } catch (e) { /* old browser */ }
    var back = fromStripe();
    renderShell();
    if (mode === 'real' && window.AlimunData && window.AlimunData.rememberUiLang) window.AlimunData.rememberUiLang(lang, 'student');
    if (window.AlimunBell) window.AlimunBell.attach(document.querySelector('[data-bell]'), readerHelpers, mode === 'real' && !(window.AlimunData && window.AlimunData.viewingAs && window.AlimunData.viewingAs()));
    render(routeFromHash(), false);
    if (window.AlimunFeel && window.AlimunFeel.direction) window.AlimunFeel.direction(location.hash);
    if (back) stripeNote(back);
    if (window.AlimunOffline) window.AlimunOffline.attach(readerHelpers);
  }

  /* For the store app (js/app/native.js): pulling down to refresh, the back button, coming back to the app */
  function refresh() {
    if (mode !== 'real' || !window.AlimunData || navigator.onLine === false) return Promise.resolve(false);
    return window.AlimunData.load(lang).then(function (d) {
      if (!d || !d.profile) return false;
      D = d; access();
      if (!document.body.classList.contains('is-sheet-open')) render(current || routeFromHash(), false);
      return true;
    }, function (err) { console.warn('[Alimun] Refresh failed', err && err.message); return false; });
  }
  window.AlimunShell = {
    refresh: refresh, t: t, loaderInner: loaderInner,
    current: function () { return current; }, isReal: function () { return mode === 'real'; },
    sheetOpen: function () { return document.body.classList.contains('is-sheet-open'); },
    closeSheet: function () { setSheet(false); }
  };

  /* Coming back from Stripe (step 16): ?checkout=success|cancelled|credit, with ?join=<class> when a class needed the
     plan. The address is cleaned, the class opened, and a paid plan that the payment webhook has not recorded yet is
     checked again for half a minute. ?checkout=tutor&session_id=<checkout> (tutor time, docs/AI_TUTOR_PLAN.md part 6):
     the minutes are looked for in the student's own time ledger until the webhook has added them. */
  var stripeCheckout = null;
  function fromStripe() {
    var q = new URLSearchParams(location.search), c = q.get('checkout'), join = q.get('join');
    if (!/^(success|cancelled|credit|tutor|reserved|minutes)$/.test(c || '')) return null;
    stripeCheckout = /^cs_(live|test)_[A-Za-z0-9]{10,200}$/.test(q.get('session_id') || '') ? q.get('session_id') : null;
    ['checkout', 'join', 'session_id', 'tier'].forEach(function (k) { q.delete(k); });
    var hash = c === 'success' && /^[0-9a-f-]{36}$/i.test(join || '') ? '#/classes/find/' + join : location.hash;
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q.toString() : '') + hash);
    return c;
  }
  function stripeNote(c) {
    var show = function (text) { var box = app.querySelector('[data-appnote]'); if (box) box.innerHTML = '<p class="t-body cl-flash">' + esc(text) + '</p>'; };
    if (c === 'cancelled') return show(t('app_pl_back_cancelled'));
    if (c === 'credit') return show(t('app_pl_back_credit'));
    /* The card-first checkout (js/app/pay.js): a reserved pack, and voice minutes added before coming back */
    if (c === 'reserved') return show(t('app_pl_back_reserved'));
    if (c === 'minutes') return show(t('app_pl_back_minutes'));
    if (c === 'tutor') return tutorBack(show);
    if (mode !== 'real' || D.profile.paying) return show(t('app_pl_back_success'));
    show(t('app_pl_back_success') + ' ' + t('app_pl_confirming'));
    var tries = 0;
    (function again() {
      setTimeout(function () {
        window.AlimunData.load(lang).then(function (d) {
          if (d && d.profile && d.profile.paying) { D = d; access(); renderShell(); render(routeFromHash(), false); show(t('app_pl_confirmed')); }
          else if (++tries < 8) again();
        }, function () { if (++tries < 8) again(); });
      }, 4000);
    })();
  }

  function tutorBack(show) {
    if (mode !== 'real' || !stripeCheckout) return show(t('app_tu_back_bought'));
    show(t('app_tu_back_bought') + ' ' + t('app_tu_back_adding'));
    var tries = 0;
    (function again() {
      setTimeout(function () {
        window.AlimunData.tutorPurchase(stripeCheckout).then(function (row) {
          if (row) {
            if (location.hash.indexOf('#/tutor') === 0) render(routeFromHash(), false);
            show(t('app_tu_back_added', { time: new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(Math.round(row.seconds / 60)) }));
          } else if (++tries < 10) again();
          else show(t('app_tu_back_bought') + ' ' + t('app_tu_back_slow'));
        }, function () { if (++tries < 10) again(); });
      }, 3000);
    })();
  }

  /* Welcome poll (js/app/poll.js): once to every real student, never to an admin viewing someone */
  function welcomePoll() {
    /* ?sample=1&poll=1 opens it on the sample dashboard for a look; nothing is sent */
    var preview = mode !== 'real' && /[?&]poll=1/.test(location.search);
    if ((mode !== 'real' && !preview) || (window.AlimunData.viewingAs && window.AlimunData.viewingAs())) return;
    if (preview) { D.welcome = { answered: false, giftOpen: false }; if (current === 'home') render('home', false); }
    withPoll(function (P) { P.maybe(pollHelpers(preview)); });
  }
  function pollHelpers(preview) {
    return { t: t, esc: esc, icon: icon, lang: lang, locale: locale, profile: D.profile, drawing: Cast.drawing(buddyOf(D)), preview: preview,
      onDone: function (added) {
        D.welcome = { answered: true, giftOpen: !(D.welcome && D.welcome.answered && !D.welcome.giftOpen) };
        if (added) { D.tutor.seconds += added; D.tutor.fresh = false; }
        if (current === 'home' || current === 'tutor') render(current, false);
      } };
  }
  function withPoll(fn) {
    if (window.AlimunPoll) fn(window.AlimunPoll); else loadScript('/js/app/poll.js').then(function () { if (window.AlimunPoll) fn(window.AlimunPoll); });
  }

  function boot() {
    if (window.AlimunData && window.AlimunData.track) window.AlimunData.track('open_dashboard', { dashboard: 'student' });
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
      // In-page banner for students, when one is switched on in Admin (js/banner.js).
      if (!document.querySelector('script[src="/js/banner.js"]')) { var bs = document.createElement('script'); bs.src = '/js/banner.js'; bs.defer = true; document.head.appendChild(bs); }
      setTimeout(hideLoader, quick ? 0 : Math.max(0, 900 - (Date.now() - started)));
      /* The store app: the first screen is drawn, the launch screen can go (js/app/device.js) */
      if (window.AlimunDevice && window.AlimunDevice.ready) requestAnimationFrame(function () { requestAnimationFrame(window.AlimunDevice.ready); });
      welcomePoll();
    });

    window.addEventListener('hashchange', function () { if (!D) return; setSheet(false); var id = routeFromHash(); var kind = window.AlimunFeel && window.AlimunFeel.direction ? window.AlimunFeel.direction(location.hash) : 'tab'; if (id !== current || id === 'book' || id === 'practice' || id === 'cards' || id === 'tests' || id === 'library' || id === 'classes' || id === 'homework' || id === 'messages' || id === 'settings' || id === 'tutor' || id === 'help' || id === 'support') render(id, true, kind); });
    window.addEventListener('scroll', function () { if (top) top.classList.toggle('is-scrolled', window.scrollY > 8); }, { passive: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && D) setSheet(false); });

    app.addEventListener('click', function (e) {
      if (window.AlimunLaunchPop && window.AlimunLaunchPop.homeClick(e)) return;
      var el = e.target.closest('[data-more],[data-close],[data-join],[data-join-real],[data-demo-loader],[data-replay],[data-retry],[data-poll-open]');
      if (!el) return;
      if (el.hasAttribute('data-poll-open')) {
        if (window.AlimunData.viewingAs && window.AlimunData.viewingAs()) return;
        var pv = mode !== 'real';
        return withPoll(function (P) { P.open(pollHelpers(pv)); });
      }
      if (el.hasAttribute('data-more')) setSheet(!document.body.classList.contains('is-sheet-open'));
      else if (el.hasAttribute('data-close')) setSheet(false);
      else if (el.hasAttribute('data-join')) showLoader(t('app_loading_join'), 2200);
      else if (el.hasAttribute('data-join-real')) showLoader(t('app_loading_join'), 1600);
      else if (el.hasAttribute('data-demo-loader')) showLoader(t('app_loading_open'), 2200);
      else if (el.hasAttribute('data-replay')) render('kit', false);
      else if (el.hasAttribute('data-retry')) {
        showLoader(t('app_loading_open'));
        loadData().then(function (d) { D = d; current = null; start(); hideLoader(); });
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
