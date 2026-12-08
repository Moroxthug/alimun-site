# Security audit, November–December 2026: final report

Asked by the owner on 28 Nov 2026: "a thorough audit for vulnerabilities, exploits, possible hacks ... nothing is left to chance". Ran in ten phases (0 to 9), 28 Nov to 8 Dec 2026. Scope: alimun-site only (the site, `api/`, Supabase, Stripe, Daily, Resend, the AI providers, `native/` and `mobile/`). Plan: `docs/audit/2026-11/PLAN.md`. Every finding with its details: `docs/audit/2026-11/FINDINGS.md`.

## The short version

- **No secret was ever committed**, no account takeover was found, and no sign that any hole was used.
- **Three High findings, all fixed and confirmed live:** any new account could give itself the paid plan (P2-01, migration applied 1 Dec, checked live in Phase 9); any paid plan, even the app, opened the classes of an unpaid, refunded or disputed pack (P4-09); a teacher could run script in learners' and the admin's browsers through the class board (P6-04).
- **Three Medium:** a failed first pack payment kept its seat for good (P4-10, fixed); production publishing skipped the deploy gate since 7 Dec (P9-02, fixed); anyone can sign any address up for marketing emails (P3-02, **needs the owner**).
- **What the owner must do** is in the list below: two settings that matter most (admin second factor, preview secrets), four decisions, and four items before the store apps ship.

## What was tested

| Phase | Area | How |
|---|---|---|
| 1 | Secrets, supply chain, CI, hosting | gitleaks and a manual search over the full git history; what the browser receives; production exposure with `curl`; `npm audit`; GitHub Actions; headers and CORS |
| 2 | Database | Every table, policy, grant, view, definer function, trigger, bucket and realtime publication in production (read-only); security advisors; the row-security suite rebuilt from all migrations (164 checks) and put in CI |
| 3 | API authorisation | Every `?action=` of every handler read path by path: who may call it, JWT checked on the server, admin from `app_metadata`, IDOR, mass assignment, redirects, signed links, cron secrets |
| 4 | Money | Stripe checkout, pricing engine, entitlements, webhooks (signature, idempotency, ordering, refunds, disputes), RevenueCat, trials, founding seats, tutor credits, payouts; compared with live Stripe |
| 5 | AI, voice, help assistant | Prompt injection, keys, cost limits (parallel calls, long inputs, many accounts), output escaping, retention, EU AI Act disclosures |
| 6 | Browser | Every HTML sink, URL from data, redirect, `postMessage`, service worker cache, storage, "view as", CSP reports |
| 7 | Integrations and abuse | Daily rooms and passes, recordings, every email sender, captcha, rate limits, server fetches (SSRF), uploads, push, account deletion |
| 8 | Native and store apps | Flutter app and Capacitor shells: secrets, manifests, ATS, token storage, web views, bridges, backups |
| 9 | Live attack pass | 604 anonymous and forged-token requests to every API action; every table, function and bucket as a visitor; learner and teacher row access (simulated sign-in, rolled back); headers and file exposure; signed-link tampering; CSP in a real browser; every fixed finding re-checked in production |

Limits: no real signed-in session was used against the live API (Supabase requires a captcha to sign in, as it should), so signed-in API paths rest on the Phase 3 and 4 code review and the unit tests, and row access was tested inside the database. No load or denial-of-service test, no real payment, no email to real people, by the plan's rules.

## Every finding

76 findings: 3 High, 3 Medium, 34 Low, 36 Info.

| Status | High | Medium | Low | Info |
|---|---|---|---|---|
| Fixed (live) | P2-01, P4-09, P6-04 | P4-10, P9-02 | P1-01, P1-03, P1-04, P1-05, P1-06 (root), P3-01, P3-03, P3-04, P3-06, P3-07, P4-01, P4-02, P4-11, P5-01, P5-02, P6-01, P6-02, P6-03, P7-01, P8-01, P8-02 (Android), P8-03, P9-01, P9-03 | P1-10, P2-06, P3-08, P4-07, P7-02 |
| Needs the owner | | P3-02 | P1-02, P1-06 (Astro), P1-07, P2-02, P2-04, P3-05, P4-03, P5-03, P8-02 (iOS) | P1-09, P4-06, P4-12, P4-13, P6-06 / P9-05, P8-04, P8-05 |
| Accepted risk | | | P2-03, P4-04, P4-05 (parallel case) | P3-09, P3-10, P3-11, P5-04, P5-05, P6-05, P7-04, P7-05, P9-04 |
| Not an issue (checked and holds) | | | | P1-11, P1-12, P2-05, P2-07, P3-12, P4-08, P5-06, P5-07, P6-07, P7-06, P8-06, P9-06 |

P1-08 (CSP plan) and P7-03 (can a pass record) were questions handed to later phases; they are answered by P6-06 / P9-05 and P9-01.

## What the owner must do

In order of importance. Each is described in full under "Owner decisions" in `PLAN.md` and in `FINDINGS.md`.

**Settings (no code):**
- **P2-04, admin sign-in.** Enrol an authenticator app (TOTP) on the admin account. Whoever gets the admin password today has every learner's data, refunds and email sending. Also in Supabase → Authentication: leaked-password protection on (if on Pro), redirect allow-list only `https://alimun.com/**` and the app's scheme, OTP expiry at most 1 hour. Confirmed live in Phase 9: email confirmation on, captcha on sign-in.
- **P1-02, preview deployments.** Vercel → Environment Variables: untick Preview for the service-role key and the other server secrets (list in `PLAN.md`).
- **P4-12.** Stripe → Webhooks has a second endpoint, `ops-hub-blue.vercel.app`, receiving every payment event with customer details. Confirm it is yours; delete it if not.
- **P1-09, before any key rotation.** Set `UNSUBSCRIBE_SECRET` to the current derived value first, so links in sent emails keep working. No rotation is needed: no secret was ever exposed.
- **P9-05, CSP.** Watch Vercel → Logs for `[csp]` lines during one class and one purchase; if there are none, switch the header to enforcing (one word in `vercel.json`).

**Decisions (say yes and a session does it):**
- **P3-02 (Medium).** Footer newsletter sign-ups switch consent on for any typed address with no confirmation. Suggested: double opt-in with a confirm link (needs the email's copy).
- **P5-03.** Free tutor minutes on many new accounts can use up the shared daily tutor budget. Suggested: free minutes stop at 50% of the day's budget.
- **P4-03.** One card can hold seats in several rooms from several free accounts without paying. Suggested: one open reservation per card per room.
- **P2-02.** Teachers can read their learners' Stripe ids, tier and plan dates. Fix needs a teacher-only view.
- **P3-05.** The check-in link in the teacher's email acts on open (mail scanners). Suggested: a one-button confirm page.
- **P4-06.** Remove the old checkout action (nothing sells through it; the welcome gift lives only there).

**Before the store apps sell or ship:**
- **P4-13.** Set `REVENUECAT_WEBHOOK_SECRET` in Vercel and RevenueCat.
- **P8-04.** Make the Android release keystore (or Play App Signing) and point the release build at it.
- **P8-02.** iOS: keep the sign-in in the Keychain (`flutter_secure_storage`) before the iOS release.
- **P8-05.** The iOS microphone sentence in each app language.

**Upgrades:** P1-06 Astro 5 → 7 for the public pages (build-time advisories only; needs a page-by-page visual check). P1-07: Subresource Integrity on the Web Font Loader in the locked head blocks.

## Accepted risk

- **P2-03.** Practice scores are graded in the browser, so a learner can give themselves any score on their own self-checked practice.
- **P4-04, P4-05.** A founding place is claimed before the charge; two purchases at the same instant can overbook a room by one.
- **P3-09, P3-10, P3-11.** Raw error text from admin paths; per-instance rate limits and captcha passing when Cloudflare is down; the waitlist webhook can resend an open offer (secret needed).
- **P5-04, P5-05.** A learner can steer their own tutor and try to steer the teacher's drafted grade (the teacher decides).
- **P6-05.** "View as" uses the admin's own session, so any dashboard XSS would run as the admin; every sink is escaped.
- **P7-04, P7-05.** The free first class relies on Supabase's sign-up captcha; a few rows outlive a deleted account.
- **P9-04.** The speech status endpoint names the models and voices.

## How it stays fixed

CI's "Deploy gate" must pass before a commit is published: syntax and build, 301 unit tests (including `api-authz`, `money-audit`, `browser-audit`, `integrations-audit`, `native-audit`, `secret-auth`, `live-audit`), four Semgrep rules, gitleaks over the full history, npm audit, the 164-check row-security suite, and the Playwright smoke test. Since Phase 9 the publish workflow waits for that gate too (P9-02). The weekly Supabase advisor job opens an issue for any new definer function callable by signed-in users.
