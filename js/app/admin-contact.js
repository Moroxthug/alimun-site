/* Alimun admin: Contact messages. English only.
   #/contact   what people wrote in the contact form on alimun.com, newest first, with a search box. Under each message,
               every email Alimun sent to that address, oldest first, with its full text (owner, 30 Nov 2026: "make sure
               replies to messages and email are shown in the admin panel so that i do not lose context over time"),
               and a reply box: the reply goes from Alimun (replies come back to support@alimun.com, never a staff name)
               and is kept with the message (api/ops.js ?action=email-send, public.sent_emails).
   Read from public.contact_messages and public.sent_emails (admins only). Messages are saved from 17 Nov 2026; earlier
   ones are only in the inbox. Replies people write back arrive at support@alimun.com and are not shown here.
   Signed out or ?sample=1: a sample where nothing is sent. */
(function () {
  'use strict';
  var A = null, root = null, ROWS = [], SENT = [], RECV = [], Q = '', OPEN = null, no = 0;
  var LANG = { en: 'English', es: 'Spanish', fr: 'French', ma: 'French (Morocco)', de: 'German', pt: 'Portuguese', zh: 'Chinese', ar: 'Arabic', it: 'Italian' };
  var SEND_LANG = { en: 'English', es: 'Spanish', fr: 'French', de: 'German', pt: 'Portuguese', it: 'Italian', ar: 'Arabic', zh: 'Chinese' };
  var SUBJECT = { en: 'Your message to Alimun', es: 'Tu mensaje a Alimun', fr: 'Votre message à Alimun', de: 'Deine Nachricht an Alimun', pt: 'A tua mensagem para a Alimun', it: 'Il tuo messaggio ad Alimun', ar: 'رسالتك إلى ألمون', zh: '你给 Alimun 的留言' };
  var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function esc(s) { return A.esc(s); }
  function real() { return A.mode() === 'real'; }
  function loading() { return '<div class="rd-loading"><div class="loader" style="--w:56px" role="img" aria-label="Loading">' + A.loaderInner() + '</div></div>'; }
  function when(at) { return A.fmt(at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function low(s) { return String(s || '').trim().toLowerCase(); }
  function sample() {
    var n = Date.now();
    return {
      rows: [
        { id: 's1', created_at: new Date(n - 3600000).toISOString(), first_name: 'Sylvie', last_name: 'Martin', email: 'sylvie@example.com', phone: '', message: 'Hello, do you have evening classes for beginners in French?', locale: 'fr', page: '/fr/contact' },
        { id: 's2', created_at: new Date(n - 86400000).toISOString(), first_name: 'Omar', last_name: '', email: 'omar@example.com', phone: '+212 600 000000', message: 'Can my daughter join a trial class?', locale: 'en', page: '/contact' }
      ],
      sent: [{ id: 'm1', created_at: new Date(n - 80000000).toISOString(), to_email: 'omar@example.com', contact_message_id: 's2', kind: 'reply', subject: 'Your message to Alimun', lang: 'en',
        body: 'Hello Omar,\n\nThank you for writing. Yes, your daughter is welcome at our next free class on Monday at 19:00 Paris time.\n\nYou can save her place from her dashboard, under Plans.' }],
      recv: [{ id: 'i1', received_at: new Date(n - 70000000).toISOString(), from_email: 'omar@example.com', from_name: 'Omar', subject: 'Re: Your message to Alimun', attachments: 0,
        body: 'Thank you! She will be there. Does she need a camera?\n\nOn 30 Nov 2026, at 02:50, Alimun <no-reply@alimun.com> wrote:\n> Hello Omar,\n> Thank you for writing.' }]
    };
  }
  /* The emails that belong under a message: those sent as its reply, and the others to the same address after it and
     before the next message from that address (so each email shows once, under the message it followed) */
  function mailsOf(r) {
    var mine = ROWS.filter(function (x) { return low(x.email) === low(r.email); }).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
    var i = mine.indexOf(r), next = mine[i + 1], first = i === 0;
    var inWindow = function (at) { return (first || at >= r.created_at) && (!next || at < next.created_at); };
    var out = SENT.filter(function (m) {
      if (m.contact_message_id) return m.contact_message_id === r.id;
      return low(m.to_email) === low(r.email) && inWindow(m.created_at);
    });
    /* What they wrote back, by the address (a reply can come from the same person without naming the message) */
    var inc = RECV.filter(function (m) { return low(m.from_email) === low(r.email) && inWindow(m.received_at); }).map(asIn);
    return out.concat(inc).sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
  }
  function asIn(m) { return { id: m.id, dir: 'in', created_at: m.received_at, from_email: m.from_email, from_name: m.from_name, to_email: m.to_email, subject: m.subject || '(no subject)', body: m.body || '', attachments: m.attachments || 0 }; }
  /* Their own words first; what their mail app quoted below (an earlier email) is folded */
  var QUOTE = /^(On .+wrote:|El .+escribi[oó]:|Le .+a [ée]crit ?:|Am .+schrieb .+:|Em .+escreveu:|Il .+ha scritto:|-{2,} ?(Original|Forwarded) message|From: .+|De: .+|>)/m;
  function splitQuote(text) { var m = QUOTE.exec(text); return m && m.index > 0 ? [text.slice(0, m.index).trim(), text.slice(m.index).trim()] : [text, '']; }
  function mailHtml(m) {
    if (m.dir === 'in') {
      var parts = splitQuote(m.body), head = when(m.created_at) + ' · Written to Alimun by ' + (m.from_name ? m.from_name + ', ' : '') + m.from_email + (m.attachments ? ' · ' + A.plural(m.attachments, 'attachment', 'attachments') + ' (open them in the inbox)' : '');
      return '<article class="ct-mail ct-mail--in"><p class="t-small">' + esc(head) + '</p><h3 class="t-h3" dir="auto">' + esc(m.subject) + '</h3>' +
        '<p class="t-body ct-mail__body" dir="auto">' + esc(parts[0] || '(empty message)') + '</p>' +
        (parts[1] ? '<details class="ad-details ct-quote"><summary>The earlier email they quoted</summary><p class="t-small ct-mail__body" dir="auto">' + esc(parts[1]) + '</p></details>' : '') + '</article>';
    }
    var head2 = when(m.created_at) + ' · ' + (m.kind === 'reply' ? 'Reply' : 'Email') + ' from Alimun to ' + m.to_email + (m.cc ? ', copy to ' + m.cc : '');
    return '<article class="ct-mail"><p class="t-small">' + esc(head2) + '</p><h3 class="t-h3" dir="auto">' + esc(m.subject) + '</h3>' +
      '<p class="t-body ct-mail__body" dir="auto">' + esc(m.body) + '</p></article>';
  }
  function form(r) {
    var lang = r.locale === 'ma' ? 'fr' : SEND_LANG[r.locale] ? r.locale : 'en';
    var opts = Object.keys(SEND_LANG).map(function (k) { return '<option value="' + k + '"' + (k === lang ? ' selected' : '') + '>' + esc(SEND_LANG[k]) + '</option>'; }).join('');
    var name = String(r.first_name || '').trim().split(/\s+/)[0];
    var hello = { en: 'Hello', es: 'Hola', fr: 'Bonjour', de: 'Hallo', pt: 'Olá', it: 'Ciao', ar: 'مرحبا', zh: '你好' }[lang];
    return '<form class="ct-form" data-ct-form="' + esc(r.id) + '" novalidate>' +
      '<div class="ct-form__row"><label class="st-field"><span class="st-lbl">To</span><input class="st-in" name="to" type="email" value="' + esc(r.email || '') + '" readonly></label>' +
      '<label class="st-field"><span class="st-lbl">Language of the signature</span><select class="st-in" name="lang">' + opts + '</select></label></div>' +
      '<label class="st-field"><span class="st-lbl">Subject</span><input class="st-in" name="subject" maxlength="300" value="' + esc(SUBJECT[lang]) + '"></label>' +
      '<label class="st-field"><span class="st-lbl">Message (a blank line starts a new paragraph; signed "The Alimun team")</span><textarea class="st-in" name="body" rows="9" dir="auto">' + esc((name ? hello + ' ' + name : hello) + (lang === 'es' ? ':' : ',') + '\n\n') + '</textarea></label>' +
      '<div class="btn-row"><button class="btn btn--primary btn--sm" type="submit">Send from Alimun</button><button class="btn btn--ghost btn--sm" type="button" data-ct-cancel>Cancel</button></div>' +
      '<p class="t-small st-msg" data-ct-msg aria-live="polite"></p></form>';
  }
  function card(r, i) {
    var name = ((r.first_name || '') + ' ' + (r.last_name || '')).trim();
    var meta = [r.email, r.phone, LANG[r.locale] || r.locale, r.page].filter(Boolean).join(' · ');
    var mails = mailsOf(r), sent = mails.filter(function (m) { return m.dir !== 'in'; }), last = mails[mails.length - 1];
    var waiting = !sent.length || (last && last.dir === 'in');
    var state = !sent.length ? 'Not answered yet' : last.dir === 'in' ? 'They wrote back on ' + when(last.created_at) + ', not answered yet' : A.plural(sent.length, 'email sent', 'emails sent') + ', last on ' + when(last.created_at);
    var canReply = EMAIL_RE.test(r.email || '');
    return '<section class="card span-12 ct-card" style="--i:' + Math.min(i, 8) + '" data-ct="' + esc(r.id) + '"><div class="panel-h"><h2 class="t-h3" dir="auto">' + esc(name || r.email) + '</h2>' +
      '<span class="t-small"><span class="dot' + (waiting ? ' dot--warn' : '') + '"></span>' + esc(state) + '</span></div>' +
      '<p class="t-small">' + esc(when(r.created_at)) + '</p><p class="t-small" dir="auto">' + esc(meta) + '</p>' +
      '<p class="t-body" dir="auto" style="white-space:pre-wrap;margin:10px 0">' + esc(r.message) + '</p>' +
      (mails.length ? '<div class="ct-thread">' + mails.map(mailHtml).join('') + '</div>' : '') +
      (canReply ? (OPEN === r.id ? form(r) : '<div class="btn-row" style="margin-top:12px"><button class="btn btn--primary btn--sm" type="button" data-ct-reply="' + esc(r.id) + '">' + (sent.length && !waiting ? 'Write again' : 'Reply') + '</button></div>') : '') +
      '</section>';
  }
  function list() {
    var q = Q.trim().toLowerCase();
    var rows = ROWS.filter(function (r) {
      if (!q) return true;
      var text = [r.first_name, r.last_name, r.email, r.phone, r.message].concat(mailsOf(r).map(function (m) { return m.subject + ' ' + m.body; })).join(' ').toLowerCase();
      return text.indexOf(q) > -1;
    });
    return rows.length ? rows.map(card).join('') : '<section class="card span-12"><p class="t-body">' + (ROWS.length ? 'No message matches your search.' : 'No messages yet. New messages from the contact form appear here.') + '</p></section>';
  }
  /* Emails sent to people who never used the contact form (personal emails), so nothing sent is out of sight */
  function others() {
    var known = {}; ROWS.forEach(function (r) { known[low(r.email)] = 1; });
    var rest = SENT.filter(function (m) { return !m.contact_message_id && !known[low(m.to_email)]; }).concat(RECV.filter(function (m) { return !known[low(m.from_email)]; }).map(asIn));
    if (!rest.length) return '';
    var by = {};
    rest.forEach(function (m) { var k = low(m.dir === 'in' ? m.from_email : m.to_email); (by[k] = by[k] || []).push(m); });
    return '<section class="card span-12"><div class="panel-h"><h2 class="t-h2">Other emails</h2><span class="t-small">With people who did not use the contact form, both ways</span></div>' +
      Object.keys(by).map(function (k) {
        var ms = by[k].sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
        return '<details class="ad-details ct-other"><summary>' + esc(k + ' · ' + A.plural(ms.length, 'email', 'emails') + ', last ' + when(ms[ms.length - 1].created_at)) + '</summary><div class="ct-thread">' + ms.map(mailHtml).join('') + '</div></details>';
      }).join('') + '</section>';
  }
  function view() {
    var answered = ROWS.filter(function (r) { return mailsOf(r).some(function (m) { return m.dir !== 'in'; }); }).length;
    return '<div class="grid rise"><section class="card span-12" style="--i:0"><label class="t-small" for="ct-q">Search by name, email, or words in the message or the replies</label>' +
      '<input id="ct-q" class="st-in" type="search" value="' + esc(Q) + '" autocomplete="off"><p class="t-small" style="margin-top:8px">' +
      esc(A.num(ROWS.length) + ' saved, newest first; ' + A.num(answered) + ' answered from here. What people write to support@ and info@ appears in each conversation once the inbox forwarding is set up. Messages are saved from 17 Nov 2026.') + '</p></section>' +
      '<div data-ct-list class="span-12" style="display:contents">' + list() + '</div>' + others() + (real() ? '' : '<p class="t-tiny span-12">This is sample data; nothing is sent.</p>') + '</div>';
  }
  function redraw() { var l = root.querySelector('[data-ct-list]'); if (l) l.innerHTML = list(); else root.innerHTML = view(); }
  function send(f) {
    var id = f.getAttribute('data-ct-form'), msg = f.querySelector('[data-ct-msg]');
    var b = { to: f.to.value.trim(), lang: f.lang.value, subject: f.subject.value.trim(), body: f.body.value.trim(), contact_message: id };
    if (!b.subject) { msg.textContent = 'Write a subject.'; return; }
    if (b.body.replace(/^[^\n]*\n*/, '').trim().length < 2) { msg.textContent = 'Write the message.'; return; }
    var btn = f.querySelector('[type="submit"]');
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = 'Yes, send it to ' + b.to; msg.textContent = 'Press again to send. It goes from Alimun and replies come back to support@alimun.com.'; return; }
    btn.disabled = true; msg.textContent = 'Sending…';
    var done = function (row) { SENT.unshift(row); OPEN = null; redraw(); };
    if (!real()) { setTimeout(function () { done({ id: 'x' + Date.now(), created_at: new Date().toISOString(), to_email: b.to, contact_message_id: id, kind: 'reply', subject: b.subject, body: b.body, lang: b.lang }); }, 400); return; }
    window.AlimunData.adminEmailSend(b).then(function (res) {
      if (res && res.email) done(res.email);
      else { btn.disabled = false; msg.textContent = (res && res.error) || 'Sent, but it could not be shown here; reload the page.'; }
    }, function (e) { btn.disabled = false; btn.removeAttribute('data-sure'); btn.textContent = 'Send from Alimun'; msg.textContent = 'Not sent: ' + ((e && e.body && e.body.error) || (e && e.message) || 'please try again') + '.'; });
  }
  function mount(v, parts, helpers) {
    var my = ++no;
    A = helpers; root = v; root.innerHTML = loading();
    var get = real() ? Promise.all([window.AlimunData.adminContactMessages(), window.AlimunData.adminSentEmails().catch(function () { return []; }), window.AlimunData.adminReceivedEmails().catch(function () { return []; })])
      .then(function (x) { return { rows: x[0], sent: x[1], recv: x[2] }; }) : Promise.resolve(sample());
    return get.then(function (d) {
      if (my !== no) return { stale: true };
      ROWS = d.rows || []; SENT = d.sent || []; RECV = d.recv || []; root.innerHTML = view();
      var box = root.querySelector('#ct-q');
      box.addEventListener('input', function () { Q = box.value; redraw(); });
      if (!root.__ct) {
        root.__ct = true;
        root.addEventListener('click', function (e) {
          var rp = e.target.closest('[data-ct-reply]');
          if (rp) { OPEN = rp.getAttribute('data-ct-reply'); redraw(); var t = root.querySelector('[data-ct-form] textarea'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } return; }
          if (e.target.closest('[data-ct-cancel]')) { OPEN = null; redraw(); }
        });
        root.addEventListener('submit', function (e) { var f = e.target.closest('[data-ct-form]'); if (f) { e.preventDefault(); send(f); } });
      }
      return { title: 'Contact messages' };
    }, function (e) {
      if (my === no) root.innerHTML = '<div class="card"><p class="t-body">Messages did not load: ' + esc((e && e.message) || 'please try again') + '.</p></div>';
      return { stale: true };
    });
  }
  window.AlimunAdminContact = { mount: mount, reset: function () { no++; OPEN = null; } };
})();
