/* The cookieless visit counter (owner, 17 Dec 2026; api/_lib/visits.js).
 * When someone arrives on alimun.com from outside the site (a link elsewhere, a search, an AI answer, a typed
 * address), it sends one beacon with the referring site, the link tags (utm_source, utm_medium, utm_campaign) and the
 * landing page. Moving between pages, reloading and going back are not counted. Nothing is stored in the browser and
 * nothing identifies the visitor: the server only adds 1 to a daily count.
 * The owner's own visits: open alimun.com/?count=off once on each of your devices (and ?count=on to undo). */
(function () {
  if (window.__alimunVisit) return;
  window.__alimunVisit = true;
  try {
    var q = new URLSearchParams(location.search);
    var sw = q.get('count');
    if (sw === 'off') localStorage.setItem('alimun-no-count', '1');
    if (sw === 'on') localStorage.removeItem('alimun-no-count');
    if (localStorage.getItem('alimun-no-count') === '1') return;
  } catch (e) { /* storage blocked: count as usual */ }
  if (navigator.webdriver) return;
  try {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    if (nav && (nav.type === 'reload' || nav.type === 'back_forward')) return;
  } catch (e) { /* older browser */ }
  var ref = '';
  try {
    if (document.referrer) {
      var h = new URL(document.referrer).hostname;
      if (/(^|\.)alimun\.com$/i.test(h) || h === location.hostname) return; // a page of the site: not an arrival
      ref = h;
    }
  } catch (e) { /* bad referrer */ }
  var p = new URLSearchParams(location.search);
  var body = JSON.stringify({ ref: ref, utm_source: p.get('utm_source') || '', utm_medium: p.get('utm_medium') || '',
    utm_campaign: p.get('utm_campaign') || '', path: location.pathname });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/ops?action=visit', body)) return;
  } catch (e) { /* fall back */ }
  try { fetch('/api/ops?action=visit', { method: 'POST', body: body, keepalive: true, credentials: 'omit' }); } catch (e) { /* not counted */ }
})();
