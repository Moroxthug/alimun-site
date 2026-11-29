// Security audit Nov 2026, Phase 7 (docs/audit/2026-11/FINDINGS.md P7-*): integrations and abuse guards.
// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const apiFiles = (dir = 'api') => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? apiFiles(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []);

test('P7-02: no server fetch builds its address from a request header', () => {
  for (const f of apiFiles()) {
    const src = read(f);
    assert.ok(!/headers\[['"]x-forwarded-host['"]\]/.test(src), `${f} reads x-forwarded-host`);
    assert.ok(!/fetch\([^)]*req\.headers/.test(src), `${f} fetches an address taken from the request`);
  }
});

test('P7-01: deleting an account also removes the address from the footer newsletter', () => {
  const src = read('api/account.js');
  const del = src.indexOf('auth.admin.deleteUser(user.id)');
  const nl = src.indexOf("from('email_signups').delete()");
  assert.ok(del > 0 && nl > del, 'email_signups rows for the address are deleted after the account');
});

test('Push sign-ups accept only the browsers\' own push services (no server fetch to any address)', () => {
  const { validSubscription } = require('../../api/_lib/admin-push.js');
  const keys = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
  assert.ok(validSubscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/abcdefghijkl', keys }));
  assert.strictEqual(validSubscription({ endpoint: 'https://169.254.169.254/latest/meta-data', keys }), null);
  assert.strictEqual(validSubscription({ endpoint: 'https://fcm.googleapis.com.evil.example/x/abcdefgh', keys }), null);
  assert.strictEqual(validSubscription({ endpoint: 'http://fcm.googleapis.com/fcm/send/abcdefghijkl', keys }), null);
});

test('Every public form checks the captcha on the server', () => {
  assert.match(read('api/_lib/contact.js'), /captcha\.verify\(req\)/);
  assert.match(read('api/_lib/subscribe.js'), /captcha\.verify\(req\)/);
  assert.match(read('api/auth.js'), /captcha\.verify\(req\)/);
  assert.strictEqual((read('api/help.js').match(/captcha\.verify\(req\)/g) || []).length >= 2, true);
});
