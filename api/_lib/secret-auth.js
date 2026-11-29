/**
 * Shared-secret checks for cron and server-to-server endpoints (security audit, Nov 2026, P3-01).
 *
 *   bearerOk(req, secret)  true only when `secret` is set and the request carries `Authorization: Bearer <secret>`,
 *                          compared in constant time (no early exit on the first wrong byte).
 *   cronOk(req)            bearerOk with CRON_SECRET (Vercel cron sends exactly this header).
 *
 * Fails closed: an unset or empty secret never matches, so a missing env var cannot open an endpoint.
 */
const crypto = require('crypto');

function bearerOk(req, secret) {
  if (typeof secret !== 'string' || !secret) return false;
  const got = String((req && req.headers && req.headers.authorization) || '');
  // Hash both sides first: equal-length buffers for timingSafeEqual, and the length of the secret is not leaked
  const a = crypto.createHash('sha256').update(got).digest();
  const b = crypto.createHash('sha256').update('Bearer ' + secret).digest();
  return crypto.timingSafeEqual(a, b);
}

function cronOk(req) { return bearerOk(req, process.env.CRON_SECRET); }

module.exports = { bearerOk, cronOk };
