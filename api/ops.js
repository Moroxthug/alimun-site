/**
 * Alimun operations (owner, 13 Nov 2026; docs/OPERATIONS_PLAN.md): verified classes and the automations that run alone.
 *
 *   GET  ?action=cron-class-watch  (Vercel cron, every 5 minutes, Bearer CRON_SECRET)
 *        teacher-late: class dates that started 5 to 20 minutes ago with no teacher or substitute in the Daily room:
 *          the owner, the teacher and the learners are told (email; dashboard note for teacher and learners);
 *        class-outcomes: class dates that ended up to 50 hours ago, read again from Daily until settled.
 *   GET  ?action=cron-digest       (Vercel cron, every morning) the owner's digest of yesterday.
 *   POST ?action=automation-set    (admin) { name, enabled?, dry_run?, daily_cap? }
 *   POST ?action=verify-session    (admin) { session }: reads Daily for one class date now.
 *   POST ?action=digest-now        (admin) the digest of yesterday, to the owner, now (does not count as the morning one).
 *   GET  ?action=cron-clips        (Vercel cron, every minute) proof-clips: five 60-second recordings in each paid class (none in free classes or teacher trials).
 *        cron-class-watch also pairs Daily's recordings with Alimun's (recording-guard reports any other) and, once an
 *        hour, deletes recordings past their date (recording-cleanup).
 *   POST ?action=record-start | record-stop { session }   (admin only: teachers never record; owner, 13 Nov 2026)
 *   POST ?action=recording-link { id }   (admin) a 15-minute link to watch; every viewing is logged
 *   POST ?action=recording-keep { id, keep, note }        (admin) keep past the deletion date, or not
 *   POST ?action=checkin { session }   (the class's teacher or substitute, from 1 hour before to the end)
 *   GET  ?action=checkin-link&s&u&sig  the same, one click from the reminder email (signed link)
 *   cron-clips also sends the teacher reminders 1 hour and 5 minutes before, and tells the owner of a missing check-in,
 *   and the interview reminders (docs/TEACHER_HIRING_PLAN.md)
 *   POST ?action=interview-hours | interview-invite | interview-decide   (admin)
 *   POST ?action=interview-state | interview-book | interview-join      (the waiting teacher; interview-join also admin)
 *   Trial classes (step 2): POST ?action=trial-file | trial-slots | trial-schedule | trial-invite | trial-cancel | trial-decide (admin);
 *   POST ?action=trial-mine | trial-answer | trial-rate (the learner); GET ?action=trial-rate-link (signed, one tap from the email);
 *   cron-class-watch closes trial classes after their end and asks learners to rate them (trial-ratings)
 *   POST ?action=email-send (admin) { to, subject, body, lang?, cc?, contact_message?, user? }: an email to one person, kept in sent_emails
 *   POST ?action=visit  (anyone, no sign-in) the cookieless visit counter: one arrival on alimun.com, counted (api/_lib/visits.js)
 * Every automated action goes through api/_lib/automation.js (switch, dry run, once only, daily cap, log, pause).
 */
const { createClient } = require('@supabase/supabase-js');
const mail = require('./_lib/email.js');
const L = require('./_lib/email-i18n.js');
const AUTO = require('./_lib/automation.js');
const CV = require('./_lib/class-verify.js');
const REC = require('./_lib/recordings.js');
const IV = require('./_lib/interviews.js');
const TR = require('./_lib/trials.js');
const ENT = require('./_lib/entitlements.js');
const { dailyFetch } = require('./_lib/daily.js');
const { recordRun } = require('./_lib/cron-log.js');
const VISITS = require('./_lib/visits.js');
const { isTestAccount } = require('./_lib/test-accounts.js');
const ALERTS = require('./_lib/alerts.js');
const adminPush = require('./_lib/admin-push.js');
const CSP = require('./_lib/csp-report.js');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OWNER = () => process.env.CONTACT_EMAIL || 'bchysf@gmail.com';
const MIN = 60000, HOUR = 3600000, DAY = 86400000;

function sbAdmin() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) : null;
}
function body(req) { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return null; } }
const { cronOk } = require('./_lib/secret-auth.js');
async function adminOf(req, sb) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  const { data, error } = await sb.auth.getUser(h.slice(7));
  if (error || !data || !data.user || !data.user.app_metadata || data.user.app_metadata.role !== 'admin') return null;
  return data.user;
}
/* content is what mail.renderEmail returns ({ html, text }); a plain HTML string also works */
async function send(to, subject, content) {
  if (!to) throw new Error('no address');
  if (!process.env.RESEND_API_KEY) throw new Error('email is not configured');
  const c = typeof content === 'string' ? { html: content } : (content || {});
  if (typeof c.html !== 'string' || !c.html) throw new Error('empty email');
  const ok = await mail.sendEmail({ to, subject, html: c.html, text: c.text });
  if (!ok) throw new Error('the email was not accepted' + (mail.sendEmail.lastError ? ' (' + mail.sendEmail.lastError + ')' : ''));
  return true;
}
function tellOwner(text) {
  return send(OWNER(), 'Alimun automations: needs your attention', mail.renderEmail({ hero: 'update', lang: 'en', preheader: text.slice(0, 90), heading: 'An automation needs you', blocks: [{ p: mail.esc(text) }] }));
}
/* Error alerts (owner, 25 Nov 2026; api/_lib/alerts.js): one email listing what went wrong, and a pop-up on the admin's
   devices that turned pop-ups on (Admin → Help requests). Either one reaching the owner counts as told, so a broken
   email service is still reported by the pop-up. */
async function tellProblems(lines, total) {
  const first = lines[0];
  const head = total === 1 ? `${first.source}: ${first.message}` : `${total} problems on alimun.com`;
  const blocks = lines.map((l) => ({ p: `<strong>${mail.esc(l.source)}</strong>: ${mail.esc(l.message)}<br><span style="color:#6b6b6b">${mail.esc(l.key)}, ${l.times} ${l.times === 1 ? 'time' : 'times'}, last ${mail.esc(new Date(l.last_at).toISOString().slice(0, 16).replace('T', ' '))} UTC</span>` }));
  blocks.push({ p: 'Each problem is told again only if it happens again, at most once an hour.', button: { href: 'https://alimun.com/app/admin#/system', label: 'Open Admin, System' } });
  let emailed = false, pushed = 0;
  try { emailed = await send(OWNER(), 'Alimun: ' + head.slice(0, 120), mail.renderEmail({ hero: 'update', lang: 'en', preheader: head.slice(0, 90), heading: total === 1 ? 'Something went wrong' : `${total} things went wrong`, blocks, signoff: false })); } catch (e) { console.warn('[alerts] email:', e.message); }
  try { pushed = (await adminPush.sendToAdmins(sbAdmin(), { title: total === 1 ? 'Alimun: ' + first.source + ' problem' : `Alimun: ${total} problems`, body: first.message, url: '/app/admin#/system', tag: 'problems' })).sent || 0; } catch (e) { console.warn('[alerts] push:', e.message); }
  return emailed || pushed > 0;
}
const TIERS = { community: 'Community', focused: 'Focused', intensive: 'Intensive', private: '1 on 1', pack: 'Level pack', exam: 'Exam pack', open: 'Open class', help: 'Help class' };
function classLabel(co) { return `${co.language || ''} ${co.level || ''}`.trim(); }
function timeIn(at, tz, lang) {
  try { return new Intl.DateTimeFormat(L.locale(lang || 'en'), { timeZone: tz || 'Europe/Paris', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(new Date(at)); } catch (e) { return new Date(at).toISOString().slice(11, 16) + ' UTC'; }
}

const SESSION_COLS = 'id, cohort_id, scheduled_at, status, room_session_id, outcome, verified_at, minutes_late, learners_present, teacher_seconds, teacher_checked_in_at, cohorts(id, language, level, tier, product_key, teacher_id, substitute_teacher_id, class_minutes, timezone)';

/* ---------- Teacher late ---------- */
/* The learners of a class date: enrolled in the class, holding a place in the room, or booked into that one date
   (the free first class is an entitlement on the date itself) */
async function learnersOf(sb, cohortId, sessionId) {
  const [{ data: en }, { data: ents }, { data: one }] = await Promise.all([
    sb.from('enrollments').select('student_profiles(user_id, full_name, ui_lang)').eq('cohort_id', cohortId).eq('status', 'active').limit(60),
    sb.from('entitlements').select('user_id').eq('cohort_id', cohortId).in('status', ['active', 'pending_room']).limit(60),
    sessionId ? sb.from('entitlements').select('user_id').eq('session_id', sessionId).eq('status', 'active').limit(60) : Promise.resolve({ data: [] }),
  ]);
  const ents2 = (ents || []).concat(one || []);
  const out = {};
  (en || []).forEach((e) => { const s = e.student_profiles; if (s && s.user_id) out[s.user_id] = { user_id: s.user_id, name: s.full_name, lang: s.ui_lang || 'en' }; });
  const more = ents2.map((e) => e.user_id).filter((id, i, all) => id && !out[id] && all.indexOf(id) === i);
  if (more.length) {
    const { data: sp } = await sb.from('student_profiles').select('user_id, full_name, ui_lang').in('user_id', more);
    (sp || []).forEach((s) => { out[s.user_id] = { user_id: s.user_id, name: s.full_name, lang: s.ui_lang || 'en' }; });
  }
  return Object.keys(out).map((k) => out[k]);
}
async function emailOf(sb, userId) { const { data } = await sb.auth.admin.getUserById(userId); return data && data.user && data.user.email; }

/* A class date is real unless it is one of the owner's tests: taught by one of the owner's test personas (not the
   owner's own admin account) with no real learner in it (owner, 13 Nov 2026: "it should be counted as real class as
   far as i am teaching it"). Returns { real, teacher: { id, user_id, full_name, ui_lang, email }, learners }. */
async function classIs(sb, s) {
  const co = s.cohorts || {};
  const { data: tp } = co.teacher_id ? await sb.from('teacher_profiles').select('id, user_id, full_name, ui_lang').eq('id', co.teacher_id).maybeSingle() : { data: null };
  let email = '', meta = {};
  if (tp && tp.user_id) { const { data } = await sb.auth.admin.getUserById(tp.user_id); email = (data && data.user && data.user.email) || ''; meta = (data && data.user && data.user.app_metadata) || {}; }
  const learners = await learnersOf(sb, s.cohort_id, s.id);
  const teacher = tp ? Object.assign({}, tp, { email }) : null;
  const testTeacher = !!tp && isTestAccount({ email, name: tp.full_name, app_metadata: meta }) && meta.role !== 'admin';
  const realLearners = [];
  for (const l of learners) { if (!isTestAccount({ email: await emailOf(sb, l.user_id), name: l.name })) realLearners.push(l); }
  return { real: !!tp && (!testTeacher || realLearners.length > 0), teacher, learners };
}

async function lateCheck(sb, now, auto) {
  const out = { checked: 0, late: 0, results: {} };
  if (!auto || !auto.enabled) return out;
  const { data: list, error } = await sb.from('sessions').select(SESSION_COLS).neq('status', 'cancelled')
    .gte('scheduled_at', new Date(now - 20 * MIN).toISOString()).lte('scheduled_at', new Date(now - 5 * MIN).toISOString()).limit(30);
  if (error) throw new Error('late sessions: ' + error.message);
  for (const s of list || []) {
    const co = s.cohorts || {};
    if (!co.teacher_id) continue;
    out.checked++;
    /* The owner's tests (a test persona teaching, no real learner) are verified, never alerted */
    const kind = await classIs(sb, s);
    if (!kind.real) continue;
    const teacherIds = await CV.teachersOf(sb, co);
    const here = await CV.presentNow(CV.roomName(s));
    if (here.some((id) => teacherIds.includes(id))) continue;
    out.late++;
    const label = classLabel(co), whenLocal = (lang) => timeIn(s.scheduled_at, co.timezone, lang);
    const learners = kind.learners;
    const { data: tp } = await sb.from('teacher_profiles').select('user_id, full_name, ui_lang').eq('id', co.teacher_id).maybeSingle();
    const tag = (who) => ({ key: `late:${s.id}:${who}`, sessionId: s.id });
    /* The owner */
    out.results['owner'] = await AUTO.act(sb, auto, Object.assign(tag('owner'), { action: 'email the owner', target: OWNER(), detail: { class: label, teacher: tp && tp.full_name, in_room: here.length } }), async () => {
      await send(OWNER(), `Teacher not in the room: ${label} at ${timeIn(s.scheduled_at, 'Europe/Paris')}`, mail.renderEmail({ hero: 'class', lang: 'en', preheader: `${tp ? tp.full_name : 'The teacher'} is not in the room yet.`,
        heading: 'A teacher is late', blocks: [{ p: mail.esc(`${label} was due to start at ${timeIn(s.scheduled_at, 'Europe/Paris')}. ${tp ? tp.full_name : 'The teacher'} is not in the room 5 minutes later; ${here.length} ${here.length === 1 ? 'person is' : 'people are'} in it now. The teacher and ${learners.length} learners have been told.`) },
          { button: { label: 'See the class log', href: `${mail.SITE}/app/admin#/classlog/${s.id}` } }] }));
    }, tellOwner);
    /* The teacher */
    if (tp && tp.user_id) {
      const lang = tp.ui_lang || 'en', vars = { class: label, time: whenLocal(lang) };
      out.results['teacher'] = await AUTO.act(sb, auto, Object.assign(tag('teacher'), { action: 'email and note to the teacher', target: tp.full_name }), async () => {
        await send(await emailOf(sb, tp.user_id), L.say(lang, 'class_late.subject_t', vars), mail.renderEmail({ hero: 'class', lang, preheader: L.say(lang, 'class_late.heading_t', vars), heading: L.say(lang, 'class_late.heading_t', vars),
          blocks: [{ p: L.hello(lang, tp.full_name) }, { p: L.html(lang, 'class_late.body_t', vars) }, { button: { label: L.say(lang, 'class_late.button_t'), href: `${mail.SITE}/app/teach#/classes` } }] }));
        await sb.from('notifications').insert({ user_id: tp.user_id, kind: 'service', title: L.say(lang, 'class_late.heading_t', vars), body: L.say(lang, 'class_late.body_t', vars), link: '/app/teach#/classes' });
      }, tellOwner);
    }
    /* The learners */
    for (const l of learners) {
      const lang = l.lang, vars = { class: label, time: whenLocal(lang) };
      await AUTO.act(sb, auto, Object.assign(tag('learner:' + l.user_id), { action: 'email and note to a learner', target: l.name }), async () => {
        await send(await emailOf(sb, l.user_id), L.say(lang, 'class_late.subject_l', vars), mail.renderEmail({ hero: 'class', lang, preheader: L.say(lang, 'class_late.heading_l', vars), heading: L.say(lang, 'class_late.heading_l', vars),
          blocks: [{ p: L.hello(lang, l.name) }, { p: L.html(lang, 'class_late.body_l', vars) }, { button: { label: L.say(lang, 'class_late.button_l'), href: `${mail.SITE}/app#/classes` } }] }));
        await sb.from('notifications').insert({ user_id: l.user_id, kind: 'service', title: L.say(lang, 'class_late.heading_l', vars), body: L.say(lang, 'class_late.body_l', vars), link: '/app#/classes' });
      }, tellOwner);
    }
  }
  return out;
}

/* ---------- Class outcomes ---------- */
async function outcomes(sb, now, auto) {
  const out = { verified: 0, changed: 0, failed: 0 };
  if (!auto || !auto.enabled) return out;
  /* Ended (at least 20 minutes after a 60-minute class) up to 50 hours ago; each read again at most every 25 minutes
     until a day after the class, so late records from Daily still count */
  const { data: list, error } = await sb.from('sessions').select(SESSION_COLS).neq('status', 'cancelled')
    .gte('scheduled_at', new Date(now - 50 * HOUR).toISOString()).lte('scheduled_at', new Date(now - 80 * MIN).toISOString()).order('scheduled_at', { ascending: false }).limit(40);
  if (error) throw new Error('outcome sessions: ' + error.message);
  for (const s of list || []) {
    const seen = s.verified_at ? new Date(s.verified_at).getTime() : 0;
    if (s.outcome && seen > new Date(s.scheduled_at).getTime() + 26 * HOUR) continue;
    if (seen && now - seen < 25 * MIN) continue;
    let v = null;
    try { v = await CV.verifySession(sb, s, now); out.verified++; }
    catch (e) {
      out.failed++;
      /* Failures count towards the automation's pause, through the same guard as every other action */
      await AUTO.act(sb, auto, { key: `verify-failed:${s.id}`, action: 'read Daily', sessionId: s.id, target: classLabel(s.cohorts || {}) }, async () => { throw e; }, tellOwner);
      if (!auto.enabled) break;
      continue;
    }
    /* Only a new or changed outcome is a line in the log */
    if (v.outcome && v.outcome !== s.outcome) {
      out.changed++;
      await AUTO.act(sb, auto, { key: `outcome:${s.id}:${v.outcome}`, action: s.outcome ? 'changed the outcome' : 'set the outcome', sessionId: s.id, target: classLabel(s.cohorts || {}),
        detail: { outcome: v.outcome, was: s.outcome || null, learners: v.learnersPresent, minutes_late: v.minutesLate, teacher_minutes: Math.round(v.teacherSeconds / 60), meetings: v.meetings } }, async () => ({}), tellOwner);
    }
  }
  return out;
}



/* ---------- Check-in and teacher reminders (owner, 13 Nov 2026) ----------
   Teachers check in at least 5 minutes before a class: from their dashboard, from the link in the reminder emails, or
   by entering the classroom. Reminders 1 hour and 5 minutes before; 5 minutes before with no check-in, the owner is
   told (checkin-missing); 5 minutes after the start with no teacher in the room, teacher-late tells everyone. */
const CHECKIN_FROM_MIN = 60;
function checkinUrl(sessionId, userId) {
  const sig = mail.linkSig(`checkin:${sessionId}:${userId}`);
  return sig ? `${mail.SITE}/api/ops?action=checkin-link&s=${sessionId}&u=${userId}&sig=${sig}` : `${mail.SITE}/app/teach#/`;
}
async function checkIn(sb, s, via) {
  if (s.teacher_checked_in_at) return s.teacher_checked_in_at;
  const at = new Date().toISOString();
  const { error } = await sb.from('sessions').update({ teacher_checked_in_at: at, teacher_checkin_via: via }).eq('id', s.id).is('teacher_checked_in_at', null);
  if (error) throw new Error('check-in: ' + error.message);
  return at;
}
/** May this account check in for this class date now? The class's teacher or substitute, from an hour before to its end */
async function mayCheckIn(sb, s, userId) {
  const co = s.cohorts || {}, start = new Date(s.scheduled_at).getTime(), end = start + (co.class_minutes || 60) * MIN, now = Date.now();
  if (s.status === 'cancelled') return 'cancelled';
  if (now < start - CHECKIN_FROM_MIN * MIN) return 'too_early';
  if (now > end) return 'over';
  const ids = await CV.teachersOf(sb, co);
  return ids.includes(userId) ? 'ok' : 'not_teacher';
}

async function teacherReminders(sb, now) {
  const out = { reminded: 0, missing: 0 };
  const rem = await AUTO.load(sb, 'teacher-reminders'), miss = await AUTO.load(sb, 'checkin-missing');
  if (!(rem && rem.enabled) && !(miss && miss.enabled)) return out;
  const { data: list, error } = await sb.from('sessions').select(SESSION_COLS).neq('status', 'cancelled')
    .gte('scheduled_at', new Date(now + 2 * MIN).toISOString()).lte('scheduled_at', new Date(now + 62 * MIN).toISOString()).limit(40);
  if (error) throw new Error('reminder sessions: ' + error.message);
  for (const s of list || []) {
    const co = s.cohorts || {}, start = new Date(s.scheduled_at).getTime(), left = (start - now) / MIN;
    const which = left >= 54 ? '60' : left <= 5.2 ? '5' : null;
    if (!which) continue;
    const kind = await classIs(sb, s);
    if (!kind.real || !kind.teacher) continue;
    const tp = kind.teacher, lang = tp.ui_lang || 'en', label = classLabel(co), vars = { class: label, time: timeIn(s.scheduled_at, co.timezone, lang) };
    const checked = !!s.teacher_checked_in_at;
    let here = [];
    if (which === '5') { try { here = await CV.presentNow(CV.roomName(s)); } catch (e) { here = []; } }
    const inRoom = here.includes(tp.user_id);
    /* The teacher */
    const r = await AUTO.act(sb, rem, { key: `remind${which}:${s.id}`, action: which === '60' ? 'remind the teacher, 1 hour before' : 'remind the teacher, 5 minutes before', sessionId: s.id, target: tp.full_name, detail: { checked_in: checked } }, async () => {
      const k = which === '60' ? { subject: 'subject_60', heading: 'heading_60', body: 'body_60' } : { subject: 'subject_5', heading: 'heading_5', body: checked || inRoom ? 'body_5_ok' : 'body_5_missing' };
      const buttons = checked || inRoom ? [{ label: L.say(lang, 'class_remind.button_room'), href: `${mail.SITE}/app/teach#/classes/live/${s.id}` }]
        : [{ label: L.say(lang, 'class_remind.button_checkin'), href: checkinUrl(s.id, tp.user_id) }, { label: L.say(lang, 'class_remind.button_room'), href: `${mail.SITE}/app/teach#/classes/live/${s.id}` }];
      await send(tp.email, L.say(lang, 'class_remind.' + k.subject, vars), mail.renderEmail({ hero: 'class', lang, preheader: L.say(lang, 'class_remind.' + k.heading, vars), heading: L.say(lang, 'class_remind.' + k.heading, vars),
        blocks: [{ p: L.hello(lang, tp.full_name) }, { p: L.html(lang, 'class_remind.' + k.body, vars) }, { buttons }] }));
      await sb.from('notifications').insert({ user_id: tp.user_id, kind: 'service', title: L.say(lang, 'class_remind.' + k.heading, vars), body: L.say(lang, 'class_remind.' + k.body, vars), link: '/app/teach#/' });
    }, tellOwner);
    if (r === 'done') out.reminded++;
    /* The owner, when the teacher has neither checked in nor joined 5 minutes before */
    if (which === '5' && !checked && !inRoom) {
      out.missing++;
      await AUTO.act(sb, miss, { key: `missing:${s.id}`, action: 'tell the owner: no check-in 5 minutes before', sessionId: s.id, target: tp.full_name, detail: { class: label } }, async () => {
        await send(OWNER(), `No check-in yet: ${label} at ${timeIn(s.scheduled_at, 'Europe/Paris')}`, mail.renderEmail({ hero: 'class', lang: 'en', preheader: `${tp.full_name} has not checked in.`,
          heading: 'A teacher has not checked in', blocks: [{ p: mail.esc(`${label} starts at ${timeIn(s.scheduled_at, 'Europe/Paris')} (${timeIn(s.scheduled_at, 'America/Vancouver')}). ${tp.full_name} has not checked in and is not in the room. ${kind.learners.length} learners are booked. If the teacher is still not in the room 5 minutes after the start, the teacher and the learners are told.`) },
            { button: { label: 'See the class date', href: `${mail.SITE}/app/admin#/classlog/${s.id}` } }] }));
      }, tellOwner);
    }
  }
  return out;
}


/* ---------- Teacher interviews (docs/TEACHER_HIRING_PLAN.md, step 1) ----------
   The owner invites a waiting teacher; the teacher picks a time from the owner's weekly interview hours and joins a
   private, unrecorded video room for the two of them; reminders 1 hour and 5 minutes before; the owner pre-approves
   (next: a 30-minute trial class) or rejects. */
async function userOf(req, sb) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  const { data } = await sb.auth.getUser(h.slice(7));
  return (data && data.user) || null;
}
async function hoursOf(sb) {
  const { data } = await sb.from('app_settings').select('value').eq('key', 'interview_hours').maybeSingle();
  try { return IV.cleanHours(JSON.parse((data && data.value) || '{}')); } catch (e) { return null; }
}
/** The owner's busy times in the next 15 days: other booked interviews and the classes the owner teaches */
async function ownerBusy(sb, exceptInterview) {
  const now = Date.now(), until = new Date(now + 15 * DAY).toISOString(), busy = [];
  const { data: iv } = await sb.from('teacher_interviews').select('id, scheduled_at, minutes').eq('status', 'booked').gte('scheduled_at', new Date(now - 2 * HOUR).toISOString()).lte('scheduled_at', until);
  (iv || []).forEach((x) => { if (x.id !== exceptInterview) { const a = new Date(x.scheduled_at).getTime(); busy.push([a - 15 * MIN, a + (x.minutes + 15) * MIN]); } });
  const { data: tps } = await sb.from('teacher_profiles').select('id, user_id').eq('status', 'approved').limit(200);
  const mine = [];
  for (const t of tps || []) { const { data } = await sb.auth.admin.getUserById(t.user_id); if (data && data.user && data.user.app_metadata && data.user.app_metadata.role === 'admin') mine.push(t.id); }
  if (mine.length) {
    const { data: ss } = await sb.from('sessions').select('scheduled_at, cohorts!inner(teacher_id, class_minutes)').neq('status', 'cancelled').in('cohorts.teacher_id', mine)
      .gte('scheduled_at', new Date(now - 2 * HOUR).toISOString()).lte('scheduled_at', until);
    (ss || []).forEach((x) => { const a = new Date(x.scheduled_at).getTime(); busy.push([a - 30 * MIN, a + (((x.cohorts || {}).class_minutes || 60) + 15) * MIN]); });
  }
  return busy;
}
function ivTime(at, tz, lang) {
  try { return new Intl.DateTimeFormat(L.locale(lang || 'en'), { timeZone: IV.validZone(tz) ? tz : 'UTC', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(new Date(at)); }
  catch (e) { return new Date(at).toISOString(); }
}
function ivEmail(lang, heading, body, vars, button, name) {
  return mail.renderEmail({ hero: 'welcome', lang, preheader: heading, heading, blocks: [{ p: L.hello(lang, name) }, { p: L.html(lang, body, vars) }].concat(button ? [{ button }] : []) });
}
async function interviewRoom(iv, user, isAdmin, name) {
  const room = 'alimun-iv-' + iv.id, start = new Date(iv.scheduled_at).getTime(), exp = Math.floor((start + (iv.minutes + 60) * MIN) / 1000);
  /* Private, for the two of them; recording is not allowed in this room (owner, 13 Nov 2026: interviews not recorded) */
  const properties = { exp, eject_at_room_exp: true, enable_chat: true, enable_screenshare: true, enable_knocking: false, start_video_off: false, enable_emoji_reactions: false };
  let r = await dailyFetch(`/rooms/${room}`, { method: 'POST', body: JSON.stringify({ properties }) });
  if (!r.ok) r = await dailyFetch('/rooms', { method: 'POST', body: JSON.stringify({ name: room, privacy: 'private', properties }) });
  if (!r.ok || !r.body || !r.body.url) throw new Error('the video room could not be opened');
  const tok = await dailyFetch('/meeting-tokens', { method: 'POST', body: JSON.stringify({ properties: { room_name: room, user_name: String(name || '').slice(0, 60), user_id: user.id, is_owner: !!isAdmin, enable_recording_ui: false, exp } }) });
  if (!tok.ok || !tok.body || !tok.body.token) throw new Error('the video pass could not be made');
  return { url: r.body.url, token: tok.body.token };
}

async function interviewReminders(sb, now) {
  const out = { reminded: 0 };
  const auto = await AUTO.load(sb, 'interview-reminders');
  if (!auto || !auto.enabled) return out;
  const { data: list } = await sb.from('teacher_interviews').select('id, teacher_id, scheduled_at, minutes, teacher_tz, teacher_profiles(user_id, full_name, ui_lang)').eq('status', 'booked')
    .gte('scheduled_at', new Date(now + 2 * MIN).toISOString()).lte('scheduled_at', new Date(now + 62 * MIN).toISOString());
  for (const iv of list || []) {
    const left = (new Date(iv.scheduled_at).getTime() - now) / MIN, which = left >= 54 ? '60' : left <= 5.2 ? '5' : null;
    if (!which) continue;
    const tp = iv.teacher_profiles || {}, lang = tp.ui_lang || 'en', vars = { time: ivTime(iv.scheduled_at, iv.teacher_tz, lang) };
    const r = await AUTO.act(sb, auto, { key: `iv${which}:${iv.id}`, action: `remind the teacher and you, ${which === '60' ? '1 hour' : '5 minutes'} before an interview`, target: tp.full_name }, async () => {
      await send(await emailOf(sb, tp.user_id), L.say(lang, `interview.remind_subject_${which}`, vars), ivEmail(lang, L.say(lang, `interview.remind_subject_${which}`, vars), `interview.remind_body_${which}`, vars,
        { label: L.say(lang, 'interview.join_button'), href: `${mail.SITE}/app/teach#/` }, tp.full_name));
      await sb.from('notifications').insert({ user_id: tp.user_id, kind: 'service', title: L.say(lang, `interview.remind_subject_${which}`, vars), body: L.say(lang, `interview.remind_body_${which}`, vars), link: '/app/teach#/' });
      await send(OWNER(), `Interview with ${tp.full_name} at ${ivTime(iv.scheduled_at, 'America/Vancouver', 'en')}`, mail.renderEmail({ hero: 'welcome', lang: 'en', preheader: `In ${which === '60' ? 'an hour' : '5 minutes'}.`,
        heading: `Interview with ${tp.full_name}`, blocks: [{ p: mail.esc(`${ivTime(iv.scheduled_at, 'America/Vancouver', 'en')} (${ivTime(iv.scheduled_at, 'Europe/Paris', 'en')}). Join from the teacher's file.`) },
          { button: { label: 'Open their file', href: `${mail.SITE}/app/admin#/teachers/${iv.teacher_id}` } }] }));
    }, tellOwner);
    if (r === 'done') out.reminded++;
  }
  return out;
}

async function interviewAction(action, req, res, sb) {
  const user = await userOf(req, sb);
  if (!user) return res.status(401).json({ error: 'sign in' });
  const isAdmin = !!(user.app_metadata && user.app_metadata.role === 'admin');
  const b = body(req) || {};
  /* ----- The owner ----- */
  if (action === 'interview-hours') {
    if (!isAdmin) return res.status(403).json({ error: 'admins only' });
    if (req.method === 'POST' && b.hours) {
      const h = IV.cleanHours(b.hours);
      if (!h) return res.status(400).json({ error: 'Check the time zone and the times.' });
      const { error } = await sb.from('app_settings').upsert({ key: 'interview_hours', value: JSON.stringify(h) }, { onConflict: 'key' });
      if (error) throw new Error(error.message);
    }
    const h = await hoursOf(sb);
    return res.status(200).json({ hours: h, next: h ? IV.freeSlots({ hours: h, busy: await ownerBusy(sb) }).slice(0, 6) : [] });
  }
  if (action === 'interview-invite') {
    if (!isAdmin) return res.status(403).json({ error: 'admins only' });
    if (!UUID.test(String(b.teacher || ''))) return res.status(400).json({ error: 'bad teacher' });
    const { data: tp } = await sb.from('teacher_profiles').select('id, user_id, full_name, ui_lang, status, hiring_stage').eq('id', b.teacher).maybeSingle();
    if (!tp) return res.status(404).json({ error: 'no such teacher' });
    if (tp.status !== 'pending') return res.status(409).json({ error: 'Only a teacher waiting for review can be invited.' });
    /* Refuse when the teacher would find nothing to choose: no day has hours, or every time in the next 14 days is taken.
       (hoursOf returns an object even with no days, so testing it alone let invites go out with no times to book.) */
    const hours = await hoursOf(sb);
    if (!IV.hasHours(hours)) return res.status(409).json({ error: 'Set your interview hours first: no day has hours yet, so they would see no times to choose.' });
    if (!IV.freeSlots({ hours, busy: await ownerBusy(sb) }).length) return res.status(409).json({ error: 'You have no free interview time in the next 14 days. Add hours first.' });
    const lang = tp.ui_lang || 'en';
    await send(await emailOf(sb, tp.user_id), L.say(lang, 'interview.invite_subject'), ivEmail(lang, L.say(lang, 'interview.invite_heading'), 'interview.invite_body', {},
      { label: L.say(lang, 'interview.invite_button'), href: `${mail.SITE}/app/teach#/` }, tp.full_name));
    /* Mark the stage only once the email is accepted, so a failed send can simply be retried */
    await sb.from('teacher_profiles').update({ hiring_stage: 'interview_invited' }).eq('id', tp.id);
    await sb.from('notifications').insert({ user_id: tp.user_id, kind: 'service', title: L.say(lang, 'interview.invite_heading'), body: L.say(lang, 'interview.invite_body'), link: '/app/teach#/' });
    await sb.from('automation_log').insert({ automation: 'interview-reminders', key: 'invite:' + tp.id + ':' + Date.now(), action: 'an admin invited a teacher to an interview', target: tp.full_name, detail: { by: user.email }, ok: true });
    return res.status(200).json({ ok: true });
  }
  if (action === 'interview-decide') {
    if (!isAdmin) return res.status(403).json({ error: 'admins only' });
    const result = b.result;
    if (!UUID.test(String(b.teacher || '')) || !['pre_approved', 'rejected', 'no_show'].includes(result)) return res.status(400).json({ error: 'bad request' });
    const { data: tp } = await sb.from('teacher_profiles').select('id, user_id, full_name, ui_lang, status').eq('id', b.teacher).maybeSingle();
    if (!tp) return res.status(404).json({ error: 'no such teacher' });
    const note = typeof b.note === 'string' ? b.note.slice(0, 2000) : null;
    const { data: iv } = await sb.from('teacher_interviews').select('id').eq('teacher_id', tp.id).in('status', ['booked', 'done']).order('scheduled_at', { ascending: false }).limit(1).maybeSingle();
    const lang = tp.ui_lang || 'en', email = await emailOf(sb, tp.user_id);
    if (result === 'no_show') {
      if (iv) await sb.from('teacher_interviews').update({ status: 'no_show', note, decided_at: new Date().toISOString(), decided_by: user.id, updated_at: new Date().toISOString() }).eq('id', iv.id);
      await sb.from('teacher_profiles').update({ hiring_stage: 'interview_invited' }).eq('id', tp.id);
      return res.status(200).json({ ok: true });
    }
    if (iv) await sb.from('teacher_interviews').update({ status: 'done', result, note, decided_at: new Date().toISOString(), decided_by: user.id, updated_at: new Date().toISOString() }).eq('id', iv.id);
    if (result === 'pre_approved') {
      await sb.from('teacher_profiles').update({ hiring_stage: 'pre_approved' }).eq('id', tp.id);
      if (b.notify !== false) await send(email, L.say(lang, 'interview.passed_subject'), ivEmail(lang, L.say(lang, 'interview.passed_heading'), 'interview.passed_body', {}, null, tp.full_name));
    } else {
      await sb.from('teacher_profiles').update({ status: 'suspended', hiring_stage: 'rejected' }).eq('id', tp.id);
      if (b.notify !== false) await send(email, L.say(lang, 'rejected.subject'), mail.renderEmail({ hero: 'update', lang, preheader: L.say(lang, 'rejected.preheader'), heading: L.say(lang, 'rejected.heading'),
        blocks: [{ p: L.hello(lang, tp.full_name) }, { p: L.html(lang, 'rejected.body') }, { p: L.html(lang, 'rejected.body2') }], footer: L.html(lang, 'rejected.footer', { email: mail.esc(email || '') }) }));
    }
    return res.status(200).json({ ok: true });
  }
  /* ----- The teacher (or the owner joining) ----- */
  const { data: me } = await sb.from('teacher_profiles').select('id, user_id, full_name, ui_lang, status, hiring_stage').eq('user_id', user.id).maybeSingle();
  if (action === 'interview-join' && isAdmin && UUID.test(String(b.interview || ''))) {
    const { data: iv } = await sb.from('teacher_interviews').select('*').eq('id', b.interview).maybeSingle();
    if (!iv) return res.status(404).json({ error: 'no such interview' });
    return res.status(200).json(await interviewRoom(iv, user, true, 'Alimun'));
  }
  if (!me) return res.status(403).json({ error: 'teachers only' });
  const { data: mine } = await sb.from('teacher_interviews').select('*').eq('teacher_id', me.id).eq('status', 'booked').maybeSingle();
  if (action === 'interview-state') {
    const open = me.status === 'pending' && ['interview_invited', 'interview_booked'].includes(me.hiring_stage);
    const h = open ? await hoursOf(sb) : null;
    let trial = null;
    if (['trial_scheduled', 'trial_done'].includes(me.hiring_stage)) {
      const { data: tr } = await sb.from('teacher_trials').select('id, session_id, language, level, scheduled_at, minutes, status').eq('teacher_id', me.id).in('status', ['scheduled', 'done']).order('scheduled_at', { ascending: false }).limit(1).maybeSingle();
      if (tr) {
        const [{ data: s }, { count }] = await Promise.all([sb.from('sessions').select('teacher_checked_in_at').eq('id', tr.session_id).maybeSingle(),
          sb.from('trial_invites').select('id', { count: 'exact', head: true }).eq('trial_id', tr.id).eq('status', 'accepted')]);
        trial = Object.assign({}, tr, { checked_in_at: (s && s.teacher_checked_in_at) || null, learners: count || 0, places: TR.MAX_PLACES });
      }
    }
    return res.status(200).json({ stage: me.hiring_stage, interview: mine || null, trial, minutes: h ? h.minutes : 30,
      slots: open && h ? IV.freeSlots({ hours: h, busy: await ownerBusy(sb, mine && mine.id) }) : [] });
  }
  if (action === 'interview-book') {
    if (me.status !== 'pending' || !['interview_invited', 'interview_booked'].includes(me.hiring_stage)) return res.status(409).json({ error: 'not_invited' });
    const at = new Date(String(b.at || ''));
    const h = await hoursOf(sb);
    if (!h || !at || isNaN(at.getTime())) return res.status(400).json({ error: 'bad_time' });
    if (mine && new Date(mine.scheduled_at).getTime() - Date.now() < IV.LEAD_HOURS * HOUR) return res.status(409).json({ error: 'too_late_to_change' });
    const free = IV.freeSlots({ hours: h, busy: await ownerBusy(sb, mine && mine.id) });
    if (!free.includes(at.toISOString())) return res.status(409).json({ error: 'taken' });
    const tz = IV.validZone(b.tz) ? b.tz : null;
    if (mine) await sb.from('teacher_interviews').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', mine.id);
    const { data: iv, error } = await sb.from('teacher_interviews').insert({ teacher_id: me.id, scheduled_at: at.toISOString(), minutes: h.minutes, teacher_tz: tz }).select('*').single();
    if (error) { if (mine) await sb.from('teacher_interviews').update({ status: 'booked' }).eq('id', mine.id); return res.status(409).json({ error: error.code === '23505' ? 'taken' : 'not_saved' }); }
    await sb.from('teacher_profiles').update({ hiring_stage: 'interview_booked' }).eq('id', me.id);
    const lang = me.ui_lang || 'en', vars = { time: ivTime(iv.scheduled_at, tz, lang) };
    await send(user.email, L.say(lang, 'interview.booked_subject', vars), ivEmail(lang, L.say(lang, 'interview.invite_heading'), 'interview.booked_body', vars, { label: L.say(lang, 'interview.dash_button'), href: `${mail.SITE}/app/teach#/` }, me.full_name)).catch(() => {});
    await send(OWNER(), `${mine ? 'Interview moved' : 'Interview booked'}: ${me.full_name}, ${ivTime(iv.scheduled_at, 'America/Vancouver', 'en')}`, mail.renderEmail({ hero: 'welcome', lang: 'en', preheader: ivTime(iv.scheduled_at, 'America/Vancouver', 'en'),
      heading: `Interview with ${me.full_name}`, blocks: [{ p: mail.esc(`${ivTime(iv.scheduled_at, 'America/Vancouver', 'en')} (${ivTime(iv.scheduled_at, 'Europe/Paris', 'en')}; theirs: ${ivTime(iv.scheduled_at, tz, 'en')}).`) },
        { button: { label: 'Open their file', href: `${mail.SITE}/app/admin#/teachers/${me.id}` } }] })).catch(() => {});
    return res.status(200).json({ interview: iv });
  }
  if (action === 'interview-join') {
    if (!mine) return res.status(404).json({ error: 'no_interview' });
    const start = new Date(mine.scheduled_at).getTime();
    if (Date.now() < start - 10 * MIN) return res.status(409).json({ error: 'too_early' });
    if (Date.now() > start + (mine.minutes + 30) * MIN) return res.status(409).json({ error: 'over' });
    if (!mine.teacher_checked_in_at) await sb.from('teacher_interviews').update({ teacher_checked_in_at: new Date().toISOString() }).eq('id', mine.id);
    return res.status(200).json(await interviewRoom(mine, user, false, me.full_name));
  }
  return res.status(400).json({ error: 'unknown action' });
}

/* ---------- Trial classes (docs/TEACHER_HIRING_PLAN.md, step 2) ----------
   A pre-approved teacher gives a free 30-minute taster to real learners: the admin picks a time from the teacher's
   availability (48 hours to 21 days ahead), a one-date class is made (a closed cohort with one 30-minute session, like
   the launch class's free first class), the admin invites learners chosen from Matching (trial-invites, an automation
   that starts in dry run), learners take a free place (an entitlement on the date and a place in the class), the usual
   check-in, reminders, verification and admin-only recording apply; after the class learners rate it with one tap
   (trial-ratings) and the admin approves or rejects from the scorecard. */
const TRIAL_COLS = 'id, teacher_id, cohort_id, session_id, language, level, scheduled_at, minutes, teacher_tz, status, note, done_at, decided_at, created_at';
const testIdsOf = async (sb) => { const { data } = await sb.rpc('admin_test_users').then((r) => r, () => ({ data: [] })); return new Set((data || []).map((x) => (typeof x === 'string' ? x : x.admin_test_users))); };
function trialLabel(tr) { return `${tr.language} ${tr.level}`; }
/** Times the owner and other trial classes take, for the trial times */
async function trialBusy(sb, exceptTrial) {
  const busy = await ownerBusy(sb);
  const { data: tt } = await sb.from('teacher_trials').select('id, scheduled_at, minutes').eq('status', 'scheduled').gte('scheduled_at', new Date(Date.now() - 2 * HOUR).toISOString());
  (tt || []).forEach((x) => { if (x.id !== exceptTrial) { const a = new Date(x.scheduled_at).getTime(); busy.push([a - 15 * MIN, a + (x.minutes + 15) * MIN]); } });
  return busy;
}
async function availabilityOf(sb, teacherId) {
  const { data } = await sb.from('teacher_availability').select('day_of_week, start_time, end_time, timezone').eq('teacher_id', teacherId);
  return data || [];
}
/** A learner's email unless they said no to Alimun's emails (consent withdrawn) */
async function learnerMail(sb, userId) {
  const [{ data: u }, { data: c }] = await Promise.all([sb.auth.admin.getUserById(userId), sb.from('marketing_consent_current').select('granted').eq('user_id', userId).maybeSingle().then((r) => r, () => ({ data: null }))]);
  const user = u && u.user;
  return { email: user && user.email, user, emailOk: !(c && c.granted === false) };
}
async function sendInvite(sb, auto, tr, inv) {
  const { data: sp } = await sb.from('student_profiles').select('user_id, full_name, ui_lang, timezone').eq('user_id', inv.user_id).maybeSingle();
  if (!sp) return 'no profile';
  const lang = sp.ui_lang || 'en', vars = { class: trialLabel(tr), time: ivTime(tr.scheduled_at, sp.timezone, lang) };
  return AUTO.act(sb, auto, { key: `invite:${tr.id}:${inv.user_id}`, action: 'invite a learner to a trial class', sessionId: tr.session_id, target: sp.full_name, detail: { class: trialLabel(tr) } }, async () => {
    const m = await learnerMail(sb, inv.user_id);
    if (m.email && m.emailOk) await send(m.email, L.say(lang, 'trial.invite_subject', vars), ivEmail(lang, L.say(lang, 'trial.invite_heading'), 'trial.invite_body', vars, { label: L.say(lang, 'trial.invite_button'), href: `${mail.SITE}/app#/classes` }, sp.full_name));
    await sb.from('notifications').insert({ user_id: inv.user_id, kind: 'service', title: L.say(lang, 'trial.invite_heading'), body: L.say(lang, 'trial.invite_body', vars).replace(/\*\*/g, ''), link: '/app#/classes' });
    await sb.from('trial_invites').update({ sent_at: new Date().toISOString() }).eq('id', inv.id);
    return { emailed: !!(m.email && m.emailOk) };
  }, tellOwner);
}
/** A learner's free place in the trial class: a pass for the date and a place in the one-date class */
async function trialPlace(sb, tr, inv, on) {
  const { data: sp } = await sb.from('student_profiles').select('id').eq('user_id', inv.user_id).maybeSingle();
  if (!sp) throw new Error('profile_required');
  if (on) {
    // The place first (an earlier free class that is over no longer blocks it, enrolled_count kept right), then the pass
    const place = await ENT.savePlace(sb, sp.id, tr.cohort_id);
    if (!place.ok) throw new Error('trial place: the learner already has a place in another class');
    const { data: had } = await sb.from('entitlements').select('id').eq('user_id', inv.user_id).eq('session_id', tr.session_id).eq('status', 'active').limit(1);
    if (!had || !had.length) {
      const { error } = await sb.from('entitlements').insert({ user_id: inv.user_id, product_key: 'trial', variant: 'list', band: 'A', currency: 'eur', cadence: 'once', source: 'admin', status: 'active', amount_paid: 0, session_id: tr.session_id, starts_at: new Date().toISOString() });
      if (error) { await place.undo(); throw new Error('trial pass: ' + error.message); }
    }
  } else {
    await sb.from('entitlements').update({ status: 'ended', ends_at: new Date().toISOString() }).eq('user_id', inv.user_id).eq('session_id', tr.session_id).eq('status', 'active');
    await sb.from('enrollments').update({ status: 'cancelled', cancelled_at: new Date().toISOString() }).eq('student_id', sp.id).eq('cohort_id', tr.cohort_id).eq('status', 'active');
    await ENT.recount(sb, tr.cohort_id);
  }
}
/** Everything the admin's Hiring panel shows about a teacher's trial classes */
async function trialFile(sb, teacherId) {
  const { data: trials } = await sb.from('teacher_trials').select(TRIAL_COLS).eq('teacher_id', teacherId).order('created_at', { ascending: false }).limit(5);
  const out = [];
  for (const tr of trials || []) {
    const [{ data: s }, { data: inv }, { data: rt }, { data: recs }] = await Promise.all([
      tr.session_id ? sb.from('sessions').select('id, status, minutes_late, teacher_seconds, learners_present, outcome, teacher_checked_in_at, teacher_checkin_via, verified_at').eq('id', tr.session_id).maybeSingle() : Promise.resolve({ data: null }),
      sb.from('trial_invites').select('id, user_id, status, sent_at, answered_at').eq('trial_id', tr.id),
      sb.from('trial_ratings').select('user_id, score').eq('trial_id', tr.id),
      tr.session_id ? sb.from('class_recordings').select('id, kind, daily_recording_id, deleted_at, duration_seconds, requested_at').eq('session_id', tr.session_id) : Promise.resolve({ data: [] }),
    ]);
    const ids = (inv || []).map((x) => x.user_id);
    const { data: sps } = ids.length ? await sb.from('student_profiles').select('user_id, full_name, level, timezone').in('user_id', ids) : { data: [] };
    const nameOf = {}; (sps || []).forEach((p) => { nameOf[p.user_id] = p; });
    const scoreOf = {}; (rt || []).forEach((r) => { scoreOf[r.user_id] = r.score; });
    const invites = (inv || []).map((x) => Object.assign({}, x, { name: (nameOf[x.user_id] || {}).full_name || 'A learner', level: (nameOf[x.user_id] || {}).level || null, score: scoreOf[x.user_id] || null }));
    out.push(Object.assign({}, tr, { session: s || null, invites, recordings: recs || [],
      score: TR.scorecard({ trial: tr, session: s || {}, accepted: invites.filter((x) => x.status === 'accepted').length, ratings: (rt || []).map((r) => r.score), recordings: recs || [] }) }));
  }
  return out;
}
function rateUrl(trialId, userId, score) {
  const sig = mail.linkSig(`trate:${trialId}:${userId}`);
  return sig ? `${mail.SITE}/api/ops?action=trial-rate-link&t=${trialId}&u=${userId}&r=${score}&sig=${sig}` : `${mail.SITE}/app#/classes`;
}
async function saveRating(sb, tr, userId, score, via) {
  const { data: inv } = await sb.from('trial_invites').select('status').eq('trial_id', tr.id).eq('user_id', userId).maybeSingle();
  const { data: here } = tr.session_id ? await sb.from('class_presence').select('user_id').eq('session_id', tr.session_id).eq('user_id', userId).maybeSingle() : { data: null };
  if (!(inv && inv.status === 'accepted') && !here) return 'not_in_class';
  const start = new Date(tr.scheduled_at).getTime();
  if (Date.now() < start + tr.minutes * MIN - 5 * MIN) return 'too_early';
  if (Date.now() > start + 14 * DAY) return 'over';
  const { error } = await sb.from('trial_ratings').upsert({ trial_id: tr.id, user_id: userId, score, via, updated_at: new Date().toISOString() }, { onConflict: 'trial_id,user_id' });
  if (error) throw new Error('rating: ' + error.message);
  return 'ok';
}

/* After the class: the trial is done, the teacher's stage moves on, the owner is told once and learners are asked to rate it */
async function trialsAfter(sb, now) {
  const out = { done: 0, asked: 0 };
  const { data: due } = await sb.from('teacher_trials').select(TRIAL_COLS + ', teacher_profiles(full_name)').in('status', ['scheduled', 'done', 'approved', 'rejected'])
    .lte('scheduled_at', new Date(now - 35 * MIN).toISOString()).gte('scheduled_at', new Date(now - 3 * DAY).toISOString()).limit(20);
  if (!due || !due.length) return out;
  const auto = await AUTO.load(sb, 'trial-ratings');
  for (const tr of due) {
    if (now < new Date(tr.scheduled_at).getTime() + (tr.minutes + 5) * MIN) continue;
    if (tr.status === 'scheduled') {
      const { data: flipped } = await sb.from('teacher_trials').update({ status: 'done', done_at: new Date(now).toISOString(), updated_at: new Date(now).toISOString() }).eq('id', tr.id).eq('status', 'scheduled').select('id');
      if (!flipped || !flipped.length) continue;
      out.done++;
      await sb.from('teacher_profiles').update({ hiring_stage: 'trial_done' }).eq('id', tr.teacher_id).eq('hiring_stage', 'trial_scheduled');
      const who = (tr.teacher_profiles || {}).full_name || 'The teacher';
      await send(OWNER(), `Trial class done: ${who}`, mail.renderEmail({ hero: 'class', lang: 'en', preheader: 'The scorecard is ready.', heading: `${who}'s trial class is over`,
        blocks: [{ p: mail.esc(`${trialLabel(tr)} at ${ivTime(tr.scheduled_at, 'America/Vancouver', 'en')}. The scorecard fills in as the video room is read (about an hour after the class) and as learners rate it. Approve or reject from their file.`) },
          { button: { label: 'Open their file', href: `${mail.SITE}/app/admin#/teachers/${tr.teacher_id}` } }] })).catch(() => {});
    }
    /* Learners who took a place, asked once each (the automation's once-only key) */
    const { data: inv } = await sb.from('trial_invites').select('user_id').eq('trial_id', tr.id).eq('status', 'accepted');
    for (const x of inv || []) {
      const { data: sp } = await sb.from('student_profiles').select('full_name, ui_lang, timezone').eq('user_id', x.user_id).maybeSingle();
      if (!sp) continue;
      const lang = sp.ui_lang || 'en', vars = { class: trialLabel(tr), time: ivTime(tr.scheduled_at, sp.timezone, lang) };
      const r = await AUTO.act(sb, auto, { key: `rate:${tr.id}:${x.user_id}`, action: 'ask a learner to rate a trial class', sessionId: tr.session_id, target: sp.full_name }, async () => {
        const m = await learnerMail(sb, x.user_id);
        if (m.email && m.emailOk) await send(m.email, L.say(lang, 'trial.rate_subject'), mail.renderEmail({ hero: 'class', lang, preheader: L.say(lang, 'trial.rate_subject'), heading: L.say(lang, 'trial.rate_subject'),
          blocks: [{ p: L.hello(lang, sp.full_name) }, { p: L.html(lang, 'trial.rate_body', vars) }, { buttons: [3, 2, 1].map((n) => ({ label: L.say(lang, 'trial.rate_' + n), href: rateUrl(tr.id, x.user_id, n), secondary: n !== 3 })) }] }));
        await sb.from('notifications').insert({ user_id: x.user_id, kind: 'service', title: L.say(lang, 'trial.rate_subject'), body: L.say(lang, 'trial.rate_body', vars).replace(/\*\*/g, ''), link: '/app#/classes' });
        return { emailed: !!(m.email && m.emailOk) };
      }, tellOwner);
      if (r === 'done' || r === 'dry_run') out.asked++;
    }
  }
  return out;
}

async function trialAction(action, req, res, sb) {
  if (action === 'trial-rate-link') {
    /* One tap from the email: signed for this trial and this learner */
    const tid = String(req.query.t || ''), uid = String(req.query.u || ''), score = parseInt(req.query.r, 10);
    const back = (q) => { res.statusCode = 302; res.setHeader('Location', `${mail.SITE}/app?rated=${q}#/classes`); return res.end(); };
    if (!UUID.test(tid) || !UUID.test(uid) || ![1, 2, 3].includes(score) || !mail.checkLinkSig(`trate:${tid}:${uid}`, String(req.query.sig || ''))) return back('bad');
    const { data: tr } = await sb.from('teacher_trials').select(TRIAL_COLS).eq('id', tid).maybeSingle();
    if (!tr) return back('bad');
    return back(await saveRating(sb, tr, uid, score, 'email') === 'ok' ? 'done' : 'bad');
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  const user = await userOf(req, sb);
  if (!user) return res.status(401).json({ error: 'sign in' });
  const isAdmin = !!(user.app_metadata && user.app_metadata.role === 'admin');
  const b = body(req) || {};
  const trialOf = async (id) => { if (!UUID.test(String(id || ''))) return null; const { data } = await sb.from('teacher_trials').select(TRIAL_COLS).eq('id', id).maybeSingle(); return data || null; };

  /* ----- The learner ----- */
  if (action === 'trial-mine') {
    const now = Date.now();
    const { data: inv } = await sb.from('trial_invites').select('id, trial_id, status, sent_at').eq('user_id', user.id).not('sent_at', 'is', null).in('status', ['invited', 'accepted']).limit(10);
    const ids = (inv || []).map((x) => x.trial_id);
    const { data: trs } = ids.length ? await sb.from('teacher_trials').select(TRIAL_COLS).in('id', ids) : { data: [] };
    const { data: mine } = await sb.from('trial_ratings').select('trial_id, score').eq('user_id', user.id);
    const rated = {}; (mine || []).forEach((r) => { rated[r.trial_id] = r.score; });
    const invites = [], rate = [];
    for (const x of inv || []) {
      const tr = (trs || []).filter((t) => t.id === x.trial_id)[0];
      if (!tr) continue;
      const start = new Date(tr.scheduled_at).getTime(), end = start + tr.minutes * MIN;
      const item = { invite: x.id, trial: tr.id, session: tr.session_id, at: tr.scheduled_at, minutes: tr.minutes, language: tr.language, level: tr.level, status: x.status };
      if (tr.status === 'scheduled' && now < end) invites.push(item);
      else if (x.status === 'accepted' && tr.status !== 'cancelled' && now >= end - 5 * MIN && now < start + 14 * DAY) rate.push(Object.assign(item, { score: rated[tr.id] || null }));
    }
    return res.status(200).json({ invites, rate });
  }
  if (action === 'trial-answer') {
    const { data: inv } = UUID.test(String(b.invite || '')) ? await sb.from('trial_invites').select('*').eq('id', b.invite).eq('user_id', user.id).maybeSingle() : { data: null };
    if (!inv || !inv.sent_at || !['invited', 'accepted'].includes(inv.status)) return res.status(404).json({ error: 'no_invitation' });
    const tr = await trialOf(inv.trial_id);
    if (!tr || tr.status !== 'scheduled' || Date.now() > new Date(tr.scheduled_at).getTime()) return res.status(409).json({ error: 'over' });
    if (b.yes === true) {
      if (inv.status !== 'accepted') {
        const { count } = await sb.from('trial_invites').select('id', { count: 'exact', head: true }).eq('trial_id', tr.id).eq('status', 'accepted');
        if ((count || 0) >= TR.MAX_PLACES) return res.status(409).json({ error: 'full' });
      }
      try { await trialPlace(sb, tr, inv, true); } catch (e) { return res.status(409).json({ error: e.message === 'profile_required' ? 'profile_required' : 'not_saved' }); }
      await sb.from('trial_invites').update({ status: 'accepted', answered_at: new Date().toISOString() }).eq('id', inv.id);
      return res.status(200).json({ status: 'accepted' });
    }
    if (inv.status === 'accepted') await trialPlace(sb, tr, inv, false);
    await sb.from('trial_invites').update({ status: 'declined', answered_at: new Date().toISOString() }).eq('id', inv.id);
    return res.status(200).json({ status: 'declined' });
  }
  if (action === 'trial-rate') {
    const tr = await trialOf(b.trial), score = parseInt(b.score, 10);
    if (!tr || ![1, 2, 3].includes(score)) return res.status(400).json({ error: 'bad request' });
    const r = await saveRating(sb, tr, user.id, score, 'dashboard');
    return r === 'ok' ? res.status(200).json({ ok: true, score }) : res.status(409).json({ error: r });
  }

  /* ----- The admin ----- */
  if (!isAdmin) return res.status(403).json({ error: 'admins only' });
  const teacherOf = async (id) => { if (!UUID.test(String(id || ''))) return null; const { data } = await sb.from('teacher_profiles').select('id, user_id, full_name, ui_lang, status, hiring_stage, languages').eq('id', id).maybeSingle(); return data || null; };
  if (action === 'trial-file') {
    const tp = await teacherOf(b.teacher);
    if (!tp) return res.status(404).json({ error: 'no such teacher' });
    const [trials, invAuto, rateAuto] = await Promise.all([trialFile(sb, tp.id), AUTO.load(sb, 'trial-invites'), AUTO.load(sb, 'trial-ratings')]);
    const pick = (a) => (a ? { enabled: a.enabled, dry_run: a.dry_run } : null);
    return res.status(200).json({ trials, automations: { invites: pick(invAuto), ratings: pick(rateAuto) }, max: TR.MAX_PLACES });
  }
  if (action === 'trial-slots') {
    const tp = await teacherOf(b.teacher);
    if (!tp) return res.status(404).json({ error: 'no such teacher' });
    const avail = await availabilityOf(sb, tp.id);
    const { data: lastIv } = await sb.from('teacher_interviews').select('teacher_tz').eq('teacher_id', tp.id).not('teacher_tz', 'is', null).order('scheduled_at', { ascending: false }).limit(1).maybeSingle();
    return res.status(200).json({ slots: TR.trialSlots({ availability: avail, busy: await trialBusy(sb) }), zone: (avail[0] || {}).timezone || (lastIv && lastIv.teacher_tz) || null, availability: avail.length, languages: tp.languages || [] });
  }
  if (action === 'trial-schedule') {
    const tp = await teacherOf(b.teacher);
    if (!tp) return res.status(404).json({ error: 'no such teacher' });
    if (tp.status !== 'pending' || tp.hiring_stage !== 'pre_approved') return res.status(409).json({ error: 'Only a pre-approved teacher can be given a trial class.' });
    const language = (tp.languages || []).filter((l) => String(l).toLowerCase() === String(b.language || '').toLowerCase())[0];
    if (!language) return res.status(400).json({ error: 'Choose a language they teach.' });
    if (!TR.LEVELS.includes(b.level)) return res.status(400).json({ error: 'Choose a level.' });
    const at = new Date(String(b.at || ''));
    const avail = await availabilityOf(sb, tp.id), busy = await trialBusy(sb);
    if (isNaN(at.getTime())) return res.status(400).json({ error: 'Choose a time.' });
    if (b.custom === true) {
      /* A time agreed with the teacher (they have no availability yet): on the half hour, 48 hours to 60 days ahead, not busy */
      const t0 = at.getTime();
      if (t0 % (30 * MIN) || t0 < Date.now() + TR.LEAD_HOURS * HOUR || t0 > Date.now() + 60 * DAY) return res.status(400).json({ error: 'Choose a time on the hour or half hour, at least 48 hours ahead.' });
      if (busy.some((x) => t0 < x[1] && t0 + TR.MINUTES * MIN > x[0])) return res.status(409).json({ error: 'You are busy then (another interview, trial class or class).' });
    } else if (!TR.trialSlots({ availability: avail, busy }).includes(at.toISOString())) return res.status(409).json({ error: 'That time is no longer free. Choose another.' });
    const { data: lastIv } = await sb.from('teacher_interviews').select('teacher_tz').eq('teacher_id', tp.id).not('teacher_tz', 'is', null).order('scheduled_at', { ascending: false }).limit(1).maybeSingle();
    const tz = IV.validZone((avail[0] || {}).timezone) ? avail[0].timezone : lastIv && IV.validZone(lastIv.teacher_tz) ? lastIv.teacher_tz : 'UTC', wall = TR.wallClock(at.getTime(), tz);
    const { data: co, error: e1 } = await sb.from('cohorts').insert({ teacher_id: tp.id, language, level: b.level, goal_track: 'foundations', tier: 'open', max_students: TR.MAX_PLACES,
      description: `Trial class: ${tp.full_name || 'new teacher'}`.slice(0, 200), schedule_days: [wall.day], schedule_time: wall.time, timezone: tz, status: 'closed', class_minutes: TR.MINUTES }).select('id').single();
    if (e1) throw new Error('trial class: ' + e1.message);
    const { data: s, error: e2 } = await sb.from('sessions').insert({ cohort_id: co.id, scheduled_at: at.toISOString(), status: 'scheduled' }).select('id').single();
    if (e2) { await sb.from('cohorts').delete().eq('id', co.id); throw new Error('trial date: ' + e2.message); }
    const { data: tr, error: e3 } = await sb.from('teacher_trials').insert({ teacher_id: tp.id, cohort_id: co.id, session_id: s.id, language, level: b.level, scheduled_at: at.toISOString(), minutes: TR.MINUTES, teacher_tz: tz, created_by: user.id }).select(TRIAL_COLS).single();
    if (e3) { await sb.from('sessions').delete().eq('id', s.id); await sb.from('cohorts').delete().eq('id', co.id); return res.status(409).json({ error: e3.code === '23505' ? 'They already have a trial class.' : e3.message }); }
    await sb.from('teacher_profiles').update({ hiring_stage: 'trial_scheduled' }).eq('id', tp.id);
    const lang = tp.ui_lang || 'en', vars = { class: trialLabel(tr), time: ivTime(tr.scheduled_at, tz, lang) };
    await send(await emailOf(sb, tp.user_id), L.say(lang, 'trial.scheduled_subject', vars), ivEmail(lang, L.say(lang, 'trial.scheduled_heading'), 'trial.scheduled_body', vars, { label: L.say(lang, 'trial.dash_button'), href: `${mail.SITE}/app/teach#/` }, tp.full_name)).catch(() => {});
    await sb.from('notifications').insert({ user_id: tp.user_id, kind: 'service', title: L.say(lang, 'trial.scheduled_heading'), body: L.say(lang, 'trial.scheduled_body', vars).replace(/\*\*/g, ''), link: '/app/teach#/' });
    await sb.from('automation_log').insert({ automation: 'trial-invites', key: 'schedule:' + tr.id, action: 'an admin scheduled a trial class', target: tp.full_name, session_id: s.id, detail: { by: user.email, at: tr.scheduled_at, class: trialLabel(tr) }, ok: true });
    return res.status(200).json({ trial: tr });
  }
  if (action === 'trial-invite') {
    /* { trial, learners: [user ids] }: new invitations, then every invitation not sent yet is sent (dry run: logged only) */
    const tr = await trialOf(b.trial);
    if (!tr || tr.status !== 'scheduled') return res.status(404).json({ error: 'no such trial class' });
    if (Date.now() > new Date(tr.scheduled_at).getTime() - 2 * HOUR) return res.status(409).json({ error: 'The class starts in less than 2 hours.' });
    const want = Array.isArray(b.learners) ? b.learners.filter((x) => UUID.test(String(x))).slice(0, 30) : [];
    const { data: had } = await sb.from('trial_invites').select('user_id').eq('trial_id', tr.id);
    const refused = {}, tests = await testIdsOf(sb);
    let n = (had || []).length;
    for (const uid of want) {
      if ((had || []).some((x) => x.user_id === uid)) continue;
      if (n >= 20) { refused[uid] = 'too many invitations'; continue; }
      const { data: sp } = await sb.from('student_profiles').select('id, full_name, language').eq('user_id', uid).maybeSingle();
      if (!sp) { refused[uid] = 'not a learner'; continue; }
      if (String(sp.language || '').toLowerCase() !== tr.language.toLowerCase()) { refused[uid] = 'learns another language'; continue; }
      const { data: u } = await sb.auth.admin.getUserById(uid), au = (u && u.user) || {};
      /* Never the owner's test accounts, admins or teachers */
      if (tests.has(uid) || isTestAccount({ email: au.email, name: sp.full_name, app_metadata: au.app_metadata }) || ['admin', 'teacher'].includes((au.app_metadata || {}).role)) { refused[uid] = 'test or staff account'; continue; }
      const { error } = await sb.from('trial_invites').insert({ trial_id: tr.id, user_id: uid, student_id: sp.id, created_by: user.id });
      if (!error) n++;
    }
    const auto = await AUTO.load(sb, 'trial-invites');
    const { data: todo } = await sb.from('trial_invites').select('id, user_id').eq('trial_id', tr.id).eq('status', 'invited').is('sent_at', null);
    const results = {};
    for (const inv of todo || []) results[inv.user_id] = await sendInvite(sb, auto, tr, inv);
    return res.status(200).json({ results, refused, automation: auto ? { enabled: auto.enabled, dry_run: auto.dry_run } : null });
  }
  if (action === 'trial-cancel') {
    const tr = await trialOf(b.trial);
    if (!tr || tr.status !== 'scheduled') return res.status(404).json({ error: 'no such trial class' });
    const { data: tp } = await sb.from('teacher_profiles').select('id, user_id, full_name, ui_lang').eq('id', tr.teacher_id).maybeSingle();
    await sb.from('teacher_trials').update({ status: 'cancelled', note: typeof b.note === 'string' ? b.note.slice(0, 2000) : tr.note, updated_at: new Date().toISOString() }).eq('id', tr.id);
    if (tr.session_id) await sb.from('sessions').update({ status: 'cancelled' }).eq('id', tr.session_id);
    const { data: inv } = await sb.from('trial_invites').select('id, user_id, status, sent_at').eq('trial_id', tr.id).in('status', ['invited', 'accepted']);
    const auto = await AUTO.load(sb, 'trial-invites');
    for (const x of inv || []) {
      if (x.status === 'accepted') await trialPlace(sb, tr, x, false).catch(() => {});
      await sb.from('trial_invites').update({ status: 'cancelled' }).eq('id', x.id);
      if (!x.sent_at) continue;
      const { data: sp } = await sb.from('student_profiles').select('full_name, ui_lang, timezone').eq('user_id', x.user_id).maybeSingle();
      if (!sp) continue;
      const lang = sp.ui_lang || 'en', vars = { class: trialLabel(tr), time: ivTime(tr.scheduled_at, sp.timezone, lang) };
      await AUTO.act(sb, auto, { key: `cancel:${tr.id}:${x.user_id}`, action: 'tell a learner a trial class is cancelled', sessionId: tr.session_id, target: sp.full_name }, async () => {
        const m = await learnerMail(sb, x.user_id);
        if (m.email && m.emailOk) await send(m.email, L.say(lang, 'trial.cancelled_subject_l', vars), ivEmail(lang, L.say(lang, 'trial.cancelled_subject_l', vars), 'trial.cancelled_body_l', vars, null, sp.full_name));
        await sb.from('notifications').insert({ user_id: x.user_id, kind: 'service', title: L.say(lang, 'trial.cancelled_subject_l', vars), body: L.say(lang, 'trial.cancelled_body_l', vars).replace(/\*\*/g, ''), link: '/app#/classes' });
      }, tellOwner);
    }
    if (tp) {
      await sb.from('teacher_profiles').update({ hiring_stage: 'pre_approved' }).eq('id', tp.id).in('hiring_stage', ['trial_scheduled', 'trial_done']);
      const lang = tp.ui_lang || 'en', vars = { time: ivTime(tr.scheduled_at, tr.teacher_tz, lang) };
      if (b.notify !== false) await send(await emailOf(sb, tp.user_id), L.say(lang, 'trial.cancelled_subject_t', vars), ivEmail(lang, L.say(lang, 'trial.cancelled_subject_t', vars), 'trial.cancelled_body_t', vars, null, tp.full_name)).catch(() => {});
    }
    return res.status(200).json({ ok: true });
  }
  if (action === 'trial-decide') {
    /* Records the decision on the trial; the browser then approves or rejects the teacher through the usual
       /api/admin/teacher?action=set-status, which sets the stage and sends the existing welcome or rejection email */
    const tr = await trialOf(b.trial), result = b.result;
    if (!tr || !['approved', 'rejected'].includes(result)) return res.status(400).json({ error: 'bad request' });
    if (!['scheduled', 'done', 'approved', 'rejected'].includes(tr.status)) return res.status(409).json({ error: 'This trial class was cancelled.' });
    if (Date.now() < new Date(tr.scheduled_at).getTime() + 10 * MIN) return res.status(409).json({ error: 'Decide once the class has started.' });
    const { error } = await sb.from('teacher_trials').update({ status: result, note: typeof b.note === 'string' ? b.note.slice(0, 2000) : tr.note, decided_at: new Date().toISOString(), decided_by: user.id, updated_at: new Date().toISOString(),
      done_at: tr.done_at || new Date().toISOString() }).eq('id', tr.id);
    if (error) throw new Error(error.message);
    return res.status(200).json({ ok: true });
  }
  return res.status(400).json({ error: 'unknown action' });
}

/* ---------- Recordings ---------- */
/** A free class date: a free first class (a free pass for this one date) or a new teacher's trial class */
async function freeSession(sb, sessionId) {
  const [{ data: pass }, { data: trial }] = await Promise.all([
    sb.from('entitlements').select('id').eq('session_id', sessionId).limit(1),
    sb.from('teacher_trials').select('id').eq('session_id', sessionId).limit(1)
  ]);
  return !!((pass && pass.length) || (trial && trial.length));
}
async function proofClips(sb, now, auto) {
  const out = { due: 0, started: 0 };
  if (!auto || !auto.enabled) return out;
  const { data: list, error } = await sb.from('sessions').select(SESSION_COLS).neq('status', 'cancelled')
    .gte('scheduled_at', new Date(now - 125 * MIN).toISOString()).lte('scheduled_at', new Date(now).toISOString()).limit(40);
  if (error) throw new Error('clip sessions: ' + error.message);
  for (const s of list || []) {
    const co = s.cohorts || {}, minutes = co.class_minutes || 60, startMs = new Date(s.scheduled_at).getTime(), elapsed = Math.floor((now - startMs) / MIN);
    if (elapsed > minutes) continue;
    const due = REC.clipMinutes(s.id, minutes).filter((m) => elapsed >= m && elapsed < m + 3);
    if (!due.length) continue;
    const { data: done } = await sb.from('class_recordings').select('kind, planned_minute, start_error').eq('session_id', s.id);
    /* An admin's full recording already proves the class, and Daily runs one recording per room at a time */
    if ((done || []).some((d) => d.kind === 'full' && !d.start_error)) continue;
    const todo = due.filter((m) => !(done || []).some((d) => d.kind === 'proof' && d.planned_minute === m));
    if (!todo.length) continue;
    /* Proof clips only in paid classes (owner, 23 Nov 2026: "keep quality clips only for paid classes, no more warnings
       they're distracting"): never in a free class (learners hold a free pass for its one date) or a teacher's trial */
    if (await freeSession(sb, s.id)) continue;
    const room = CV.roomName(s), here = await CV.presentNow(room);
    if (!here.length) continue; /* nobody in the room: nothing to record */
    for (const m of todo.slice(0, 1)) {
      out.due++;
      const r = await AUTO.act(sb, auto, { key: `clip:${s.id}:${m}`, action: 'record a 60-second proof clip', sessionId: s.id, target: classLabel(co), detail: { minute: m, in_room: here.length } }, async () => {
        const { data: row, error: e1 } = await sb.from('class_recordings').insert({ session_id: s.id, room, kind: 'proof', planned_minute: m }).select('id').single();
        if (e1) { if (e1.code === '23505') return { skipped: 'already taken' }; throw new Error('clip row: ' + e1.message); }
        try { await REC.start(room, REC.CLIP_SECONDS); } catch (e) { await sb.from('class_recordings').update({ start_error: String(e.message).slice(0, 300) }).eq('id', row.id); throw e; }
        return {};
      }, tellOwner);
      if (r === 'done') out.started++;
    }
  }
  return out;
}

/* Pairs Daily's recordings of recent class rooms with Alimun's requests; any other is reported (recording-guard) */
async function syncRecordings(sb, now, guard) {
  const out = { rooms: 0, linked: 0, unknown: 0 };
  const { data: sess } = await sb.from('sessions').select('id, room_session_id, scheduled_at, cohorts(language, level, class_minutes)').neq('status', 'cancelled')
    .gte('scheduled_at', new Date(now - 6 * HOUR).toISOString()).lte('scheduled_at', new Date(now + 15 * MIN).toISOString()).limit(60);
  const rooms = {};
  (sess || []).forEach((s) => { rooms[CV.roomName(s)] = rooms[CV.roomName(s)] || s; });
  for (const room of Object.keys(rooms)) {
    let recs;
    try { recs = await REC.list(room); } catch (e) { continue; }
    out.rooms++;
    const recent = recs.filter((r) => (r.start_ts || 0) * 1000 > now - 8 * HOUR);
    if (!recent.length) continue;
    const { data: rows } = await sb.from('class_recordings').select('*').eq('room', room).gte('requested_at', new Date(now - 9 * HOUR).toISOString());
    const pr = REC.pair(rows || [], recent);
    for (const [row, rec] of pr.link.concat(pr.update)) {
      const startMs = (rec.start_ts || 0) * 1000;
      await sb.from('class_recordings').update({ daily_recording_id: rec.id, started_at: new Date(startMs).toISOString(), duration_seconds: rec.duration || null, status: rec.status || null,
        delete_after: row.delete_after || REC.deleteAfter(row.kind, startMs) }).eq('id', row.id);
      out.linked++;
    }
    for (const rec of pr.unknown) {
      out.unknown++;
      const s = rooms[room], startMs = (rec.start_ts || 0) * 1000;
      await sb.from('class_recordings').upsert({ session_id: s.id, room, kind: 'unknown', requested_at: new Date(startMs).toISOString(), daily_recording_id: rec.id, started_at: new Date(startMs).toISOString(),
        duration_seconds: rec.duration || null, status: rec.status || null, delete_after: REC.deleteAfter('unknown', startMs) }, { onConflict: 'daily_recording_id' });
      await AUTO.act(sb, guard, { key: 'unknown:' + rec.id, action: 'report a recording Alimun did not start', sessionId: s.id, target: room, detail: { recording: rec.id } }, async () => {
        await send(OWNER(), 'Alimun: a class was recorded by someone other than Alimun', mail.renderEmail({ hero: 'class', lang: 'en', preheader: 'A recording nobody at Alimun started.', heading: 'An unexpected recording',
          blocks: [{ p: mail.esc(`A recording started at ${timeIn(startMs, 'Europe/Paris')} in the room of ${classLabel(s.cohorts || {})} (${room}) was not started by Alimun. It is kept for 90 days and listed on the class date's page.`) },
            { button: { label: 'See the class date', href: `${mail.SITE}/app/admin#/classlog/${s.id}` } }] }));
      }, tellOwner);
    }
  }
  return out;
}

async function cleanupRecordings(sb, now, auto) {
  const out = { deleted: 0 };
  if (!auto || !auto.enabled) return out;
  const { data: due } = await sb.from('class_recordings').select('id, daily_recording_id, kind, session_id').is('deleted_at', null).eq('keep', false).lte('delete_after', new Date(now).toISOString()).limit(200);
  for (const r of due || []) {
    const res = await AUTO.act(sb, auto, { key: 'delete:' + r.id, action: 'delete a ' + r.kind + ' recording past its date', sessionId: r.session_id, target: r.daily_recording_id }, async () => {
      if (r.daily_recording_id) await REC.remove(r.daily_recording_id);
      await sb.from('class_recordings').update({ deleted_at: new Date().toISOString() }).eq('id', r.id);
    }, tellOwner);
    if (res === 'done') out.deleted++;
  }
  /* Requests that never became a recording (nobody in the room, Daily refused): closed after two days */
  await sb.from('class_recordings').update({ deleted_at: new Date(now).toISOString() }).is('daily_recording_id', null).is('deleted_at', null).lte('requested_at', new Date(now - 2 * DAY).toISOString());
  return out;
}

/* ---------- Morning digest ---------- */
function parisDay(offsetDays) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
  return fmt.format(new Date(Date.now() + offsetDays * DAY));
}
/** UTC bounds of a Paris calendar day */
function dayBounds(ymd) {
  const guess = Date.parse(ymd + 'T00:00:00Z');
  const off = (t) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Paris', hour12: false, hour: '2-digit' }).format(new Date(t)); return ((+p % 24) - new Date(t).getUTCHours() + 24) % 24; };
  const start = guess - off(guess) * HOUR;
  return [new Date(start).toISOString(), new Date(start + DAY).toISOString()];
}
const OUTCOME = { held: 'held', ended_early: 'ended early', teacher_absent: 'teacher absent', no_learners: 'no learners', not_held: 'did not happen' };
async function digestHtml(sb, ymd) {
  const [from, to] = dayBounds(ymd);
  const { data: tests } = await sb.rpc('admin_test_users').then((r) => r, () => ({ data: [] }));
  const q = (p) => p.then((r) => r.data || [], () => []);
  const [classes, students, teachers, tutor, feedback, money, crons, aiFail, logs] = await Promise.all([
    q(sb.from('sessions').select('id, scheduled_at, status, outcome, minutes_late, learners_present, cohorts(language, level, tier, timezone, teacher_profiles(full_name))').gte('scheduled_at', from).lt('scheduled_at', to).order('scheduled_at')),
    q(sb.from('student_profiles').select('user_id, full_name, language, level').gte('created_at', from).lt('created_at', to)),
    q(sb.from('teacher_profiles').select('full_name, status').gte('created_at', from).lt('created_at', to)),
    q(sb.from('tutor_sessions').select('student_id, seconds_used, mode').gte('started_at', from).lt('started_at', to)),
    q(sb.from('tutor_feedback').select('mood, improve').gte('created_at', from).lt('created_at', to)),
    q(sb.from('entitlements').select('product_key, amount_paid, currency, source').gte('created_at', from).lt('created_at', to)),
    q(sb.from('cron_runs').select('job, ok').gte('ran_at', from).lt('ran_at', to).eq('ok', false)),
    q(sb.from('ai_usage').select('id').gte('created_at', from).lt('created_at', to).eq('success', false)),
    q(sb.from('automation_log').select('automation, dry_run, ok').gte('created_at', from).lt('created_at', to)),
  ]);
  const testIds = new Set((tests || []).map((x) => (typeof x === 'string' ? x : x.admin_test_users)));
  const realStudents = students.filter((s) => !testIds.has(s.user_id) && !isTestAccount({ name: s.full_name }));
  const blocks = [];
  const line = (t) => blocks.push({ p: mail.esc(t) });
  const heldN = classes.filter((c) => c.outcome === 'held').length;
  line(`Classes: ${classes.length} scheduled, ${heldN} held` + (classes.length ? '.' : '. No class was scheduled.'));
  classes.forEach((c) => {
    const co = c.cohorts || {}, t = (co.teacher_profiles && co.teacher_profiles.full_name) || 'no teacher';
    line(`${timeIn(c.scheduled_at, 'Europe/Paris')}  ${classLabel(co)}, ${t}: ${c.status === 'cancelled' ? 'cancelled' : OUTCOME[c.outcome] || 'not verified yet'}` +
      (c.learners_present != null ? `, ${c.learners_present} learner${c.learners_present === 1 ? '' : 's'}` : '') + (c.minutes_late ? `, teacher ${c.minutes_late} min late` : '') + '.');
  });
  line(`New students: ${realStudents.length}` + (realStudents.length ? ` (${realStudents.slice(0, 12).map((s) => `${s.full_name || 'no name'}, ${s.language || ''} ${s.level || ''}`.trim()).join('; ')})` : '') + '. Teacher applications: ' + teachers.length + '.');
  const tutorMin = Math.round(tutor.reduce((a, t) => a + (t.seconds_used || 0), 0) / 60);
  line(`Tutor: ${tutor.length} sessions, ${tutorMin} minutes, ${new Set(tutor.map((t) => t.student_id)).size} learners. Feedback answers: ${feedback.length}` + (feedback.length ? ` (${feedback.map((f) => f.mood + (f.improve ? ': "' + String(f.improve).slice(0, 80) + '"' : '')).join('; ')})` : '') + '.');
  const paid = money.filter((m) => m.source !== 'admin' && m.amount_paid > 0), byCur = {};
  paid.forEach((m) => { byCur[m.currency || 'eur'] = (byCur[m.currency || 'eur'] || 0) + m.amount_paid; });
  line(`Payments: ${paid.length}` + (paid.length ? ` (${Object.keys(byCur).map((c) => (byCur[c] / 100).toFixed(2) + ' ' + c.toUpperCase()).join(', ')})` : '') + '.');
  const failedJobs = {}; crons.forEach((c) => { failedJobs[c.job] = (failedJobs[c.job] || 0) + 1; });
  line(`Problems: ${Object.keys(failedJobs).length ? Object.keys(failedJobs).map((j) => `${j} failed ${failedJobs[j]} time${failedJobs[j] === 1 ? '' : 's'}`).join(', ') : 'no automatic job failed'}; ${aiFail.length} failed AI call${aiFail.length === 1 ? '' : 's'}.`);
  const byAuto = {}; logs.forEach((l) => { const a = byAuto[l.automation] = byAuto[l.automation] || { done: 0, dry: 0, failed: 0 }; if (!l.ok) a.failed++; else if (l.dry_run) a.dry++; else a.done++; });
  line('Automations: ' + (Object.keys(byAuto).length ? Object.keys(byAuto).map((k) => `${k} ${byAuto[k].done} done` + (byAuto[k].dry ? `, ${byAuto[k].dry} in dry run` : '') + (byAuto[k].failed ? `, ${byAuto[k].failed} failed` : '')).join('; ') : 'nothing to do') + '.');
  blocks.push({ button: { label: 'Open the admin', href: `${mail.SITE}/app/admin#/overview` } });
  return { html: mail.renderEmail({ hero: 'update', lang: 'en', preheader: `${heldN} of ${classes.length} classes held, ${realStudents.length} new students`, heading: `Alimun, ${ymd}`, blocks }), held: heldN, classes: classes.length };
}

/* ---------- Emails to one person, kept (owner, 30 Nov 2026: "make sure replies to messages and email are shown in the
   admin panel so that i do not lose context over time") ----------
   POST ?action=email-send (admin) { to, subject, body, lang?, cc?, contact_message?, user? }: sends from Alimun (signed by
   the Alimun team, replies to support@alimun.com, never a staff name: CLAUDE.md) and keeps it in public.sent_emails with
   the contact message it answers and the learner's account (found by the address when not given). */
const EMAIL_RE = /^[^@\s<>"',;]{1,64}@[^@\s<>"',;]{1,190}\.[a-z]{2,24}$/i;
const SEND_LANGS = ['en', 'es', 'fr', 'de', 'pt', 'it', 'ar', 'zh'];
function paragraphs(text) {
  return String(text).replace(/\r\n?/g, '\n').split(/\n{2,}/).map((x) => x.trim()).filter(Boolean)
    .map((x) => ({ p: mail.esc(x).replace(/\n/g, '<br>') }));
}
async function emailSend(req, res, sb, me, b) {
  const to = String(b.to || '').trim().toLowerCase(), cc = b.cc ? String(b.cc).trim().toLowerCase() : null;
  const subject = String(b.subject || '').trim().slice(0, 300), text = String(b.body || '').trim();
  const lang = SEND_LANGS.includes(b.lang) ? b.lang : 'en';
  if (!EMAIL_RE.test(to) || (cc && !EMAIL_RE.test(cc))) return res.status(400).json({ error: 'Check the email address.' });
  if (!subject) return res.status(400).json({ error: 'Write a subject.' });
  if (!text || text.length > 20000) return res.status(400).json({ error: text ? 'The message is too long.' : 'Write the message.' });
  let contactId = UUID.test(String(b.contact_message || '')) ? b.contact_message : null, userId = UUID.test(String(b.user || '')) ? b.user : null;
  if (contactId) {
    const { data: cm } = await sb.from('contact_messages').select('id, email').eq('id', contactId).maybeSingle();
    if (!cm) contactId = null;
  }
  if (!userId) {
    /* The learner's account, by the address (a few hundred accounts: one page of the auth admin list) */
    try {
      const { data: page } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const u = ((page && page.users) || []).find((x) => String(x.email || '').toLowerCase() === to);
      if (u) userId = u.id;
    } catch (e) { /* kept without the account */ }
  }
  const out = mail.renderEmail({ hero: 'default', lang, preheader: text.slice(0, 110), heading: subject, blocks: paragraphs(text) });
  const ok = await mail.sendEmail({ to, ...(cc ? { cc } : {}), replyTo: 'support@alimun.com', subject, html: out.html, text: out.text });
  if (!ok) return res.status(502).json({ error: 'The email was not accepted' + (mail.sendEmail.lastError ? ' (' + mail.sendEmail.lastError + ')' : '') + '. Nothing was saved.' });
  const { data: row, error } = await sb.from('sent_emails').insert({ to_email: to, cc, user_id: userId, contact_message_id: contactId,
    kind: contactId ? 'reply' : 'personal', subject, body: text, lang, sent_by: me.id, provider_id: mail.sendEmail.lastId || null }).select('*').single();
  if (error) return res.status(200).json({ sent: true, saved: false, error: 'Sent, but not saved: ' + error.message });
  return res.status(200).json({ sent: true, saved: true, email: row });
}

/* ---------- Router ---------- */
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const action = String(req.query.action || '');
  /* CSP violation reports from browsers (security audit P6-06): anonymous, log only, no database */
  if (action === 'csp-report') return CSP.handler(req, res);
  const sb = sbAdmin();
  /* The cookieless visit counter (api/_lib/visits.js): anonymous, counts only */
  if (action === 'visit') return VISITS.handler(req, res, sb);
  if (!sb) return res.status(500).json({ error: 'not configured' });
  try {
    if (action === 'cron-class-watch') {
      if (!cronOk(req)) return res.status(401).json({ error: 'unauthorized' });
      const now = Date.now(), out = {};
      const late = await AUTO.load(sb, 'teacher-late'), oc = await AUTO.load(sb, 'class-outcomes');
      try { out.late = await lateCheck(sb, now, late); } catch (e) { out.late = { error: String(e.message || e) }; }
      try { out.outcomes = await outcomes(sb, now, oc); } catch (e) { out.outcomes = { error: String(e.message || e) }; }
      try { out.trials = await trialsAfter(sb, now); } catch (e) { out.trials = { error: String(e.message || e) }; }
      try { out.recordings = await syncRecordings(sb, now, await AUTO.load(sb, 'recording-guard')); } catch (e) { out.recordings = { error: String(e.message || e) }; }
      if (new Date(now).getUTCMinutes() < 5) { try { out.cleanup = await cleanupRecordings(sb, now, await AUTO.load(sb, 'recording-cleanup')); } catch (e) { out.cleanup = { error: String(e.message || e) }; } }
      const ok = !(out.trials && out.trials.error) && !(out.late && out.late.error) && !(out.outcomes && out.outcomes.error) && !(out.recordings && out.recordings.error) && !(out.cleanup && out.cleanup.error);
      /* Quiet runs (nothing due) are not recorded every 5 minutes: only work done and failures */
      if (!ok || (out.late && out.late.checked) || (out.outcomes && (out.outcomes.verified || out.outcomes.failed)) || (out.recordings && (out.recordings.linked || out.recordings.unknown)) || (out.cleanup && out.cleanup.deleted) || (out.trials && (out.trials.done || out.trials.asked))) await recordRun(sb, 'vercel:cron-class-watch', ok, out);
      return res.status(200).json(out);
    }
    if (action === 'cron-alerts') {
      if (!cronOk(req)) return res.status(401).json({ error: 'unauthorized' });
      let out;
      try { out = await ALERTS.check(sb, tellProblems); } catch (e) { out = { error: String(e.message || e) }; }
      if (out.error || out.told) await recordRun(sb, 'vercel:cron-alerts', !out.error && out.delivered !== false, out);
      return res.status(out.error ? 500 : 200).json(out);
    }
    if (action === 'cron-clips') {
      if (!cronOk(req)) return res.status(401).json({ error: 'unauthorized' });
      const out = {};
      try { out.reminders = await teacherReminders(sb, Date.now()); } catch (e) { out.error = 'reminders: ' + String(e.message || e); }
      try { out.interviews = await interviewReminders(sb, Date.now()); } catch (e) { out.error = (out.error ? out.error + '; ' : '') + 'interviews: ' + String(e.message || e); }
      try { out.clips = await proofClips(sb, Date.now(), await AUTO.load(sb, 'proof-clips')); } catch (e) { out.error = (out.error ? out.error + '; ' : '') + 'clips: ' + String(e.message || e); }
      if (out.error || (out.clips && out.clips.due) || (out.reminders && (out.reminders.reminded || out.reminders.missing)) || (out.interviews && out.interviews.reminded)) await recordRun(sb, 'vercel:cron-clips', !out.error, out);
      return res.status(200).json(out);
    }
    if (action === 'cron-digest') {
      if (!cronOk(req)) return res.status(401).json({ error: 'unauthorized' });
      const auto = await AUTO.load(sb, 'daily-digest'), ymd = parisDay(-1);
      const d = await digestHtml(sb, ymd);
      const r = await AUTO.act(sb, auto, { key: 'digest:' + ymd, action: 'email the morning digest', target: OWNER(), detail: { day: ymd, held: d.held, classes: d.classes } },
        () => send(OWNER(), `Alimun yesterday: ${d.held} of ${d.classes} classes held`, d.html).then(() => ({})), tellOwner);
      await recordRun(sb, 'vercel:cron-digest', r !== 'failed', { day: ymd, result: r });
      return res.status(200).json({ day: ymd, result: r });
    }
    if (/^interview-(hours|invite|decide|state|book|join)$/.test(action)) return await interviewAction(action, req, res, sb);
    if (/^trial-(mine|answer|rate|rate-link|file|slots|schedule|invite|cancel|decide)$/.test(action)) return await trialAction(action, req, res, sb);
    if (action === 'checkin-link') {
      /* One click from the reminder email: signed for this class date and this teacher */
      const sid = String(req.query.s || ''), uid = String(req.query.u || ''), back = (q) => { res.statusCode = 302; res.setHeader('Location', `${mail.SITE}/app/teach?checkin=${q}#/`); return res.end(); };
      if (!UUID.test(sid) || !UUID.test(uid) || !mail.checkLinkSig(`checkin:${sid}:${uid}`, String(req.query.sig || ''))) return back('bad');
      const { data: s } = await sb.from('sessions').select(SESSION_COLS).eq('id', sid).maybeSingle();
      if (!s) return back('bad');
      const ok = await mayCheckIn(sb, s, uid);
      if (ok !== 'ok') return back(ok);
      await checkIn(sb, s, 'email');
      return back('done');
    }
    if (action === 'checkin') {
      /* From the teacher's dashboard (the teacher's own sign-in) */
      if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
      const h = req.headers.authorization || '';
      const { data: who } = h.startsWith('Bearer ') ? await sb.auth.getUser(h.slice(7)) : { data: null };
      if (!who || !who.user) return res.status(401).json({ error: 'sign in' });
      const b0 = body(req) || {};
      if (!UUID.test(String(b0.session || ''))) return res.status(400).json({ error: 'bad session' });
      const { data: s } = await sb.from('sessions').select(SESSION_COLS).eq('id', b0.session).maybeSingle();
      if (!s) return res.status(404).json({ error: 'no such class date' });
      const ok = await mayCheckIn(sb, s, who.user.id);
      if (ok !== 'ok') return res.status(409).json({ error: ok });
      return res.status(200).json({ checked_in_at: await checkIn(sb, s, 'button') });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
    const me = await adminOf(req, sb);
    if (!me) return res.status(403).json({ error: 'admins only' });
    const b = body(req) || {};
    if (action === 'email-send') return await emailSend(req, res, sb, me, b);
    if (action === 'automation-set') {
      const name = String(b.name || '');
      const { data: a } = await sb.from('automations').select('name').eq('name', name).maybeSingle();
      if (!a) return res.status(404).json({ error: 'no such automation' });
      const patch = { updated_at: new Date().toISOString(), updated_by: me.id };
      if (typeof b.enabled === 'boolean') { patch.enabled = b.enabled; if (b.enabled) Object.assign(patch, { paused_at: null, paused_reason: null, consecutive_failures: 0 }); }
      if (typeof b.dry_run === 'boolean') patch.dry_run = b.dry_run;
      if (Number.isInteger(b.daily_cap) && b.daily_cap >= 0 && b.daily_cap <= 10000) patch.daily_cap = b.daily_cap;
      const { error } = await sb.from('automations').update(patch).eq('name', name);
      if (error) throw new Error(error.message);
      await sb.from('automation_log').insert({ automation: name, key: 'switch:' + Date.now(), action: 'changed by an admin', target: me.email, detail: patch, ok: true });
      return res.status(200).json({ ok: true });
    }
    if (action === 'verify-session') {
      if (!UUID.test(String(b.session || ''))) return res.status(400).json({ error: 'bad session' });
      const { data: s } = await sb.from('sessions').select(SESSION_COLS).eq('id', b.session).maybeSingle();
      if (!s) return res.status(404).json({ error: 'no such class date' });
      const v = await CV.verifySession(sb, s, Date.now());
      return res.status(200).json({ outcome: v.outcome, settled: v.settled, learners: v.learnersPresent, minutes_late: v.minutesLate, meetings: v.meetings, people: v.people.length });
    }
    if (action === 'record-start' || action === 'record-stop') {
      /* Only admins record (the check above); teachers have no way to (owner, 13 Nov 2026) */
      if (!UUID.test(String(b.session || ''))) return res.status(400).json({ error: 'bad session' });
      const { data: s } = await sb.from('sessions').select(SESSION_COLS).eq('id', b.session).maybeSingle();
      if (!s) return res.status(404).json({ error: 'no such class date' });
      const room = CV.roomName(s), co = s.cohorts || {}, startMs = new Date(s.scheduled_at).getTime(), endMs = startMs + (co.class_minutes || 60) * MIN;
      if (action === 'record-stop') {
        await REC.stop(room);
        await sb.from('automation_log').insert({ automation: 'recording-guard', key: 'stop:' + Date.now(), action: 'an admin stopped a recording', target: me.email, session_id: s.id, ok: true });
        return res.status(200).json({ ok: true });
      }
      if (Date.now() < startMs - 15 * MIN || Date.now() > endMs + 90 * MIN) return res.status(409).json({ error: 'The class is not on now.' });
      const here = await CV.presentNow(room);
      if (!here.length) return res.status(409).json({ error: 'Nobody is in the room yet.' });
      const seconds = Math.max(15 * 60, Math.min(3 * 3600, (endMs + 15 * MIN - Date.now()) / 1000));
      const { data: row, error } = await sb.from('class_recordings').insert({ session_id: s.id, room, kind: 'full', requested_by: me.id }).select('id').single();
      if (error) throw new Error(error.message);
      try { await REC.start(room, seconds); } catch (e) { await sb.from('class_recordings').update({ start_error: String(e.message).slice(0, 300) }).eq('id', row.id); return res.status(502).json({ error: e.message }); }
      return res.status(200).json({ ok: true, minutes: Math.round(seconds / 60) });
    }
    if (action === 'recording-link') {
      if (!UUID.test(String(b.id || ''))) return res.status(400).json({ error: 'bad recording' });
      const { data: r } = await sb.from('class_recordings').select('id, daily_recording_id, deleted_at').eq('id', b.id).maybeSingle();
      if (!r || !r.daily_recording_id) return res.status(404).json({ error: 'This recording is not ready yet.' });
      if (r.deleted_at) return res.status(410).json({ error: 'This recording was deleted.' });
      const l = await REC.link(r.daily_recording_id);
      await sb.from('recording_views').insert({ recording_id: r.id, viewer: me.id, viewer_email: me.email });
      return res.status(200).json(l);
    }
    if (action === 'recording-keep') {
      if (!UUID.test(String(b.id || ''))) return res.status(400).json({ error: 'bad recording' });
      const { error } = await sb.from('class_recordings').update({ keep: b.keep === true, keep_note: typeof b.note === 'string' ? b.note.slice(0, 300) : null }).eq('id', b.id);
      if (error) throw new Error(error.message);
      await sb.from('automation_log').insert({ automation: 'recording-cleanup', key: 'keep:' + b.id + ':' + Date.now(), action: b.keep === true ? 'an admin marked a recording to keep' : 'an admin let a recording be deleted when due', target: me.email, detail: { recording: b.id, note: b.note || null }, ok: true });
      return res.status(200).json({ ok: true });
    }
    if (action === 'digest-now') {
      const ymd = parisDay(-1), d = await digestHtml(sb, ymd);
      await send(OWNER(), `[Now] Alimun yesterday: ${d.held} of ${d.classes} classes held`, d.html);
      await sb.from('automation_log').insert({ automation: 'daily-digest', key: 'now:' + Date.now(), action: 'digest sent on request', target: me.email, detail: { day: ymd }, ok: true });
      return res.status(200).json({ ok: true, day: ymd });
    }
    return res.status(400).json({ error: 'unknown action' });
  } catch (e) {
    console.error('[ops]', action, e);
    if (action.startsWith('cron-')) await recordRun(sb, 'vercel:' + action, false, { error: String(e && e.message) });
    return res.status(500).json({ error: String((e && e.message) || 'server error') });
  }
};

module.exports._test = { dayBounds, parisDay };

/* Error alerts (25 Nov 2026): a request that ends in a 5xx or crashes is kept as a problem and the owner is told (api/_lib/alerts.js) */
module.exports = require('./_lib/alerts.js').watch('ops', module.exports);
