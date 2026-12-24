/* Alimun dashboards: certificates of completion (owner, 23 Dec 2026; supabase/migrations/202612240900_certificates.sql).
   One card, used in three places:
     the learner's Progress page (js/app/progress.js): their certificates, each opening /certificate/<code>;
     the teacher's page of a student (js/app/teach-students.js): the same list and a form to issue one;
     the admin's file of a student (js/app/admin-people.js): the same, for any learner.
   A teacher or an admin chooses the level reached; the database copies the learner's name, the course language and the
   number of live classes attended (issue_certificate). The person who issued a certificate, or an admin, can withdraw
   it: the row stays and the public page says it was withdrawn.
   AlimunCerts.card(options) returns the card's HTML; the card handles its own clicks and draws itself again.
   Each certificate is shown as a small drawing of itself (js/certificate-draw.js) beside its course, date and number;
   the form shows a live preview of the certificate about to be issued, and the level is picked from six buttons.
   options: { studentId, name, teacher, language, certs, cohortId, level, canIssue, canWithdraw(cert), sample, span, i, t, esc, fmt }.
   Text: app_ce_* keys; the admin dashboard is English only and passes no t. */
(function () {
  'use strict';
  var LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  var EN = {
    app_ce_h: 'Certificates',
    app_ce_lead_me: 'A certificate of completion shows the course and the level you finished with Alimun. Anyone you give it to can check it with its number.',
    app_ce_lead_staff: 'Give a certificate of completion when the learner has finished a level. They see it on their Progress page, and anyone with its number can check it.',
    app_ce_none: 'No certificate yet.',
    app_ce_line: 'Issued {date}. Number {code}.',
    app_ce_withdrawn: 'Withdrawn. Issued {date}. Number {code}.',
    app_ce_open: 'Open the certificate',
    app_ce_level: 'Level reached',
    app_ce_issue: 'Issue the certificate',
    app_ce_issued: 'The certificate is issued. The learner can open it from their Progress page.',
    app_ce_error: 'That did not work. Please try again in a moment.',
    app_ce_sample: 'Sample: kept on this page only, nothing was saved.',
    app_ce_withdraw: 'Withdraw',
    app_ce_withdraw_sure: 'Withdraw for sure'
  };
  var STATE = {}; /* by student id: the options the card was last drawn with */

  function escHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function text(o, key, vars) {
    if (o.t) return o.t(key, vars);
    return EN[key].replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; });
  }
  function day(o, at) {
    if (o.fmt) return o.fmt(at, { day: 'numeric', month: 'long', year: 'numeric' });
    return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(at));
  }
  function courseName(o, c) { return ((o.languageName ? o.languageName(c.language) : c.language) + ' ' + c.level).trim(); }
  function validCode(code) { return /^[A-Z0-9-]{10,24}$/.test(String(code || '')); }

  /* The drawing (js/certificate-draw.js) is loaded the first time a card has a certificate to show; canvases are
     painted when they reach the page, whoever puts the card's HTML there */
  var drawLib = null, watching = false, queued = false;
  function needDraw() {
    if (window.AlimunCertDraw) return Promise.resolve();
    if (!drawLib) drawLib = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = '/js/certificate-draw.js'; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
    return drawLib;
  }
  function previewOf(o, level) {
    return { code: 'ALM-0000-0000-0000', learner_name: o.name || '', language: o.language || '', level: level, classes_attended: 0, teacher_name: o.teacher || '', issued_at: new Date().toISOString() };
  }
  function paintAll() {
    queued = false;
    var list = document.querySelectorAll('canvas[data-ce]:not([data-ce-done])');
    if (!list.length) return;
    needDraw().then(function () {
      Array.prototype.forEach.call(list, function (cv) {
        var el = cv.closest('[data-certs]'), o = el && STATE[el.getAttribute('data-certs')];
        if (!o || cv.getAttribute('data-ce-done')) return;
        cv.setAttribute('data-ce-done', '1');
        var id = cv.getAttribute('data-ce');
        if (id === 'preview') {
          var r = el.querySelector('[data-cert-issue] input[name="level"]:checked');
          window.AlimunCertDraw.draw(cv, previewOf(o, r ? r.value : ''), { scale: 0.6, mark: 'preview' });
        } else {
          var c = (o.certs || []).filter(function (x) { return String(x.id) === id; })[0];
          if (c) window.AlimunCertDraw.draw(cv, Object.assign({ learner_name: o.name || '', revoked: !!c.revoked_at }, c), { scale: 0.5 });
        }
      });
    }, function () {});
  }
  function watch() {
    if (!watching && window.MutationObserver) {
      watching = true;
      new MutationObserver(function () { if (!queued) { queued = true; setTimeout(paintAll, 30); } }).observe(document.body, { childList: true, subtree: true });
    }
    if (!queued) { queued = true; setTimeout(paintAll, 30); }
  }

  function item(o, c) {
    var esc = o.esc || escHtml, gone = !!c.revoked_at, ok = !gone && validCode(c.code);
    var line = text(o, gone ? 'app_ce_withdrawn' : 'app_ce_line', { date: day(o, c.issued_at), code: c.code });
    var open = ok ? ' href="/certificate/' + esc(c.code) + '" target="_blank" rel="noopener"' : '';
    return '<article class="ce-item' + (gone ? ' is-gone' : '') + '">' +
      (ok ? '<a class="ce-thumb"' + open + ' aria-label="' + esc(text(o, 'app_ce_open')) + '">' : '<div class="ce-thumb">') + '<canvas data-ce="' + esc(c.id) + '" width="1000" height="707" aria-hidden="true"></canvas>' + (ok ? '</a>' : '</div>') +
      '<div class="ce-meta"><h3 class="t-h1">' + esc(courseName(o, c)) + '</h3><p class="t-body">' + esc(line) + '</p>' +
      '<div class="btn-row">' + (ok ? '<a class="btn btn--primary"' + open + '>' + esc(text(o, 'app_ce_open')) + '</a>' : '') +
      (!gone && o.canWithdraw && o.canWithdraw(c) ? '<button class="linkish" type="button" data-cert-withdraw="' + esc(c.id) + '">' + esc(text(o, 'app_ce_withdraw')) + '</button>' : '') + '</div></div></article>';
  }

  function card(o) {
    var esc = o.esc || escHtml, certs = o.certs || [];
    STATE[o.studentId] = o;
    var html = '<section class="card span-' + (o.span || 12) + ' ce-card" style="--i:' + (o.i || 0) + '" data-certs="' + esc(o.studentId) + '" aria-labelledby="h-certs">' +
      '<h2 class="t-h2" id="h-certs">' + esc(text(o, 'app_ce_h')) + '</h2>' +
      '<p class="t-body ce-lead">' + esc(text(o, o.canIssue ? 'app_ce_lead_staff' : 'app_ce_lead_me')) + '</p>';
    if (o.canIssue) {
      var cur = String(o.pick || o.level || '').slice(0, 2);
      if (LEVELS.indexOf(cur) === -1) cur = 'A1';
      html += '<form class="ce-issue" data-cert-issue="' + esc(o.studentId) + '">' +
        '<div class="ce-thumb ce-thumb--preview"><canvas data-ce="preview" width="1200" height="848" aria-hidden="true"></canvas></div>' +
        '<div class="ce-form"><fieldset class="ce-pick"><legend class="st-lbl">' + esc(text(o, 'app_ce_level')) + '</legend><div class="ce-levels">' +
        LEVELS.map(function (l) { return '<label><input type="radio" name="level" value="' + l + '"' + (l === cur ? ' checked' : '') + '><span>' + l + '</span></label>'; }).join('') + '</div></fieldset>' +
        '<div class="btn-row"><button class="btn btn--primary" type="submit">' + esc(text(o, 'app_ce_issue')) + '</button></div>' +
        '<p class="t-small st-msg" data-msg aria-live="polite">' + esc(o.note || '') + '</p></div></form>';
    }
    if (certs.length) html += '<div class="ce-list">' + certs.map(function (c) { return item(o, c); }).join('') + '</div>';
    else if (o.canIssue) html += '<p class="t-small ce-none">' + esc(text(o, 'app_ce_none')) + '</p>';
    watch();
    return html + '</section>';
  }

  function redraw(o, note, bad) {
    var el = document.querySelector('[data-certs="' + String(o.studentId).replace(/"/g, '') + '"]');
    o.note = note || '';
    if (!el) return;
    el.outerHTML = card(o);
    o.note = '';
    var msg = document.querySelector('[data-certs="' + String(o.studentId).replace(/"/g, '') + '"] [data-msg]');
    if (msg) msg.classList.toggle('is-bad', !!bad);
  }

  function issue(form) {
    var o = STATE[form.getAttribute('data-cert-issue')];
    if (!o) return;
    var level = String(new FormData(form).get('level') || ''), btn = form.querySelector('[type="submit"]');
    if (LEVELS.indexOf(level) === -1) return;
    var done = function (row) {
      o.certs = [row].concat((o.certs || []).filter(function (c) { return c.id !== row.id; }));
      redraw(o, text(o, o.sample ? 'app_ce_sample' : 'app_ce_issued'));
    };
    if (o.sample) {
      done({ id: 'ce' + Date.now(), code: 'ALM-SAMPLE-0000', language: o.language || 'German', level: level, classes_attended: 0, issued_at: new Date().toISOString(), revoked_at: null, sample: true });
      return;
    }
    btn.disabled = true;
    window.AlimunData.issueCertificate(o.studentId, o.cohortId || null, level).then(done, function (e) {
      console.warn('[Alimun] Certificate not issued', e && e.message);
      redraw(o, text(o, 'app_ce_error'), true);
    });
  }

  function withdraw(btn) {
    var el = btn.closest('[data-certs]'), o = el && STATE[el.getAttribute('data-certs')], id = btn.getAttribute('data-cert-withdraw');
    if (!o) return;
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = text(o, 'app_ce_withdraw_sure'); return; }
    var done = function (at) {
      (o.certs || []).forEach(function (c) { if (c.id === id) c.revoked_at = at; });
      redraw(o, o.sample ? text(o, 'app_ce_sample') : '');
    };
    if (o.sample) { done(new Date().toISOString()); return; }
    btn.disabled = true;
    window.AlimunData.revokeCertificate(id).then(function (row) { done((row && row.revoked_at) || new Date().toISOString()); }, function (e) {
      console.warn('[Alimun] Certificate not withdrawn', e && e.message);
      redraw(o, text(o, 'app_ce_error'), true);
    });
  }

  document.addEventListener('change', function (e) {
    var r = e.target.closest && e.target.closest('[data-cert-issue] input[name="level"]');
    if (!r) return;
    var el = r.closest('[data-certs]'), o = el && STATE[el.getAttribute('data-certs')], cv = el && el.querySelector('canvas[data-ce="preview"]');
    if (!o || !cv) return;
    o.pick = r.value;
    needDraw().then(function () { window.AlimunCertDraw.draw(cv, previewOf(o, r.value), { scale: 0.6, mark: 'preview' }); }, function () {});
  });
  document.addEventListener('submit', function (e) { var f = e.target.closest && e.target.closest('[data-cert-issue]'); if (f) { e.preventDefault(); issue(f); } });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-cert-withdraw]'); if (b && !b.disabled) withdraw(b); });

  window.AlimunCerts = { card: card };
})();
