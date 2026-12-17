/**
 * The cookieless visit counter (owner, 17 Dec 2026; supabase/migrations/202612171200_growth_funnel.sql).
 *
 *   POST /api/ops?action=visit  { ref, utm_source, utm_medium, utm_campaign, path }   from js/visit.js, no sign-in
 *
 * One call per arrival on alimun.com from outside the site. Adds 1 to the day's count for that channel, source,
 * campaign, landing page, country (Vercel's x-vercel-ip-country) and device (phone, tablet or desktop from the
 * user agent). Nothing about the visitor is kept: no IP address, no identifier, no user agent. Bots, calls from other
 * sites and floods (more than 600 a minute per server instance) are dropped. Always answers 204.
 */

const PER_MIN = 600;
let windowStart = 0, inWindow = 0;

const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|quora link|whatsapp|telegrambot|discordbot|curl|wget|python|node-fetch|axios|go-http|java\/|phantom|puppeteer|playwright/i;
const OWN = /(^|\.)alimun\.com$/i;

function cut(v, n) { return String(v == null ? '' : v).trim().slice(0, n); }

/** The host of a referring address, or '' (pure, exported for tests) */
function hostOf(ref) {
  const s = cut(ref, 500);
  if (!s) return '';
  let h = s;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) { try { h = new URL(s).hostname; } catch (e) { return ''; } }
  h = h.toLowerCase().replace(/^www\./, '');
  if (!/^[a-z0-9.-]{1,100}$/.test(h) || !h.includes('.') || OWN.test(h)) return '';
  return h;
}
function deviceOf(ua) {
  const s = String(ua || '');
  if (/ipad|tablet|kindle|silk|playbook|(android(?!.*mobile))/i.test(s)) return 'tablet';
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(s)) return 'phone';
  return s ? 'desktop' : '';
}
/** The cleaned visit, or null when it is not one to count (pure, exported for tests) */
function clean(b, headers) {
  const h = headers || {};
  const ua = String(h['user-agent'] || '');
  if (!ua || BOT.test(ua)) return null;
  const origin = String(h.origin || h.referer || '');
  if (origin && !/^https:\/\/([a-z0-9-]+\.)*alimun\.com(\/|$)/i.test(origin) && !/^http:\/\/localhost(:\d+)?(\/|$)/i.test(origin)) return null;
  if (!b || typeof b !== 'object') return null;
  const path = cut(b.path, 200).replace(/[^A-Za-z0-9/_.-]/g, '') || '/';
  const tag = (v) => cut(v, 100).toLowerCase().replace(/[^a-z0-9._ \/-]/g, '');
  return {
    p_ref: hostOf(b.ref), p_utm_source: tag(b.utm_source), p_utm_medium: tag(b.utm_medium).slice(0, 60), p_utm_campaign: tag(b.utm_campaign),
    p_landing: path.replace(/\.html$/, '').replace(/\/+$/, '') || '/',
    p_country: cut(h['x-vercel-ip-country'], 2).toUpperCase().replace(/[^A-Z]/g, ''), p_device: deviceOf(ua),
  };
}

async function handler(req, res, sb) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const now = Date.now();
  if (now - windowStart > 60000) { windowStart = now; inWindow = 0; }
  if (++inWindow > PER_MIN) return res.status(204).end();
  let b = req.body;
  if (typeof b === 'string') { if (b.length > 2000) return res.status(204).end(); try { b = JSON.parse(b); } catch (e) { b = null; } }
  const v = clean(b, req.headers);
  if (v && sb) {
    const { error } = await sb.rpc('record_visit', v);
    if (error) console.warn('[visit]', error.message);
  }
  return res.status(204).end();
}

module.exports = { handler, clean, hostOf, deviceOf };
