# Findings, November 2026 audit

Running list, one section per phase. Format and rules: `docs/audit/2026-11/PLAN.md`. The October audit is `docs/audit/FINDINGS.md`.

| ID | Severity | Title | Location | Status |
|---|---|---|---|---|
| P1-01 | Low | Test code and a local server log were public on alimun.com | `vercel.json` 404 routes, `.vercelignore`, `serve.log` | Fixed |
| P1-02 | Low | Preview deployments get the production service-role key and every other server secret | Vercel → alimun-site → Environment Variables | Needs owner |
| P1-03 | Low | Daily.co call library loaded from unpkg without Subresource Integrity | `js/app/classes.js:16`, `js/app/teach-classes.js:15` | Fixed |
| P1-04 | Low | GitHub Actions pinned by tag, gitleaks binary downloaded without a checksum | `.github/workflows/*.yml` | Fixed |
| P1-05 | Low | Account-wide Supabase access token exposed to every step of the advisors job | `.github/workflows/supabase-advisors.yml:16` | Fixed |
| P1-06 | Low | Vulnerable dependencies: `qs`, `undici` (root); Astro 5.18.2 and its tree (`site/`) | `package-lock.json`, `site/package-lock.json` | Fixed (root); Accepted + Needs owner (Astro) |
| P1-07 | Low | Web Font Loader from ajax.googleapis.com without Subresource Integrity, inside locked blocks | `site/src/blocks/*/head.html`, root HTML | Needs owner |
| P1-08 | Info | CSP is report-only and has no report endpoint; `script-src 'unsafe-inline'` | `vercel.json:16` | Plan for Phase 6 (below) |
| P1-09 | Info | Unsubscribe links and IP hashes are keyed off the service-role key | `api/_lib/email.js:334`, `api/_lib/subscribe.js:35`, `api/help.js:280` | Needs owner (before any key rotation) |
| P1-10 | Info | The weekly advisor job hides every "definer function executable" warning | `.github/workflows/supabase-advisors.yml:33` | Handed to Phase 2 |
| P1-11 | Info | Secret scan of the full history: nothing ever committed | whole repository | Not an issue |
| P1-12 | Info | Headers, CORS and source exposure checked live | `vercel.json`, `api/*` | Not an issue |

## Phase 1: Secrets, supply chain, CI and hosting config (28 Nov 2026)

### P1-01 Low: Test code and a local server log were public on alimun.com (Fixed)
- **Where.** `serve.log` (committed 13 Nov 2026 by mistake), `tests/**`, `playwright.config.js`. None was in `.vercelignore` or the 404 routes in `vercel.json`, so all were served: `curl https://alimun.com/serve.log` and `/tests/unit/_fake-db.js` returned 200.
- **What an attacker gains.** No secrets. `serve.log` lists 46 local request paths (admin, teacher and learner app routes with `?sample=1`); the unit tests show the server's internal logic, table shapes, edge cases and an address pattern of the owner's inbox. Useful reconnaissance, nothing more.
- **Fix.** `serve.log` removed from git and `*.log` ignored; `/tests/`, `/test-results/`, `/playwright-report/`, `playwright.config.js` and `*.log` left out of the Vercel upload; 404 routes added for `tests`, `test-results`, `playwright-report`, `media`, `playwright.config.js` and the extensions `log bak orig map toml yml yaml`. The production smoke test (`scripts/ci/smoke-prod.sh`) now also expects 404 for `serve.log`, `playwright.config.js`, a test file, `api/_lib/email.js` and `.git/HEAD`.
- **Guard.** `tests/unit/hosting.test.js` resolves a list of 30 private paths through the `vercel.json` routes and fails unless each hits a 404 route; it also checks that public pages are not caught, that `.vercelignore` lists the private folders, and that `*.log` stays ignored.
- Already 404 before the fix (checked live): `api/**/*.js`, `supabase/`, `docs/`, `native/`, `mobile/`, `site/`, `scripts/`, `private/`, `*.md`, `*.sql`, `.env*`, `package.json`, `vercel.json`, `build.js`, `verify.js`, `.git/`, `.github/`, `.semgrep/`. `downloads/*.pdf` and `js/translations.js` are public by design.

### P1-02 Low: Preview deployments get production secrets (Needs owner)
- **Where.** Vercel project env (read through the API, names and targets only, no values): `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SECRET`, `CRON_SECRET`, `PRICING_HMAC_SECRET`, `APPROVAL_LINK_SECRET`, `WAITLIST_WEBHOOK_SECRET`, `VAPID_PRIVATE_KEY`, `GROQ_API_KEY`, `DAILY_CO_API_KEY` are set for **Production and Preview**. Git previews are off only for `rebuild-astro`, `claude/*` and `ccr-*`; any other branch pushed to GitHub builds a preview that runs with the production database's service-role key.
- **What an attacker gains.** Previews sit behind Vercel's login ("all except custom domains" protection) and fork pull requests need approval, so an outsider cannot reach them. The risk is code that has not been through the deploy gate (a work-in-progress branch, a Dependabot branch with a malicious package update) running with full database rights and the admin, cron and link-signing secrets.
- **Fix (owner, Vercel → alimun-site → Settings → Environment Variables).** Untick Preview for the service-role key and the secrets above, or point Preview at a separate Supabase project. If previews are not used at all, also add `"*": false` under `git.deploymentEnabled` and keep `main` deploying. Not changed here: the plan forbids changing Vercel settings.

### P1-03 Low: Daily.co library without Subresource Integrity (Fixed)
- **Where.** The learner and teacher classrooms add `https://unpkg.com/@daily-co/daily-js@0.79.0/dist/daily-iframe.js` with a script element and no `integrity`.
- **What an attacker gains.** Whoever controls that file on unpkg (unpkg itself, a hijacked CDN route) runs code on alimun.com/app with the signed-in user's session: read and act on their account, and for an admin everything.
- **Fix.** `integrity = sha384-i1y5JwLRTVN6GijS5VLsee149Gd+n8GOv/ex8iiD6LoTDa5O+9ghd5XxIjiGoxjV` (the same hash from unpkg, jsdelivr and the npm tarball). Checked in Chromium: the script loads with the hash and `window.DailyIframe` is defined.
- **Guard.** `tests/unit/hosting.test.js` fails if any file in `js/`, `app/` or root HTML loads a script from unpkg or jsdelivr without an exact version and an integrity hash. Supabase JS from jsdelivr already had one; jQuery from Webflow's CDN already had one.
- **Accepted.** Stripe.js, Cloudflare Turnstile and the Google tag cannot be pinned (the vendors forbid self-hosting or hashing them); they come from the vendors' own domains.

### P1-04 Low: CI actions by tag, gitleaks without checksum (Fixed)
- **Where.** `actions/checkout@v4` and `actions/setup-node@v4` in all three workflows; the gitleaks job piped a GitHub release download straight into `tar`.
- **What an attacker gains.** A moved tag or a swapped release asset runs code in CI. The CI token is read-only (`contents: read`; `issues: write` in two jobs) and no deploy secret lives in GitHub, so the reach is small, but the gate itself could be made to pass.
- **Fix.** Both actions pinned to the v4.4.0 commit SHAs; the gitleaks download is checked against the release's published SHA-256 before it is unpacked. No `pull_request_target`, no untrusted event text in `run:` steps (checked all three workflows).
- **Guard.** `tests/unit/hosting.test.js` fails on any `uses:` not pinned to a 40-character SHA. Dependabot (github-actions, monthly) keeps the pins current.

### P1-05 Low: Supabase access token visible to every step (Fixed)
- **Where.** `SUPABASE_ACCESS_TOKEN` was a job-level `env` in the weekly advisors job, so the checkout step and everything after it could read it. A Supabase personal access token manages every project on the account (SQL, keys, settings).
- **Fix.** Moved to the one step that calls the advisors API. Owner, optional: Supabase has no read-only token; if the job is not needed weekly, delete the secret from GitHub and run the advisors from a session instead.

### P1-06 Low: Vulnerable dependencies (root Fixed; Astro Accepted, Needs owner)
- **Root.** `npm audit`: `qs` 6.15.2 (moderate, used by `stripe` only to build request bodies, so the parsing bugs do not apply) and `undici` 7.28.0 (high, dev-only through `cheerio`). Fixed with `npm audit fix --package-lock-only`: `qs` 6.17.1, `undici` 7.30.2; `npm audit` now finds 0. Lockfiles: every package from registry.npmjs.org with an integrity hash (169 root, 380 `site/`).
- **`site/`.** Astro 5.18.2: one critical and three high advisories in `astro`, `sharp`, `zod`, `vite`. The public pages are built with `output: 'static'`, use no `define:vars` and no server islands, and only process the owner's own images at build time, so none of them is reachable from the live site. The fix is Astro 7 (two major versions), which would rebuild every locked block: owner decision. CI did not audit `site/` at all; Dependabot now watches `/site` weekly. A blocking `npm audit` for `site/` is not added to the deploy gate, because the accepted Astro advisories would stop every deploy.
- **Native.** `native/pubspec.lock` is checked in Phase 8.

### P1-07 Low: Web Font Loader without Subresource Integrity (Needs owner)
- `https://ajax.googleapis.com/ajax/libs/webfont/1.6.26/webfont.js` loads without `integrity` on every public page. It is a fixed version on Google's own CDN, so the realistic risk is low; the attack is the same as P1-03. The tag sits in owner-locked blocks (`site/src/blocks/head.html` and the other `head*.html` files in `site/locked.json`), so adding the hash is the owner's call. Suggested: add `integrity` and `crossorigin="anonymous"`, or drop the loader (the site's own fonts come from `fonts/`).

### P1-08 Info: Content Security Policy (plan for Phase 6)
- The policy is `Content-Security-Policy-Report-Only` and has no `report-uri`/`report-to`, so no violation report is collected anywhere.
- **Test with the policy enforced** (local server, the exact header from `vercel.json`, Chromium, 22 pages: home, tiers, sign-in, sign-up, contact, about, careers, services, a locale homepage, the old dashboards, `/app` learner home/classes/tutor/plan, teacher home/classes, admin home, `/app/check`, `/app/audio`, `/app/voices`): **no violations** apart from Web Font Loader requesting fonts.googleapis.com over `http:` on localhost, which is `https:` in production.
- **Not covered by that test** (check before enforcing): a live Daily call (`*.daily.co`, `*.pluot.blue`, blob workers), Stripe payment in `/app` (js.stripe.com, hooks.stripe.com, api.stripe.com), a Turnstile solve, Google Analytics after consent, signed Supabase storage media, the native app's WebViews.
- **Plan.** Phase 6: add a report endpoint for a few days, then switch the header to enforcing. `script-src 'unsafe-inline'` stays needed by the Webflow pages and inline scripts; enforcing still blocks loading scripts from or sending data to unlisted hosts, `<object>` and `<base>` injection, and framing.

### P1-09 Info: Keys derived from the service-role key (Needs owner before any rotation)
- `UNSUBSCRIBE_SECRET` is not set in Vercel, so unsubscribe links are signed with a key derived from `SUPABASE_SERVICE_ROLE_KEY`; the subscribe and help rate limits hash IP addresses with it too. This is not a leak (HMAC output only), but **rotating the service-role key would silently break every unsubscribe link already sent**. Before a rotation, set `UNSUBSCRIBE_SECRET` in Vercel to the current derived value (HMAC-SHA256 of the service-role key over `alimun-unsubscribe-v1`, hex), so old links keep working.
- Also seen: both `DAILY_API_KEY` and `DAILY_CO_API_KEY` are set; Phase 7 checks which one the code uses.

### P1-10 Info: Advisor filter (handed to Phase 2)
- The weekly job drops every `authenticated_security_definer_function_executable` warning, so a new definer function that signed-in users can call never raises an issue. Phase 2 lists those functions one by one and narrows the filter to the reviewed names.

### P1-11 Info: Secret scan (Not an issue)
- gitleaks 8.21.2 with `.gitleaks.toml` over **all 1,281 commits on all 63 branches** (history unshallowed first) and over the working tree: no leaks. By hand over the full `git log -p` of every branch: no `sk_live_`, `rk_live_`, `sk_test_`, `whsec_`, Resend `re_`, Google `AIza`, `sb_secret_`, Anthropic/OpenAI keys, RevenueCat `appl_`/`goog_`, private keys, or JWTs with a payload (the only `eyJ` string is the header-only placeholder in `.env.example`); no secret values assigned to `CRON_SECRET`, `ADMIN_SECRET` or `DAILY_API_KEY`; no keystores, `key.properties`, `google-services.json` or `.p8/.p12` files ever added.
- What the browser receives: the only key in `js/`, `app/`, HTML, `site/` and the service workers is the publishable Supabase key (`sb_publishable_…`, 61 places); the Stripe publishable key comes from `/api/stripe?action=config`. The VAPID public key is public by design.
- No handler logs a secret or the `Authorization` header; no secret is taken from a URL query string.

### P1-12 Info: Headers, CORS, exposure (Not an issue)
- Live on alimun.com: HSTS (2 years, includeSubDomains, preload), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` plus `frame-ancestors 'self'`, `Referrer-Policy: strict-origin-when-cross-origin`, a narrow `Permissions-Policy`.
- CORS on `/api`: every handler that sets it allows only `APP_URL` (https://alimun.com), never `*`, never with credentials; the API uses bearer tokens, not cookies.
- Vercel project: directory listing off, fork protection on, preview protection on. No `security.txt` (`/.well-known/security.txt` is 404): optional, owner's choice of contact address.
- October finding WEB-14 ("build.js and verify.js cannot act as CI gates") is superseded by the CI deploy gate (27 Nov 2026).
