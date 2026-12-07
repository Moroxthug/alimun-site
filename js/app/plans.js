/* Alimun app: plans and prices, card first (docs/PRICING_ENGINE_SPEC.md section 4; build step 4, 12 Nov 2026).
   #/settings/plans  the products on sale today (app_settings.pricing_on_sale, through /api/pricing?action=display), with
                     prices for the learner's country, or their band once they have bought. The prices are a guide: at
                     checkout (js/app/pay.js) the country the card was issued in sets the final price, shown before
                     anything is charged. Level and exam packs are reserved (card saved, charged when the room opens).
   #/settings/plans/pick/<product>/<cadence>  packs, open classes, trial and help class: the learner picks a room
                     (start date, days, time, places taken) or a class date first (/api/pricing?action=rooms); a pack
                     can also be reserved without a room, for the next start date. A learner holding such a
                     reservation moves it into a published room here (/api/pricing?action=assign); with no room open,
                     a learner asks to be emailed when one opens at their level (?action=interest). Both feed the
                     room suggestions the owner approves (api/_lib/rooms.js suggestRooms).
   #/settings/plans/launch  the English A1–A2 launch class: free first class, then level pack or open class with the
                     launch offer (owner, 12 Nov 2026; api/_lib/launch.js). Texts: app_ln_* keys.
   Voice practice minutes are also bought from the Tutor when the time is used up: tutorPacks(), buyTutor().
   Learners with a subscription from the old plans change it on Stripe's billing page.
   Coming back after paying (?checkout=success|reserved|minutes) is shown by stripeNote() in js/app/shell.js.
   Sample (signed out or ?sample=1): nothing is charged. Interface text: app_pp_* and app_pl_* keys. */
(function () {
  'use strict';
  var A = null, root = null, D = null;
  function t(k, v) { return A.t(k, v); }
  function esc(s) { return A.esc(s); }
  function real() { return A.mode() === 'real' && A.data().profile && A.data().profile.id; }
  function P() { return A.data().profile; }
  /* Photos for the checkout page (the homepage's own) */
  var PHOTO = { group: '/images/pexels-katerina-holmes-5905749-p-1080.jpg', tutor: '/images/pexels-6599010-tool.jpg' };
  /* What each product is called and says */
  function lang(k) { return '⁨' + t(/_de$/.test(k) ? 'app_pp_lang_de' : 'app_pp_lang_en') + '⁩'; }
  function nameOf(k) {
    if (/^intensive_/.test(k)) return t('app_pp_intensive_h', { lang: lang(k) });
    if (/^level_/.test(k)) return t('app_pp_level_h', { lang: lang(k) });
    if (/^exam_/.test(k)) return t('app_pp_exam_h', { lang: lang(k) });
    if (/^open_/.test(k)) return t('app_pp_open_h', { lang: lang(k) });
    return t({ app: 'app_pp_app_h', help_class: 'app_pp_help_h', trial: 'app_pp_trial_h' }[k] || 'app_pp_min_h');
  }
  function textOf(k) {
    if (/^intensive_/.test(k)) return t('app_pp_intensive_p');
    if (/^level_/.test(k)) return t('app_pp_level_p');
    if (k === 'exam_en') return t('app_pp_exam_en_p');
    if (k === 'exam_de') return t('app_pp_exam_de_p');
    if (/^open_/.test(k)) return t('app_pp_open_p');
    return t({ app: 'app_pp_app_p', help_class: 'app_pp_help_p', trial: 'app_pp_trial_p' }[k] || 'app_pp_min_p');
  }

  function display() {
    if (D) return Promise.resolve(D);
    return window.AlimunData.pricingDisplay().then(function (d) { return (D = d); }, function (e) { console.warn('[Alimun] Prices', e && e.message); return null; });
  }
  function money(x) {
    var whole = x.amount % 100 === 0;
    return new Intl.NumberFormat(A.locale, { style: 'currency', currency: String(x.currency || 'eur').toUpperCase(), minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(x.amount / 100);
  }
  /* The price a button shows: founding while it is open, else the usual one */
  function offer(k, cadence) {
    var c = D && D.prices && D.prices[k] && D.prices[k][cadence];
    if (!c || !c.list) return null;
    return D.founding && c.founding ? { price: c.founding, list: c.list, founding: true } : { price: c.list };
  }
  function buttonText(k, cadence, o) {
    var p = money(o.price);
    if (cadence === 'month') return t('app_pl_per_month', { price: p });
    if (cadence === 'year') return t('app_pl_per_year', { price: p });
    if (cadence === 'upfront') return t('app_pp_pay_upfront', { price: p });
    return p;
  }

  /* ---------- The page ---------- */
  /* 7 Dec 2026 (owner: "improve the pricing of each tiers design both on mobile and on pc"): the classes grouped by
     language, the learner's own first, each card with its price large, the founding note, the upfront saving and the
     room size; the app and the one-off extras in one card of rows below. Room sizes match the rooms (cohorts) and
     the public pricing page. */
  var SIZE = { level: 12, intensive: 12 };
  /* Classes in a month, as on the public pricing page (js/prices.js) */
  var CLASSES = { level_en: 13, level_de: 13, intensive_en: 22, exam_en: 13, exam_de: 13, open_en: 4, open_de: 4 };
  var GROUPS = { en: ['level_en', 'intensive_en', 'exam_en', 'open_en'], de: ['level_de', 'exam_de', 'open_de'] };
  var EXTRAS = ['app', 'help_class', 'trial'];
  function onSale(k) { return D.onSale.indexOf(k) >= 0; }
  function factOf(k) {
    if (/^intensive_/.test(k)) return t('app_pp_fact_int', { n: SIZE.intensive });
    if (/^level_/.test(k)) return t('app_pp_fact_level', { n: SIZE.level });
    if (/^exam_/.test(k)) return t('app_pp_fact_exam');
    return '';
  }
  function cadencesOf(k) { return { app: ['month', 'year'], help_class: ['once'], trial: ['once'] }[k] || (/^open_/.test(k) ? ['month'] : ['month', 'upfront']); }
  /* Each class gets its colour and its friend from the cast, as on the home screen: the level pack, the main way to
     learn, in forest; the others in the soft tints */
  var LOOK = { level: ['forest', 'owl'], intensive: ['leaf', 'dragon'], exam: ['sun', 'parrot'], open: ['coral', 'ghost'] };
  function lookOf(k) { return LOOK[k.split('_')[0]] || ['mint', 'cat']; }
  function art(name) { return window.AlimunCast ? '<div class="pp-art">' + window.AlimunCast.drawing(name) + '</div>' : ''; }
  function card(k, i, span) {
    var month = offer(k, 'month'), up = offer(k, 'upfront');
    if (!month) return '';
    var fact = factOf(k), save = null, look = lookOf(k), dark = look[0] === 'forest';
    if (up && month.price.currency === up.price.currency && month.price.amount * 3 > up.price.amount) save = { amount: month.price.amount * 3 - up.price.amount, currency: month.price.currency };
    var unit = t('app_pl_per_month', { price: '' }).trim();
    return '<section class="card card--' + look[0] + ' pp-card ' + span + '" style="--i:' + i + '">' +
      '<div class="pp-top"><h3 class="t-h3"><bdi>' + esc(nameOf(k)) + '</bdi></h3>' + art(look[1]) + '</div>' +
      '<p class="pp-num">' + esc(money(month.price)) + '</p><p class="pp-unit">' + esc(unit) + (month.founding ? ' <s class="pp-was">' + esc(money(month.list)) + '</s>' : '') + '</p>' +
      (month.founding ? '<p class="t-small pp-note">' + esc(t('app_pp_founding_short')) + '</p>' : '') +
      (CLASSES[k] ? '<p class="t-small">' + esc(t('app_pp_per_class', { price: money({ amount: Math.round(month.price.amount / CLASSES[k]), currency: month.price.currency }) })) + '</p>' : '') +
      (up ? '<p class="t-small pp-up">' + esc(t(save ? 'app_pp_up_save' : 'app_pp_up_line', { price: money(up.price), save: save ? money(save) : '' })) + '</p>' : '') +
      '<p class="pp-fact">' + esc(fact || textOf(k)) + '</p>' +
      (fact ? '<p class="t-small pp-text">' + esc(textOf(k)) + '</p>' : '') +
      '<div class="pp-btns"><button class="btn ' + (dark ? 'btn--lime' : 'btn--primary') + '" type="button" data-pl="choose" data-k="' + esc(k) + '" data-c="month">' + esc(t('app_pp_btn_month')) + '</button>' +
      (up ? '<button class="btn ' + (dark ? 'btn--quiet' : 'btn--ghost') + '" type="button" data-pl="choose" data-k="' + esc(k) + '" data-c="upfront">' + esc(t('app_pp_btn_upfront')) + '</button>' : '') +
      '</div></section>';
  }
  var ROW_ART = { app: 'mug', help_class: 'snail', trial: 'cat', minutes: 'alien' };
  function row(k, label, text, buttons) {
    return '<div class="pp-row">' + art(ROW_ART[k] || 'cat') + '<div><h3 class="t-h3"><bdi>' + esc(label) + '</bdi></h3><p class="t-small">' + esc(text) + '</p></div><div class="pp-row__btns">' + buttons + '</div></div>';
  }
  function priceBtn(k, c, label, j) {
    return '<button class="btn btn--' + (j ? 'ghost' : 'primary') + ' btn--sm" type="button" data-pl="choose" data-k="' + esc(k) + '" data-c="' + esc(c) + '">' + esc(label) + '</button>';
  }
  function extrasCard(i) {
    var rows = EXTRAS.filter(onSale).map(function (k) {
      var offers = cadencesOf(k).map(function (c) { return { c: c, o: offer(k, c) }; }).filter(function (x) { return x.o; });
      if (!offers.length) return '';
      return row(k, nameOf(k), textOf(k), offers.map(function (x, j) { return priceBtn(k, x.c, buttonText(k, x.c, x.o), j); }).join(''));
    });
    var packs = ['minutes_30', 'minutes_120'].filter(function (k) { return onSale(k) && offer(k, 'once'); });
    if (packs.length) rows.push(row('minutes', t('app_pp_min_h'), t('app_pp_min_p'), packs.map(function (k, j) {
      return priceBtn(k, 'once', t('app_pp_pay_min', { n: k === 'minutes_30' ? 30 : 120, price: money(offer(k, 'once').price) }), j);
    }).join('')));
    rows = rows.filter(Boolean);
    if (!rows.length) return '';
    return '<h2 class="t-h2 span-12 pp-group">' + esc(t('app_pp_extra_h')) + '</h2><section class="card span-12 pp-rows" style="--i:' + i + '">' + rows.join('') + '</section>';
  }
  function view() {
    var p = P(), paying = real() && p.paying && !p.givenUntil;
    var html = '<a class="rd-back" href="#/settings">' + A.icon('back') + '<span>' + esc(t('app_nav_settings')) + '</span></a>' +
      '<div class="view__head"><div><h1 class="t-h1">' + esc(t('app_pp_title')) + '</h1><p class="t-lead">' + esc(t('app_pp_lead')) + '</p></div></div><div class="grid rise">';
    if (paying) html += '<section class="card card--forest span-12" style="--i:0"><p class="t-body">' + esc(t('app_pl_change_p')) + '</p><div class="btn-row" style="margin-top:14px"><button class="btn btn--lime" type="button" data-pl="portal">' + esc(t('app_pl_change')) + '</button></div><p class="t-small st-msg pl-msg" data-plmsg="top" aria-live="polite"></p></section>';
    if (!D || !D.prices) return html + '<section class="card span-12"><p class="t-body">' + esc(t('app_pp_none')) + '</p></section></div>';
    var i = 1, mine = /german/i.test((p && p.language) || '') ? 'de' : 'en', packNote = false;
    [mine, mine === 'de' ? 'en' : 'de'].forEach(function (g) {
      var keys = GROUPS[g].filter(function (k) { return onSale(k) && offer(k, 'month'); });
      if (!keys.length) return;
      var span = 'span-' + Math.max(3, Math.floor(12 / keys.length));
      html += '<h2 class="t-h2 span-12 pp-group">' + esc(t(g === 'de' ? 'app_pp_group_de' : 'app_pp_group_en')) + '</h2>';
      keys.forEach(function (k) { html += card(k, i++, keys.length === 1 ? 'span-12' : span); if (/^(level|exam|intensive)_/.test(k)) packNote = true; });
    });
    html += extrasCard(i++);
    html += '<p class="t-small st-msg pl-msg span-12" data-plmsg="choose" aria-live="polite"></p>';
    if (packNote) html += '<p class="t-small span-12">' + esc(t('app_pp_room')) + '</p>';
    html += '<p class="t-small span-12">' + esc(t(D.taxInclusive === false ? 'app_pp_tax_plus' : 'app_pp_tax_in')) + '</p>';
    if (!real()) html += '<p class="t-tiny span-12">' + esc(t('app_pl_sample')) + '</p>';
    return html + '</div>';
  }
  function say(which, key, bad) { var m = root.querySelector('[data-plmsg="' + which + '"]'); if (m) { m.textContent = key ? t(key) : ''; m.classList.toggle('is-bad', !!bad); } }

  /* Opens the card-first checkout for one product; where: { cohortId } or { sessionId, label } from the picker */
  function pay(k, cadence, btn, show, where) {
    /* The payment window is loaded the first time it is needed (js/app/lazy.js) */
    if (!window.AlimunPay && window.AlimunLazy) {
      if (btn) btn.disabled = true;
      window.AlimunLazy.need('pay').then(function () { if (btn) btn.disabled = false; if (window.AlimunPay) pay(k, cadence, btn, show, where); else show('app_pl_err', true); },
        function () { if (btn) btn.disabled = false; show(navigator.onLine === false ? 'app_off_needs_p' : 'app_pl_err', true); });
      return;
    }
    if (!window.AlimunPay) { show('app_pl_err', true); return; }
    if (btn) btn.disabled = true;
    var minutes = /^minutes_/.test(k), w = where || {};
    window.AlimunPay.open(A, { productKey: k, cadence: cadence, cohortId: w.cohortId, sessionId: w.sessionId },
      { title: nameOf(k), sub: w.label || textOf(k), photo: minutes ? PHOTO.tutor : PHOTO.group })
      .then(function () { if (btn) btn.disabled = false; }, function (e) { if (btn) btn.disabled = false; show('app_pl_err', true); console.warn('[Alimun] Checkout', e && e.message); });
  }
  /* Products bought for a room (packs, open classes) or a class date (trial, help class) go through the picker first */
  function picks(k) { return /^(level|exam|intensive|open)_/.test(k) || k === 'trial' || k === 'help_class'; }
  function choose(k, cadence, btn) {
    if (picks(k)) { location.hash = '#/settings/plans/pick/' + k + '/' + cadence; return; }
    if (!real()) { say('choose', 'app_pl_sample'); return; }
    say('choose', null);
    pay(k, cadence, btn, function (key, bad) { say('choose', key, bad); });
  }

  /* ---------- The picker: rooms with their start date, days, time and places, or class dates ---------- */
  var PICK = null, ME = null;
  function plannable(k) { return /^(level|exam|intensive|open)_/.test(k); }
  function day(iso) { return new Intl.DateTimeFormat(A.locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso + (iso.length === 10 ? 'T12:00:00Z' : ''))); }
  function weekdays(days) {
    var idx = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
    var f = new Intl.DateTimeFormat(A.locale, { weekday: 'long', timeZone: 'UTC' });
    var names = (days || []).map(function (d) { return idx[d] == null ? d : f.format(new Date(Date.UTC(2024, 0, 7 + idx[d]))); });
    try { return new Intl.ListFormat(A.locale, { style: 'long', type: 'conjunction' }).format(names); } catch (e) { return names.join(', '); }
  }
  function when(iso, tz) {
    try { return new Intl.DateTimeFormat(A.locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: tz }).format(new Date(iso)); } catch (e) { return iso; }
  }
  function lineOf(k, x) {
    var bits = [];
    if (x.sessionId) bits.push(t('app_pp_pick_session', { when: when(x.at, x.timezone), zone: x.timezone, cls: x.language + ' ' + x.level }));
    else if (/^(level|exam|intensive)_/.test(k)) bits.push(t('app_pp_pick_pack', { date: day(x.startsOn), days: weekdays(x.days), time: x.time, zone: x.timezone, level: x.level }));
    else bits.push(t('app_pp_pick_open', { days: weekdays(x.days), time: x.time, zone: x.timezone, level: x.level }));
    if (x.teacher) bits.push(t('app_pp_pick_with', { teacher: x.teacher }));
    if (x.joined != null) bits.push(t('app_pp_pick_joined', { n: x.joined }));
    bits.push(t('app_pp_pick_left', { n: x.seatsLeft }));
    return bits.join(' ');
  }
  function pickView(k, cadence) {
    var items = (PICK && PICK.items) || [], pack = /^(level|exam|intensive)_/.test(k), moving = !!(pack && ME && ME.reserved);
    var html = '<a class="rd-back" href="#/settings/plans">' + A.icon('back') + '<span>' + esc(t('app_pp_title')) + '</span></a>' +
      '<div class="view__head"><div><h1 class="t-h1"><bdi>' + esc(nameOf(k)) + '</bdi></h1><p class="t-lead">' + esc(t(pack ? 'app_pp_pick_lead_pack' : 'app_pp_pick_lead')) + '</p></div></div><div class="grid rise">';
    html += '<section class="card span-12" style="--i:0"><h2 class="t-h2">' + esc(t('app_pp_pick_h')) + '</h2>';
    if (moving) html += '<p class="t-body" style="margin-top:8px">' + esc(t(items.length ? 'app_pp_reserved_p' : 'app_pp_reserved_wait')) + '</p>';
    if (!items.length && !moving) html += '<p class="t-body" style="margin-top:8px">' + esc(t('app_pp_pick_none')) + '</p>';
    else if (items.length) html += '<div class="tt-week" style="margin-top:12px">' + items.map(function (x, i) {
      var id = x.sessionId ? 's:' + x.sessionId : 'r:' + x.cohortId, full = x.seatsLeft <= 0;
      return '<div class="tt-row tt-row--plain"><span>' + esc(lineOf(k, x)) + '</span><span class="btn-row"><button class="btn btn--' + (i ? 'ghost' : 'primary') + ' btn--sm" type="button" data-pl="' + (moving ? 'assign' : 'pick') + '" data-k="' + esc(k) + '" data-c="' + esc(cadence) + '" data-w="' + esc(id) + '" data-i="' + i + '"' + (full ? ' disabled' : '') + '>' + esc(t(moving ? 'app_pp_move' : 'app_pp_pick_choose')) + '</button></span></div>';
    }).join('') + '</div>';
    if (plannable(k) && !items.length && !moving) {
      var on = !!(ME && ME.interested);
      html += '<p class="t-small" style="margin-top:14px">' + esc(t('app_pp_notify_p')) + '</p><div class="btn-row" style="margin-top:8px"><button class="btn btn--' + (on ? 'quiet' : 'primary') + ' btn--sm" type="button" data-pl="notify" data-k="' + esc(k) + '" data-on="' + (on ? '1' : '') + '">' + esc(t(on ? 'app_pp_notify_off' : 'app_pp_notify')) + '</button></div>';
    }
    if (pack && !moving) html += '<p class="t-small" style="margin-top:14px">' + esc(t('app_pp_pick_later_p')) + '</p><div class="btn-row" style="margin-top:8px"><button class="btn btn--quiet btn--sm" type="button" data-pl="pick" data-k="' + esc(k) + '" data-c="' + esc(cadence) + '" data-w="">' + esc(t('app_pp_pick_later')) + '</button></div>';
    html += '<p class="t-small st-msg pl-msg" data-plmsg="pick" aria-live="polite"></p></section>';
    if (!real()) html += '<p class="t-tiny span-12">' + esc(t('app_pl_sample')) + '</p>';
    return html + '</div>';
  }
  function picked(b) {
    var k = b.getAttribute('data-k'), c = b.getAttribute('data-c'), w = b.getAttribute('data-w') || '', x = PICK && PICK.items[+b.getAttribute('data-i')];
    if (!real()) { say('pick', 'app_pl_sample'); return; }
    say('pick', null);
    var where = {};
    if (w.indexOf('r:') === 0) where = { cohortId: w.slice(2), label: x ? lineOf(k, x) : '' };
    else if (w.indexOf('s:') === 0) where = { sessionId: w.slice(2), label: x ? lineOf(k, x) : '' };
    pay(k, c, b, function (key, bad) { say('pick', key, bad); }, where);
  }
  /* Moves the learner's room-less pack reservation into the room they chose */
  function assign(b) {
    var k = b.getAttribute('data-k'), w = b.getAttribute('data-w') || '';
    if (!real()) { say('pick', 'app_pl_sample'); return; }
    if (w.indexOf('r:') !== 0) return;
    b.disabled = true; say('pick', null);
    window.AlimunData.roomAssign(k, w.slice(2)).then(function () {
      ME = Object.assign({}, ME, { reserved: false });
      root.querySelectorAll('[data-pl="assign"]').forEach(function (x) { x.disabled = true; });
      say('pick', 'app_pp_moved');
    }, function (e) {
      b.disabled = false;
      var code = e && e.body && e.body.error;
      say('pick', code === 'room_full' ? 'app_pay_room_full' : code === 'room_unavailable' ? 'app_pay_room_gone' : 'app_pl_err', true);
      console.warn('[Alimun] Move reservation', e && e.message);
    });
  }
  /* Asks to be emailed once when a room for this product opens at the learner's level, or stops it */
  function notify(b) {
    var k = b.getAttribute('data-k'), on = !b.getAttribute('data-on');
    if (!real()) { say('pick', 'app_pl_sample'); return; }
    b.disabled = true; say('pick', null);
    window.AlimunData.roomInterest(k, on).then(function () {
      ME = Object.assign({}, ME, { interested: on });
      b.disabled = false;
      b.setAttribute('data-on', on ? '1' : '');
      b.textContent = t(on ? 'app_pp_notify_off' : 'app_pp_notify');
      b.className = 'btn btn--' + (on ? 'quiet' : 'primary') + ' btn--sm';
      say('pick', on ? 'app_pp_notify_on' : 'app_pp_notify_stopped');
    }, function (e) { b.disabled = false; say('pick', 'app_pl_err', true); console.warn('[Alimun] Room interest', e && e.message); });
  }
  function portal(btn) {
    if (!real()) { say('top', 'app_pl_sample'); return; }
    if (btn) btn.disabled = true;
    window.AlimunData.billingPortal(location.origin + '/app#/settings').then(function (r) {
      var u = new URL(r.url);
      if (u.protocol !== 'https:' || !/(^|\.)stripe\.com$/.test(u.hostname)) throw new Error('unexpected portal address');
      location.href = u.href;
    }, function (e) { if (btn) btn.disabled = false; say('top', 'app_pl_err', true); console.warn('[Alimun] Billing portal', e && e.message); });
  }

  /* Voice practice minutes for the Tutor's "out of time" card: [{ key, minutes, price }], the smallest first */
  function tutorPacks(helpers) {
    A = helpers;
    return display().then(function () {
      if (!D || !D.onSale) return [];
      return ['minutes_30', 'minutes_120'].filter(function (k) { return D.onSale.indexOf(k) >= 0 && offer(k, 'once'); })
        .map(function (k) { return { key: k, id: k, minutes: k === 'minutes_30' ? 30 : 120, price: money(offer(k, 'once').price) }; });
    });
  }
  function buyTutor(helpers, btn, msgEl, productKey) {
    A = helpers;
    var show = function (k, bad) { if (msgEl) { msgEl.textContent = t(k); msgEl.classList.toggle('is-bad', !!bad); } };
    if (!real()) { show('app_pl_sample'); return; }
    if (!/^minutes_(30|120)$/.test(productKey || '')) return;
    pay(productKey, 'once', btn, show);
  }

  /* ---------- The English A1–A2 launch class (#/settings/plans/launch; api/_lib/launch.js) ----------
     The free first class (one click), then the class from Monday: the level pack (three classes a week) or the open class
     (Mondays, the same class), €10 off the first payment, reserved until at least 8 sign up. Times in the learner's zone. */
  var LN = null;
  var WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function myZone() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } }
  function when(d, o) { return new Intl.DateTimeFormat(A.locale, Object.assign({ timeZone: myZone() }, o)).format(d); }
  /* The room's first week of classes, as dates (UTC instants) */
  function firstWeek(r) {
    var TZ = window.AlimunTZ, idx = (r.days || []).map(function (d) { return WEEKDAY.indexOf(d); }).filter(function (i) { return i >= 0; });
    if (!TZ || !idx.length) return [];
    var from = new Date(Date.parse(r.starts_on + 'T00:00:00Z') - 86400000);
    return TZ.scheduleOccurrences(idx, r.time, r.timezone, from).slice(0, idx.length);
  }
  function daysText(list) {
    var names = list.map(function (d) { return when(d, { weekday: 'long' }); });
    try { return new Intl.ListFormat(A.locale, { type: 'conjunction' }).format(names); } catch (e) { return names.join(', '); }
  }
  function sampleLaunch() {
    var mon = new Date(); mon.setUTCDate(mon.getUTCDate() + ((8 - mon.getUTCDay()) % 7 || 7));
    var ymd = mon.toISOString().slice(0, 10), sat = new Date(Date.now() + 2 * 86400000); sat.setUTCHours(16, 0, 0, 0);
    return { offer: { code: 'launch-en-a1', endsAt: ymd + 'T04:00:00Z', active: true, eurOff: 1000, deal: { name: 'black-friday', endsAt: new Date(Date.now() + 3 * 86400000).toISOString(), rooms: ['r3'] } }, seats: 5, min: 8, mine: [],
      dealRooms: [{ id: 'r3', product_key: 'intensive_en', level: 'B1', starts_on: ymd, days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], time: '10:00', timezone: 'Europe/Dublin', state: 'published' }],
      rooms: [{ id: 'r1', product_key: 'level_en', starts_on: ymd, days: ['Monday', 'Tuesday', 'Thursday'], time: '19:00', timezone: 'Europe/Paris', seats: 3, state: 'published' },
        { id: 'r2', product_key: 'open_en', starts_on: ymd, days: ['Monday'], time: '19:00', timezone: 'Europe/Paris', seats: 2, state: 'published' }],
      intro: { session: 's1', at: sat.toISOString(), open: true, registered: false, registeredCount: 6 } };
  }
  /* Black Friday (launch_offer.deal, api/_lib/launch.js twoWeeksOff): half a first month, 2 of 12 weeks upfront */
  function bfOn() { var d = LN && LN.offer && LN.offer.deal; return !!(d && Date.parse(d.endsAt) > Date.now()); }
  function firstPrice(k, cadence) {
    var o = offer(k, cadence);
    if (!o) return null;
    if (bfOn()) {
      var cut = cadence === 'upfront' ? Math.round(o.price.amount * 2 / 12) : Math.round(o.price.amount / 2);
      return { price: o.price, first: { amount: Math.max(50, o.price.amount - cut), currency: o.price.currency }, bf: true };
    }
    var off = LN.offer && LN.offer.active ? LN.offer.eurOff : 0;
    var cur = String(o.price.currency || '').toLowerCase();
    return { price: o.price, first: off && cur === 'eur' ? { amount: Math.max(50, o.price.amount - off), currency: o.price.currency } : null };
  }
  function launchView() {
    var L = LN, html = '<a class="rd-back" href="#/settings/plans">' + A.icon('back') + '<span>' + esc(t('app_pp_title')) + '</span></a>';
    if (!L || !L.offer || !L.rooms || !L.rooms.length) return html + '<div class="card"><p class="t-body">' + esc(t('app_ln_ended')) + '</p></div>';
    var pack = L.rooms.filter(function (r) { return /^level_/.test(r.product_key); })[0], open = L.rooms.filter(function (r) { return /^open_/.test(r.product_key); })[0];
    var pw = pack ? firstWeek(pack) : [], ow = open ? firstWeek(open) : [];
    var start = pw[0] || ow[0];
    var deadline = new Date(Date.parse(L.offer.endsAt) - 6 * 3600000);
    var waiting = L.rooms.some(function (r) { return r.state === 'published'; });
    var ids = L.rooms.map(function (r) { return r.id; });
    var mine = (L.mine || []).filter(function (m) { return ids.indexOf(m.cohort_id) > -1; })[0];
    html += '<div class="view__head"><div><h1 class="t-h1">' + esc(t('app_ln_title')) + '</h1><p class="t-lead">' + esc(t('app_ln_lead')) + '</p></div></div><div class="grid rise">';
    /* The free first class */
    /* Black Friday, first on the page while it is on */
    if (bfOn()) {
      html += '<section class="card card--lime span-12" style="--i:0"><h2 class="t-h2">' + esc(t('app_bf_h')) + '</h2>' +
        '<p class="t-body" style="margin-top:8px"><b>' + esc(t('app_bf_deal')) + '</b></p>' +
        '<p class="t-body" style="margin-top:6px">' + esc(t('app_bf_p', { date: when(new Date(Date.parse(L.offer.deal.endsAt) - 60000), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }) })) + '</p></section>';
    }
    /* The free first class, while it is still to come */
    if (L.intro && L.intro.open) {
      var at = new Date(L.intro.at);
      html += '<section class="card card--lime span-12" style="--i:0"><h2 class="t-h2">' + esc(t('app_ln_free_h')) + '</h2>' +
        '<p class="t-body" style="margin-top:8px">' + esc(t('app_ln_free_p', { when: when(at, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) })) + '</p>' +
        (L.intro.registered ? '<p class="t-body" style="margin-top:8px"><b>' + esc(t('app_ln_free_done')) + '</b></p><div class="btn-row" style="margin-top:12px"><a class="btn btn--primary btn--sm" href="#/classes">' + esc(t('app_nav_classes')) + '</a></div>'
          : L.intro.open ? '<div class="btn-row" style="margin-top:12px"><button class="btn btn--primary" type="button" data-ln="free">' + esc(t('app_ln_free_btn')) + '</button></div>'
          : '<p class="t-body" style="margin-top:8px">' + esc(t('app_ln_free_over')) + '</p>') +
        '<p class="t-small st-msg pl-msg" data-plmsg="free" aria-live="polite"></p></section>';
    }
    /* The class is for A1 and A2: learners above see the free class and a line about a class at their level */
    var lv = String((P() && P().level) || '').slice(0, 2).toUpperCase();
    if (/^(B1|B2|C1|C2)$/.test(lv) && !mine) {
      var int = (L.dealRooms || []).filter(function (r) { return /^intensive_/.test(r.product_key); })[0];
      html += '<section class="card span-12" style="--i:1"><div class="card__row" style="flex-wrap:wrap"><p class="t-body" style="flex:1;min-width:240px">' + esc(t('app_ln_upper', { level: lv })) + '</p>' +
        (int && bfOn() ? '<a class="btn btn--primary" href="#/settings/plans/pick/' + esc(int.product_key) + '/month">' + esc(t('app_bf_go')) + '</a>' : '') + '</div></section>';
      if (!real()) html += '<p class="t-tiny span-12">' + esc(t('app_pl_sample')) + '</p>';
      return html + '</div>';
    }
    /* Then from Monday */
    html += '<section class="card span-12" style="--i:1"><h2 class="t-h2">' + esc(t('app_ln_class_h', { date: start ? when(start, { weekday: 'long', day: 'numeric', month: 'long' }) : '' })) + '</h2>' +
      '<p class="t-body" style="margin-top:8px">' + esc(t('app_ln_rule', { min: L.min, deadline: when(deadline, { weekday: 'long', day: 'numeric', month: 'long' }) })) + '</p>' +
      (waiting ? '<p class="t-body" style="margin-top:8px"><b>' + esc(t('app_ln_count', { n: Math.min(L.seats, L.min), min: L.min })) + '</b></p>' : '') +
      (mine ? '<p class="t-body" style="margin-top:8px"><b>' + esc(t('app_ln_have')) + '</b></p>' : '') + '</section>';
    var can = L.offer.active && !mine && waiting && D && D.prices;
    var priceLine = function (k, cadence) {
      var f = firstPrice(k, cadence);
      if (!f) return '';
      var off = L.offer.active ? (f.first ? t(f.bf ? (cadence === 'upfront' ? 'app_bf_first_up' : 'app_bf_first') : (cadence === 'upfront' ? 'app_ln_first_up' : 'app_ln_first'), { first: money(f.first), price: money(f.price) }) : money(f.price) + (cadence === 'month' ? ' / ' + t('app_ln_month') : '') + '. ' + t('app_ln_off')) : money(f.price);
      return '<p class="t-body" style="margin-top:6px"><b>' + esc(off) + '</b></p>';
    };
    if (pack) {
      html += '<section class="card span-6" style="--i:2"><h2 class="t-h2">' + esc(t('app_ln_pack_h')) + '</h2><p class="t-body" style="margin-top:8px">' +
        esc(t('app_ln_pack_p', { days: daysText(pw), time: pw[0] ? when(pw[0], { hour: '2-digit', minute: '2-digit' }) : pack.time })) + '</p>' +
        priceLine(pack.product_key, 'month') + priceLine(pack.product_key, 'upfront') +
        (can ? '<div class="btn-row" style="margin-top:12px"><button class="btn btn--primary btn--sm" type="button" data-ln="buy" data-k="' + esc(pack.product_key) + '" data-c="month" data-r="' + esc(pack.id) + '">' + esc(t('app_ln_btn_month')) + '</button>' +
          (offer(pack.product_key, 'upfront') ? '<button class="btn btn--ghost btn--sm" type="button" data-ln="buy" data-k="' + esc(pack.product_key) + '" data-c="upfront" data-r="' + esc(pack.id) + '">' + esc(t('app_ln_btn_up')) + '</button>' : '') + '</div>' : '') + '</section>';
    }
    if (open) {
      html += '<section class="card span-6" style="--i:3"><h2 class="t-h2">' + esc(t('app_ln_open_h')) + '</h2><p class="t-body" style="margin-top:8px">' +
        esc(t('app_ln_open_p', { day: daysText(ow), time: ow[0] ? when(ow[0], { hour: '2-digit', minute: '2-digit' }) : open.time })) + '</p>' +
        priceLine(open.product_key, 'month') +
        (can ? '<div class="btn-row" style="margin-top:12px"><button class="btn btn--primary btn--sm" type="button" data-ln="buy" data-k="' + esc(open.product_key) + '" data-c="month" data-r="' + esc(open.id) + '">' + esc(t('app_ln_btn_month')) + '</button></div>' : '') + '</section>';
    }
    html += '<p class="t-small st-msg pl-msg span-12" data-plmsg="choose" aria-live="polite"></p>';
    if (!L.offer.active) html += '<p class="t-body span-12">' + esc(t('app_ln_ended')) + '</p>';
    if (!real()) html += '<p class="t-tiny span-12">' + esc(t('app_pl_sample')) + '</p>';
    return html + '</div>';
  }
  function launchFree(b) {
    if (!real()) { say('free', 'app_pl_sample'); return; }
    b.disabled = true;
    window.AlimunData.launchRegister().then(function () {
      LN.intro.registered = true; root.innerHTML = launchView();
    }, function (e) {
      /* Already in a class: one place at a time (api/_lib/launch.js), so trying again would not help */
      if (e && e.body && e.body.error === 'in_class') { b.remove(); say('free', 'app_ln_free_in_class', false); return; }
      b.disabled = false; say('free', navigator.onLine === false ? 'app_off_needs_p' : 'app_ln_free_err', true); console.warn('[Alimun] Free class', e && e.message);
    });
  }
  function launchBuy(b) {
    if (!real()) { say('choose', 'app_pl_sample'); return; }
    var k = b.getAttribute('data-k'), c = b.getAttribute('data-c'), r = b.getAttribute('data-r');
    if (!window.AlimunPay && window.AlimunLazy) {
      b.disabled = true;
      window.AlimunLazy.need('pay').then(function () { b.disabled = false; if (window.AlimunPay) launchBuy(b); else say('choose', 'app_pl_err', true); }, function () { b.disabled = false; say('choose', 'app_pl_err', true); });
      return;
    }
    if (!window.AlimunPay) { say('choose', 'app_pl_err', true); return; }
    b.disabled = true;
    window.AlimunPay.open(A, { productKey: k, cadence: c, cohortId: r, offer: LN.offer.code }, { title: t(/^open_/.test(k) ? 'app_ln_open_h' : 'app_ln_pack_h'), sub: t('app_ln_title'), photo: PHOTO.group })
      .then(function () { b.disabled = false; }, function (e) { b.disabled = false; say('choose', 'app_pl_err', true); console.warn('[Alimun] Checkout', e && e.message); });
  }

  function bind() {
    if (root.__plans) return;
    root.__plans = true;
    root.addEventListener('click', function (e) {
      var ln = e.target.closest('[data-ln]');
      if (ln && !ln.disabled) { if (ln.getAttribute('data-ln') === 'free') launchFree(ln); else launchBuy(ln); return; }
      var b = e.target.closest('[data-pl]');
      if (!b || b.disabled) return;
      var a = b.getAttribute('data-pl');
      if (a === 'choose') choose(b.getAttribute('data-k'), b.getAttribute('data-c'), b);
      else if (a === 'pick') picked(b);
      else if (a === 'assign') assign(b);
      else if (a === 'notify') notify(b);
      else if (a === 'portal') portal(b);
    });
  }
  function mount(view_, parts, helpers) {
    A = helpers; root = view_;
    bind();
    if (parts[1] === 'launch') {
      var get = real() ? window.AlimunData.launchInfo() : Promise.resolve(sampleLaunch());
      return Promise.all([get.then(function (l) { LN = l; }, function (e) { console.warn('[Alimun] Launch class', e && e.message); LN = null; }), display()])
        .then(function () { return { html: launchView(), title: t('app_ln_title') }; });
    }
    if (parts[1] === 'pick' && picks(parts[2] || '') && /^(month|upfront|once)$/.test(parts[3] || '')) {
      var k = parts[2], c = parts[3];
      ME = null;
      var me = real() && plannable(k) ? window.AlimunData.roomMe(k).then(function (m) { ME = m; }, function (e) { console.warn('[Alimun] Room standing', e && e.message); }) : null;
      return Promise.all([window.AlimunData.roomsFor(k).then(function (r) { PICK = r; }, function () { PICK = { items: [] }; }), me])
        .then(function () { return { html: pickView(k, c), title: nameOf(k) }; });
    }
    return display().then(function () { return { html: view(), title: t('app_pp_title') }; });
  }
  window.AlimunPlans = { mount: mount, tutorPacks: tutorPacks, buyTutor: buyTutor };
})();
