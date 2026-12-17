const test = require('node:test');
const assert = require('node:assert/strict');
const tco = require('../js/tco-engine.js');

function quiet(overrides) {
  return Object.assign(tco.defaultInputs(), {
    annualVolume: 10000,
    volumeMode: 'lf',
    weightPerFootLb: 1,
    importPricePerLf: 1,
    usPricePerLf: 1.5,
    packagingPerLfImport: 0,
    packagingPerLfUs: 0,
    oceanFreightPerContainer: 0,
    inlandPerLbImport: 0,
    inlandPerLbUs: 0,
    inlandMinImport: 0,
    inlandMinUs: 0,
    lclMinimum: 0,
    brokeragePerShipment: 0,
    entryPerShipment: 0,
    insurancePctImport: 0,
    insurancePctUs: 0,
    mpfRatePct: 0,
    mpfMin: 0,
    mpfMax: 0,
    hmfRatePct: 0,
    capitalPct: 0,
    importCashDays: 0,
    usCashDays: 0,
    carryingPct: 0,
    supplierTravelImport: 0,
    supplierTravelUs: 0,
    otherOnetimeImport: 0,
    otherOnetimeUs: 0,
    toolingCost: 0,
    smallDamagePctImport: 0,
    smallPurchasingPctImport: 0,
    smallFillPctImport: 0,
    smallDamagePctUs: 0,
    smallPurchasingPctUs: 0,
    smallFillPctUs: 0
  }, overrides || {});
}

test('default HTS is the American Pro cellular PVC profile code', function () {
  const d = tco.defaultInputs();
  assert.equal(d.htsId, '3916.20.00.20');
  assert.equal(d.productLine, 'mouldings');
  assert.equal(d.origin, 'cn');
});

test('tariff totals match USITC HTS 2026 Revision 24 layers', function () {
  const cases = [
    ['3916.20.00.20', 'cn', 43.3],
    ['3916.20.00.91', 'cn', 43.3],
    ['3916.10.00.00', 'vn', 18.3],
    ['3916.90.50.00', 'th', 18.3],
    ['3916.20.00.20', 'in', 15.8],
    ['3916.90.10.00', 'cn', 44.0],
    ['3916.90.10.00', 'vn', 19.0],
    ['3916.90.10.00', 'th', 19.0],
    ['3916.90.10.00', 'in', 16.5],
    ['3916.90.10.00', 'mx-usmca', 0],
    ['3916.20.00.20', 'mx-usmca', 0],
    ['3916.20.00.20', 'mx-non', 15.8],
    ['3916.90.10.00', 'mx-non', 16.5],
    ['3916.20.00.20', 'mx-unsure', 15.8],
    ['3916.90.10.00', 'mx-unsure', 16.5]
  ];
  cases.forEach(function (item) {
    const rate = tco.tariffFor({ htsId: item[0], origin: item[1], manualBaseDutyPct: 5.8, manualExtraDutyPct: 0, dutyOverridePct: null });
    assert.equal(rate.appliedPct, item[2], item[0] + ' ' + item[1]);
    assert.equal(rate.overridden, false);
  });
});

test('Mexico Not Sure shows both rates and defaults to the conservative one', function () {
  const pvc = tco.tariffFor({ htsId: '3916.20.00.20', origin: 'mx-unsure', dutyOverridePct: null });
  assert.equal(pvc.usmcaPct, 0);
  assert.equal(pvc.nonUsmcaPct, 15.8);
  assert.equal(pvc.appliedPct, 15.8);
  assert.equal(pvc.showMexicoChoice, true);
  assert.equal(pvc.mexicoUnsure, true);
  const acrylic = tco.tariffFor({ htsId: '3916.90.10.00', origin: 'mx-unsure', dutyOverridePct: null });
  assert.equal(acrylic.nonUsmcaPct, 16.5);
  assert.equal(acrylic.appliedPct, 16.5);
});

test('China PVC layers are base 5.8 plus 25 and 12.5', function () {
  const rate = tco.tariffFor({ htsId: '3916.20.00.20', origin: 'cn', dutyOverridePct: null });
  assert.equal(rate.basePct, 5.8);
  assert.deepEqual(rate.layers.map(function (layer) { return layer.pct; }), [25, 12.5]);
  assert.equal(rate.layers[0].code, '9903.88.02');
  assert.equal(rate.layers[1].code, '9903.05.31');
});

test('duty override replaces the table and is flagged', function () {
  const rate = tco.tariffFor({ htsId: '3916.20.00.20', origin: 'cn', dutyOverridePct: 10 });
  assert.equal(rate.computedPct, 43.3);
  assert.equal(rate.appliedPct, 10);
  assert.equal(rate.overridden, true);
});

test('manual HTS base still stacks origin layers', function () {
  const rate = tco.tariffFor({ htsId: 'other', origin: 'cn', manualBaseDutyPct: 4, manualExtraDutyPct: 0, dutyOverridePct: null });
  assert.equal(rate.basePct, 4);
  assert.equal(rate.appliedPct, 41.5);
});

test('pieces mode converts length into linear feet', function () {
  const result = tco.calculate(quiet({
    volumeMode: 'pieces',
    annualVolume: 100,
    pieceLengthFt: 16,
    importPricePerLf: 2,
    dutyOverridePct: 0
  }));
  assert.equal(result.ok, true);
  assert.equal(result.volume.annualPieces, 100);
  assert.equal(result.volume.annualLf, 1600);
  assert.equal(result.volume.annualWeightLb, 1600);
  const quoted = result.rows.find(function (item) { return item.id === 'quoted'; });
  assert.equal(quoted.import.annual, 3200);
  assert.equal(quoted.import.perPiece, 32);
  assert.ok(quoted.import.formula.indexOf('Piece price') !== -1);
});

test('container shipments and MOQ warning', function () {
  assert.equal(tco.planImportShipments(40000, '40'), 2);
  assert.equal(tco.planImportShipments(10000, '40'), 1);
  assert.equal(tco.belowContainerMinimum(10000, '40'), true);
  assert.equal(tco.belowContainerMinimum(24000, '40'), false);
  assert.equal(tco.planImportShipments(10000, 'lcl'), 3);
  const heavy = tco.calculate(Object.assign(tco.defaultInputs(), {
    importPricePerLf: 1,
    usPricePerLf: 1,
    annualVolume: 40000,
    weightPerFootLb: 1,
    containerMode: '40',
    origin: 'cn',
    region: 'northeast',
    shipmentsPerYearImport: null,
    oceanFreightPerContainer: null
  }));
  assert.equal(heavy.logistics.importShipments, 2);
  assert.equal(heavy.logistics.oceanPerShipment, 3800);
  assert.equal(heavy.logistics.oceanAnnual, 7600);
  assert.equal(heavy.logistics.moqWarning, false);
  const light = tco.calculate(Object.assign(tco.defaultInputs(), {
    importPricePerLf: 1,
    usPricePerLf: 1,
    annualVolume: 10000,
    weightPerFootLb: 1,
    containerMode: '40',
    shipmentsPerYearImport: null
  }));
  assert.equal(light.logistics.moqWarning, true);
  assert.match(light.logistics.moqMessage, /24,000 lb/);
  assert.equal(light.logistics.oceanAnnual, 3800);
});

test('carrying cost uses half the lead time and half the replenishment cycle', function () {
  const days = tco.daysOfSupply(75, 4);
  assert.equal(days, 83.125);
  const cost = tco.carryingCost(100000, 25, 75, 4);
  assert.equal(cost, 5693.49);
  const result = tco.calculate(quiet({
    carryingPct: 25,
    importLeadDays: 75,
    shipmentsPerYearImport: 4,
    dutyOverridePct: 0
  }));
  const carrying = result.rows.find(function (item) { return item.id === 'carrying'; });
  assert.equal(carrying.import.annual, tco.carryingCost(result.logistics.landedImport, 25, 75, 4));
  assert.match(carrying.import.formula, /75 \/ 2/);
});

test('true total adds landed, cash, and the small factors bundle, and skips risk', function () {
  const result = tco.calculate(quiet({
    dutyOverridePct: 10,
    toolingCost: 9000,
    toolingYears: 3,
    toolingSide: 'import',
    smallDamagePctImport: 1.5,
    smallPurchasingPctImport: 1,
    smallFillPctImport: 2,
    smallDamagePctUs: 0,
    smallPurchasingPctUs: 0,
    smallFillPctUs: 0
  }));
  assert.equal(result.ok, true);
  const duty = result.rows.find(function (item) { return item.id === 'duty'; });
  assert.equal(duty.import.annual, 1000);
  assert.equal(duty.us.annual, 0);
  const tooling = result.rows.find(function (item) { return item.id === 'tooling'; });
  assert.equal(tooling.import.annual, 3000);
  assert.equal(tooling.us.annual, 0);
  const bundle = result.rows.find(function (item) { return item.id === 'smallBundle'; });
  const parts = tco.bundleParts(result.logistics.landedImport, 1.5, 1, 2);
  assert.equal(bundle.import.annual, parts.total);
  assert.equal(parts.total, Math.round((parts.damage + parts.purchasing + parts.fill) * 100) / 100);
  const moneyInTotal = result.rows.filter(function (item) { return item.inTotal; });
  const importCents = moneyInTotal.reduce(function (sum, item) { return sum + Math.round(item.import.annual * 100); }, 0) / 100;
  assert.equal(result.importTco, importCents);
  const risk = result.rows.filter(function (item) { return item.kind === 'rating'; });
  assert.equal(risk.length, 5);
  risk.forEach(function (item) {
    assert.equal(item.inTotal, false);
    assert.equal(item.import.annual, null);
    assert.ok(item.import.formula.indexOf('not added') !== -1);
  });
  assert.equal(result.importTco, result.logistics.landedImport + 3000 + parts.total);
});

test('tooling split and zero tooling', function () {
  const split = tco.calculate(quiet({ toolingCost: 9000, toolingYears: 3, toolingSide: 'split', dutyOverridePct: 0 }));
  const row = split.rows.find(function (item) { return item.id === 'tooling'; });
  assert.equal(row.import.annual + row.us.annual, 3000);
  const none = tco.calculate(quiet({ toolingCost: 0, toolingYears: 3, dutyOverridePct: 0 }));
  const zero = none.rows.find(function (item) { return item.id === 'tooling'; });
  assert.equal(zero.import.annual, 0);
  assert.equal(zero.us.annual, 0);
});

test('Mexico truck has no harbor fee and USMCA duty is zero', function () {
  const result = tco.calculate(Object.assign(tco.defaultInputs(), {
    origin: 'mx-usmca',
    htsId: '3916.90.10.00',
    annualVolume: 10000,
    weightPerFootLb: 1,
    importPricePerLf: 1,
    usPricePerLf: 1,
    packagingPerLfImport: 0,
    shipmentsPerYearImport: 1,
    oceanFreightPerContainer: null,
    hmfRatePct: 0.125
  }));
  assert.equal(result.tariff.appliedPct, 0);
  const hmf = result.rows.find(function (item) { return item.id === 'hmf'; });
  const duty = result.rows.find(function (item) { return item.id === 'duty'; });
  assert.equal(hmf.import.annual, 0);
  assert.equal(duty.import.annual, 0);
  assert.equal(result.logistics.mexicoTruck, true);
  assert.ok(result.logistics.oceanAnnual > 0);
});

test('MPF respects the minimum and the maximum', function () {
  const tiny = tco.calculate(quiet({
    annualVolume: 100,
    importPricePerLf: 1,
    weightPerFootLb: 1,
    shipmentsPerYearImport: 2,
    mpfRatePct: 0.3464,
    mpfMin: 33.58,
    mpfMax: 651.50,
    dutyOverridePct: 0
  }));
  const tinyMpf = tiny.rows.find(function (item) { return item.id === 'mpf'; });
  assert.equal(tinyMpf.import.annual, 67.16);
  const huge = tco.calculate(quiet({
    annualVolume: 5000000,
    importPricePerLf: 1,
    weightPerFootLb: 0.01,
    shipmentsPerYearImport: 1,
    mpfRatePct: 0.3464,
    mpfMin: 33.58,
    mpfMax: 651.50,
    dutyOverridePct: 0
  }));
  const hugeMpf = huge.rows.find(function (item) { return item.id === 'mpf'; });
  assert.equal(hugeMpf.import.annual, 651.50);
});

test('FOB duty ignores ocean freight and CIF duty includes it', function () {
  const base = {
    annualVolume: 10000,
    importPricePerLf: 1,
    packagingPerLfImport: 0,
    oceanFreightPerContainer: 1000,
    shipmentsPerYearImport: 1,
    dutyOverridePct: 10,
    insurancePctImport: 0,
    inlandPerLbImport: 0,
    inlandMinImport: 0,
    brokeragePerShipment: 0,
    entryPerShipment: 0,
    mpfMin: 0,
    mpfRatePct: 0,
    mpfMax: 0,
    hmfRatePct: 0
  };
  const fob = tco.calculate(quiet(Object.assign({}, base, { quoteTerms: 'fob' })));
  const cif = tco.calculate(quiet(Object.assign({}, base, { quoteTerms: 'cif' })));
  assert.equal(fob.logistics.dutiable, 10000);
  assert.equal(cif.logistics.dutiable, 11000);
  assert.equal(fob.rows.find(function (item) { return item.id === 'duty'; }).import.annual, 1000);
  assert.equal(cif.rows.find(function (item) { return item.id === 'duty'; }).import.annual, 1100);
});

test('domestic replenishment shipment default is capped at 12', function () {
  assert.equal(tco.planUsShipments(10000), 2);
  assert.equal(tco.planUsShipments(200000), 12);
  assert.equal(tco.planUsShipments(0), 1);
});

test('case file round trip and rejection', function () {
  const file = tco.serializeCase(quiet({ importPricePerLf: 1.25, scenarioTitle: 'Spring buy' }));
  assert.equal(file.app, 'american-pro-us-vs-import-tco');
  assert.equal(file.version, 1);
  const parsed = tco.parseCase(JSON.stringify(file));
  assert.equal(parsed.ok, true);
  assert.equal(parsed.inputs.importPricePerLf, 1.25);
  assert.equal(parsed.inputs.scenarioTitle, 'Spring buy');
  assert.equal(tco.parseCase('not json').ok, false);
  assert.equal(tco.parseCase(JSON.stringify({ app: 'other', version: 1, inputs: {} })).ok, false);
});

test('summary is opt in text and analytics payloads have no prices or counts', function () {
  const result = tco.calculate(quiet({ importPricePerLf: 1.25, dutyOverridePct: 10 }));
  const summary = tco.buildSummary(result);
  assert.match(summary, /Comparison summary/);
  assert.match(summary, /\$1\.25/);
  assert.match(summary, /Linden, NJ/);
  ['print', 'save', 'load', 'reset', 'clear_saved', 'attach', 'quote_plain', 'resume_on', 'resume_off'].forEach(function (action) {
    const payload = tco.trackPayload(action);
    const encoded = JSON.stringify(payload);
    assert.equal(encoded.indexOf('1.25'), -1);
    assert.equal(/\d/.test(encoded), false);
    assert.equal(Object.keys(payload).length, 1);
  });
  assert.throws(function () { tco.trackPayload('1.25'); });
  assert.throws(function () { tco.trackPayload({ price: 1.25 }); });
});

test('negative inputs fail and American Pro savings is import minus domestic', function () {
  assert.equal(tco.calculate(quiet({ importPricePerLf: -1 })).ok, false);
  const result = tco.calculate(quiet({ importPricePerLf: 2, usPricePerLf: 1, dutyOverridePct: 0 }));
  assert.equal(result.savingsAnnual, tco.round2(result.importTco - result.usTco));
  assert.ok(result.savingsAnnual > 0);
});

test('blank quoted prices do not invent a comparison or a price', function () {
  const defaults = tco.defaultInputs();
  assert.equal(defaults.importPricePerLf, null);
  assert.equal(defaults.usPricePerLf, null);
  assert.equal(defaults.toolingCost, 0);
  Object.keys(tco.PRODUCT_PRESETS).forEach(function (key) {
    assert.equal(tco.PRODUCT_PRESETS[key].importPricePerLf, undefined);
    assert.equal(tco.PRODUCT_PRESETS[key].usPricePerLf, undefined);
    assert.equal(tco.PRODUCT_PRESETS[key].toolingCost, undefined);
  });
  const blank = tco.calculate(defaults);
  assert.equal(blank.ok, true);
  assert.equal(blank.needsQuotes, true);
  assert.equal(blank.importTco, undefined);
  assert.equal(blank.usTco, undefined);
  assert.equal(blank.rows, undefined);
  assert.equal(blank.tariff.appliedPct, 43.3);
  assert.equal(blank.tariff.htsId, '3916.20.00.20');
  assert.equal(tco.buildSummary(blank), '');
  const importOnly = tco.calculate(Object.assign({}, defaults, { importPricePerLf: 1 }));
  assert.equal(importOnly.needsQuotes, true);
  const domesticOnly = tco.calculate(Object.assign({}, defaults, { usPricePerLf: 2 }));
  assert.equal(domesticOnly.needsQuotes, true);
  const switched = tco.applyProductPreset({
    importPricePerLf: 4,
    usPricePerLf: 5,
    toolingCost: 9000,
    productLine: 'mouldings'
  }, 'custom');
  assert.equal(switched.importPricePerLf, null);
  assert.equal(switched.usPricePerLf, null);
  assert.equal(switched.toolingCost, 0);
  assert.equal(switched.productLine, 'custom');
  const saved = tco.serializeCase(defaults);
  assert.equal(saved.inputs.importPricePerLf, null);
  assert.equal(saved.inputs.usPricePerLf, null);
  const loaded = tco.parseCase(JSON.stringify(saved));
  assert.equal(loaded.ok, true);
  assert.equal(loaded.inputs.importPricePerLf, null);
  assert.equal(tco.calculate(loaded.inputs).needsQuotes, true);
  const typedZero = tco.calculate(quiet({ importPricePerLf: 0, usPricePerLf: 0, dutyOverridePct: 0 }));
  assert.equal(typedZero.needsQuotes, undefined);
  assert.equal(typedZero.ok, true);
});

test('every money row carries a formula for both sides', function () {
  const result = tco.calculate(Object.assign(tco.defaultInputs(), { importPricePerLf: 1, usPricePerLf: 2 }));
  result.rows.forEach(function (item) {
    assert.equal(typeof item.import.formula, 'string');
    assert.equal(typeof item.us.formula, 'string');
    assert.ok(item.import.formula.length > 10);
    assert.ok(item.us.formula.length > 10);
    assert.equal(item.import.formula.indexOf('\u2014'), -1);
    assert.equal(item.us.formula.indexOf('\u2014'), -1);
  });
});
