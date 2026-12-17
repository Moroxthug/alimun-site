// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
// The cookieless visit counter (api/_lib/visits.js via /api/ops?action=visit).
const test = require('node:test');
const assert = require('node:assert');
const V = require('../../api/_lib/visits.js');

const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const DESK = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
const H = (ua, extra) => Object.assign({ 'user-agent': ua, origin: 'https://alimun.com', 'x-vercel-ip-country': 'es' }, extra || {});

test('hostOf keeps only an outside host', () => {
  assert.strictEqual(V.hostOf('lm.facebook.com'), 'lm.facebook.com');
  assert.strictEqual(V.hostOf('https://www.google.es/search?q=x'), 'google.es');
  assert.strictEqual(V.hostOf('https://alimun.com/blog'), '');
  assert.strictEqual(V.hostOf('www.alimun.com'), '');
  assert.strictEqual(V.hostOf('localhost'), '');
  assert.strictEqual(V.hostOf('<script>'), '');
});

test('clean builds the counted visit, with no visitor details', () => {
  const v = V.clean({ ref: 'lm.facebook.com', utm_source: 'Instagram', utm_medium: 'bio', utm_campaign: 'Launch<1>', path: '/careers.html' }, H(PHONE));
  assert.deepStrictEqual(v, { p_ref: 'lm.facebook.com', p_utm_source: 'instagram', p_utm_medium: 'bio', p_utm_campaign: 'launch1',
    p_landing: '/careers', p_country: 'ES', p_device: 'phone' });
  assert.strictEqual(V.clean({ path: '/' }, H(DESK)).p_device, 'desktop');
  assert.strictEqual(V.clean({ path: '' }, H(DESK)).p_landing, '/');
});

test('clean drops bots, other sites and bad bodies', () => {
  assert.strictEqual(V.clean({ path: '/' }, H('Googlebot/2.1')), null);
  assert.strictEqual(V.clean({ path: '/' }, H('facebookexternalhit/1.1')), null);
  assert.strictEqual(V.clean({ path: '/' }, H(DESK, { origin: 'https://evil.example' })), null);
  assert.strictEqual(V.clean({ path: '/' }, H('')), null);
  assert.strictEqual(V.clean(null, H(DESK)), null);
});

test('handler counts one visit and always answers 204', async () => {
  const calls = [];
  const sb = { rpc: (name, args) => { calls.push([name, args]); return Promise.resolve({ error: null }); } };
  const res = { code: 0, setHeader() {}, status(c) { this.code = c; return this; }, end() { return this; } };
  await V.handler({ method: 'POST', body: JSON.stringify({ ref: 'chatgpt.com', path: '/' }), headers: H(DESK) }, res, sb);
  assert.strictEqual(res.code, 204);
  assert.strictEqual(calls.length, 1);
  assert.strictEqual(calls[0][0], 'record_visit');
  assert.strictEqual(calls[0][1].p_ref, 'chatgpt.com');
  await V.handler({ method: 'POST', body: '{}', headers: H('curl/8') }, res, sb);
  assert.strictEqual(calls.length, 1);
  await V.handler({ method: 'GET', headers: H(DESK) }, res, sb);
  assert.strictEqual(res.code, 405);
});
