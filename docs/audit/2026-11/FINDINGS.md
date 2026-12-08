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
| P1-10 | Info | The weekly advisor job hides every "definer function executable" warning | `.github/workflows/supabase-advisors.yml:33` | Fixed in Phase 2 (P2-05) |
| P1-11 | Info | Secret scan of the full history: nothing ever committed | whole repository | Not an issue |
| P1-12 | Info | Headers, CORS and source exposure checked live | `vercel.json`, `api/*` | Not an issue |
| P2-01 | High | Any new account could give itself the paid plan (`plan_given_until`) when creating its learner profile | `supabase/migrations/202611072000_ui_lang.sql` (guard redefined) | Fixed (applied 1 Dec 2026) |
| P2-02 | Low | Teachers can read their learners' Stripe ids, tier and plan dates (October TEA-07) | `student_profiles` select policy and column grants | Accepted, Needs owner |
| P2-03 | Low | Practice scores are graded in the browser; material homework turns them into a graded submission | `practice_progress` policies, `complete_material_homework` | Accepted |
| P2-04 | Low | Admin account has no second factor; leaked-password protection is off | Supabase Auth | Needs owner |
| P2-05 | Info | 31 definer functions callable by signed-in users, reviewed one by one | `public.*` | Not an issue; advisor filter narrowed (Fixed) |
| P2-06 | Info | The RLS test suite was never run in CI and had stopped working | `supabase/tests/*`, `.github/workflows/ci.yml` | Fixed |
| P2-07 | Info | Tables, views, grants, storage, realtime, secrets in the database and old Partial findings | whole database | Not an issue |
| P3-01 | Low | Cron secret compared with `===` (not constant time) | `api/ops.js:53`, `api/pricing.js:760,773,804,825`, `api/cron-reminders.js:26` | Fixed |
| P3-02 | Medium | Anyone can sign any address up for marketing emails, and undo someone's unsubscribe | `api/_lib/subscribe.js:76-79` | Needs owner |
| P3-03 | Low | Withdrawal receipt emailed to whatever address is typed in the form | `api/withdraw.js:154` | Fixed |
| P3-04 | Low | Withdrawal form never found the learner's purchases (profile looked up by the wrong column) | `api/withdraw.js:115` | Fixed |
| P3-05 | Low | Check-in link acts on GET, so mail scanners can check a teacher in | `api/ops.js:977` | Needs owner |
| P3-06 | Low | A malformed link signature crashes the request (500) and alerts the owner | `api/_lib/email.js:348,365` | Fixed |
| P3-07 | Low | A suspended teacher could still write 1:1 notes and mark bookings completed | `api/_lib/one-on-one.js:271` | Fixed |
| P3-08 | Info | A class with an unknown tier would pass the plan-tier check | `api/enroll.js:146` | Fixed |
| P3-09 | Info | `ops.js` returns raw error text (database and Daily messages) to callers | `api/ops.js:1071` | Accepted |
| P3-10 | Info | Rate limits on reset and contact are per server instance; captcha passes when Cloudflare is unreachable | `api/auth.js:249`, `api/_lib/contact.js:150`, `api/_lib/captcha.js:36` | Accepted |
| P3-11 | Info | Waitlist offer webhook falls back to `ADMIN_SECRET` and can resend an open offer | `api/waitlist/send-offer.js:28` | Accepted |
| P3-12 | Info | Every API action reviewed (table below); no IDOR, mass assignment, open redirect or role from `user_metadata` | `api/*` | Not an issue |
| P4-01 | Low | A dispute's pause was undone by the next subscription update or renewal | `api/_lib/entitlements.js:262,297` | Fixed |
| P4-02 | Low | Disputed voice minutes (Stripe) and store-refunded minutes (RevenueCat) were kept | `api/_lib/entitlements.js:352`, `api/webhooks/revenuecat.js:74` | Fixed |
| P4-03 | Low | A pack reservation holds a seat with nothing charged; one card can fill a room from many accounts | `api/pricing.js:325`, `api/_lib/rooms.js:388` | Fixed per room (second pass); Needs owner |
| P4-04 | Low | A founding seat is claimed before the charge and kept after a decline | `api/pricing.js:266` | Accepted |
| P4-05 | Low | Seat and trial checks are not atomic: parallel purchases can overbook a room by one or pass two trials | `api/pricing.js:165,193,300` | Trial: fixed for quotes bought one after the other (second pass); parallel case Accepted |
| P4-06 | Info | The old checkout (`/api/stripe?action=create-checkout`) and its webhook path are still live; every old price is inactive in Stripe | `api/stripe.js:200`, `api/webhooks/stripe.js:338` | Needs owner |
| P4-07 | Info | Minutes refunded in several partial steps are over-deducted (cumulative refund amount) | `api/_lib/entitlements.js:330` | Fixed (second pass) |
| P4-08 | Info | Price, band, currency, coupons, webhooks, idempotency, RevenueCat, credits and payouts checked | `api/*`, database | Not an issue |
| P4-09 | High | Any paid plan (even the app at €4.99) opened the classes of a pack that was never paid, refunded or disputed | `api/join-session.js:183` | Fixed |
| P4-10 | Medium | A reserved pack whose first payment failed kept its seat and the learner's place for good | `api/_lib/entitlements.js` `onInvoiceFailed`, `startPack` | Fixed |
| P4-11 | Low | The free first class of the launch had no place limit | `api/_lib/launch.js` `register` | Fixed |
| P4-12 | Info | A second Stripe webhook endpoint outside alimun.com receives every payment event | Stripe → Webhooks: `ops-hub-blue.vercel.app` | Needs owner (confirm) |
| P4-13 | Info | `REVENUECAT_WEBHOOK_SECRET` is not set, so store purchases would be refused | Vercel env | Needs owner (before store sales) |
| P5-01 | Low | A learner could hold several live tutor calls at once for the price of one (pass after pass to Google) | `api/tutor.js` handleLiveStart | Fixed |
| P5-02 | Low | Visitors on the public Help page used up the first admin's own daily AI calls | `api/help.js:258`, `api/ai.js` reserveQuota | Fixed |
| P5-03 | Low | Free tutor minutes per new account and no per-learner tutor budget: many accounts can spend the shared daily tutor budget | `api/_lib/tutor-brain.js` reserve | Needs owner |
| P5-04 | Info | A learner can steer their own tutor (live call, transcript lines, cascade notes); nothing reaches other people or other actions | `api/tutor.js`, `api/_lib/tutor-live.js` | Accepted |
| P5-05 | Info | A learner's homework text can try to steer the teacher's drafted grade | `api/ai.js` handleGradeSubmission | Accepted |
| P5-06 | Info | Visitors' Help answers draw on teacher articles too | `api/help.js:216` | Not an issue |
| P5-07 | Info | Keys, prompts, output checks, escaping, caps, audio, retention and AI disclosures checked | `api/ai.js`, `tutor.js`, `help.js`, `speech.js`, `_lib/tutor-*.js` | Not an issue |
| P6-01 | Low | A teacher could point the learners' "class notes PDF" button at any https site | `js/app/classes.js` notes list | Fixed |
| P6-02 | Low | Password-reset and teacher-invite tokens were sent to Google Analytics and kept in the browser history | `reset-password.html`, `js/cookies-banner.js` | Fixed |
| P6-03 | Low | Pop-up and notification links accepted `/\host`, which browsers open as another site | `admin-push-sw.js:19`, `api/_lib/admin-push.js:31`, `js/app/bell.js:50` | Fixed |
| P6-04 | High | A teacher could run script in learners' (and an admin's) browsers through the class board's stroke points | `js/app/board.js` `itemSvg`, `pg` | Fixed |
| P6-05 | Info | "View as" draws a person's dashboard with the admin's own token, so any dashboard XSS would be admin XSS | `js/app/data.js:28-84` | Accepted |
| P6-06 | Info | CSP is still report-only; reports are now collected, enforcing waits for them | `vercel.json`, `api/_lib/csp-report.js` | Needs Phase 9 / owner |
| P6-07 | Info | Escaping, URLs, redirects, service workers, storage, postMessage, `target=_blank`, translations checked | `js/`, `js/app/*`, root HTML, `site/` | Not an issue |
| P7-01 | Low | Deleting an account left its footer newsletter sign-up, so the deleted learner joined the newsletter audience | `api/account.js` handleDelete | Fixed |
| P7-02 | Info | The admin audio generator fetched its plan from the request's `x-forwarded-host` | `api/speech.js` generate | Fixed |
| P7-03 | Info | Rooms allow cloud recording for the server; Daily's docs do not say whether a non-owner can start one from the browser | `api/join-session.js`, `create-cohort.js`, `cron-create-rooms.js` | Needs Phase 9 (live test) |
| P7-04 | Info | The launch's free first class has no captcha of its own | `api/pricing.js` launch-register | Accepted |
| P7-05 | Info | A few rows outlive a deleted account: contact messages and visitor help requests by address, `class_presence` and `message_reads` by id | database | Accepted |
| P7-06 | Info | Daily, recordings, email, captcha, rate limits, SSRF, uploads and push checked | `api/*`, storage, Supabase Auth | Not an issue |
| P8-01 | Low | Complete course books kept on the phone were readable by another account on the same phone | `native/` offline books | Fixed |
| P8-02 | Low | The app's sign-in went into Google backups and phone-to-phone transfers | `native/android`, `mobile/*/android` | Fixed (Android); Needs owner (iOS Keychain) |
| P8-03 | Low | The captcha web view allowed any address containing "challenges.cloudflare.com" | `native/` captcha web view | Fixed |
| P8-04 | Info | Android release build signed with the debug key | `native/android/app/build.gradle.kts` | Needs owner |
| P8-05 | Info | iOS has no microphone sentence | `native/ios/Runner/Info.plist` | Needs owner |
| P8-06 | Info | Secrets, manifest, ATS, token storage, web views, RevenueCat keys, logging checked | `native/`, `mobile/` | Not an issue |
| P9-01 | Low | A learner's or teacher's class pass could start a cloud recording from the browser console (answers P7-03) | `api/join-session.js` meeting token | Fixed |
| P9-02 | Medium | Since 7 Dec the "Publish to alimun.com" workflow put every main build live without waiting for the CI Deploy gate | `.github/workflows/publish-production.yml` | Fixed |
| P9-03 | Low | CI was red on main from 7 Dec: a unit test had a subscription period that ended on 6 Dec | `tests/unit/pricing.test.js:287` | Fixed |
| P9-04 | Info | `/api/speech?action=status` tells anyone the speech models, voices and bucket name | `api/speech.js:375` | Accepted |
| P9-05 | Info | CSP stays report-only: public pages are clean, the signed-in classroom and checkout could not be checked | `vercel.json` | Needs owner (closes P6-06 for this audit) |
| P9-06 | Info | Live pass: every API action anonymous and with forged tokens, every table and function as `anon`, learner and teacher row access, headers, exposure, signed links, fixed findings | production | Not an issue |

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

## Phase 2: Database (29 Nov 2026)

Read-only against production (`dgaiasmefcbrtzqwdyri`) through the Supabase connector: every table, view, policy, grant, function, trigger, bucket and publication, plus the security advisors. Locally: `supabase/tests/run-local.sh` rebuilds a database from all 95 migrations (each twice) and runs `supabase/tests/rls.sql`, now 164 checks, all passing.

### P2-01 High: free paid plan for any new account (Fixed, applied 1 Dec 2026)
- **Where.** `guard_student_profile_columns()` on `student_profiles`. On 7 Nov `202611071000_admin_given_plan.sql` added `plan_given_until` (a plan the admin gives without payment) and made the guard clear it when a profile is created from the browser. The same day `202611072000_ui_lang.sql` redefined the guard to add `ui_lang` from an older copy and lost that line. Production runs the later version.
- **How it is exploited.** Learner profiles are created by the browser (`welcome.html`, policy `student_profiles_insert`: `user_id = auth.uid()`). Sign up, confirm the email, then instead of the normal insert send `POST /rest/v1/student_profiles` with the publishable key, the account's own token and `{"user_id": "<own id>", "full_name": "x", "language": "English", "level": "A1", "goal_track": "foundations", "plan_given_until": "2099-01-01"}`. `api/_lib/plan.js` and the SQL helpers (`can_join_waitlist`, `tutor_plan_allowance`, the class access checks in `202611121300_pricing_access.sql`) then treat the account as paying: tutor and speaking minutes (real AI cost), materials, waitlist places and class access, for as many accounts as an attacker makes. Updating an existing profile is blocked (the column is not in the client list), so only a profile's first insert is affected.
- **Exploited?** No sign of it: one profile in production has `plan_given_until`, created 8 Sep 2026 and set by the admin on 10 Nov.
- **Fix.** `supabase/migrations/202611291200_audit_student_profile_guard.sql` restores the line (the rest of the function is the production version unchanged). Applied to production on 1 Dec 2026 on the owner's yes, through the Supabase connector, after checking that the live function still matched the migration apart from that line. Verify query: `insert_clears_plan = true`, `trigger_ok = true`; still one profile with a given plan (the 8 Sep account), so nobody used the hole.
- **Guard.** `rls.sql`: "signup cannot give itself a plan" (fails without the migration, checked) and "give own plan" (update raises). The RLS suite now runs in CI as part of the deploy gate (P2-06), so a migration that redefines a guard from an old copy fails the gate.

### P2-02 Low: teachers see their learners' billing columns (Accepted, Needs owner)
- `student_profiles_select` lets a teacher read the full row of each learner they teach, including `stripe_customer_id`, `stripe_subscription_id`, `stripe_subscription_status`, `tier` and `plan_given_until`. This is the October finding TEA-07, still open. The ids are useless without Alimun's Stripe secret key, so the gain is knowing who pays and for what. Column grants cannot differ between the learner and the teacher, so the fix is a narrow view or definer function for teachers (name, level, language, time zone) and dropping `teaches_student` from the table policy; the teacher dashboard reads these rows in several places, so it is a planned change, not a quick one. Owner: say if this is wanted.

### P2-03 Low: self-graded practice (Accepted)
- `practice_progress` rows (`done`, `graded_score`) are written by the learner's browser, because the built-in exercises are checked in the browser. `complete_material_homework()` copies that score into a `graded` homework submission the teacher sees. A learner can give themselves any score on their own practice and material homework. No other account, no money and no teacher-graded homework is affected (`guard_submission_columns` still stops a learner grading a written submission). Accepted as the design of instant-feedback exercises; teachers should read these scores as self-checked.

### P2-04 Low: admin sign-in (Needs owner)
- The only admin account has no verified second factor (`auth.mfa_factors`: none). Whoever gets the admin password (phishing, reuse) has every learner's data, refunds and email sending. Supabase supports TOTP for every plan: owner, enrol an authenticator app on the admin account. `api/` and `is_admin()` could later require `aal2` for admin actions.
- Leaked-password protection is off (advisor). It is a Supabase Pro feature; turn it on if the project is on Pro (Authentication → Policies).
- Auth settings could not be read from here (the Management API needs a personal token that this session does not have). From the database: email is the only provider, no anonymous users, one account unconfirmed and never signed in. Owner, please check in Authentication → Settings: "Confirm email" on, Captcha (Turnstile) on, the redirect allow-list holds only `https://alimun.com/**` (and the app scheme), OTP expiry at most 1 hour.

### P2-05 Info: definer functions (Not an issue; advisor filter Fixed)
- Every `SECURITY DEFINER` function in `public` has a fixed `search_path`. Four use `search_path = public` (`touch_online`, `open_thread`, `can_see_thread`, `my_threads`) instead of `''`; neither `anon` nor `authenticated` can create objects in `public`, so this cannot be abused.
- `anon` can execute only `public_teacher_rows` (approved teachers' public columns), `is_client_write` and two `teacher_public` helpers.
- The 31 definer functions signed-in users can execute, read one by one: the `admin_*` functions start with `is_admin()`; `set_cohort_lesson_start` and `set_session_lesson` require the teacher of the class or the admin; `open_thread` checks enrolment or teaching; `complete_material_homework` and `submit_welcome_poll` act on the caller's own profile (the poll's 10 tutor minutes once per profile); `cohort_classmates` requires enrolment or teaching; the rest are booleans or ids about the caller. Five of them (`admin_matching`, `admin_test_users`, `touch_online`, `was_in_session`, `was_in_cohort`) were missing from the allow-list in `rls.sql`; added.
- `.github/workflows/supabase-advisors.yml` no longer drops every "definer function executable" warning: it keeps a list of these 31 names, so a new one opens the weekly issue until it is reviewed and added (closes P1-10).

### P2-06 Info: RLS tests not in CI (Fixed)
- `supabase/tests/run-local.sh` had stopped working in mid-November (migrations counting `cron.job`, reading `auth.users.last_sign_in_at`, finding the owner's new account and production room ids), and nothing ran it, so P2-01 went unnoticed. Fixed: the platform shim now has `cron.job`/`cron.schedule` stubs and the missing `auth.users` columns, the runner adds the owner's current account and the intensive room's teacher, and the two room-moving migrations skip a database without those rooms (a no-op guard; production already ran them).
- New CI job "Database row security tests" (Postgres 16 service) runs the whole suite and is part of the deploy gate.

### P2-07 Info: the rest of the database (Not an issue)
- **Tables.** Row security is on for every table in `public`. Four tables have no policies (`admin_push_subscriptions`, `ops_alert_log`, `quotes`, `trial_markers`) and no grants to `anon` or `authenticated`: server only. `anon` can read only `teachers_public`, `country_bands`, `help_articles`, `price_book` and `products`. Every view uses `security_invoker`.
- **Column guards** from `docs/phase-1-db-lockdown.md` are all attached: `student_profiles` (apart from P2-01), `teacher_profiles` (insert forces pending status, 22 rate, no badges), `session_attendance` (learners may only set `left_at`), `assignment_submissions`, `assignments`, `cohort_waitlist`, `session_notes`. Write policies on every other table are scoped to the caller's own rows or the teacher of the class (reviewed: messages, boards, sets, reviews, availability, notifications, vocabulary, practice, consents, activity events with an event allow-list and a rate limit).
- **Storage.** `session-notes-pdfs` is private, 10 MB, a MIME allow-list without HTML or SVG, paths `shared/<session>/` checked by `can_use_session_files`, delete only by the uploader. `tutor-audio` and the old `session-notes` are private and server or admin only. `course-audio` and `teacher-tutorial` are public on purpose (course audio, the teacher tour video); uploads to them are admin only.
- **Realtime.** The publication carries 21 tables (profiles, enrolments, sessions, messages, notifications, entitlements, help requests and others). Postgres-changes events go through the same row security as a select, so a subscriber sees only rows it may read. `realtime.messages` has row security with no policies, so private broadcast channels are closed.
- **Secrets in the database.** `app_settings` holds `admin_secret` and `waitlist_webhook_secret` (used by the database to call `api_url`); the only policy is `is_admin()` and no other role has a grant. Known since October and accepted; rotate them with the other keys if they are ever rotated.
- **`user_metadata`.** Only the sign-up triggers read it: the role picked at sign-up (`student` or `teacher`, never anything else, and never overwriting `app_metadata.role`), country, dashboard language, consent and sign-up source, and display names in admin views. Nothing authorises on it. A "teacher" from sign-up is an applicant: every teacher helper requires `status = 'approved'`.
- **October Partial findings re-checked.** AUTH-01 (paid tier on profile insert): fixed, the guard forces `free` (but see P2-01). STU-11 (settings columns missing): fixed, the columns exist and are in the client list. TEA-02 (suspended teachers keep access): fixed, `my_teacher_profile_id`, `teaches_cohort`, `teaches_student` and `teaches_session` require an approved teacher, covered by the suspended-teacher tests. TEA-07: still open, now P2-02.

## Phase 3: API authorisation (29 Nov 2026)

Every handler in scope was read path by path: `account`, `auth`, `onboarding`, `enroll` (with `_lib/seat`, `one-on-one`, `plan`), `withdraw`, `join-session`, `material`, `create-cohort`, `generate-notes-pdf`, `send-admin-email` (with `_lib/subscribe`, `contact`, `captcha`), `admin/teacher` (with `_lib/admin-ops`), `campaigns`, `ops` (with `_lib/automation`, `class-verify`, `interviews`, `trials`, `test-accounts`, `admin-push`), `waitlist/*`, `cron-*`, and the signed-link code in `_lib/email.js`. Read-only checks against production through the Supabase connector (profile ids, cohort tiers) and the Vercel API (variable names only).

### Who may call what

| Handler | Action | Method | Who | JWT checked on the server | Admin from `app_metadata` |
|---|---|---|---|---|---|
| account | delete-check, delete | GET, POST | the account itself (not admin, not teacher); `confirm` must equal its email | yes | yes |
| auth | reset | POST | anyone (captcha, per-IP and per-email limits, same answer whether the account exists) | n.a. | n.a. |
| auth | unsubscribe (`u=`, `n=`) | GET page, POST acts | signed link | n.a. | n.a. |
| onboarding | admin | GET | admin | yes | yes |
| onboarding | practice, state, tour | POST/any | the teacher's own profile | yes | n.a. |
| enroll | enrol, switch, waitlist, leave | POST | the learner, with an active plan and the class's tier | yes | n.a. |
| enroll | oto-status, oto-book, oto-cancel | POST | the learner (booking is theirs; slot from the server) | yes | n.a. |
| enroll | oto-note | POST | the booking's approved teacher | yes | n.a. |
| withdraw | contracts, submit | GET, POST | the account itself (5 a day) | yes | n.a. |
| material | `path=` | GET | active plan, approved teacher or admin; path regex | yes | yes |
| join-session | sessionId | POST | the class's teacher, an enrolled learner with a plan, a pass holder, or admin; 15 min before to 90 after; only admin is Daily owner | yes | yes |
| join-session | bookingId | POST | the booking's teacher or learner, or admin | yes | yes |
| create-cohort | own class | POST | approved teacher; `teacher_id` refused unless admin | yes | yes |
| generate-notes-pdf | publish | POST | the class's approved teacher or admin | yes | yes |
| send-admin-email | tier-upgrade, promo | POST | admin | yes | yes |
| send-admin-email | subscribe, contact | POST | anyone (captcha, limits); contact goes only to `CONTACT_EMAIL` | n.a. | n.a. |
| admin/teacher | approve, reject | GET page, POST acts | signed link, 7 days, works once (only while pending) | n.a. | n.a. |
| admin/teacher | notify | POST | the applicant (own profile, cooldown) | yes | n.a. |
| admin/teacher | set-status, invite, emails, session-update, enrollment-move, enrollment-remove, class-update, waitlist-offer | POST | admin | yes | yes |
| campaigns | audience, test, preview, send, banner_save/activate/stop/list | POST | admin, or the campaign agent key (32+ characters, hashed, constant time) | yes | yes |
| campaigns | click, banner, banner_click | GET | anyone; click signed, redirect only to `https://alimun.com/` | n.a. | n.a. |
| ops | cron-class-watch, cron-alerts, cron-clips, cron-digest | GET | `CRON_SECRET` | n.a. | n.a. |
| ops | checkin | POST | the class date's teacher or substitute, from 1 hour before to the end | yes | n.a. |
| ops | checkin-link, trial-rate-link | GET | signed link (see P3-05) | n.a. | n.a. |
| ops | interview-hours, -invite, -decide; trial-file, -slots, -schedule, -invite, -cancel, -decide; automation-set, verify-session, record-start/stop, recording-link, recording-keep, digest-now | POST | admin | yes | yes |
| ops | interview-state, -book, -join | POST | the waiting teacher's own profile (join also admin) | yes | yes |
| ops | trial-mine, trial-answer, trial-rate | POST | the learner (own invitation) | yes | n.a. |
| waitlist/send-offer | send | POST | `WAITLIST_WEBHOOK_SECRET` (constant time) | n.a. | n.a. |
| waitlist/cron-expire-offers, cron-create-rooms, cron-reminders | run | GET | `CRON_SECRET` (constant time) | n.a. | n.a. |

No action takes a row id from the body without checking it against the caller, no handler spreads the body into an insert or update, every redirect goes to a fixed alimun.com path, no secret is read from a query string, and CORS allows only `https://alimun.com`. Email templates escape every value (`renderEmail`, `L.html`), and subjects lose CR/LF.

### P3-01 Low: cron secret not compared in constant time (Fixed)
- `ops.js` and four cron actions in `pricing.js` compared `Authorization` with `'Bearer ' + CRON_SECRET` using `===`; `cron-reminders.js` used `timingSafeEqual` but returned early on a length difference. All failed closed when the secret was unset. A remote timing attack on a serverless function is not practical, so the gain is theoretical.
- **Fix.** `api/_lib/secret-auth.js` (`bearerOk`, `cronOk`): hashes both sides, `timingSafeEqual`, refuses an unset secret. Used by `ops.js`, `pricing.js`, `cron-reminders.js`.
- **Guard.** `tests/unit/secret-auth.test.js` (behaviour, and no `headers.authorization ===` anywhere under `api/`); Semgrep rule `secret-compare-not-constant-time`.

### P3-02 Medium: marketing sign-ups without confirmation (Needs owner)
- **Where.** `POST /api/send-admin-email?action=subscribe` with `{"email":"victim@example.com","source":"footer"}` stores the address with `offers_consent = true`; if it was already there and had unsubscribed, the second branch sets `unsubscribed_at = null` and consent back on. Newsletter campaigns (`api/campaigns.js`, `offers_consent = true`) then email it. Turnstile is set in production and the limits are 5 per IP and 300 per hour, so it takes effort, but nothing proves the address belongs to the person who typed it.
- **What an attacker gains.** Alimun emails people who never agreed (an ePrivacy/GDPR consent problem and spam complaints against alimun.com's sending reputation), and someone who unsubscribed can be put back on the list by anyone.
- **Why not fixed here.** Turning consent back on after a new footer sign-up is the owner's own rule (7 Nov 2026, comment in the code), and the fix (double opt-in) needs a confirmation email whose copy does not exist yet.
- **Suggested fix.** Store a footer sign-up as pending and email a signed confirm link (`mail.linkSig`); set `offers_consent` and clear `unsubscribed_at` only when it is clicked. Production today: 2 sign-ups with consent.

### P3-03 Low: withdrawal receipt to any address (Fixed)
- A signed-in account could send `POST /api/withdraw?action=submit` with any `email`, and Alimun's domain emailed that address a receipt holding the attacker's name, reason and free text (escaped, but readable text and plain-text links get through). Accounts are free; 5 a day per account.
- **Fix.** The receipt goes to the account's own address; the typed address is still stored with the request and shown to the owner in the notice. The response returns the address actually used, which the screen already shows.

### P3-04 Low: withdrawal form could not see purchases (Fixed)
- `profileOf` looked up `student_profiles` by `id = <auth user id>`; the profile id is its own uuid (production: 0 of 49 profiles match), so the list of purchases to withdraw from was always empty and the name and language defaults were lost. Learners could only withdraw through "other". Not an access hole, but the online withdrawal the EU directive requires did not work as designed.
- **Fix.** `.eq('user_id', userId)`. Guard: `tests/unit/api-authz.test.js`.

### P3-05 Low: check-in link acts on GET (Needs owner)
- The reminder email 1 hour before class carries `GET /api/ops?action=checkin-link&s&u&sig`, which records the check-in straight away. Link scanners (Outlook Safe Links and similar) open every link in an email, so a scanner can check a teacher in. The effect is that the "no check-in 5 minutes before" alert stays quiet; the late-teacher check reads who is really in the Daily room and is not fooled. The trial rating link (`trial-rate-link`) has the same shape; a scanner could only record the top button's score for that learner.
- **Suggested fix.** The GET shows a small confirm page and the check-in happens on a POST from it (as the approve/reject links already do). Left to the owner because it adds a step for teachers and needs the page's copy.

### P3-06 Low: malformed signature crashes signed-link handlers (Fixed)
- `checkUnsubscribe` and `checkLinkSig` compared lengths in characters, then bytes in `timingSafeEqual`; a signature with multi-byte characters (`s=éééé…`, right length) threw `RangeError`, a 500, and an owner alert through `alerts.watch` (at most once an hour). Gain: alert noise.
- **Fix.** `sigEqual` refuses anything that is not base64url before comparing byte buffers of equal length. Guard: `tests/unit/api-authz.test.js`.

### P3-07 Low: suspended teacher could write 1:1 notes (Fixed)
- `oto-note` only checked that the caller's teacher profile owned the booking, not that the teacher was approved. A suspended teacher could still write notes on their own past bookings and mark them completed. Fix: the profile must be `approved` (as `join-session` already requires). Guard: unit test.

### P3-08 Info: unknown class tier (Fixed)
- `TIER_WEIGHTS[cohort.tier] || 0` let a class with a tier outside the four plan tiers be joined by any learner with an active plan. In production every open class without a product key is `focused` and closed classes are refused, so nothing was reachable. `/api/enroll` now refuses such a class.

### P3-09 Info: raw error text from `ops.js` (Accepted)
- The catch-all returns `e.message`, which can hold a PostgREST message or up to 200 characters of a Daily response. Almost every path is admin-only; the teacher and learner paths (interview booking, trial answers, check-in) throw only app-written messages or database constraint text. No secret is ever in it.

### P3-10 Info: in-memory limits, captcha when Cloudflare is down (Accepted)
- The reset and contact limits live in memory per warm instance, and `captcha.verify` lets a request through when Cloudflare cannot be reached (by design, so the forms keep working). `TURNSTILE_SECRET_KEY` is set for Production (checked by name in Vercel). The worst case is extra reset emails to one address or spam in the owner's inbox; no account can be taken over. The subscribe limit is kept in the database.

### P3-11 Info: waitlist offer webhook (Accepted)
- `send-offer.js` falls back to `ADMIN_SECRET` when `WAITLIST_WEBHOOK_SECRET` is unset (it is set in Production) and can resend an open offer's email as often as the caller likes, but only with the secret.

### Handed to later phases
- Phase 6: the class's teacher can update `session_notes.pdf_url` directly (row security allows it); check that the learner dashboard accepts only an https Supabase storage URL there before it becomes a link.
- Not security, seen in passing: the notes email shows the due date as "5 December 2026T12:00:00Z" (`api/generate-notes-pdf.js:332` appends a time to an already formatted date). Listed in `docs/PROGRESS.md`.

## Phase 4: Money (29 Nov 2026)

Read path by path: `api/stripe.js`, `api/pricing.js` (setup, quote, purchase, confirm, rooms, contracts, admin money actions, crons), `api/_lib/pricing.js`, `entitlements.js`, `launch.js`, `rooms.js` (seat and level checks), `seat.js`, `one-on-one.js`, `finance.js`, `tutor-packs.js`, `plan.js`, `api/webhooks/stripe.js`, `api/webhooks/revenuecat.js`. Read-only against production: the price ids `/api/stripe?action=config` publishes (looked up in Stripe), `app_settings` pricing keys, the definer functions `claim_founding_seat`, `set_band`, `sync_access`, `pause_unpaid_entitlements`, `room_seats`, `session_seats`, `book_one_on_one`, `cancel_one_on_one`, `tutor_add_credit`, the unique indexes on entitlements, ledger and webhook logs, and the write policies on the money tables (none for learners). Production today: 6 entitlements, 1 spent quote, 0 disputes, founding seats 2 of 500.

### P4-01 Low: a dispute's pause was undone (Fixed)
- **Where.** `charge.dispute.created` pauses the entitlement, but `onSubscription` turned `paused` back into `active` whenever Stripe still called the subscription active, and `onInvoicePaid` set `active` on every paid invoice. The subscription stays active in Stripe during a dispute.
- **How it is exploited.** A learner disputes the month's charge with their bank (the money goes back to them), then opens the billing portal and turns renewal off and on: Stripe sends `customer.subscription.updated` with status active and access comes straight back for the month they clawed back. Alimun also pays the dispute fee.
- **Fix.** `disputeHolds()`: a paused entitlement stays paused while a dispute logged for it (`abuse_log.detail.entitlement`, now recorded) is not closed in Alimun's favour (Stripe `won` or `warning_closed`, read live). A won dispute lets the next event give access back. The owner email says so.
- **Guard.** `tests/unit/pricing.test.js` "audit P4-01" (update and renewal keep it paused; a won dispute restores it). Fails without the fix.

### P4-02 Low: disputed or store-refunded minutes were kept (Fixed)
- **Where.** A Stripe refund of voice minutes took them back, a dispute did not; RevenueCat's `CANCELLATION` by customer support (a store refund) was ignored for minutes.
- **How it is exploited.** Buy 120 minutes, use them (or not), dispute the card payment or ask Apple or Google for a refund: the money comes back and the minutes stay. Each repeat costs Alimun AI time and, for Stripe, a dispute fee. The card is flagged for trials only.
- **Fix.** A dispute on a minutes purchase takes back what is left of them (`takeBackMinutes`, as for a full refund); the RevenueCat webhook takes them back on a store refund. `tutor_add_credit` never goes below zero; `webhook_logs` stops a resent event taking them twice.
- **Guard.** `tests/unit/pricing.test.js` "audit P4-02", `tests/unit/revenuecat.test.js` "audit P4-02". Fail without the fix.

### P4-03 Low: reservations hold seats for free (Needs owner)
- **Where.** Level and exam packs (and open classes waiting for `decide_at`) are reserved: the card is saved by a SetupIntent and nothing is charged until the room's first day. `room_seats` counts `pending_room` as taken. `already_have` is per account.
- **How it is exploited.** One person with one card that passes a SetupIntent (a prepaid card with no money on it does) and a few free accounts reserves every seat of a room (8 or fewer). Real learners see "room full" until the first day, when the charges fail and the seats come back 3 days later. No money is taken, but a room's sales can be blocked, or a room pushed over `min_learners` so it opens and then fails to collect.
- **Suggested fix (needs a migration and your yes).** Store the card fingerprint on `quotes` and refuse a reservation when the same fingerprint already holds an open reservation in that room (or more than 2 in all). Alternatively take a small deposit at reservation. The weekly payment report already shows country mismatches but not this.

### P4-04 Low: founding seat before the charge (Accepted)
- `lockPricing` claims the founding seat before the subscription or invoice is charged, and a reservation claims it with nothing charged; a declined card keeps it. Gain: the founding price held for 12 months without having paid, or (with many accounts) using up the 500 seats. The founding price is open to everyone until 1 Jan 2027 and 2 of 500 are used, so the gain is small today. If seats become scarce, release the seat in `declined()` or claim it after payment.

### P4-05 Low: non-atomic seat and trial checks (Accepted)
- The free seat is checked at quote and purchase, but nothing holds it between the check and the entitlement insert, so two learners buying the last seat at the same moment both get in (one over `max_students`). The trial markers are written at fulfilment, so two trial quotes opened in parallel with the same email and card can both be bought. Gain: one extra place or one extra trial class, paid for. Fix if it matters: a `claim_room_seat` function with a row lock, as `increment_enrollment` does for old classes.

### P4-06 Info: the old checkout is still callable (Needs owner)
- `/api/stripe?action=create-checkout` (unused by the dashboard since the card-first checkout) still accepts a signed-in learner's request, lets them pick any of the price's currency options and promotion codes, and the old webhook path grants the tier; refunds and disputes there are only logged. All 9 old prices (`communityMonthly` … `oneOnOneSession`) are **inactive** in Stripe (checked), so Stripe refuses every such checkout today and nothing can be bought. The welcome gift (10 EUR off) lives only in this path, so it is effectively off. Suggested: remove `create-checkout` (keep `billing-portal`, `config`, `prices`, `retrieve-session`), or keep the old prices inactive. Say which; the gift needs a home in the new checkout if you still want it.

### P4-07 Info: stepwise partial refunds of minutes (Accepted)
- `charge.refunded` carries the cumulative refunded amount, so two partial refunds of a minutes purchase take back more than was refunded (never below zero). Only the owner starts refunds.

### P4-08 Info: what was checked and holds (Not an issue)
- **Never from the browser.** The new checkout takes only `productKey`, `cadence`, `setupIntentId`, a room or class date and an offer code. Band and currency come from the card's issuing country (`pm.card.country`) and the price book; amount and Stripe price id from `price_book`; only products in `pricing_on_sale`. The visitor's IP country changes only the display and is logged next to the card's for the weekly report. The SetupIntent must belong to the caller's customer and have succeeded; the card at purchase must still be on that customer. Quotes belong to the caller, expire after 15 minutes and are spent once (`purchase_started_at` claim).
- **Band down only after 90 days** (`set_band` refuses `band_change_too_soon`); a Band B card on a Band A account stays Band A.
- **Offers.** The launch code is public by design; the discount is only for the launch rooms (or the deal rooms), only until its end date, at most the price minus 0.50, once per entitlement (Stripe idempotency key per entitlement). One running pack or subscription per product per account.
- **Webhooks.** Stripe: signature on the raw body, fails closed without the secret, idempotent on event id with a stale-claim rule, subscriptions re-read from Stripe (order does not matter), `checkout.session.completed` with `payment_status` unpaid grants nothing. RevenueCat: Bearer secret compared in constant time, sandbox ignored, each event once, minutes once per store transaction. Card-first purchases are granted once: `entitlements` unique on quote, invoice, subscription and payment intent; `tutor_time_ledger` and `tutor_credit_lots` unique on the payment id, so parallel `confirm` calls cannot add minutes twice (checked in production).
- **Refunds.** A full refund ends access and cancels the subscription or schedule; a partial refund leaves access as the admin decided. Failed renewals hold the seat 3 days, then `pause_unpaid_entitlements` pauses.
- **1 on 1 credits.** `book_one_on_one` locks the teacher and the credit row; `cancel_one_on_one` returns a credit once, only 24 hours ahead; neither is callable by signed-in users directly.
- **Teacher pay.** No payout amounts or bank details are stored or sent by the code; payouts are entered by the admin, and `teacher_profiles.hourly_rate` is guarded (Phase 2). Admin money actions (`admin-spend`, `admin-room` cancel, `admin-launch-email`) need `app_metadata.role = admin`; they are not written to an audit log (only `band_changes` is). Listed for Phase 9's report.

### Handed to later phases
- Phase 7: `launch-register` (free first class) has no captcha; any number of accounts can take a place (the seat limit was added in the second pass, P4-11).

### Phase 4, second pass (29 Nov 2026)

Two sessions ran Phase 4 at the same time; this second one pushed after the first and adds what the first did not find. Read again with the room job's charging and the class join (`api/_lib/rooms.js` start day and release, `api/join-session.js`), and in production (read only) `sync_access`, `pause_unpaid_entitlements`, `room_seats`, `session_seats`, the money tables' unique indexes and Stripe's live webhook endpoints. No room has an active place yet, so neither hole below was used.

#### P4-09 High: any paid plan opened the classes of an unpaid, refunded or disputed pack (Fixed)
- **Where.** `api/join-session.js` let a learner in when they had an active place in the class and `planActive()` was true. `planActive()` reads `student_profiles.stripe_subscription_status`, which `public.sync_access` sets to `active` when the learner has **any** active entitlement. A place in a room is not taken away when that room's entitlement ends, pauses or is refunded.
- **How it is exploited.** Buy the app (€4.99 a month in Band B) and reserve a level pack (nothing charged). On the room's first day the room job enrols every reservation (`rooms.js:355`) and charges it; let the charge fail, or pay the first month and dispute it, or have it refunded. The pack's entitlement is now pending, paused or refunded, but the app keeps the status `active`, so the learner joins all 12 weeks for €4.99 a month. The same for an open class whose renewals stopped.
- **Fix.** A class of a room (a cohort with a `product_key`) is joined on that room's own entitlement: `active` and not past `ends_at`, or `pending_room` (the start-day charge in flight or within its 3 days), or a plan the admin gave (`plan_given_until`), or a one-date pass. Paused, ended and refunded entitlements no longer open it (`roomAccess()` in `api/_lib/plan.js`). Classes without a `product_key` keep the old rule. An admin who puts a learner into a room by hand must also give them a plan date or an entitlement; nobody is in that case today.
- **Guard.** `tests/unit/money-audit.test.js` "P4-09".

#### P4-10 Medium: a failed first payment of a reserved pack kept its seat for good (Fixed)
- **Where.** `onInvoiceFailed` skipped entitlements that were not `active`, so a failed first invoice of a monthly pack's schedule (the entitlement is still `pending_room`) never set `payment_failed_at`; `startPack` set it only when Stripe threw, not when an upfront payment came back unpaid without an error. The room job releases a reservation only once `payment_failed_at` is 3 days old.
- **What it gave.** The seat stayed taken and the learner kept their place with nothing paid; with P4-09 it was a free course.
- **Fix.** Both cases now set `payment_failed_at` and tell the learner, so the seat is released after 3 days as the spec says.
- **Guard.** `tests/unit/money-audit.test.js` "P4-10" (both paths).

#### P4-03, P4-05 and P4-07: partly or fully fixed
- **P4-03.** A quote for a reservation in a room is refused (`card_in_room`, logged in `abuse_log`) when another learner's reservation or place in that room was made with a card of the same fingerprint (read from Stripe, at most 40 per room; no migration needed). The learner sees the existing generic payment message. Many cheap virtual cards still get around it, and unpaid reservations still claim founding places (P4-04): the owner decision below stands. Guard: `tests/unit/pricing.test.js` "P4-03".
- **P4-05 (trial).** The purchase checks the trial markers again and refuses when the learner already has a paid trial, so two quotes opened first and bought one after the other no longer give two trials. Two purchases sent in the same instant still can (accepted, each is paid). Guard: `tests/unit/pricing.test.js` "P4-05".
- **P4-07.** Each `charge.refunded` event now takes back only its own share of the minutes (`previous_attributes.amount_refunded`). Guard: `tests/unit/money-audit.test.js` "P4-07".

#### P4-11 Low: the free first class had no place limit (Fixed)
- `?action=launch-register` gave a free place to every signed-in account. It now stops at the class's `max_students` (40 today, 3 taken); a learner who has a place keeps it. Guard: `tests/unit/launch.test.js` "P4-11".

#### P4-12 Info: a second Stripe webhook endpoint (Needs owner)
- Stripe → Developers → Webhooks has, besides `https://alimun.com/api/webhooks/stripe`, an enabled endpoint `https://ops-hub-blue.vercel.app/api/stripe?app=alimun` receiving checkout, invoice, refund, dispute and subscription events (customer emails, names, amounts). If it is your own operations hub, nothing to do; if not, delete it in Stripe. Not changed here: the plan forbids changing Stripe settings.

#### P4-13 Info: RevenueCat secret not set (Needs owner)
- `REVENUECAT_WEBHOOK_SECRET` is not in Vercel, so the store webhook answers 401 to everything (fails closed, checked live). Set it in Vercel and in RevenueCat → Integrations → Webhooks before the apps sell anything, or store purchases are not recorded.

## Phase 5: AI, voice and help assistant (29 Nov 2026)

Read path by path: `api/ai.js` (every action and the quota code), `api/tutor.js` (status, feedback, admin-grant, start, turn, voice, pronounce, live-start, live-tick, live-board, live-answer, live-pron, cascade-turn, set-audio, end, forget, admin-engines), `api/_lib/tutor-brain.js`, `tutor-live.js`, `tutor-voice.js`, `tutor-pron.js`, `tutor-cascade.js`, `google-voice.js`, `free-limit.js`, `api/speech.js`, `api/help.js`; the dashboard code that shows AI output (`js/app/tutor.js`, `tutor-live.js`, `help.js`, `exercises.js` md), the tutor tables' row security, and the privacy page block. Read-only against production: `tutor_live` is `all` (the live call is open to learners), `tutor_cascade_testers` is empty, `ai_usage.user_id` is not nullable, no public Help questions yet, tutor spend today $0.14, at most 8 live sessions by one learner in a day.

### P5-01 Low: several live calls at once for the price of one (Fixed)
- **Where.** `live-start` gives the browser a one-use pass to Google's Live API (setup locked in the pass, expiry up to 10 minutes). A pass is a connection that keeps working until it expires, whatever the server does afterwards. Reopening the session (or ending it and starting another) charged only the time since the last tick and gave a fresh pass, while the earlier passes stayed usable. The time is counted by the clock, once per learner, and `liveCost` records the same seconds in the tutor budget.
- **How it is exploited.** A signed-in learner with any tutor time (the free 10 minutes are enough) scripts `live-start` with the same session id 20 times a minute and opens a WebSocket on each pass: 20 calls run at once for 10 minutes each, about 200 call-minutes billed by Google (about $7 at the estimated rate) while 10 minutes are taken from the learner and the budget sees 10 minutes. Gain for the attacker: free use of the voice model in the tutor persona; cost for Alimun, outside the daily tutor budget.
- **Fix.** Each pass is recorded as its own `ai_usage` row (`tutor_live`, model `... (pass)`), and `live-start` refuses a pass (429, `reason: passes`) once the learner has had 8 in the last 10 minutes or 3 in the last minute, before Google is asked. Normal calls ask for a pass at expiry, on goAway, on a dropped line and when the conversation has grown (every few minutes), well under the limits. Fails closed when the count cannot be read. Worst case left: 8 passes in 10 minutes.
- **Guard.** `tests/unit/ai-quota.test.js` "audit P5-01" (the rule, and that live-start checks it before `live.token`).

### P5-02 Low: visitors used up the admin's AI caps (Fixed)
- **Where.** The public Help page has no account, so `handlePublicAsk` records each answer under the first admin (`visitorQuotaUser`), and `reserveQuota` counted those rows against that admin's own daily cap (150 calls, $1). The weekly Help drafts and article translations run under the same admin.
- **How it is exploited.** Anyone passing the captcha from a few addresses (15 questions per address, 600 a day) asks 150 questions: the owner's own AI (grading drafts, homework and set drafts, Help drafts, translations) is refused for the rest of the day, and public Help stops at 150 instead of 600.
- **Fix.** `help-public` is a shared action: it is checked against the platform budget only (its own limits per address and per day stay in `api/help.js`), and the admin's own count and spend leave those rows out.
- **Guard.** `tests/unit/ai-quota.test.js` "audit P5-02". Fails without the fix.

### P5-03 Low: free minutes across many accounts spend the shared tutor budget (Needs owner)
- Every confirmed account gets 10 free tutor minutes once, and the tutor has one daily budget for everybody (`tutor_budget_per_paid_usd` times paying learners, at least $10) with no limit per learner. Someone with many confirmed addresses can use free minutes until the day's budget is spent; the tutor then "rests" for paying learners too until midnight UTC. Each account costs them an email confirmation (and the sign-up captcha if it is on, see P2-04). Spend so far is far below the budget.
- **Suggested (your call):** keep part of the day's budget for paying learners (for example, free minutes stop when the day passes 50% of the budget), or a per-learner daily cost limit for free accounts. Either is a small change; say which.

### P5-04 Info: a learner can steer their own tutor (Accepted)
- In the live call the browser talks to Google directly, so a learner can type text into the call (including lines in `<school>` tags) and steer the tutor away from its rules; `live-tick` stores the transcript lines the browser sends, so a learner can write lines as the tutor; in the cascade call (testers only, none listed) the page's notes are passed as school lines. All of it stays in that learner's own sessions, summaries, memory and practice sets. Board calls, exercises and sentences are checked on the server (`cleanBoard`, `cleanExercise`, `cleanSentence`), the tutor has no other tools, the brief is built on the server from the learner's own rows, and the time is counted by the clock. In the written tutor the learner's text has `<school>`/`<student>` tags removed (`clean`). Admins can read tutor transcripts (row security); Phase 6 checks those admin views escape them.

### P5-05 Info: homework text against the teacher's grade draft (Accepted)
- `grade-submission` passes the learner's text between `<submission>` tags with the tags removed; a crafted text can still try to talk the model into a high mark. The score is clamped to 0–100 and is a draft the teacher reads and confirms before the learner sees it. The same applies to `mark-mock` (the learner's own practice marks) and `homework-check` (pointers, no mark). Teachers' feedback and notes reach a learner's tutor brief with `<` and `>` removed.

### P5-06 Info: visitors and teacher articles (Not an issue)
- `answerQuestion` lets a visitor's answer draw on every article (`role === 'visitor' ? 'admin'`), so teacher articles too. The articles are public files (`/js/help/*.json`, the public /help pages) and hold no account data; visitors get no account facts.

### P5-07 Info: what was checked and holds (Not an issue)
- **Keys.** No provider key reaches the browser. The live call uses a Google ephemeral token (`uses: 1`, a new session only within 60 seconds, setup with instructions, voice and tools locked in the token, the constrained endpoint); Azure, Groq, Google Cloud and Gemini keys are used only in `api/`.
- **Prompts.** Every prompt is built on the server; the closed `grade` action stays 410. Browser text is passed as data between tags with the tags stripped, cut to a length, and the learner's level, language and task come from the database or the published test file.
- **Output.** Every reply is parsed as JSON and cleaned before it is stored or shown: lengths cut, scores clamped, board operations from a fixed list, exercises through the same checks as the teachers' sets, help answers stripped of markup and only known article slugs kept. The dashboards escape it (`esc`, and `md` escapes before adding bold and italics); no AI text goes into `href` or `src`.
- **Other people's data.** Help's account facts and the tutor's brief read only the caller's own rows; sessions, messages, sets, memory and audio are all looked up by the caller's profile id; the listening audio is in a private bucket under the learner's id, served by a signed link for an hour. Admin actions (`admin-grant`, `admin-engines`, Help admin actions, `api/speech.js`) need `app_metadata.role = admin`.
- **Cost.** Every call reserves its worst-case cost in `ai_usage` before the provider is called, so parallel calls count; per-user daily calls and budget and a platform budget for the AI features (fail closed), a separate daily tutor budget, written tutor messages for paying learners at 60 a day, tutor time charged per turn (5 to 90 seconds) and per live tick, recordings at most 1 MB (about 30 seconds) for the tutor, 2 MB for practice, 30 seconds of WAV for pronunciation, voice once per message.
- **Audio and transcripts.** Recordings go to Groq, Azure or Google and are never stored, as the privacy page says (it names Groq, Azure AI Speech, the Gemini API for the live call and the kept transcripts); "Forget" deletes the memory, sessions, sets and their audio.
- **EU AI Act.** The tutor (written and live) shows "Your tutor is an AI, not a person"; Help shows that answers are written by AI. The mock-test marks and homework pointers are labelled in their screens; grade drafts are for teachers.

### Handed to later phases
- Phase 6: admin screens that show learner-written tutor text (`tutor_feedback.improve`, live transcripts the browser sent) must escape it.
- Phase 7: `api/speech.js` `generate` (admin only) fetches the audio plan from the request's `x-forwarded-host`; use the site's own address.

## Phase 6: Browser side (29 Nov 2026)

Read sink by sink (every `innerHTML`, `insertAdjacentHTML`, `outerHTML`, `document.write`, `set:html`, every data-driven `href`, `src`, `window.open` and `location` write) across the learner app, the teacher and admin dashboards, the public pages and their scripts, the Astro blocks and blog, and both service workers. The helpers `esc`/`A.esc`/`H.esc` escape `& < > " '`; `md()` escapes before adding bold and italics.

### P6-01 Low: notes PDF link to any site (Fixed)
- `session_notes.pdf_url` is written by `api/generate-notes-pdf.js` (a signed link into Alimun's storage), but row security also lets the class's teacher update it directly. The learner screen only checked `https:`, so a teacher could make "Class notes (PDF)" open a phishing page. Now only `https://dgaiasmefcbrtzqwdyri.supabase.co/storage/v1/object/...` is shown (`notesPdfUrl`). Handed over from Phase 3.

### P6-02 Low: reset and invite tokens to Google Analytics (Fixed)
- The emailed links are `reset-password.html?token_hash=...&type=recovery|invite`. For a visitor who had accepted analytics earlier, GA4's page view sent the full address, unused token included, to Google on page load; the token also stayed in the history. Anyone reading the GA property (or the history of a shared computer) could set the account's password before the person did. Now the page's first script saves the token and removes it from the address with `history.replaceState` before anything else loads, and GA's `page_location` drops `token_hash`, `token`, `code`, `access_token`, `refresh_token`, `sig`, `u`, `s`, `as` on every page. Other third parties never got it (`Referrer-Policy: strict-origin-when-cross-origin`). Vercel Web Analytics loads after the strip.

### P6-03 Low: `/\host` links (Fixed)
- The admin pop-up worker, the server that builds pop-ups and the notification bell accepted any link matching `^/[^/]`, which lets `/\evil.com` through (browsers read it as `//evil.com`). Every such link is written by the server today, so nothing was exploitable; the checks are now `^/[^/\\]`.

### P6-04 High: script through the class board (Fixed)
- `board.js` `itemSvg` joined stroke points into an SVG `d="..."` attribute and drew it with `innerHTML`. Learners' strokes were cleaned to integers by the teacher's browser, but strokes from a "lead" (any teacher of the class or an admin, live over Daily app messages, or saved in `session_boards.pages`, which the cohort's teachers can write) were not cleaned on the receiving side. A teacher could send `p: ['"/><img src=x onerror=...>', 0]` and run script in every learner's dashboard during the class, and again for everyone opening the saved board later, including a co-teacher or the admin viewing it; from there, read the Supabase session and act as that person.
- Fixed where it is drawn: every point is `Math.round(+v) || 0`, the colour is taken from the fixed list only, and the page number is an integer 0 to 199 (a lead could also write onto `Object.prototype` with page `__proto__`). Test in `tests/unit/browser-audit.test.js` (the old code fails it).

### P6-05 Info: "view as" (Accepted)
- `?as=<id>` draws a learner's or teacher's dashboard on alimun.com with the admin's own session; "read-only" is enforced in the browser only. So any XSS in a dashboard is admin XSS, and the admin's token sits in `localStorage` for the whole origin. The reviews found no such sink after the fixes; the design is noted for Phase 9's report. A stronger design (a server-issued read-only view for the person viewed) is a larger change for the owner to decide on later.

### P6-06 Info: Content Security Policy (Needs Phase 9 / owner)
- Not switched to enforcing in this phase: the paths Phase 1 could not test (a live Daily call, a Stripe payment with 3-D Secure, Turnstile, GA, the native app's WebViews) still have no evidence. Done instead: `report-uri /api/csp-report` and `report-to csp` (`Reporting-Endpoints`), handled by `api/ops.js?action=csp-report` (`api/_lib/csp-report.js`, rewritten from `/api/csp-report`; no new function, the cap stays 25), which writes one line per violation to the Vercel log (`[csp] <directive> <blocked> on <page>`, no query strings, extensions dropped, at most 20 per request and 300 a minute), and `https://*.js.stripe.com` added to `script-src` and `frame-src` (Stripe's documented hosts for the Payment Element, which would otherwise break once enforced). Phase 9 reads the log (Vercel → Logs, filter `[csp]`) and switches the header to `Content-Security-Policy` if nothing real is reported. `script-src 'unsafe-inline'` stays (Webflow pages and inline handlers), so enforcing would not stop an injected inline handler; it stops loading script from or sending data to other hosts, `<object>`, `<base>` and framing.

### P6-07 Info: what was checked and holds (Not an issue)
- **Escaping.** Every value written by another person (learner names, homework, messages, board notes, teacher bios and notes, contact messages, teacher applications, support threads, help questions, tutor feedback and transcripts, activity and UTM data from visitors, matching and poll text) and all AI output reaches HTML through `esc` or `md`. The email-signups CSV export neutralises formulas. `t(key, vars)` does not escape its vars; every call with a person's name is wrapped in `esc` or goes to `textContent` (a trap for new code, noted here).
- **URLs.** Daily room links require https (and `*.daily.co` for interviews and trials) and open with `opener = null`; Stripe portal links must be https on `*.stripe.com`; banner links and images must start with `https://alimun.com/`; blog sources must be https; images and audio come from static `/data` or constants. Every `target=_blank` has `rel="noopener"`. No `javascript:` URL is built from data.
- **Redirects.** Sign-in `next` must match `^/app(#/[A-Za-z0-9/_-]*)?$`; welcome, sign-up, reset and the old dashboard addresses go to fixed paths; language redirects start with `location.origin`; Supabase `redirectTo` is built from `location.origin`; Stripe return URLs are checked on the server (`safeReturnUrl`).
- **Tokens.** The Supabase JWT travels only in `Authorization` headers; the Daily meeting token is the room URL's `?t=` (Daily's own method); the Google Live token in the WebSocket URL is the short-lived one the server issues (Phase 5). No token is logged.
- **Service workers.** `app-sw.js` only controls `/app`, caches the app's own files, static course data and public course audio, and never touches `/api`, Supabase database or auth, Stripe or Daily; teacher and admin pages stay network-only. `admin-push-sw.js` controls no page and only shows server pushes.
- **postMessage.** No window `message` listener; the admin console takes only `/app/admin#/...` from its own service worker; Daily app messages are filtered by the sender's role.
- **Public site.** No `innerHTML` with outside data; `set:html` only inserts repo files at build time; GA loads only after consent and is removed when consent is withdrawn.
- Hardening on the way: `esc()` around `location.pathname + location.hash` in the three "show the real data" links (browsers already percent-encode quotes there).

### Handed to later phases
- Phase 8: the native app's WebViews and the CSP (P6-06).
- Phase 9: read `[csp]` lines in the Vercel log and enforce the policy if clean; list P6-05 in the report.

## Phase 7: Integrations and abuse (29 Nov 2026)

Read path by path: the Daily helpers and every place that makes a room or a meeting token (`join-session`, `create-cohort`, `cron-create-rooms`, interviews and trials in `ops.js`), recordings (`_lib/recordings.js`, the `record-*` and `recording-*` actions), every `sendEmail` caller and the Resend calls in `contact.js` and `campaigns.js`, the captcha (`_lib/captcha.js`, `js/captcha.js`, the sign-in and sign-up calls), every server `fetch`, the storage buckets and their policies, admin pop-ups (`_lib/admin-push.js`), and account deletion (`api/account.js`) against `/gdpr`. Read-only in production: buckets and storage policies, every user-linked column and its foreign key, and two Supabase Auth calls with an invalid address and no captcha token (both refused `captcha_failed`; no account made, no email sent).

### P7-01 Low: newsletter sign-up kept after account deletion (Fixed)
- Deleting an account removes everything linked to the user by cascade, but footer sign-ups (`email_signups`) are kept by address. Newsletter campaigns add footer sign-ups who agreed to offers and "have no account", so after deleting their account a learner who had also used the footer form would start getting newsletters, against what they asked for (GDPR art. 17). Production today: 8 sign-ups.
- **Fix.** After `deleteUser`, the account's address is removed from `email_signups` (exact match, case-insensitive). Guard: `tests/unit/integrations-audit.test.js`.

### P7-02 Info: audio plan from a request header (Fixed)
- `POST /api/speech?action=generate` (admin only) fetched `https://<x-forwarded-host>/data/audio/<book>.json`. On Vercel the header is the real host, so this was not reachable; it now uses the site's own address (`APP_URL`). Handed over from Phase 5. Guard: no `api/` file reads `x-forwarded-host` or fetches an address taken from the request.

### P7-03 Info: who can start a recording (Needs Phase 9)
- Class rooms have `enable_recording: 'cloud'` so the server can take proof clips and the admin can record. Only admins' passes are room owners; teachers get `canAdmin: ['participants']`; nobody's pass shows the record button (`enable_recording_ui: false`). Daily's docs say only that `startRecording()` "requires recording to be enabled for the room" and name no permission, and that participant admins "can change participants' permissions on the fly". So it is not proven that a learner or teacher cannot call `startRecording()` from the browser console. Phase 9: in a test room with a test learner's pass, call `startRecording()` and see whether Daily refuses. If it does not, the fix is a token property that removes recording for non-admins (Daily's token `enable_recording` takes recording types only, not `false`, so this needs that test first).

### P7-04 Info: free first class without its own captcha (Accepted)
- Handed over from Phase 4. `launch-register` needs a signed-in account with a profile, and Supabase Auth refuses sign-up and sign-in without a Turnstile token (checked live), so filling the free class takes a confirmed address and a solved captcha per place, and the class stops at its room size (P4-11).

### P7-05 Info: rows that outlive an account (Accepted)
- Kept after deletion: `contact_messages` (what the person wrote through the contact form, by address), visitor help requests (by address; a signed-in person's requests are deleted), `class_presence` and `message_reads` (a user id and times, no foreign key, nothing else about the person). These are the owner's own correspondence or bare ids. The public policy (`/gdpr`) offers erasure and a copy of one's data on request, which the owner does by hand; no self-service export is promised.

### P7-06 Info: what was checked and holds (Not an issue)
- **Daily.** Every room is private, named after a database uuid (`alimun-<session>`, `alimun-iv-<id>`), and expires at the end of its join window; passes are issued only by the server after the role and window checks (Phase 3), expire with the room, and make only admins owners. 1:1 rooms have no recording at all and at most 4 people.
- **Recordings.** Started and stopped only by the server (cron proof clips) or an admin; links to watch are 15-minute Daily links, admin only, every viewing logged; deletion after 30 days (proof) or 90 (full) unless an admin keeps one; recordings Alimun did not start are flagged.
- **Email.** No endpoint emails an address typed by an anonymous caller except a password reset (captcha, limits, same answer either way) and the help reply an admin writes by hand. The contact and support forms go only to Alimun's own inbox with the sender as reply-to; withdrawal receipts go to the account's own address (P3-03). Subjects lose CR/LF and `<>`; `renderEmail` escapes the heading, preheader and facts, `L.html` escapes every value. Unsubscribe and click links are HMAC-signed (P3-06); campaigns reach only people whose latest choice is yes, at most the confirmed count. The open newsletter sign-up is P3-02.
- **Captcha.** Turnstile is verified on the server for contact, newsletter sign-up, password reset and the public Help page; Supabase Auth enforces it for sign-up and sign-in. Turnstile tokens are single use (siteverify refuses a reused one). The fail-open when Cloudflare is unreachable is P3-10.
- **Rate limits.** Reset, contact and sign-up (per address and IP), help (per account and per hashed address), withdrawal (5 a day), teacher notify (cooldown), AI and tutor (Phase 5), CSP reports (300 a minute).
- **SSRF.** Every server `fetch` goes to a fixed host (Daily, Resend, Cloudflare, Groq, Google, Anthropic, Azure in a configured region, Alimun's own `/data`); the only address a browser supplies is a push endpoint, accepted only for admins and only on the four browsers' push services.
- **Uploads.** Buckets that take uploads are private (`session-notes-pdfs`: 10 MB, PDF, images without SVG, Office, plain text and audio; paths `shared/<session>/...` checked by `can_use_session_files`); public buckets (`course-audio`, `teacher-tutorial`) are written only by the server or an admin. Files are served from `dgaiasmefcbrtzqwdyri.supabase.co`, never as alimun.com, and no HTML or SVG type is allowed.
- **Push.** Only admins can save a device; pop-ups carry a title, a short text and an alimun.com path (P6-03).
- **Account deletion.** Stripe subscriptions are cancelled first (nothing is deleted if that fails), tutor audio is removed, and every other table linked to the user or learner profile cascades (checked column by column in production), plus the newsletter fix above.

### Handed to later phases
- Phase 9: P7-03 (try `startRecording()` with a learner's and a teacher's pass in a test room).


## Phase 8: Native and store apps (29 Nov 2026)

Read file by file: the Flutter app (`native/lib`, both Android manifests, `build.gradle.kts`, `MainActivity.kt`, iOS `Info.plist`, `AppDelegate`/`SceneDelegate`, `.gitignore`s, `pubspec.yaml`/`.lock`), the page the app's captcha opens (`app/check.html`), and the two Capacitor shells in `mobile/` (learners' web shell, kept until the native app replaces it, and Alimun Admin): manifests, `AlimunClient.java`, `AlimunPhone.java`, `MainActivity.java`, `capacitor.config.json`, and Capacitor 7.6.9's own bridge code. `flutter analyze` and `flutter test` run with Flutter 3.50.1 before and after the changes (34 pass both times; the 13 picture comparisons in `book_shots_test.dart` and `screens_test.dart` fail before and after alike, because the reference pictures were made on another machine).

### P8-01 Low: complete course books readable by another account on the same phone (Fixed)
- `BookStore` kept the complete (paid) book files from `/api/material` in one folder, `material/<path>`, for every account, and `material()` returned that copy before asking the server. Signing out keeps the files on purpose. So on a shared phone (a family tablet), a free account signed in after a paying one opened the complete books at once; online the server's 403 removed them a moment later, offline they stayed readable for as long as the phone had no connection. The same held for a learner whose plan had ended, while offline.
- **Fix.** Complete files go to `paid/<user id>/<path>` and are read only from the signed-in account's own folder; the old shared folder is deleted at start. A plan that ends still removes them all. Guard: `tests/unit/native-audit.test.js` (fails on the old code).

### P8-02 Low: the sign-in went into Google backups and phone-to-phone transfers (Fixed on Android; iOS noted)
- `supabase_flutter` keeps the session (with its refresh token) in plain shared preferences, as its default storage. On Android that file is private to the app, but none of the three Android apps set `allowBackup`, which defaults to on (the Capacitor shells set it to `true`), so the session, and in Alimun Admin the admin's session in the web view's storage, went into the Google account's cloud backup and into "copy from old phone" transfers. Restored on another phone, it signs that phone in. Exploiting it needs the person's Google account or their unlocked old phone, so Low.
- **Fix.** `android:allowBackup="false"`, `fullBackupContent="false"` and `dataExtractionRules` excluding every domain from cloud backup and device transfer, in `native/`, `mobile/` and `mobile/admin/`. A new phone signs in again; progress is on the server. Guard: `tests/unit/native-audit.test.js`.
- **iOS (Info, before the iOS release).** On iOS the same preferences live in the app's container, which iCloud and computer backups include (encrypted). Moving the session to the Keychain (`flutter_secure_storage` as the `localStorage` of `Supabase.initialize`) is the stronger design; it signs every existing user out once, so it is best done before the iOS app ships. Listed for the owner.

### P8-03 Low: the captcha web view allowed any address containing "challenges.cloudflare.com" (Fixed)
- `captcha.dart` let the hidden web view go to any address for which `url.contains('challenges.cloudflare.com')`, so `https://evil.example/?challenges.cloudflare.com` would load inside the app with the `AlimunCheck` channel. Only `app/check.html` (alimun.com) and Cloudflare's script could start such a navigation, and the channel only takes a captcha token or "show"/"error" (the server checks every token), so nothing was exploitable today.
- **Fix.** The address is parsed: https only, host `alimun.com` with path `/app/check` or `/app/check.html` (clean URLs redirect one to the other), or host `challenges.cloudflare.com`, or `about:`. Guard: `tests/unit/native-audit.test.js`.

### P8-04 Info: Android release build signed with the debug key (Needs owner)
- `native/android/app/build.gradle.kts` signs `release` with the debug key (Flutter's template). Google Play refuses it, so it cannot ship by accident, but the release keystore has to be made before the first upload. Keep it outside the repo: `key.properties`, `*.jks` and `*.keystore` are already in `native/android/.gitignore`, and the new test fails if a keystore, `key.properties`, `google-services.json` or `GoogleService-Info.plist` is ever committed. Use Play App Signing so the upload key can be replaced if it leaks.

### P8-05 Info: iOS has no microphone sentence (Needs owner)
- `native/ios/Runner/Info.plist` has no `NSMicrophoneUsageDescription`, and the speaking exercises record with the `record` plugin. iOS ends an app that asks for the microphone without that sentence, and App Review refuses it. Not a security hole; it needs the owner's wording (the Android manifest's note says "Speaking exercises record the learner saying a sentence"), in the app's languages through `InfoPlist.strings`.

### P8-06 Info: what was checked and holds (Not an issue)
- **Keys.** The app holds only the Supabase URL and publishable key (`api.dart`), the Turnstile site key (in `app/check.html`) and public storage addresses. No service key, Stripe, RevenueCat, Google, Daily or Resend key anywhere in `native/` or `mobile/`; RevenueCat is not in the app yet (its store keys are public by design; the webhook secret stays on the server, P4-13). No keystore, provisioning profile or Firebase file is committed (also checked by the new test).
- **Tokens.** The Supabase token is sent only to `https://alimun.com/api/...` (material, transcribe, account delete) and to Supabase by the library; nothing logs it. The `debugPrint` lines (they also print in release builds) carry only error messages and file paths.
- **Android.** Only the launcher activity is exported; no deep links, app links, services, receivers or providers (the Capacitor shells' FileProvider is not exported); no cleartext traffic (target SDK default); `INTERNET` and `RECORD_AUDIO` only. The `alimun/phone` channel opens only addresses starting `https://alimun.com/`, and `openSite` takes only `[A-Za-z0-9._/-]` page names.
- **iOS.** App Transport Security is on (no exceptions), no URL schemes or associated domains. Sign-up confirmation links go to `https://alimun.com/signup.html` in the browser, not into the app, so no link can hand a session to another app.
- **Web views.** The Flutter app has one, the captcha (P8-03). The Capacitor shells give their plugins (Filesystem, App, Haptics, AlimunPhone) to `https://alimun.com` only: Capacitor 7.6.9 registers its bridge with `addWebMessageListener` and the app's own origin as the only allowed origin (`Bridge.java`, `MessageHandler.java`), so a Stripe or Daily frame inside the page cannot call them (on very old Android System WebView versions Capacitor falls back to a bridge every frame can see; the learners' shell is being retired). The learners' shell opens every other page in the phone's browser; offline files are served only from `files/offline` and paths with `..` are refused. Alimun Admin loads `https://alimun.com/app/admin` and nothing else in the app.
- **On the phone.** Course files, recordings, progress and the outbox are in the app's support folder (private to the app); progress and practice memory are kept per learner id, and the outbox sends a write only with the account that made it. Sign-out clears what is in memory and Home's saved copy.
- **Store rules.** Account deletion is in the app (`/api/account?action=delete`, the same checks as the website, Phase 3 and P7-01); no payment or link to a payment page in the app.

### Handed to later phases
- Phase 9: nothing new to test live (the app talks to the same `/api` and row rules Phase 9 attacks).

## Phase 9: Live attack pass (1 to 8 Dec 2026)

Against production, non-destructive. Nothing in production was changed: database checks that write ran inside a transaction that ends in an error, so every write was rolled back.

### What was tried
- **Every API action anonymously.** 150 actions across 25 handlers, each with GET and POST without a token, plus POST with an `alg: none` token and with a token whose signature is wrong (both claiming `app_metadata.role = admin`): 604 requests. All refused (401, 403, 405, or 400 before anything happens) except the public ones that are meant to answer: `pricing?action=display`, `campaigns?action=banner`, `stripe?action=config` (publishable key only) and `prices`, `speech?action=status` (P9-04). Click, banner-click, check-in and trial-rate links with a missing or bad signature redirect to a fixed alimun.com page (no open redirect).
- **The database as a visitor (publishable key).** Read of all 99 tables and views over REST: only `teachers_public` (name, languages, bio, rating) and `country_bands` return rows; 96 refuse (`42501`). Inserts refused (no `anon` write grant on any table, no `anon` write policy). Functions: `anon` can run only `public_teacher_rows`, `teacher_public` and `is_client_write` (which itself refuses). Storage: no bucket listable, the private buckets list nothing.
- **Supabase Auth live.** Settings: email the only provider, no anonymous sign-in, `mailer_autoconfirm` off (email must be confirmed). Password sign-in without a captcha token is refused (`captcha_failed`), so a throwaway account could not be signed in from here (by design). Signed-in tests were done instead as below.
- **As a learner and as a teacher** (real production rows, `request.jwt.claims` set to their ids with role `authenticated`, then rolled back). A learner sees only their own profile, enrolments, tutor time, tutor sessions, messages and notifications (0 of 47 `sent_emails`, 0 contact messages, 0 payouts, 0 webhook logs, 0 app settings); cannot update another learner's profile (0 rows), cannot give themselves a plan or a tier (guard), cannot insert entitlements, tutor-time ledger rows or enrolments for anyone (including themselves, directly), cannot run `admin_matching`, cannot write `auth.users`. A teacher sees one learner (their own class), their own payout row, no emails, and cannot change their rate or status (guard).
- **Headers and exposure.** HSTS (2 years, preload), `nosniff`, `SAMEORIGIN`, referrer and permissions policies, CSP report-only with the report endpoint, CORS only `https://alimun.com`. `/api/_lib/*.js`, `supabase/`, `docs/`, `tests/`, `native/`, `site/`, `package.json`, `vercel.json`, `.env`, `.git/config`, `serve.log`: 404.
- **Signed links.** Unsubscribe, teacher approve, check-in with a wrong, short or multi-byte signature: 400 or the "bad link" page, no 500 (P3-06 holds).
- **Fixed findings re-run.** P2-01: a profile created from the browser with `plan_given_until = 2099-01-01` and `tier = premium` comes out with no plan and `free` (live guard, rolled back); one given plan in production, the owner's test learner. P1-01, P1-03 (Daily SDK loaded with SRI), P3-06, P6-01 to P6-04 (the served `board.js`, `classes.js`, `teach-classes.js`, `bell.js`, `admin-push-sw.js`, `cookies-banner.js` are byte for byte the repository's): closed live. The production deployment is built from the latest `main`, so the server-side fixes of P3, P4, P5 and P7 are live; they need a signed-in session to exercise and are guarded by unit tests.

### P9-01 Low: a class pass could start a recording (Fixed)
- **Where.** Class rooms have `enable_recording: 'cloud'` so Alimun's server can record (`api/_lib/recordings.js`). Learner and teacher passes set `enable_recording_ui: false` and `is_owner: false`. Daily's guide says room-level "cloud" lets **any participant** start a recording and that the way to restrict it is `enable_recording` on the pass; hiding the button does not stop `callFrame.startRecording()` from the browser console.
- **Gain.** A learner or teacher could record a class without the others knowing; the file goes to Alimun's Daily account (they cannot download it), so the gain is an unannounced recording of classmates and Daily recording cost. Not tested live (no Daily key or class pass here); the fix follows the documented rule and is harmless if Daily already refused.
- **Fix.** Every non-admin class pass sets `enable_recording: false`; the 1:1 pass too (its room already has recording off). Server recordings use the REST API and are unaffected. Guard: `tests/unit/live-audit.test.js` (any file that opens a room with cloud recording must turn it off on its passes).

### P9-02 Medium: production publishing went around the deploy gate (Fixed)
- **Where.** On 7 Dec `.github/workflows/publish-production.yml` was added because Vercel left builds "Staged". It promotes the build of every push to main and points alimun.com at it, without looking at CI. Vercel's Deployment Check (owner, 27 Nov) holds a build until CI's "Deploy gate" passes; promoting by API skips that. Since then `e3e4a00` and `de6374c` went live with a failing gate.
- **Gain.** Unit tests, Semgrep rules, gitleaks, npm audit and the row-security suite (the guards for every finding of this audit) no longer stopped anything reaching production. A regression of P2-01, P6-04 and the like would have gone live.
- **Fix.** The workflow first waits for the "Deploy gate" check run of the same commit and publishes only on success (fails on any other result, or after 30 minutes). Emergency path unchanged: Force Promote in Vercel. Guard: `tests/unit/live-audit.test.js`.

### P9-03 Low: CI red since 7 Dec (Fixed)
- `tests/unit/pricing.test.js` built Stripe subscriptions whose period ended on 6 Dec 2026 (1796600000); from that day the entitlement was already over and one test failed, so every CI run on main failed. Moved the test dates to 2099. All 301 unit tests pass.

### P9-04 Info: speech status is public (Accepted)
- `GET /api/speech?action=status` returns whether the Google key is set, the TTS model names, the voice list and the bucket name (`course-audio`, public on purpose). No key or private data; used by the admin voices screen. Accepted.

### P9-05 Info: CSP stays report-only (Needs owner)
- The Vercel API only streams live logs, so the `[csp]` lines of the past week could not be read. Instead 15 public pages (home, pricing, about, sign-in, sign-up, blog, contact, French and Spanish homes, help, the dashboard shells, legal) were opened in Chromium against production, with analytics accepted: no violation (the check was proved to catch one by loading a script from another host). The classroom (Daily), checkout (Stripe) and signed-in dashboards could not be opened here. With `script-src 'unsafe-inline'` enforcing would add little against XSS, and a mistake would break classes or payments, so it stays report-only. Owner: watch Vercel → Logs for `[csp]` during a class and a purchase; if nothing appears, change `Content-Security-Policy-Report-Only` to `Content-Security-Policy` in `vercel.json`.

### P9-06 Info: what held (Not an issue)
- Everything listed under "What was tried" above. Guards in CI for each class of bug found in this audit: Semgrep `.semgrep/alimun.yml` (innerHTML without escaping, service-role key in the browser, role from `user_metadata`, secrets not compared in constant time), unit tests (`api-authz`, `money-audit`, `browser-audit`, `integrations-audit`, `native-audit`, `secret-auth`, `live-audit`), row-security suite (`supabase/tests/rls.sql`, 164 checks, in the gate), gitleaks over the full history, npm audit. All part of the "Deploy gate", which now also gates publishing (P9-02).

