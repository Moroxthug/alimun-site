// Every .js file under api/ (outside _-prefixed helper folders/files) becomes
// one serverless function. Hobby allowed 12; the owner moved the project to Pro
// on 23 Oct 2026, so the cap is now a guard against splitting handlers for no
// reason (CLAUDE.md, "Functions"), not a plan limit. 21 since 12 Nov 2026: api/material.js (the free limit,
// docs/APP_PLAN.md) is separate because it carries the private course files.
// 22 since 14 Nov 2026: api/ops.js (verified classes and automations, docs/OPERATIONS_PLAN.md) is its own feature.
// 25 since 25 Nov 2026 (deploy gate): api/help.js (Help and Support, 16 Nov), api/account.js (deleting one's own
// account, 17 Nov) and api/onboarding.js (teacher onboarding, 19 Nov) are separate features; the check had been
// failing since 16 Nov because the number was not raised with them.
// 26 since 1 Dec 2026: api/webhooks/resend.js (incoming emails, docs/PROGRESS.md 1 Dec) is separate because Resend
// signs the raw request body, which a shared JSON handler cannot check.
const fs = require('fs');
const path = require('path');

const MAX = Number(process.env.MAX_FUNCTIONS || 26);
const apiDir = path.resolve(__dirname, '..', '..', 'api');

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (name.startsWith('_') || name.startsWith('.')) continue;
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, out);
    else if (/\.(js|mjs|cjs|ts)$/.test(name)) out.push(path.relative(apiDir, p));
  }
  return out;
}

const fns = walk(apiDir).sort();
console.log(`${fns.length} functions (limit ${MAX}):\n  ` + fns.join('\n  '));
if (fns.length > MAX) {
  console.error(`\nToo many serverless functions: ${fns.length} > ${MAX}. Add an ?action= to an existing handler instead.`);
  process.exit(1);
}
