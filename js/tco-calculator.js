/*
 * Browser controller for the US vs. Import TCO calculator.
 * Reads and writes the form only. Math lives in tco-engine.js.
 * Prices, volumes, and totals are never sent to analytics or put in the URL.
 */
(function () {
  'use strict';

  var engine = window.AmericanProTco;
  if (!engine) return;

  var STORAGE_KEY = 'ap_tco_case_v2';
  var SUMMARY_KEY = 'ap_tco_summary_v1';
  var silent = 0;
  var lastResult = null;
  var dirty = {
    duty: false,
    shipmentsImport: false,
    shipmentsUs: false,
    ocean: false,
    inlandImport: false,
    inlandUs: false
  };

  var RISK_KEYS = ['tariff', 'lead', 'quality', 'fill', 'currency'];

  function $(id) { return document.getElementById(id); }

  function track(action) {
    try { engine.trackPayload(action); } catch (err) { /* blocked payload stays local */ }
  }

  function fillSelect(id, items, getValue, getLabel) {
    var select = $(id);
    select.innerHTML = items.map(function (item) {
      return '<option value="' + getValue(item) + '">' + getLabel(item) + '</option>';
    }).join('');
  }

  function initChoices() {
    fillSelect('tco-product', Object.keys(engine.PRODUCT_PRESETS), function (key) { return key; }, function (key) {
      return engine.PRODUCT_PRESETS[key].label;
    });
    fillSelect('tco-hts', engine.HTS_PRESETS, function (item) { return item.id; }, function (item) {
      return item.id === 'other' ? item.name : item.id + ' - ' + item.name;
    });
    fillSelect('tco-origin', engine.ORIGINS, function (item) { return item.id; }, function (item) { return item.name; });
    fillSelect('tco-region', engine.REGIONS, function (item) { return item.id; }, function (item) { return item.name; });
    fillSelect('tco-container', Object.keys(engine.CONTAINERS), function (key) { return key; }, function (key) {
      return engine.CONTAINERS[key].label;
    });
    RISK_KEYS.forEach(function (key) {
      ['import', 'us'].forEach(function (side) {
        var select = $('tco-risk-' + side + '-' + key);
        if (!select) return;
        select.innerHTML = '<option value="">Automatic</option><option>Low</option><option>Medium</option><option>High</option>';
      });
    });
  }

  function checkedVolume() {
    var picked = document.querySelector('input[name="tco-volume"]:checked');
    return picked ? picked.value : 'lf';
  }

  function fieldNumber(id) {
    return $(id).value;
  }

  function readRisk(side) {
    var out = {};
    RISK_KEYS.forEach(function (key) {
      var value = $('tco-risk-' + side + '-' + key).value;
      if (value === 'Low' || value === 'Medium' || value === 'High') out[key] = value;
    });
    return out;
  }

  function blankMeansAuto(id, flag) {
    if (!dirty[flag] || $(id).value.trim() === '') return null;
    return $(id).value;
  }

  function readInputs() {
    return {
      scenarioTitle: $('tco-title').value,
      productLine: $('tco-product').value,
      htsId: $('tco-hts').value,
      manualBaseDutyPct: fieldNumber('tco-base'),
      origin: $('tco-origin').value,
      manualExtraDutyPct: fieldNumber('tco-extra'),
      dutyOverridePct: blankMeansAuto('tco-duty', 'duty'),
      region: $('tco-region').value,
      volumeMode: checkedVolume(),
      annualVolume: fieldNumber('tco-volume-amount'),
      pieceLengthFt: $('tco-length').value,
      weightPerFootLb: fieldNumber('tco-weight'),
      importPricePerLf: fieldNumber('tco-import-price'),
      usPricePerLf: fieldNumber('tco-us-price'),
      toolingCost: fieldNumber('tco-tooling'),
      toolingYears: fieldNumber('tco-tool-years'),
      toolingSide: $('tco-tool-side').value,
      onetimeYears: fieldNumber('tco-onetime-years'),
      packagingPerLfImport: fieldNumber('tco-pack-import'),
      packagingPerLfUs: fieldNumber('tco-pack-us'),
      quoteTerms: $('tco-terms').value,
      containerMode: $('tco-container').value,
      shipmentsPerYearImport: blankMeansAuto('tco-ship-import', 'shipmentsImport'),
      shipmentsPerYearUs: blankMeansAuto('tco-ship-us', 'shipmentsUs'),
      oceanFreightPerContainer: blankMeansAuto('tco-ocean', 'ocean'),
      inlandPerLbImport: blankMeansAuto('tco-inland-import', 'inlandImport'),
      inlandPerLbUs: blankMeansAuto('tco-inland-us', 'inlandUs'),
      inlandMinImport: fieldNumber('tco-inland-min-import'),
      inlandMinUs: fieldNumber('tco-inland-min-us'),
      lclMinimum: fieldNumber('tco-lcl-min'),
      brokeragePerShipment: fieldNumber('tco-brokerage'),
      entryPerShipment: fieldNumber('tco-entry'),
      insurancePctImport: fieldNumber('tco-ins-import'),
      insurancePctUs: fieldNumber('tco-ins-us'),
      mpfRatePct: fieldNumber('tco-mpf-rate'),
      mpfMin: fieldNumber('tco-mpf-min'),
      mpfMax: fieldNumber('tco-mpf-max'),
      hmfRatePct: fieldNumber('tco-hmf-rate'),
      capitalPct: fieldNumber('tco-capital'),
      importCashDays: fieldNumber('tco-cash-import'),
      usCashDays: fieldNumber('tco-cash-us'),
      carryingPct: fieldNumber('tco-carry'),
      importLeadDays: fieldNumber('tco-lead-import'),
      usLeadDays: fieldNumber('tco-lead-us'),
      supplierTravelImport: fieldNumber('tco-travel-import'),
      supplierTravelUs: fieldNumber('tco-travel-us'),
      otherOnetimeImport: fieldNumber('tco-other-import'),
      otherOnetimeUs: fieldNumber('tco-other-us'),
      smallDamagePctImport: fieldNumber('tco-small-damage-import'),
      smallPurchasingPctImport: fieldNumber('tco-small-buy-import'),
      smallFillPctImport: fieldNumber('tco-small-fill-import'),
      smallDamagePctUs: fieldNumber('tco-small-damage-us'),
      smallPurchasingPctUs: fieldNumber('tco-small-buy-us'),
      smallFillPctUs: fieldNumber('tco-small-fill-us'),
      riskImport: readRisk('import'),
      riskUs: readRisk('us')
    };
  }

  function setValue(id, value) {
    var el = $(id);
    if (!el || document.activeElement === el) return;
    silent += 1;
    el.value = value === null || value === undefined ? '' : value;
    silent -= 1;
  }

  function applyInputs(input) {
    setValue('tco-title', input.scenarioTitle);
    setValue('tco-product', input.productLine);
    setValue('tco-hts', input.htsId);
    setValue('tco-base', input.manualBaseDutyPct);
    setValue('tco-origin', input.origin);
    setValue('tco-extra', input.manualExtraDutyPct);
    setValue('tco-region', input.region);
    setValue('tco-volume-amount', input.annualVolume);
    setValue('tco-length', input.pieceLengthFt);
    setValue('tco-weight', input.weightPerFootLb);
    setValue('tco-import-price', input.importPricePerLf);
    setValue('tco-us-price', input.usPricePerLf);
    setValue('tco-tooling', input.toolingCost ? input.toolingCost : '');
    setValue('tco-tool-years', input.toolingYears);
    setValue('tco-tool-side', input.toolingSide);
    setValue('tco-onetime-years', input.onetimeYears);
    setValue('tco-pack-import', input.packagingPerLfImport);
    setValue('tco-pack-us', input.packagingPerLfUs);
    setValue('tco-terms', input.quoteTerms);
    setValue('tco-container', input.containerMode);
    setValue('tco-inland-min-import', input.inlandMinImport);
    setValue('tco-inland-min-us', input.inlandMinUs);
    setValue('tco-lcl-min', input.lclMinimum);
    setValue('tco-brokerage', input.brokeragePerShipment);
    setValue('tco-entry', input.entryPerShipment);
    setValue('tco-ins-import', input.insurancePctImport);
    setValue('tco-ins-us', input.insurancePctUs);
    setValue('tco-mpf-rate', input.mpfRatePct);
    setValue('tco-mpf-min', input.mpfMin);
    setValue('tco-mpf-max', input.mpfMax);
    setValue('tco-hmf-rate', input.hmfRatePct);
    setValue('tco-capital', input.capitalPct);
    setValue('tco-cash-import', input.importCashDays);
    setValue('tco-cash-us', input.usCashDays);
    setValue('tco-carry', input.carryingPct);
    setValue('tco-lead-import', input.importLeadDays);
    setValue('tco-lead-us', input.usLeadDays);
    setValue('tco-travel-import', input.supplierTravelImport);
    setValue('tco-travel-us', input.supplierTravelUs);
    setValue('tco-other-import', input.otherOnetimeImport);
    setValue('tco-other-us', input.otherOnetimeUs);
    setValue('tco-small-damage-import', input.smallDamagePctImport);
    setValue('tco-small-buy-import', input.smallPurchasingPctImport);
    setValue('tco-small-fill-import', input.smallFillPctImport);
    setValue('tco-small-damage-us', input.smallDamagePctUs);
    setValue('tco-small-buy-us', input.smallPurchasingPctUs);
    setValue('tco-small-fill-us', input.smallFillPctUs);
    var volume = document.querySelector('input[name="tco-volume"][value="' + input.volumeMode + '"]');
    if (volume) volume.checked = true;
    if (dirty.duty) setValue('tco-duty', input.dutyOverridePct);
    if (dirty.shipmentsImport) setValue('tco-ship-import', input.shipmentsPerYearImport);
    if (dirty.shipmentsUs) setValue('tco-ship-us', input.shipmentsPerYearUs);
    if (dirty.ocean) setValue('tco-ocean', input.oceanFreightPerContainer);
    if (dirty.inlandImport) setValue('tco-inland-import', input.inlandPerLbImport);
    if (dirty.inlandUs) setValue('tco-inland-us', input.inlandPerLbUs);
    RISK_KEYS.forEach(function (key) {
      setValue('tco-risk-import-' + key, (input.riskImport && input.riskImport[key]) || '');
      setValue('tco-risk-us-' + key, (input.riskUs && input.riskUs[key]) || '');
    });
    render();
  }

  function unitMoney(n) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '';
    var sign = n < 0 ? '-$' : '$';
    return sign + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  }

  function esc(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function pill(text, automatic) {
    return '<span class="tco-pill' + (automatic ? ' is-auto' : '') + '">' + esc(text) + '</span>';
  }

  function openRowIds() {
    var ids = [];
    document.querySelectorAll('#tco-table details[open][data-row]').forEach(function (el) {
      ids.push(el.getAttribute('data-row'));
    });
    return ids;
  }

  function syncVisibility() {
    $('tco-base-wrap').hidden = $('tco-hts').value !== 'other';
    $('tco-extra-wrap').hidden = $('tco-origin').value !== 'other';
    $('tco-piece-wrap').hidden = checkedVolume() !== 'pieces';
    $('tco-lcl-wrap').hidden = $('tco-container').value !== 'lcl';
  }

  function syncBadges(result) {
    $('tco-duty-badge').innerHTML = pill(result.tariff.overridden ? 'Override' : 'Table Rate', !result.tariff.overridden);
    $('tco-ship-import-badge').innerHTML = pill(result.logistics.importShipmentsAutomatic ? 'Automatic' : 'Edited', result.logistics.importShipmentsAutomatic);
    $('tco-ship-us-badge').innerHTML = pill(result.logistics.usShipmentsAutomatic ? 'Automatic' : 'Edited', result.logistics.usShipmentsAutomatic);
    $('tco-ocean-badge').innerHTML = pill(result.logistics.oceanSource === 'table' ? 'Planning Estimate' : 'Edited', result.logistics.oceanSource === 'table');
    $('tco-inland-import-badge').innerHTML = pill(result.logistics.inlandImportSource === 'table' ? 'Planning Estimate' : 'Edited', result.logistics.inlandImportSource === 'table');
    $('tco-inland-us-badge').innerHTML = pill(result.logistics.inlandUsSource === 'table' ? 'Planning Estimate' : 'Edited', result.logistics.inlandUsSource === 'table');
    if (!dirty.duty) setValue('tco-duty', result.tariff.appliedPct);
    if (!dirty.shipmentsImport) setValue('tco-ship-import', result.logistics.importShipments);
    if (!dirty.shipmentsUs) setValue('tco-ship-us', result.logistics.usShipments);
    if (!dirty.ocean) setValue('tco-ocean', result.logistics.oceanPerShipment);
    if (!dirty.inlandImport) setValue('tco-inland-import', result.logistics.inlandImportPerLb);
    if (!dirty.inlandUs) setValue('tco-inland-us', result.logistics.inlandUsPerLb);
  }

  function mexicoCopy(result) {
    var box = $('tco-mexico');
    if (!result.tariff.showMexicoChoice) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    var applied = result.tariff.mexicoUnsure
      ? 'Mexico (Not Sure) uses the conservative non-USMCA rate of ' + result.tariff.nonUsmcaPct.toFixed(1) + '% until you override Total Duty %.'
      : 'The selected Mexico duty treatment is applied. USMCA qualifying is ' + result.tariff.usmcaPct.toFixed(1) + '%. Non-USMCA is ' + result.tariff.nonUsmcaPct.toFixed(1) + '%.';
    $('tco-mexico-copy').textContent = 'USMCA qualifying is 0%. Non-USMCA for this HTS is ' + result.tariff.nonUsmcaPct.toFixed(1) + '%. ' + applied + ' USMCA preference must be claimed by the importer of record. This sheet does not assume the claim.';
  }

  function bar(label, total, max, landed, cash, small) {
    var width = max > 0 ? Math.max(0, Math.min(100, (total / max) * 100)) : 0;
    var base = total > 0 ? total : 1;
    return '<div class="tco-bar-row"><div class="tco-bar-name">' + esc(label) + '</div>' +
      '<div class="tco-bar-track" role="img" aria-label="' + esc(label) + ' ' + esc(engine.money(total)) + '">' +
      '<div class="tco-bar" style="width:' + width + '%">' +
      '<i class="is-landed" style="width:' + ((landed / base) * 100) + '%"></i>' +
      '<i class="is-cash" style="width:' + ((cash / base) * 100) + '%"></i>' +
      '<i class="is-small" style="width:' + ((small / base) * 100) + '%"></i>' +
      '</div></div><div class="tco-bar-total">' + esc(engine.money(total)) + '</div></div>';
  }

  function annualOf(result, id, side) {
    var found = result.rows.filter(function (item) { return item.id === id; })[0];
    return found ? found[side].annual : 0;
  }

  function formulaBlock(item, reopen) {
    var open = reopen.indexOf(item.id) !== -1 ? ' open' : '';
    return '<details class="tco-formula" data-row="' + item.id + '"' + open + '>' +
      '<summary>Show Formula</summary>' +
      '<p><strong>Import.</strong> ' + esc(item.import.formula) + '</p>' +
      '<p><strong>American Pro.</strong> ' + esc(item.us.formula) + '</p>' +
      '</details>';
  }

  function cells(item, pieces) {
    if (item.kind === 'rating') {
      var span = pieces ? 3 : 2;
      return '<td class="tco-rating" colspan="' + span + '">' + esc(item.import.rating) + '</td>' +
        '<td class="tco-rating" colspan="' + span + '">' + esc(item.us.rating) + '</td>';
    }
    var html = '<td>' + unitMoney(item.import.perLf) + '</td>';
    if (pieces) html += '<td>' + (item.import.perPiece === null ? '' : unitMoney(item.import.perPiece)) + '</td>';
    html += '<td>' + engine.money(item.import.annual) + '</td>';
    html += '<td>' + unitMoney(item.us.perLf) + '</td>';
    if (pieces) html += '<td>' + (item.us.perPiece === null ? '' : unitMoney(item.us.perPiece)) + '</td>';
    html += '<td>' + engine.money(item.us.annual) + '</td>';
    return html;
  }

  function renderSheet(result, reopen) {
    var pieces = result.volume.mode === 'pieces';
    var span = pieces ? 3 : 2;
    var max = Math.max(result.importTco, result.usTco, 0);
    var verdictClass = 'tco-verdict';
    var verdictTitle = 'The Two Cases Match';
    var verdictBody = 'On this preliminary sheet the annual totals are within a dollar.';
    if (result.savingsAnnual >= 0.5) {
      verdictClass += ' is-us';
      verdictTitle = 'American Pro Is Lower';
      verdictBody = 'American Pro is lower on this preliminary sheet by ' + engine.money(result.savingsAnnual) + ' per year (' + unitMoney(result.savingsPerLf) + ' per linear foot).';
    } else if (result.savingsAnnual <= -0.5) {
      verdictClass += ' is-import';
      verdictTitle = 'Import Is Lower on This Sheet';
      verdictBody = 'The import case is lower on this preliminary sheet by ' + engine.money(Math.abs(result.savingsAnnual)) + ' per year (' + unitMoney(Math.abs(result.savingsPerLf)) + ' per linear foot). Lead time, risk, and line fill stay visible below and are not all in the dollar total.';
    }
    var head = '<div class="tco-sheet-head"><span class="tco-pill">Preliminary Cost Sheet</span>' +
      '<h2 id="tco-scenario">' + esc(result.input.scenarioTitle) + '</h2>' +
      '<p class="tco-help">Import versus American Pro from Linden, NJ. ' +
      (pieces
        ? result.volume.annualPieces.toLocaleString('en-US') + ' pieces at ' + result.volume.pieceLengthFt + ' ft, ' + result.volume.annualLf.toLocaleString('en-US') + ' linear feet.'
        : result.volume.annualLf.toLocaleString('en-US') + ' linear feet.') +
      ' Weight ' + result.volume.annualWeightLb.toLocaleString('en-US') + ' lb. Gateway: ' + esc(result.logistics.gateway) + '.</p></div>';
    var bars = '<div class="tco-bars">' +
      bar('Import', result.importTco, max, annualOf(result, 'landed', 'import'), annualOf(result, 'cash', 'import'), annualOf(result, 'smallBundle', 'import')) +
      bar('American Pro', result.usTco, max, annualOf(result, 'landed', 'us'), annualOf(result, 'cash', 'us'), annualOf(result, 'smallBundle', 'us')) +
      '</div><div class="tco-legend"><span><i class="tco-swatch is-landed"></i> Landed Cost</span><span><i class="tco-swatch is-cash"></i> Cash, Inventory, One Time</span><span><i class="tco-swatch is-small"></i> Small Factors</span></div>';
    var verdict = '<div class="' + verdictClass + '"><h3>' + verdictTitle + '</h3><p>' + esc(verdictBody) + '</p></div>';
    var warn = result.logistics.moqWarning ? '<div class="tco-warn"><strong>Container Minimum.</strong> ' + esc(result.logistics.moqMessage) + '</div>' : '';
    var pieceHead = pieces ? '<th>Per Piece</th>' : '';
    var table = '<div class="tco-table-wrap"><table class="tco-table"><thead><tr><th rowspan="2" scope="col">Line</th><th colspan="' + span + '" scope="colgroup">Import</th><th colspan="' + span + '" scope="colgroup">American Pro</th></tr><tr><th>Per Linear Foot</th>' + pieceHead + '<th>Annual Total</th><th>Per Linear Foot</th>' + pieceHead + '<th>Annual Total</th></tr></thead><tbody>';
    var groups = {
      a: 'A. Cost of Goods, Landed',
      b: 'B. Cash, Inventory and One-Time',
      c: 'C. Risk (Low / Medium / High, not in the dollar total)',
      d: 'D. Small Factors',
      t: 'True Total Cost of Ownership'
    };
    var seen = {};
    result.rows.forEach(function (item) {
      if (!seen[item.group]) {
        seen[item.group] = true;
        table += '<tr class="tco-group"><td colspan="' + (1 + span * 2) + '">' + groups[item.group] + '</td></tr>';
      }
      var klass = item.kind === 'subtotal' ? 'tco-subtotal' : (item.kind === 'total' ? 'tco-total' : '');
      table += '<tr class="' + klass + '"><th scope="row">' + esc(item.label) + formulaBlock(item, reopen) + '</th>' + cells(item, pieces) + '</tr>';
    });
    table += '</tbody></table></div>';
    $('tco-summary').innerHTML = head + bars + verdict + warn;
    $('tco-table').innerHTML = table;
  }

  function quotesReady() {
    return !!(lastResult && lastResult.ok && !lastResult.needsQuotes && lastResult.rows);
  }

  function syncActions() {
    var ready = quotesReady();
    $('tco-print').disabled = !ready;
    $('tco-save').disabled = !ready;
    $('tco-attach').disabled = !ready;
    if (!ready) $('tco-attach').checked = false;
    var label = $('tco-attach-label');
    if (label) label.classList.toggle('is-disabled', !ready);
    var note = $('tco-export-note');
    if (note) note.hidden = ready;
    var attachNote = $('tco-attach-note');
    if (attachNote) attachNote.hidden = ready;
  }

  function renderEmpty(result) {
    var tariff = result.tariff;
    var layerText = tariff.layers.length
      ? tariff.layers.map(function (layer) {
        return layer.pct + '%' + (layer.code ? ' (' + layer.code + ')' : '');
      }).join(' + ')
      : 'no additional layer';
    var preview = '<div class="tco-tariff-preview"><p class="tco-kicker">Tariff Preview</p>' +
      '<p><strong>' + esc(tariff.htsId) + '</strong>. ' + esc(tariff.htsName) + '</p>' +
      '<p>Total duty ' + tariff.appliedPct.toFixed(1) + '% ' + (tariff.overridden ? '(override)' : '(table rate)') + '. Base ' + tariff.basePct.toFixed(1) + '% + ' + esc(layerText) + '.</p></div>';
    var message = '<div class="tco-empty"><h3>Enter Both Quotes</h3><p>Enter your import quote and your American Pro quote above to calculate your comparison.</p></div>';
    $('tco-summary').innerHTML = preview + message;
    $('tco-table').innerHTML = message;
  }

  function render() {
    syncVisibility();
    var reopen = openRowIds();
    var raw = readInputs();
    var priced = raw.importPricePerLf !== '' && raw.importPricePerLf !== null &&
      raw.usPricePerLf !== '' && raw.usPricePerLf !== null;
    if (!priced) {
      var preview = engine.calculate(Object.assign({}, raw, { importPricePerLf: 0, usPricePerLf: 0 }));
      if (!preview.ok) {
        lastResult = null;
        $('tco-summary').innerHTML = '<p class="tco-error">' + esc(preview.error) + '</p>';
        $('tco-table').innerHTML = '';
        syncActions();
        return;
      }
      syncBadges(preview);
      mexicoCopy(preview);
      renderEmpty(preview);
      lastResult = { ok: true, needsQuotes: true, tariff: preview.tariff };
      syncActions();
      persist();
      return;
    }
    var result = engine.calculate(raw);
    lastResult = result.ok && !result.needsQuotes ? result : null;
    if (!result.ok) {
      $('tco-summary').innerHTML = '<p class="tco-error">' + esc(result.error) + '</p>';
      $('tco-table').innerHTML = '';
      syncActions();
      return;
    }
    if (result.needsQuotes) {
      syncBadges(engine.calculate(Object.assign({}, raw, { importPricePerLf: 0, usPricePerLf: 0 })));
      mexicoCopy(result);
      renderEmpty(result);
      lastResult = result;
      syncActions();
      persist();
      return;
    }
    syncBadges(result);
    mexicoCopy(result);
    renderSheet(result, reopen);
    syncActions();
    persist();
  }

  function persist() {
    var remember = $('tco-remember').checked;
    try {
      if (!remember) {
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      var file = engine.serializeCase(readInputs());
      file.dirty = dirty;
      file.remember = true;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(file));
    } catch (err) { /* private mode can block storage */ }
  }

  function restore() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (err) { raw = null; }
    if (!raw) {
      applyInputs(engine.defaultInputs());
      return;
    }
    var parsed = engine.parseCase(raw);
    if (!parsed.ok) {
      applyInputs(engine.defaultInputs());
      return;
    }
    try {
      var data = JSON.parse(raw);
      if (data.dirty) dirty = Object.assign(dirty, data.dirty);
    } catch (err) { /* keep defaults */ }
    $('tco-resumed').hidden = false;
    applyInputs(parsed.inputs);
  }

  function clearDirty() {
    dirty.duty = false;
    dirty.shipmentsImport = false;
    dirty.shipmentsUs = false;
    dirty.ocean = false;
    dirty.inlandImport = false;
    dirty.inlandUs = false;
  }

  function bind() {
    $('tco-form').addEventListener('submit', function (event) { event.preventDefault(); });
    $('tco-form').addEventListener('input', function (event) {
      if (silent) return;
      if (event.target.id === 'tco-product') return;
      var name = event.target.id;
      if (name === 'tco-duty') dirty.duty = event.target.value.trim() !== '';
      if (name === 'tco-ship-import') dirty.shipmentsImport = event.target.value.trim() !== '';
      if (name === 'tco-ship-us') dirty.shipmentsUs = event.target.value.trim() !== '';
      if (name === 'tco-ocean') dirty.ocean = event.target.value.trim() !== '';
      if (name === 'tco-inland-import') dirty.inlandImport = event.target.value.trim() !== '';
      if (name === 'tco-inland-us') dirty.inlandUs = event.target.value.trim() !== '';
      render();
    });
    $('tco-form').addEventListener('change', function (event) {
      if (silent) return;
      if (event.target.id === 'tco-product') {
        applyInputs(engine.applyProductPreset(readInputs(), event.target.value));
        return;
      }
      render();
    });
    $('tco-duty-reset').addEventListener('click', function () { dirty.duty = false; render(); });
    $('tco-ship-import-reset').addEventListener('click', function () { dirty.shipmentsImport = false; render(); });
    $('tco-ship-us-reset').addEventListener('click', function () { dirty.shipmentsUs = false; render(); });
    $('tco-ocean-reset').addEventListener('click', function () { dirty.ocean = false; render(); });
    $('tco-inland-import-reset').addEventListener('click', function () { dirty.inlandImport = false; render(); });
    $('tco-inland-us-reset').addEventListener('click', function () { dirty.inlandUs = false; render(); });
    $('tco-reset').addEventListener('click', function () {
      track('reset');
      clearDirty();
      $('tco-remember').checked = true;
      $('tco-resumed').hidden = true;
      applyInputs(engine.defaultInputs());
    });
    $('tco-remember').addEventListener('change', function () {
      track(this.checked ? 'resume_on' : 'resume_off');
      if (!this.checked) $('tco-resumed').hidden = true;
      persist();
    });
    $('tco-clear-saved').addEventListener('click', function () {
      track('clear_saved');
      try { localStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
      $('tco-remember').checked = false;
      $('tco-resumed').hidden = true;
    });
    $('tco-print').addEventListener('click', function () {
      if (!quotesReady()) return;
      track('print');
      window.print();
    });
    $('tco-save').addEventListener('click', function () {
      if (!quotesReady()) return;
      track('save');
      var file = engine.serializeCase(readInputs());
      file.dirty = dirty;
      var blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
      var link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'american-pro-tco-case.json';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
    });
    $('tco-load').addEventListener('change', function () {
      var file = this.files && this.files[0];
      this.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var parsed = engine.parseCase(String(reader.result || ''));
        $('tco-load-status').textContent = parsed.ok ? 'Case file loaded in this browser.' : parsed.error;
        if (!parsed.ok) return;
        track('load');
        clearDirty();
        try {
          var data = JSON.parse(String(reader.result || ''));
          if (data.dirty) dirty = Object.assign(dirty, data.dirty);
        } catch (err) { /* parsed already failed above if JSON is bad */ }
        applyInputs(parsed.inputs);
      };
      reader.readAsText(file);
    });
    $('tco-quote-plain').addEventListener('click', function () {
      track('quote_plain');
      try { sessionStorage.removeItem(SUMMARY_KEY); } catch (err) { /* ignore */ }
    });
    var requestLink = $('tco-request-quote');
    if (requestLink) {
      requestLink.addEventListener('click', function () {
        track('quote_plain');
        try { sessionStorage.removeItem(SUMMARY_KEY); } catch (err) { /* ignore */ }
      });
    }
    $('tco-quote-go').addEventListener('click', function () {
      var attach = quotesReady() && $('tco-attach').checked && lastResult && !lastResult.needsQuotes;
      try {
        if (attach) {
          sessionStorage.setItem(SUMMARY_KEY, engine.buildSummary(lastResult));
          track('attach');
        } else {
          sessionStorage.removeItem(SUMMARY_KEY);
          track('quote_plain');
        }
      } catch (err) { /* ignore */ }
      window.location.href = './contact.html';
    });
  }

  initChoices();
  bind();
  restore();
})();
