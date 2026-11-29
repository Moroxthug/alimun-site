/**
 * Content Security Policy reports (security audit P6, 29 Nov 2026; plan in docs/audit/2026-11/FINDINGS.md P1-08 / P6).
 *
 *   POST /api/csp-report   browsers send it on their own when a page breaks the policy in vercel.json
 *                          (report-uri: application/csp-report; report-to: application/reports+json).
 *
 * The policy is still report-only. Each violation is written to the Vercel log as one short line
 * "[csp] <directive> <blocked> on <page>" so the policy can be made enforcing once the log shows nothing it would break.
 * Nothing is stored. Browser extensions' own violations are dropped; at most 20 reports per request and 300 lines a
 * minute per server instance are logged, so a flood cannot fill the log. No sign-in: browsers send these anonymously.
 */

const MAX_BODY = 64 * 1024;
const PER_MIN = 300;
let windowStart = 0, inWindow = 0;

function cut(s, n) { return String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').slice(0, n); }

/* Keeps only the origin and path of a page or blocked address: no query strings (they can hold tokens or ids) */
function bare(u) {
  const s = String(u == null ? '' : u);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) return cut(s, 40); // 'inline', 'eval', 'self', ''
  try { const x = new URL(s); return cut(x.protocol === 'data:' || x.protocol === 'blob:' ? x.protocol : x.origin + x.pathname, 200); } catch (e) { return 'bad-url'; }
}

const NOISE = /^(chrome|moz|safari|safari-web|ms-browser)-extension:|^about:|^webkit-masked-url:/i;

/* Turns a report body (either format) into short records; pure, exported for tests */
function parse(raw) {
  let data = raw;
  if (Buffer.isBuffer(data)) data = data.toString('utf8');
  if (typeof data === 'string') {
    if (data.length > MAX_BODY) return [];
    try { data = JSON.parse(data); } catch (e) { return []; }
  }
  if (!data || typeof data !== 'object') return [];
  const list = Array.isArray(data) ? data : [data];
  const out = [];
  for (const item of list.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    /* report-uri: { "csp-report": {...} } with dashed keys; report-to: { type, url, body: {...} } with camelCase keys */
    const r = item['csp-report'] || (item.type === 'csp-violation' ? item.body : null);
    if (!r || typeof r !== 'object') continue;
    const blocked = r['blocked-uri'] != null ? r['blocked-uri'] : r.blockedURL;
    const source = r['source-file'] != null ? r['source-file'] : r.sourceFile;
    if (NOISE.test(String(blocked || '')) || NOISE.test(String(source || ''))) continue;
    out.push({
      directive: cut(r['effective-directive'] || r.effectiveDirective || r['violated-directive'] || r.violatedDirective || '?', 40),
      blocked: bare(blocked),
      page: bare(r['document-uri'] || r.documentURL || item.url),
      source: source ? bare(source) : '',
      line: Number(r['line-number'] || r.lineNumber) || 0,
      sample: cut(r['script-sample'] || r.sample || '', 60),
      disposition: cut(r.disposition || '', 10),
    });
  }
  return out;
}

async function readBody(req) {
  if (req.body != null && (typeof req.body === 'object' || typeof req.body === 'string')) return req.body;
  return new Promise((resolve) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size <= MAX_BODY) chunks.push(c); });
    req.on('end', () => resolve(size > MAX_BODY ? '' : Buffer.concat(chunks)));
    req.on('error', () => resolve(''));
  });
}

async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).end(); }
  const reports = parse(await readBody(req));
  const now = Date.now();
  if (now - windowStart > 60000) { windowStart = now; inWindow = 0; }
  for (const r of reports) {
    if (inWindow >= PER_MIN) break;
    inWindow++;
    console.warn('[csp] ' + r.directive + ' ' + r.blocked + ' on ' + r.page + (r.source ? ' from ' + r.source + ':' + r.line : '') + (r.sample ? ' "' + r.sample + '"' : ''));
  }
  return res.status(204).end();
}

module.exports = handler;
module.exports._test = { parse, bare };

/* Error alerts (25 Nov 2026): a request that ends in a 5xx or crashes is kept as a problem (api/_lib/alerts.js) */
module.exports = require('./_lib/alerts.js').watch('csp-report', module.exports);
module.exports._test = { parse, bare };
