/*
 * If the TCO calculator stored an opt-in summary in sessionStorage,
 * paste it into the quote message and offer a way to remove it.
 * The summary is never read from the URL.
 */
(function () {
  'use strict';
  var KEY = 'ap_tco_summary_v1';
  var START = '[Comparison summary from the American Pro US vs. Import TCO Calculator]';
  var END = '[End comparison summary]';
  var summary = '';
  try { summary = sessionStorage.getItem(KEY) || ''; } catch (err) { summary = ''; }
  if (!summary || summary.indexOf(START) === -1) return;
  var field = document.getElementById('message');
  if (!field) return;
  var current = field.value || '';
  if (current.indexOf(START) === -1) {
    field.value = current.trim() ? current.replace(/\s+$/, '') + '\n\n' + summary : summary;
  }
  var banner = document.createElement('div');
  banner.className = 'tco-attach-banner';
  banner.setAttribute('role', 'status');
  banner.innerHTML = '<p>Comparison summary attached from calculator.</p><button type="button" class="btn btn--ghost" id="tco-remove-summary">Remove Summary</button>';
  field.parentNode.insertBefore(banner, field);
  document.getElementById('tco-remove-summary').addEventListener('click', function () {
    var text = field.value || '';
    var start = text.indexOf(START);
    var end = text.indexOf(END);
    if (start !== -1 && end !== -1 && end >= start) {
      text = (text.slice(0, start) + text.slice(end + END.length)).replace(/^\s+|\s+$/g, '').replace(/\n{3,}/g, '\n\n');
    } else {
      text = '';
    }
    field.value = text;
    try { sessionStorage.removeItem(KEY); } catch (err) { /* ignore */ }
    banner.remove();
  });
})();
