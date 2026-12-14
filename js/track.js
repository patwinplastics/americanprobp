/*
 * American Pro click analytics.
 * Cookie free, no personal data. Sends pageviews and Samples / Quote clicks
 * to a Supabase table (public.site_events) that only accepts inserts.
 * Honors Do Not Track and Global Privacy Control.
 * Mark any element with data-track="samples" or data-track="quote" to count it explicitly;
 * links and buttons whose text or href clearly point at samples or a quote are matched automatically.
 */
(function () {
  'use strict';
  var ENDPOINT = 'https://zegdudqdcwxoxjeqqoqq.supabase.co/rest/v1/site_events';
  var KEY = 'sb_publishable_CxPS1RYukoZwQPeLIxooxQ_GPl_NB01';

  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;

  var sid = null;
  try {
    sid = sessionStorage.getItem('ap_sid');
    if (!sid) {
      var a = new Uint8Array(8);
      (window.crypto || window.msCrypto).getRandomValues(a);
      sid = Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      sessionStorage.setItem('ap_sid', sid);
    }
  } catch (e) { sid = null; }

  function clip(s, n) { return s ? String(s).replace(/\s+/g, ' ').trim().slice(0, n) : null; }

  function refPath() {
    try {
      if (!document.referrer) return null;
      var u = new URL(document.referrer);
      return clip(u.origin + u.pathname, 200);
    } catch (e) { return null; }
  }

  function send(event, label) {
    try {
      fetch(ENDPOINT, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          'apikey': KEY,
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify({
          event: event,
          path: clip(location.pathname, 200),
          label: clip(label, 120),
          referrer: event === 'pageview' ? refPath() : null,
          session_id: sid
        })
      }).catch(function () {});
    } catch (e) { /* analytics must never break the page */ }
  }

  function classify(el) {
    var t = (el.getAttribute('data-track') || '').toLowerCase();
    if (t === 'samples' || t === 'quote') return t;
    var href = (el.getAttribute('href') || '').toLowerCase();
    var text = ((el.getAttribute('aria-label') || '') + ' ' + (el.textContent || '')).toLowerCase();
    if (/#samples\b|inquiry=samples/.test(href) || /\bsamples?\b/.test(text)) return 'samples';
    if (/\bquote\b/.test(text) || /[?&]quote\b|#quote\b/.test(href)) return 'quote';
    return null;
  }

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('a, button, [data-track]') : null;
    if (!el) return;
    var kind = classify(el);
    if (kind) send('click_' + kind, el.getAttribute('data-track-label') || el.textContent || el.getAttribute('aria-label'));
  }, true);

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.tagName !== 'FORM') return;
    var kind = 'other';
    if (/contact/i.test(location.pathname)) kind = 'quote';
    else if (f.hasAttribute('data-formspree') || /formspree/i.test(f.getAttribute('action') || '')) kind = 'samples';
    send('form_submit_' + kind, f.id || f.getAttribute('data-track-label') || 'form');
  }, true);

  send('pageview', document.title);
})();
