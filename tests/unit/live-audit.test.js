// Security audit Nov 2026, Phase 9 (docs/audit/2026-11/FINDINGS.md P9-*): guards for what the live pass found.
// Run with: node --no-experimental-require-module --test 'tests/unit/*.test.js'
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const apiFiles = (dir = 'api') => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? apiFiles(path.join(dir, d.name)) : d.name.endsWith('.js') ? [path.join(dir, d.name)] : []);

// Daily lets any participant of a room with enable_recording 'cloud' start a recording with startRecording(),
// whatever enable_recording_ui says; only the pass's own enable_recording stops it.
test('P9-01: every pass to a room that allows cloud recording turns recording off for non-admins', () => {
  for (const f of apiFiles()) {
    const src = read(f);
    if (!/enable_recording:\s*'cloud'/.test(src) || !src.includes('/meeting-tokens')) continue;
    const calls = src.split("'/meeting-tokens'").slice(1);
    for (const c of calls) {
      const props = c.slice(0, 1200);
      assert.ok(/enable_recording:\s*false/.test(props), `${f}: a meeting token without enable_recording: false`);
    }
  }
});

test('P9-01: the class pass keeps recording for admins only', () => {
  const src = read('api/join-session.js');
  assert.match(src, /\.\.\.\(isAdmin \? \{\} : \{ enable_recording: false \}\)/);
});

// Publishing by the Vercel API must wait for CI's "Deploy gate", or the tests and scans stop guarding production.
test('P9-02: the publish workflow waits for the Deploy gate before promoting', () => {
  const src = read('.github/workflows/publish-production.yml');
  const gate = src.indexOf('check_name=Deploy%20gate'), promote = src.indexOf('/promote/');
  assert.ok(gate > 0 && promote > gate, 'the gate check must come before the promote call');
  assert.match(src, /"completed success"\) echo/);
  assert.match(src, /checks: read/);
});
