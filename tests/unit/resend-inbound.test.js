// Incoming emails (api/webhooks/resend.js): Resend's Svix signature, the sender's address, the plain text kept
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const R = require('../../api/webhooks/resend.js');

const KEY = crypto.randomBytes(24), SECRET = 'whsec_' + KEY.toString('base64');
const sign = (id, ts, body) => 'v1,' + crypto.createHmac('sha256', KEY).update(`${id}.${ts}.${body}`).digest('base64');

test('resend inbound: signature', () => {
  const body = Buffer.from('{"type":"email.received","data":{"email_id":"abc"}}'), now = 1800000000, ts = String(now);
  assert.ok(R.verify(SECRET, 'msg_1', ts, sign('msg_1', ts, body), body, now), 'a good signature passes');
  assert.ok(R.verify(SECRET, 'msg_1', ts, 'v1,AAAA ' + sign('msg_1', ts, body), body, now), 'one of several signatures is enough');
  assert.ok(!R.verify(SECRET, 'msg_1', ts, sign('msg_1', ts, body), Buffer.from(body.toString() + ' '), now), 'a changed body fails');
  assert.ok(!R.verify(SECRET, 'msg_2', ts, sign('msg_1', ts, body), body, now), 'another message id fails');
  assert.ok(!R.verify(SECRET, 'msg_1', ts, sign('msg_1', ts, body), body, now + 3600), 'an old call fails');
  assert.ok(!R.verify('whsec_' + crypto.randomBytes(24).toString('base64'), 'msg_1', ts, sign('msg_1', ts, body), body, now), 'another secret fails');
  assert.ok(!R.verify(SECRET, '', ts, sign('msg_1', ts, body), body, now), 'missing headers fail');
});

test('resend inbound: sender and text', () => {
  assert.deepStrictEqual(R.parseAddress('"Sol Delmonaco" <Sol@Hotmail.com>'), { email: 'sol@hotmail.com', name: 'Sol Delmonaco' });
  assert.deepStrictEqual(R.parseAddress('sara@gmail.com'), { email: 'sara@gmail.com', name: null });
  assert.strictEqual(R.textOf({ text: 'Hola,\nsí me interesa.' }), 'Hola,\nsí me interesa.');
  assert.strictEqual(R.textOf({ text: '', html: '<div>Hola<br>gracias &amp; saludos</div><style>p{}</style><p>Sol</p>' }), 'Hola\ngracias & saludos\nSol');
});
