// Security audit Nov 2026, Phase 8 (docs/audit/2026-11/FINDINGS.md P8-*): native and store app guards.
// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const MANIFESTS = [
  'native/android/app/src/main/AndroidManifest.xml',
  'mobile/android/app/src/main/AndroidManifest.xml',
  'mobile/admin/android/app/src/main/AndroidManifest.xml',
];

test('P8-02: no app puts its sign-in into a Google backup or a phone-to-phone transfer', () => {
  for (const m of MANIFESTS) {
    const src = read(m);
    assert.match(src, /android:allowBackup="false"/, `${m}: allowBackup must be false`);
    assert.match(src, /android:dataExtractionRules="@xml\/data_extraction_rules"/, `${m}: dataExtractionRules missing`);
    const rules = read(path.join(path.dirname(m), 'res/xml/data_extraction_rules.xml'));
    for (const part of ['cloud-backup', 'device-transfer']) {
      const block = (rules.match(new RegExp(`<${part}>([\\s\\S]*?)</${part}>`)) || [])[1] || '';
      for (const d of ['root', 'file', 'database', 'sharedpref']) assert.match(block, new RegExp(`<exclude domain="${d}"`), `${m}: ${part} keeps ${d}`);
    }
  }
});

test('P8-02: no cleartext traffic, no debuggable release, no extra exported component', () => {
  for (const m of MANIFESTS) {
    const src = read(m);
    assert.ok(!/usesCleartextTraffic="true"/.test(src), `${m} allows http`);
    assert.ok(!/android:debuggable="true"/.test(src), `${m} is debuggable`);
    const exported = src.match(/android:exported="true"/g) || [];
    assert.strictEqual(exported.length, 1, `${m}: only the launcher activity is exported`);
  }
  const plist = read('native/ios/Runner/Info.plist');
  assert.ok(!/NSAllowsArbitraryLoads/.test(plist), 'iOS App Transport Security stays on');
});

test('P8-01: complete (paid) course files are kept per account, never in one folder for every account', () => {
  const src = read('native/lib/book/store.dart');
  assert.ok(!/_write\('material\//.test(src) && !/_readJson\('material\//.test(src), 'material files read or written outside the account folder');
  assert.match(src, /'paid\/\$uid\/\$rel'/, 'paid files live under paid/<user id>/');
});

test('P8-03: the captcha web view opens only its own page and Cloudflare, checked by host', () => {
  const src = read('native/lib/captcha.dart');
  assert.ok(!/url\.contains\(/.test(src), 'an address is allowed because it contains some text');
  assert.match(src, /u\.host == 'challenges\.cloudflare\.com'/);
  assert.match(src, /u\.scheme != 'https'/);
});

test('P8-04: no signing key, keystore or store credential is committed', () => {
  const files = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' }).split('\n');
  const bad = files.filter((f) => /\.(jks|keystore|p12|p8|mobileprovision)$|(^|\/)key\.properties$|google-services\.json$|GoogleService-Info\.plist$/i.test(f));
  assert.deepStrictEqual(bad, []);
  for (const f of files.filter((x) => /^(native|mobile)\/.*\.(dart|kt|java|swift|gradle|kts|json|xml|plist|js)$/.test(x) && !/package-lock\.json$/.test(x))) {
    const src = read(f);
    assert.ok(!/sk_live_|rk_live_|whsec_|service_role|sb_secret_/.test(src), `${f} holds a server secret`);
  }
});

test('P8: the app sends the Supabase token only to alimun.com', () => {
  const dir = path.join(ROOT, 'native/lib');
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  for (const f of walk(dir).filter((x) => x.endsWith('.dart'))) {
    const lines = fs.readFileSync(f, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (!/'Authorization': 'Bearer/.test(line)) return;
      const call = lines.slice(Math.max(0, i - 1), i + 1).join(' ');   // the request and its headers
      assert.match(call, /Uri\.parse\('\$kSite\//, `${path.relative(ROOT, f)}:${i + 1}: token sent to an address other than alimun.com`);
    });
  }
});
