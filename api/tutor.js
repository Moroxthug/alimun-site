/**
 * ============================================================
 *  ALIMUN — /api/tutor
 *  Vercel Serverless Function (Node.js runtime)
 *
 *  The tutor in the student dashboard (docs/AI_TUTOR_PLAN.md). Part 1: the time.
 *    GET  ?action=status       (student JWT) — the student's tutor time: the free
 *                              10 minutes (given the first time), this month's plan
 *                              minutes and bought or added time; the plan's monthly
 *                              minutes and when they renew. Brings the balance up to
 *                              date (public.tutor_refresh). Part 6: also when the
 *                              soonest bought minutes expire and each plan's
 *                              monthly minutes (the out-of-time screen).
 *    POST ?action=admin-grant  (admin JWT) — { student, minutes, note }: adds (or
 *                              removes, never below zero) bought-or-added time for a
 *                              student, written to the time ledger with the admin.
 *
 *  Part 2: the written tutor beside a whiteboard (api/_lib/tutor-brain.js holds
 *  the instructions, the provider call and the checks on every reply).
 *    POST ?action=start   { ui } — resumes the open session if its last turn was
 *                         under 10 minutes ago, otherwise closes it and starts one;
 *                         402 no_time when nothing is left. Returns the session,
 *                         its messages and the board.
 *    POST ?action=turn    { session, text } or { session, answer: { message, results } }
 *                         — one student turn and the tutor's reply. Charges the time
 *                         since the previous turn (5 to 90 seconds); when the time
 *                         runs out the reply is the closing one and the session ends.
 *                         If the tutor cannot answer, the seconds come back.
 *  Part 3: voice (api/_lib/tutor-voice.js). A turn can be { session, audio, mime }: a recording
 *  of at most about 30 seconds, turned into text by Groq Whisper in the language being learned
 *  and never stored; that text is the student's turn.
 *    POST ?action=voice   { session, message } — the tutor's voice (audio/mpeg) for one of the
 *                         tutor's stored messages in an open session: the server's text, never
 *                         the browser's; once per message; 402 no_time when no time is left.
 *                         No clock of its own: the turn's time already counts it.
 *  Part 4: pronunciation (api/_lib/tutor-pron.js), shown only when Azure is configured. A tutor reply may set a
 *  sentence to say aloud (tutor_messages.pron).
 *    POST ?action=pronounce { session, message, audio, mime: 'audio/wav' } — the student saying the sentence of the
 *                         session's latest tutor message (the sentence is read from the database, never the browser),
 *                         scored by Azure; the recording is dropped, never stored. The score is stored as the student's
 *                         turn and the tutor answers it like any turn (praise, the sound to work on, the sentence again
 *                         until it is right). 402 no_time when no time is left; the turn's time counts it.
 *    POST ?action=voice   { session, message, slow: true } — the sentence to say, spoken slowly; once per message.
 *  Part 7: the live call (api/_lib/tutor-live.js): the student talks with the tutor they picked through Google's
 *  Gemini Live API, the browser holding a one-use pass whose setup (instructions, voice) is built here and locked.
 *    POST ?action=live-start { tutor, ui, session?, handle? } — opens (or reopens) the session and returns the pass,
 *                         at most 10 minutes and never past the time left; 402 no_time when nothing is left. Reopening
 *                         charges any time the previous pass covered that ticks did not.
 *    POST ?action=live-tick  { session, lines } — every 30 seconds of the call: charges the time since the last tick
 *                         (at most 45 seconds), stores what was said (Google's transcripts) and answers { seconds }, or
 *                         { stop: 'no_time' | 'budget' } to end the call.
 *  Part 7 B: the board in the call. Google's function calls go through the server before they reach the board:
 *    POST ?action=live-board  { session, calls: [{ id, name, args }] } — board_write, set_exercise, say_this checked
 *                         like the written tutor's replies, stored as tutor messages, the board updated; answers
 *                         { results, messages, board }. No time of its own (the ticks count the call).
 *    POST ?action=live-answer { session, answer: { message, results } } — the student's results on a board exercise,
 *                         stored as their turn; answers { tell }, the line the browser passes on to the tutor.
 *    POST ?action=pronounce   with live: true — scores the sentence of a say_this card and answers { mine, tell }
 *                         without a written reply and without charging (the call's ticks count the time).
 *    POST ?action=end     { session } — ends it: the summary, the words and the
 *                         tutor's memory are written.
 *  Part 5: connected to the dashboard. Every session, written or live, ends in finish(): the session's words go into the
 *  student's flashcards (vocab_reviews.source = 'tutor'), and a set is left in Practice ("From your tutor", tutor_sets):
 *  exercises, a listening (a short text with questions), sentences to say aloud and a writing task.
 *    POST ?action=set-audio { set } — the listening of one of the student's sets in the tutor's voice: made once (Google
 *                         Cloud, the tutor's daily budget, not the student's minutes), kept in the private bucket
 *                         tutor-audio, answered as a signed link valid for an hour.
 *  Part 5b: start and live-start take { lesson }: the class notes the student chose to go over, checked here against
 *  their own classes (published, at most 14 days old, until the class's next lesson); the tutor starts from that lesson.
 *    POST ?action=forget  — deletes what the tutor remembers, every session and the sets left in Practice.
 *                         Past sessions, transcripts and the memory are read by
 *                         the dashboard straight from the database (own rows).
 *
 *  Time is counted and taken only here, through the database functions of
 *  supabase/migrations/202610262000_tutor_time.sql (service role); the browser
 *  only reads its own balance. Sessions, transcripts and memory:
 *  supabase/migrations/202610262200_tutor_sessions.sql.
 * ============================================================
 */

const { createClient } = require('@supabase/supabase-js');
const { planActive } = require('./_lib/plan.js');
const brain = require('./_lib/tutor-brain.js');
const voice = require('./_lib/tutor-voice.js');
const pron = require('./_lib/tutor-pron.js');
const live = require('./_lib/tutor-live.js');
const cascade = require('./_lib/tutor-cascade.js');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_GRANT_MINUTES = 600;
const PAID_TIERS = ['community', 'focused', 'intensive', 'private'];

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch (e) { return null; }
}

async function requireAuth(req, supabase) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ') || !supabase) return null;
  const { data, error } = await supabase.auth.getUser(h.slice(7));
  if (error || !data?.user) return null;
  return data.user;
}

/** First moment of next month, UTC: when this month's plan minutes renew. */
function nextMonthUtc() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString();
}

function balanceOf(t) {
  const free = t.free_seconds || 0, plan = t.plan_seconds || 0, credit = t.credit_seconds || 0;
  return { free, plan, credit, total: free + plan + credit };
}

// ── status ──────────────────────────────────────────────────

async function handleStatus(req, res, supabase, user) {
  if (!user.email_confirmed_at) return res.status(403).json({ error: 'Confirm your email first', reason: 'email' });
  const { data: profile, error: pErr } = await supabase
    .from('student_profiles').select('id, tier').eq('user_id', user.id).maybeSingle();
  if (pErr) return res.status(500).json({ error: 'Could not load your profile' });
  if (!profile) return res.status(404).json({ error: 'No student profile', reason: 'no_profile' });

  const { data: t, error } = await supabase.rpc('tutor_refresh', { p_student: profile.id });
  if (error || !t) {
    console.error('[Tutor] refresh failed:', error?.message);
    return res.status(500).json({ error: 'Could not load your tutor time' });
  }
  const [{ data: allMinutes }, { data: lots }] = await Promise.all([
    supabase.from('tutor_plan_minutes').select('tier, minutes_per_month'),
    supabase.from('tutor_credit_lots').select('left_seconds, expires_at').eq('student_id', profile.id).gt('left_seconds', 0)
      .not('expires_at', 'is', null).order('expires_at', { ascending: true }).limit(1),
  ]);
  const m = (allMinutes || []).find((x) => x.tier === profile.tier);
  const plans = {};
  (allMinutes || []).forEach((x) => { if (PAID_TIERS.includes(x.tier)) plans[x.tier] = x.minutes_per_month; });
  const soon = (lots || [])[0];
  const fb = await feedbackState(supabase, profile.id);
  return res.status(200).json({
    seconds: balanceOf(t),
    // The 3-minute feedback banner: seconds used with the tutor so far, and whether it was answered
    feedback: fb,
    // Part 6: bought time expires 12 months after the purchase; the lot that expires first
    expiring: soon ? { seconds: soon.left_seconds, at: soon.expires_at } : null,
    // The monthly minutes of each plan, for the out-of-time screen
    plans,
    plan: {
      tier: profile.tier,
      minutes_per_month: m?.minutes_per_month || 0,
      // The minutes this month actually counts (none when the subscription is not active)
      granted_seconds: t.plan_granted || 0,
      period: t.plan_period,
      renews_at: nextMonthUtc(),
    },
    open: brain.configured(),
    listen: voice.listenConfigured(),
    voice: voice.voiceConfigured(),
    pron: pron.configured(),
    live: live.configured() && brain.configured() && await liveAllowed(supabase, user),
    // The cascade call, the owner's test version (admins and the listed testers only)
    cascade_test: cascade.configured() && brain.configured() && await isVoiceTester(supabase, user),
  });
}

// ── feedback ────────────────────────────────────────────────
// Owner, 12 Nov 2026: after 3 minutes with the tutor the learner is asked how it is going and what to improve;
// answering once adds 5 minutes (tutor_add_credit, reason 'feedback'). One answer per learner (tutor_feedback's key).

const FEEDBACK_AFTER = 180, FEEDBACK_GIFT = 300;
const MOODS = ['great', 'good', 'meh'];

async function feedbackState(supabase, profileId) {
  const [{ data: used }, { data: done }] = await Promise.all([
    supabase.from('tutor_sessions').select('seconds_used').eq('student_id', profileId).limit(1000),
    supabase.from('tutor_feedback').select('created_at').eq('student_id', profileId).maybeSingle(),
  ]);
  const seconds = (used || []).reduce((a, r) => a + (r.seconds_used || 0), 0);
  return { used: seconds, after: FEEDBACK_AFTER, gift: FEEDBACK_GIFT, done: !!done };
}

async function handleFeedback(req, res, supabase, user) {
  const body = parseBody(req);
  if (!body) return res.status(400).json({ error: 'Bad request' });
  const mood = String(body.mood || '');
  if (!MOODS.includes(mood)) return res.status(400).json({ error: 'Choose how it is going', reason: 'mood' });
  const improve = String(body.improve || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 1000) || null;
  const ui = /^[a-z]{2}$/.test(String(body.ui || '')) ? String(body.ui) : null;
  const { data: profile } = await supabase.from('student_profiles').select('id').eq('user_id', user.id).maybeSingle();
  if (!profile) return res.status(404).json({ error: 'No student profile', reason: 'no_profile' });
  const st = await feedbackState(supabase, profile.id);
  if (st.done) return res.status(409).json({ error: 'Already answered', reason: 'done' });
  // A little slack for the time a live call has used since its last tick
  if (st.used < FEEDBACK_AFTER - 45) return res.status(403).json({ error: 'Not yet', reason: 'early' });
  const { error: insErr } = await supabase.from('tutor_feedback').insert({
    student_id: profile.id, mood, improve, minutes_used: Math.round(st.used / 60), seconds_added: FEEDBACK_GIFT, ui_lang: ui,
  });
  if (insErr) {
    if (insErr.code === '23505') return res.status(409).json({ error: 'Already answered', reason: 'done' });
    console.error('[Tutor] feedback insert failed:', insErr.message);
    return res.status(500).json({ error: 'Could not save your answer' });
  }
  const { error: gErr } = await supabase.rpc('tutor_add_credit', {
    p_student: profile.id, p_seconds: FEEDBACK_GIFT, p_reason: 'feedback', p_stripe_session: null, p_note: 'Tutor feedback', p_by: null,
  });
  if (gErr) {
    // The answer is kept; the minutes are added again by hand from the admin page if this ever fails
    console.error('[Tutor] feedback gift failed:', gErr.message);
    await supabase.from('tutor_feedback').update({ seconds_added: 0 }).eq('student_id', profile.id);
    return res.status(200).json({ saved: true, added: 0, seconds: await balance(supabase, profile.id) });
  }
  return res.status(200).json({ saved: true, added: FEEDBACK_GIFT, seconds: await balance(supabase, profile.id) });
}

// ── admin-grant ─────────────────────────────────────────────

async function handleAdminGrant(req, res, supabase, user) {
  if (user.app_metadata?.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  const body = parseBody(req);
  if (!body) return res.status(400).json({ error: 'Invalid JSON' });
  const student = String(body.student || '');
  const minutes = Number(body.minutes);
  if (!UUID_RE.test(student)) return res.status(400).json({ error: 'Invalid student' });
  if (!Number.isInteger(minutes) || minutes === 0 || Math.abs(minutes) > MAX_GRANT_MINUTES) {
    return res.status(400).json({ error: `Minutes must be a whole number between -${MAX_GRANT_MINUTES} and ${MAX_GRANT_MINUTES}, not 0` });
  }
  const note = String(body.note || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 300) || null;

  const { data: exists, error: sErr } = await supabase.from('student_profiles').select('id').eq('id', student).maybeSingle();
  if (sErr) return res.status(500).json({ error: 'Could not load the student' });
  if (!exists) return res.status(404).json({ error: 'Student not found' });

  const { data: added, error } = await supabase.rpc('tutor_add_credit', {
    p_student: student, p_seconds: minutes * 60, p_reason: 'admin', p_stripe_session: null, p_note: note, p_by: user.id,
  });
  if (error) {
    console.error('[Tutor] admin grant failed:', error.message);
    return res.status(500).json({ error: 'Could not change the time' });
  }
  const { data: t } = await supabase.from('tutor_time').select('free_seconds, plan_seconds, credit_seconds').eq('student_id', student).maybeSingle();
  return res.status(200).json({ added_seconds: added || 0, seconds: t ? balanceOf(t) : null });
}

// ── Sessions (part 2) ───────────────────────────────────────

const UI_LANGS = ['en', 'es', 'fr', 'ma', 'de', 'pt', 'zh', 'ar', 'it'];
const IDLE_MS = 10 * 60 * 1000;       // a session with no turn for 10 minutes is over
const MIN_CHARGE = 5, MAX_CHARGE = 90; // seconds charged per turn: the time since the previous one, within these bounds
const HISTORY = 16;                    // messages of the session the tutor sees again
const MAX_TEXT = 1200;                 // characters a student may write in one turn

/* A few turns a minute per student and server instance, on top of the time it costs */
const recentTurns = new Map();
function tooFast(userId) {
  const now = Date.now(), hits = (recentTurns.get(userId) || []).filter((t) => t > now - 60000);
  if (hits.length >= 20) { recentTurns.set(userId, hits); return true; }
  hits.push(now); recentTurns.set(userId, hits);
  return false;
}

async function studentOf(supabase, user) {
  const { data, error } = await supabase.from('student_profiles')
    .select('id, full_name, language, level, goal_track, goal_timeframe, placement, stripe_subscription_status, plan_given_until').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  return data;
}
function clean(s, n) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b-\u001f]+/g, ' ').replace(/<\/?(school|student)[^>]*>/gi, '').trim().slice(0, n); }
function totalOf(t) { return (t.free_seconds || 0) + (t.plan_seconds || 0) + (t.credit_seconds || 0); }

/** A stored message as the browser sees it */
function outMessage(m) {
  return { id: m.id, role: m.role, text: m.text || '', board: m.board || [], exercise: m.exercise || null, result: m.result || null, at: m.created_at,
    spoken: !!m.spoken, voiced: !!m.voiced_at, pron: m.pron || null, slow_voiced: !!m.pron_voiced_at };
}
/** A stored message as the model sees it again */
function forModel(m) {
  if (m.role === 'tutor') return { role: 'assistant', content: JSON.stringify(Object.assign({ say: m.text || '', board: m.board || [], exercise: m.exercise || null }, m.pron ? { say_aloud: m.pron } : {})).slice(0, 4000) };
  if (m.result && m.result.pron) return { role: 'user', content: pron.forTutor(m.result.pron) };
  if (m.result && m.result.lines) return { role: 'user', content: 'My answers to the exercise: ' + m.result.lines.join(' ') };
  return { role: 'user', content: (m.spoken ? '[spoken] ' : '') + (m.text || '') };
}
function schoolNote(text) { return { role: 'user', content: '<school>' + text + '</school>' }; }

const MSG_COLS = 'id, role, text, board, exercise, result, spoken, voiced_at, pron, pron_voiced_at, created_at';
async function sessionOf(supabase, profileId, id) {
  if (!UUID_RE.test(String(id || ''))) return null;
  const { data } = await supabase.from('tutor_sessions').select('*').eq('id', id).eq('student_id', profileId).maybeSingle();
  return data || null;
}
async function messagesOf(supabase, sessionId, limit) {
  const { data } = await supabase.from('tutor_messages').select(MSG_COLS)
    .eq('session_id', sessionId).order('created_at', { ascending: false }).limit(limit);
  return (data || []).reverse();
}
async function balance(supabase, profileId) {
  const { data } = await supabase.from('tutor_time').select('free_seconds, plan_seconds, credit_seconds').eq('student_id', profileId).maybeSingle();
  return data ? totalOf(data) : 0;
}

function brainError(res, e) {
  if (e && e.code === 'budget') return res.status(503).json({ error: 'The tutor is resting for today. Please come back tomorrow.', reason: 'budget' });
  console.error('[Tutor] model:', e && (e.code + ' ' + (e.message || '')));
  return res.status(502).json({ error: 'The tutor could not answer. Please try again.', reason: e && e.code === 'unreadable' ? 'unreadable' : 'provider' });
}

/** One reply from the tutor: instructions and brief built here, the session's last messages, then the task. Checked. */
async function tutorReply(supabase, user, profile, session, history, notes) {
  const canPron = pron.configured();
  const sys = brain.systemFor(session, await brain.brief(supabase, profile, { lessonId: session.lesson_id }), { pron: canPron });
  const msgs = history.map(forModel).concat(notes.map(schoolNote));
  // The conversation must start with a user turn for every provider
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  const raw = await brain.callModel(supabase, user.id, 'tutor_turn', sys + '\nLines inside <school> tags come from Alimun\'s system: follow them.' +
    '\nA student message that starts with [spoken] was said aloud and written down by speech recognition: do not correct its spelling, capitals or punctuation; react to the words and the grammar, and if something seems misheard, ask.', msgs, { maxTokens: 2500, temperature: 0.6 });
  const reply = brain.cleanReply(raw, { pron: canPron ? pron.cleanSentence : null });
  if (!reply) throw { code: 'unreadable' };
  return reply;
}
async function saveReply(supabase, session, profileId, reply, extra) {
  const { data: msg, error } = await supabase.from('tutor_messages').insert({
    session_id: session.id, student_id: profileId, role: 'tutor', text: reply.say, board: reply.board, exercise: reply.exercise, pron: reply.pron || null,
  }).select(MSG_COLS).single();
  if (error) throw error;
  const board = brain.applyBoard(session.board, reply.board);
  await supabase.from('tutor_sessions').update(Object.assign({ board, last_turn_at: new Date().toISOString() }, extra || {})).eq('id', session.id);
  return { msg: outMessage(msg), board };
}

/**
 * A live call's time its pass covered that no tick counted (a closed tab, a lost connection, a browser that stopped
 * ticking): charged before the session is reopened, ended or closed for being idle, so skipping ticks gains nothing.
 */
async function chargeUnticked(supabase, profileId, session) {
  if (!session.live_until) return 0;
  const until = Math.min(Date.now(), Date.parse(session.live_until));
  const secs = Math.round((until - Date.parse(session.last_turn_at)) / 1000);
  if (!(secs >= 1)) return 0;
  const { data: ch } = await supabase.rpc('tutor_charge', { p_student: profileId, p_seconds: Math.min(secs, live.PASS_SECONDS), p_session: session.id });
  const charged = ch && ch[0] ? ch[0].charged : 0;
  session.seconds_used = (session.seconds_used || 0) + charged;
  session.last_turn_at = new Date(until).toISOString();
  await supabase.from('tutor_sessions').update({ seconds_used: session.seconds_used, last_turn_at: session.last_turn_at }).eq('id', session.id);
  return charged;
}
/** Closes a session found idle or left open: the uncounted time of a live call first, then the summary */
async function closeStale(supabase, user, profileId, session) {
  await chargeUnticked(supabase, profileId, session);
  return finish(supabase, user, session);
}

/**
 * Part 5: the session's words into the student's flashcards, marked as the tutor's (a word already there stays as it is),
 * and, for a session going over a class lesson (part 5b), that lesson's words too. Returns how many cards were added.
 */
async function addTutorWords(supabase, session, words) {
  const seen = {}, rows = [];
  const push = (w, m, ex, note) => {
    const word = String(w || '').replace(/\*\*?/g, '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 200), key = word.toLowerCase();
    if (!word || seen[key]) return;
    seen[key] = true;
    rows.push(Object.assign({ student_id: session.student_id, word, word_key: key, definition: String(m || '').trim().slice(0, 500) || null, example: String(ex || '').trim().slice(0, 500) || null },
      note ? { source_note_id: note } : { source: 'tutor' }));
  };
  (words || []).forEach((w) => push(w.w, w.m));
  if (session.lesson_id) {
    const lesson = await brain.lessonOpen(supabase, session.student_id, session.lesson_id, { started: true });
    (lesson && Array.isArray(lesson.vocabulary) ? lesson.vocabulary : []).slice(0, 40).forEach((v) => push(v && v.word, v && v.definition, v && v.example, lesson.id));
  }
  if (!rows.length) return 0;
  const { data, error } = await supabase.from('vocab_reviews').upsert(rows, { onConflict: 'student_id,word_key', ignoreDuplicates: true }).select('id');
  if (error) { console.error('[Tutor] words to flashcards:', error.message); return 0; }
  return (data || []).length;
}
/** Part 5: the practice left after a session, once per session. Returns { id, title } or null. */
async function saveSet(supabase, session, practice, title) {
  if (!practice) return null;
  const items = { blocks: practice.blocks, listen: practice.listen, speak: practice.speak, write: practice.write };
  const { data, error } = await supabase.from('tutor_sets').insert({
    student_id: session.student_id, session_id: session.id, title: practice.title || title || 'Practice', language: session.language, level: session.level, items,
  }).select('id, title').single();
  if (!error) return data;
  if (error.code !== '23505') console.error('[Tutor] practice set:', error.message);
  const { data: had } = await supabase.from('tutor_sets').select('id, title').eq('session_id', session.id).maybeSingle();
  return had || null;
}

/**
 * Ends a session, written or live: the summary, words and memory are written when there was a conversation, the words go
 * into the flashcards and, after at least two turns from the student, a practice set is left (part 5). Never throws.
 */
async function finish(supabase, user, session) {
  const patch = { ended_at: session.ended_at || new Date().toISOString() };
  let out = null;
  try {
    if (session.turns > 0 && !session.summary) {
      const msgs = await messagesOf(supabase, session.id, 60);
      const transcript = msgs.map((m) => (m.role === 'tutor' ? 'Tutor: ' + (m.text || '') + (m.exercise ? ' [exercise: ' + m.exercise.kind + ']' : '')
        : 'Student: ' + (m.result && m.result.pron ? pron.forTutor(m.result.pron) : m.result && m.result.lines ? m.result.lines.join(' ') : m.text || ''))).join('\n').slice(-12000);
      const { data: mem } = await supabase.from('tutor_memory').select('notes').eq('student_id', session.student_id).maybeSingle();
      // The summary and the practice are written side by side from the same transcript
      const [sumR, prR] = await Promise.allSettled([
        brain.callModel(supabase, user.id, 'tutor_summary', 'You write short, accurate session notes for a language school. Reply with JSON only.',
          [{ role: 'user', content: brain.summaryPrompt(session, transcript, mem && mem.notes) }], { maxTokens: 2000, temperature: 0.3 }),
        session.turns >= 2 ? brain.callModel(supabase, user.id, 'tutor_practice', 'You write practice material for a language school. Reply with JSON only.',
          [{ role: 'user', content: brain.practicePrompt(session, transcript) }], { maxTokens: 4000, temperature: 0.4 }) : Promise.resolve(null),
      ]);
      if (sumR.status === 'rejected') throw sumR.reason;
      out = brain.cleanSummary(sumR.value);
      Object.assign(patch, { title: out.title, summary: out.summary, topics: out.topics, words: out.words });
      await supabase.from('tutor_memory').upsert({ student_id: session.student_id, notes: out.memory, updated_at: new Date().toISOString() }, { onConflict: 'student_id' });
      out.cards = await addTutorWords(supabase, session, out.words);
      if (prR.status === 'rejected') console.error('[Tutor] practice failed:', prR.reason && (prR.reason.code || prR.reason.message));
      out.set = prR.status === 'fulfilled' && prR.value ? await saveSet(supabase, session, brain.cleanPractice(prR.value), out.title) : null;
    }
  } catch (e) {
    console.error('[Tutor] summary failed:', e && (e.code || e.message));
  }
  await supabase.from('tutor_sessions').update(patch).eq('id', session.id);
  return out;
}

// ── start ───────────────────────────────────────────────────

async function handleStart(req, res, supabase, user) {
  if (!brain.configured()) return res.status(501).json({ error: 'The tutor is not configured', reason: 'not_configured' });
  if (!user.email_confirmed_at) return res.status(403).json({ error: 'Confirm your email first', reason: 'email' });
  const body = parseBody(req) || {};
  const ui = UI_LANGS.includes(body.ui) ? body.ui : 'en';
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile', reason: 'no_profile' });
  if (tooFast(user.id)) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  // Part 5b: a lesson to go over, checked against the student's own classes
  let lesson = null;
  if (body.lesson != null) {
    lesson = await brain.lessonOpen(supabase, profile.id, body.lesson);
    if (!lesson) return res.status(404).json({ error: 'This lesson can no longer be gone over with the tutor.', reason: 'lesson_closed' });
  }

  const { data: open } = await supabase.from('tutor_sessions').select('*').eq('student_id', profile.id).is('ended_at', null).maybeSingle();
  if (open && Date.now() - Date.parse(open.last_turn_at) < IDLE_MS && (!lesson || open.lesson_id === lesson.id)) {
    const msgs = await messagesOf(supabase, open.id, 40);
    return res.status(200).json({ session: { id: open.id, started_at: open.started_at, lesson: open.lesson_id }, messages: msgs.map(outMessage), board: open.board || [], seconds: await balance(supabase, profile.id), resumed: true });
  }
  if (open) await closeStale(supabase, user, profile.id, open);

  const { data: t, error: rErr } = await supabase.rpc('tutor_refresh', { p_student: profile.id });
  if (rErr || !t) return res.status(500).json({ error: 'Could not load your tutor time' });
  if (totalOf(t) <= 0) return res.status(402).json({ error: 'No tutor time left', reason: 'no_time' });

  const level = String(profile.level || '').slice(0, 2) || null;
  const { data: session, error: sErr } = await supabase.from('tutor_sessions')
    .insert({ student_id: profile.id, language: profile.language || 'English', level, ui, lesson_id: lesson ? lesson.id : null }).select('*').single();
  if (sErr) return res.status(409).json({ error: 'A session is already open. Please reload.', reason: 'open' });

  const { data: ch } = await supabase.rpc('tutor_charge', { p_student: profile.id, p_seconds: MIN_CHARGE, p_session: session.id });
  const charged = ch && ch[0] ? ch[0].charged : 0;
  try {
    const { data: lastDone } = await supabase.from('tutor_sessions').select('id').eq('student_id', profile.id).not('ended_at', 'is', null).limit(1);
    const reply = await tutorReply(supabase, user, profile, session, [], [lesson ? brain.LESSON_TASK : brain.openingTask(!(lastDone && lastDone.length))]);
    const saved = await saveReply(supabase, session, profile.id, reply, { seconds_used: charged });
    return res.status(200).json({ session: { id: session.id, started_at: session.started_at, lesson: session.lesson_id }, messages: [saved.msg], board: saved.board, seconds: ch && ch[0] ? ch[0].remaining : totalOf(t) });
  } catch (e) {
    // Nothing happened: the session goes and the seconds come back
    await supabase.from('tutor_sessions').delete().eq('id', session.id);
    if (charged > 0) await supabase.rpc('tutor_add_credit', { p_student: profile.id, p_seconds: charged, p_reason: 'refund', p_stripe_session: null, p_note: 'tutor did not answer', p_by: null });
    return brainError(res, e);
  }
}

// ── turn ────────────────────────────────────────────────────

/** The student's results on the exercise of one of the session's tutor messages, as stored and told to the tutor, or null */
async function exerciseResult(supabase, session, answer) {
  const { data: ex } = UUID_RE.test(String(answer.message || '')) ? await supabase.from('tutor_messages').select('id, exercise')
    .eq('id', answer.message).eq('session_id', session.id).eq('role', 'tutor').maybeSingle() : { data: null };
  if (!ex || !ex.exercise) return null;
  const results = Array.isArray(answer.results) ? answer.results.slice(0, 10) : [];
  const items = ex.exercise.items || ex.exercise.pairs || [];
  const lines = items.map((it, i) => {
    const r = results.find((x) => x && Number(x.i) === i);
    const what = Array.isArray(it) ? it[0] + ' = ' + it[1] : it.q || it.s || (Array.isArray(it.o) ? it.o.join(' / ') : it.a) || '';
    return `"${clean(what, 120)}": ${!r ? 'not answered' : r.ok ? 'right first time' : 'wrong at first' + (r.given ? ' (wrote "' + clean(r.given, 80) + '")' : '')}.`;
  });
  return { message: ex.id, right: results.filter((x) => x && x.ok).length, total: items.length, lines };
}

async function handleTurn(req, res, supabase, user) {
  if (!brain.configured()) return res.status(501).json({ error: 'The tutor is not configured', reason: 'not_configured' });
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  if (tooFast(user.id)) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  const session = await sessionOf(supabase, profile.id, body.session);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.ended_at || Date.now() - Date.parse(session.last_turn_at) >= IDLE_MS) {
    if (!session.ended_at) await closeStale(supabase, user, profile.id, session);
    return res.status(409).json({ error: 'This session has ended.', reason: 'ended' });
  }

  // What the student sends: a message, or their results on the exercise of one of the tutor's messages
  const row = { session_id: session.id, student_id: profile.id, role: 'student' };
  if (body.answer && typeof body.answer === 'object') {
    row.result = await exerciseResult(supabase, session, body.answer);
    if (!row.result) return res.status(400).json({ error: 'No such exercise' });
  } else if (body.audio != null) {
    // Said aloud: the recording becomes text here and is dropped; it never reaches the database
    if (!voice.listenConfigured()) return res.status(501).json({ error: 'Listening is not configured', reason: 'listen_off' });
    const a = voice.readAudio(body);
    if (a.reason) return res.status(a.reason === 'audio_long' ? 413 : 400).json({ error: 'This recording cannot be used', reason: a.reason });
    let heard;
    try { heard = await voice.listen(supabase, user.id, { audio: a.audio, mime: a.mime, language: profile.language }); } catch (e) {
      if (e && e.code === 'budget') return brainError(res, e);
      console.error('[Tutor] listen:', e && (e.code + ' ' + (e.message || '')));
      return res.status(502).json({ error: 'The recording could not be understood. Please try again or write.', reason: 'listen' });
    }
    const text = clean(heard, MAX_TEXT);
    if (!text) return res.status(422).json({ error: 'Nothing was heard. Please try again.', reason: 'unheard' });
    row.text = text;
    row.spoken = true;
  } else {
    const text = clean(body.text, MAX_TEXT);
    if (!text) return res.status(400).json({ error: 'Write something first' });
    row.text = text;
  }

  // A paying learner's written turns count against a daily message limit (written_tutor_daily_messages, 60), not their
  // voice minutes (docs/LAUNCH_PRICING_SPEC.md section 10). Spoken turns, and everyone else's turns, use time as before.
  let charged = 0, remaining;
  if (!row.spoken && planActive(profile)) {
    const sent = await writtenToday(supabase, profile.id);
    if (sent >= await writtenLimit(supabase)) return res.status(429).json({ error: 'That is all the written messages for today', reason: 'daily_messages' });
    remaining = await balance(supabase, profile.id);
  } else {
    // The time since the previous turn, within 5 to 90 seconds
    const gap = Math.round((Date.now() - Date.parse(session.last_turn_at)) / 1000);
    const want = Math.max(MIN_CHARGE, Math.min(MAX_CHARGE, gap));
    const { data: ch, error: cErr } = await supabase.rpc('tutor_charge', { p_student: profile.id, p_seconds: want, p_session: session.id });
    if (cErr || !ch || !ch[0]) return res.status(500).json({ error: 'Could not count your time' });
    charged = ch[0].charged; remaining = ch[0].remaining;
    if (charged <= 0) {
      await finish(supabase, user, session);
      return res.status(402).json({ error: 'No tutor time left', reason: outOfTime(remaining) });
    }
  }

  const { data: saved, error: mErr } = await supabase.from('tutor_messages').insert(row).select(MSG_COLS).single();
  if (mErr) return res.status(500).json({ error: 'Could not save your message' });
  const closing = charged > 0 && remaining <= 0;
  try {
    const history = await messagesOf(supabase, session.id, HISTORY);
    const reply = await tutorReply(supabase, user, profile, session, history, closing ? [brain.CLOSING_TASK] : []);
    if (closing) { reply.exercise = null; reply.pron = null; }
    const out = await saveReply(supabase, session, profile.id, reply, { seconds_used: session.seconds_used + charged, turns: session.turns + 1 });
    let summary = null;
    if (closing) summary = await finish(supabase, user, Object.assign({}, session, { turns: session.turns + 1 }));
    return res.status(200).json({ mine: outMessage(saved), message: out.msg, board: out.board, seconds: remaining, ended: closing, summary });
  } catch (e) {
    await supabase.from('tutor_messages').delete().eq('id', saved.id);
    if (charged > 0) await supabase.rpc('tutor_add_credit', { p_student: profile.id, p_seconds: charged, p_reason: 'refund', p_stripe_session: null, p_note: 'tutor did not answer', p_by: null });
    return brainError(res, e);
  }
}

/** Why a charge of nothing stopped the learner: their daily voice cap, or no time left at all. */
function outOfTime(remaining) { return remaining > 0 ? 'daily_cap' : 'no_time'; }
/** The learner's written messages to the tutor today (UTC). */
async function writtenToday(supabase, studentId) {
  const since = new Date(); since.setUTCHours(0, 0, 0, 0);
  const { count } = await supabase.from('tutor_messages').select('id', { count: 'exact', head: true })
    .eq('student_id', studentId).eq('role', 'student').eq('spoken', false).gte('created_at', since.toISOString());
  return count || 0;
}
let writtenSetting = null;
async function writtenLimit(supabase) {
  if (!writtenSetting || Date.now() - writtenSetting.at > 600000) {
    let n = 60;
    try { const { data } = await supabase.from('app_settings').select('value').eq('key', 'written_tutor_daily_messages').maybeSingle(); n = parseInt(data && data.value, 10) || 60; } catch (e) { /* 60 */ }
    writtenSetting = { at: Date.now(), value: n };
  }
  return writtenSetting.value;
}

// ── end ─────────────────────────────────────────────────────

async function handleEnd(req, res, supabase, user) {
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  const session = await sessionOf(supabase, profile.id, body.session);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.ended_at) {
    const { data: had } = await supabase.from('tutor_sets').select('id, title').eq('session_id', session.id).maybeSingle();
    return res.status(200).json({ title: session.title, summary: session.summary, words: session.words, set: had || null, seconds: await balance(supabase, profile.id) });
  }
  // A live call: everything since the last tick that its pass covered; a written session: the last stretch, up to 90 seconds
  if (session.live_until) await chargeUnticked(supabase, profile.id, session);
  const gap = Math.min(MAX_CHARGE, Math.round((Date.now() - Date.parse(session.last_turn_at)) / 1000));
  if (!session.live_until && gap >= 1 && Date.now() - Date.parse(session.last_turn_at) < IDLE_MS) {
    const { data: ch } = await supabase.rpc('tutor_charge', { p_student: profile.id, p_seconds: gap, p_session: session.id });
    if (ch && ch[0]) await supabase.from('tutor_sessions').update({ seconds_used: session.seconds_used + ch[0].charged }).eq('id', session.id);
  }
  const out = await finish(supabase, user, session);
  return res.status(200).json({ title: out && out.title, summary: out && out.summary, words: out ? out.words : [], cards: out ? out.cards || 0 : 0, set: out ? out.set || null : null,
    seconds: await balance(supabase, profile.id) });
}

// ── voice (part 3) ──────────────────────────────────────────

async function handleVoice(req, res, supabase, user) {
  if (!voice.voiceConfigured()) return res.status(501).json({ error: 'The voice is not configured', reason: 'voice_off' });
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  if (tooFast(user.id)) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  const session = await sessionOf(supabase, profile.id, body.session);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.ended_at || Date.now() - Date.parse(session.last_turn_at) >= IDLE_MS) return res.status(409).json({ error: 'This session has ended.', reason: 'ended' });
  // The voice stops when the time runs out (the closing reply stays written)
  if (await balance(supabase, profile.id) <= 0) return res.status(402).json({ error: 'No tutor time left', reason: 'no_time' });
  if (!UUID_RE.test(String(body.message || ''))) return res.status(400).json({ error: 'Invalid message' });
  // slow: the sentence set to say aloud (part 4), spoken slowly; otherwise what the tutor said
  const slow = body.slow === true, col = slow ? 'pron_voiced_at' : 'voiced_at';

  // Claimed once: only while the column is still empty, so a message is spoken (and paid for) one time
  const { data: claimed, error: cErr } = await supabase.from('tutor_messages').update({ [col]: new Date().toISOString() })
    .eq('id', body.message).eq('session_id', session.id).eq('role', 'tutor').is(col, null).select('id, text, pron');
  if (cErr) return res.status(500).json({ error: 'Could not load the message' });
  const msg = claimed && claimed[0];
  if (!msg) {
    const { data: was } = await supabase.from('tutor_messages').select('id').eq('id', body.message).eq('session_id', session.id).eq('role', 'tutor').maybeSingle();
    return was ? res.status(409).json({ error: 'Already spoken', reason: 'voiced' }) : res.status(404).json({ error: 'Message not found' });
  }
  const release = () => supabase.from('tutor_messages').update({ [col]: null }).eq('id', msg.id);
  const text = slow ? msg.pron : msg.text;
  if (!String(text || '').trim()) { await release(); return res.status(400).json({ error: 'Nothing to say', reason: 'empty' }); }
  try {
    const out = await voice.speak(supabase, user.id, text, { slow });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-Alimun-Voice', out.voice);
    return res.status(200).send(out.mp3);
  } catch (e) {
    await release();
    if (e && e.code === 'budget') return brainError(res, e);
    console.error('[Tutor] voice:', e && (e.code + ' ' + (e.message || '')));
    return res.status(502).json({ error: 'The voice is not available right now.', reason: 'voice' });
  }
}

// ── pronounce (part 4) ──────────────────────────────────────

async function handlePronounce(req, res, supabase, user) {
  if (!pron.configured()) return res.status(501).json({ error: 'Pronunciation is not configured', reason: 'pron_off' });
  if (!brain.configured()) return res.status(501).json({ error: 'The tutor is not configured', reason: 'not_configured' });
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  if (tooFast(user.id)) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  const session = await sessionOf(supabase, profile.id, body.session);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.ended_at || Date.now() - Date.parse(session.last_turn_at) >= IDLE_MS) {
    if (!session.ended_at) await closeStale(supabase, user, profile.id, session);
    return res.status(409).json({ error: 'This session has ended.', reason: 'ended' });
  }
  // The sentence comes from the database: the session's latest tutor message, which must have set one
  if (!UUID_RE.test(String(body.message || ''))) return res.status(400).json({ error: 'Invalid message' });
  // In a live call the transcript lines come after the card, so the open sentence is the latest one set
  const liveMode = body.live === true && session.mode === 'live';
  let q = supabase.from('tutor_messages').select('id, pron').eq('session_id', session.id).eq('role', 'tutor');
  if (liveMode) q = q.not('pron', 'is', null);
  const { data: latest } = await q.order('created_at', { ascending: false }).limit(1);
  const target = latest && latest[0];
  if (!target || target.id !== body.message || !target.pron) return res.status(409).json({ error: 'This sentence is no longer open', reason: 'pron_closed' });
  const a = pron.readWav(body);
  if (a.reason) return res.status(a.reason === 'audio_long' ? 413 : 400).json({ error: 'This recording cannot be used', reason: a.reason });
  // Nothing is scored without time left
  if (await balance(supabase, profile.id) <= 0) { await finish(supabase, user, session); return res.status(402).json({ error: 'No tutor time left', reason: 'no_time' }); }

  // Scored by Azure and dropped: the recording never reaches the database
  let scored;
  try { scored = await pron.score(supabase, user.id, { audio: a.audio, seconds: a.seconds, sentence: target.pron, language: session.language }); } catch (e) {
    if (e && e.code === 'budget') return brainError(res, e);
    if (e && e.code === 'unheard') return res.status(422).json({ error: 'Nothing was heard. Please try again.', reason: 'unheard' });
    console.error('[Tutor] pronounce:', e && (e.code + ' ' + (e.message || '')));
    return res.status(502).json({ error: 'Your pronunciation could not be scored. Please try again.', reason: 'pron' });
  }

  if (liveMode) {
    const { data: savedLive, error: lErr } = await supabase.from('tutor_messages').insert({
      session_id: session.id, student_id: profile.id, role: 'student', text: clean(scored.heard, MAX_TEXT), spoken: true, result: { message: target.id, pron: scored },
    }).select(MSG_COLS).single();
    if (lErr) return res.status(500).json({ error: 'Could not save your attempt' });
    return res.status(200).json({ mine: outMessage(savedLive), tell: pron.forTutor(scored), seconds: await balance(supabase, profile.id) });
  }
  // The time since the previous turn, within 5 to 90 seconds, like any turn
  const gap = Math.round((Date.now() - Date.parse(session.last_turn_at)) / 1000);
  const { data: ch, error: cErr } = await supabase.rpc('tutor_charge', { p_student: profile.id, p_seconds: Math.max(MIN_CHARGE, Math.min(MAX_CHARGE, gap)), p_session: session.id });
  if (cErr || !ch || !ch[0]) return res.status(500).json({ error: 'Could not count your time' });
  const { charged, remaining } = ch[0];
  if (charged <= 0) {
    await finish(supabase, user, session);
    return res.status(402).json({ error: 'No tutor time left', reason: outOfTime(remaining) });
  }
  const { data: saved, error: mErr } = await supabase.from('tutor_messages').insert({
    session_id: session.id, student_id: profile.id, role: 'student', text: clean(scored.heard, MAX_TEXT), spoken: true, result: { message: target.id, pron: scored },
  }).select(MSG_COLS).single();
  if (mErr) return res.status(500).json({ error: 'Could not save your attempt' });
  const closing = remaining <= 0;
  const turns = { seconds_used: session.seconds_used + charged, turns: session.turns + 1 };
  try {
    const history = await messagesOf(supabase, session.id, HISTORY);
    const reply = await tutorReply(supabase, user, profile, session, history, closing ? [brain.CLOSING_TASK] : []);
    if (closing) { reply.exercise = null; reply.pron = null; }
    const out = await saveReply(supabase, session, profile.id, reply, turns);
    let summary = null;
    if (closing) summary = await finish(supabase, user, Object.assign({}, session, { turns: session.turns + 1 }));
    return res.status(200).json({ mine: outMessage(saved), message: out.msg, board: out.board, seconds: remaining, ended: closing, summary });
  } catch (e) {
    // The score stays (Azure has scored it and the student sees it); only the tutor's answer is missing, and the
    // sentence stays open to try again
    await supabase.from('tutor_sessions').update(Object.assign({ last_turn_at: new Date().toISOString() }, turns)).eq('id', session.id);
    if (closing) await finish(supabase, user, Object.assign({}, session, { turns: session.turns + 1 }));
    const why = e && e.code === 'budget' ? 'budget' : 'provider';
    if (why === 'provider') console.error('[Tutor] model after pronounce:', e && (e.code + ' ' + (e.message || '')));
    return res.status(200).json({ mine: outMessage(saved), message: null, board: session.board || [], seconds: remaining, ended: closing, summary: null, reply_error: why });
  }
}

// ── live call (part 7) ──────────────────────────────────────

const LIVE_TICK_MAX = 45;  // seconds charged per tick at most (ticks come every 30 seconds)

/* Who may call: admins always; students when app_settings tutor_live is 'all' (the owner switches it on once the
   Privacy page names the live call). Read at most once a minute. */
let liveSetting = null;
async function liveAllowed(supabase, user) {
  if (user.app_metadata?.role === 'admin') return true;
  if (!liveSetting || liveSetting.at < Date.now() - 60000) {
    let v = 'admins';
    try { const { data } = await supabase.from('app_settings').select('value').eq('key', 'tutor_live').maybeSingle(); v = String(data && data.value || 'admins').trim().toLowerCase(); } catch (e) { /* admins only */ }
    liveSetting = { at: Date.now(), value: v };
  }
  return liveSetting.value === 'all';
}

/* The cheaper call is a test (owner, 12 Nov 2026: "not in production as we need to test it out"): admins, and the people
   whose emails are listed in app_settings tutor_cascade_testers (comma separated, empty by default), may use it.
   Read at most once a minute. */
let testerSetting = null;
async function isVoiceTester(supabase, user) {
  if (user.app_metadata?.role === 'admin') return true;
  const email = String(user.email || '').trim().toLowerCase();
  if (!email) return false;
  if (!testerSetting || testerSetting.at < Date.now() - 60000) {
    let list = [];
    try {
      const { data } = await supabase.from('app_settings').select('value').eq('key', 'tutor_cascade_testers').maybeSingle();
      list = String(data && data.value || '').toLowerCase().split(/[\s,;]+/).filter((x) => x.includes('@'));
    } catch (e) { /* admins only */ }
    testerSetting = { at: Date.now(), list };
  }
  return testerSetting.list.includes(email);
}

/** Records the estimated cost of live seconds under the tutor's daily budget. Throws { code: 'budget' | 'unavailable' }.
    pass: the row of a new pass to Google (counted by passAllowed). */
async function liveCost(supabase, userId, seconds, pass) {
  const cost = Math.round(seconds * live.LIVE_USD_PER_SEC * 1e6) / 1e6;
  const row = await brain.reserve(supabase, userId, 'tutor_live', cost);
  await supabase.from('ai_usage').update({ provider: 'gemini', model: pass ? PASS_MODEL : live.LIVE_MODEL + ' (estimate)', input_tokens: 0, output_tokens: 0, cost_usd: cost, success: true, error: null }).eq('id', row.id);
}

/* Audit P5-01: a pass is a connection to Google that stays usable until it expires, whatever the server does next, and
   the call's time is counted by the clock, once. A browser that asked for pass after pass (reopening its session, or
   ending it and starting another) held several calls at the same time for the price of one, outside the tutor's budget.
   The browser asks for a new pass when one is about to expire, when Google moves it (goAway), when the line drops and
   when the conversation has grown (a fresh connection every few minutes): at most PASS_MAX_WINDOW passes in 10 minutes
   and PASS_MAX_MINUTE in one minute per learner, well above that. */
const PASS_MODEL = live.LIVE_MODEL + ' (pass)';
const PASS_WINDOW_MS = 10 * 60 * 1000, PASS_MAX_WINDOW = 8, PASS_MAX_MINUTE = 3;
function passAllowed(times, now) {
  const recent = (times || []).map((t) => Date.parse(t)).filter((t) => t > now - PASS_WINDOW_MS);
  return recent.length < PASS_MAX_WINDOW && recent.filter((t) => t > now - 60000).length < PASS_MAX_MINUTE;
}
/** Whether this learner may have one more pass now. Throws { code: 'unavailable' } when it cannot be read (fails closed). */
async function mayHavePass(supabase, userId) {
  const now = Date.now();
  const { data, error } = await supabase.from('ai_usage').select('created_at').eq('user_id', userId).eq('action', 'tutor_live').eq('model', PASS_MODEL)
    .gte('created_at', new Date(now - PASS_WINDOW_MS).toISOString()).limit(50);
  if (error) throw { code: 'unavailable', message: error.message };
  return passAllowed((data || []).map((r) => r.created_at), now);
}

async function handleLiveStart(req, res, supabase, user) {
  if (!live.configured() || !brain.configured()) return res.status(501).json({ error: 'The live tutor is not configured', reason: 'live_off' });
  if (!(await liveAllowed(supabase, user))) return res.status(403).json({ error: 'The live tutor is not open yet', reason: 'live_off' });
  if (!user.email_confirmed_at) return res.status(403).json({ error: 'Confirm your email first', reason: 'email' });
  const body = parseBody(req) || {};
  const ui = UI_LANGS.includes(body.ui) ? body.ui : 'en';
  const tutor = live.tutorOf(body.tutor);
  // The engine: Google's live model, or the cascade test version (admins and testers only, api/_lib/tutor-cascade.js)
  const engine = body.engine === 'cascade' && cascade.configured() && await isVoiceTester(supabase, user) ? 'cascade' : 'live';
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile', reason: 'no_profile' });
  if (tooFast(user.id)) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  // Part 5b: a lesson to go over (a new call only; reopening a pass keeps the session's own lesson)
  let lesson = null;
  if (body.lesson != null && !body.session) {
    lesson = await brain.lessonOpen(supabase, profile.id, body.lesson);
    if (!lesson) return res.status(404).json({ error: 'This lesson can no longer be gone over with the tutor.', reason: 'lesson_closed' });
  }

  const now = Date.now();
  let session = null, created = false, charged = 0;
  const { data: open } = await supabase.from('tutor_sessions').select('*').eq('student_id', profile.id).is('ended_at', null).maybeSingle();
  const lastAt = (x) => Math.max(Date.parse(x.last_turn_at), x.live_until ? Math.min(now, Date.parse(x.live_until)) : 0);
  if (open && now - lastAt(open) < IDLE_MS && (!lesson || open.lesson_id === lesson.id) && (open.engine || 'live') === engine) {
    session = open;
    // Time the previous pass covered that no tick counted (a closed tab, a lost connection, skipped ticks)
    await chargeUnticked(supabase, profile.id, open);
  } else {
    if (open) await closeStale(supabase, user, profile.id, open);
    const { data: t, error: rErr } = await supabase.rpc('tutor_refresh', { p_student: profile.id });
    if (rErr || !t) return res.status(500).json({ error: 'Could not load your tutor time' });
    if (totalOf(t) <= 0) return res.status(402).json({ error: 'No tutor time left', reason: 'no_time' });
    const level = String(profile.level || '').slice(0, 2) || null;
    const { data: s, error: sErr } = await supabase.from('tutor_sessions')
      .insert({ student_id: profile.id, language: profile.language || 'English', level, ui, tutor, mode: 'live', engine, lesson_id: lesson ? lesson.id : null }).select('*').single();
    if (sErr) return res.status(409).json({ error: 'A session is already open. Please reload.', reason: 'open' });
    session = s; created = true;
    const { data: ch } = await supabase.rpc('tutor_charge', { p_student: profile.id, p_seconds: MIN_CHARGE, p_session: session.id });
    charged = ch && ch[0] ? ch[0].charged : 0;
  }
  const remaining = await balance(supabase, profile.id);
  const undo = async () => {
    if (created) {
      await supabase.from('tutor_sessions').delete().eq('id', session.id);
      if (charged > 0) await supabase.rpc('tutor_add_credit', { p_student: profile.id, p_seconds: charged, p_reason: 'refund', p_stripe_session: null, p_note: 'live call did not start', p_by: null });
    }
  };
  if (remaining <= 0) {
    await supabase.from('tutor_sessions').update({ seconds_used: (session.seconds_used || 0) + charged, live_until: null }).eq('id', session.id);
    await finish(supabase, user, session);
    return res.status(402).json({ error: 'No tutor time left', reason: 'no_time' });
  }
  if (created && charged <= 0) {
    await undo();
    return res.status(402).json({ error: 'That is all the voice practice for today', reason: 'daily_cap' });
  }

  if (engine === 'cascade') {
    // No pass to Google: the browser sends each turn to ?action=cascade-turn. The call's time is counted by ticks as usual.
    const expires = new Date(now + Math.max(30, Math.min(live.PASS_SECONDS, remaining + 60)) * 1000).toISOString();
    await supabase.from('tutor_sessions').update({ tutor, mode: 'live', live_until: expires, last_turn_at: new Date().toISOString(), seconds_used: (session.seconds_used || 0) + charged }).eq('id', session.id);
    return res.status(200).json({ session: { id: session.id, started_at: session.started_at }, fresh: created, engine, token: null, url: null, model: 'cascade', tutor, voice: null,
      expires, pass_seconds: Math.round((Date.parse(expires) - now) / 1000), seconds: remaining, turn: { manual: true, silence_ms: cascadeSilence(session.level) }, pron_check: pron.configured() });
  }
  try {
    if (!(await mayHavePass(supabase, user.id))) {
      await undo();
      return res.status(429).json({ error: 'Too many calls were started. Please wait a few minutes.', reason: 'passes' });
    }
    await liveCost(supabase, user.id, created ? MIN_CHARGE : Math.max(charged, 1), true);
    // A new pass for an open call (a dropped line, or the browser moving to a fresh connection to keep the conversation
    // Google re-reads short): the call so far as text, the last 30 lines
    const history = created ? '' : (await messagesOf(supabase, session.id, 30))
      .map((m) => ({ who: m.role === 'tutor' ? 'Tutor: ' : 'Student: ', text: clean(m.result && m.result.pron ? pron.forTutor(m.result.pron) : m.result && m.result.lines ? m.result.lines.join(' ') : m.text, 400) }))
      .filter((x) => x.text).map((x) => x.who + x.text).join('\n');
    const pronDrill = pron.configured();
    const instructions = live.instructionsFor(session, await brain.brief(supabase, profile, { lessonId: session.lesson_id }), tutor, history, pronDrill, remaining);
    const pass = await live.token({ instructions, tutor, handle: live.cleanHandle(body.handle), seconds: remaining + 60, pronDrill, level: session.level, languages: live.languagesFor(session.language, session.ui || ui) });
    await supabase.from('tutor_sessions').update({
      tutor, mode: 'live', live_until: pass.expires, last_turn_at: new Date().toISOString(), seconds_used: (session.seconds_used || 0) + charged,
    }).eq('id', session.id);
    return res.status(200).json({ session: { id: session.id, started_at: session.started_at }, fresh: created, token: pass.token, url: pass.url, model: pass.model,
      tutor, voice: pass.voice, expires: pass.expires, pass_seconds: pass.seconds, seconds: remaining, turn: pass.turn, pron_check: pronDrill && !!(pass.turn && pass.turn.manual) });
  } catch (e) {
    await undo();
    if (e && e.code === 'budget') return brainError(res, e);
    console.error('[Tutor] live start:', e && (e.code + ' ' + (e.message || '')));
    return res.status(502).json({ error: 'The live call could not start. Please try again or write to your tutor.', reason: 'live' });
  }
}

async function handleLiveTick(req, res, supabase, user) {
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  if (tooFast(user.id)) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  const session = await sessionOf(supabase, profile.id, body.session);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.ended_at) return res.status(409).json({ error: 'This session has ended.', reason: 'ended' });
  const now = Date.now();
  if (!session.live_until || now > Date.parse(session.live_until) + 60000) return res.status(409).json({ error: 'The live call has ended.', reason: 'ended' });

  const gap = Math.round((now - Date.parse(session.last_turn_at)) / 1000);
  let charged = 0, remaining = null;
  if (gap >= 1) {
    const { data: ch, error: cErr } = await supabase.rpc('tutor_charge', { p_student: profile.id, p_seconds: Math.min(gap, LIVE_TICK_MAX), p_session: session.id });
    if (cErr || !ch || !ch[0]) return res.status(500).json({ error: 'Could not count your time' });
    charged = ch[0].charged; remaining = ch[0].remaining;
  } else remaining = await balance(supabase, profile.id);

  const lines = live.cleanLines(body.lines);
  if (lines.length) {
    const t0 = now - lines.length;
    await supabase.from('tutor_messages').insert(lines.map((l, i) => ({
      session_id: session.id, student_id: profile.id, role: l.role, text: l.text, spoken: true, created_at: new Date(t0 + i).toISOString(),
    })));
  }
  const turns = session.turns + lines.filter((l) => l.role === 'student').length;
  const patch = { seconds_used: session.seconds_used + charged, turns, last_turn_at: new Date(now).toISOString() };
  // Google's token counts for this stretch of the call (measurement only, at most 400 a session)
  const usage = live.cleanUsage(body.usage);
  if (usage.length) patch.live_usage = (Array.isArray(session.live_usage) ? session.live_usage : []).concat(usage).slice(0, 400);
  await supabase.from('tutor_sessions').update(patch).eq('id', session.id);

  let stop = null;
  if (charged > 0) {
    // A cascade call's steps record their own costs (tutor_listen, tutor_turn, tutor_voice)
    if (session.engine !== 'cascade') try { await liveCost(supabase, user.id, charged); } catch (e) { if (e && e.code === 'budget') stop = 'budget'; }
  }
  if (remaining <= 0) stop = 'no_time';
  else if (gap >= 1 && charged <= 0) stop = 'daily_cap';
  if (stop) {
    await supabase.from('tutor_sessions').update({ live_until: null }).eq('id', session.id);
    const summary = stop === 'no_time' || stop === 'daily_cap' ? await finish(supabase, user, Object.assign({}, session, { turns })) : null;
    return res.status(200).json({ seconds: Math.max(0, remaining), stop, summary });
  }
  return res.status(200).json({ seconds: remaining });
}

/** An open live session of this student for board and answer calls, or a response already sent */
async function liveSession(req, res, supabase, user) {
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { res.status(500).json({ error: 'Could not load your profile' }); return null; }
  if (!profile) { res.status(404).json({ error: 'No student profile' }); return null; }
  if (tooFast(user.id)) { res.status(429).json({ error: 'Too many requests. Please wait a moment.' }); return null; }
  const session = await sessionOf(supabase, profile.id, body.session);
  if (!session) { res.status(404).json({ error: 'Session not found' }); return null; }
  if (session.ended_at || !session.live_until || Date.now() > Date.parse(session.live_until) + 60000) { res.status(409).json({ error: 'The live call has ended.', reason: 'ended' }); return null; }
  return { body, profile, session };
}

/* The pronunciation of each turn of a live call (its own limit: a student talking fast says more than the 20 a minute
   other actions get). The recording goes to Azure and is dropped; nothing is stored but the cost. */
const recentPron = new Map();
async function handleLivePron(req, res, supabase, user) {
  if (!pron.configured()) return res.status(501).json({ error: 'Pronunciation is not configured', reason: 'pron_off' });
  const now = Date.now(), hits = (recentPron.get(user.id) || []).filter((t) => t > now - 60000);
  if (hits.length >= 30) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  hits.push(now); recentPron.set(user.id, hits);
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  const session = await sessionOf(supabase, profile.id, body.session);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.ended_at || session.mode !== 'live' || !session.live_until || now > Date.parse(session.live_until) + 60000) return res.status(409).json({ error: 'The live call has ended.', reason: 'ended' });
  const text = pron.cleanTurn(body.text);
  if (!text) return res.status(200).json({ note: null });
  const a = pron.readWav(body);
  if (a.reason) return res.status(a.reason === 'audio_long' ? 413 : 400).json({ error: 'This recording cannot be used', reason: a.reason });
  let scored;
  try { scored = await pron.score(supabase, user.id, { audio: a.audio, seconds: a.seconds, sentence: text, language: session.language }); } catch (e) {
    if (e && (e.code === 'unheard' || e.code === 'budget')) return res.status(200).json({ note: null });
    console.error('[Tutor] live pron:', e && (e.code + ' ' + (e.message || '')));
    return res.status(502).json({ error: 'Not checked', reason: 'pron' });
  }
  return res.status(200).json({ note: pron.forLive(scored) });
}

/* One turn of a cascade call (api/_lib/tutor-cascade.js): the student's recording (16 kHz WAV) or a line from the page
   (the call's opening, an exercise or pronunciation result), then the tutor's reply stored and spoken.
   Answers { heard, say, audio (24 kHz PCM, base64), messages, board, ms, usd }. */
const recentCascade = new Map();
/* The pause before a cascade call answers: shorter than the live call's, because an answer the student talks over
   before hearing it is dropped and taken out of the conversation (js/app/tutor-live.js cascadeLink) */
/* The page's speech filter already holds the sound back about 240 ms, so this is the wait after that: about 1.1 s at
   A1 and A2, 0.9 s at B1 and 0.75 s above in all from the student's last sound */
function cascadeSilence(level) { return (['A1', 'A2'].includes(level) ? 1100 : level === 'B1' ? 900 : 750) - 240; }
/* The student's brief for a cascade call, built once per call (it does not change during it) and kept 15 minutes:
   the same instructions every turn also let Google reuse what it has read */
const briefCache = new Map();
async function callBrief(supabase, profile, session) {
  const hit = briefCache.get(session.id);
  if (hit && hit.at > Date.now() - 900000) return hit.brief;
  const b = await brain.brief(supabase, profile, { lessonId: session.lesson_id });
  briefCache.set(session.id, { at: Date.now(), brief: b });
  if (briefCache.size > 200) briefCache.delete(briefCache.keys().next().value);
  return b;
}
async function handleCascadeTurn(req, res, supabase, user) {
  if (!cascade.configured() || !brain.configured()) return res.status(501).json({ error: 'Not configured', reason: 'cascade_off' });
  if (!(await isVoiceTester(supabase, user))) return res.status(403).json({ error: 'Forbidden' });
  const now = Date.now(), hits = (recentCascade.get(user.id) || []).filter((x) => x > now - 60000);
  if (hits.length >= 30) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  hits.push(now); recentCascade.set(user.id, hits);
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  const session = await sessionOf(supabase, profile.id, body.session);
  if (!session) return res.status(404).json({ error: 'Session not found' });
  if (session.ended_at || session.engine !== 'cascade' || !session.live_until || now > Date.parse(session.live_until) + 60000) return res.status(409).json({ error: 'The call has ended.', reason: 'ended' });
  const ms = {}, t0 = Date.now();
  // What the tutor needs, loaded while the student's words are being written down (the brief once per call)
  const ctxP = Promise.all([
    callBrief(supabase, profile, session),
    messagesOf(supabase, session.id, 30),
    balance(supabase, profile.id),
  ]);
  ctxP.catch(() => {});

  // The answer the student talked over before hearing it is taken out of the conversation
  if (body.unheard === true) {
    const { data: lastMsg } = await supabase.from('tutor_messages').select('id, role').eq('session_id', session.id).order('created_at', { ascending: false }).limit(1);
    if (lastMsg && lastMsg[0] && lastMsg[0].role === 'tutor') await supabase.from('tutor_messages').delete().eq('id', lastMsg[0].id);
  }

  // The student's words, forced to the course language, with the tutor's last line as a hint of what may come
  let heard = '';
  if (body.audio) {
    const a = pron.readWav(body);
    if (a.reason) return res.status(a.reason === 'audio_long' ? 413 : 400).json({ error: 'This recording cannot be used', reason: a.reason });
    const hint = clean(body.hint, 400);
    try { heard = clean(await voice.listen(supabase, user.id, { audio: a.audio, mime: 'audio/wav', language: session.language, prompt: hint, strict: true }), MAX_TEXT); } catch (e) {
      if (e && e.code === 'budget') return brainError(res, e);
      return res.status(502).json({ error: 'Not heard', reason: 'listen' });
    }
    ms.listen = Date.now() - t0;
    if (!/\p{L}/u.test(heard)) return res.status(200).json({ heard: '', ms });
  }
  // Lines from the page: Alimun's own (in <school> tags) or the student's result, already stored by its own action
  const line = clean(body.text, 2000);
  const notes = (Array.isArray(body.notes) ? body.notes : []).slice(0, 4).map((n) => clean(n, 600)).filter(Boolean);
  if (!heard && !line) return res.status(400).json({ error: 'Nothing to answer' });
  const saveHeard = heard ? supabase.from('tutor_messages').insert({ session_id: session.id, student_id: profile.id, role: 'student', text: heard, spoken: true }) : null;

  // From here the answer streams as lines of JSON: what was heard, the voice piece by piece as soon as each sentence
  // is written, then the board and the full text. The voice starts on the first sentence instead of the whole answer.
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  const write = (o) => { try { res.write(JSON.stringify(o) + '\n'); } catch (e) { /* the page went away */ } };
  if (heard) write({ t: 'heard', heard });

  const t1 = Date.now();
  let reply = null, voiceRow = null, chars = 0, idx = 0, sent = 0, chain = Promise.resolve(), firstAudio = 0, voiceErr = null;
  const tutorName = session.tutor || 'lena';
  const voiceP = cascade.voiceFor(tutorName, session.language, session.level);
  voiceP.catch(() => {});
  // A piece of what is said, spoken as soon as it is complete and sent in order
  const speakSeg = (seg) => {
    const text = cascade.speakable(seg);
    if (!text) return;
    chars += text.length;
    const i = idx++;
    const p = (async () => {
      if (!voiceRow) voiceRow = cascade.voiceReserve(supabase, user.id);
      await voiceRow;
      return cascade.speakPiece(text, await voiceP);
    })();
    p.catch(() => {});
    chain = chain.then(() => p.then((buf) => {
      if (!firstAudio) firstAudio = Date.now() - t0;
      write({ t: 'audio', i, audio: buf.toString('base64') });
    }, (e) => { voiceErr = voiceErr || (e && (e.message || e.code)) || 'voice'; }));
  };
  const onSay = (said, closed) => {
    const cut = cascade.cutAt(said, sent, closed);
    if (cut > sent) { speakSeg(said.slice(sent, cut)); sent = cut; }
  };
  try {
    const [studentBrief, past, remaining] = await ctxP;
    const sys = cascade.systemFor(session, studentBrief, tutorName, pron.configured());
    const history = body.unheard === true && past.length && past[past.length - 1].role === 'tutor' ? past.slice(0, -1) : past;
    const msgs = history.map(forModel);
    if (heard) msgs.push({ role: 'user', content: '[spoken] ' + heard });
    msgs.push(...notes.map(schoolNote));
    if (line) {
      const school = /^<school>([\s\S]*)<\/school>$/.exec(String(body.text || '').trim());
      const last = history[history.length - 1];
      if (school) msgs.push(schoolNote(clean(school[1], 2000)));
      else if (!(last && last.role === 'student' && last.result)) msgs.push({ role: 'user', content: line });
    }
    msgs.push(schoolNote(cascade.timeNote(remaining)));
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    const out = await cascade.streamThink(supabase, user.id, sys, msgs, onSay);
    reply = brain.cleanReply(out.raw, { pron: pron.configured() ? pron.cleanSentence : null });
    if (!reply) throw { code: 'unreadable' };
    ms.model = out.model;
  } catch (e) {
    console.error('[Tutor] cascade turn:', e && (e.code + ' ' + (e.message || '')));
    await chain;
    write({ t: 'error', reason: e && e.code === 'budget' ? 'budget' : 'provider' });
    return res.end();
  }
  ms.think = Date.now() - t1;
  // The text of "say" was cleaned after it was spoken: anything still unspoken (no sentence end) is spoken now
  if (sent === 0 && reply.say) speakSeg(reply.say);
  if (saveHeard) await saveHeard;

  // Stored like a written reply, without touching last_turn_at: the ticks count the call's time from it
  const { data: msgRow } = await supabase.from('tutor_messages').insert({
    session_id: session.id, student_id: profile.id, role: 'tutor', text: reply.say, board: reply.board, exercise: reply.exercise, pron: reply.pron || null,
  }).select(MSG_COLS).single();
  const board = brain.applyBoard(session.board, reply.board);
  if (reply.board.length) await supabase.from('tutor_sessions').update({ board }).eq('id', session.id);
  const shown = msgRow && (reply.board.length || reply.exercise || reply.pron);
  write({ t: 'board', messages: shown ? [outMessage(msgRow)] : [], board, say: reply.say });

  await chain;
  ms.first_audio = firstAudio; ms.total = Date.now() - t0;
  // Kept with the call for the engine comparison (Admin, AI spend): how long each step of this turn took
  try {
    const timing = { t: 'cascade', at: new Date().toISOString(), listen: ms.listen || 0, think: ms.think || 0, first_audio: firstAudio || 0, total: ms.total };
    await supabase.from('tutor_sessions').update({ live_usage: (Array.isArray(session.live_usage) ? session.live_usage : []).concat([timing]).slice(-400) }).eq('id', session.id);
  } catch (e) { /* measurement only */ }
  if (voiceRow) {
    const row = await voiceRow.catch(() => null);
    if (row) await cascade.voiceSettle(supabase, row, { chars, voice: (await voiceP.catch(() => ({}))).name, ms: ms.total - ms.think, error: voiceErr });
  }
  if (voiceErr) console.error('[Tutor] cascade voice:', voiceErr);
  write({ t: 'done', say: reply.say, ms, usd: await callSpent(supabase, user.id, session.started_at) });
  return res.end();
}
/** What this call has cost so far: every tutor step of this user since the call started (the test call's cost line) */
async function callSpent(supabase, userId, since) {
  const { data } = await supabase.from('ai_usage').select('cost_usd').eq('user_id', userId).like('action', 'tutor%').neq('action', 'tutor_live').gte('created_at', since);
  return Math.round((data || []).reduce((n, x) => n + Number(x.cost_usd || 0), 0) * 1e6) / 1e6;
}

async function handleLiveBoard(req, res, supabase, user) {
  const ctx = await liveSession(req, res, supabase, user);
  if (!ctx) return;
  const { body, profile, session } = ctx;
  const calls = (Array.isArray(body.calls) ? body.calls : []).slice(0, 4);
  if (!calls.length) return res.status(400).json({ error: 'No board calls' });
  const results = [], messages = [];
  let board = session.board || [];
  for (const c of calls) {
    const id = String(c && c.id || '').slice(0, 100), name = String(c && c.name || ''), args = c && typeof c.args === 'object' && c.args ? c.args : {};
    let row = null, error = null;
    if (name === 'board_write') {
      const ops = brain.cleanBoard(args.ops);
      if (ops.length) row = { board: ops }; else error = 'Nothing could be written: use the operations as described.';
    } else if (name === 'set_exercise') {
      const ex = brain.cleanExercise(live.exerciseOf(args));
      if (ex) row = { board: [], exercise: ex }; else error = 'The exercise did not pass the checks: 3 to 5 items in the format described, with the right answers.';
    } else if (name === 'say_this') {
      const sentence = pron.configured() ? pron.cleanSentence(args.sentence) : '';
      if (sentence) row = { board: [], pron: sentence }; else error = pron.configured() ? 'Use one sentence of at most 15 words, with letters and no markup.' : 'Pronunciation scoring is not available.';
    } else error = 'Unknown tool.';
    if (row) {
      const { data: msg, error: mErr } = await supabase.from('tutor_messages').insert(Object.assign({ session_id: session.id, student_id: profile.id, role: 'tutor', text: null }, row)).select(MSG_COLS).single();
      if (mErr) { results.push({ id, name, ok: false, error: 'Could not save it.' }); continue; }
      board = brain.applyBoard(board, row.board || []);
      messages.push(outMessage(msg));
      results.push({ id, name, ok: true });
    } else results.push({ id, name, ok: false, error });
  }
  if (messages.length) await supabase.from('tutor_sessions').update({ board }).eq('id', session.id);
  return res.status(200).json({ results, messages, board });
}

async function handleLiveAnswer(req, res, supabase, user) {
  const ctx = await liveSession(req, res, supabase, user);
  if (!ctx) return;
  const { body, profile, session } = ctx;
  if (!body.answer || typeof body.answer !== 'object') return res.status(400).json({ error: 'No answer' });
  const result = await exerciseResult(supabase, session, body.answer);
  if (!result) return res.status(400).json({ error: 'No such exercise' });
  const { data: saved, error } = await supabase.from('tutor_messages').insert({ session_id: session.id, student_id: profile.id, role: 'student', result }).select(MSG_COLS).single();
  if (error) return res.status(500).json({ error: 'Could not save your answers' });
  await supabase.from('tutor_sessions').update({ turns: session.turns + 1 }).eq('id', session.id);
  return res.status(200).json({ mine: outMessage(saved), tell: `The student finished the exercise on the board: ${result.right} of ${result.total} right first time. ` + result.lines.join(' ') });
}

// ── the listening's audio (part 5) ──────────────────────────

const AUDIO_BUCKET = 'tutor-audio';
let bucketReady = false;
async function ensureBucket(supabase) {
  if (bucketReady) return;
  const { data } = await supabase.storage.getBucket(AUDIO_BUCKET);
  if (!data) {
    const { error } = await supabase.storage.createBucket(AUDIO_BUCKET, { public: false, allowedMimeTypes: ['audio/mpeg'], fileSizeLimit: '5MB' });
    if (error && !/exist/i.test(error.message || '')) throw error;
  }
  bucketReady = true;
}

async function handleSetAudio(req, res, supabase, user) {
  const body = parseBody(req) || {};
  let profile;
  try { profile = await studentOf(supabase, user); } catch (e) { return res.status(500).json({ error: 'Could not load your profile' }); }
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  if (tooFast(user.id)) return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  if (!UUID_RE.test(String(body.set || ''))) return res.status(400).json({ error: 'Invalid set' });
  const { data: set } = await supabase.from('tutor_sets').select('id, items, audio_path').eq('id', body.set).eq('student_id', profile.id).maybeSingle();
  const text = set && set.items && set.items.listen && set.items.listen.text;
  if (!text) return res.status(404).json({ error: 'Listening not found' });
  const signed = async (path) => {
    const { data, error } = await supabase.storage.from(AUDIO_BUCKET).createSignedUrl(path, 3600);
    if (error || !data || !/^https:\/\//.test(data.signedUrl || '')) throw error || new Error('no link');
    return data.signedUrl;
  };
  try { await ensureBucket(supabase); } catch (e) { console.error('[Tutor] audio bucket:', e && e.message); return res.status(500).json({ error: 'The listening is not available right now.', reason: 'voice' }); }
  if (set.audio_path) {
    try { return res.status(200).json({ url: await signed(set.audio_path) }); } catch (e) { /* made again below */ }
  }
  if (!voice.voiceConfigured()) return res.status(501).json({ error: 'The voice is not configured', reason: 'voice_off' });
  let out;
  try { out = await voice.speak(supabase, user.id, text, { long: true }); } catch (e) {
    if (e && e.code === 'budget') return brainError(res, e);
    console.error('[Tutor] listening voice:', e && (e.code + ' ' + (e.message || '')));
    return res.status(502).json({ error: 'The listening is not available right now.', reason: 'voice' });
  }
  const path = profile.id + '/' + set.id + '.mp3';
  const up = await supabase.storage.from(AUDIO_BUCKET).upload(path, out.mp3, { contentType: 'audio/mpeg', upsert: true });
  if (up.error) { console.error('[Tutor] listening upload:', up.error.message); return res.status(500).json({ error: 'The listening is not available right now.', reason: 'voice' }); }
  await supabase.from('tutor_sets').update({ audio_path: path }).eq('id', set.id);
  try { return res.status(200).json({ url: await signed(path) }); } catch (e) { return res.status(500).json({ error: 'The listening is not available right now.', reason: 'voice' }); }
}

// ── forgetting ──────────────────────────────────────────────

async function handleForget(req, res, supabase, user) {
  const profile = await studentOf(supabase, user).catch(() => null);
  if (!profile) return res.status(404).json({ error: 'No student profile' });
  const a = await supabase.from('tutor_memory').delete().eq('student_id', profile.id);
  const b = await supabase.from('tutor_sessions').delete().eq('student_id', profile.id);
  const c = await supabase.from('tutor_sets').delete().eq('student_id', profile.id);
  // The listenings' audio of those sets (best effort: nothing links to it any more)
  try {
    const { data: files } = await supabase.storage.from(AUDIO_BUCKET).list(profile.id, { limit: 1000 });
    if (files && files.length) await supabase.storage.from(AUDIO_BUCKET).remove(files.map((f) => profile.id + '/' + f.name));
  } catch (e) { /* no bucket yet */ }
  if (a.error || b.error || c.error) return res.status(500).json({ error: 'Could not delete everything. Please try again.' });
  return res.status(200).json({ ok: true });
}

// ── admin-engines: the two voice calls side by side ─────────

/** For the owner's test of the cheaper call: per engine, calls, people, minutes and cost over the last `days`, and for
    the cheaper call how long learners waited before the tutor began to speak (from the timings each turn stores).
    The live call's own wait is not measured here (Google answers in about a second). Costs of the cheaper call are the
    listening, thinking and voice rows of that learner during each call (an estimate: a written tutor turn in the same
    minutes would be counted too). */
async function handleAdminEngines(req, res, supabase, user) {
  if (user.app_metadata?.role !== 'admin') return res.status(403).json({ error: 'Forbidden' });
  const days = Math.min(365, Math.max(1, parseInt(req.query.days, 10) || 30));
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const { data: sessions, error } = await supabase.from('tutor_sessions').select('id, student_id, engine, seconds_used, started_at, last_turn_at, ended_at, live_usage')
    .eq('mode', 'live').gte('started_at', since).order('started_at', { ascending: false }).limit(2000);
  if (error) return res.status(500).json({ error: 'Could not load the calls' });
  const sids = [...new Set((sessions || []).map((x) => x.student_id))];
  const { data: profs } = sids.length ? await supabase.from('student_profiles').select('id, user_id').in('id', sids) : { data: [] };
  const userOf = Object.fromEntries((profs || []).map((p) => [p.id, p.user_id]));
  const { data: usage } = await supabase.from('ai_usage').select('user_id, action, cost_usd, created_at')
    .in('action', ['tutor_live', 'tutor_listen', 'tutor_turn', 'tutor_voice']).gte('created_at', since).limit(20000);
  const out = {};
  const engineOf = (x) => (x.engine === 'cascade' ? 'cascade' : 'live');
  for (const x of sessions || []) {
    const e = out[engineOf(x)] = out[engineOf(x)] || { calls: 0, people: new Set(), seconds: 0, usd: 0, waits: [], thinks: [] };
    e.calls++; e.people.add(x.student_id); e.seconds += x.seconds_used || 0;
    if (engineOf(x) === 'cascade') {
      const from = Date.parse(x.started_at) - 5000, to = Date.parse(x.ended_at || x.last_turn_at || x.started_at) + 120000, u = userOf[x.student_id];
      for (const r of usage || []) if (r.user_id === u && r.action !== 'tutor_live' && Date.parse(r.created_at) >= from && Date.parse(r.created_at) <= to) e.usd += Number(r.cost_usd) || 0;
      for (const m of Array.isArray(x.live_usage) ? x.live_usage : []) if (m && m.t === 'cascade' && m.first_audio > 0) { e.waits.push(m.first_audio); e.thinks.push(m.think || 0); }
    }
  }
  if (out.live) out.live.usd = (usage || []).filter((r) => r.action === 'tutor_live').reduce((a, r) => a + (Number(r.cost_usd) || 0), 0);
  const pct = (xs, p) => { if (!xs.length) return null; const s = xs.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
  const engines = {};
  for (const k of Object.keys(out)) {
    const e = out[k], minutes = e.seconds / 60;
    engines[k] = { calls: e.calls, people: e.people.size, minutes: Math.round(minutes * 10) / 10, usd: Math.round(e.usd * 10000) / 10000,
      usd_per_minute: minutes > 0 ? Math.round((e.usd / minutes) * 10000) / 10000 : null,
      turns_timed: e.waits.length, wait_median_ms: pct(e.waits, 0.5), wait_p90_ms: pct(e.waits, 0.9), think_median_ms: pct(e.thinks, 0.5) };
  }
  let testers = 0;
  try { const { data } = await supabase.from('app_settings').select('value').eq('key', 'tutor_cascade_testers').maybeSingle(); testers = String(data && data.value || '').split(/[\s,;]+/).filter((x) => x.includes('@')).length; } catch (e) { /* none */ }
  return res.status(200).json({ days, engines, testers });
}

// ── Router ──────────────────────────────────────────────────

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.APP_URL || 'https://alimun.com');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const action = String(req.query.action || '');
  const supabase = getSupabaseAdmin();
  const user = await requireAuth(req, supabase);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });

  if (action === 'status') {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    return handleStatus(req, res, supabase, user);
  }
  if (action === 'admin-engines') {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    return handleAdminEngines(req, res, supabase, user);
  }
  if (action === 'admin-grant') {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    return handleAdminGrant(req, res, supabase, user);
  }
  const POST = { feedback: handleFeedback, start: handleStart, turn: handleTurn, 'set-audio': handleSetAudio, voice: handleVoice, pronounce: handlePronounce, 'live-start': handleLiveStart, 'live-tick': handleLiveTick, 'live-board': handleLiveBoard, 'live-answer': handleLiveAnswer, 'live-pron': handleLivePron, 'cascade-turn': handleCascadeTurn, end: handleEnd, forget: handleForget };
  if (POST[action]) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    return POST[action](req, res, supabase, user);
  }
  return res.status(400).json({ error: 'Unknown action' });
};

/* Error alerts (25 Nov 2026): a request that ends in a 5xx or crashes is kept as a problem and the owner is told (api/_lib/alerts.js) */
module.exports = require('./_lib/alerts.js').watch('tutor', module.exports);
module.exports._test = { passAllowed, PASS_MAX_WINDOW, PASS_MAX_MINUTE, PASS_MODEL };
