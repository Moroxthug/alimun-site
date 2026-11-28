/* Alimun teacher dashboard, Classes (docs/DASHBOARD_PLAN.md, step 15, part 2). Routes under #/classes:
     (none)            the timetable: next class with Start, month calendar, coming up, the last four weeks with notes and
                       how many joined, 1:1s with Join and their notes
     live/<id>         the classroom for a class date (Daily Prebuilt; /api/join-session checks the teacher and the time
     live/b/<id>       window and makes the teacher the room's owner); beside it the class conversation (step 13) and words
     notes/<id>        the class notes: words, grammar, what we did, homework, a note to the class. Drafts save as the
                       teacher types (session_notes); Publish goes through /api/generate-notes-pdf (PDF, email the first time)
     oto/<id>          the note after a 1:1 (/api/enroll oto-note)
     new               create a class (/api/create-cohort): only days and times that fit the availability for 12 weeks
     availability      the teacher's weekly free time (teacher_availability)
   Signed out or not a teacher: a sample, nothing is saved. Text: app_tc_* keys. */
(function () {
  'use strict';
  var A = null, root = null, C = null, call = null, saveTimer = null, tick = null, board = null, liveId = null, cls = null;
  var DAILY_JS = 'https://unpkg.com/@daily-co/daily-js@0.79.0/dist/daily-iframe.js';
  // Subresource Integrity: the exact file for 0.79.0 (checked against unpkg, jsdelivr and the npm tarball, 28 Nov 2026).
  // Change both together when upgrading Daily.
  var DAILY_JS_SRI = 'sha384-i1y5JwLRTVN6GijS5VLsee149Gd+n8GOv/ex8iiD6LoTDa5O+9ghd5XxIjiGoxjV';
  var MIN = 60000, HOUR = 3600000, DAY = 86400000;
  var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  var GOALS = { foundations: 'app_st_goal_foundations', relocation: 'app_st_goal_relocation', professional: 'app_st_goal_professional', academic: 'app_st_goal_academic', pleasure: 'app_st_goal_pleasure' };
  var PLANS = { community: 35, focused: 17, intensive: 6, private: 1 };
  var PLAN_KEYS = { community: 'app_tier_community', focused: 'app_tier_focused', intensive: 'app_tier_intensive', private: 'app_tier_private' };
  var SERVER_LANGS = ['English', 'German', 'Spanish', 'French', 'Portuguese', 'Italian', 'Mandarin', 'Japanese', 'Arabic'];
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WEEK = [1, 2, 3, 4, 5, 6, 0];
  var MAX_WORDS = 10;

  function t(k, v) { return A.t(k, v); }
  function esc(s) { return A.esc(s); }
  function real() { return A.mode() === 'real'; }
  function time(d) { return A.fmt(d, { hour: '2-digit', minute: '2-digit' }); }
  function longDay(d) { return A.cap(A.fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })); }
  function cohortOf(id) { return C.cohorts.filter(function (c) { return c.id === id; })[0] || {}; }
  function sessionOf(id) { return C.sessions.filter(function (s) { return s.id === id; })[0] || null; }
  function bookingOf(id) { return C.oto.filter(function (b) { return b.id === id; })[0] || null; }
  function notesState(s) { return !s.notes ? 'none' : s.notes.published_at ? 'published' : 'draft'; }
  function isOpen(s) { var a = new Date(s.at).getTime(), now = Date.now(); return s.status === 'live' || (now >= a - 15 * MIN && now <= a + 90 * MIN); }
  function otoOpen(b) { var a = new Date(b.at).getTime(), now = Date.now(); return b.status === 'booked' && now >= a - 10 * MIN && now <= a + (b.minutes + 15) * MIN; }
  function dayKey(d) { var x = new Date(d); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
  function hm(v) { return String(v || '').slice(0, 5); }
  function safeUrl(u) { try { var x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch (e) { return null; } }
  function otoTitle(b) { return t(b.kind === 'followup' ? 'app_t_oto_followup' : 'app_t_oto_private', { name: b.student }); }

  /* ---------- Sample: a teacher with two classes, built around now ---------- */
  function sample() {
    var now = Math.ceil(Date.now() / (5 * MIN)) * 5 * MIN, at = function (h) { return new Date(now + Math.round(h * 12) * 5 * MIN).toISOString(); };
    var bz = A.browserZone();
    var cos = [
      { id: 'c1', language: 'German', level: 'B1', goal_track: 'relocation', tier: 'focused', max_students: 17, enrolled_count: 9, schedule_days: ['Tuesday', 'Thursday'], schedule_time: '18:30', timezone: bz, status: 'open' },
      { id: 'c2', language: 'English', level: 'A1', goal_track: 'foundations', tier: 'intensive', max_students: 6, enrolled_count: 5, schedule_days: ['Monday', 'Wednesday', 'Friday'], schedule_time: '09:00', timezone: bz, status: 'open' }
    ];
    var words = [{ word: 'die Kaution', definition: 'the deposit', example: 'Die Kaution beträgt drei Monatsmieten.' }, { word: 'kündigen', definition: 'to give notice', example: 'Ich möchte meinen Vertrag kündigen.' }, { word: 'die Nebenkosten', definition: 'utility costs', example: 'Sind die Nebenkosten in der Miete enthalten?' }];
    var sessions = [], id = 0;
    /* d days from today at the class's own time (18:30 or 09:00) */
    var on = function (d, c) { var x = new Date(); x.setHours(c === 'c1' ? 18 : 9, c === 'c1' ? 30 : 0, 0, 0); x.setDate(x.getDate() + d); return x.toISOString(); };
    [-26, -22, -19, -15, -12, -8, -5, -1].forEach(function (d, i) {
      var c = i % 2 ? 'c2' : 'c1';
      sessions.push({ id: 's' + (++id), cohortId: c, at: on(d, c), status: 'completed', joined: c === 'c1' ? 7 + (i % 3) : 4 + (i % 2),
        notes: i === 7 ? null : i === 6 ? { id: 'n' + id, vocabulary: words, grammar_focus: 'Relativsätze\n\nDer Mann, der neben mir wohnt, ist Lehrer.', exercises: 'Reading a rental advert; role play with the landlord.', homework: '', due_date: null, teacher_note: '', published_at: null, pdf_url: null }
          : { id: 'n' + id, vocabulary: words, grammar_focus: 'Wechselpräpositionen\n\nWo? Dativ. Wohin? Akkusativ.', exercises: 'Describing a flat.', homework: 'Write to your landlord about a repair.', due_date: null, teacher_note: 'Great work today.', published_at: on(d, c), pdf_url: null } });
    });
    sessions.push({ id: 's' + (++id), cohortId: 'c1', at: at(0.1), status: 'scheduled', joined: 0, notes: null });
    [1, 2, 4, 6, 8, 9, 11, 13, 15, 16, 18, 20].forEach(function (d, i) { var c = i % 2 ? 'c1' : 'c2'; sessions.push({ id: 's' + (++id), cohortId: c, at: on(d, c), status: 'scheduled', joined: 0, notes: null }); });
    return {
      sample: true, teacher: { id: 'tp', full_name: 'Ana Weber', languages: ['German', 'English'] }, cohorts: cos, sessions: sessions,
      oto: [
        { id: 'b1', kind: 'followup', at: at(-22), minutes: 20, status: 'booked', note: '', student: 'Sara Rossi' },
        { id: 'b2', kind: 'followup', at: at(26), minutes: 20, status: 'booked', note: '', student: 'Mei Chen' },
        { id: 'b3', kind: 'private', at: at(-70), minutes: 60, status: 'completed', note: 'Worked on the subjunctive; keep reading the news aloud.', student: 'Lukas Brandt' }
      ],
      slots: [
        { id: 'a1', day_of_week: 1, start_time: '08:00:00', end_time: '12:00:00', timezone: bz },
        { id: 'a2', day_of_week: 2, start_time: '17:00:00', end_time: '21:00:00', timezone: bz },
        { id: 'a3', day_of_week: 3, start_time: '08:00:00', end_time: '12:00:00', timezone: bz },
        { id: 'a4', day_of_week: 4, start_time: '17:00:00', end_time: '21:00:00', timezone: bz },
        { id: 'a5', day_of_week: 5, start_time: '08:00:00', end_time: '12:00:00', timezone: bz }
      ]
    };
  }
  function load() {
    var d0 = !real() ? Promise.resolve(sample()) : window.AlimunData.teacherClasses().then(function (d) { return d && d.teacher ? d : sample(); });
    return d0.then(withCourses);
  }
  /* The prepared lessons of each class's course (docs/LESSONS_PLAN.md), from js/app/teach-lessons.js */
  function withCourses(d) {
    var L = window.AlimunTeachLessons;
    d.courses = {};
    if (d.sample) {
      /* Sample: the English A1 class has its lessons in order; no notes from the German class */
      var n = 0;
      d.sessions.filter(function (s) { return s.cohortId === 'c2'; }).sort(function (a, b) { return new Date(a.at) - new Date(b.at); })
        .forEach(function (s) { s.notes = null; if (s.status !== 'cancelled') s.lessonNo = ++n; });
    }
    if (!L) return Promise.resolve(d);
    return Promise.all(d.cohorts.map(function (co) { return L.courseFor(co.language, co.level).then(function (c) { if (c) d.courses[co.id] = c; }); })).then(function () { return d; });
  }
  function lessonFor(s) {
    var L = window.AlimunTeachLessons, c = s && C.courses && C.courses[s.cohortId];
    var l = c && L ? L.lessonOf(c, s.lessonNo) : null;
    return c ? { course: c, lesson: l } : null;
  }
  /* The lesson for a class date: what it is, a link to it, and the choice to change it */
  function lessonCard(s, i) {
    var x = lessonFor(s);
    if (!x) return '';
    var L = window.AlimunTeachLessons, l = x.lesson;
    var opts = '<option value="auto">' + esc(t('app_tc_lesson_auto')) + '</option>' + x.course.lessons.map(function (y, k) {
      return '<option value="' + (k + 1) + '"' + (s.lessonPinned && s.lessonNo === k + 1 ? ' selected' : '') + '>' + esc(y.title) + '</option>';
    }).join('') + '<option value="none"' + (s.lessonPinned && !s.lessonNo ? ' selected' : '') + '>' + esc(t('app_tc_lesson_none')) + '</option>';
    return '<section class="card card--lime span-12" style="--i:' + i + '" aria-labelledby="h-lesson"><h2 class="t-h2" id="h-lesson">' + esc(t('app_tc_lesson_h')) + '</h2>' +
      (l ? '<p class="t-h3" style="margin-top:8px">' + esc(l.title) + '</p><p class="t-small">' + esc(t(L.kindLabel(l.kind))) + (s.lessonPinned ? '. ' + esc(t('app_tc_lesson_pinned')) : '') + '</p>' +
        (l.focus ? '<p class="t-body" style="margin-top:8px">' + (window.AlimunEx ? window.AlimunEx.md(l.focus) : esc(l.focus)) + '</p>' : '')
        : '<p class="t-body" style="margin-top:8px">' + esc(t(s.lessonPinned ? 'app_tc_lesson_none_p' : 'app_tc_lesson_end')) + '</p>') +
      '<div class="btn-row" style="margin-top:16px;align-items:flex-end">' + (l && !l.planned ? '<a class="btn btn--primary btn--sm" href="' + esc(L.hrefOf(x.course, l)) + '">' + esc(t('app_tc_lesson_open')) + '</a>' : '') +
      '<label class="st-field" style="margin:0;min-width:240px"><span class="st-lbl">' + esc(t('app_tc_lesson_change')) + '</span><select class="st-in" data-tc-lesson="' + esc(s.id) + '">' + opts + '</select></label></div>' +
      '<p class="t-small st-msg" data-lessonmsg aria-live="polite"></p></section>';
  }
  function changeLesson(el) {
    var id = el.getAttribute('data-tc-lesson'), v = el.value, s = sessionOf(id), msg = root.querySelector('[data-lessonmsg]');
    var no = v === 'auto' || v === 'none' ? null : +v;
    if (C.sample) {
      /* Sample: renumber here the way the database does */
      if (v === 'auto') s.lessonPinned = false; else { s.lessonPinned = true; s.lessonNo = no; }
      var n = 0;
      C.sessions.filter(function (x) { return x.cohortId === s.cohortId && x.status !== 'cancelled'; }).sort(function (a, b) { return new Date(a.at) - new Date(b.at); })
        .forEach(function (x) { if (x.lessonPinned) { if (x.lessonNo) n = x.lessonNo; return; } n++; x.lessonNo = n <= 48 ? n : null; });
      A.rerender();
      return;
    }
    el.disabled = true;
    if (msg) { msg.textContent = t('app_tc_lesson_saving'); msg.classList.remove('is-bad'); }
    window.AlimunData.setSessionLesson(id, no, v === 'auto').then(reload).then(function () { A.rerender(); },
      function () { el.disabled = false; if (msg) { msg.textContent = t('app_tc_save_error'); msg.classList.add('is-bad'); } });
  }

  /* ---------- Timetable ---------- */
  function upcoming() {
    var now = Date.now(), ev = [];
    C.sessions.forEach(function (s) { if (s.status !== 'cancelled' && new Date(s.at).getTime() + 90 * MIN > now) ev.push({ kind: 'class', at: s.at, s: s }); });
    C.oto.forEach(function (b) { if (b.status === 'booked' && new Date(b.at).getTime() + (b.minutes + 15) * MIN > now) ev.push({ kind: 'oto', at: b.at, b: b }); });
    return ev.sort(function (a, b) { return new Date(a.at) - new Date(b.at); });
  }
  function nextCard() {
    var s = C.sessions.filter(function (x) { return x.status !== 'cancelled' && x.status !== 'completed' && new Date(x.at).getTime() + 90 * MIN > Date.now(); })[0];
    var head = '<section class="card card--forest span-8' + (s ? '' : ' card--center') + '" style="--i:0" aria-labelledby="h-next">';
    if (!s) return head + '<h2 class="t-h1" id="h-next">' + esc(t(C.cohorts.length ? 'app_t_next_none_h' : 'app_t_next_noclass_h')) + '</h2><p class="t-lead" style="margin-top:12px">' + esc(t(C.cohorts.length ? 'app_t_next_none_p' : 'app_t_next_noclass_p')) + '</p></section>';
    var co = cohortOf(s.cohortId);
    return head + '<h2 class="t-h1" id="h-next">' + esc(t('app_t_next_when', { day: A.dayName(s.at), time: time(s.at) })) + '</h2>' +
      '<p class="t-lead" style="margin-top:12px">' + esc(A.className(co)) + ', ' + esc(A.tn('app_t_students_n', co.enrolled_count || 0)) + '. <span data-countdown="' + esc(s.at) + '">' + esc(countdown(s)) + '</span></p>' +
      (function () { var x = lessonFor(s); return x && x.lesson ? '<p class="t-body" style="margin-top:8px">' + esc(t('app_tc_lesson_next', { title: x.lesson.title })) + '</p>' : ''; })() +
      '<div class="btn-row" style="margin-top:26px">' + (isOpen(s) ? '<a class="btn btn--lime" href="#/classes/live/' + esc(s.id) + '">' + A.icon('play') + esc(t('app_t_start')) + '</a>' : '') +
      '<a class="btn btn--ghost btn--on-forest" href="#/classes/notes/' + esc(s.id) + '">' + esc(t('app_t_prepare')) + '</a></div>' +
      (isOpen(s) ? '' : '<p class="t-small tc-open-note">' + esc(t('app_tc_opens')) + '</p>') + '</section>';
  }
  function countdown(s) {
    var ms = new Date(s.at).getTime() - Date.now();
    if (s.status === 'live' || (ms <= 0 && ms > -90 * MIN)) return t('app_t_live_now');
    if (ms > DAY || ms < HOUR) return t('app_t_starts', { when: A.relative(ms) });
    var h = Math.floor(ms / HOUR), m = Math.floor((ms % HOUR) / MIN);
    return t('app_tc_countdown', { h: h, m: ('0' + m).slice(-2) });
  }
  function stageCard() {
    return '<section class="stage span-4" style="--i:1;background:var(--t-lime)" aria-hidden="true"><div class="bub think">' + esc(t('app_tc_bub')) + '</div>' + A.Cast.drawing('mug') + '</section>';
  }
  function events() {
    var ev = {};
    function add(k, e) { (ev[k] = ev[k] || []).push(e); }
    C.sessions.forEach(function (s) { if (s.status !== 'cancelled') add(dayKey(s.at), { kind: 'class', at: s.at, text: A.className(cohortOf(s.cohortId)), href: '#/classes/notes/' + s.id }); });
    C.oto.forEach(function (b) { add(dayKey(b.at), { kind: 'oto', at: b.at, text: otoTitle(b), href: '#/classes/oto/' + b.id }); });
    Object.keys(ev).forEach(function (k) { ev[k].sort(function (a, b) { return new Date(a.at) - new Date(b.at); }); });
    return ev;
  }
  function calendarHtml() {
    var ev = events(), m = C.month, first = new Date(m.y, m.m, 1), today = dayKey(Date.now());
    var lead = (first.getDay() + 6) % 7, days = new Date(m.y, m.m + 1, 0).getDate();
    var names = [];
    for (var k = 0; k < 7; k++) names.push(new Intl.DateTimeFormat(A.locale, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + k))));
    var cells = '';
    for (var i = 0; i < lead; i++) cells += '<span class="cal__cell is-pad" aria-hidden="true"></span>';
    for (var d = 1; d <= days; d++) {
      var key = m.y + '-' + ('0' + (m.m + 1)).slice(-2) + '-' + ('0' + d).slice(-2), list = ev[key] || [];
      var kinds = {}; list.forEach(function (e) { kinds[e.kind] = true; });
      cells += '<button class="cal__cell' + (key === today ? ' is-today' : '') + (key === C.day ? ' is-on' : '') + (list.length ? ' has-ev' : '') + '" type="button" data-tc="day" data-day="' + key + '" aria-pressed="' + (key === C.day) + '"' +
        ' aria-label="' + esc(A.fmt(new Date(m.y, m.m, d), { day: 'numeric', month: 'long' }) + (list.length ? ': ' + list.map(function (e) { return e.text; }).join(', ') : '')) + '">' +
        '<span>' + d + '</span><i class="cal__dots">' + ['class', 'oto'].filter(function (x) { return kinds[x]; }).map(function (x) { return '<b class="dot dot--' + x + '"></b>'; }).join('') + '</i></button>';
    }
    var title = A.fmt(first, { month: 'long', year: 'numeric' });
    var sel = ev[C.day] || [], p = C.day.split('-');
    return '<section class="card span-7 cal" style="--i:2" aria-labelledby="h-cal"><div class="cal__top"><h2 class="t-h2" id="h-cal">' + esc(t('app_tc_cal_h')) + '</h2>' +
      '<div class="cal__nav"><button class="btn btn--quiet btn--sm" type="button" data-tc="month" data-d="-1" aria-label="' + esc(t('app_cl_prev_month')) + '">' + A.icon('back') + '</button>' +
      '<b class="cal__month">' + esc(title) + '</b><button class="btn btn--quiet btn--sm" type="button" data-tc="month" data-d="1" aria-label="' + esc(t('app_cl_next_month')) + '">' + A.icon('arrow') + '</button></div></div>' +
      '<p class="t-small cal__key"><b class="dot dot--class"></b>' + esc(t('app_tc_key_class')) + ' <b class="dot dot--oto"></b>' + esc(t('app_tc_key_oto')) + '</p>' +
      '<div class="cal__grid" role="group" aria-label="' + esc(title) + '">' + names.map(function (n) { return '<span class="cal__wd" aria-hidden="true">' + esc(n) + '</span>'; }).join('') + cells + '</div>' +
      '<div class="cal__day" aria-live="polite"><h3 class="t-h3">' + esc(longDay(new Date(+p[0], +p[1] - 1, +p[2]))) + '</h3>' +
      (sel.length ? sel.map(function (e) {
        return '<p class="cal__ev"><b class="dot dot--' + e.kind + '"></b><a class="linkish" href="' + e.href + '"><b>' + esc(time(e.at)) + '</b> ' + esc(e.text) + '</a></p>';
      }).join('') : '<p class="t-body cal__none">' + esc(t('app_tc_day_none')) + '</p>') + '</div></section>';
  }
  function notesLabel(s) {
    var st = notesState(s);
    return t(st === 'published' ? 'app_tc_notes_published' : st === 'draft' ? 'app_tc_notes_draft' : 'app_tc_notes_none');
  }
  function comingCard() {
    var ev = upcoming().slice(0, 6);
    var html = '<section class="card span-5" style="--i:3" aria-labelledby="h-up"><h2 class="t-h2" id="h-up">' + esc(t('app_tc_up_h')) + '</h2>';
    if (!ev.length) return html + '<p class="t-body" style="margin-top:12px">' + esc(t('app_t_week_none')) + '</p></section>';
    return html + '<div class="tt-week">' + ev.map(function (e) {
      if (e.kind === 'oto') {
        var b = e.b;
        return '<div class="tt-row tt-row--wide"><span class="tt-row__time">' + esc(A.dayName(b.at)) + '<br>' + esc(time(b.at)) + '</span><span><b>' + esc(otoTitle(b)) + '</b><small>' + esc(t('app_t_minutes', { n: b.minutes })) + '</small>' +
          (otoOpen(b) ? '<a class="btn btn--primary btn--sm tc-row-btn" href="#/classes/live/b/' + esc(b.id) + '">' + A.icon('play') + esc(t('app_tc_join')) + '</a>' : '') + '</span></div>';
      }
      var s = e.s, co = cohortOf(s.cohortId);
      return '<div class="tt-row tt-row--wide"><span class="tt-row__time">' + esc(A.dayName(s.at)) + '<br>' + esc(time(s.at)) + '</span><span><b>' + esc(A.className(co)) + '</b><small>' +
        esc(A.tn('app_t_students_n', co.enrolled_count || 0) + ', ' + notesLabel(s)) + '</small>' +
        (isOpen(s) ? '<a class="btn btn--primary btn--sm tc-row-btn" href="#/classes/live/' + esc(s.id) + '">' + A.icon('play') + esc(t('app_t_start')) + '</a>' : '<a class="linkish tc-row-link" href="#/classes/notes/' + esc(s.id) + '">' + esc(t('app_t_prepare')) + '</a>') + '</span></div>';
    }).join('') + '</div></section>';
  }
  function pastCard() {
    var now = Date.now(), list = [];
    C.sessions.forEach(function (s) { if (s.status !== 'cancelled' && new Date(s.at).getTime() + HOUR < now) list.push({ at: s.at, s: s }); });
    C.oto.forEach(function (b) { if (new Date(b.at).getTime() < now) list.push({ at: b.at, b: b }); });
    list.sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    var html = '<section class="card span-12" style="--i:4" aria-labelledby="h-past"><h2 class="t-h2" id="h-past">' + esc(t('app_tc_past_h')) + '</h2>';
    if (!list.length) return html + '<p class="t-body" style="margin-top:12px">' + esc(t('app_tc_past_none')) + '</p></section>';
    return html + '<div class="tt-week tc-past">' + list.map(function (e) {
      if (e.b) {
        var b = e.b;
        return '<div class="tt-row tt-row--wide"><span class="tt-row__time">' + esc(A.cap(A.fmt(b.at, { weekday: 'short', day: 'numeric', month: 'short' }))) + '</span><span><b>' + esc(otoTitle(b)) + '</b><small>' +
          esc(b.note ? t('app_tc_oto_noted') : t('app_tc_oto_unnoted')) + '</small></span>' +
          '<a class="btn btn--' + (b.note ? 'quiet' : 'primary') + ' btn--sm" href="#/classes/oto/' + esc(b.id) + '">' + esc(t(b.note ? 'app_tc_edit_note' : 'app_tc_write_note')) + '</a></div>';
      }
      var s = e.s, st = notesState(s);
      return '<div class="tt-row tt-row--wide"><span class="tt-row__time">' + esc(A.cap(A.fmt(s.at, { weekday: 'short', day: 'numeric', month: 'short' }))) + '</span><span><b>' + esc(A.className(cohortOf(s.cohortId))) + '</b><small>' +
        esc(t('app_tc_joined', { n: s.joined, of: cohortOf(s.cohortId).enrolled_count || 0 }) + ', ' + notesLabel(s)) + '</small></span>' +
        '<a class="btn btn--' + (st === 'published' ? 'quiet' : 'primary') + ' btn--sm" href="#/classes/notes/' + esc(s.id) + '">' + esc(t(st === 'published' ? 'app_tc_edit_notes' : st === 'draft' ? 'app_tc_finish_notes' : 'app_tc_write_notes')) + '</a></div>';
    }).join('') + '</div></section>';
  }
  function timetableView() {
    return '<div class="view__head"><div><h1 class="t-h1">' + esc(t('app_t_nav_classes')) + '</h1><p class="t-lead">' + esc(t('app_tc_lead')) + '</p></div>' +
      '<div class="btn-row"><a class="btn btn--primary btn--sm" href="#/classes/new">' + A.icon('plus') + esc(t('app_tc_new')) + '</a><a class="btn btn--ghost btn--sm" href="#/classes/availability">' + esc(t('app_tc_avail')) + '</a><a class="btn btn--ghost btn--sm" href="#/classes/practice">' + esc(t('app_pr_h')) + '</a></div></div>' +
      '<div class="grid rise"><div class="span-12" data-contracts hidden></div>' + nextCard() + stageCard() + calendarHtml() + comingCard() + pastCard() + sampleLine() + '</div>';
  }

  /* ---------- Course contracts (rooms of the new price list, docs/LAUNCH_PRICING_SPEC.md section 7) ----------
     Each room is a separate course contract the teacher may accept or decline, with no effect on later offers. */
  var KONTRACTS = null;
  function roomName(r) {
    var lang = '\u2068' + t(/_de$/.test(r.product_key) || r.language === 'German' ? 'app_pp_lang_de' : 'app_pp_lang_en') + '\u2069';
    var key = /^intensive_/.test(r.product_key) ? 'app_pp_intensive_h' : /^level_/.test(r.product_key) ? 'app_pp_level_h' : /^exam_/.test(r.product_key) ? 'app_pp_exam_h' : /^open_/.test(r.product_key) ? 'app_pp_open_h' : 'app_pp_help_h';
    return t(key, { lang: lang }) + ' ' + r.level;
  }
  function kWeekdays(days) {
    var idx = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
    var f = new Intl.DateTimeFormat(A.locale, { weekday: 'long', timeZone: 'UTC' });
    var names = (days || []).map(function (d) { return idx[d] == null ? d : f.format(new Date(Date.UTC(2024, 0, 7 + idx[d]))); });
    try { return new Intl.ListFormat(A.locale, { style: 'long', type: 'conjunction' }).format(names); } catch (e) { return names.join(', '); }
  }
  function contractsHtml() {
    var rooms = (KONTRACTS && KONTRACTS.rooms) || [];
    if (!rooms.length) return '';
    return '<section class="card card--sun" aria-labelledby="tk-h"><h2 class="t-h2" id="tk-h">' + esc(t('app_tk_h')) + '</h2><p class="t-body" style="margin-top:6px">' + esc(t('app_tk_p')) + '</p>' +
      '<div class="tt-week" style="margin-top:12px">' + rooms.map(function (r) {
        var start = new Intl.DateTimeFormat(A.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(r.starts_on + 'T12:00:00Z'));
        var line = t('app_tk_offer', { room: roomName(r), date: start, days: kWeekdays(r.schedule_days), time: String(r.schedule_time || '').slice(0, 5), zone: r.timezone, n: r.learners });
        var state = r.role === 'substitute' ? t('app_tk_substitute') : r.contract_accepted_at ? t('app_tk_accepted') : r.contract_declined_at ? t('app_tk_declined') : !r.contract_offered_at ? t('app_tk_waiting') : '';
        var ask = r.role === 'teacher' && r.contract_offered_at && !r.contract_accepted_at && !r.contract_declined_at;
        return '<div class="tt-row tt-row--plain"><span><b><bdi>' + esc(roomName(r)) + '</bdi></b><small>' + esc(line + (state ? ' ' + state : '')) + '</small></span>' +
          (ask ? '<span class="btn-row"><button class="btn btn--primary btn--sm" type="button" data-tc="contract" data-id="' + esc(r.id) + '" data-ok="1">' + esc(t('app_tk_accept')) + '</button>' +
            '<button class="btn btn--quiet btn--sm" type="button" data-tc="contract" data-id="' + esc(r.id) + '" data-ok="0">' + esc(t('app_tk_decline')) + '</button></span>' : '') + '</div>';
      }).join('') + '</div><p class="t-small st-msg" data-tk-msg aria-live="polite"></p></section>';
  }
  function sampleContracts() {
    var d = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);
    return { rooms: [{ id: 'k1', product_key: 'level_de', language: 'German', level: 'B1', starts_on: d, schedule_days: ['Monday', 'Tuesday', 'Thursday'], schedule_time: '19:00', timezone: 'Europe/Berlin', learners: 9, role: 'teacher', contract_offered_at: new Date().toISOString() }] };
  }
  function drawContracts() {
    var box = root && root.querySelector('[data-contracts]');
    if (!box) return;
    var html = contractsHtml();
    box.innerHTML = html;
    box.hidden = !html;
  }
  function loadContracts() {
    var go = C.sample ? Promise.resolve(sampleContracts()) : window.AlimunData.myContracts();
    go.then(function (d) { KONTRACTS = d; drawContracts(); }, function (e) { console.warn('[Alimun] Course contracts', e && e.message); });
  }
  function answer(el) {
    var id = el.getAttribute('data-id'), ok = el.getAttribute('data-ok') === '1', msg = root.querySelector('[data-tk-msg]');
    if (C.sample) { if (msg) msg.textContent = t('app_tc_sample'); return; }
    el.disabled = true;
    window.AlimunData.answerContract(id, ok).then(function () {
      KONTRACTS.rooms.forEach(function (r) { if (r.id === id) { if (ok) r.contract_accepted_at = new Date().toISOString(); else r.contract_declined_at = new Date().toISOString(); } });
      drawContracts();
    }, function (e) { el.disabled = false; if (msg) msg.textContent = t('app_tk_err'); console.warn('[Alimun] Contract', e && e.message); });
  }
  function sampleLine() { return C.sample ? '<p class="t-tiny span-12">' + esc(t('app_tc_sample')) + '</p>' : ''; }

  /* ---------- The practice classroom (docs/TEACHER_ONBOARDING_PLAN.md) ----------
     #/classes/practice: a private room of the teacher's own for an hour, any time, with the board on a prepared lesson
     and a second pass to join as a learner from a phone or another browser. Nothing is saved or recorded. */
  var PRACTICE = { course: 'English-A2', lesson: 'c02' }, guest = null;
  function practiceView() {
    liveId = 'practice'; guest = null;
    document.body.classList.add('is-reading');
    var CR = window.AlimunClassroom;
    /* What to try, in three short parts with headings, at reading size (no scroll box inside the panel) */
    var tips = '<div class="pr-tips">' + (C.sample ? '<p class="pr-note">' + esc(t('app_pr_sample')) + '</p>' : '') +
      '<section><h3 class="t-h3">' + esc(t('app_pr_board_h')) + '</h3><p class="t-body">' + esc(t('app_pr_try_board')) + '</p></section>' +
      '<section><h3 class="t-h3">' + esc(t('app_pr_cam_h')) + '</h3><p class="t-body">' + esc(t('app_pr_try_p')) + '</p></section>' +
      '<section><h3 class="t-h3">' + esc(t('app_pr_guest_h')) + '</h3><p class="t-body">' + esc(t('app_pr_guest_p')) + '</p>' +
      '<div data-guest>' + (C.sample ? '' : '<p class="t-small">' + esc(t('app_pr_guest_wait')) + '</p>') + '</div></section>' +
      '<p><a class="linkish" href="#/help/a/lessons-and-the-classroom-board" target="_blank" rel="noopener">' + esc(t('app_pr_help')) + '</a></p></div>';
    var actions = '<button class="btn btn--lime btn--sm" type="button" data-tc="board" aria-pressed="false">' + CR.icon('board') + '<span>' + esc(t('app_bd_open')) + '</span></button>';
    return CR.shell({ A: A, role: 'teacher', title: t('app_pr_h'), sub: esc(t('app_pr_sub')), back: '#/classes', practice: true, noVideo: C.sample, board: true, actions: actions,
      tabs: [{ id: 'try', label: t('app_pr_tab'), icon: 'notes', html: tips }], wait: t('app_pr_opening'), art: 'owl' });
  }
  function drawGuest() {
    var box = root && root.querySelector('[data-guest]');
    if (!box) return;
    if (!guest) { box.innerHTML = '<p class="t-tiny">' + esc(t('app_pr_guest_none')) + '</p>'; return; }
    box.innerHTML = '<div class="btn-row"><button class="btn btn--primary btn--sm" type="button" data-tc="copyguest">' + esc(t('app_pr_copy')) + '</button>' +
      '<a class="btn btn--ghost btn--sm" href="' + esc(guest) + '" target="_blank" rel="noopener">' + esc(t('app_pr_open_tab')) + '</a></div><p class="t-tiny" data-guestmsg aria-live="polite"></p>';
  }
  function copyGuest() {
    var m = root.querySelector('[data-guestmsg]'), say = function (k) { if (m) m.textContent = t(k); };
    if (!guest) return;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(guest).then(function () { say('app_pr_copied'); }, function () { say('app_pr_copy_fail'); });
    else say('app_pr_copy_fail');
  }
  function joinPractice() {
    if (C.sample) { liveSay('app_pr_sample'); startBoard('practice', null); return; }
    window.AlimunData.practiceRoom().then(function (j) {
      var url = safeUrl(j.url);
      if (!url) throw { message: '' };
      guest = safeUrl(j.guestUrl);
      drawGuest();
      return loadDaily().then(function (D) {
        var box = root.querySelector('[data-frame]');
        if (!box) return;
        box.innerHTML = '';
        leave();
        call = D.createFrame(box, roomOptions());
        if (cls) cls.attach(call);
        call.on('left-meeting', function () { leave(); if (location.hash.indexOf('#/classes/practice') === 0) location.hash = '#/classes'; });
        startBoard('practice', call);
        return call.join({ url: url, token: j.token });
      });
    }).catch(function (e) { drawGuest(); liveSay('app_tc_join_error', e && e.message ? e.message : null); });
  }

  /* ---------- Classroom ---------- */
  function liveView(kind, id) {
    liveId = kind === 'b' ? null : id;
    document.body.classList.add('is-reading');
    var s = kind === 'b' ? null : sessionOf(id), b = kind === 'b' ? bookingOf(id) : null;
    var title = s ? A.className(cohortOf(s.cohortId)) : b ? otoTitle(b) : t('app_tc_classroom');
    var last = s ? C.sessions.filter(function (x) { return x.cohortId === s.cohortId && x.notes && (x.notes.vocabulary || []).length && new Date(x.at) < new Date(s.at); }).pop() : null;
    var lang = s ? (window.AlimunData.langCode(cohortOf(s.cohortId).language) || 'en') : 'en';
    var CR = window.AlimunClassroom, lx = s ? lessonFor(s) : null, sub = '', tabs = [], actions = '';
    if (lx && lx.lesson && !lx.lesson.planned) sub = '<a class="linkish" href="' + esc(window.AlimunTeachLessons.hrefOf(lx.course, lx.lesson)) + '" target="_blank" rel="noopener">' + esc(lx.lesson.title) + '</a>';
    if (s) {
      tabs.push({ id: 'chat', label: t('app_cr_chat'), icon: 'chat', html: CR.chatHtml(A) });
      tabs.push({ id: 'notes', label: t('app_cr_notes'), icon: 'notes', html: '<form class="st-form tc-notes cr-notes" data-notes="' + esc(s.id) + '" novalidate><p class="t-small">' + esc(t('app_cr_notes_p')) + '</p>' + notesFields(s) + '</form>' +
        '<p class="cr-more"><a class="linkish" href="#/classes/notes/' + esc(s.id) + '" target="_blank" rel="noopener">' + esc(t('app_cr_notes_full')) + '</a></p>' });
      if (last) tabs.push({ id: 'words', label: t('app_cr_words'), icon: 'words', html: '<p class="t-small">' + esc(t('app_tc_last_words')) + '</p>' + CR.wordsHtml(A, last.notes.vocabulary, lang) });
      actions = '<button class="btn btn--lime btn--sm" type="button" data-tc="board" aria-pressed="false">' + CR.icon('board') + '<span>' + esc(t('app_bd_open')) + '</span></button>' +
        '<button class="btn btn--ghost btn--sm" type="button" data-cr="open" data-k="notes">' + CR.icon('notes') + '<span>' + esc(t('app_cr_notes')) + '</span></button>';
    } else if (b) {
      actions = '<a class="btn btn--ghost btn--sm" href="#/classes/oto/' + esc(b.id) + '" target="_blank" rel="noopener">' + CR.icon('notes') + '<span>' + esc(t('app_tc_write_note')) + '</span></a>';
    }
    return CR.shell({ A: A, role: 'teacher', title: title, sub: sub, board: !!s, actions: actions, tabs: tabs, wait: t('app_tc_opening'), art: 'owl' });
  }
  /* Daily Prebuilt in Alimun's colours and the dashboard's language (Daily has no Arabic or Chinese: English; Darija: French).
     The name comes from the meeting token, so it is not asked for or changed in the room. */
  var DAILY_LANGS = { en: 'en', es: 'es', fr: 'fr', de: 'de', it: 'it', pt: 'pt', ma: 'fr' };
  function roomOptions() {
    return {
      iframeStyle: { width: '100%', height: '100%', border: '0', borderRadius: '20px', background: '#1a443c' },
      showLeaveButton: true, showFullscreenButton: true, showUserNameChangeUI: false,
      lang: DAILY_LANGS[A && A.lang] || 'en',
      theme: { colors: { accent: '#ceff65', accentText: '#080808', background: '#ffffff', backgroundAccent: '#f0efe9', baseText: '#080808', border: '#eeeeec',
        mainAreaBg: '#1a443c', mainAreaBgAccent: '#285449', mainAreaText: '#ffffff', supportiveText: '#5c5c5a' } }
    };
  }
  function loadDaily() {
    if (window.DailyIframe) return Promise.resolve(window.DailyIframe);
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = DAILY_JS; s.integrity = DAILY_JS_SRI; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = function () { window.DailyIframe ? ok(window.DailyIframe) : no(new Error('Daily did not load')); };
      s.onerror = function () { no(new Error('Daily did not load')); };
      document.head.appendChild(s);
    });
  }
  function liveSay(k, extra) {
    var m = root.querySelector('[data-livemsg]');
    if (m) m.textContent = extra ? t(k) + ' ' + extra : t(k);
    var w = root.querySelector('.cl-live__wait .loader'); if (w) w.remove();
  }
  /* The sample classroom shows its people as a video call would (drawings in place of cameras), not an empty frame */
  function sampleTiles() {
    var f = root.querySelector('[data-frame]');
    if (!f) return;
    var who = [[C.teacher.full_name, 'owl', 'var(--t-mint)'], ['Mei Chen', 'cat', 'var(--t-sun)'], ['Jonas Berg', 'dog', 'var(--t-coral)'], ['Sofia Ruiz', 'parrot', 'var(--t-lime)']];
    f.innerHTML = '<div class="cr-tiles">' + who.map(function (w) {
      return '<div class="cr-tile" style="background:' + w[2] + '">' + A.Cast.drawing(w[1]) + '<span>' + esc(w[0]) + '</span></div>';
    }).join('') + '</div>';
  }
  function join(kind, id) {
    if (C.sample) { liveSay('app_tc_sample_join'); if (A.Cast && A.Cast.drawing) sampleTiles(); return; }
    var body = kind === 'b' ? { bookingId: id } : { sessionId: id };
    window.AlimunData.token().then(function (tok) {
      return fetch('/api/join-session', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(body) });
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw { message: j.message || j.error || '' }; return j; }); })
      .then(function (j) {
        var url = safeUrl(j.url);
        if (!url) throw { message: '' };
        return loadDaily().then(function (D) {
          var box = root.querySelector('[data-frame]');
          if (!box) return;
          box.innerHTML = '';
          leave();
          call = D.createFrame(box, roomOptions());
          if (cls) cls.attach(call);
          call.on('left-meeting', function () { leave(); if (location.hash.indexOf('#/classes/live') === 0) location.hash = '#/classes'; });
          if (kind !== 'b') startBoard(id, call);
          return call.join(j.token ? { url: url, token: j.token } : { url: url });
        });
      }).catch(function (e) { liveSay('app_tc_join_error', e && e.message ? e.message : null); });
  }
  /* The live board (js/app/board.js): the lesson's board pages beside the video, sent to the students */
  function startBoard(id, frame) {
    if (board || !window.AlimunBoard) return board;
    if (id === 'practice') {
      var pel = root.querySelector('[data-board]');
      if (!pel) return null;
      try { localStorage.removeItem('alimun-board-practice'); } catch (e) { /* storage blocked */ }
      board = window.AlimunBoard.create({ A: A, role: 'teacher', frame: frame || null, sessionId: 'practice', course: PRACTICE.course, lesson: PRACTICE.lesson, persist: false,
        words: [{ word: 'every day', definition: 'on each day' }, { word: 'usually', definition: 'most of the time' }, { word: 'never', definition: 'not at any time' }] });
      var pb = board;
      board.mount(pel).then(function () { if (board === pb) setBoardOpen(true); });
      return board;
    }
    var s = sessionOf(id), x = s ? lessonFor(s) : null, el = root.querySelector('[data-board]');
    if (!s || !el) return null;
    var lastWords = (C.sessions.filter(function (y) { return y.cohortId === s.cohortId && y.notes && (y.notes.vocabulary || []).length && new Date(y.at) < new Date(s.at); }).pop() || { notes: {} }).notes.vocabulary || [];
    board = window.AlimunBoard.create({ A: A, role: 'teacher', frame: frame || null, sessionId: s.id, course: x ? x.course.id : null, lesson: x && x.lesson ? x.lesson.id : null, persist: !C.sample, words: lastWords });
    var b = board;
    board.mount(el).then(function () {
      if (board && board.shown()) setBoardOpen(true);
      if (!C.sample && window.AlimunData.boardOf) window.AlimunData.boardOf(s.id).then(function (saved) { if (board === b) b.load(saved); }, function () { /* the browser's copy stays */ });
    });
    return board;
  }
  /* The class date page: the board saved from class (step L5), read-only, with every student's solo work, and whether
     students see it with the class notes */
  function boardCard(id) {
    var box = root.querySelector('[data-boardcard]');
    if (!box || C.sample || !window.AlimunData.boardOf || !window.AlimunBoard) return;
    window.AlimunData.boardOf(id).then(function (saved) {
      if (!saved.board || !root.contains(box)) return;
      var b = saved.board;
      box.hidden = false;
      box.innerHTML = '<section class="card" aria-labelledby="h-board"><h2 class="t-h2" id="h-board">' + esc(t('app_bd_saved_h')) + '</h2>' +
        '<label class="st-day" style="margin-top:10px"><input type="checkbox" data-board-share' + (b.shared ? ' checked' : '') + '><span>' + esc(t('app_bd_share')) + '</span></label>' +
        '<p class="t-small st-msg" data-sharemsg aria-live="polite"></p>' +
        '<details style="margin-top:10px"><summary class="linkish">' + esc(t('app_bd_see')) + '</summary><div class="tc-board-view" data-board-view></div></details></section>';
      var v = window.AlimunBoard.create({ A: A, role: 'viewer', data: b, work: saved.work });
      box.querySelector('details').addEventListener('toggle', function () { if (this.open && !this.__on) { this.__on = true; v.mount(box.querySelector('[data-board-view]')); } });
      box.querySelector('[data-board-share]').addEventListener('change', function (e) {
        var el = e.target, msg = box.querySelector('[data-sharemsg]');
        el.disabled = true;
        window.AlimunData.setBoardShared(id, el.checked).then(function () { el.disabled = false; msg.textContent = t(el.checked ? 'app_bd_shared_on' : 'app_bd_shared_off'); msg.classList.remove('is-bad'); },
          function () { el.disabled = false; el.checked = !el.checked; msg.textContent = t('app_tc_save_error'); msg.classList.add('is-bad'); });
      });
    }, function () { /* no board card */ });
  }
  function setBoardOpen(on) {
    var btn = root.querySelector('[data-tc="board"]');
    if (cls) cls.board(on);
    if (btn) { btn.setAttribute('aria-pressed', String(on)); btn.classList.toggle('btn--primary', on); btn.classList.toggle('btn--lime', !on); btn.querySelector('span').textContent = t(on ? 'app_bd_close' : 'app_bd_open'); }
    if (board) { if (board.shown() !== on) board.show(on); board.fit(); }
  }
  function toggleBoard() {
    if (!liveId) return;
    if (!board) startBoard(liveId, call);
    if (board) setBoardOpen(!root.querySelector('[data-cr]').classList.contains('has-board'));
  }
  function leave() {
    if (board) { board.destroy(); board = null; }
    if (!call) return;
    var c = call; call = null;
    try { var p = c.leave(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* already gone */ }
    try { c.destroy(); } catch (e) { /* already gone */ }
  }
  /* ---------- Class notes ---------- */
  function splitFocus(g) { g = String(g || ''); var i = g.indexOf('\n\n'); return i < 0 ? [g, ''] : [g.slice(0, i), g.slice(i + 2)]; }
  /* The class's next date after this one, as the default due date for homework */
  function nextDue(s) {
    var n = C.sessions.filter(function (x) { return x.cohortId === s.cohortId && x.status !== 'cancelled' && new Date(x.at) > new Date(s.at); })[0];
    return dayKey(n ? n.at : new Date(s.at).getTime() + 7 * DAY);
  }
  /* The notes fields, used on the notes page and in the classroom's Notes panel; saved as a draft while typing */
  function notesFields(s) {
    var n = s.notes || {}, f = splitFocus(n.grammar_focus), words = (n.vocabulary || []).slice(0, MAX_WORDS);
    if (!words.length) words = [{}];
    var lang = window.AlimunData.langCode(cohortOf(s.cohortId).language) || 'en';
    return '<fieldset class="st-field"><legend class="st-lbl">' + esc(t('app_tc_words')) + '</legend><p class="t-small st-hint">' + esc(t('app_tc_words_p')) + '</p><div class="tc-words" data-words>' +
        words.map(function (w, i) { return wordRow(w, i, lang); }).join('') + '</div>' +
        '<div class="btn-row"><button class="btn btn--quiet btn--sm" type="button" data-tc="addword"' + (words.length >= MAX_WORDS ? ' disabled' : '') + '>' + A.icon('plus') + esc(t('app_tc_add_word')) + '</button></div></fieldset>' +
      field('app_tc_g_title', '<input class="st-in" name="g_title" maxlength="200" value="' + esc(f[0]) + '" lang="' + esc(lang) + '" dir="auto" required>', 'app_tc_g_title_p') +
      field('app_tc_g_text', '<textarea class="st-in tc-ta" name="g_text" rows="4" maxlength="4000" dir="auto">' + esc(f[1]) + '</textarea>') +
      field('app_tc_did', '<textarea class="st-in tc-ta" name="exercises" rows="3" maxlength="4000" dir="auto">' + esc(n.exercises || '') + '</textarea>') +
      '<div class="st-row">' + field('app_tc_hw', '<textarea class="st-in tc-ta" name="homework" rows="3" maxlength="4000" dir="auto">' + esc(n.homework || '') + '</textarea>') +
        field('app_tc_due', '<input class="st-in" type="date" name="due_date" value="' + esc(n.due_date || nextDue(s)) + '">') + '</div>' +
      field('app_tc_note', '<textarea class="st-in tc-ta" name="teacher_note" rows="3" maxlength="4000" dir="auto">' + esc(n.teacher_note || '') + '</textarea>') +
      '<p class="t-small st-msg" data-saved aria-live="polite">' + esc(n.id ? t('app_tc_saved_draft') : '') + '</p>';
  }
  function notesView(id) {
    var s = sessionOf(id);
    if (!s) return missingView();
    var n = s.notes || {}, st = notesState(s), co = cohortOf(s.cohortId);
    var html = '<a class="rd-back" href="#/classes">' + A.icon('back') + '<span>' + esc(t('app_t_nav_classes')) + '</span></a>' +
      '<div class="view__head"><div><h1 class="t-h1">' + esc(t('app_tc_notes_h', { class: A.className(co) })) + '</h1><p class="t-lead">' + esc(longDay(s.at) + ', ' + time(s.at)) + '</p></div></div>' +
      '<div class="grid rise">' + lessonCard(s, 0) + '<div class="span-12" data-boardcard="' + esc(s.id) + '" hidden></div><form class="card span-8 st-form tc-notes" style="--i:0;max-width:none" data-notes="' + esc(s.id) + '" novalidate>' +
      notesFields(s) + '</form>';
    var pdf = n.pdf_url ? safeUrl(n.pdf_url) : null;
    html += '<section class="card card--forest span-4 tc-pub" style="--i:1" aria-labelledby="h-pub"><h2 class="t-h2" id="h-pub">' + esc(t(st === 'published' ? 'app_tc_pub_done_h' : 'app_tc_pub_h')) + '</h2>' +
      '<p class="t-body" style="margin-top:10px">' + esc(t(st === 'published' ? 'app_tc_pub_again_p' : 'app_tc_pub_p')) + '</p>' +
      (st === 'published' ? '<p class="t-small" style="margin-top:8px">' + esc(t('app_tc_pub_when', { when: longDay(n.published_at) + ', ' + time(n.published_at) })) + '</p>' : '') +
      '<div class="btn-row" style="margin-top:20px;flex-direction:column;align-items:flex-start"><button class="btn btn--lime" type="button" data-tc="publish">' + esc(t(st === 'published' ? 'app_tc_pub_again' : 'app_tc_pub')) + '</button>' +
      (pdf ? '<a class="btn btn--ghost btn--on-forest btn--sm" href="' + esc(pdf) + '" target="_blank" rel="noopener">' + esc(t('app_tc_pdf')) + '</a>' : '') + '</div>' +
      '<p class="t-body st-msg st-msg--light" data-pubmsg aria-live="polite"></p></section>' + sampleLine() + '</div>';
    return html;
  }
  function wordRow(w, i, lang) {
    return '<div class="tc-word" data-word><input class="st-in" name="w_word" maxlength="200" placeholder="' + esc(t('app_tc_w_word')) + '" aria-label="' + esc(t('app_tc_w_word')) + '" value="' + esc(w.word || '') + '" lang="' + esc(lang || 'en') + '" dir="auto">' +
      '<input class="st-in" name="w_def" dir="auto" maxlength="500" placeholder="' + esc(t('app_tc_w_def')) + '" aria-label="' + esc(t('app_tc_w_def')) + '" value="' + esc(w.definition || '') + '">' +
      '<input class="st-in" name="w_ex" maxlength="500" placeholder="' + esc(t('app_tc_w_ex')) + '" aria-label="' + esc(t('app_tc_w_ex')) + '" value="' + esc(w.example || '') + '" lang="' + esc(lang || 'en') + '" dir="auto">' +
      '<button class="btn btn--quiet btn--sm tc-word__x" type="button" data-tc="delword" aria-label="' + esc(t('app_tc_del_word')) + '">' + A.icon('minus') + '</button></div>';
  }
  function field(label, control, hint) {
    return '<label class="st-field"><span class="st-lbl">' + esc(t(label)) + '</span>' + control + (hint ? '<span class="t-small st-hint">' + esc(t(hint)) + '</span>' : '') + '</label>';
  }
  function readNotes(form) {
    var f = new FormData(form), words = [];
    form.querySelectorAll('[data-word]').forEach(function (r) {
      var w = r.querySelector('[name="w_word"]').value.trim(), d = r.querySelector('[name="w_def"]').value.trim(), e = r.querySelector('[name="w_ex"]').value.trim();
      if (w && d) words.push({ word: w, definition: d, example: e });
    });
    var title = String(f.get('g_title') || '').trim(), text = String(f.get('g_text') || '').trim();
    return { vocabulary: words, grammar_focus: text ? title + '\n\n' + text : title, title: title, exercises: String(f.get('exercises') || '').trim(),
      homework: String(f.get('homework') || '').trim(), due_date: f.get('due_date') || null, teacher_note: String(f.get('teacher_note') || '').trim(),
      halfWords: [].some.call(form.querySelectorAll('[data-word]'), function (r) { return !!r.querySelector('[name="w_word"]').value.trim() !== !!r.querySelector('[name="w_def"]').value.trim(); }) };
  }
  function saveDraft(form, now) {
    clearTimeout(saveTimer);
    var run = function () {
      var s = sessionOf(form.getAttribute('data-notes')), n = readNotes(form), msg = form.querySelector('[data-saved]');
      if (!s) return Promise.resolve();
      if (C.sample) { s.notes = Object.assign({}, s.notes || { id: 'n' + Date.now(), published_at: null, pdf_url: null }, n); if (msg) msg.textContent = t('app_tc_saved_sample'); return Promise.resolve(s.notes); }
      if (msg) msg.textContent = t('app_tc_saving');
      return window.AlimunData.saveNotes(s.id, n).then(function (row) {
        s.notes = row;
        if (msg) { msg.textContent = t('app_tc_saved_at', { time: time(Date.now()) }); msg.classList.remove('is-bad'); }
        return row;
      }, function (e) {
        if (msg) { msg.textContent = t('app_tc_save_error'); msg.classList.add('is-bad'); }
        console.warn('[Alimun] Notes not saved', e && e.message);
        throw e;
      });
    };
    if (now) return run();
    saveTimer = setTimeout(run, 1200);
    return null;
  }
  function publish(btn) {
    var form = root.querySelector('[data-notes]'), out = root.querySelector('[data-pubmsg]');
    var n = readNotes(form), say = function (k, bad) { out.textContent = t(k); out.classList.toggle('is-bad', !!bad); };
    if (!n.title) { say('app_tc_need_title', true); form.querySelector('[name="g_title"]').focus(); return; }
    if (n.halfWords) { say('app_tc_half_words', true); return; }
    btn.disabled = true;
    say('app_tc_publishing');
    var s = sessionOf(form.getAttribute('data-notes'));
    saveDraft(form, true).then(function (row) {
      if (C.sample) { s.notes.published_at = new Date().toISOString(); return { sample: true }; }
      return window.AlimunData.publishNotes(row.id);
    }).then(function (res) {
      if (!C.sample && res) { s.notes.published_at = s.notes.published_at || new Date().toISOString(); s.notes.pdf_url = res.pdf_url || s.notes.pdf_url; }
      btn.disabled = false;
      A.rerender();
      setTimeout(function () { var o = root.querySelector('[data-pubmsg]'); if (o) o.textContent = t(C.sample ? 'app_tc_published_sample' : 'app_tc_published'); }, 60);
    }).catch(function (e) {
      btn.disabled = false;
      say('app_tc_pub_error', true);
      console.warn('[Alimun] Notes not published', e && e.message);
    });
  }

  /* ---------- 1:1 note ---------- */
  var OTO_ERRORS = { too_early: 'app_tc_oto_e_early', cancelled: 'app_tc_oto_e_cancelled', bad_note: 'app_tc_oto_e_note', not_found: 'app_tc_oto_e_missing' };
  function otoView(id) {
    var b = bookingOf(id);
    if (!b) return missingView();
    var early = new Date(b.at).getTime() > Date.now();
    return '<a class="rd-back" href="#/classes">' + A.icon('back') + '<span>' + esc(t('app_t_nav_classes')) + '</span></a>' +
      '<div class="view__head"><div><h1 class="t-h1">' + esc(otoTitle(b)) + '</h1><p class="t-lead">' + esc(longDay(b.at) + ', ' + time(b.at) + ', ' + t('app_t_minutes', { n: b.minutes })) + '</p></div></div>' +
      '<div class="grid rise"><form class="card span-8 st-form" style="--i:0;max-width:none" data-oto="' + esc(b.id) + '">' +
      field('app_tc_oto_note', '<textarea class="st-in tc-ta" name="note" rows="8" maxlength="4000" dir="auto" required' + (early ? ' disabled' : '') + '>' + esc(b.note || '') + '</textarea>', 'app_tc_oto_note_p') +
      '<div class="btn-row"><button class="btn btn--primary" type="submit"' + (early ? ' disabled' : '') + '>' + esc(t('app_tc_oto_save')) + '</button>' +
      (otoOpen(b) ? '<a class="btn btn--ghost" href="#/classes/live/b/' + esc(b.id) + '">' + A.icon('play') + esc(t('app_tc_join')) + '</a>' : '') + '</div>' +
      '<p class="t-body st-msg" data-msg aria-live="polite">' + esc(early ? t('app_tc_oto_e_early') : '') + '</p></form>' +
      '<section class="stage span-4" style="--i:1;background:var(--t-mint)" aria-hidden="true"><div class="bub say">' + esc(t('app_tc_oto_bub')) + '</div>' + A.Cast.drawing('parrot') + '</section>' + sampleLine() + '</div>';
  }
  function saveOto(form) {
    var b = bookingOf(form.getAttribute('data-oto')), note = String(new FormData(form).get('note') || '').trim(), msg = form.querySelector('[data-msg]');
    var say = function (k, bad) { msg.textContent = t(k); msg.classList.toggle('is-bad', !!bad); };
    if (!note) { say('app_tc_oto_e_note', true); return; }
    if (C.sample) { b.note = note; say('app_tc_saved_sample'); return; }
    var btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    window.AlimunData.otoNote(b.id, note).then(function () { b.note = note; b.status = 'completed'; btn.disabled = false; say('app_tc_oto_saved'); },
      function (e) { btn.disabled = false; say(OTO_ERRORS[(e.body || {}).error] || 'app_tc_save_error', true); });
  }

  /* ---------- Create a class ---------- */
  /* Start times (half hours, in the class's zone) where a 60-minute class fits an availability block in every one of
     the twelve weeks that will be scheduled; the server checks the same (AlimunTZ, js/tz.js) */
  function classZone() {
    var n = {};
    C.slots.forEach(function (s) { var z = s.timezone || 'UTC'; n[z] = (n[z] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0] || A.browserZone();
  }
  function fitTimes(day) {
    C.fit = C.fit || {};
    if (C.fit[day]) return C.fit[day];
    var TZ = window.AlimunTZ, out = {}, zone = classZone();
    if (!TZ) return (C.fit[day] = out);
    for (var m = 0; m + 60 <= 1440; m += 30) {
      var occ = TZ.scheduleOccurrences([day], TZ.fmtMinutes(m), zone);
      if (occ.length && occ.every(function (o) { return TZ.fitsSlot(o, 60, C.slots); })) out[m] = true;
    }
    return (C.fit[day] = out);
  }
  function commonTimes(days) {
    var common = null;
    days.forEach(function (d) { var f = fitTimes(d); common = common === null ? Object.keys(f).map(Number) : common.filter(function (m) { return f[m]; }); });
    return (common || []).sort(function (a, b) { return a - b; });
  }
  function newView() {
    var html = '<a class="rd-back" href="#/classes">' + A.icon('back') + '<span>' + esc(t('app_t_nav_classes')) + '</span></a>' +
      '<div class="view__head"><div><h1 class="t-h1">' + esc(t('app_tc_new_h')) + '</h1><p class="t-lead">' + esc(t('app_tc_new_lead')) + '</p></div></div>';
    if (!C.slots.length) {
      return html + '<div class="soon rise"><div class="stage" style="--i:0;background:var(--t-sun)"><div class="bub think">' + esc(t('app_tc_noslots_bub')) + '</div>' + A.Cast.drawing('snail') + '</div>' +
        '<div class="card" style="--i:1"><h2 class="t-h2">' + esc(t('app_tc_noslots_h')) + '</h2><p class="t-body">' + esc(t('app_tc_noslots_p')) + '</p>' +
        '<div class="btn-row"><a class="btn btn--primary" href="#/classes/availability">' + esc(t('app_tc_avail')) + '</a></div></div></div>';
    }
    var open = C.cohorts.filter(function (c) { return c.status === 'open' || c.status === 'full'; }).length;
    var langs = (C.teacher.languages || []).filter(function (l) { return SERVER_LANGS.indexOf(l) > -1; });
    if (!langs.length) langs = SERVER_LANGS;
    var days = WEEK.filter(function (d) { return Object.keys(fitTimes(d)).length; });
    var zone = classZone();
    html += '<div class="grid rise"><form class="card span-8 st-form" style="--i:0;max-width:none" data-new novalidate>' +
      (open >= 4 ? '<p class="t-body st-msg is-bad">' + esc(t('app_tc_limit')) + '</p>' : '') +
      '<div class="st-row">' + field('app_st_course', sel('language', langs.map(function (l) { return [l, A.languageName(l)]; }))) + field('app_st_level', sel('level', LEVELS.map(function (l) { return [l, l]; }), 'B1')) + '</div>' +
      '<div class="st-row">' + field('app_tc_goal', sel('goal_track', Object.keys(GOALS).map(function (g) { return [g, t(GOALS[g])]; }))) +
        field('app_tc_plan', sel('tier', Object.keys(PLANS).map(function (p) { return [p, t('app_tc_plan_opt', { plan: t(PLAN_KEYS[p]), n: PLANS[p] })]; }), 'focused')) + '</div>' +
      '<fieldset class="st-field"><legend class="st-lbl">' + esc(t('app_tc_days')) + '</legend>' +
        (days.length ? '<div class="st-days">' + days.map(function (d) { return '<label class="st-day"><input type="checkbox" name="day" value="' + d + '"><span>' + esc(A.weekday(d)) + '</span></label>'; }).join('') + '</div>'
          : '<p class="t-body">' + esc(t('app_tc_nodays')) + '</p>') + '</fieldset>' +
      field('app_tc_time', '<select class="st-in" name="time" data-times disabled><option value="">' + esc(t('app_tc_pick_days')) + '</option></select>', null) +
      '<p class="t-small st-note">' + esc(t('app_tc_zone', { zone: zone.replace(/_/g, ' ') })) + '</p>' +
      field('app_tc_desc', '<textarea class="st-in tc-ta" name="description" rows="3" maxlength="2000" dir="auto"></textarea>', 'app_tc_desc_p') +
      '<div class="btn-row"><button class="btn btn--primary" type="submit"' + (open >= 4 ? ' disabled' : '') + '>' + esc(t('app_tc_create')) + '</button></div>' +
      '<p class="t-body st-msg" data-msg aria-live="polite"></p></form>' +
      '<section class="stage span-4" style="--i:1;background:var(--t-lime)" aria-hidden="true"><div class="bub say">' + esc(t('app_tc_new_bub')) + '</div>' + A.Cast.drawing('mug') + '</section>' + sampleLine() + '</div>';
    return html;
  }
  function sel(name, opts, cur) {
    return '<select class="st-in" name="' + name + '">' + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
  }
  function refreshTimes(form) {
    var days = [].map.call(form.querySelectorAll('[name="day"]:checked'), function (c) { return +c.value; });
    var s = form.querySelector('[data-times]'), TZ = window.AlimunTZ;
    if (!days.length) { s.innerHTML = '<option value="">' + esc(t('app_tc_pick_days')) + '</option>'; s.disabled = true; return; }
    var list = commonTimes(days);
    s.disabled = !list.length;
    s.innerHTML = list.length ? list.map(function (m) { return '<option value="' + TZ.fmtMinutes(m) + '">' + esc(TZ.fmtMinutes(m) + ' – ' + TZ.fmtMinutes(m + 60)) + '</option>'; }).join('')
      : '<option value="">' + esc(t('app_tc_no_common')) + '</option>';
  }
  function createClass(form) {
    var f = new FormData(form), msg = form.querySelector('[data-msg]');
    var say = function (k, bad, extra) { msg.textContent = t(k) + (extra ? ' ' + extra : ''); msg.classList.toggle('is-bad', !!bad); };
    var days = f.getAll('day').map(Number), at = f.get('time');
    if (!days.length) { say('app_tc_need_days', true); return; }
    if (!at) { say('app_tc_need_time', true); return; }
    var body = { language: f.get('language'), level: f.get('level'), goal_track: f.get('goal_track'), tier: f.get('tier'), description: String(f.get('description') || '').trim() || null,
      schedule_days: days.map(function (d) { return DAY_NAMES[d]; }), schedule_time: at, timezone: classZone() };
    if (C.sample) { say('app_tc_created_sample'); return; }
    var btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    say('app_tc_creating');
    window.AlimunData.createClass(body).then(function (res) {
      C.flash = A.tn('app_tc_created_n', res.sessionsGenerated || 0);
      return reload();
    }).then(function () { location.hash = '#/classes'; }, function (e) {
      btn.disabled = false;
      /* The server's own explanation (English) follows the translated sentence */
      say('app_tc_create_error', true, e && e.message && e.status === 400 ? e.message : '');
    });
  }

  /* ---------- Availability ---------- */
  function availView() {
    var bz = A.browserZone(), other = C.slots.some(function (s) { return s.timezone && s.timezone !== bz; });
    var html = '<a class="rd-back" href="#/classes">' + A.icon('back') + '<span>' + esc(t('app_t_nav_classes')) + '</span></a>' +
      '<div class="view__head"><div><h1 class="t-h1">' + esc(t('app_tc_avail')) + '</h1><p class="t-lead">' + esc(t('app_tc_avail_lead')) + '</p></div></div><div class="grid rise">' +
      '<section class="card span-7" style="--i:0" aria-labelledby="h-week"><h2 class="t-h2" id="h-week">' + esc(t('app_tc_week_h')) + '</h2>' +
      (other ? '<p class="t-small st-msg is-bad" style="margin-top:8px">' + esc(t('app_tc_zone_warn', { zone: bz.replace(/_/g, ' ') })) + '</p>' : '') + '<div class="tt-week">';
    WEEK.forEach(function (d) {
      var list = C.slots.filter(function (s) { return s.day_of_week === d; });
      html += '<div class="tt-row tt-row--wide"><span class="tt-row__time">' + esc(A.weekday(d)) + '</span><span>' +
        (list.length ? list.map(function (s) {
          return '<span class="tc-slot"><b>' + esc(hm(s.start_time) + ' – ' + hm(s.end_time)) + '</b>' + (s.timezone && s.timezone !== bz ? ' <small>' + esc(s.timezone.replace(/_/g, ' ')) + '</small>' : '') +
            ' <button class="linkish" type="button" data-tc="delslot" data-id="' + esc(s.id) + '">' + esc(t('app_tc_remove')) + '</button></span>';
        }).join('') : '<small>' + esc(t('app_tc_free_none')) + '</small>') + '</span></div>';
    });
    html += '</div><p class="t-small st-msg" data-slotmsg aria-live="polite"></p></section>' +
      '<form class="card span-5 st-form" style="--i:1;max-width:none;margin-top:0" data-slot><h2 class="t-h2">' + esc(t('app_tc_add_h')) + '</h2>' +
      '<fieldset class="st-field"><legend class="st-lbl">' + esc(t('app_tc_days')) + '</legend><div class="st-days">' + WEEK.map(function (d) {
        return '<label class="st-day"><input type="checkbox" name="day" value="' + d + '"' + (d === 1 ? ' checked' : '') + '><span>' + esc(A.weekday(d)) + '</span></label>';
      }).join('') + '</div><div class="btn-row" style="margin-top:8px"><button class="btn btn--quiet btn--sm" type="button" data-tc="days" data-k="week">' + esc(t('app_tc_weekdays')) + '</button>' +
        '<button class="btn btn--quiet btn--sm" type="button" data-tc="days" data-k="all">' + esc(t('app_tc_everyday')) + '</button></div></fieldset>' +
      '<div data-times>' + timeRow('09:00', '13:00', false) + '</div>' +
      '<div class="btn-row" style="margin-top:0"><button class="btn btn--ghost btn--sm" type="button" data-tc="moretime">' + A.icon('plus') + esc(t('app_tc_more_time')) + '</button></div>' +
      '<p class="t-small st-note">' + esc(t('app_tc_in_zone', { zone: bz.replace(/_/g, ' ') })) + '</p>' +
      '<div class="btn-row"><button class="btn btn--primary" type="submit">' + esc(t('app_tc_add')) + '</button></div><p class="t-body st-msg" data-msg aria-live="polite"></p></form>' +
      '<div class="span-12" data-roomavail hidden></div>' + sampleLine() + '</div>';
    return html;
  }

  /* ---------- When the teacher can teach rooms (room planning, docs/LAUNCH_PRICING_SPEC.md section 7) ----------
     From when, what (packs, open or help classes), language, levels, days and time, and whether they can stand in as a
     substitute (/api/pricing?action=availability). Rooms are suggested from this and the learners waiting; the owner
     approves each one, and the teacher then gets it as a course contract they may accept or decline. */
  var RAV = null;
  var RKINDS = [['level_pack', 'app_tk_av_level'], ['exam_pack', 'app_tk_av_exam'], ['open_class', 'app_tk_av_open'], ['help_class', 'app_tk_av_help']];
  var RDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  var RLEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  function listOf(xs) { try { return new Intl.ListFormat(A.locale, { style: 'long', type: 'conjunction' }).format(xs); } catch (e) { return xs.join(', '); } }
  function longDate(d) { return new Intl.DateTimeFormat(A.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z')); }
  function checks(name, values, labels, on) {
    return '<div class="st-days">' + values.map(function (v, i) {
      return '<label class="st-day"><input type="checkbox" name="' + name + '" value="' + esc(v) + '"' + (on.indexOf(v) > -1 ? ' checked' : '') + '><span>' + esc(labels[i]) + '</span></label>';
    }).join('') + '</div>';
  }
  function roomAvailHtml() {
    if (!RAV) return '';
    var html = '<section class="card" aria-labelledby="h-rav"><h2 class="t-h2" id="h-rav">' + esc(t('app_tk_av_h')) + '</h2><p class="t-body" style="margin-top:6px">' + esc(t('app_tk_av_p')) + '</p>';
    if (!RAV.languages.length) return html + '<p class="t-small" style="margin-top:10px">' + esc(t('app_tk_av_nolang')) + '</p></section>';
    html += RAV.items.length ? '<div class="tt-week" style="margin-top:12px">' + RAV.items.map(function (a) {
      var what = a.kinds.map(function (k) { var x = RKINDS.filter(function (r) { return r[0] === k; })[0]; return x ? t(x[1]) : k; });
      var line = t('app_tk_av_line', { date: longDate(a.starts_on), what: listOf(what), levels: listOf(a.levels), days: kWeekdays(a.days), time: a.schedule_time, zone: a.timezone }) + (a.substitute ? ' ' + t('app_tk_av_line_sub') : '');
      return '<div class="tt-row ad-act ad-act--2"><span><b>' + esc(a.language) + '</b><small>' + esc(line) + '</small></span><span class="btn-row ad-act__btns"><button class="btn btn--quiet btn--sm" type="button" data-tc="ravdel" data-id="' + esc(a.id) + '">' + esc(t('app_tk_av_remove')) + '</button></span></div>';
    }).join('') + '</div>' : '<p class="t-small" style="margin-top:10px">' + esc(t('app_tk_av_none')) + '</p>';
    if (!RAV.approved) return html + '<p class="t-small" style="margin-top:10px">' + esc(t('app_tk_av_wait')) + '</p><p class="t-small st-msg" data-ravmsg aria-live="polite"></p></section>';
    var starts = [RAV.today].concat(RAV.starts || []);
    html += '<form class="st-form" style="max-width:none;margin-top:16px" data-rav>' +
      field('app_tk_av_from', '<select class="st-in" name="starts_on">' + starts.map(function (d, i) { return '<option value="' + esc(d) + '">' + esc(i ? longDate(d) : t('app_tk_av_now')) + '</option>'; }).join('') + '</select>') +
      '<fieldset class="st-field"><legend class="st-lbl">' + esc(t('app_tk_av_what')) + '</legend>' + checks('kinds', RKINDS.map(function (r) { return r[0]; }), RKINDS.map(function (r) { return t(r[1]); }), ['level_pack']) + '</fieldset>' +
      field('app_tk_av_lang', '<select class="st-in" name="language">' + RAV.languages.map(function (l) { return '<option value="' + esc(l) + '">' + esc(t(l === 'German' ? 'app_pp_lang_de' : 'app_pp_lang_en')) + '</option>'; }).join('') + '</select>') +
      '<fieldset class="st-field"><legend class="st-lbl">' + esc(t('app_tk_av_levels')) + '</legend>' + checks('levels', RLEVELS, RLEVELS, []) + '</fieldset>' +
      '<fieldset class="st-field"><legend class="st-lbl">' + esc(t('app_tk_av_days')) + '</legend>' + checks('days', RDAYS, RDAYS.map(function (d) { return kWeekdays([d]); }), ['Monday', 'Tuesday', 'Thursday']) + '</fieldset>' +
      '<div class="st-row">' + field('app_tk_av_time', '<input class="st-in" type="time" name="schedule_time" step="1800" value="19:00" required>') +
      field('app_tk_av_zone', '<input class="st-in" name="timezone" value="' + esc(A.browserZone()) + '" required>') + '</div>' +
      '<label class="st-day" style="margin-top:4px"><input type="checkbox" name="substitute" value="1"><span>' + esc(t('app_tk_av_sub')) + '</span></label>' +
      '<div class="btn-row"><button class="btn btn--primary" type="submit">' + esc(t('app_tk_av_add')) + '</button></div></form>';
    return html + '<p class="t-small st-msg" data-ravmsg aria-live="polite"></p></section>';
  }
  function drawRoomAvail(msgKey, bad) {
    var box = root && root.querySelector('[data-roomavail]');
    if (!box) return;
    box.innerHTML = roomAvailHtml();
    box.hidden = !RAV;
    var m = box.querySelector('[data-ravmsg]');
    if (m && msgKey) { m.textContent = t(msgKey); m.classList.toggle('is-bad', !!bad); }
  }
  function sampleRoomAvail() {
    var d = new Date(), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, first = new Date(Date.UTC(y, m, 1)), mon = new Date(Date.UTC(y, m, 1 + ((8 - first.getUTCDay()) % 7))).toISOString().slice(0, 10);
    return { languages: ['English'], approved: true, today: d.toISOString().slice(0, 10), starts: [mon],
      items: [{ id: 'v1', starts_on: mon, kinds: ['level_pack', 'open_class'], language: 'English', levels: ['A1', 'A2'], days: ['Monday', 'Tuesday', 'Thursday'], schedule_time: '19:00', timezone: 'Europe/Rome', substitute: true }] };
  }
  function loadRoomAvail() {
    var go = C.sample ? Promise.resolve(sampleRoomAvail()) : window.AlimunData.myAvailability();
    go.then(function (d) { RAV = d; drawRoomAvail(); }, function (e) { console.warn('[Alimun] Room availability', e && e.message); });
  }
  function addRoomAvail(form) {
    var f = new FormData(form);
    var b = { starts_on: f.get('starts_on'), kinds: f.getAll('kinds'), language: f.get('language'), levels: f.getAll('levels'), days: f.getAll('days'),
      schedule_time: String(f.get('schedule_time') || ''), timezone: String(f.get('timezone') || '').trim(), substitute: f.get('substitute') === '1' };
    if (!b.kinds.length || !b.levels.length || !b.days.length || !/^\d\d:\d\d$/.test(b.schedule_time)) { drawRoomAvail('app_tk_av_bad', true); return; }
    if (C.sample) { RAV.items.push(Object.assign({ id: 'v' + Date.now() }, b)); drawRoomAvail('app_tc_sample'); return; }
    var btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    window.AlimunData.saveAvailability(b).then(function (r) { RAV.items.push(Object.assign({ id: r.id }, b)); drawRoomAvail('app_tk_av_saved'); },
      function (e) { btn.disabled = false; drawRoomAvail('app_tk_av_bad', true); console.warn('[Alimun] Room availability', e && e.message); });
  }
  function delRoomAvail(btn) {
    var id = btn.getAttribute('data-id');
    var drop = function () { RAV.items = RAV.items.filter(function (a) { return a.id !== id; }); drawRoomAvail(); };
    if (C.sample) { drop(); return; }
    btn.disabled = true;
    window.AlimunData.saveAvailability({ id: id, remove: true }).then(drop, function () { btn.disabled = false; drawRoomAvail('app_tk_err', true); });
  }
  /* One from/to pair in the "Add free time" form; every pair is added to every ticked day */
  function timeRow(a, b, removable) {
    return '<div class="st-row" data-time>' + field('app_st_from', '<input class="st-in" type="time" name="start" step="1800" value="' + esc(a) + '" required>') +
      field('app_st_to', '<input class="st-in" type="time" name="end" step="1800" value="' + esc(b) + '" required>') +
      (removable ? '<button class="linkish" type="button" data-tc="lesstime" style="align-self:center">' + esc(t('app_tc_remove')) + '</button>' : '') + '</div>';
  }
  function addSlot(form) {
    var f = new FormData(form), days = f.getAll('day').map(Number), starts = f.getAll('start').map(String), ends = f.getAll('end').map(String), msg = form.querySelector('[data-msg]');
    var say = function (k, bad) { msg.textContent = t(k); msg.classList.toggle('is-bad', !!bad); };
    if (!days.length) { say('app_tc_pick_day', true); return; }
    var times = starts.map(function (a, i) { return [a, ends[i] || '']; });
    if (times.some(function (x) { return !/^\d\d:\d\d$/.test(x[0]) || !/^\d\d:\d\d$/.test(x[1]) || x[0] >= x[1]; })) { say('app_tc_slot_order', true); return; }
    var sorted = times.slice().sort(function (x, y) { return x[0] < y[0] ? -1 : 1; });
    for (var i = 1; i < sorted.length; i++) if (sorted[i][0] < sorted[i - 1][1]) { say('app_tc_overlap', true); return; }
    var tz = A.browserZone(), rows = [];
    days.forEach(function (d) { times.forEach(function (x) {
      var dup = C.slots.some(function (s) { return s.day_of_week === d && hm(s.start_time) === x[0] && hm(s.end_time) === x[1]; });
      if (!dup) rows.push({ day_of_week: d, start_time: x[0] + ':00', end_time: x[1] + ':00', timezone: tz });
    }); });
    if (!rows.length) { say('app_tc_slot_dup', true); return; }
    if (C.sample) { rows.forEach(function (r, j) { C.slots.push(Object.assign({ id: 'a' + Date.now() + j }, r)); }); C.fit = null; A.rerender(); return; }
    var btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    window.AlimunData.addSlots(C.teacher.id, rows).then(function (added) { C.slots = C.slots.concat(added); C.fit = null; A.rerender(); },
      function (e) { btn.disabled = false; say(e && e.code === '23505' ? 'app_tc_slot_dup' : 'app_tc_save_error', true); });
  }
  function delSlot(btn) {
    var id = btn.getAttribute('data-id'), msg = root.querySelector('[data-slotmsg]');
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = t('app_tc_remove_sure'); return; }
    var drop = function () { C.slots = C.slots.filter(function (s) { return s.id !== id; }); C.fit = null; A.rerender(); };
    if (C.sample) { drop(); return; }
    btn.disabled = true;
    window.AlimunData.removeSlot(id).then(drop, function () { btn.disabled = false; if (msg) { msg.textContent = t('app_tc_save_error'); msg.classList.add('is-bad'); } });
  }

  function missingView() {
    return '<a class="rd-back" href="#/classes">' + A.icon('back') + '<span>' + esc(t('app_t_nav_classes')) + '</span></a>' +
      '<div class="soon rise"><div class="stage" style="--i:0;background:var(--t-coral)"><div class="bub think">' + esc(t('app_book_error_bub')) + '</div>' + A.Cast.drawing('cat') + '</div>' +
      '<div class="card" style="--i:1"><p class="t-body">' + esc(t('app_tc_missing')) + '</p><div class="btn-row"><a class="btn btn--primary" href="#/classes">' + esc(t('app_t_nav_classes')) + '</a></div></div></div>';
  }

  /* ---------- Events ---------- */
  function bind() {
    if (root.__tclasses) return;
    root.__tclasses = true;
    root.addEventListener('click', function (e) {
      if (!C) return;
      var el = e.target.closest('[data-tc]');
      if (!el || el.disabled) return;
      var a = el.getAttribute('data-tc');
      if (a === 'contract') { answer(el); return; }
      if (a === 'ravdel') { delRoomAvail(el); return; }
      if (a === 'month') { var d = +el.getAttribute('data-d'); C.month = { y: C.month.y + Math.floor((C.month.m + d) / 12), m: ((C.month.m + d) % 12 + 12) % 12 }; redrawCal(); }
      else if (a === 'day') { C.day = el.getAttribute('data-day'); redrawCal(); var b = root.querySelector('[data-day="' + C.day + '"]'); if (b) b.focus({ preventScroll: true }); }
      else if (a === 'addword') {
        var box = root.querySelector('[data-words]');
        box.insertAdjacentHTML('beforeend', wordRow({}, 0, (box.querySelector('[name="w_word"]') || {}).lang));
        if (box.children.length >= MAX_WORDS) el.disabled = true;
        box.lastElementChild.querySelector('input').focus();
      }
      else if (a === 'delword') {
        var form = el.closest('form'), rows = form.querySelectorAll('[data-word]');
        if (rows.length > 1) el.closest('[data-word]').remove(); else el.closest('[data-word]').querySelectorAll('input').forEach(function (i) { i.value = ''; });
        form.querySelector('[data-tc="addword"]').disabled = false;
        saveDraft(form);
      }
      else if (a === 'publish') publish(el);
      else if (a === 'delslot') delSlot(el);
      else if (a === 'board') toggleBoard();
      else if (a === 'copyguest') copyGuest();
      else if (a === 'days') { var want = el.getAttribute('data-k') === 'all' ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
        el.closest('form').querySelectorAll('input[name="day"]').forEach(function (c) { c.checked = want.indexOf(+c.value) > -1; }); }
      else if (a === 'moretime') { var box = el.closest('form').querySelector('[data-times]'), last = box.querySelectorAll('input[name="end"]'), from = last.length ? last[last.length - 1].value : '14:00';
        var to = from && from < '22:00' ? ('0' + Math.min(23, +from.slice(0, 2) + 4)).slice(-2) + from.slice(2) : '23:30';
        box.insertAdjacentHTML('beforeend', timeRow(from || '14:00', to > from ? to : '23:30', true)); }
      else if (a === 'lesstime') { var r = el.closest('[data-time]'); if (r) r.remove(); }
    });
    root.addEventListener('input', function (e) { var f = e.target.closest('[data-notes]'); if (f && C) saveDraft(f); });
    root.addEventListener('change', function (e) { if (!C) return; if (e.target.hasAttribute('data-tc-lesson')) { changeLesson(e.target); return; } var f = e.target.closest('[data-new]'); if (f && e.target.name === 'day') refreshTimes(f); });
    root.addEventListener('submit', function (e) {
      if (!C) return;
      var f = e.target;
      if (f.hasAttribute('data-oto')) { e.preventDefault(); saveOto(f); }
      else if (f.hasAttribute('data-new')) { e.preventDefault(); createClass(f); }
      else if (f.hasAttribute('data-slot')) { e.preventDefault(); addSlot(f); }
      else if (f.hasAttribute('data-rav')) { e.preventDefault(); addRoomAvail(f); }
      else if (f.hasAttribute('data-notes')) e.preventDefault();
    });
  }
  function redrawCal() {
    var el = root.querySelector('.cal');
    if (el) { el.outerHTML = calendarHtml(); var n = root.querySelector('.cal'); n.style.animation = 'none'; }
  }
  function reload() { return load().then(function (d) { var keep = { month: C.month, day: C.day, flash: C.flash }; C = Object.assign(d, keep); }); }

  /* Live (owner, 24 Nov 2026: "make the class list and homework live too"): on the timetable, a student joining or
     leaving a class, a class date moved, cancelled or going live, a 1 on 1 booked: shown without reloading. Drawn again
     in place (month and scroll kept), never while the teacher is typing (it waits). Row rules send each teacher their
     own classes only. Not in the classroom, the notes or the forms. */
  var stopLive = null, liveTimer = null;
  function unlive() { if (stopLive) { stopLive(); stopLive = null; } clearTimeout(liveTimer); }
  function quietTimetable(my) {
    if (my !== mountNo || !C || C.sample || !root.querySelector('[data-countdown], .tt-week, .view__head')) return;
    var a = document.activeElement;
    if (document.hidden || (a && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) { clearTimeout(liveTimer); liveTimer = setTimeout(function () { quietTimetable(my); }, 5000); return; }
    reload().then(function () {
      if (my !== mountNo || /^#\/classes\/./.test(location.hash)) return;
      var y = window.scrollY;
      root.innerHTML = timetableView();
      loadContracts();
      window.scrollTo(0, y);
    }, function (e) { console.warn('[Alimun] Classes refresh', e && e.message); });
  }
  function liveTimetable(my) {
    unlive();
    if (!real() || !window.AlimunLive || !C || C.sample || !C.teacher || !/^[0-9a-f-]{36}$/i.test(C.teacher.id || '')) return;
    var ids = (C.cohorts || []).map(function (c) { return c.id; }).filter(function (x) { return /^[0-9a-f-]{36}$/i.test(x || ''); }).slice(0, 90);
    var specs = [{ table: 'cohorts', event: '*', filter: 'teacher_id=eq.' + C.teacher.id }, { table: 'one_on_one_bookings', event: '*', filter: 'teacher_id=eq.' + C.teacher.id }];
    if (ids.length) specs.push({ table: 'sessions', event: '*', filter: 'cohort_id=in.(' + ids.join(',') + ')' }, { table: 'enrollments', event: '*', filter: 'cohort_id=in.(' + ids.join(',') + ')' });
    stopLive = window.AlimunLive.watch('teach-classes', specs, function () { quietTimetable(my); }, { wait: 800 });
  }

  /* Leaving the section or the classroom: stop the call, the chat and the timers; save a notes draft not yet saved */
  function reset() {
    unlive();
    leave();
    if (cls) { cls.destroy(); cls = null; }
    if (tick) { clearInterval(tick); tick = null; }
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; var f = root && root.querySelector('[data-notes]'); if (f) saveDraft(f, true).catch(function () {}); }
    document.body.classList.remove('is-reading');
  }

  var mountNo = 0;
  function mount(view, parts, helpers) {
    var my = ++mountNo;
    A = helpers; root = view;
    bind();
    reset();
    var first = !C;
    root.innerHTML = '<div class="rd-loading"><div class="loader" style="--w:72px" role="img" aria-label="' + esc(t('app_book_loading')) + '">' + A.loaderInner() + '</div></div>';
    return (first ? load().then(function (d) { var now = new Date(); C = d; C.month = { y: now.getFullYear(), m: now.getMonth() }; C.day = dayKey(now); }) : Promise.resolve()).then(function () {
      if (my !== mountNo) return { stale: true };
      var p0 = parts[0], html, title = t('app_t_nav_classes');
      if (p0 === 'live') html = liveView(parts[1] === 'b' ? 'b' : 's', parts[1] === 'b' ? parts[2] : parts[1]);
      else if (p0 === 'practice') { html = practiceView(); title = t('app_pr_h'); }
      else if (p0 === 'notes') { html = notesView(parts[1]); }
      else if (p0 === 'oto') html = otoView(parts[1]);
      else if (p0 === 'new') { html = newView(); title = t('app_tc_new_h'); }
      else if (p0 === 'availability') { html = availView(); title = t('app_tc_avail'); }
      else html = timetableView();
      root.innerHTML = html;
      if (!p0) { loadContracts(); liveTimetable(my); }
      if (p0 === 'availability') loadRoomAvail();
      if (!p0 && C.flash) { root.querySelector('.view__head').insertAdjacentHTML('afterend', '<p class="t-body st-msg tc-flash" role="status">' + esc(C.flash) + '</p>'); C.flash = null; }
      if (p0 === 'notes') boardCard(parts[1]);
      if (p0 === 'live') {
        var kind = parts[1] === 'b' ? 'b' : 's', id = kind === 'b' ? parts[2] : parts[1];
        var s = kind === 's' ? sessionOf(id) : null;
        cls = window.AlimunClassroom.start({ root: root, A: A, role: 'teacher', cohortId: s ? s.cohortId : null, sample: C.sample,
          sampleMsgs: [{ id: 'm1', sender_user: 'x', sender_role: 'student', sender_name: 'Mei', body: 'Guten Abend! I will be two minutes late.', created_at: new Date(Date.now() - 4 * MIN).toISOString() }],
          onLayout: function () { if (board) board.fit(); } });
        join(kind, id);
      }
      if (p0 === 'practice') {
        cls = window.AlimunClassroom.start({ root: root, A: A, role: 'teacher', cohortId: null, sample: true, sampleMsgs: [], onLayout: function () { if (board) board.fit(); } });
        joinPractice();
      }
      if (!p0) tick = setInterval(function () {
        var el = root.querySelector('[data-countdown]');
        if (!el) return;
        var s = C.sessions.filter(function (x) { return x.at === el.getAttribute('data-countdown'); })[0];
        if (s) el.textContent = countdown(s);
      }, 30000);
      return { title: title };
    }).catch(function (e) {
      console.warn('[Alimun] Classes did not load', e && e.message);
      if (my === mountNo) root.innerHTML = missingView();
      return { stale: true };
    });
  }

  window.AlimunTeachClasses = { mount: mount, reset: reset, refresh: function () { if (C && !C.sample) return reload(); return Promise.resolve(); } };
})();
