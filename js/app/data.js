/* Alimun app: the signed-in student's data for Home (docs/DASHBOARD_PLAN.md, step 3) and course book progress (step 4).
   Browser client with the publishable key; row-level security decides what each account can read and write.
   The only write is the student's own book progress (practice_progress, ex_key "book:<book>:<unit>:<page or test>").
   Signed out, or with ?sample=1, the shell uses js/app/sample-data.js instead. */
(function () {
  'use strict';
  var URL = 'https://dgaiasmefcbrtzqwdyri.supabase.co';
  var KEY = 'sb_publishable_6epxmytr0e38p6OI77U_NQ_8pFzrzlh';
  /* A plan an admin gave without payment, still running (student_profiles.plan_given_until) */
  function givenActive(p) { var u = p && p.plan_given_until ? Date.parse(p.plan_given_until) : NaN; return isFinite(u) && u > Date.now(); }
  var LANG_CODES = { English: 'en', German: 'de', French: 'fr', Spanish: 'es', Italian: 'it', Portuguese: 'pt' };
  var DAY = 86400000;

  var sb = null;
  function client() {
    if (!sb && window.supabase && window.supabase.createClient) {
      sb = window.supabase.createClient(URL, KEY, { auth: { autoRefreshToken: true, persistSession: true, storageKey: 'alimun-auth' } });
      if (AS) viewAs(sb);
    }
    return sb;
  }

  /* ---------- An admin viewing someone's dashboard (admin pages, part 2) ----------
     /app/teach?as=<teacher profile id> or /app?as=<student profile id>, opened by a signed-in admin: the
     dashboard is drawn for that person (reads run as the admin, whom every row rule lets read), and nothing can be
     changed: inserts, updates, upserts, deletes, functions that write, password changes and every non-GET call to
     /api answer "read-only". For anyone who is not an admin the parameter is ignored. */
  var AS = (location.search.match(/[?&]as=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i) || [])[1] || null;
  var AS_KIND = /^\/app\/teach/.test(location.pathname) ? 'teacher' : 'student';
  var VA = null;
  var READ_RPCS = { my_threads: true, cohort_classmates: true };
  function readOnly() {
    var p = Promise.resolve({ data: null, error: { message: 'Read-only: an admin is viewing this dashboard', code: 'view_as_read_only' } });
    var px = new Proxy(function () {}, {
      get: function (_, k) { if (k === 'then') return p.then.bind(p); if (k === 'catch') return p.catch.bind(p); if (k === 'finally') return p.finally.bind(p); return function () { return px; }; },
      apply: function () { return px; }
    });
    return px;
  }
  function viewAs(c) {
    var from = c.from.bind(c), rpc = c.rpc.bind(c), fetch0 = window.fetch.bind(window);
    c.from = function (t) {
      var q = from(t);
      if (!VA) return q;
      return { select: q.select.bind(q), insert: readOnly, update: readOnly, upsert: readOnly, delete: readOnly };
    };
    c.rpc = function (name, args) { return VA && !READ_RPCS[name] ? readOnly() : rpc(name, args); };
    var updateUser = c.auth.updateUser.bind(c.auth);
    c.auth.updateUser = function (x) { return VA ? readOnly() : updateUser(x); };
    window.fetch = function (u, o) {
      var method = String((o && o.method) || 'GET').toUpperCase(), path = String(u && u.url || u);
      if (VA && method !== 'GET' && /^(\/|https:\/\/alimun\.com\/)api\//.test(path)) {
        return Promise.resolve(new Response(JSON.stringify({ error: 'Read-only: an admin is viewing this dashboard' }), { status: 403, headers: { 'Content-Type': 'application/json' } }));
      }
      return fetch0(u, o);
    };
  }
  /* The signed-in session, or for an admin viewing someone, a session that names that person (the access token stays
     the admin's, so row rules still see an admin). Every function below asks this, never c.auth.getSession(). */
  var found = null;
  function mySession() {
    var c = client();
    return c.auth.getSession().then(function (x) {
      var s = x.data && x.data.session;
      if (!AS || !s || (s.user.app_metadata || {}).role !== 'admin') return x;
      if (!found) {
        var table = AS_KIND === 'teacher' ? 'teacher_profiles' : 'student_profiles';
        found = c.from(table).select('id, user_id, full_name').eq('id', AS).maybeSingle().then(function (r) {
          if (r.error || !r.data) return null;
          var t = r.data;
          var cos = AS_KIND === 'teacher' ? c.from('cohorts').select('id').eq('teacher_id', t.id) : c.from('enrollments').select('cohort_id').eq('student_id', t.id).eq('status', 'active');
          return cos.then(function (cr) {
            VA = { kind: AS_KIND, id: t.id, userId: t.user_id, name: t.full_name || '', cohorts: (cr.data || []).map(function (y) { return y.id || y.cohort_id; }) };
            viewAsBar();
            return VA;
          });
        });
      }
      return found.then(function (v) {
        if (!v) return x;
        var user = Object.assign({}, s.user, { id: v.userId, email: '', app_metadata: { role: v.kind }, user_metadata: {} });
        return { data: { session: Object.assign({}, s, { user: user }) }, error: null };
      });
    });
  }
  function viewAsBar() {
    var put = function () {
      if (document.querySelector('.va-bar')) return;
      var bar = document.createElement('div');
      bar.className = 'va-bar'; bar.setAttribute('role', 'status');
      bar.innerHTML = 'Viewing as <b></b>, read-only. Nothing here can be saved or sent. <a href="/app/admin#/' + (VA.kind === 'teacher' ? 'teachers/' : 'students/') + encodeURIComponent(VA.id) + '">Back to admin</a>';
      bar.querySelector('b').textContent = VA.name;
      document.body.appendChild(bar);
      document.body.classList.add('is-viewing-as');
    };
    if (document.body) put(); else document.addEventListener('DOMContentLoaded', put);
  }

  /* Local calendar day (browser time zone) as YYYY-MM-DD */
  function dayKey(d) {
    var x = new Date(d);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }

  /* Days in a row with any activity, ending today (or yesterday, so a streak is not lost before today's practice) */
  function streakFrom(stamps) {
    var days = {};
    stamps.forEach(function (s) { if (s) days[dayKey(s)] = true; });
    var today = new Date(); today.setHours(12, 0, 0, 0);
    var activeToday = !!days[dayKey(today)];
    var n = 0, d = new Date(today.getTime() - (activeToday ? 0 : DAY));
    while (days[dayKey(d)]) { n++; d = new Date(d.getTime() - DAY); }
    var monday = new Date(today.getTime() - ((today.getDay() + 6) % 7) * DAY);
    var week = [];
    for (var i = 0; i < 7; i++) week.push(days[dayKey(monday.getTime() + i * DAY)] ? 1 : 0);
    var last = Object.keys(days).sort().pop() || null;
    return { days: n, week: week, todayIndex: (today.getDay() + 6) % 7, activeToday: activeToday, lastActive: last, monday: monday };
  }

  function rows(res) {
    if (res.error) throw res.error;
    return res.data || [];
  }

  /* ---------- Offline (docs/APP_PLAN.md, step 1) ----------
     A copy of Home's data per account, so the app opens at once and also without a connection; the last answer of the
     reads the course material needs (book, library and quiz progress, practice memory, flashcards); and an outbox of
     the learner's own writes made offline, sent in order when the connection is back. Never for an admin viewing
     someone (?as=). Everything stays in this browser's storage and is keyed by the signed-in account. */
  var SNAP = 'alimun-snap:', READS = 'alimun-read:', OUTBOX = 'alimun-outbox';
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function stored(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  /* The account this browser is signed in to, read from the saved session without the network */
  function storedUserId() { var s = stored('alimun-auth'); return s && s.user && s.user.id || null; }
  function netError(e) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    var m = String(e && (e.message || e.details || e) || '');
    return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timed? ?out/i.test(m);
  }
  function offlineNow() { return typeof navigator !== 'undefined' && navigator.onLine === false; }
  function snapshot() {
    if (AS) return null;
    var uid = storedUserId(), s = uid && stored(SNAP + uid);
    return s && s.d && s.d.profile ? s.d : null;
  }
  function saveSnapshot(d) {
    var uid = storedUserId();
    if (AS || !uid || !d || !d.profile) return;
    if (!store(SNAP + uid, { at: Date.now(), d: d })) store(SNAP + uid, null);
  }
  function asOffline(d) { return d; }
  /* A read with its last answer kept: the saved answer when the network fails */
  function remembered(name, fetcher, overlay) {
    var uid = storedUserId(), k = uid && !AS ? READS + uid + ':' + name : null;
    var fromStore = function (err) {
      var s = k && stored(k);
      if (s && netError(err)) return overlay ? overlay(s.v) : s.v;
      throw err;
    };
    if (k && offlineNow()) { var s0 = stored(k); if (s0) return Promise.resolve(overlay ? overlay(s0.v) : s0.v); }
    return fetcher().then(function (v) {
      if (k) store(k, { at: Date.now(), v: v });
      return overlay ? overlay(v) : v;
    }, fromStore);
  }

  /* The outbox: { op: 'upsert' | 'update', table, row | id+patch, conflict, key, uid } in the order made */
  var listeners = [];
  function outbox() { var o = stored(OUTBOX); return Array.isArray(o) ? o : []; }
  function setOutbox(list) { store(OUTBOX, list.length ? list : null); listeners.forEach(function (fn) { try { fn(list.length); } catch (e) { /* a listener failed */ } }); }
  function enqueue(item) {
    item.uid = storedUserId();
    item.at = Date.now();
    /* A newer write of the same row replaces the older one; patches to the same card are merged */
    var list = outbox().filter(function (x) {
      if (x.key !== item.key || x.table !== item.table) return true;
      if (item.op === 'update' && x.op === 'update') item.patch = Object.assign({}, x.patch, item.patch);
      return false;
    });
    list.push(item);
    setOutbox(list);
  }
  function mine(x) { var u = storedUserId(); return !x.uid || x.uid === u; }
  function pending(table) { return outbox().filter(function (x) { return x.table === table && mine(x); }); }
  /* Writes the row now, or keeps it for later when there is no connection */
  function writeOrKeep(item) {
    var c = client();
    if (AS) return c ? send(c, item).then(function (r) { if (r.error) throw r.error; }) : Promise.reject(new Error('Supabase did not load'));
    if (!c || offlineNow()) { enqueue(item); return Promise.resolve({ kept: true }); }
    return send(c, item).then(function (r) {
      if (!r.error) return;
      if (netError(r.error)) { enqueue(item); return { kept: true }; }
      throw r.error;
    }, function (e) { if (netError(e)) { enqueue(item); return { kept: true }; } throw e; });
  }
  function send(c, x) {
    if (x.op === 'update') return c.from(x.table).update(x.patch).eq('id', x.id);
    return c.from(x.table).upsert(x.row, { onConflict: x.conflict });
  }
  var flushing = null;
  function flush() {
    if (flushing) return flushing;
    var c = client();
    if (!c || AS || offlineNow() || !outbox().length) return Promise.resolve(0);
    var sent = 0;
    /* getSession renews an expired sign-in first; without one, nothing is sent */
    flushing = c.auth.getSession().then(function (s) {
      return s && s.data && s.data.session && s.data.session.user.id === storedUserId() ? next() : sent;
    }, function () { return sent; });
    function next() {
      /* Writes made by someone else signed in on this browser wait for them */
      var x = outbox().filter(mine)[0];
      if (!x) return Promise.resolve(sent);
      return send(c, x).then(function (r) {
        /* No connection again, or the sign-in needs renewing: keep everything for the next try */
        if (r.error && (netError(r.error) || /jwt|token|PGRST30/i.test(String(r.error.message || '') + ' ' + String(r.error.code || '')))) return sent;
        if (r.error) console.warn('[Alimun] An offline answer was refused and dropped', r.error.message);
        else sent++;
        setOutbox(outbox().filter(function (y) { return !(y.key === x.key && y.table === x.table && y.at === x.at); }));
        return next();
      }, function () { return sent; });
    }
    flushing = flushing.then(function (n) { flushing = null; return n; }, function () { flushing = null; return sent; });
    return flushing;
  }
  if (typeof window !== 'undefined') window.addEventListener('online', function () { setTimeout(flush, 800); });

  /* Topic names from the level test bank, in the interface language */
  function topicLabels(language, ids, lang) {
    if (!ids || !ids.length || !LANG_CODES[language]) return Promise.resolve([]);
    return fetch('/data/level-test/' + encodeURIComponent(language) + '.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (bank) {
        if (!bank) return ids;
        var ui = (bank.topicsI18n || {})[lang === 'ma' ? 'fr' : lang] || {};
        return ids.map(function (id) { return ui[id] || (bank.topics || {})[id] || id; });
      })
      .catch(function () { return ids; });
  }

  /* Returns null when nobody is signed in or the account has no student profile. Without a connection, the copy saved
     at the last visit. */
  function load(lang) {
    var snap = snapshot();
    if (snap && offlineNow()) return Promise.resolve(asOffline(snap));
    return loadLive(lang).then(function (d) {
      if (d && d.profile) { saveSnapshot(d); flush(); }
      else if (!d && snap && offlineNow()) return asOffline(snap);
      return d;
    }, function (e) {
      if (snap && netError(e)) return asOffline(snap);
      throw e;
    });
  }
  /* For a quick start: the copy saved at the last visit (null when there is none) */
  function quickStart() { return snapshot(); }
  function loadLive(lang) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (r) {
      var session = r.data && r.data.session;
      /* The sign-in could not be renewed because the network failed: not signed out */
      if (!session && r.error && netError(r.error)) throw r.error;
      if (!session) return null;
      return c.from('student_profiles').select('id, full_name, language, level, tier, goal_track, placement, enrolled_cohort_id, timezone, stripe_subscription_status, plan_given_until, waitlist_opt_in, preferred_days, country')
        .eq('user_id', session.user.id).maybeSingle().then(function (pr) {
          if (pr.error) throw pr.error;
          var p = pr.data;
          if (!p) return { signedIn: true, profile: null, role: (session.user.app_metadata || {}).role || null };
          return loadFor(c, p, lang);
        });
    });
  }

  function loadFor(c, p, lang) {
    var cohortsOf = [], pastOf = [];
    var since = new Date(Date.now() - 70 * DAY).toISOString();
    var today = dayKey(Date.now());

    /* Active places are the learner's classes now; completed ones (a free first class that is over, a class that ended)
       keep their homework and notes (migration 202611251200_finished_places_keep_homework.sql) */
    return c.from('enrollments').select('cohort_id, status').eq('student_id', p.id).in('status', ['active', 'completed']).then(function (er) {
      var all = rows(er), cohorts = all.filter(function (e) { return e.status === 'active'; }).map(function (e) { return e.cohort_id; });
      pastOf = all.filter(function (e) { return e.status === 'completed' && cohorts.indexOf(e.cohort_id) === -1; }).map(function (e) { return e.cohort_id; });
      if (p.enrolled_cohort_id && cohorts.indexOf(p.enrolled_cohort_id) === -1) cohorts.push(p.enrolled_cohort_id);
      cohortsOf = cohorts.slice();

      var next = cohorts.length ? c.from('sessions')
        .select('id, scheduled_at, status, cohorts ( language, level, teacher_id )')
        .in('cohort_id', cohorts).in('status', ['scheduled', 'live'])
        .gte('scheduled_at', new Date(Date.now() - 90 * 60000).toISOString())
        .order('scheduled_at', { ascending: true }).limit(1) : null;
      var hwIds = cohorts.concat(pastOf), homework = hwIds.length ? c.from('assignments').select('id, title, due_date')
        .in('cohort_id', hwIds).or('due_date.is.null,due_date.gte.' + today).order('due_date', { ascending: true, nullsFirst: false }).limit(20) : null;

      return Promise.all([
        next,
        homework,
        c.from('assignment_submissions').select('assignment_id, submitted_at').eq('student_id', p.id),
        c.from('vocab_reviews').select('id', { count: 'exact', head: true }).eq('student_id', p.id).lte('due_on', today),
        c.from('vocab_reviews').select('last_reviewed_at').eq('student_id', p.id).gte('last_reviewed_at', since),
        c.from('practice_progress').select('updated_at').eq('student_id', p.id).gte('updated_at', since),
        c.from('exercise_results').select('created_at').eq('student_id', p.id).gte('created_at', since),
        c.from('session_attendance').select('joined_at').eq('student_id', p.id).gte('joined_at', since),
        topicLabels(p.placement && p.placement.language || p.language, p.placement && p.placement.topics, lang),
        c.from('cohort_waitlist').select('id, cohort_id, offer_expires_at, cohorts ( language, level, tier, teacher_profiles:teacher_public ( full_name ) )')
          .eq('student_id', p.id).gt('offer_expires_at', new Date().toISOString()).order('offer_expires_at', { ascending: true }).limit(1),
        /* The Tutor card (AI tutor, part 5): the stored balance, what the tutor suggested last time */
        c.from('tutor_time').select('free_seconds, plan_seconds, credit_seconds').eq('student_id', p.id).maybeSingle(),
        c.from('tutor_memory').select('notes').eq('student_id', p.id).maybeSingle(),
        c.from('tutor_sessions').select('id, started_at, title, summary').eq('student_id', p.id).not('summary', 'is', null).order('started_at', { ascending: false }).limit(1),
        /* Part 5b: the latest class notes, and the classes' recent lessons, for "Go over the lesson with your tutor" */
        cohorts.length ? c.from('session_notes').select('id, grammar_focus, published_at, sessions!inner ( scheduled_at, cohort_id )').in('sessions.cohort_id', cohorts)
          .not('published_at', 'is', null).gte('published_at', new Date(Date.now() - 14 * DAY).toISOString()).order('published_at', { ascending: false }).limit(1) : null,
        cohorts.length ? c.from('sessions').select('cohort_id, scheduled_at, status').in('cohort_id', cohorts).gte('scheduled_at', new Date(Date.now() - 15 * DAY).toISOString())
          .lte('scheduled_at', new Date().toISOString()).limit(100) : null,
        /* The welcome poll: answered, and whether the welcome gift (10 EUR off) is still to be used */
        c.from('welcome_poll').select('discount_used_at').eq('student_id', p.id).maybeSingle()
      ]);
    }).then(function (res) {
      res.cohorts = cohortsOf; res.pastCohorts = pastOf;
      /* The teacher's public name (teachers_public is a view over a function, so it cannot be embedded above) */
      var tid = res[0] && !res[0].error && res[0].data && res[0].data[0] && res[0].data[0].cohorts && res[0].data[0].cohorts.teacher_id;
      if (!tid) return res;
      return c.from('teachers_public').select('full_name').eq('id', tid).maybeSingle().then(function (tr) {
        res.teacher = tr.data && tr.data.full_name || '';
        return res;
      });
    }).then(function (res) {
      var nextRows = res[0] ? rows(res[0]) : [];
      var subs = rows(res[2]);
      var done = {};
      subs.forEach(function (s) { done[s.assignment_id] = true; });
      var openHw = (res[1] ? rows(res[1]) : []).filter(function (a) { return !done[a.id]; });
      if (res[3].error) throw res[3].error;

      var stamps = [];
      subs.forEach(function (s) { stamps.push(s.submitted_at); });
      rows(res[4]).forEach(function (x) { stamps.push(x.last_reviewed_at); });
      rows(res[5]).forEach(function (x) { stamps.push(x.updated_at); });
      rows(res[6]).forEach(function (x) { stamps.push(x.created_at); });
      rows(res[7]).forEach(function (x) { stamps.push(x.joined_at); });

      var s = nextRows[0] || null;
      var co = s && s.cohorts || {};
      var placement = p.placement && p.placement.level ? p.placement : null;
      return {
        signedIn: true,
        profile: {
          id: p.id,
          name: p.full_name || '',
          language: p.language || (placement && placement.language) || '',
          level: p.level || (placement && placement.level) || '',
          tier: p.tier || 'free',
          goal: p.goal_track || null,
          timezone: p.timezone || null,
          cohorts: res.cohorts || [],
          pastCohorts: (res.pastCohorts || []).filter(function (id) { return (res.cohorts || []).indexOf(id) === -1; }),
          paying: p.stripe_subscription_status === 'active' || givenActive(p),
          givenUntil: p.stripe_subscription_status !== 'active' && givenActive(p) ? p.plan_given_until : null,
          waitlistOptIn: !!p.waitlist_opt_in,
          country: p.country || '',
          days: p.preferred_days || []
        },
        offer: (function (o) {
          o = o && !o.error && o.data && o.data[0];
          if (!o || !o.cohorts) return null;
          return { id: o.id, cohort: o.cohort_id, until: o.offer_expires_at, language: o.cohorts.language, level: o.cohorts.level, tier: o.cohorts.tier,
            teacher: o.cohorts.teacher_profiles && o.cohorts.teacher_profiles.full_name || '' };
        })(res[9]),
        nextClass: s ? {
          id: s.id, at: s.scheduled_at, live: s.status === 'live', language: co.language || p.language, level: co.level || p.level,
          teacher: res.teacher || ''
        } : null,
        flashcardsDue: res[3].count || 0,
        homework: openHw,
        streak: streakFrom(stamps),
        placement: placement,
        topics: placement ? res[8] : [],
        welcome: (function (w) {
          if (!w || w.error) return null;
          return { answered: !!w.data, giftOpen: !!w.data && !w.data.discount_used_at };
        })(res[15]),
        tutor: (function () {
          var tt = res[10] && !res[10].error ? res[10].data : null, mem = res[11] && !res[11].error && res[11].data ? res[11].data.notes || {} : {};
          var last = res[12] && !res[12].error ? (res[12].data || [])[0] : null;
          /* No row yet: the free 10 minutes are given the first time the Tutor is opened */
          return { seconds: tt ? (tt.free_seconds || 0) + (tt.plan_seconds || 0) + (tt.credit_seconds || 0) : 600, fresh: !tt, next: mem.next || '', last: last || null };
        })(),
        lesson: (function () {
          var n = res[13] && !res[13].error ? (res[13].data || [])[0] : null;
          return n && lessonOpen(n, res[14] && !res[14].error ? res[14].data : []) ? { id: n.id, at: n.sessions.scheduled_at, grammar: n.grammar_focus || '' } : null;
        })()
      };
    });
  }

  /* Step 16, part 1: finding a class, the waiting list and reviews (docs/DASHBOARD_PLAN.md, "Step 16 decisions").
     Classes a student can see are open or full ones (cohorts_select); their dates are not visible before joining, so the
     next dates are worked out from the timetable. Joining, switching, leaving and taking an offered place go through
     /api/enroll, which checks the plan, the language and the seats on the server. */
  var FIND_COLS = 'id, language, level, tier, goal_track, description, schedule_days, schedule_time, timezone, status, enrolled_count, max_students, teacher_id, ' +
    'teacher_profiles:teacher_public ( id, full_name, specialty, bio, rating, experience_years, sessions_delivered, location )';
  function findClasses(language) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('cohorts').select(FIND_COLS).eq('language', language).in('status', ['open', 'full']).is('product_key', null).order('level').limit(200).then(rows);
  }
  function findClass(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('cohorts').select(FIND_COLS).eq('id', id).maybeSingle().then(function (r) {
      if (r.error) throw r.error;
      if (!r.data) return null;
      return teacherReviews(r.data.teacher_id).then(function (rv) { r.data.reviews = rv; return r.data; });
    });
  }
  function teacherReviews(teacherId) {
    var c = client();
    if (!teacherId || !c) return Promise.resolve([]);
    return c.from('teacher_reviews').select('rating, review_text, created_at').eq('teacher_id', teacherId).order('created_at', { ascending: false }).limit(20).then(rows);
  }
  function myWaitlist(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('cohort_waitlist').select('id, cohort_id, added_at, offered_at, offer_expires_at, cohorts ( ' + FIND_COLS + ' )').eq('student_id', studentId).order('added_at').then(rows);
  }
  function joinWaitlist(studentId, cohortId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('cohort_waitlist').insert({ student_id: studentId, cohort_id: cohortId }).select('id').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function leaveWaitlist(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('cohort_waitlist').delete().eq('id', id).then(function (r) { if (r.error) throw r.error; });
  }
  function setWaitlistOptIn(studentId, on) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('student_profiles').update({ waitlist_opt_in: !!on }).eq('id', studentId).then(function (r) { if (r.error) throw r.error; });
  }
  /* body: { cohort_id } to join, { cohort_id, switch: true } to switch, { cohort_id, waitlist_id } to take an offered
     place, { action: 'leave' } to leave. Errors carry the server's code (payment_required, tier_mismatch, ...) */
  /* Step 16, part 2: Stripe checkout (a plan, or one private class) and the billing page. The server checks the price
     against its catalogue and keeps return addresses on alimun.com. */
  function checkout(body) { return api('/api/stripe?action=create-checkout', body); }
  /* The card-first checkout (api/pricing.js, docs/PRICING_ENGINE_SPEC.md section 4): setup, quote, purchase, confirm */
  function pricing(action, body) { return api('/api/pricing?action=' + encodeURIComponent(action), body || {}); }
  /* Prices for the learner's country, or their locked band once they have bought (not binding: the card decides) */
  function pricingDisplay() {
    return token().then(function (tok) {
      return fetch('/api/pricing?action=display', { headers: tok ? { Authorization: 'Bearer ' + tok } : {} });
    }).then(function (r) { if (!r.ok) throw new Error('display ' + r.status); return r.json(); });
  }
  /* The admin's weekly payment checks (api/pricing.js ?action=admin-report; admins only, checked on the server) */
  function adminPricingReport() {
    return token().then(function (tok) {
      return fetch('/api/pricing?action=admin-report', { headers: { Authorization: 'Bearer ' + (tok || '') } });
    }).then(function (r) { if (!r.ok) throw new Error('report ' + r.status); return r.json(); });
  }
  /* Rooms (api/pricing.js, build step 7): what is on offer for a product, the admin's rooms, a teacher's course contracts */
  function getJson(path) {
    return token().then(function (tok) { return fetch(path, { headers: tok ? { Authorization: 'Bearer ' + tok } : {} }); })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || String(r.status)); e.status = r.status; e.body = j; throw e; } return j; }); });
  }
  function roomsFor(product) { return getJson('/api/pricing?action=rooms&product=' + encodeURIComponent(product)); }
  function adminRooms() { return getJson('/api/pricing?action=admin-rooms'); }
  function adminRoom(body) { return api('/api/pricing?action=admin-room', body); }
  /* The learner's own entitlements (row level security: their rows only), for the dashboard's offers */
  function myEntitlements() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return userId().then(function (uid) {
      if (!uid) return [];
      return c.from('entitlements').select('product_key, status, starts_at').eq('user_id', uid).in('status', ['active', 'pending_room']).then(rows);
    });
  }
  function adminFigures() { return getJson('/api/pricing?action=admin-figures'); }
  function adminSpend(body) { return api('/api/pricing?action=admin-spend', body); }
  function myContracts() { return getJson('/api/pricing?action=contracts'); }
  function answerContract(cohortId, accept) { return api('/api/pricing?action=contract', { cohortId: cohortId, accept: !!accept }); }
  /* Room planning (api/pricing.js): a teacher's availability, a learner's interest and room-less reservation, the owner's answer to a suggested room */
  function myAvailability() { return getJson('/api/pricing?action=availability'); }
  function saveAvailability(body) { return api('/api/pricing?action=availability', body); }
  /* The English A1–A2 launch class (api/_lib/launch.js): the offer, times, places and the free first class */
  function launchInfo() { return getJson('/api/pricing?action=launch'); }
  function launchRegister() { return pricing('launch-register'); }
  function adminLaunchEmail(mode, confirm, only, extra) { return pricing('admin-launch-email', Object.assign({ mode: mode, confirm: confirm, only: only }, extra || {})); }
  function roomMe(product) { return getJson('/api/pricing?action=room-me&product=' + encodeURIComponent(product)); }
  function roomInterest(product, on) { return api('/api/pricing?action=interest', { product: product, on: !!on }); }
  function roomAssign(product, cohortId) { return api('/api/pricing?action=assign', { product: product, cohortId: cohortId }); }
  function adminProposal(id, approve, substitute) { return api('/api/pricing?action=admin-proposal', { id: id, approve: !!approve, substitute_teacher_id: substitute || undefined }); }
  function billingPortal(returnUrl) { return api('/api/stripe?action=billing-portal', { returnUrl: returnUrl }); }
  function enroll(body) {
    return api('/api/enroll', body).catch(function (e) { e.code = e.body && e.body.error || e.status; throw e; });
  }
  /* The teachers who taught the student: their classes (now and before) and their 1:1s */
  function myTeachers(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('enrollments').select('cohort_id').eq('student_id', studentId),
      c.from('one_on_one_bookings').select('teacher_id').eq('student_id', studentId).eq('status', 'completed')
    ]).then(function (r) {
      var ids = {}; rows(r[1]).forEach(function (b) { if (b.teacher_id) ids[b.teacher_id] = true; });
      var cos = rows(r[0]).map(function (e) { return e.cohort_id; });
      return (cos.length ? c.from('cohorts').select('teacher_id').in('id', cos).then(rows) : Promise.resolve([])).then(function (list) {
        list.forEach(function (x) { if (x.teacher_id) ids[x.teacher_id] = true; });
        var all = Object.keys(ids);
        return all.length ? c.from('teachers_public').select('id, full_name').in('id', all).then(rows) : [];
      });
    });
  }
  /* A review can be written once the teacher has taught the student (was_taught_by, checked again by the row rules) */
  function reviewState(studentId, teacherId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.rpc('was_taught_by', { p_teacher_id: teacherId }),
      c.from('teacher_reviews').select('id, rating, review_text').eq('student_id', studentId).eq('teacher_id', teacherId).maybeSingle(),
      c.from('teachers_public').select('id, full_name').eq('id', teacherId).maybeSingle()
    ]).then(function (r) {
      return { allowed: !r[0].error && r[0].data === true, review: r[1].data || null, teacher: r[2].data || null };
    });
  }
  function saveReview(studentId, teacherId, rating, text) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_reviews').upsert({ student_id: studentId, teacher_id: teacherId, rating: rating, review_text: text || null }, { onConflict: 'teacher_id,student_id' })
      .select('id').single().then(function (r) { if (r.error) throw r.error; });
  }

  /* Course book progress: one row per finished page or unit test */
  function bookProgress(studentId, bookId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return remembered('book:' + bookId, function () {
      return c.from('practice_progress').select('ex_key, done, graded_score').eq('student_id', studentId)
        .like('ex_key', 'book:' + bookId + ':%').limit(1000).then(rows);
    }, withKept('book:' + bookId + ':'));
  }
  /* Saved answers that are still in the outbox count as saved */
  function withKept(prefix) {
    return function (list) {
      var byKey = {};
      list.forEach(function (r) { byKey[r.ex_key] = r; });
      pending('practice_progress').forEach(function (x) {
        if (x.row.ex_key.indexOf(prefix) === 0) byKey[x.row.ex_key] = { ex_key: x.row.ex_key, done: x.row.done, graded_score: x.row.graded_score };
      });
      return Object.keys(byKey).map(function (k) { return byKey[k]; });
    };
  }
  function saveBook(studentId, key, rec) {
    return writeOrKeep({ op: 'upsert', table: 'practice_progress', conflict: 'student_id,ex_key', key: key, row: {
      student_id: studentId, ex_key: key, done: !!rec.done, graded_score: rec.score == null ? null : Math.round(rec.score),
      user_answer: { v: 1 }, updated_at: new Date().toISOString()
    } });
  }

  /* Practice memory per item (practice_items, step 5): every item the student has answered */
  function practiceItems(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return remembered('items', function () {
      return c.from('practice_items').select('item_key, box, seen, wrong, last_at').eq('student_id', studentId).limit(5000).then(rows);
    }, function (list) {
      var byKey = {};
      list.forEach(function (r) { byKey[r.item_key] = r; });
      pending('practice_items').forEach(function (x) { byKey[x.row.item_key] = x.row; });
      return Object.keys(byKey).map(function (k) { return byKey[k]; });
    });
  }
  function savePracticeItem(studentId, key, r) {
    return writeOrKeep({ op: 'upsert', table: 'practice_items', conflict: 'student_id,item_key', key: key, row: {
      student_id: studentId, item_key: key, box: r.b, seen: r.n, wrong: r.w, last_at: new Date(r.at).toISOString()
    } });
  }
  /* Quiz scores (practice_progress rows "quiz:<book>:<scope>", step 7): best score per quiz */
  function quizScores(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return remembered('quiz', function () {
      return c.from('practice_progress').select('ex_key, graded_score').eq('student_id', studentId).like('ex_key', 'quiz:%').limit(500).then(rows);
    }, withKept('quiz:'));
  }

  /* Live classes (step 10): the student's classes from 60 days back to 90 days ahead, their published notes (with
     the class words), homework due dates, 1:1 bookings, attendance and the teachers' public names. Read through
     row-level security, like the class dashboard. */
  function classes(studentId, cohortIds, pastIds) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var from = new Date(Date.now() - 60 * DAY).toISOString(), to = new Date(Date.now() + 90 * DAY).toISOString();
    var none = Promise.resolve({ data: [] });
    var ids = cohortIds || [], noteIds = ids.concat((pastIds || []).filter(function (id) { return ids.indexOf(id) === -1; }));
    return Promise.all([
      ids.length ? c.from('cohorts').select('id, language, level, tier, teacher_id, schedule_days, schedule_time, timezone').in('id', ids) : none,
      ids.length ? c.from('sessions').select('id, cohort_id, scheduled_at, status').in('cohort_id', ids).gte('scheduled_at', from).lte('scheduled_at', to).order('scheduled_at', { ascending: true }).limit(300) : none,
      noteIds.length ? c.from('session_notes').select('id, session_id, vocabulary, grammar_focus, exercises, homework, due_date, teacher_note, pdf_url, published_at, sessions!inner ( id, scheduled_at, cohort_id )')
        .in('sessions.cohort_id', noteIds).not('published_at', 'is', null).order('published_at', { ascending: false }).limit(100) : none,
      ids.length ? c.from('assignments').select('id, cohort_id, title, due_date').in('cohort_id', ids).not('due_date', 'is', null).gte('due_date', from.slice(0, 10)).limit(200) : none,
      c.from('one_on_one_bookings').select('id, kind, scheduled_at, duration_minutes, status, teacher_note, teacher_id').eq('student_id', studentId).gte('scheduled_at', from).order('scheduled_at', { ascending: true }).limit(100),
      c.from('session_attendance').select('session_id, joined_at').eq('student_id', studentId).gte('joined_at', from)
    ]).then(function (r) {
      r.forEach(function (x) { if (x && x.error) throw x.error; });
      var cohorts = r[0].data || [];
      var tids = {};
      cohorts.forEach(function (co) { if (co.teacher_id) tids[co.teacher_id] = true; });
      (r[4].data || []).forEach(function (b) { if (b.teacher_id) tids[b.teacher_id] = true; });
      var list = Object.keys(tids);
      var noteSessions = (r[2].data || []).map(function (n) { return n.session_id; }).filter(Boolean);
      return Promise.all([list.length ? c.from('teachers_public').select('id, full_name').in('id', list) : none,
        noteSessions.length ? c.from('session_boards').select('session_id').in('session_id', noteSessions).eq('shared', true) : none]).then(function (rr) {
        var tr = rr[0], names = {}, boards = {};
        (tr.data || []).forEach(function (x) { names[x.id] = x.full_name || ''; });
        ((rr[1] && rr[1].data) || []).forEach(function (x) { boards[x.session_id] = true; });
        (r[2].data || []).forEach(function (n) { n.board = !!boards[n.session_id]; });
        return { cohorts: cohorts, sessions: r[1].data || [], notes: r[2].data || [], homework: r[3].data || [], bookings: r[4].data || [], attended: (r[5].data || []).map(function (x) { return x.session_id; }), teachers: names };
      });
    });
  }
  /* Class words from the notes into the flashcards (vocab_reviews), a word already there kept as it is */
  function syncClassWords(studentId, notes) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var seen = {}, out = [];
    (notes || []).forEach(function (n) {
      (Array.isArray(n.vocabulary) ? n.vocabulary : []).forEach(function (v) {
        var word = String((v && v.word) || '').trim().slice(0, 200), key = word.toLowerCase();
        if (!word || seen[key]) return;
        seen[key] = true;
        out.push({ student_id: studentId, word: word, word_key: key, definition: String(v.definition || '').trim().slice(0, 500) || null,
          example: String(v.example || '').trim().slice(0, 500) || null, source_note_id: n.id || null });
      });
    });
    if (!out.length) return Promise.resolve(0);
    return c.from('vocab_reviews').upsert(out, { onConflict: 'student_id,word_key', ignoreDuplicates: true }).then(function (x) { if (x.error) throw x.error; return out.length; });
  }
  /* Leaving a class: the student's own attendance row gets left_at (joined_at is set by /api/join-session) */
  function leftClass(studentId, sessionId) {
    var c = client();
    if (!c) return Promise.resolve();
    return c.from('session_attendance').update({ left_at: new Date().toISOString() }).eq('session_id', sessionId).eq('student_id', studentId).then(function () {});
  }

  /* Homework (step 11): the assignments of the student's classes, the student's own submissions, the teacher's
     feedback notes and the teachers' public names. Students can hand in and edit a submission while it is pending;
     the database (trg_guard_submission_columns) keeps marks for teachers. */
  /* Homework with its last answer kept for offline use (docs/APP_PLAN.md, step 2); answers handed in offline show as
     handed in (waiting: true) until they have been sent */
  function homework(studentId, cohortIds) {
    return remembered('homework', function () { return homeworkNow(studentId, cohortIds); }, function (h) {
      var waiting = pending('assignment_submissions');
      if (!waiting.length) return h;
      var out = Object.assign({}, h);
      out.submissions = (h.submissions || []).filter(function (x) { return !waiting.some(function (w) { return w.row.assignment_id === x.assignment_id; }); })
        .concat(waiting.map(function (w) { return Object.assign({ waiting: true }, w.row); }));
      return out;
    });
  }
  function homeworkNow(studentId, cohortIds) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var none = Promise.resolve({ data: [] }), ids = cohortIds || [];
    var cols = 'id, cohort_id, student_id, teacher_id, title, type, prompt, due_date, min_words, material, created_at';
    /* The class's homework (not set for one other student; row-level security hides those) and homework set for this
       student alone (a 1:1 student's has no class) */
    var both = Promise.all([
      ids.length ? c.from('assignments').select(cols).in('cohort_id', ids).order('created_at', { ascending: false }).limit(200) : none,
      c.from('assignments').select(cols).eq('student_id', studentId).order('created_at', { ascending: false }).limit(100)
    ]).then(function (r) {
      r.forEach(function (x) { if (x && x.error) throw x.error; });
      var seen = {}, out = [];
      (r[0].data || []).concat(r[1].data || []).forEach(function (a) { if (!seen[a.id]) { seen[a.id] = true; out.push(a); } });
      out.sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); });
      return { data: out };
    });
    return Promise.all([
      both,
      c.from('assignment_submissions').select('id, assignment_id, submission_text, status, score, feedback, submitted_at, graded_at').eq('student_id', studentId).limit(500),
      c.from('student_feedback').select('id, teacher_id, feedback_text, created_at').eq('student_id', studentId).order('created_at', { ascending: false }).limit(20)
    ]).then(function (r) {
      r.forEach(function (x) { if (x && x.error) throw x.error; });
      var tids = {};
      (r[0].data || []).concat(r[2].data || []).forEach(function (x) { if (x.teacher_id) tids[x.teacher_id] = true; });
      var list = Object.keys(tids);
      return (list.length ? c.from('teachers_public').select('id, full_name').in('id', list) : none).then(function (tr) {
        var names = {};
        (tr.data || []).forEach(function (x) { names[x.id] = x.full_name || ''; });
        return { assignments: r[0].data || [], submissions: r[1].data || [], feedback: r[2].data || [], teachers: names };
      });
    });
  }
  /* Homework that is a book lesson, library piece or mock paper: recorded as handed in and marked once the student
     has finished it (complete_material_homework checks their practice; supabase/migrations/202610260900_teacher_homework.sql) */
  function completeMaterial(assignmentId) {
    var c = client();
    if (!c) return Promise.resolve({ done: false });
    return c.rpc('complete_material_homework', { p_assignment: assignmentId }).then(function (r) { if (r.error) throw r.error; return r.data || { done: false }; });
  }
  function handIn(studentId, assignmentId, text) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    /* Without a connection the answer waits in the outbox and is handed in when the connection is back */
    var row = { assignment_id: assignmentId, student_id: studentId, submission_text: text, status: 'pending', submitted_at: new Date().toISOString() };
    var keep = function () {
      enqueue({ op: 'upsert', table: 'assignment_submissions', conflict: 'assignment_id,student_id', key: 'hw:' + assignmentId, row: row });
      return Object.assign({ waiting: true }, row);
    };
    if (!AS && offlineNow()) return Promise.resolve(keep());
    return c.from('assignment_submissions').upsert({ assignment_id: assignmentId, student_id: studentId, submission_text: text, status: 'pending', submitted_at: new Date().toISOString() },
      { onConflict: 'assignment_id,student_id' }).select('id, assignment_id, submission_text, status, score, feedback, submitted_at, graded_at').maybeSingle()
      .then(function (r) { if (r.error) { if (!AS && netError(r.error)) return keep(); throw r.error; } return r.data; }, function (e) { if (!AS && netError(e)) return keep(); throw e; });
  }

  /* Progress (step 12): what the student has done, for skills, levels and history: every practice_progress row
     (book pages and tests, quizzes, mock tests, library), classes attended, homework handed in and marked (with
     its type), and the flashcards' boxes */
  function progress(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var since = new Date(Date.now() - 120 * DAY).toISOString();
    return Promise.all([
      c.from('practice_progress').select('ex_key, done, graded_score, updated_at').eq('student_id', studentId).order('updated_at', { ascending: false }).limit(3000),
      c.from('session_attendance').select('session_id, joined_at').eq('student_id', studentId).gte('joined_at', since).limit(500),
      c.from('assignment_submissions').select('status, score, submitted_at, graded_at, assignments ( title, type )').eq('student_id', studentId).limit(500),
      c.from('vocab_reviews').select('box, last_reviewed_at, due_on').eq('student_id', studentId).limit(5000)
    ]).then(function (r) {
      r.forEach(function (x) { if (x && x.error) throw x.error; });
      return { rows: r[0].data || [], attendance: r[1].data || [], submissions: r[2].data || [], cards: r[3].data || [] };
    });
  }

  /* Settings (step 14): the student's own profile row and e-mail, and saving the fields a student may change (the
     database's guard_student_profile_columns keeps tier and billing for the payment webhook) */
  function settings() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return null;
      return Promise.all([
        c.from('student_profiles').select('full_name, language, level, goal_track, goal_timeframe, timezone, preferred_days, preferred_time_start, preferred_time_end, tier, stripe_subscription_status, plan_given_until, enrolled_cohort_id, country')
          .eq('user_id', session.user.id).maybeSingle(),
        myConsent(c, session.user.id)
      ]).then(function (res) {
          var r = res[0];
          if (r.error) throw r.error;
          return { email: session.user.email || '', profile: r.data, consent: res[1] };
        });
    });
  }
  /* Activity (docs/GROWTH_PLAN.md step 3): 'open_dashboard' once per browser tab and dashboard, 'view' per section,
     the same section counted again only after 10 minutes. Sent in small batches; only for a signed-in person in their
     own dashboard (an admin viewing as someone is read-only, so nothing is written; signed out and samples send
     nothing). Best effort: a failure is ignored. Readable only by admins (supabase/migrations/202611071200_activity.sql). */
  var actQueue = [], actTimer = null, actSeen = {};
  function track(event, detail) {
    if (event !== 'open_dashboard' && event !== 'view') return;
    var d = detail || {}, key = event + ':' + (d.dashboard || '') + ':' + (d.section || '');
    if (event === 'open_dashboard') {
      try { if (sessionStorage.getItem('alimun-act-' + key)) return; sessionStorage.setItem('alimun-act-' + key, '1'); } catch (e) { if (actSeen[key]) return; }
    } else if (actSeen[key] && Date.now() - actSeen[key] < 10 * 60000) return;
    actSeen[key] = Date.now();
    actQueue.push({ event: event, detail: d, page: location.pathname.slice(0, 200) });
    clearTimeout(actTimer);
    actTimer = setTimeout(flushActivity, 2500);
  }
  function flushActivity() {
    var batch = actQueue.splice(0, 20);
    if (!batch.length) return;
    var c = client();
    if (!c) return;
    mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session || VA) return null;
      return c.from('activity_events').insert(batch.map(function (b) { return { user_id: session.user.id, event: b.event, detail: b.detail, page: b.page }; }));
    }).then(function (r) { if (r && r.error) console.warn('[Alimun] activity', r.error.message); }, function () {});
    if (actQueue.length) actTimer = setTimeout(flushActivity, 2500);
  }
  try { window.addEventListener('pagehide', flushActivity); } catch (e) { /* no window events */ }
  /* The dashboard language, kept on the profile so emails can be written in it (once per tab; an admin viewing as
     someone writes nothing). kind: 'student' or 'teacher'. */
  function rememberUiLang(lang, kind) {
    if (['en', 'es', 'fr', 'de', 'pt', 'it', 'zh', 'ar', 'ma'].indexOf(lang) < 0) return;
    try { if (sessionStorage.getItem('alimun-ui-lang') === kind + ':' + lang) return; sessionStorage.setItem('alimun-ui-lang', kind + ':' + lang); } catch (e) { /* storage blocked */ }
    var c = client();
    if (!c) return;
    mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session || VA) return null;
      return c.from(kind === 'teacher' ? 'teacher_profiles' : 'student_profiles').update({ ui_lang: lang }).eq('user_id', session.user.id)
        .or('ui_lang.is.null,ui_lang.neq.' + lang);
    }).then(function (r) { if (r && r.error) console.warn('[Alimun] dashboard language', r.error.message); }, function () {});
  }
  /* Notifications for the bell (js/app/bell.js): the latest 20, and marking them read (only read_at can change) */
  function notifications() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return [];
      return c.from('notifications').select('id, kind, key, params, title, body, link, created_at, read_at').eq('user_id', session.user.id)
        .order('created_at', { ascending: false }).limit(20).then(function (r) { if (r.error) throw r.error; return r.data || []; });
    });
  }
  function markNotificationsRead(ids) {
    var c = client();
    if (!c || !ids || !ids.length) return Promise.resolve();
    return c.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids).is('read_at', null).then(function (r) { if (r.error) throw r.error; });
  }
  function adminActivity(userId, before) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('admin_activity_timeline', { p_user: userId, p_before: before || null, p_limit: 60 }).then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  function adminSignupSources(days) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('admin_signup_sources', { p_days: days || 90 }).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  /* Welcome poll (owner, 9 Nov 2026): whether this student answered it, saving the answers (the database adds the
     10 tutor minutes once and returns the seconds added), and every answer for the admin. */
  function welcomePollDone(profileId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('welcome_poll').select('created_at').eq('student_id', profileId).maybeSingle().then(function (r) { if (r.error) throw r.error; return !!r.data; });
  }
  function submitWelcomePoll(answers) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('submit_welcome_poll', { p_answers: answers }).then(function (r) { if (r.error) throw r.error; return r.data || 0; });
  }
  function adminContactMessages() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('contact_messages').select('id, created_at, first_name, last_name, email, phone, message, locale, page')
      .order('created_at', { ascending: false }).limit(500).then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  /* Emails Alimun sent to one person (public.sent_emails, admins read; owner, 30 Nov 2026): all of them, or those to an
     address or a learner's account. Sending goes through the server (api/ops.js ?action=email-send), which keeps it. */
  function adminSentEmails(o) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var q = c.from('sent_emails').select('id, created_at, to_email, cc, to_name, user_id, contact_message_id, kind, subject, body, lang').order('created_at', { ascending: false }).limit(1000);
    if (o && o.user && o.email) q = q.or('user_id.eq.' + o.user + ',to_email.eq.' + String(o.email).toLowerCase().replace(/[,()]/g, ''));
    else if (o && o.user) q = q.eq('user_id', o.user);
    else if (o && o.email) q = q.eq('to_email', String(o.email).toLowerCase());
    return q.then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  function adminEmailSend(body) { return ops('email-send', body); }
  /* Emails people sent to Alimun (public.received_emails; forwarded from support@ and info@ by Google, kept by
     api/webhooks/resend.js; owner, 1 Dec 2026): all, or those from an address or a learner's account */
  function adminReceivedEmails(o) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var q = c.from('received_emails').select('id, received_at, from_email, from_name, to_email, subject, body, attachments, user_id, contact_message_id, sent_email_id').order('received_at', { ascending: false }).limit(1000);
    if (o && o.user && o.email) q = q.or('user_id.eq.' + o.user + ',from_email.eq.' + String(o.email).toLowerCase().replace(/[,()]/g, ''));
    else if (o && o.user) q = q.eq('user_id', o.user);
    else if (o && o.email) q = q.eq('from_email', String(o.email).toLowerCase());
    return q.then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  /* The campaign emails a learner was sent (Admin → Campaigns and the launch emails), with when they clicked */
  function adminCampaignEmails(userId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('campaign_recipients').select('created_at, emailed, clicked_at, campaigns ( subject, heading )').eq('user_id', userId)
      .order('created_at', { ascending: false }).limit(200).then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  function adminWelcomePoll() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('welcome_poll').select('student_id, answers, created_at, discount_used_at, student_profiles ( full_name, language, level, country, tier )')
      .order('created_at', { ascending: false }).limit(1000).then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  /* Matching (Admin → Matching): every learner with level, focus, time zone, times, poll answers and activity, the
     teachers' room availability and the upcoming rooms, from admin_matching() (admins only) */
  function adminMatching() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('admin_matching').then(function (r) { if (r.error) throw r.error; return r.data || { learners: [], availability: [], rooms: [] }; });
  }
  /* Admin → Activity, "What people use": dashboard visits and sections opened over a period (admins only) */
  function adminEvents(days) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var since = new Date(Date.now() - Math.min(Math.max(days || 30, 1), 365) * DAY).toISOString();
    return c.from('activity_events').select('user_id, event, detail, created_at').in('event', ['view', 'open_dashboard']).gte('created_at', since)
      .order('created_at', { ascending: false }).limit(20000).then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  /* Admin, Growth: visits and the funnel by source (admin_growth, admins only) */
  function adminGrowth(days) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('admin_growth', { p_days: days || 30 }).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function adminActivityOverview() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('admin_activity_overview').then(function (r) { if (r.error) throw r.error; return r.data; });
  }

  /* News-and-offers choice (docs/GROWTH_PLAN.md step 2): the latest row of marketing_consents; null when never asked */
  function myConsent(c, uid) {
    return c.from('marketing_consent_current').select('granted, age_16_plus, created_at').eq('user_id', uid).maybeSingle()
      .then(function (r) { if (r.error) { console.warn('[Alimun] consent', r.error.message); return null; } return r.data; });
  }
  function saveConsent(granted, adult) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) throw new Error('Not signed in');
      return c.from('marketing_consents').insert({ user_id: session.user.id, granted: !!(granted && adult), age_16_plus: !!adult, wording_version: 'v1', source: 'settings' })
        .then(function (r) { if (r.error) throw r.error; });
    });
  }
  function saveProfile(patch) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) throw new Error('Not signed in');
      return c.from('student_profiles').update(Object.assign({}, patch, { updated_at: new Date().toISOString() })).eq('user_id', session.user.id).then(function (r) { if (r.error) throw r.error; });
    });
  }
  function changePassword(pw) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.auth.updateUser({ password: pw }).then(function (r) { if (r.error) throw r.error; });
  }

  /* Messages (step 13, supabase/migrations/202610251800_messages.sql): conversations through my_threads() and
     open_thread(); the database sets each sender's name and role and limits how fast messages can be sent */
  function myThreads() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function () { return c.rpc('my_threads'); }).then(function (r) {
      if (r.error) throw r.error;
      var list = r.data || [];
      /* Viewing as someone: an admin can see every conversation, so keep only that person's */
      if (VA) list = list.filter(function (th) { return VA.kind === 'teacher' ? th.teacher_id === VA.id || (th.kind === 'class' && VA.cohorts.indexOf(th.cohort_id) > -1) : th.student_id === VA.id || (th.kind === 'class' && VA.cohorts.indexOf(th.cohort_id) > -1); });
      return list;
    });
  }
  function openThread(kind, cohortId, teacherId, studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('open_thread', { p_kind: kind, p_cohort: cohortId || null, p_student: studentId || null, p_teacher: teacherId || null }).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function threadMessages(threadId, after) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var q = c.from('messages').select('id, sender_user, sender_role, sender_name, body, created_at').eq('thread_id', threadId);
    if (after) q = q.gt('created_at', after);
    return q.order('created_at', { ascending: false }).limit(after ? 100 : 80).then(function (r) { if (r.error) throw r.error; return (r.data || []).reverse(); });
  }
  function sendMessage(threadId, body) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('messages').insert({ thread_id: threadId, body: body }).select('id, sender_user, sender_role, sender_name, body, created_at').maybeSingle()
      .then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function markRead(threadId) {
    var c = client();
    if (!c) return Promise.resolve();
    return c.from('message_reads').upsert({ thread_id: threadId, last_read_at: new Date().toISOString() }, { onConflict: 'thread_id,user_id' }).then(function () {});
  }
  function userId() {
    var c = client();
    if (!c) return Promise.resolve(null);
    return mySession().then(function (x) { return x.data && x.data.session ? x.data.session.user.id : null; });
  }
  function classTeachers(cohortIds) {
    var c = client();
    if (!c || !cohortIds || !cohortIds.length) return Promise.resolve([]);
    return c.from('cohorts').select('id, language, level, teacher_id').in('id', cohortIds).then(function (r) {
      if (r.error) throw r.error;
      var cos = r.data || [], ids = cos.map(function (x) { return x.teacher_id; }).filter(Boolean);
      return (ids.length ? c.from('teachers_public').select('id, full_name').in('id', ids) : Promise.resolve({ data: [] })).then(function (tr) {
        var names = {};
        (tr.data || []).forEach(function (x) { names[x.id] = x.full_name || ''; });
        return cos.map(function (co) { return { cohort: co, teacherName: names[co.teacher_id] || '' }; });
      });
    });
  }

  /* Teacher dashboard, Today (step 15, part 1). Who is signed in and, for an approved teacher: their classes, classes
     from two weeks back to two weeks ahead with whether notes exist, homework waiting for a mark, 1:1s and unread
     messages. Row-level security limits every query to the teacher's own classes and students. */
  function teacherToday() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return { signedIn: false };
      var role = (session.user.app_metadata || {}).role || null;
      return c.from('teacher_profiles').select('id, full_name, status, languages, location, hiring_stage').eq('user_id', session.user.id).maybeSingle().then(function (tr) {
        if (tr.error) throw tr.error;
        var tp = tr.data;
        if (!tp) return { signedIn: true, role: role, teacher: null };
        if (tp.status !== 'approved') return { signedIn: true, role: role, teacher: tp, pending: true };
        return c.from('cohorts').select('id, language, level, goal_track, tier, max_students, enrolled_count, schedule_days, schedule_time, timezone, status')
          .eq('teacher_id', tp.id).order('created_at', { ascending: true }).then(function (cr) {
            var cos = rows(cr), ids = cos.map(function (co) { return co.id; });
            var now = Date.now(), from = new Date(now - 14 * DAY).toISOString(), to = new Date(now + 14 * DAY).toISOString();
            var none = Promise.resolve({ data: [] });
            return Promise.all([
              ids.length ? c.from('sessions').select('id, cohort_id, scheduled_at, status, teacher_checked_in_at, session_notes(id, published_at)').in('cohort_id', ids)
                .gte('scheduled_at', from).lte('scheduled_at', to).order('scheduled_at', { ascending: true }) : none,
              ids.length ? c.from('assignment_submissions').select('id, submitted_at, assignment_id, student_profiles(full_name), assignments!inner(id, title, type, cohort_id)')
                .eq('status', 'pending').in('assignments.cohort_id', ids).order('submitted_at', { ascending: true }).limit(50) : none,
              c.from('one_on_one_bookings').select('id, kind, scheduled_at, duration_minutes, status, teacher_note, student_profiles(full_name)')
                .eq('teacher_id', tp.id).in('status', ['booked', 'completed']).gte('scheduled_at', from).lte('scheduled_at', to).order('scheduled_at', { ascending: true }).limit(60),
              c.rpc('my_threads').then(function (r) { return r; }, function () { return { data: [] }; })
            ]).then(function (res) {
              var sessions = rows(res[0]).map(function (s) {
                var n = Array.isArray(s.session_notes) ? s.session_notes[0] : s.session_notes;
                return { id: s.id, cohortId: s.cohort_id, at: s.scheduled_at, status: s.status, notes: n ? (n.published_at ? 'published' : 'draft') : null, checkedIn: s.teacher_checked_in_at || null };
              });
              var waiting = rows(res[1]).map(function (r) {
                return { id: r.id, at: r.submitted_at, student: (r.student_profiles || {}).full_name || '', title: (r.assignments || {}).title || '', type: (r.assignments || {}).type || '', cohortId: (r.assignments || {}).cohort_id };
              });
              var oto = rows(res[2]).map(function (b) {
                return { id: b.id, kind: b.kind, at: b.scheduled_at, minutes: b.duration_minutes || 20, status: b.status, noted: !!b.teacher_note, student: (b.student_profiles || {}).full_name || '' };
              });
              var unread = (res[3].data || []).reduce(function (n, th) { return n + (th.unread || 0); }, 0);
              return { signedIn: true, role: role, teacher: tp, cohorts: cos, sessions: sessions, waiting: waiting, oto: oto, unread: unread };
            });
          });
      });
    });
  }

  /* Teacher dashboard, Classes (step 15, part 2): the approved teacher's classes, class dates four weeks back to
     twelve ahead with their notes and how many students joined, 1:1s, and availability. */
  function teacherClasses() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return { signedIn: false };
      return c.from('teacher_profiles').select('id, full_name, status, languages').eq('user_id', session.user.id).maybeSingle().then(function (tr) {
        if (tr.error) throw tr.error;
        var tp = tr.data;
        if (!tp || tp.status !== 'approved') return { signedIn: true, teacher: null };
        var now = Date.now(), from = new Date(now - 28 * DAY).toISOString(), to = new Date(now + 84 * DAY).toISOString();
        return c.from('cohorts').select('id, language, level, goal_track, tier, max_students, enrolled_count, schedule_days, schedule_time, timezone, status')
          .eq('teacher_id', tp.id).order('created_at', { ascending: true }).then(function (cr) {
            var cos = rows(cr), ids = cos.map(function (co) { return co.id; });
            var none = Promise.resolve({ data: [] });
            return Promise.all([
              ids.length ? c.from('sessions').select('id, cohort_id, scheduled_at, status, lesson_no, lesson_pinned, session_notes(id, vocabulary, grammar_focus, exercises, homework, due_date, teacher_note, pdf_url, published_at)')
                .in('cohort_id', ids).gte('scheduled_at', from).lte('scheduled_at', to).order('scheduled_at', { ascending: true }) : none,
              c.from('one_on_one_bookings').select('id, kind, scheduled_at, duration_minutes, status, teacher_note, student_profiles(full_name)')
                .eq('teacher_id', tp.id).in('status', ['booked', 'completed']).gte('scheduled_at', from).lte('scheduled_at', to).order('scheduled_at', { ascending: true }).limit(200),
              c.from('teacher_availability').select('id, day_of_week, start_time, end_time, timezone').eq('teacher_id', tp.id).order('day_of_week').order('start_time')
            ]).then(function (res) {
              var sessions = rows(res[0]).map(function (s) {
                var n = Array.isArray(s.session_notes) ? s.session_notes[0] : s.session_notes;
                return { id: s.id, cohortId: s.cohort_id, at: s.scheduled_at, status: s.status, notes: n || null, joined: 0, lessonNo: s.lesson_no || null, lessonPinned: !!s.lesson_pinned };
              });
              var past = sessions.filter(function (s) { return new Date(s.at).getTime() < now; }).map(function (s) { return s.id; });
              return (past.length ? c.from('session_attendance').select('session_id').in('session_id', past).not('joined_at', 'is', null).limit(5000) : none).then(function (ar) {
                var n = {};
                (ar.data || []).forEach(function (a) { n[a.session_id] = (n[a.session_id] || 0) + 1; });
                sessions.forEach(function (s) { s.joined = n[s.id] || 0; });
                var oto = rows(res[1]).map(function (b) {
                  return { id: b.id, kind: b.kind, at: b.scheduled_at, minutes: b.duration_minutes || 20, status: b.status, note: b.teacher_note || '', student: (b.student_profiles || {}).full_name || '' };
                });
                return { signedIn: true, teacher: tp, cohorts: cos, sessions: sessions, oto: oto, slots: rows(res[2]) };
              });
            });
          });
      });
    });
  }
  /* The teacher's notes for a class date: saved as a draft (one row per date); publishing goes through the server,
     which makes the PDF, sets published_at and emails the class the first time */
  function saveNotes(sessionId, n) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var row = { session_id: sessionId, vocabulary: n.vocabulary || [], grammar_focus: n.grammar_focus || '', exercises: n.exercises || null,
      homework: n.homework || null, due_date: n.due_date || null, teacher_note: n.teacher_note || null };
    return c.from('session_notes').upsert(row, { onConflict: 'session_id' }).select('id, vocabulary, grammar_focus, exercises, homework, due_date, teacher_note, pdf_url, published_at').single()
      .then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  /* POST to one of the site's functions with the signed-in user's token; rejects with the server's error text */
  function api(path, body) {
    return token().then(function (tok) {
      return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (tok || '') }, body: JSON.stringify(body) });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || j.message || String(r.status)); e.status = r.status; e.body = j; throw e; } return j; });
    });
  }
  /* Campaigns (docs/GROWTH_PLAN.md step 4b): /api/campaigns checks the admin again; past campaigns are read here (admins only) */
  function campaignAudience(filter, newsletter) { return api('/api/campaigns?action=audience', { filter: filter, include_newsletter: !!newsletter }); }
  function campaignTest(message, filter) { return api('/api/campaigns?action=test', { message: message, filter: filter || {} }); }
  function campaignPreview(message, lang) { return api('/api/campaigns?action=preview', { message: message, lang: lang || 'en' }); }
  function campaignSend(message, filter, channels, confirm, newsletter) { return api('/api/campaigns?action=send', { message: message, filter: filter, channels: channels, confirm: confirm, include_newsletter: !!newsletter }); }
  /* Banners (docs/GROWTH_PLAN.md, "Email layouts and in-page banners"): saved switched off, shown after "Switch on" */
  function banners() { return api('/api/campaigns?action=banner_list', {}).then(function (r) { return r.banners || []; }); }
  function bannerSave(banner) { return api('/api/campaigns?action=banner_save', banner); }
  function bannerSwitch(id, on) { return api('/api/campaigns?action=' + (on ? 'banner_activate' : 'banner_stop'), { id: id }); }
  function campaigns() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('campaigns').select('id, subject, heading, channels, recipients, emailed, sent_at, created_at').order('created_at', { ascending: false }).limit(30),
      c.from('campaign_recipients').select('campaign_id, clicked_at').not('clicked_at', 'is', null).limit(5000)
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      var clicks = {}; (r[1].data || []).forEach(function (x) { clicks[x.campaign_id] = (clicks[x.campaign_id] || 0) + 1; });
      return (r[0].data || []).map(function (x) { x.clicks = clicks[x.id] || 0; return x; });
    });
  }
  function publishNotes(notesId) { return api('/api/generate-notes-pdf', { session_notes_id: notesId }); }
  function otoNote(id, note) { return api('/api/enroll', { action: 'oto-note', id: id, note: note }); }
  function createClass(body) { return api('/api/create-cohort', body); }
  function addSlot(teacherId, day, start, end, tz) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_availability').insert({ teacher_id: teacherId, day_of_week: day, start_time: start + ':00', end_time: end + ':00', timezone: tz })
      .select('id, day_of_week, start_time, end_time, timezone').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  /* Several weekly blocks at once (every ticked day times every from/to pair); blocks that already exist are left as they are */
  function addSlots(teacherId, rows) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_availability').upsert(rows.map(function (r) { return Object.assign({ teacher_id: teacherId }, r); }), { onConflict: 'teacher_id,day_of_week,start_time,end_time', ignoreDuplicates: true })
      .select('id, day_of_week, start_time, end_time, timezone').then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  /* The class lesson for one date (docs/LESSONS_PLAN.md): a lesson number, none (no) with auto false, or back to automatic.
     public.set_session_lesson checks the teacher teaches the class and renumbers the later dates. */
  function setSessionLesson(sessionId, no, auto) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('set_session_lesson', { p_session: sessionId, p_lesson: no == null ? null : +no, p_auto: !!auto }).then(function (r) { if (r.error) throw r.error; });
  }
  /* The class board saved (docs/LESSONS_PLAN.md, step L5): session_boards (one per class date) and session_board_work
     (each student's work in each "Everyone solves this"). The teacher's browser writes both; row-level security lets a
     student read the board when shared and only their own work. */
  function saveBoard(sessionId, b) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var row = { session_id: sessionId, course: b.course || null, lesson: b.lesson || null, pages: b.pages || {}, solos: b.solos || [], extra: b.extra || [], updated_at: new Date().toISOString() };
    return c.from('session_boards').upsert(row, { onConflict: 'session_id' }).then(function (r) { if (r.error) throw r.error; });
  }
  function saveBoardWork(rows) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    if (!rows.length) return Promise.resolve();
    return c.from('session_board_work').upsert(rows, { onConflict: 'session_id,solo_id,user_id' }).then(function (r) { if (r.error) throw r.error; });
  }
  function boardOf(sessionId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('session_boards').select('session_id, course, lesson, pages, solos, extra, shared, updated_at').eq('session_id', sessionId).maybeSingle(),
      c.from('session_board_work').select('solo_id, user_id, name, page, items, sent_at').eq('session_id', sessionId).order('sent_at', { ascending: true }).limit(500)
    ]).then(function (r) { if (r[0].error) throw r[0].error; return { board: r[0].data || null, work: (r[1] && r[1].data) || [] }; });
  }
  function setBoardShared(sessionId, on) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('session_boards').update({ shared: !!on }).eq('session_id', sessionId).then(function (r) { if (r.error) throw r.error; });
  }
  function removeSlot(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_availability').delete().eq('id', id).then(function (r) { if (r.error) throw r.error; });
  }

  /* Teacher dashboard, Students (step 15, part 3): the approved teacher's students (active enrolments in their classes,
     and anyone with a 1:1 with them), with what is needed for the list and the "needs attention" rules: last activity,
     class dates of the last eight weeks and who joined them, homework set and handed in, flashcards learned.
     Never payment columns. Row-level security limits every read to the teacher's own students. */
  function teacherStudents() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return { signedIn: false };
      return c.from('teacher_profiles').select('id, user_id, full_name, status').eq('user_id', session.user.id).maybeSingle().then(function (tr) {
        if (tr.error) throw tr.error;
        var tp = tr.data;
        if (!tp || tp.status !== 'approved') return { signedIn: true, teacher: null };
        return c.from('cohorts').select('id, language, level, goal_track, tier, max_students, enrolled_count, status').eq('teacher_id', tp.id).order('created_at', { ascending: true }).then(function (cr) {
          var cos = rows(cr), ids = cos.map(function (co) { return co.id; }), none = Promise.resolve({ data: [] });
          var now = Date.now(), since = new Date(now - 56 * DAY).toISOString();
          return Promise.all([
            ids.length ? c.from('enrollments').select('student_id, cohort_id, enrolled_at, student_profiles(id, full_name, level, language)').in('cohort_id', ids).eq('status', 'active') : none,
            c.from('one_on_one_bookings').select('student_id, scheduled_at, student_profiles(id, full_name, level, language)').eq('teacher_id', tp.id).in('status', ['booked', 'completed']).limit(500),
            ids.length ? c.from('sessions').select('id, cohort_id, scheduled_at, status').in('cohort_id', ids).gte('scheduled_at', since).lte('scheduled_at', new Date(now).toISOString()).neq('status', 'cancelled').order('scheduled_at', { ascending: true }) : none,
            ids.length ? c.from('assignments').select('id, cohort_id, title, type, due_date, created_at').in('cohort_id', ids).order('created_at', { ascending: false }).limit(300) : none
          ]).then(function (r) {
            var students = {}, add = function (p, cohortId, since) {
              if (!p || !p.id) return;
              var s = students[p.id] = students[p.id] || { id: p.id, name: p.full_name || '', level: p.level || '', language: p.language || '', cohorts: [], since: since, oto: false };
              if (cohortId) { s.cohorts.push(cohortId); if (since && (!s.since || since < s.since)) s.since = since; } else s.oto = true;
            };
            rows(r[0]).forEach(function (e) { add(e.student_profiles, e.cohort_id, e.enrolled_at); });
            rows(r[1]).forEach(function (b) { add(b.student_profiles, null, null); });
            var sids = Object.keys(students), sessions = rows(r[2]), asg = rows(r[3]);
            var sesIds = sessions.map(function (s) { return s.id; }), asgIds = asg.map(function (a) { return a.id; });
            if (!sids.length) return { signedIn: true, teacher: tp, cohorts: cos, students: [], sessions: sessions, assignments: asg };
            var since90 = new Date(now - 90 * DAY).toISOString();
            return Promise.all([
              sesIds.length ? c.from('session_attendance').select('session_id, student_id').in('session_id', sesIds).not('joined_at', 'is', null).limit(5000) : none,
              asgIds.length ? c.from('assignment_submissions').select('assignment_id, student_id, status, score, submitted_at').in('assignment_id', asgIds).limit(5000) : none,
              c.from('practice_progress').select('student_id, updated_at').in('student_id', sids).gte('updated_at', since90).order('updated_at', { ascending: false }).limit(5000),
              c.from('practice_items').select('student_id, last_at').in('student_id', sids).gte('last_at', since90).order('last_at', { ascending: false }).limit(5000),
              c.from('vocab_reviews').select('student_id, box, last_reviewed_at').in('student_id', sids).limit(20000)
            ]).then(function (q) {
              var att = rows(q[0]), subs = rows(q[1]);
              sids.forEach(function (id) { var s = students[id]; s.last = null; s.learned = 0; s.cards = 0; });
              var seen = function (id, at) { var s = students[id]; if (s && at && (!s.last || at > s.last)) s.last = at; };
              rows(q[2]).forEach(function (x) { seen(x.student_id, x.updated_at); });
              rows(q[3]).forEach(function (x) { seen(x.student_id, x.last_at); });
              rows(q[4]).forEach(function (x) { var s = students[x.student_id]; if (!s) return; s.cards++; if (x.box >= 3) s.learned++; seen(x.student_id, x.last_reviewed_at); });
              subs.forEach(function (x) { seen(x.student_id, x.submitted_at); });
              return { signedIn: true, teacher: tp, cohorts: cos, students: sids.map(function (id) { return students[id]; }), sessions: sessions, attendance: att, assignments: asg, submissions: subs };
            });
          });
        });
      });
    });
  }
  /* One student for the teacher: the profile (no payment columns), what the Progress page counts, practice memory,
     flashcards and the teachers' notes (private ones included: the teacher can read them, the student cannot) */
  function teacherStudent(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('student_profiles').select('id, full_name, level, language, goal_track, placement').eq('id', studentId).maybeSingle(),
      progress(studentId),
      practiceItems(studentId),
      c.from('student_feedback').select('id, teacher_id, feedback_text, is_private, created_at').eq('student_id', studentId).order('created_at', { ascending: false }).limit(100),
      c.from('vocab_reviews').select('due_on').eq('student_id', studentId).lte('due_on', new Date().toISOString().slice(0, 10)).limit(5000),
      certificates(studentId)
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      if (!r[0].data) return null;
      var notes = rows(r[3]), tids = notes.map(function (n) { return n.teacher_id; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; });
      return (tids.length ? c.from('teachers_public').select('id, full_name').in('id', tids) : Promise.resolve({ data: [] })).then(function (tr) {
        var names = {};
        (tr.data || []).forEach(function (x) { names[x.id] = x.full_name || ''; });
        notes.forEach(function (n) { n.author = names[n.teacher_id] || ''; });
        return { profile: r[0].data, progress: r[1], items: r[2], notes: notes, due: (r[4].data || []).length, certs: r[5] || [] };
      });
    });
  }
  /* A class's practice answers, for where the class struggles */
  function classItems(studentIds) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    if (!studentIds.length) return Promise.resolve({ items: [], book: [] });
    return Promise.all([
      c.from('practice_items').select('student_id, item_key, seen, wrong').in('student_id', studentIds).gt('seen', 0).limit(20000),
      c.from('practice_progress').select('student_id, ex_key, done, graded_score').in('student_id', studentIds).like('ex_key', 'book:%').limit(20000)
    ]).then(function (r) { return { items: rows(r[0]), book: rows(r[1]) }; });
  }
  function addStudentNote(teacherId, studentId, text, isPrivate) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('student_feedback').insert({ teacher_id: teacherId, student_id: studentId, feedback_text: text, is_private: !!isPrivate })
      .select('id, teacher_id, feedback_text, is_private, created_at').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function deleteStudentNote(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('student_feedback').delete().eq('id', id).then(function (r) { if (r.error) throw r.error; });
  }

  /* Teacher dashboard, Homework (step 15, part 4): the approved teacher's classes and students (class enrolments and
     1:1 students), the homework they set and every submission to it */
  function teacherHomework() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return { signedIn: false };
      return c.from('teacher_profiles').select('id, full_name, status').eq('user_id', session.user.id).maybeSingle().then(function (tr) {
        if (tr.error) throw tr.error;
        var tp = tr.data;
        if (!tp || tp.status !== 'approved') return { signedIn: true, teacher: null };
        return c.from('cohorts').select('id, language, level, goal_track, tier, status').eq('teacher_id', tp.id).order('created_at', { ascending: true }).then(function (cr) {
          var cos = rows(cr), ids = cos.map(function (co) { return co.id; }), none = Promise.resolve({ data: [] });
          return Promise.all([
            ids.length ? c.from('enrollments').select('student_id, cohort_id, enrolled_at, student_profiles(id, full_name, level, language)').in('cohort_id', ids).eq('status', 'active') : none,
            c.from('one_on_one_bookings').select('student_id, student_profiles(id, full_name, level, language)').eq('teacher_id', tp.id).in('status', ['booked', 'completed']).limit(500),
            c.from('assignments').select('id, cohort_id, student_id, title, type, prompt, due_date, min_words, material, created_at').eq('teacher_id', tp.id).order('created_at', { ascending: false }).limit(300)
          ]).then(function (r) {
            var students = {};
            rows(r[0]).forEach(function (e) { var p = e.student_profiles; if (!p) return; var s = students[p.id] = students[p.id] || { id: p.id, name: p.full_name || '', level: p.level, language: p.language, cohorts: [], since: e.enrolled_at }; s.cohorts.push(e.cohort_id); });
            rows(r[1]).forEach(function (b) { var p = b.student_profiles; if (!p || students[p.id]) return; students[p.id] = { id: p.id, name: p.full_name || '', level: p.level, language: p.language, cohorts: [], oto: true }; });
            var asg = rows(r[2]), aids = asg.map(function (a) { return a.id; });
            return (aids.length ? c.from('assignment_submissions').select('id, assignment_id, student_id, submission_text, status, score, feedback, submitted_at, graded_at').in('assignment_id', aids).limit(5000) : none).then(function (sr) {
              return { signedIn: true, teacher: tp, cohorts: cos, students: Object.keys(students).map(function (k) { return students[k]; }), assignments: asg, submissions: rows(sr) };
            });
          });
        });
      });
    });
  }
  function createHomework(row) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('assignments').insert(row).select('id, cohort_id, student_id, title, type, prompt, due_date, min_words, material, created_at').single()
      .then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function updateHomework(id, patch) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('assignments').update(patch).eq('id', id).select('id').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function deleteHomework(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('assignments').delete().eq('id', id).then(function (r) { if (r.error) throw r.error; });
  }
  /* Marking: by the submission's id; the database lets the homework's teacher set status, mark and feedback only */
  function markSubmission(id, score, feedback) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('assignment_submissions').update({ status: 'graded', score: score, feedback: feedback, graded_at: new Date().toISOString() }).eq('id', id)
      .select('id, status, score, feedback, graded_at').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function draftFeedback(submissionId) { return api('/api/ai?action=grade-submission', { submission_id: submissionId }); }
  /* Drafts for teachers; the instructions are built on the server, only the topic, text or points go */
  function draftHomework(body) { return api('/api/ai?action=draft-homework', body); }
  function draftSet(body) { return api('/api/ai?action=draft-set', body); }

  /* Teacher dashboard, Material (step 15, part 5; supabase/migrations/202610261200_teacher_sets.sql): the teacher's own
     exercise sets, who each was sent to, and the results of those students (practice_progress "set:<id>") */
  function teacherSets() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return teacherHomework().then(function (h) {
      if (!h || !h.teacher) return h;
      return c.from('teacher_sets').select('id, title, language, level, blocks, created_at, updated_at').eq('teacher_id', h.teacher.id).order('updated_at', { ascending: false }).limit(200).then(function (sr) {
        var sets = rows(sr), ids = sets.map(function (x) { return x.id; }), none = Promise.resolve({ data: [] });
        var sids = h.students.map(function (x) { return x.id; });
        return Promise.all([
          ids.length ? c.from('teacher_set_targets').select('id, set_id, cohort_id, student_id, sent_at').in('set_id', ids) : none,
          ids.length && sids.length ? c.from('practice_progress').select('student_id, ex_key, done, graded_score, updated_at').in('ex_key', ids.map(function (i) { return 'set:' + i; })).in('student_id', sids).limit(5000) : none
        ]).then(function (r) {
          h.sets = sets; h.targets = rows(r[0]); h.results = rows(r[1]);
          return h;
        });
      });
    });
  }
  function saveSet(row) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var body = { title: row.title, language: row.language, level: row.level, blocks: row.blocks, updated_at: new Date().toISOString() };
    var q = row.id ? c.from('teacher_sets').update(body).eq('id', row.id) : c.from('teacher_sets').insert(Object.assign({ teacher_id: row.teacher_id }, body));
    return q.select('id, title, language, level, blocks, created_at, updated_at').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function deleteSet(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_sets').delete().eq('id', id).then(function (r) { if (r.error) throw r.error; });
  }
  function sendSet(setId, cohortId, studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_set_targets').insert({ set_id: setId, cohort_id: cohortId || null, student_id: studentId || null }).select('id, set_id, cohort_id, student_id, sent_at').single()
      .then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function unsendSet(targetId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_set_targets').delete().eq('id', targetId).then(function (r) { if (r.error) throw r.error; });
  }
  /* The student's side: the sets their teachers sent to them or their classes, with their own results */
  function mySets(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_set_targets').select('set_id, sent_at').order('sent_at', { ascending: false }).limit(200).then(function (tr) {
      var tg = rows(tr), ids = tg.map(function (x) { return x.set_id; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (!ids.length) return [];
      return Promise.all([
        c.from('teacher_sets').select('id, teacher_id, title, language, level, blocks').in('id', ids),
        c.from('practice_progress').select('ex_key, done, graded_score').eq('student_id', studentId).in('ex_key', ids.map(function (i) { return 'set:' + i; }))
      ]).then(function (r) {
        var res = {}; rows(r[1]).forEach(function (x) { res[x.ex_key.slice(4)] = x; });
        var sent = {}; tg.forEach(function (x) { if (!sent[x.set_id]) sent[x.set_id] = x.sent_at; });
        return rows(r[0]).map(function (s) { s.sent_at = sent[s.id]; s.result = res[s.id] || null; return s; })
          .sort(function (a, b) { return String(b.sent_at).localeCompare(String(a.sent_at)); });
      });
    });
  }

  /* Teacher dashboard, Payouts (step 15, part 6): payouts recorded by Alimun (admins write them), and this month's
     classes the class log shows as held (or ended early) and 1:1s completed. No amount is worked out in the browser (owner, 26 Oct 2026). */
  function teacherPayouts() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return { signedIn: false };
      return c.from('teacher_profiles').select('id, full_name, status').eq('user_id', session.user.id).maybeSingle().then(function (tr) {
        if (tr.error) throw tr.error;
        var tp = tr.data;
        if (!tp || tp.status !== 'approved') return { signedIn: true, teacher: null };
        var first = new Date(); first.setDate(1); first.setHours(0, 0, 0, 0);
        return c.from('cohorts').select('id, language, level, tier').eq('teacher_id', tp.id).then(function (cr) {
          var cos = rows(cr), ids = cos.map(function (co) { return co.id; }), none = Promise.resolve({ data: [] });
          return Promise.all([
            c.from('teacher_payouts').select('id, period_start, period_end, sessions_count, amount_eur, status, paid_at').eq('teacher_id', tp.id).order('period_start', { ascending: false }).limit(100),
            /* Classes count once the class log shows they took place (owner, 16 Nov 2026), as in Admin, Payouts */
            ids.length ? c.from('sessions').select('id, cohort_id, scheduled_at').in('cohort_id', ids).in('outcome', ['held', 'ended_early']).gte('scheduled_at', first.toISOString()).lte('scheduled_at', new Date().toISOString()) : none,
            c.from('one_on_one_bookings').select('id, kind, scheduled_at, duration_minutes').eq('teacher_id', tp.id).eq('status', 'completed').gte('scheduled_at', first.toISOString())
          ]).then(function (r) {
            return { signedIn: true, teacher: tp, cohorts: cos, payouts: rows(r[0]), classes: rows(r[1]), oto: rows(r[2]), since: first.toISOString() };
          });
        });
      });
    });
  }
  /* Teacher dashboard, Settings: the teacher's profile and e-mail; the database (guard_teacher_profile_admin_fields)
     lets a teacher change only name, location, bio and specialty */
  function teacherProfile() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return { signedIn: false };
      return Promise.all([c.from('teacher_profiles').select('id, full_name, location, bio, specialty, languages, status, country').eq('user_id', session.user.id).maybeSingle(), myConsent(c, session.user.id)]).then(function (res) {
        var r = res[0];
        if (r.error) throw r.error;
        return { signedIn: true, email: session.user.email || '', teacher: r.data, consent: res[1] };
      });
    });
  }
  function saveTeacherProfile(patch) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) throw new Error('Not signed in');
      return c.from('teacher_profiles').update(patch).eq('user_id', session.user.id).select('id').single().then(function (r) { if (r.error) throw r.error; });
    });
  }

  /* Admin (docs/DASHBOARD_PLAN.md, step 15, admin part 1): who is signed in, and for an admin (app_metadata.role, checked
     again by every row rule through is_admin()) the Overview's counts, today's classes, old unmarked homework, AI spend
     this month and the automatic jobs' last week. */
  function adminOverview() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return mySession().then(function (x) {
      var session = x.data && x.data.session;
      if (!session) return { signedIn: false };
      if ((session.user.app_metadata || {}).role !== 'admin') return { signedIn: true, admin: false, role: (session.user.app_metadata || {}).role || null };
      var now = new Date(), day0 = new Date(now); day0.setHours(0, 0, 0, 0);
      var day1 = new Date(day0.getTime() + DAY), week = new Date(now.getTime() + 7 * DAY), month0 = new Date(now.getFullYear(), now.getMonth(), 1);
      var n = function (q) { return q.then(function (r) { if (r.error) throw r.error; return r.count || 0; }); };
      var head = { count: 'exact', head: true };
      return Promise.all([
        n(c.from('student_profiles').select('id', head)),
        n(c.from('student_profiles').select('id', head).eq('stripe_subscription_status', 'active')),
        n(c.from('teacher_profiles').select('id', head).eq('status', 'approved')),
        c.from('teacher_profiles').select('id, full_name, languages, created_at').eq('status', 'pending').order('created_at', { ascending: true }).limit(20),
        n(c.from('cohorts').select('id', head).in('status', ['open', 'full'])),
        n(c.from('enrollments').select('id', head).eq('status', 'active')),
        n(c.from('cohort_waitlist').select('id', head)),
        n(c.from('sessions').select('id', head).neq('status', 'cancelled').gte('scheduled_at', now.toISOString()).lt('scheduled_at', week.toISOString())),
        c.from('sessions').select('id, scheduled_at, status, cohorts(id, language, level, tier, enrolled_count, teacher_profiles(full_name))').neq('status', 'cancelled')
          .gte('scheduled_at', day0.toISOString()).lt('scheduled_at', day1.toISOString()).order('scheduled_at', { ascending: true }),
        c.from('assignment_submissions').select('id, submitted_at, assignments(title, teacher_id)').eq('status', 'pending').lt('submitted_at', new Date(now.getTime() - 7 * DAY).toISOString()).limit(200),
        c.from('v_ai_spend_daily').select('day, calls, cost_usd, failures').gte('day', month0.toISOString().slice(0, 10)),
        c.from('cron_runs').select('job, ran_at, ok').gte('ran_at', new Date(now.getTime() - 7 * DAY).toISOString()).order('ran_at', { ascending: false }).limit(3000)
      ]).then(function (r) {
        return { signedIn: true, admin: true, email: session.user.email || '',
          counts: { students: r[0], paying: r[1], teachers: r[2], pending: (r[3].data || []).length, classes: r[4], enrolled: r[5], waiting: r[6], week: r[7] },
          applications: rows(r[3]), today: rows(r[8]), oldHomework: rows(r[9]), ai: rows(r[10]), jobs: rows(r[11]) };
      });
    });
  }

  /* The admin console's overview (owner, 12 Nov 2026: "see everything that happens inside the website"): 30 days of
     sign-ups, activity, tutor use and money for the trend lines, and the last 14 days of every kind of event for the live
     feed. Every query is read under the row rules (is_admin()); one that fails leaves its part empty and is named in
     `failed`, so a single missing rule never blanks the page. */
  function adminConsole() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var now = Date.now(), d30 = new Date(now - 30 * DAY).toISOString(), d14 = new Date(now - 14 * DAY).toISOString(), failed = [];
    var q = function (name, p) {
      return p.then(function (r) { if (r.error) { failed.push(name); return []; } return r.data || []; }, function () { failed.push(name); return []; });
    };
    var parts = {
      students: q('student_profiles', c.from('student_profiles').select('id, user_id, full_name, language, level, tier, country, stripe_subscription_status, created_at').order('created_at', { ascending: false }).limit(2000)),
      teachers: q('teacher_profiles', c.from('teacher_profiles').select('id, user_id, full_name, languages, status, created_at').order('created_at', { ascending: false }).limit(500)),
      events: q('activity_events', c.from('activity_events').select('user_id, event, page, created_at').gte('created_at', d30).order('created_at', { ascending: false }).limit(5000)),
      tutor: q('tutor_sessions', c.from('tutor_sessions').select('id, student_id, language, level, mode, turns, seconds_used, started_at, title').gte('started_at', d30).order('started_at', { ascending: false }).limit(1000)),
      ledger: q('tutor_time_ledger', c.from('tutor_time_ledger').select('student_id, seconds, bucket, reason, note, created_at').gt('seconds', 0).neq('reason', 'use').gte('created_at', d14).order('created_at', { ascending: false }).limit(200)),
      money: q('entitlements', c.from('entitlements').select('id, user_id, product_key, variant, source, status, currency, amount_paid, created_at, payment_failed_at').gte('created_at', d30).order('created_at', { ascending: false }).limit(500)),
      enrol: q('enrollments', c.from('enrollments').select('student_id, cohort_id, status, enrolled_at, cancelled_at, cohorts(language, level, tier)').gte('enrolled_at', d14).order('enrolled_at', { ascending: false }).limit(200)),
      waitlist: q('cohort_waitlist', c.from('cohort_waitlist').select('student_id, added_at, offered_at, cohorts(language, level, tier)').gte('added_at', d14).order('added_at', { ascending: false }).limit(200)),
      homework: q('assignment_submissions', c.from('assignment_submissions').select('student_id, status, submitted_at, graded_at, assignments(title)').gte('submitted_at', d14).order('submitted_at', { ascending: false }).limit(200)),
      messages: q('messages', c.from('messages').select('sender_user, sender_name, sender_role, body, created_at, hidden_at').gte('created_at', d14).order('created_at', { ascending: false }).limit(200)),
      oto: q('one_on_one_bookings', c.from('one_on_one_bookings').select('student_id, kind, scheduled_at, status, created_at').gte('created_at', d14).order('created_at', { ascending: false }).limit(100)),
      poll: q('welcome_poll', c.from('welcome_poll').select('student_id, seconds_added, created_at').gte('created_at', d30).order('created_at', { ascending: false }).limit(200)),
      signups: q('email_signups', c.from('email_signups').select('email, source, country, created_at').gte('created_at', d30).order('created_at', { ascending: false }).limit(500)),
      withdraw: q('withdrawal_requests', c.from('withdrawal_requests').select('full_name, contract_label, status, received_at').gte('received_at', d30).order('received_at', { ascending: false }).limit(50)),
      aiFail: q('ai_usage', c.from('ai_usage').select('user_id, action, provider, error, created_at').eq('success', false).gte('created_at', d14).order('created_at', { ascending: false }).limit(100)),
      cronFail: q('cron_runs', c.from('cron_runs').select('job, ran_at, result').eq('ok', false).gte('ran_at', d14).order('ran_at', { ascending: false }).limit(100)),
      hooks: q('webhook_logs', c.from('webhook_logs').select('event_type, status, error_message, created_at').gte('created_at', d14).order('created_at', { ascending: false }).limit(300)),
      attend: q('session_attendance', c.from('session_attendance').select('student_id, joined_at, duration_minutes').gte('joined_at', d14).order('joined_at', { ascending: false }).limit(200)),
      paidNow: q('entitlements', c.from('entitlements').select('user_id').eq('status', 'active').neq('source', 'admin').limit(5000)),
      interest: q('room_interest', c.from('room_interest').select('user_id, product_key, level, created_at').limit(2000)),
      tests: q('admin_test_users', c.rpc('admin_test_users')),
      feedback: q('tutor_feedback', c.from('tutor_feedback').select('student_id, mood, improve, minutes_used, seconds_added, ui_lang, created_at').order('created_at', { ascending: false }).limit(500)),
      abuse: q('abuse_log', c.from('abuse_log').select('kind, user_id, at').gte('at', d14).order('at', { ascending: false }).limit(100)),
      /* Live (24 Nov 2026): who has a dashboard open now (public.touch_online), and support conversations waiting for a reply */
      online: q('online_now', c.from('online_now').select('user_id, dashboard, section, page, started_at, seen_at').gte('seen_at', new Date(now - 15 * 60000).toISOString()).order('seen_at', { ascending: false }).limit(500)),
      helpOpen: q('help_requests', c.from('help_requests').select('id, subject, created_at, updated_at').eq('status', 'open').order('updated_at', { ascending: true }).limit(200)),
      /* Error alerts (25 Nov 2026): problems the server noticed in the last 7 days (api/_lib/alerts.js) */
      problems: q('system_problems', c.from('system_problems').select('id, source, key, message, count, first_at, last_at, alerted_at').gte('last_at', new Date(now - 7 * DAY).toISOString()).order('last_at', { ascending: false }).limit(100))
    };
    var keys = Object.keys(parts);
    return Promise.all(keys.map(function (k) { return parts[k]; })).then(function (r) {
      var out = { failed: failed }; keys.forEach(function (k, i) { out[k] = r[i]; });
      return out;
    });
  }

  /* Verified classes and automations (owner, 13 Nov 2026; docs/OPERATIONS_PLAN.md). Read under the admin row rules;
     changes go through /api/ops, which checks the admin again. */
  var CLASS_LOG_COLS = 'id, cohort_id, scheduled_at, status, outcome, actual_start, actual_end, teacher_joined_at, teacher_seconds, minutes_late, learners_present, peak_people, verified_at, teacher_checked_in_at, teacher_checkin_via, ' +
    'cohorts(id, language, level, tier, product_key, class_minutes, enrolled_count, max_students, teacher_id, timezone, teacher_profiles(full_name, user_id))';
  function adminClassLog(days) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var from = new Date(Date.now() - (days || 30) * DAY).toISOString(), to = new Date(Date.now() + DAY).toISOString();
    return Promise.all([
      c.from('sessions').select(CLASS_LOG_COLS).gte('scheduled_at', from).lt('scheduled_at', to).order('scheduled_at', { ascending: false }).limit(2000),
      c.rpc('admin_test_users'),
      userId()
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      var tests = {}; (r[1] && !r[1].error ? r[1].data || [] : []).forEach(function (x) { tests[typeof x === 'string' ? x : x.admin_test_users] = 1; });
      return { sessions: r[0].data || [], tests: tests, me: r[2] || null };
    });
  }
  function adminClassDate(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('sessions').select(CLASS_LOG_COLS).eq('id', id).maybeSingle(),
      c.from('class_presence').select('*').eq('session_id', id).order('first_join', { ascending: true }),
      c.from('video_meetings').select('meeting_id, room, started_at, duration_seconds, ongoing, fetched_at').eq('session_id', id).order('started_at', { ascending: true }),
      c.from('automation_log').select('automation, action, target, detail, dry_run, ok, error, created_at').eq('session_id', id).order('created_at', { ascending: false }).limit(100),
      c.from('class_recordings').select('*, recording_views(viewer_email, viewed_at)').eq('session_id', id).order('requested_at', { ascending: true })
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      return { session: r[0].data, presence: rows(r[1]), meetings: rows(r[2]), log: rows(r[3]), recordings: rows(r[4]) };
    });
  }
  function adminAutomations() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('automations').select('*').order('name'),
      c.from('automation_log').select('id, automation, key, action, target, session_id, detail, dry_run, ok, error, created_at').order('created_at', { ascending: false }).limit(400)
    ]).then(function (r) { if (r[0].error) throw r[0].error; return { automations: r[0].data || [], log: rows(r[1]) }; });
  }
  function ops(action, body) { return api('/api/ops?action=' + encodeURIComponent(action), body || {}); }
  /* The teacher checks in for a class date (owner, 13 Nov 2026): from an hour before to its end */
  function teacherCheckIn(sessionId) { return api('/api/ops?action=checkin', { session: sessionId }); }
  /* Teacher hiring, step 1 (docs/TEACHER_HIRING_PLAN.md): the waiting teacher's interview */
  function teacherInterview() { return api('/api/ops?action=interview-state', {}); }
  function teacherInterviewBook(at, tz) { return api('/api/ops?action=interview-book', { at: at, tz: tz }); }
  function teacherInterviewJoin() { return api('/api/ops?action=interview-join', {}); }
  /* Step 2, the trial class: the teacher joins their trial date's room; learners answer invitations and rate it */
  function teacherTrialJoin(sessionId) { return api('/api/join-session', { sessionId: sessionId }); }
  /* Teacher onboarding (docs/TEACHER_ONBOARDING_PLAN.md): the dashboard tour, the practice classroom, and the admin's view */
  function onboardingState(lang) { return getJson('/api/onboarding?action=state&lang=' + encodeURIComponent(lang || 'en')); }
  function tourSeen(done) { return api('/api/onboarding?action=tour', { done: !!done }); }
  function practiceRoom() { return api('/api/onboarding?action=practice', {}); }
  function adminOnboarding() { return getJson('/api/onboarding?action=admin'); }
  /* The tour's overview video for one language, uploaded by an admin to the public teacher-tutorial bucket as
     tour/<lang>.mp4 (storage policies: admins only). It replaces the recorded one shipped with the site. */
  function uploadTourVideo(lang, file) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.storage.from('teacher-tutorial').upload('tour/' + lang + '.mp4', file, { contentType: 'video/mp4', upsert: true, cacheControl: '60' }).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function removeTourVideo(lang) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.storage.from('teacher-tutorial').remove(['tour/' + lang + '.mp4']).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function trialMine() { return api('/api/ops?action=trial-mine', {}); }
  function trialAnswer(invite, yes) { return api('/api/ops?action=trial-answer', { invite: invite, yes: !!yes }); }
  function trialRate(trial, score) { return api('/api/ops?action=trial-rate', { trial: trial, score: score }); }

  /* Admin pages, part 2: people. Admins read and change these through the row rules (is_admin()); emails, invites,
     teacher status changes and messages to people go through the admin server actions, which check the admin again. */
  function adminStudents() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('student_profiles').select('id, user_id, full_name, language, level, tier, goal_track, stripe_subscription_status, plan_given_until, enrolled_cohort_id, created_at, country, timezone').order('created_at', { ascending: false }).limit(2000),
      c.from('cohorts').select('id, language, level, tier, status, teacher_profiles(full_name)').limit(500),
      c.from('entitlements').select('user_id, product_key, variant, source, status').eq('status', 'active').neq('source', 'admin').limit(5000),
      c.rpc('admin_test_users')
    ]).then(function (r) {
      /* The owner's own accounts (owner, 12 Nov 2026): marked in the list and left out of the counts, never deleted */
      var tests = {}; (r[3] && !r[3].error ? r[3].data || [] : []).forEach(function (x) { tests[typeof x === 'string' ? x : x.admin_test_users] = 1; });
      /* Who pays through the pricing engine: their active purchases by sign-in account, read as "paying" beside Stripe subscriptions */
      var paid = {};
      (r[2] && !r[2].error ? r[2].data || [] : []).forEach(function (e) { var k = String(e.product_key || '').replace(/_/g, ' '); paid[e.user_id] = paid[e.user_id] ? paid[e.user_id] + ', ' + k : k; });
      return { students: rows(r[0]), cohorts: rows(r[1]), paid: paid, tests: tests };
    });
  }
  function adminTeachers() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('teacher_profiles').select('id, user_id, full_name, languages, experience_years, specialty, bio, location, hourly_rate, rating, tier_level, status, hiring_stage, created_at, sessions_delivered').order('created_at', { ascending: false }).limit(1000),
      c.from('cohorts').select('id, teacher_id, language, level, tier, status, enrolled_count, max_students').limit(1000)
    ]).then(function (r) { return { teachers: rows(r[0]), cohorts: rows(r[1]) }; });
  }
  /* One student's file: their profile in full (payment status included), classes, homework, teachers' notes, and how
     active they have been, without the dashboard's own counting (the admin opens the dashboard for that) */
  function adminStudentFile(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var since = new Date(Date.now() - 90 * DAY).toISOString();
    return Promise.all([
      c.from('student_profiles').select('*').eq('id', id).maybeSingle(),
      c.from('enrollments').select('id, status, enrolled_at, cancelled_at, cohorts(id, language, level, tier, status, teacher_profiles(full_name))').eq('student_id', id).order('enrolled_at', { ascending: false }),
      c.from('assignment_submissions').select('status, score, submitted_at, assignments(title)').eq('student_id', id).order('submitted_at', { ascending: false }).limit(20),
      c.from('student_feedback').select('feedback_text, is_private, created_at, teacher_id').eq('student_id', id).order('created_at', { ascending: false }).limit(20),
      c.from('practice_progress').select('ex_key, updated_at').eq('student_id', id).gte('updated_at', since).order('updated_at', { ascending: false }).limit(2000),
      c.from('vocab_reviews').select('box').eq('student_id', id).limit(5000),
      c.from('one_on_one_bookings').select('kind, scheduled_at, status, teacher_profiles(full_name)').eq('student_id', id).order('scheduled_at', { ascending: false }).limit(10),
      c.from('tutor_time').select('free_seconds, plan_seconds, plan_granted, plan_period, credit_seconds').eq('student_id', id).maybeSingle(),
      c.from('tutor_time_ledger').select('seconds, bucket, reason, note, created_at').eq('student_id', id).order('created_at', { ascending: false }).limit(20),
      certificates(id)
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      return { certs: r[9] || [], profile: r[0].data, enrollments: rows(r[1]), submissions: rows(r[2]), notes: rows(r[3]), activity: rows(r[4]), cards: rows(r[5]), oto: rows(r[6]),
        tutor: r[7] && !r[7].error ? r[7].data : null, tutorLog: rows(r[8]) };
    });
  }
  /* Tutor time (docs/AI_TUTOR_PLAN.md, part 1): the student's own balance from /api/tutor (which also brings it up to
     date and gives the free 10 minutes the first time); an admin viewing as a student reads the stored balance only */
  function tutorStatus() {
    if (VA) {
      var c = client();
      if (!c || VA.kind !== 'student') return Promise.resolve(null);
      return c.from('tutor_time').select('free_seconds, plan_seconds, plan_granted, plan_period, credit_seconds').eq('student_id', VA.id).maybeSingle().then(function (r) {
        var t = r.data || {}, f = t.free_seconds || 0, p = t.plan_seconds || 0, k = t.credit_seconds || 0;
        return { seconds: { free: f, plan: p, credit: k, total: f + p + k }, plan: { granted_seconds: t.plan_granted || 0, period: t.plan_period || null }, viewing: true };
      });
    }
    return token().then(function (tok) {
      return fetch('/api/tutor?action=status', { headers: { Authorization: 'Bearer ' + (tok || '') } });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || String(r.status)); e.status = r.status; e.body = j; throw e; } return j; });
    });
  }
  /* Part 6: the ledger row the payment webhook writes for a checkout of tutor time (the student's own row), or null */
  function tutorPurchase(checkoutId) {
    var c = client();
    if (!c) return Promise.resolve(null);
    return c.from('tutor_time_ledger').select('seconds, created_at').eq('stripe_session_id', checkoutId).eq('reason', 'purchase').maybeSingle()
      .then(function (r) { if (r.error) throw r.error; return r.data || null; });
  }
  /* Part 2: a session goes through the server; past sessions, transcripts and memory are the student's own rows (an admin
     viewing as the student reads that student's rows) */
  /* lesson (part 5b): the class notes to go over, checked on the server against the student's classes */
  function tutorStart(ui, lesson) { return api('/api/tutor?action=start', lesson ? { ui: ui, lesson: lesson } : { ui: ui }); }
  function tutorTurn(body) { return api('/api/tutor?action=turn', body); }
  function tutorEnd(sessionId) { return api('/api/tutor?action=end', { session: sessionId }); }
  /* The 3-minute feedback (owner, 12 Nov 2026): { mood: great|good|meh, improve, ui } → { saved, added, seconds } */
  function tutorFeedback(body) { return api('/api/tutor?action=feedback', body); }
  /* The tutor's voice for one of its messages (part 3), or with slow the sentence it set to say, spoken slowly (part 4):
     an MP3 Blob; rejects like api() with the server's reason */
  function tutorVoice(sessionId, messageId, slow) {
    return token().then(function (tok) {
      return fetch('/api/tutor?action=voice', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (tok || '') }, body: JSON.stringify(slow ? { session: sessionId, message: messageId, slow: true } : { session: sessionId, message: messageId }) });
    }).then(function (r) {
      if (r.ok) return r.blob();
      return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error(j.error || String(r.status)); e.status = r.status; e.body = j; throw e; });
    });
  }
  /* Part 4: the student saying the sentence a tutor message set ({ session, message, audio, mime: 'audio/wav' }) */
  function tutorPronounce(body) { return api('/api/tutor?action=pronounce', body); }
  /* Part 7: the live call — the pass to Google ({ tutor, ui, session?, handle? }) and the time ticks ({ session, lines }) */
  function tutorLiveStart(body) { return api('/api/tutor?action=live-start', body); }
  function tutorLiveTick(body) { return api('/api/tutor?action=live-tick', body); }
  /* Part 7 B: the tutor's board calls in the call ({ session, calls }) and the student's exercise results ({ session, answer }) */
  function tutorLiveBoard(body) { return api('/api/tutor?action=live-board', body); }
  function tutorLiveAnswer(body) { return api('/api/tutor?action=live-answer', body); }
  /* The pronunciation of one turn of the call, checked against its transcript ({ session, text, audio, mime: 'audio/wav' }) */
  function tutorLivePron(body) { return api('/api/tutor?action=live-pron', body); }
  /* The cascade call, the owner's test version: one turn ({ session, audio?, mime?, text?, notes? }) */
  function tutorCascadeTurn(body) { return api('/api/tutor?action=cascade-turn', body); }
  /* The same turn, streamed: onEvent gets each line as it arrives ({ t: 'heard' | 'audio' | 'board' | 'done' | 'error' }).
     A plain JSON answer (nothing was heard) comes as one 'done'. Resolves when the answer is complete. */
  function tutorCascadeStream(body, onEvent) {
    return token().then(function (tok) {
      return fetch('/api/tutor?action=cascade-turn', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (tok || '') }, body: JSON.stringify(body) });
    }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { var e = new Error(j.error || String(r.status)); e.status = r.status; e.body = j; throw e; });
      if (!/ndjson/.test(r.headers.get('Content-Type') || '') || !r.body || !r.body.getReader) {
        return r.text().then(function (txt) {
          if (/ndjson/.test(r.headers.get('Content-Type') || '')) { txt.split('\n').forEach(function (l) { if (l.trim()) { try { onEvent(JSON.parse(l)); } catch (x) { /* broken line */ } } }); return; }
          var j = {}; try { j = JSON.parse(txt); } catch (x) { /* empty */ }
          onEvent(Object.assign({ t: 'done' }, j));
        });
      }
      var reader = r.body.getReader(), dec = new TextDecoder(), buf = '';
      function pump() {
        return reader.read().then(function (x) {
          if (x.value) buf += dec.decode(x.value, { stream: !x.done });
          var nl;
          while ((nl = buf.indexOf('\n')) >= 0) {
            var line = buf.slice(0, nl); buf = buf.slice(nl + 1);
            if (line.trim()) { try { onEvent(JSON.parse(line)); } catch (e) { /* broken line */ } }
          }
          if (x.done) { if (buf.trim()) { try { onEvent(JSON.parse(buf)); } catch (e) { /* broken line */ } } return; }
          return pump();
        });
      }
      return pump();
    });
  }
  function tutorForget() { return api('/api/tutor?action=forget', {}); }
  function tutorSessions(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.resolve().then(function () {
      return c.from('tutor_sessions').select('id, started_at, ended_at, seconds_used, turns, title, summary').eq('student_id', id).gt('turns', 0).order('started_at', { ascending: false }).limit(30)
        .then(function (r) { if (r.error) throw r.error; return r.data || []; });
    });
  }
  function tutorSession(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('tutor_sessions').select('id, started_at, ended_at, title, summary, words, topics, board, tutor, mode').eq('id', id).maybeSingle(),
      c.from('tutor_messages').select('id, role, text, exercise, result, pron, created_at').eq('session_id', id).order('created_at').limit(300)
    ]).then(function (r) { if (r[0].error) throw r[0].error; return { session: r[0].data, messages: r[1].data || [] }; });
  }
  function tutorMemory(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.resolve().then(function () {
      return c.from('tutor_memory').select('notes, updated_at').eq('student_id', id).maybeSingle().then(function (r) { if (r.error) throw r.error; return r.data || { notes: {} }; });
    });
  }
  /* Part 5: what the tutor left in Practice ("From your tutor"), newest first, with the student's best scores
     (practice_progress tutor:<id>, tutor:<id>:listen, tutor:<id>:speak) and the writing check (tutor:<id>:write) */
  function tutorSets(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('tutor_sets').select('id, session_id, title, language, level, items, created_at').eq('student_id', studentId).order('created_at', { ascending: false }).limit(12),
      c.from('practice_progress').select('ex_key, done, graded_score, user_answer, feedback').eq('student_id', studentId).like('ex_key', 'tutor:%').limit(200)
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      var res = {};
      rows(r[1]).forEach(function (x) { res[x.ex_key] = x; });
      return (r[0].data || []).map(function (s) {
        var k = 'tutor:' + s.id;
        s.result = res[k] || null; s.listenResult = res[k + ':listen'] || null; s.speakResult = res[k + ':speak'] || null; s.writeResult = res[k + ':write'] || null;
        return s;
      });
    });
  }
  /* The listening of a set in the tutor's voice: a signed https link to the MP3, valid for an hour */
  function tutorSetAudio(setId) { return api('/api/tutor?action=set-audio', { set: setId }); }
  /* The writing task of a set: pointers from /api/ai?action=homework-check (the task is read on the server) */
  function tutorWritingCheck(setId, text, ui) { return api('/api/ai?action=homework-check', { tutor_set: setId, text: String(text).slice(0, 6000), ui: ui }).then(function (j) { return j.result; }); }
  function saveTutorWriting(studentId, setId, text, result) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('practice_progress').upsert({
      student_id: studentId, ex_key: 'tutor:' + setId + ':write', done: true, graded_score: null,
      user_answer: { text: String(text).slice(0, 6000) }, feedback: JSON.stringify(result || {}).slice(0, 8000), updated_at: new Date().toISOString()
    }, { onConflict: 'student_id,ex_key' }).then(function (r) { if (r.error) throw r.error; });
  }
  /* Part 5b: whether published class notes can still be gone over with the tutor: at most 14 days old and until the
     class's next lesson has started (owner, question 13). sessions: the class's sessions; the server checks it again. */
  function lessonOpen(note, sessions) {
    var s = note && note.sessions, at = Date.parse(s && s.scheduled_at || note && note.published_at), now = Date.now();
    if (!note || !note.published_at || !(now - at < 14 * DAY)) return false;
    return !(sessions || []).some(function (x) { return x.cohort_id === s.cohort_id && x.status !== 'cancelled' && Date.parse(x.scheduled_at) > at && Date.parse(x.scheduled_at) <= now; });
  }
  function adminTutorGrant(studentId, minutes, note) { return api('/api/tutor?action=admin-grant', { student: studentId, minutes: minutes, note: note }); }
  function adminTutorMinutes() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('tutor_plan_minutes').select('tier, minutes_per_month, updated_at').then(function (r) { if (r.error) throw r.error; return r.data || []; });
  }
  function adminTutorMinutesSet(tier, minutes) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('tutor_plan_minutes').update({ minutes_per_month: minutes, updated_at: new Date().toISOString() }).eq('tier', tier).select('tier').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function adminTeacherFile(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('teacher_profiles').select('*').eq('id', id).maybeSingle(),
      c.from('cohorts').select('id, language, level, tier, status, enrolled_count, max_students, schedule_days, schedule_time, timezone').eq('teacher_id', id),
      c.from('teacher_availability').select('day_of_week, start_time, end_time, timezone').eq('teacher_id', id).order('day_of_week').order('start_time'),
      c.from('teacher_reviews').select('rating, review_text, created_at').eq('teacher_id', id).order('created_at', { ascending: false }).limit(10),
      c.from('teacher_payouts').select('period_start, period_end, amount_eur, status').eq('teacher_id', id).order('period_start', { ascending: false }).limit(6),
      c.from('teacher_interviews').select('*').eq('teacher_id', id).order('scheduled_at', { ascending: false }).limit(10)
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      return { profile: r[0].data, cohorts: rows(r[1]), slots: rows(r[2]), reviews: rows(r[3]), payouts: rows(r[4]), interviews: rows(r[5]) };
    });
  }
  function adminSave(table, id, patch) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from(table).update(patch).eq('id', id).select('id').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function adminSignups() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('email_signups').select('email, source, locale, page, created_at').order('created_at', { ascending: false }).limit(2000).then(rows);
  }
  function adminEmails(userIds) { return api('/api/admin/teacher?action=emails', { user_ids: userIds }).then(function (j) { return j.emails || {}; }); }
  function adminInvite(body) { return api('/api/admin/teacher?action=invite', body); }
  function adminTeacherStatus(ids, status, notify, reason) { return api('/api/admin/teacher?action=set-status', { teacher_ids: ids, status: status, notify: !!notify, reason: reason || '' }); }
  function adminEmail(targetId, subject, body) { return api('/api/send-admin-email', { targetId: targetId, emailType: 'promo', customSubject: subject, customBody: body }); }
  function adminPlanEmail(targetId, tier) { return api('/api/send-admin-email', { targetId: targetId, emailType: 'tier-upgrade', tierName: tier }); }

  /* Admin pages, part 3: classes, schedule, waiting list, messages. Reads go through the row rules (is_admin());
     creating a class, seats, moving and removing students, changing a class date and offering a place go through the
     admin server actions, which check the admin again and send the emails. */
  var CLASS_COLS = 'id, teacher_id, language, level, goal_track, tier, max_students, description, schedule_days, schedule_time, timezone, status, enrolled_count, created_at, teacher_profiles(full_name)';
  function adminClasses() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('cohorts').select(CLASS_COLS).order('created_at', { ascending: false }).limit(1000),
      c.from('teacher_profiles').select('id, full_name, languages').eq('status', 'approved').order('full_name').limit(1000),
      c.from('cohort_waitlist').select('cohort_id, offer_expires_at').limit(5000),
      c.from('sessions').select('cohort_id, scheduled_at').eq('status', 'scheduled').gte('scheduled_at', new Date().toISOString()).order('scheduled_at', { ascending: true }).limit(5000)
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      return { classes: rows(r[0]), teachers: rows(r[1]), waiting: rows(r[2]), upcoming: rows(r[3]) };
    });
  }
  /* One class: who is in it, who waits for it, every date, and the students who could be added (same language) */
  function adminClassFile(id, language) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return Promise.all([
      c.from('cohorts').select(CLASS_COLS).eq('id', id).maybeSingle(),
      c.from('enrollments').select('id, enrolled_at, student_profiles(id, full_name, level, tier, language, stripe_subscription_status)').eq('cohort_id', id).eq('status', 'active').order('enrolled_at', { ascending: true }),
      c.from('cohort_waitlist').select('id, added_at, offered_at, offer_expires_at, student_profiles(id, full_name, level, tier)').eq('cohort_id', id).order('added_at', { ascending: true }),
      c.from('sessions').select('id, scheduled_at, status').eq('cohort_id', id).order('scheduled_at', { ascending: true }).limit(500),
      c.from('student_profiles').select('id, full_name, level, tier, enrolled_cohort_id').eq('language', language).order('full_name').limit(2000),
      c.from('cohorts').select('id, language, level, tier, status, enrolled_count, max_students, schedule_days, schedule_time, timezone, teacher_profiles(full_name)').eq('language', language).in('status', ['open', 'full']).limit(200)
    ]).then(function (r) {
      if (r[0].error) throw r[0].error;
      return { klass: r[0].data, roster: rows(r[1]), waiting: rows(r[2]), sessions: rows(r[3]), students: rows(r[4]), others: rows(r[5]).filter(function (o) { return o.id !== id; }) };
    });
  }
  function adminTeacherSlots(teacherId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_availability').select('day_of_week, start_time, end_time, timezone').eq('teacher_id', teacherId).order('day_of_week').order('start_time').then(rows);
  }
  function adminCreateClass(body) { return api('/api/create-cohort', body); }
  function adminClassUpdate(id, patch) { return api('/api/admin/teacher?action=class-update', Object.assign({ cohort_id: id }, patch)); }
  function adminMoveStudent(studentId, cohortId, notify) { return api('/api/admin/teacher?action=enrollment-move', { student_id: studentId, cohort_id: cohortId, notify: !!notify }); }
  function adminRemoveStudent(studentId, notify) { return api('/api/admin/teacher?action=enrollment-remove', { student_id: studentId, notify: !!notify }); }
  /* Class dates from `since` to `until` (ISO), with their class and teacher */
  function adminSchedule(since, until) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('sessions').select('id, cohort_id, scheduled_at, status, cohorts(id, language, level, tier, timezone, status, enrolled_count, teacher_profiles(full_name))')
      .gte('scheduled_at', since).lt('scheduled_at', until).order('scheduled_at', { ascending: true }).limit(5000).then(rows);
  }
  function adminSessionUpdate(body) { return api('/api/admin/teacher?action=session-update', body); }
  function adminWaitlist() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('cohort_waitlist').select('id, cohort_id, added_at, offered_at, offer_expires_at, student_profiles(id, full_name, level, tier, stripe_subscription_status), cohorts(id, language, level, tier, status, enrolled_count, max_students, schedule_days, schedule_time, timezone, teacher_profiles(full_name))')
      .order('added_at', { ascending: true }).limit(5000).then(rows);
  }
  function adminWaitlistRemove(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('cohort_waitlist').delete().eq('id', id).select('id').then(function (r) { if (r.error) throw r.error; if (!(r.data || []).length) throw new Error('They were no longer on the waiting list'); });
  }
  function adminWaitlistOffer(id) { return api('/api/admin/teacher?action=waitlist-offer', { waitlist_id: id }); }
  /* Every conversation (an admin can see them all through can_see_thread()); hidden messages included for admins */
  function adminThreads() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('message_threads').select('id, kind, cohort_id, last_message_at, created_at, cohorts(language, level, tier, teacher_profiles(full_name)), student_profiles(full_name), teacher_profiles(full_name)')
      .order('last_message_at', { ascending: false, nullsFirst: false }).limit(2000).then(rows);
  }
  function adminThreadMessages(threadId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('messages').select('id, sender_role, sender_name, body, created_at, hidden_at').eq('thread_id', threadId).order('created_at', { ascending: false }).limit(500)
      .then(function (r) { return rows(r).reverse(); });
  }
  /* Admin pages, part 4: payouts, AI spend, reviews, app settings, automatic jobs. Everything here goes through the
     row rules (is_admin()) except AI spend, which /api/ai?action=usage reads on the server after checking the admin. */
  function adminPayouts() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    var since = new Date(Date.now() - 400 * DAY).toISOString();
    return Promise.all([
      c.from('teacher_profiles').select('id, full_name, status, hourly_rate').in('status', ['approved', 'suspended']).order('full_name').limit(1000),
      c.from('teacher_payouts').select('id, teacher_id, period_start, period_end, sessions_count, amount_eur, status, paid_at, created_at').order('period_end', { ascending: false }).limit(2000),
      /* Every past class date with its verified outcome (owner, 13 Nov 2026: payouts count verified held classes only) */
      c.from('sessions').select('id, scheduled_at, status, outcome, cohorts!inner(teacher_id)').neq('status', 'cancelled').lt('scheduled_at', new Date().toISOString()).gte('scheduled_at', since).limit(10000),
      c.from('one_on_one_bookings').select('id, teacher_id, scheduled_at').eq('status', 'completed').gte('scheduled_at', since).limit(10000)
    ]).then(function (r) {
      return { teachers: rows(r[0]), payouts: rows(r[1]), classes: rows(r[2]).map(function (s) { return { teacher_id: s.cohorts && s.cohorts.teacher_id, at: s.scheduled_at, outcome: s.outcome || null }; }),
        oto: rows(r[3]).map(function (b) { return { teacher_id: b.teacher_id, at: b.scheduled_at }; }), since: since };
    });
  }
  function adminRecordPayout(row) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_payouts').insert(Object.assign({ status: 'pending' }, row)).select('id').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  /* Only a pending payout can be changed or deleted; a paid one stays as it is */
  function adminPayoutUpdate(id, patch) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_payouts').update(patch).eq('id', id).eq('status', 'pending').select('id').then(function (r) { if (r.error) throw r.error; if (!(r.data || []).length) throw new Error('This payout is no longer pending'); });
  }
  function adminPayoutDelete(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_payouts').delete().eq('id', id).eq('status', 'pending').select('id').then(function (r) { if (r.error) throw r.error; if (!(r.data || []).length) throw new Error('This payout is no longer pending'); });
  }
  /* The two voice calls side by side, for the owner's test of the cheaper call (api/tutor.js ?action=admin-engines, admins only) */
  function adminEngines(days) { return getJson('/api/tutor?action=admin-engines&days=' + encodeURIComponent(days)); }
  function adminAiUsage(days) {
    var c = client();
    return token().then(function (tok) {
      return fetch('/api/ai?action=usage&days=' + encodeURIComponent(days), { headers: { Authorization: 'Bearer ' + (tok || '') } });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || String(r.status)); return j; });
    }).then(function (u) {
      var ids = Object.keys(u.by_user || {}).slice(0, 200);
      if (!ids.length || !c) return { usage: u, people: {} };
      return Promise.all([
        c.from('student_profiles').select('id, user_id, full_name').in('user_id', ids),
        c.from('teacher_profiles').select('id, user_id, full_name').in('user_id', ids)
      ]).then(function (r) {
        var people = {};
        rows(r[0]).forEach(function (p) { people[p.user_id] = { id: p.id, name: p.full_name, role: 'student' }; });
        rows(r[1]).forEach(function (p) { people[p.user_id] = { id: p.id, name: p.full_name, role: 'teacher' }; });
        return { usage: u, people: people };
      });
    });
  }
  function adminAiFailures(days) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('ai_usage').select('action, error, created_at').eq('success', false).gte('created_at', new Date(Date.now() - days * DAY).toISOString()).order('created_at', { ascending: false }).limit(50).then(rows);
  }
  /* App settings: names only for anything that looks secret, so those values never reach the browser */
  var SECRET_KEY = /secret|key|token|password/i;
  function adminSettings() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('app_settings').select('key').order('key').then(rows).then(function (keys) {
      var open = keys.map(function (k) { return k.key; }).filter(function (k) { return !SECRET_KEY.test(k); });
      return (open.length ? c.from('app_settings').select('key, value').in('key', open).then(rows) : Promise.resolve([])).then(function (vals) {
        var v = {}; vals.forEach(function (x) { v[x.key] = x.value; });
        return keys.map(function (k) { return { key: k.key, secret: SECRET_KEY.test(k.key), value: SECRET_KEY.test(k.key) ? null : v[k.key] }; });
      });
    });
  }
  function adminSettingSet(key, value) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('app_settings').update({ value: value }).eq('key', key).select('key').then(function (r) { if (r.error) throw r.error; if (!(r.data || []).length) throw new Error('This setting no longer exists'); });
  }
  function adminReviews() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_reviews').select('id, rating, review_text, created_at, teacher_id, teacher_profiles(full_name), student_profiles(id, full_name)').order('created_at', { ascending: false }).limit(2000).then(rows);
  }
  function adminReviewDelete(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('teacher_reviews').delete().eq('id', id).select('id').then(function (r) { if (r.error) throw r.error; if (!(r.data || []).length) throw new Error('This review was already deleted'); });
  }
  function adminJobs() {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('cron_runs').select('job, ran_at, ok, result').gte('ran_at', new Date(Date.now() - 7 * DAY).toISOString()).order('ran_at', { ascending: false }).limit(3000).then(rows);
  }
  function adminHideMessage(id, hide) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('messages').update({ hidden_at: hide ? new Date().toISOString() : null }).eq('id', id).select('id, hidden_at').single().then(function (r) { if (r.error) throw r.error; return r.data; });
  }

  /* Library (practice_progress rows "lib:<shelf>:<piece>", step 9): the best result of each piece */
  function libraryResults(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return remembered('lib', function () {
      return c.from('practice_progress').select('ex_key, graded_score').eq('student_id', studentId).like('ex_key', 'lib:%').limit(1000).then(rows);
    }, withKept('lib:'));
  }
  /* Mock tests (practice_progress rows "mock:<test>:<paper>", step 8): the score of each finished paper, and one
     paper's answers and marks (user_answer) */
  function mockResults(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('practice_progress').select('ex_key, graded_score, updated_at').eq('student_id', studentId).like('ex_key', 'mock:%').limit(500).then(rows);
  }
  function mockResult(studentId, key) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('practice_progress').select('user_answer').eq('student_id', studentId).eq('ex_key', key).maybeSingle().then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function saveMock(studentId, key, score, answer) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('practice_progress').upsert({
      student_id: studentId, ex_key: key, done: true, graded_score: score == null ? null : Math.round(score),
      user_answer: answer, updated_at: new Date().toISOString()
    }, { onConflict: 'student_id,ex_key' }).then(function (r) { if (r.error) throw r.error; });
  }

  /* Flashcards (vocab_reviews, step 6): the student's cards, new cards (a word already there is kept), a review */
  function cards(studentId) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return remembered('cards', function () {
      return c.from('vocab_reviews').select('id, word, word_key, definition, example, source, box, due_on, correct_count, wrong_count, last_reviewed_at')
        .eq('student_id', studentId).order('due_on', { ascending: true }).limit(3000).then(rows);
    }, function (list) {
      /* Reviews made offline and not sent yet */
      var patches = {};
      pending('vocab_reviews').forEach(function (x) { if (x.op === 'update') patches[x.id] = x.patch; });
      return list.map(function (r) { return patches[r.id] ? Object.assign({}, r, patches[r.id]) : r; });
    });
  }
  function addCards(studentId, list) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.from('vocab_reviews').upsert(list.map(function (r) {
      return { student_id: studentId, word: r.word, word_key: r.word_key, definition: r.definition || null, example: r.example || null };
    }), { onConflict: 'student_id,word_key', ignoreDuplicates: true }).then(function (x) { if (x.error) throw x.error; });
  }
  function updateCard(id, patch) {
    return writeOrKeep({ op: 'update', table: 'vocab_reviews', key: 'card:' + id, id: id, patch: patch });
  }

  /* ---------- Course material and the free limit (docs/APP_PLAN.md) ----------
     The public files in /data hold what a free account may use (scripts/split-material.js). For a learner with a
     plan, an approved teacher or an admin, material('books/English-A1.en.json') gives the complete file from
     /api/material, kept on the device (Cache Storage "alimun-material") so it opens at once and works offline;
     the copy on the device answers first and is refreshed quietly. Free accounts read the public file. When a plan
     ends (setAccess(false)), the complete files are removed from the device. */
  var MAT_CACHE = 'alimun-material';
  var matAccess = null;               /* true, false, or null while not known (the server decides) */
  var matOpen = {};                   /* files with nothing locked: the public file is complete */
  var matMemo = {};
  function hasCaches() { return typeof caches !== 'undefined'; }
  function matKey(rel) { return location.origin + '/material/' + rel; }
  /* In the store app the complete files are files in the app's own storage (js/app/device.js) */
  function devApp() { return window.AlimunDevice && window.AlimunDevice.native ? window.AlimunDevice : null; }
  function keepMat(rel, txt) {
    var dv = devApp();
    if (dv) return dv.put('material/' + rel, txt).catch(function () {});
    if (hasCaches()) return caches.open(MAT_CACHE).then(function (c) { return c.put(matKey(rel), new Response(txt, { headers: { 'Content-Type': 'application/json' } })); }).catch(function () {});
    return Promise.resolve();
  }
  function savedMat(rel) {
    var dv = devApp();
    if (dv) return dv.getText('material/' + rel).then(function (txt) { return txt ? JSON.parse(txt) : null; }).catch(function () { return null; });
    if (!hasCaches()) return Promise.resolve(null);
    return caches.open(MAT_CACHE).then(function (c) { return c.match(matKey(rel)); }).then(function (hit) { return hit ? hit.json() : null; }).catch(function () { return null; });
  }
  function publicJSON(rel) {
    return fetch('/data/' + rel).then(function (r) { if (!r.ok) throw new Error('/data/' + rel + ' ' + r.status); return r.json(); });
  }
  function setAccess(full) {
    var was = matAccess;
    matAccess = full == null ? null : !!full;
    if (matAccess === false && was !== false) {
      matMemo = {};
      if (devApp()) devApp().removeDir('material');
      if (hasCaches()) caches.delete(MAT_CACHE).catch(function () {});
    }
  }
  function fromServer(rel) {
    return token().then(function (tok) {
      if (!tok) return null;
      return fetch('/api/material?path=' + encodeURIComponent(rel), { headers: { Authorization: 'Bearer ' + tok } }).then(function (r) {
        if (r.status === 404) { matOpen[rel] = true; return null; }
        if (r.status === 403 || r.status === 401) { if (r.status === 403) setAccess(false); return null; }
        if (!r.ok) throw new Error('material ' + r.status);
        return r.text().then(function (txt) {
          if (matAccess === null) matAccess = true;
          keepMat(rel, txt);
          return JSON.parse(txt);
        });
      });
    });
  }
  function material(rel, opts) {
    var fresh = opts && opts.fresh;
    if (!fresh && matMemo[rel]) return matMemo[rel];
    var p;
    if (matAccess === false || matOpen[rel] || !client()) p = publicJSON(rel);
    else {
      p = savedMat(rel).then(function (hit) {
        var net = fromServer(rel);
        if (hit && !fresh) { net.catch(function () {}); return hit; }
        return net.then(function (full) { return full || hit || publicJSON(rel); }, function () { return hit || publicJSON(rel); });
      });
    }
    matMemo[rel] = p;
    p.catch(function () { delete matMemo[rel]; });
    return p;
  }
  /* A course's class lessons (owner, 7 Dec 2026): the public /data/classes file keeps only the course order; the
     complete one comes from /api/material for teachers, admins and learners with a plan or a class place
     (api/_lib/material.js, classAccess). Any other answer falls back to the public file. */
  var classMemo = {};
  function classCourse(id) {
    var rel = 'classes/' + id + '.json';
    if (classMemo[id]) return classMemo[id];
    var p = (client() ? token() : Promise.resolve(null)).then(function (tok) {
      if (!tok) return null;
      return fetch('/api/material?path=' + encodeURIComponent(rel), { headers: { Authorization: 'Bearer ' + tok } })
        .then(function (r) { return r.ok ? r.json() : null; }, function () { return null; });
    }).then(function (full) { return full || publicJSON(rel); });
    classMemo[id] = p;
    p.catch(function () { delete classMemo[id]; });
    return p;
  }
  /* Whether the complete file is on the device (for downloads) */
  function materialSaved(rel) {
    if (devApp()) return devApp().size('material/' + rel).then(function (n) { return n != null; });
    if (!hasCaches()) return Promise.resolve(false);
    return caches.open(MAT_CACHE).then(function (c) { return c.match(matKey(rel)); }).then(function (h) { return !!h; }, function () { return false; });
  }

  /* The signed-in user's access token, for /api calls (null when signed out) */
  function token() {
    var c = client();
    if (!c) return Promise.resolve(null);
    return mySession().then(function (x) { return x.data && x.data.session ? x.data.session.access_token : null; });
  }

  function signOut() { var c = client(); return c ? c.auth.signOut() : Promise.resolve(); }

  /* Certificates of completion (js/app/certificates.js; supabase/migrations/202612240900_certificates.sql): a learner's
     certificates (the learner, their teachers and admins may read them), issuing one and withdrawing one (database
     functions that check who is asking). A list that cannot be read is shown as empty. */
  function certificates(studentId) {
    var c = client();
    if (!c || !studentId) return Promise.resolve([]);
    return c.from('certificates').select('id, code, language, level, classes_attended, teacher_name, issued_at, revoked_at, issued_by').eq('student_id', studentId)
      .order('issued_at', { ascending: false }).limit(50).then(function (r) { return r.error ? [] : (r.data || []); }, function () { return []; });
  }
  function issueCertificate(studentId, cohortId, level) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('issue_certificate', { p_student: studentId, p_cohort: cohortId || null, p_level: level }).then(function (r) { if (r.error) throw r.error; return r.data; });
  }
  function revokeCertificate(id) {
    var c = client();
    if (!c) return Promise.reject(new Error('Supabase did not load'));
    return c.rpc('revoke_certificate', { p_id: id }).then(function (r) { if (r.error) throw r.error; return r.data; });
  }

  window.AlimunData = { certificates: certificates, issueCertificate: issueCertificate, revokeCertificate: revokeCertificate, auth: client, quickStart: quickStart, flush: flush, offlineWaiting: function () { return outbox().filter(mine).length; },
    onOutbox: function (fn) { listeners.push(fn); }, tutorPurchase: tutorPurchase, tutorSets: tutorSets, tutorSetAudio: tutorSetAudio, tutorWritingCheck: tutorWritingCheck, saveTutorWriting: saveTutorWriting, lessonOpen: lessonOpen, tutorStatus: tutorStatus, tutorStart: tutorStart, tutorTurn: tutorTurn, tutorVoice: tutorVoice, tutorPronounce: tutorPronounce, tutorLiveStart: tutorLiveStart, tutorLiveTick: tutorLiveTick, tutorLiveBoard: tutorLiveBoard, tutorLiveAnswer: tutorLiveAnswer, tutorLivePron: tutorLivePron, tutorCascadeTurn: tutorCascadeTurn, tutorCascadeStream: tutorCascadeStream, tutorEnd: tutorEnd, tutorFeedback: tutorFeedback, tutorForget: tutorForget, tutorSessions: tutorSessions, tutorSession: tutorSession, tutorMemory: tutorMemory, adminTutorGrant: adminTutorGrant, adminTutorMinutes: adminTutorMinutes, adminTutorMinutesSet: adminTutorMinutesSet, checkout: checkout, pricing: pricing, pricingDisplay: pricingDisplay, adminPricingReport: adminPricingReport, roomsFor: roomsFor, adminRooms: adminRooms, adminRoom: adminRoom, myContracts: myContracts, adminFigures: adminFigures, myEntitlements: myEntitlements, adminSpend: adminSpend, answerContract: answerContract, myAvailability: myAvailability, saveAvailability: saveAvailability, roomMe: roomMe, launchInfo: launchInfo, launchRegister: launchRegister, adminLaunchEmail: adminLaunchEmail, roomInterest: roomInterest, roomAssign: roomAssign, adminProposal: adminProposal, billingPortal: billingPortal, findClasses: findClasses, findClass: findClass, myWaitlist: myWaitlist, joinWaitlist: joinWaitlist, leaveWaitlist: leaveWaitlist, setWaitlistOptIn: setWaitlistOptIn, enroll: enroll, myTeachers: myTeachers, reviewState: reviewState, saveReview: saveReview, viewingAs: function () { return VA; }, load: load, adminOverview: adminOverview, adminConsole: adminConsole, adminClassLog: adminClassLog, adminClassDate: adminClassDate, adminAutomations: adminAutomations, ops: ops, teacherCheckIn: teacherCheckIn, teacherInterview: teacherInterview, teacherInterviewBook: teacherInterviewBook, teacherInterviewJoin: teacherInterviewJoin, teacherTrialJoin: teacherTrialJoin, onboardingState: onboardingState, tourSeen: tourSeen, practiceRoom: practiceRoom, adminOnboarding: adminOnboarding, uploadTourVideo: uploadTourVideo, removeTourVideo: removeTourVideo, trialMine: trialMine, trialAnswer: trialAnswer, trialRate: trialRate, adminStudents: adminStudents, adminTeachers: adminTeachers, adminStudentFile: adminStudentFile, adminTeacherFile: adminTeacherFile, adminSave: adminSave, adminSignups: adminSignups, adminEmails: adminEmails, adminInvite: adminInvite, adminTeacherStatus: adminTeacherStatus, adminEmail: adminEmail, adminPlanEmail: adminPlanEmail, adminClasses: adminClasses, adminClassFile: adminClassFile, adminTeacherSlots: adminTeacherSlots, adminCreateClass: adminCreateClass, adminClassUpdate: adminClassUpdate, adminMoveStudent: adminMoveStudent, adminRemoveStudent: adminRemoveStudent, adminSchedule: adminSchedule, adminSessionUpdate: adminSessionUpdate, adminWaitlist: adminWaitlist, adminWaitlistRemove: adminWaitlistRemove, adminWaitlistOffer: adminWaitlistOffer, adminThreads: adminThreads, adminThreadMessages: adminThreadMessages, adminHideMessage: adminHideMessage, adminPayouts: adminPayouts, adminRecordPayout: adminRecordPayout, adminPayoutUpdate: adminPayoutUpdate, adminPayoutDelete: adminPayoutDelete, adminAiUsage: adminAiUsage, adminEngines: adminEngines, adminAiFailures: adminAiFailures, adminSettings: adminSettings, adminSettingSet: adminSettingSet, adminReviews: adminReviews, adminReviewDelete: adminReviewDelete, adminJobs: adminJobs, teacherToday: teacherToday, teacherClasses: teacherClasses, teacherStudents: teacherStudents, teacherHomework: teacherHomework, teacherSets: teacherSets, teacherPayouts: teacherPayouts, teacherProfile: teacherProfile, saveTeacherProfile: saveTeacherProfile, saveSet: saveSet, deleteSet: deleteSet, sendSet: sendSet, unsendSet: unsendSet, mySets: mySets, createHomework: createHomework, updateHomework: updateHomework, deleteHomework: deleteHomework, markSubmission: markSubmission, draftFeedback: draftFeedback, draftHomework: draftHomework, draftSet: draftSet, teacherStudent: teacherStudent, classItems: classItems, addStudentNote: addStudentNote, deleteStudentNote: deleteStudentNote, saveNotes: saveNotes, publishNotes: publishNotes, otoNote: otoNote, createClass: createClass, addSlot: addSlot, addSlots: addSlots, setSessionLesson: setSessionLesson, saveBoard: saveBoard, saveBoardWork: saveBoardWork, boardOf: boardOf, setBoardShared: setBoardShared, removeSlot: removeSlot, signOut: signOut, bookProgress: bookProgress, saveBook: saveBook, practiceItems: practiceItems, savePracticeItem: savePracticeItem, token: token, material: material, classCourse: classCourse, materialSaved: materialSaved, setAccess: setAccess, hasFullAccess: function () { return matAccess; }, cards: cards, addCards: addCards, updateCard: updateCard, quizScores: quizScores, mockResults: mockResults, libraryResults: libraryResults, classes: classes, homework: homework, completeMaterial: completeMaterial, handIn: handIn, progress: progress, myThreads: myThreads, openThread: openThread, threadMessages: threadMessages, sendMessage: sendMessage, markRead: markRead, userId: userId, classTeachers: classTeachers, settings: settings, rememberUiLang: rememberUiLang, campaignAudience: campaignAudience, campaignTest: campaignTest, campaignPreview: campaignPreview, campaignSend: campaignSend, banners: banners, bannerSave: bannerSave, bannerSwitch: bannerSwitch, campaigns: campaigns, notifications: notifications, markNotificationsRead: markNotificationsRead, track: track, adminActivity: adminActivity, adminActivityOverview: adminActivityOverview, adminEvents: adminEvents, adminMatching: adminMatching, adminSignupSources: adminSignupSources, adminGrowth: adminGrowth, welcomePollDone: welcomePollDone, submitWelcomePoll: submitWelcomePoll, adminWelcomePoll: adminWelcomePoll, adminContactMessages: adminContactMessages, adminSentEmails: adminSentEmails, adminEmailSend: adminEmailSend, adminReceivedEmails: adminReceivedEmails, adminCampaignEmails: adminCampaignEmails, saveConsent: saveConsent, saveProfile: saveProfile, changePassword: changePassword, syncClassWords: syncClassWords, leftClass: leftClass, mockResult: mockResult, saveMock: saveMock, topicLabels: topicLabels, streakFrom: streakFrom, langCode: function (l) { return LANG_CODES[l] || null; } };
})();
