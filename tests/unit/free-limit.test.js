// The free limit (docs/APP_PLAN.md): who gets the complete course material, and which paths /api/material serves.
const test = require('node:test');
const assert = require('node:assert');
const { PATH_RE, fullAccess, classAccess, readPrivate } = require('../../api/_lib/material.js');
const { FREE } = require('../../api/_lib/free-limit.js');

function fakeDb(student, teacher) {
  return {
    from(table) {
      const row = table === 'student_profiles' ? student : table === 'teacher_profiles' ? teacher : null;
      const q = { select() { return q; }, eq() { return q; }, maybeSingle() { return Promise.resolve({ data: row || null, error: null }); } };
      return q;
    },
  };
}

test('the owner\'s numbers (7 Dec 2026): 3 units and 3 exercise kinds; no library texts, mock test papers or class lessons', () => {
  assert.deepStrictEqual(FREE, { bookUnits: 3, libraryPieces: 0, practiceBlocks: 3, testPapers: 0, classLessons: 0 });
});

test('only course material paths are served', () => {
  for (const ok of ['books/English-A1.en.json', 'library/English-B1-library.zh.json', 'tests/English-B2-first.json', 'practice/German-B1-types.de.json', 'audio/English-A1.json', 'classes/English-A1.json']) assert.ok(PATH_RE.test(ok), ok);
  for (const bad of ['books/../api/ai.js', '../private/material/books/x.json', 'books/English-A1.en.json.gz', 'level-test/English.json', 'books/English A1.en.json', '/books/English-A1.en.json']) assert.ok(!PATH_RE.test(bad), bad);
  assert.strictEqual(readPrivate('../../package.json'), null);
});

test('an active plan, a plan given until later, an approved teacher and an admin get everything', async () => {
  const user = { id: 'u', app_metadata: {} };
  assert.strictEqual(await fullAccess(fakeDb({ stripe_subscription_status: 'active' }), user), true);
  assert.strictEqual(await fullAccess(fakeDb({ plan_given_until: new Date(Date.now() + 86400000).toISOString() }), user), true);
  assert.strictEqual(await fullAccess(fakeDb(null, { status: 'approved' }), user), true);
  assert.strictEqual(await fullAccess(fakeDb(null, null), { id: 'a', app_metadata: { role: 'admin' } }), true);
});

test('free accounts, ended plans, pending teachers and user_metadata roles get the free part only', async () => {
  const user = { id: 'u', app_metadata: {} };
  assert.strictEqual(await fullAccess(fakeDb({ stripe_subscription_status: null }), user), false);
  assert.strictEqual(await fullAccess(fakeDb({ stripe_subscription_status: 'canceled', plan_given_until: '2026-01-01T00:00:00Z' }), user), false);
  assert.strictEqual(await fullAccess(fakeDb(null, { status: 'pending' }), user), false);
  assert.strictEqual(await fullAccess(fakeDb(null, null), { id: 'u', app_metadata: {}, user_metadata: { role: 'admin' } }), false);
  assert.strictEqual(await fullAccess(fakeDb(null, null), null), false);
});

/* Class lessons: also for learners in a class without a plan (an active enrollment, or an active or reserved entitlement) */
function classDb({ student, enrollments = 0, entitlements = 0 }) {
  return {
    from(table) {
      const q = {
        select() { return q; }, eq() { return q; }, in() { return q; },
        maybeSingle() { return Promise.resolve({ data: table === 'student_profiles' ? student : null, error: null }); },
        then(ok, bad) { return Promise.resolve({ count: table === 'enrollments' ? enrollments : entitlements, error: null }).then(ok, bad); },
      };
      return q;
    },
  };
}

test('class lessons: a plan, an active enrollment or an entitlement opens them; a free account does not', async () => {
  const user = { id: 'u', app_metadata: {} };
  assert.strictEqual(await classAccess(classDb({ student: { id: 's', stripe_subscription_status: 'active' } }), user), true);
  assert.strictEqual(await classAccess(classDb({ student: { id: 's' }, enrollments: 1 }), user), true);
  assert.strictEqual(await classAccess(classDb({ student: { id: 's' }, entitlements: 1 }), user), true);
  assert.strictEqual(await classAccess(classDb({ student: { id: 's' } }), user), false);
});
