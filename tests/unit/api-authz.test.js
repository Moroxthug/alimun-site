// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
// Security audit Phase 3 (Nov 2026): API authorisation regressions. docs/audit/2026-11/FINDINGS.md P3-xx.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

process.env.UNSUBSCRIBE_SECRET = 'test-unsubscribe-secret';
const mail = require('../../api/_lib/email.js');
const src = (f) => fs.readFileSync(path.join(__dirname, '../../api', f), 'utf8');

test('P3-06: signed links refuse malformed signatures without throwing', () => {
  const uid = '00000000-0000-4000-8000-000000000001';
  const good = mail.unsubscribeUrl(uid).match(/[?&]s=([^&]+)/)[1];
  assert.strictEqual(mail.checkUnsubscribe(uid, good), true);
  assert.strictEqual(mail.checkUnsubscribe(uid, 'é'.repeat(good.length)), false);
  assert.strictEqual(mail.checkUnsubscribe(uid, good.slice(0, -1) + 'é'), false);
  assert.strictEqual(mail.checkUnsubscribe(uid, undefined), false);
  const sig = mail.linkSig('checkin:a:b');
  assert.strictEqual(mail.checkLinkSig('checkin:a:b', sig), true);
  assert.strictEqual(mail.checkLinkSig('checkin:a:c', sig), false);
  assert.strictEqual(mail.checkLinkSig('checkin:a:b', 'ü'.repeat(sig.length)), false);
});

test('P3-04: the withdrawal form finds the learner profile by user_id', () => {
  const s = src('withdraw.js');
  assert.match(s, /from\('student_profiles'\)[^\n]*\.eq\('user_id', userId\)/);
  assert.doesNotMatch(s, /from\('student_profiles'\)[^\n]*\.eq\('id', userId\)/);
});

test('P3-03: the withdrawal receipt is sent to the account address, not the typed one', () => {
  const s = src('withdraw.js');
  assert.match(s, /to: receiptTo,/);
  assert.match(s, /const receiptTo = EMAIL_RE\.test\(account\) \? account : email;/);
});

test('P3-07: only an approved teacher writes 1:1 notes', () => {
  assert.match(src('_lib/one-on-one.js'), /from\('teacher_profiles'\)\.select\('id'\)\.eq\('user_id', user\.id\)\.eq\('status', 'approved'\)/);
});

test('P3-08: classes with an unknown tier are not joined through /api/enroll', () => {
  assert.match(src('enroll.js'), /hasOwnProperty\.call\(TIER_WEIGHTS, cohort\.tier\)/);
});
