// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
// Security audit, November 2026, Phase 5 (docs/audit/2026-11/FINDINGS.md).
//  P5-01: a learner may not hold pass after pass to Google's live call (each pass is a call that runs until it expires).
//  P5-02: questions on the public Help page are recorded under the first admin but never use up that admin's own AI caps.
const test = require('node:test');
const assert = require('node:assert');

process.env.SUPABASE_URL = process.env.SUPABASE_URL || 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test';
const AI = require('../../api/ai.js').internal;
const tutor = require('../../api/tutor.js')._test;

// ── P5-01 ──────────────────────────────────────────────────

test('audit P5-01: normal renewals of a live call are allowed', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  const at = (sec) => new Date(now - sec * 1000).toISOString();
  // A call that renewed at expiry, moved to a fresh connection twice and dropped once in the last 10 minutes
  assert.strictEqual(tutor.passAllowed([at(590), at(420), at(240), at(120)], now), true);
  // Passes older than 10 minutes do not count
  assert.strictEqual(tutor.passAllowed(Array.from({ length: 20 }, (_, i) => at(601 + i)), now), true);
});

test('audit P5-01: pass after pass is refused', () => {
  const now = Date.parse('2026-11-29T12:00:00Z');
  const at = (sec) => new Date(now - sec * 1000).toISOString();
  // Several in the same minute
  assert.strictEqual(tutor.passAllowed([at(5), at(20), at(40)], now), false);
  // Too many in 10 minutes, spaced out
  assert.strictEqual(tutor.passAllowed(Array.from({ length: tutor.PASS_MAX_WINDOW }, (_, i) => at(70 * (i + 1))), now), false);
});

test('audit P5-01: live-start checks the passes before it asks Google for one', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../api/tutor.js'), 'utf8');
  const start = src.slice(src.indexOf('async function handleLiveStart'), src.indexOf('async function handleLiveTick'));
  assert.ok(start.indexOf('mayHavePass(') > 0 && start.indexOf('mayHavePass(') < start.indexOf('live.token('), 'mayHavePass before live.token');
  assert.ok(/liveCost\(supabase, user\.id, created[^\n]*, true\);/.test(start), 'the pass is recorded as a pass');
});

// ── P5-02 ──────────────────────────────────────────────────

/* ai_usage in memory, with the parts of the query builder reserveQuota uses */
function usageDb(rows) {
  const db = { rows };
  db.from = () => {
    const st = { f: [], op: 'select', head: false, range: null };
    const b = {
      select(cols, o) { if (o && o.head) st.head = true; return b; },
      insert(v) { st.op = 'insert'; st.v = v; return b; },
      delete() { st.op = 'delete'; return b; },
      eq(c, v) { st.f.push((r) => r[c] === v); return b; },
      gte(c, v) { st.f.push((r) => r[c] >= v); return b; },
      not(c, op, v) {
        const list = String(v).replace(/^\(|\)$/g, '').split(',');
        st.f.push((r) => r[c] != null && !list.includes(r[c]));
        return b;
      },
      order() { return b; },
      range(a, z) { st.range = [a, z]; return b; },
      single() { return b; },
      then(res, rej) {
        return Promise.resolve().then(() => {
          if (st.op === 'insert') { const r = Object.assign({ id: 'r' + db.rows.length, created_at: new Date().toISOString() }, st.v); db.rows.push(r); return { data: r, error: null }; }
          const hit = db.rows.filter((r) => st.f.every((f) => f(r)));
          if (st.op === 'delete') { db.rows = db.rows.filter((r) => !hit.includes(r)); return { data: null, error: null }; }
          if (st.head) return { count: hit.length, error: null };
          return { data: st.range ? hit.slice(st.range[0], st.range[1] + 1) : hit, error: null };
        }).then(res, rej);
      },
    };
    return b;
  };
  return db;
}
const ADMIN = 'admin-1';
const today = () => new Date().toISOString();
const visitorRows = (n) => Array.from({ length: n }, (_, i) => ({ id: 'v' + i, user_id: ADMIN, action: 'help-public', cost_usd: 0.002, created_at: today() }));

test('audit P5-02: visitors\' questions do not use up the admin\'s own daily calls', async () => {
  const db = usageDb(visitorRows(400));
  const r = await AI.reserveQuota(db, ADMIN, 'grade-submission', 0.001);
  assert.strictEqual(r.ok, true, 'the admin can still grade: ' + r.reason);
});

test('audit P5-02: a visitor question is not refused by the admin\'s own cap, only by the platform budget', async () => {
  const own = Array.from({ length: 200 }, (_, i) => ({ id: 'a' + i, user_id: ADMIN, action: 'draft-set', cost_usd: 0.001, created_at: today() }));
  const db = usageDb(own.concat(visitorRows(10)));
  assert.strictEqual((await AI.reserveQuota(db, ADMIN, 'help-public', 0.001)).ok, true);
  // The admin's own use still meets its own cap
  assert.strictEqual((await AI.reserveQuota(db, ADMIN, 'draft-set', 0.001)).reason, 'user_cap');
  // The platform budget still holds for visitors
  const full = usageDb([{ id: 'x', user_id: 'someone', action: 'tutor_turn', cost_usd: 1000, created_at: today() }]);
  assert.strictEqual((await AI.reserveQuota(full, ADMIN, 'help-public', 0.001)).reason, 'platform_budget');
});
