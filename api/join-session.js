/**
 * ============================================================
 *  ALIMUN — POST /api/join-session
 *  Vercel Serverless Function (Node.js runtime)
 *
 *  Secure entry point for joining a live class:
 *  1. Verifies the caller's Supabase JWT.
 *  2. Confirms the caller is the cohort's teacher, an admin, OR an
 *     actively-enrolled student with an ACTIVE subscription.
 *  3. Ensures a private Daily.co room exists (created on demand).
 *  4. Issues a Daily meeting token (teacher = owner).
 *  5. Records attendance (session_attendance.joined_at) server-side.
 *
 *  Body:    { sessionId: "<uuid>" }  or  { bookingId: "<uuid>" } for a 1:1
 *           booking (one_on_one_bookings: the student, the teacher or an admin;
 *           open 10 min before until 15 min after it ends).
 *  Returns: { url, token, role, sessionId, startsAt, endsAt }
 * ============================================================
 */

const { createClient } = require('@supabase/supabase-js');
const { planActive, roomAccess } = require('./_lib/plan.js');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPEN_BEFORE_MIN = 15;
const CLOSE_AFTER_MIN = 90;

function getSupabaseAdmin() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const { dailyFetch, dailyErrorSummary, hasDailyKey } = require('./_lib/daily.js');
const { recordRun } = require('./_lib/cron-log.js');

/** Private Daily room named `roomName`, valid until `expEpoch`, plus a meeting token. */
async function roomAndToken(roomName, expEpoch, displayName, userId, isOwner) {
  const properties = { exp: expEpoch, eject_at_room_exp: true, enable_recording: false, max_participants: 4, enable_chat: true, enable_emoji_reactions: false };
  let url = null;
  const refreshed = await dailyFetch(`/rooms/${roomName}`, { method: 'POST', body: JSON.stringify({ properties }) });
  if (refreshed.ok && refreshed.body?.url) url = refreshed.body.url;
  else {
    const created = await dailyFetch('/rooms', { method: 'POST', body: JSON.stringify({ name: roomName, privacy: 'private', properties }) });
    if (created.ok && created.body?.url) url = created.body.url;
  }
  if (!url) return null;
  const tok = await dailyFetch('/meeting-tokens', {
    method: 'POST',
    body: JSON.stringify({ properties: { room_name: roomName, user_name: String(displayName).slice(0, 60), user_id: userId, is_owner: isOwner, enable_recording: false, exp: expEpoch } }),
  });
  if (!tok.ok || !tok.body?.token) return null;
  return { url, token: tok.body.token };
}

const OTO_OPEN_BEFORE_MIN = 10;
const OTO_CLOSE_AFTER_MIN = 15;

async function joinBooking(res, supabase, user, isAdmin, bookingId) {
  const { data: b } = await supabase
    .from('one_on_one_bookings')
    .select('id, kind, status, scheduled_at, duration_minutes, daily_room_url, teacher_profiles ( user_id, full_name, status ), student_profiles ( user_id, full_name, stripe_subscription_status, plan_given_until )')
    .eq('id', bookingId)
    .maybeSingle();
  if (!b) return res.status(404).json({ error: 'Booking not found' });
  if (b.status === 'cancelled') return res.status(400).json({ error: 'This 1:1 was cancelled' });
  const t = b.teacher_profiles; const st = b.student_profiles;
  const isTeacher = !!t && t.user_id === user.id && t.status === 'approved';
  const isStudent = !!st && st.user_id === user.id;
  if (!isTeacher && !isStudent && !isAdmin) return res.status(403).json({ error: 'This 1:1 is not yours' });
  if (isStudent && b.kind === 'followup' && !planActive(st)) {
    return res.status(402).json({ error: 'payment_required', message: 'Your subscription is not active. Update your billing to join.' });
  }
  const startMs = Date.parse(b.scheduled_at);
  const endMs = startMs + (b.duration_minutes + OTO_CLOSE_AFTER_MIN) * 60000;
  const now = Date.now();
  if (now < startMs - OTO_OPEN_BEFORE_MIN * 60000) {
    return res.status(425).json({ error: 'too_early', message: `The room opens ${OTO_OPEN_BEFORE_MIN} minutes before your 1:1`, startsAt: b.scheduled_at });
  }
  if (now > endMs) return res.status(410).json({ error: 'ended', message: 'This 1:1 has already ended' });
  const name = isTeacher ? (t.full_name || 'Teacher') : isAdmin && !isStudent ? 'Alimun staff' : (st.full_name || 'Student');
  const rt = await roomAndToken(`alimun-1on1-${b.id}`, Math.floor(endMs / 1000), name, user.id, isTeacher || (isAdmin && !isStudent));
  if (!rt) return res.status(502).json({ error: 'Could not open the video room. Please try again.' });
  if (rt.url !== b.daily_room_url) await supabase.from('one_on_one_bookings').update({ daily_room_url: rt.url }).eq('id', b.id);
  return res.status(200).json({
    url: rt.url, token: rt.token, role: isTeacher ? 'teacher' : isStudent ? 'student' : 'admin',
    bookingId: b.id, startsAt: b.scheduled_at, endsAt: new Date(endMs).toISOString(),
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', process.env.APP_URL || 'https://alimun.com');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  if (!hasDailyKey()) {
    return res.status(503).json({ error: 'Video service is not configured' });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(500).json({ error: 'Server database configuration error' });

  // 1. Authenticate caller
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: missing token' });
  }
  const { data: authData, error: authError } = await supabase.auth.getUser(authHeader.slice(7));
  if (authError || !authData?.user) {
    return res.status(401).json({ error: 'Unauthorized: invalid token' });
  }
  const user = authData.user;
  const isAdmin = user.app_metadata?.role === 'admin';

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const { sessionId, bookingId } = body;
  if (bookingId !== undefined) {
    if (!UUID_RE.test(String(bookingId))) return res.status(400).json({ error: 'Invalid bookingId' });
    try { return await joinBooking(res, supabase, user, isAdmin, bookingId); }
    catch (err) { console.error('[Join Session API] 1:1 error:', err); return res.status(500).json({ error: 'Internal server error' }); }
  }
  if (!sessionId || !UUID_RE.test(String(sessionId))) {
    return res.status(400).json({ error: 'Missing or invalid sessionId' });
  }

  try {
    // 2. Load session + cohort + teacher
    const { data: session, error: sessionError } = await supabase
      .from('sessions')
      .select('id, scheduled_at, status, daily_room_url, cohort_id, room_session_id, cohorts ( id, teacher_id, language, level, product_key, teacher_profiles ( id, user_id, full_name, status ) )')
      .eq('id', sessionId)
      .maybeSingle();

    if (sessionError || !session) return res.status(404).json({ error: 'Session not found' });
    if (session.status === 'cancelled') return res.status(400).json({ error: 'This session was cancelled' });
    if (session.status === 'completed') return res.status(400).json({ error: 'This session has already ended' });

    const teacherProfile = session.cohorts?.teacher_profiles;
    // A suspended (or pending) teacher is not treated as the class owner.
    let isTeacher = !!teacherProfile && teacherProfile.user_id === user.id && teacherProfile.status === 'approved';
    // A teacher still in hiring teaches their own trial class (docs/TEACHER_HIRING_PLAN.md, step 2), and only that date
    if (!isTeacher && teacherProfile && teacherProfile.user_id === user.id && teacherProfile.status === 'pending') {
      const { data: trial } = await supabase.from('teacher_trials').select('id').eq('session_id', session.id).eq('teacher_id', teacherProfile.id).eq('status', 'scheduled').maybeSingle();
      isTeacher = !!trial;
    }

    // Or an actively enrolled, actively paying student?
    let studentProfile = null;
    if (!isTeacher && !isAdmin) {
      const { data: sp } = await supabase
        .from('student_profiles')
        .select('id, full_name, stripe_subscription_status, plan_given_until')
        .eq('user_id', user.id)
        .maybeSingle();

      if (sp) {
        const { data: enrollment } = await supabase
          .from('enrollments')
          .select('id')
          .eq('student_id', sp.id)
          .eq('cohort_id', session.cohort_id)
          .eq('status', 'active')
          .maybeSingle();
        if (enrollment) studentProfile = sp;
      }
      // A trial or help-class pass for this one class date (api/pricing.js, docs/PRICING_ENGINE_SPEC.md step 7)
      // (checked even when enrolled: the launch class's free first class gives both a place and a pass)
      let pass = false;
      {
        const { data: passes } = await supabase.from('entitlements').select('id').eq('user_id', user.id)
          .eq('session_id', session.id).eq('status', 'active').limit(1);
        if (passes && passes.length && sp) { studentProfile = sp; pass = true; }
      }
      if (!studentProfile) {
        return res.status(403).json({ error: 'You are not enrolled in this class' });
      }
      // A room (packs, open classes) is joined on that room's own entitlement, not on any plan the learner pays for
      // (security audit P4-09: an app subscription kept a refunded, disputed or unpaid pack's classes open)
      if (!pass && session.cohorts?.product_key) {
        const { data: roomEnts } = await supabase.from('entitlements').select('status, ends_at').eq('user_id', user.id)
          .eq('cohort_id', session.cohort_id).is('session_id', null);
        if (!roomAccess(roomEnts, studentProfile)) {
          return res.status(402).json({ error: 'payment_required', message: 'Your place in this class is not paid. Update your billing to rejoin your class.' });
        }
      } else if (!pass && !planActive(studentProfile)) {
        return res.status(402).json({ error: 'payment_required', message: 'Your subscription is not active. Update your billing to rejoin your class.' });
      }
    }

    // Joining window: from 15 min before start until 90 min after
    const startMs = new Date(session.scheduled_at).getTime();
    const endMs = startMs + CLOSE_AFTER_MIN * 60 * 1000;
    const now = Date.now();
    if (now < startMs - OPEN_BEFORE_MIN * 60 * 1000) {
      return res.status(425).json({ error: 'too_early', message: `The classroom opens ${OPEN_BEFORE_MIN} minutes before the session starts`, startsAt: session.scheduled_at });
    }
    if (now > endMs) {
      return res.status(410).json({ error: 'ended', message: 'This session has already ended' });
    }

    // 3. Ensure the Daily room exists and is valid for THIS join window.
    //    The room name is always derived from the session id (the token is
    //    scoped to it), and its expiry is refreshed on every join so a
    //    rescheduled session or a room pre-created by the cron with a stale
    //    exp/config stays joinable (APIP-12, APIO-12).
    // The launch class's open-class Mondays share the level pack's video room (sessions.room_session_id)
    const roomName = `alimun-${UUID_RE.test(session.room_session_id || '') ? session.room_session_id : session.id}`;
    const expEpoch = Math.floor(endMs / 1000);
    const roomProperties = {
      exp: expEpoch,
      // No max_participants: the Daily plan refused 40 (7 Nov 2026); private rooms need a pass and classes are capped by enrolment
      enable_chat: false, // one class chat: the Alimun class conversation beside the video
      enable_screenshare: true,
      enable_knocking: false,
      start_video_off: false,
      eject_at_room_exp: true,
      enable_emoji_reactions: false,
      // Cloud recording is allowed in the room so Alimun's server can record (proof clips, an admin's recording);
      // nobody's pass shows the record button and teachers are not room owners (owner, 13 Nov 2026)
      enable_recording: 'cloud',
    };
    let roomUrl = null;

    const refreshed = await dailyFetch(`/rooms/${roomName}`, {
      method: 'POST',
      body: JSON.stringify({ properties: roomProperties }),
    });
    if (refreshed.ok && refreshed.body?.url) {
      roomUrl = refreshed.body.url;
    } else {
      const created = await dailyFetch('/rooms', {
        method: 'POST',
        body: JSON.stringify({ name: roomName, privacy: 'private', properties: roomProperties }),
      });
      if (created.ok && created.body?.url) {
        roomUrl = created.body.url;
      } else {
        // Room exists but could not be updated: fall back to using it as is.
        const existing = await dailyFetch(`/rooms/${roomName}`);
        if (existing.ok && existing.body?.url) roomUrl = existing.body.url;
      }
      if (!roomUrl) {
        console.error('[Join Session API] Daily room refresh/creation failed:', refreshed.status, created.body);
        await recordRun(supabase, 'daily:join-session', false, { session: session.id, refresh: dailyErrorSummary(refreshed), create: dailyErrorSummary(created) });
        return res.status(502).json({ error: 'Could not create the video room. Please try again.' });
      }
    }
    if (roomUrl !== session.daily_room_url) {
      await supabase.from('sessions').update({ daily_room_url: roomUrl }).eq('id', session.id);
    }

    // 4. Issue a meeting token (private room requires it)
    const displayName = isTeacher
      ? (teacherProfile?.full_name || 'Teacher')
      : isAdmin ? 'Alimun staff' : (studentProfile?.full_name || 'Student');

    const tokenRes = await dailyFetch('/meeting-tokens', {
      method: 'POST',
      body: JSON.stringify({
        properties: {
          room_name: roomName,
          user_name: String(displayName).slice(0, 60),
          user_id: user.id,
          // Admins own the room; the teacher manages participants (mute, remove) without owning it, so a teacher
          // cannot start a recording (owner, 13 Nov 2026: only admins record). The board recognises either (board.js).
          is_owner: isAdmin,
          ...(isTeacher && !isAdmin ? { permissions: { canAdmin: ['participants'] } } : {}),
          // The room allows cloud recording (for the server); Daily lets any participant start one unless their pass
          // says otherwise, and hiding the button does not stop startRecording() from the console (audit P9-01)
          ...(isAdmin ? {} : { enable_recording: false }),
          enable_recording_ui: false,
          exp: expEpoch,
        },
      }),
    });

    if (!tokenRes.ok || !tokenRes.body?.token) {
      console.error('[Join Session API] Meeting token creation failed:', tokenRes.body);
      await recordRun(supabase, 'daily:join-session', false, { session: session.id, token: dailyErrorSummary(tokenRes) });
      return res.status(502).json({ error: 'Could not authorize video access. Please try again.' });
    }

    // 5. Bookkeeping: mark live when the teacher enters; record attendance.
    if (isTeacher && session.status === 'scheduled') {
      await supabase.from('sessions').update({ status: 'live' }).eq('id', session.id);
    }
    // Entering the classroom checks the teacher in (owner, 13 Nov 2026), if not already
    if (isTeacher) {
      await supabase.from('sessions').update({ teacher_checked_in_at: new Date().toISOString(), teacher_checkin_via: 'room' }).eq('id', session.id).is('teacher_checked_in_at', null);
    }
    if (studentProfile) {
      await supabase
        .from('session_attendance')
        .upsert(
          { session_id: session.id, student_id: studentProfile.id, joined_at: new Date().toISOString() },
          { onConflict: 'session_id,student_id', ignoreDuplicates: true }
        );
    }

    return res.status(200).json({
      url: roomUrl,
      token: tokenRes.body.token,
      role: isTeacher ? 'teacher' : isAdmin ? 'admin' : 'student',
      sessionId: session.id,
      startsAt: session.scheduled_at,
      endsAt: new Date(endMs).toISOString(),
    });
  } catch (err) {
    console.error('[Join Session API] Error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

/* Error alerts (25 Nov 2026): a request that ends in a 5xx or crashes is kept as a problem and the owner is told (api/_lib/alerts.js) */
module.exports = require('./_lib/alerts.js').watch('join-session', module.exports);
