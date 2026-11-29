// Security audit Nov 2026, Phase 6 (docs/audit/2026-11/FINDINGS.md P6-*): browser-side guards.
// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { parse, bare } = require('../../api/_lib/csp-report.js');

test('CSP reports: both report formats are read, query strings dropped, extensions ignored', () => {
  const old = parse(JSON.stringify({ 'csp-report': {
    'document-uri': 'https://alimun.com/app?as=1234&token=secret', 'effective-directive': 'script-src-elem',
    'blocked-uri': 'https://evil.example/x.js?k=v', 'source-file': 'https://alimun.com/js/app/dist/app.js?v=1', 'line-number': 12,
  } }));
  assert.deepStrictEqual(old.map((r) => [r.directive, r.blocked, r.page, r.source, r.line]),
    [['script-src-elem', 'https://evil.example/x.js', 'https://alimun.com/app', 'https://alimun.com/js/app/dist/app.js', 12]]);
  const modern = parse(Buffer.from(JSON.stringify([
    { type: 'csp-violation', url: 'https://alimun.com/tiers', body: { effectiveDirective: 'frame-src', blockedURL: 'https://b.js.stripe.com/x' } },
    { type: 'csp-violation', body: { effectiveDirective: 'script-src', blockedURL: 'chrome-extension://abc/x.js' } },
    { type: 'deprecation', body: {} },
  ])));
  assert.deepStrictEqual(modern.map((r) => [r.directive, r.blocked, r.page]), [['frame-src', 'https://b.js.stripe.com/x', 'https://alimun.com/tiers']]);
  assert.deepStrictEqual(parse('not json'), []);
  assert.deepStrictEqual(parse('x'.repeat(70000)), []);
  assert.strictEqual(parse(JSON.stringify(Array(50).fill({ 'csp-report': { 'blocked-uri': 'inline' } }))).length, 20);
  assert.strictEqual(bare('data:text/html,<script>'), 'data:');
  assert.strictEqual(bare('inline'), 'inline');
  assert.ok(!/[\r\n]/.test(parse(JSON.stringify({ 'csp-report': { 'blocked-uri': 'eval\n[csp] fake line' } }))[0].blocked));
});

test('CSP header reports to /api/csp-report and allows Stripe\'s own frames', () => {
  const h = JSON.parse(read('vercel.json')).routes[0].headers;
  const csp = h['Content-Security-Policy'] || h['Content-Security-Policy-Report-Only'];
  assert.match(csp, /report-uri \/api\/csp-report/);
  assert.match(h['Reporting-Endpoints'], /csp="\/api\/csp-report"/);
  assert.match(csp, /frame-src [^;]*https:\/\/\*\.js\.stripe\.com/);
  assert.match(csp, /script-src [^;]*https:\/\/\*\.js\.stripe\.com/);
  assert.match(csp, /object-src 'none'/);
  const r = JSON.parse(read('vercel.json')).routes.find((x) => x.src === '/api/csp-report');
  assert.strictEqual(r && r.dest, '/api/ops?action=csp-report');
  assert.match(read('api/ops.js'), /if \(action === 'csp-report'\) return CSP\.handler\(req, res\);/);
  assert.match(csp, /base-uri 'self'/);
});

test('P6-01: the learner\'s notes PDF link only opens Alimun\'s own storage', () => {
  const src = read('js/app/classes.js');
  const m = src.match(/function safeUrl\(u\)[^\n]*\n[\s\S]*?function notesPdfUrl\(u\)[^\n]*/);
  assert.ok(m, 'notesPdfUrl helper is present');
  const notesPdfUrl = new Function(m[0] + '; return notesPdfUrl;')();
  assert.ok(notesPdfUrl('https://dgaiasmefcbrtzqwdyri.supabase.co/storage/v1/object/sign/notes/a.pdf?token=x'));
  assert.strictEqual(notesPdfUrl('https://evil.example/notes.pdf'), '');
  assert.strictEqual(notesPdfUrl('javascript:alert(1)'), '');
  assert.strictEqual(notesPdfUrl('https://dgaiasmefcbrtzqwdyri.supabase.co.evil.example/storage/v1/object/x'), '');
  assert.match(src, /pdf = n\.pdf_url && notesPdfUrl\(n\.pdf_url\)/);
});

test('Admin push pop-ups only open paths on alimun.com', () => {
  const sw = read('admin-push-sw.js'), srv = read('api/_lib/admin-push.js');
  for (const s of [sw, srv]) assert.match(s, /\^\\\/\[\^\/\\\\\]/, 'path check refuses //host and /\\host');
});

test('P6-04: board strokes are drawn from numbers only, page numbers cannot be __proto__', () => {
  const src = read('js/app/board.js');
  const m = src.match(/function itemSvg\(it\) \{[\s\S]*?\n    \}/);
  assert.ok(m, 'itemSvg found');
  const COLORS = { ink: '#080808', lime: '#ceff65' };
  const itemSvg = new Function('COLORS', 'esc', m[0] + '; return itemSvg;')(COLORS, (s) => String(s).replace(/[&<>"']/g, ''));
  const out = itemSvg({ t: 's', id: 'x', c: '__proto__', p: ['"/><img src=x onerror=alert(1)>', 0, 5.6, 7] });
  assert.ok(!/<img|onerror/.test(out), out);
  assert.match(out, /d="M0 0L6 7"/);
  assert.match(out, /stroke="#080808"/);
  assert.match(src, /function pg\(i\) \{ i = Math\.max\(0, Math\.min\(199, Math\.floor\(\+i\) \|\| 0\)\);/);
});

test('In-app links from notifications cannot leave alimun.com (/\\host)', () => {
  assert.match(read('js/app/bell.js'), /return \/\^\\\/\[\^\/\\\\\]\/\.test\(link\)/);
});

test('P6-02: the reset link\'s token is removed from the address before analytics loads', () => {
  const page = read('reset-password.html');
  const strip = page.indexOf('history.replaceState'), ga = page.indexOf('cookies-banner.js');
  assert.ok(strip > 0 && strip < ga, 'token stripped in the head, before js/cookies-banner.js');
  assert.ok(!/location\.search\)[\s\S]{0,80}token_hash/.test(page.slice(ga - 4000)), 'form reads the saved copy');
  assert.match(read('js/cookies-banner.js'), /'token_hash', 'token', 'code'[\s\S]{0,200}gtag\('config', GA_ID, \{ page_location: loc\.href \}\)/);
});
