// Security audit Nov 2026, Phase 1 (docs/audit/2026-11/FINDINGS.md P1-*): hosting and supply-chain guards.
// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// First route in vercel.json that matches the path and decides it (a 404, a rewrite or the catch-all).
function firstDecidingRoute(p) {
  const { routes } = JSON.parse(read('vercel.json'));
  for (const r of routes) {
    if (r.continue) continue;
    if (new RegExp('^' + r.src + '$').test(p)) return r;
  }
  return null;
}

test('source, test and tool files are 404 on alimun.com (P1-01)', () => {
  const blocked = [
    '/serve.log', '/anything.log', '/playwright.config.js', '/tests/smoke/layout.spec.js', '/tests/unit/_fake-db.js',
    '/test-results/x.png', '/playwright-report/index.html', '/media/x.mp4',
    '/supabase/tests/rls.sql', '/docs/PROGRESS.md', '/native/pubspec.yaml', '/mobile/x', '/site/locked.json',
    '/scripts/ci/smoke-prod.sh', '/api/_lib/email.js', '/api/stripe.js', '/package.json', '/package-lock.json',
    '/vercel.json', '/.env', '/.env.example', '/.gitleaks.toml', '/build.js', '/verify.js', '/CLAUDE.md',
    '/js/app.js.map', '/index.html.bak', '/x.orig', '/.github/workflows/ci.yml', '/.semgrep/alimun.yml', '/private/material/x',
  ];
  for (const p of blocked) {
    const r = firstDecidingRoute(p);
    assert.ok(r && r.status === 404, `${p} must be blocked with a 404 route (got ${r ? r.src : 'none'})`);
  }
});

test('public pages and assets are not caught by the 404 routes', () => {
  for (const p of ['/', '/tiers', '/js/app/classes.js', '/sitemap.xml', '/robots.txt', '/app/', '/downloads/en/cefr-levels-poster.pdf', '/fonts/Satoshi-Variable.ttf']) {
    const r = firstDecidingRoute(p);
    assert.ok(!r || r.status !== 404, `${p} must stay public (blocked by ${r && r.src})`);
  }
});

test('.vercelignore keeps tests, logs and app sources out of the upload (P1-01)', () => {
  const lines = read('.vercelignore').split(/\r?\n/).map((l) => l.trim());
  for (const want of ['/tests/', '*.log', 'playwright.config.js', '/supabase/', '/native/', '/mobile/', '.env*', '.git']) {
    assert.ok(lines.includes(want), `.vercelignore must list ${want}`);
  }
});

test('no log files are tracked in git (P1-01)', () => {
  assert.ok(!fs.existsSync(path.join(ROOT, 'serve.log')) || /^\*\.log$/m.test(read('.gitignore')), 'serve.log is ignored');
  assert.match(read('.gitignore'), /^\*\.log\r?$/m);
});

// Versioned scripts from public CDNs must carry Subresource Integrity, so a compromised CDN cannot run code on alimun.com.
// Vendor loaders that must not be pinned (Stripe.js, Turnstile, Google tag) are not on these hosts.
test('pinned CDN scripts (unpkg, jsdelivr) carry an integrity hash (P1-03)', () => {
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const rel = path.join(d, e.name);
      if (e.isDirectory()) { if (!['i18n', 'node_modules'].includes(e.name)) walk(rel); }
      else if (/\.(js|html)$/.test(e.name)) files.push(rel);
    }
  };
  walk('js'); walk('app');
  for (const f of fs.readdirSync(ROOT)) if (f.endsWith('.html')) files.push(f);
  let checked = 0;
  for (const f of files) {
    const src = read(f);
    const urls = src.match(/https:\/\/(unpkg\.com|cdn\.jsdelivr\.net)\/[^'"`\s)]+\.js/g) || [];
    for (const u of new Set(urls)) {
      checked++;
      assert.ok(/integrity/.test(src), `${f} loads ${u} without an integrity hash`);
      assert.ok(/@\d+\.\d+\.\d+\//.test(u), `${f} loads ${u} without an exact version`);
    }
  }
  assert.ok(checked > 0, 'the scan found the CDN scripts');
});

test('GitHub Actions are pinned by commit SHA (P1-04)', () => {
  const dir = path.join(ROOT, '.github', 'workflows');
  for (const f of fs.readdirSync(dir)) {
    for (const m of read(path.join('.github', 'workflows', f)).matchAll(/uses:\s*([^\s#]+)/g)) {
      assert.match(m[1], /@[0-9a-f]{40}$/, `${f}: ${m[1]} must be pinned to a full commit SHA`);
    }
  }
});
