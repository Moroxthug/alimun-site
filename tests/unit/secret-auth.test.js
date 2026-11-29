// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
// Security audit P3-01: cron and server-to-server secrets are compared in constant time and fail closed.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { bearerOk, cronOk } = require('../../api/_lib/secret-auth.js');

const req = (h) => ({ headers: h === undefined ? {} : { authorization: h } });

test('bearerOk accepts only the exact bearer secret', () => {
  assert.strictEqual(bearerOk(req('Bearer s3cret'), 's3cret'), true);
  assert.strictEqual(bearerOk(req('Bearer s3cre'), 's3cret'), false);
  assert.strictEqual(bearerOk(req('Bearer s3cretX'), 's3cret'), false);
  assert.strictEqual(bearerOk(req('s3cret'), 's3cret'), false);
  assert.strictEqual(bearerOk(req('bearer s3cret'), 's3cret'), false);
  assert.strictEqual(bearerOk(req(undefined), 's3cret'), false);
});

test('bearerOk fails closed when the secret is unset or empty', () => {
  assert.strictEqual(bearerOk(req('Bearer '), ''), false);
  assert.strictEqual(bearerOk(req('Bearer undefined'), undefined), false);
  assert.strictEqual(bearerOk(req('Bearer null'), null), false);
});

test('cronOk reads CRON_SECRET at call time', () => {
  const was = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    assert.strictEqual(cronOk(req('Bearer undefined')), false);
    assert.strictEqual(cronOk(req('Bearer ')), false);
    process.env.CRON_SECRET = 'abc';
    assert.strictEqual(cronOk(req('Bearer abc')), true);
    assert.strictEqual(cronOk(req('Bearer abd')), false);
  } finally { if (was === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = was; }
});

test('no handler compares the Authorization header with === or !==', () => {
  const root = path.join(__dirname, '../../api');
  const bad = [];
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
    const p = path.join(d, e.name);
    if (e.isDirectory()) return walk(p);
    if (!e.name.endsWith('.js')) return;
    fs.readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      if (/headers\.authorization\s*[!=]==|[!=]==\s*[^;]*headers\.authorization/.test(line)) bad.push(`${path.relative(root, p)}:${i + 1}`);
    });
  });
  walk(root);
  assert.deepStrictEqual(bad, []);
});
