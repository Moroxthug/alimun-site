/**
 * ALIMUN — POST /api/webhooks/resend   (owner, 1 Dec 2026: "yes set up incoming replies too")
 *
 * Resend calls this for email.received: a message that reached Alimun's receiving address, which is where Google
 * Workspace forwards a copy of what arrives at support@alimun.com and info@alimun.com (the mailboxes stay in Google).
 * The call is signed (Svix scheme: headers svix-id, svix-timestamp, svix-signature; secret RESEND_WEBHOOK_SECRET,
 * "whsec_..."), carries only the message's metadata, so the message itself is read from Resend
 * (GET /emails/receiving/{id}, key RESEND_RECEIVING_KEY, else RESEND_API_KEY) and kept in public.received_emails with the
 * sender's account, their last contact message and the last email Alimun sent them. Admin → Contact messages and the
 * learner file show it beside the emails Alimun sent. Unknown events are acknowledged and ignored; the same message is
 * kept once (provider_id is unique), so Resend's retries are harmless.
 */
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const TOLERANCE_S = 5 * 60;

function sbAdmin() {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && key ? createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } }) : null;
}
async function rawBody(req) {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (typeof req.rawBody === 'string') return Buffer.from(req.rawBody, 'utf8');
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}
function header(req, name) { const v = req.headers[name]; return Array.isArray(v) ? v[0] : v || ''; }

/** Svix signature check: HMAC-SHA256 of "id.timestamp.body" with the base64 secret after "whsec_" */
function verify(secret, id, timestamp, signature, body, nowS) {
  if (!secret || !id || !timestamp || !signature) return false;
  const ts = parseInt(timestamp, 10);
  if (!Number.isFinite(ts) || Math.abs((nowS || Math.floor(Date.now() / 1000)) - ts) > TOLERANCE_S) return false;
  let key;
  try { key = Buffer.from(String(secret).replace(/^whsec_/, ''), 'base64'); } catch (e) { return false; }
  if (!key.length) return false;
  const expected = crypto.createHmac('sha256', key).update(`${id}.${timestamp}.`).update(body).digest();
  return String(signature).split(' ').some((part) => {
    const [ver, sig] = part.split(',');
    if (ver !== 'v1' || !sig) return false;
    let got; try { got = Buffer.from(sig, 'base64'); } catch (e) { return false; }
    return got.length === expected.length && crypto.timingSafeEqual(got, expected);
  });
}

/** "Name <a@b.c>" → { email, name } */
function parseAddress(s) {
  const str = String(s || '').trim(), m = /^(.*)<([^>]+)>\s*$/.exec(str);
  const email = (m ? m[2] : str).trim().toLowerCase(), name = m ? m[1].trim().replace(/^"|"$/g, '') : '';
  return { email: email.slice(0, 254), name: name.slice(0, 200) || null };
}
/** Plain text of a message: its text part, or its HTML with the tags taken out */
function textOf(msg) {
  if (msg.text && String(msg.text).trim()) return String(msg.text);
  return String(msg.html || '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|tr|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n').trim();
}
function headerOf(msg, name) {
  const h = msg.headers || {};
  const key = Object.keys(h).find((k) => k.toLowerCase() === name);
  const v = key ? h[key] : null;
  return v == null ? null : String(Array.isArray(v) ? v[0] : v).slice(0, 500);
}

async function keep(sb, msg) {
  const from = parseAddress(msg.from), to = [].concat(msg.to || []).join(', ').slice(0, 500);
  if (!from.email || from.email.indexOf('@') < 1) return { skipped: 'no sender' };
  let userId = null;
  try {
    const { data: page } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    const u = ((page && page.users) || []).find((x) => String(x.email || '').toLowerCase() === from.email);
    if (u) userId = u.id;
  } catch (e) { /* kept without the account */ }
  const at = msg.created_at || new Date().toISOString();
  const [{ data: cm }, { data: se }] = await Promise.all([
    sb.from('contact_messages').select('id').ilike('email', from.email).lte('created_at', at).order('created_at', { ascending: false }).limit(1),
    sb.from('sent_emails').select('id').eq('to_email', from.email).lte('created_at', at).order('created_at', { ascending: false }).limit(1)
  ]);
  const row = {
    provider_id: String(msg.id).slice(0, 100), received_at: at, from_email: from.email, from_name: from.name, to_email: to || null,
    subject: msg.subject ? String(msg.subject).slice(0, 500) : null, body: textOf(msg).slice(0, 50000),
    message_id: msg.message_id ? String(msg.message_id).slice(0, 500) : headerOf(msg, 'message-id'), in_reply_to: headerOf(msg, 'in-reply-to'),
    attachments: Array.isArray(msg.attachments) ? msg.attachments.length : 0,
    user_id: userId, contact_message_id: cm && cm[0] ? cm[0].id : null, sent_email_id: se && se[0] ? se[0].id : null
  };
  const { error } = await sb.from('received_emails').upsert(row, { onConflict: 'provider_id', ignoreDuplicates: true });
  if (error) throw new Error('keep: ' + error.message);
  return { kept: true };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method not allowed' });
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return res.status(503).json({ error: 'not configured' });
  const body = await rawBody(req);
  if (!verify(secret, header(req, 'svix-id'), header(req, 'svix-timestamp'), header(req, 'svix-signature'), body)) return res.status(401).json({ error: 'bad signature' });
  let event;
  try { event = JSON.parse(body.toString('utf8')); } catch (e) { return res.status(400).json({ error: 'bad json' }); }
  if (!event || event.type !== 'email.received') return res.status(200).json({ ignored: event && event.type });
  const id = event.data && event.data.email_id;
  if (!id || !/^[0-9a-zA-Z-]{8,100}$/.test(String(id))) return res.status(400).json({ error: 'no email id' });
  const sb = sbAdmin();
  const key = process.env.RESEND_RECEIVING_KEY || process.env.RESEND_API_KEY;
  if (!sb || !key) return res.status(503).json({ error: 'not configured' });
  try {
    const r = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${key}` } });
    if (!r.ok) {
      /* 401 or 403: the key cannot read received emails; Resend retries, and the owner sees it in the webhook log */
      const t = await r.text().catch(() => '');
      console.error('[resend inbound] could not read the email', r.status, t.slice(0, 200));
      return res.status(502).json({ error: 'could not read the email', status: r.status });
    }
    const msg = await r.json();
    return res.status(200).json(await keep(sb, Object.assign({ id }, msg)));
  } catch (e) {
    console.error('[resend inbound]', e && e.message);
    return res.status(500).json({ error: 'not kept' });
  }
};
// Resend signs the raw bytes: Vercel must not parse the body first
module.exports.config = { api: { bodyParser: false } };
module.exports.verify = verify;
module.exports.textOf = textOf;
module.exports.parseAddress = parseAddress;
