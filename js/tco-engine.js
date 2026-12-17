/*
 * American Pro US vs. Import total cost of ownership.
 * Pure functions. No DOM, no network, no storage.
 * Customer prices stay in the browser. Analytics payloads from trackPayload()
 * are category names only and never include prices, volumes, or totals.
 *
 * Duty table: USITC HTS 2026 Revision 24 (released Dec 7, 2026).
 * IEEPA reciprocal duties ended Feb 24, 2026.
 * Section 122 expired Jul 24, 2026.
 * July 24, 2026 Section 301 layers that are still active are included below.
 * Planning freight figures are editable estimates, not carrier quotes.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.AmericanProTco = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var HTS_PRESETS = [
    {
      id: '3916.20.00.20',
      base: 5.8,
      acrylic: false,
      name: 'Rigid / Cellular PVC Window, Door, Decking, Porch and Railing Mouldings/Profiles'
    },
    {
      id: '3916.20.00.91',
      base: 5.8,
      acrylic: false,
      name: 'Rigid PVC Mouldings and Profiles, Other'
    },
    {
      id: '3916.10.00.00',
      base: 5.8,
      acrylic: false,
      name: 'Polyethylene Profiles'
    },
    {
      id: '3916.90.50.00',
      base: 5.8,
      acrylic: false,
      name: 'Other Plastics Profiles'
    },
    {
      id: '3916.90.10.00',
      base: 6.5,
      acrylic: true,
      name: 'Acrylic Profiles'
    },
    {
      id: 'other',
      base: null,
      acrylic: false,
      name: 'Other / Enter HTS'
    }
  ];

  var ORIGINS = [
    { id: 'cn', name: 'China' },
    { id: 'vn', name: 'Vietnam' },
    { id: 'th', name: 'Thailand' },
    { id: 'in', name: 'India' },
    { id: 'mx-usmca', name: 'Mexico (USMCA Qualifying)' },
    { id: 'mx-non', name: 'Mexico (Non-USMCA)' },
    { id: 'mx-unsure', name: 'Mexico (Not Sure)' },
    { id: 'other', name: 'Other (Manual)' }
  ];

  var REGIONS = [
    { id: 'northeast', name: 'Northeast / Mid-Atlantic', coast: 'usec', gateway: 'Port of New York and New Jersey' },
    { id: 'midwest', name: 'Midwest', coast: 'usec', gateway: 'East Coast all water, then inland to the Midwest' },
    { id: 'southeast', name: 'Southeast', coast: 'usec', gateway: 'Savannah' },
    { id: 'south-central', name: 'South Central', coast: 'gulf', gateway: 'Houston' },
    { id: 'mountain', name: 'Mountain', coast: 'uswc', gateway: 'Los Angeles and Long Beach, then inland' },
    { id: 'west-coast', name: 'West Coast', coast: 'uswc', gateway: 'Los Angeles and Long Beach' }
  ];

  var CONTAINERS = {
    lcl: { id: 'lcl', label: 'LCL', capacityLb: 4000, minimumLb: 500, factor: null },
    '20': { id: '20', label: '20 ft FCL', capacityLb: 16000, minimumLb: 12000, factor: 0.68 },
    '40': { id: '40', label: '40 ft FCL', capacityLb: 32000, minimumLb: 24000, factor: 1 },
    '40hc': { id: '40hc', label: '40 ft HC', capacityLb: 38000, minimumLb: 28000, factor: 1.12 }
  };

  /* Planning estimates for a 40 ft box, USD, not a live carrier quote. */
  var OCEAN_40 = {
    cn: { uswc: 2400, usec: 3800, gulf: 3600 },
    vn: { uswc: 2800, usec: 4200, gulf: 4000 },
    th: { uswc: 2800, usec: 4200, gulf: 4000 },
    in: { uswc: 3400, usec: 4800, gulf: 4500 },
    other: { uswc: 2400, usec: 3800, gulf: 3600 }
  };

  /* Mexico moves by truck. The figure is a door to door planning rate. */
  var MX_TRUCK = {
    northeast: 2800,
    midwest: 2200,
    southeast: 2400,
    'south-central': 1800,
    mountain: 2400,
    'west-coast': 2600
  };
  var MX_FACTOR = { lcl: 0.45, '20': 0.7, '40': 1, '40hc': 1.15 };

  var INLAND_IMPORT_PER_LB = {
    northeast: 0.06,
    midwest: 0.18,
    southeast: 0.10,
    'south-central': 0.14,
    mountain: 0.22,
    'west-coast': 0.07
  };
  var INLAND_US_PER_LB = {
    northeast: 0.08,
    midwest: 0.18,
    southeast: 0.16,
    'south-central': 0.22,
    mountain: 0.32,
    'west-coast': 0.38
  };

  var PRODUCT_PRESETS = {
    mouldings: {
      label: 'Cellular PVC Mouldings',
      weightPerFootLb: 0.42,
      pieceLengthFt: 16,
      annualVolume: 100000,
      volumeMode: 'lf',
      importPricePerLf: 0.95,
      usPricePerLf: 1.45,
      toolingCost: 0
    },
    decking: {
      label: 'Cellular PVC Decking',
      weightPerFootLb: 1.85,
      pieceLengthFt: 16,
      annualVolume: 60000,
      volumeMode: 'lf',
      importPricePerLf: 2.10,
      usPricePerLf: 3.05,
      toolingCost: 0
    },
    porch: {
      label: 'Cellular PVC Porch Flooring',
      weightPerFootLb: 1.55,
      pieceLengthFt: 12,
      annualVolume: 40000,
      volumeMode: 'lf',
      importPricePerLf: 1.85,
      usPricePerLf: 2.75,
      toolingCost: 0
    },
    custom: {
      label: 'Custom',
      weightPerFootLb: 0.60,
      pieceLengthFt: 16,
      annualVolume: 25000,
      volumeMode: 'lf',
      importPricePerLf: 1.25,
      usPricePerLf: 1.90,
      toolingCost: 15000
    }
  };

  var CASE_APP = 'american-pro-us-vs-import-tco';
  var CASE_VERSION = 1;

  function round1(n) {
    return Math.round((n + Number.EPSILON) * 10) / 10;
  }

  function round2(n) {
    if (!Number.isFinite(n)) return NaN;
    var sign = n < 0 ? -1 : 1;
    return sign * Math.round((Math.abs(n) + 1e-8) * 100) / 100;
  }

  function num(v, fallback) {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '') {
      var p = parseFloat(v);
      if (Number.isFinite(p)) return p;
    }
    return fallback;
  }

  function optionalNumber(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = typeof v === 'number' ? v : parseFloat(v);
    return Number.isFinite(n) ? n : null;
  }

  function money(n) {
    var v = round2(n);
    var abs = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (v < 0 ? '-$' : '$') + abs;
  }

  function pctText(n) {
    var r = round1(n);
    return r.toFixed(1) + '%';
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function findById(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function isMexico(origin) {
    return origin === 'mx-usmca' || origin === 'mx-non' || origin === 'mx-unsure';
  }

  function originLayers(origin) {
    if (origin === 'cn') {
      return [
        { code: '9903.88.02', name: 'Section 301 List 2', pct: 25 },
        { code: '9903.05.31', name: 'July 2026 Section 301', pct: 12.5 }
      ];
    }
    if (origin === 'vn') {
      return [{ code: '9903.05.84', name: 'July 2026 Section 301', pct: 12.5 }];
    }
    if (origin === 'th') {
      return [{ code: '', name: 'July 2026 Section 301 additional duty', pct: 12.5 }];
    }
    if (origin === 'in') {
      return [{ code: '9903.05.44', name: 'July 2026 Section 301', pct: 10 }];
    }
    if (origin === 'mx-non' || origin === 'mx-unsure') {
      return [{ code: '9903.05.55', name: 'July 2026 Section 301, non-USMCA', pct: 10 }];
    }
    return [];
  }

  function tariffFor(input) {
    var hts = findById(HTS_PRESETS, input.htsId) || HTS_PRESETS[0];
    var base = hts.id === 'other' ? num(input.manualBaseDutyPct, 0) : hts.base;
    var layers = originLayers(input.origin).map(function (layer) {
      return { code: layer.code, name: layer.name, pct: layer.pct };
    });
    if (input.origin === 'other') {
      var extra = num(input.manualExtraDutyPct, 0);
      layers = extra > 0 ? [{ code: '', name: 'Manual additional duty', pct: extra }] : [];
    }
    var layerSum = layers.reduce(function (s, layer) { return s + layer.pct; }, 0);
    var stacked = round1(base + layerSum);
    var usmcaPct = 0;
    var nonUsmcaPct = round1(base + 10);
    var computed = stacked;
    if (input.origin === 'mx-usmca') computed = 0;
    if (input.origin === 'mx-non' || input.origin === 'mx-unsure') computed = nonUsmcaPct;
    var override = optionalNumber(input.dutyOverridePct);
    var applied = override === null ? computed : round1(override);
    return {
      htsId: hts.id,
      htsName: hts.name,
      acrylic: !!hts.acrylic,
      basePct: round1(base),
      layers: layers,
      computedPct: computed,
      appliedPct: applied,
      overridden: override !== null && Math.abs(applied - computed) > 0.001,
      usmcaPct: usmcaPct,
      nonUsmcaPct: nonUsmcaPct,
      showMexicoChoice: isMexico(input.origin),
      mexicoUnsure: input.origin === 'mx-unsure'
    };
  }

  function planImportShipments(weightLb, mode) {
    var box = CONTAINERS[mode] || CONTAINERS['40'];
    if (!(weightLb > 0)) return 1;
    return Math.max(1, Math.ceil(weightLb / box.capacityLb));
  }

  function planUsShipments(weightLb) {
    if (!(weightLb > 0)) return 1;
    return Math.max(1, Math.min(12, Math.ceil(weightLb / 8000)));
  }

  function belowContainerMinimum(weightLb, mode) {
    var box = CONTAINERS[mode] || CONTAINERS['40'];
    if (!(weightLb > 0)) return false;
    return weightLb < box.minimumLb;
  }

  function daysOfSupply(leadDays, shipments) {
    var ships = Math.max(1, num(shipments, 1));
    return (num(leadDays, 0) / 2) + ((365 / ships) / 2);
  }

  function carryingCost(annualLanded, carryingPct, leadDays, shipments) {
    var days = daysOfSupply(leadDays, shipments);
    return round2(num(annualLanded, 0) * (num(carryingPct, 0) / 100) * (days / 365));
  }

  function bundleParts(landed, damagePct, purchasingPct, fillPct) {
    var damage = round2(landed * num(damagePct, 0) / 100);
    var purchasing = round2(landed * num(purchasingPct, 0) / 100);
    var fill = round2(landed * num(fillPct, 0) / 100);
    return {
      damage: damage,
      purchasing: purchasing,
      fill: fill,
      total: round2(damage + purchasing + fill)
    };
  }

  function defaultInputs() {
    var preset = PRODUCT_PRESETS.mouldings;
    return {
      scenarioTitle: 'Distributor Comparison',
      productLine: 'mouldings',
      htsId: '3916.20.00.20',
      manualBaseDutyPct: 5.8,
      origin: 'cn',
      manualExtraDutyPct: 0,
      dutyOverridePct: null,
      region: 'northeast',
      volumeMode: preset.volumeMode,
      annualVolume: preset.annualVolume,
      pieceLengthFt: preset.pieceLengthFt,
      weightPerFootLb: preset.weightPerFootLb,
      importPricePerLf: preset.importPricePerLf,
      usPricePerLf: preset.usPricePerLf,
      toolingCost: preset.toolingCost,
      toolingYears: 3,
      toolingSide: 'import',
      onetimeYears: 3,
      packagingPerLfImport: 0.04,
      packagingPerLfUs: 0.03,
      quoteTerms: 'fob',
      containerMode: '40',
      shipmentsPerYearImport: null,
      shipmentsPerYearUs: null,
      oceanFreightPerContainer: null,
      inlandPerLbImport: null,
      inlandPerLbUs: null,
      inlandMinImport: 350,
      inlandMinUs: 450,
      lclMinimum: 650,
      brokeragePerShipment: 185,
      entryPerShipment: 125,
      insurancePctImport: 0.35,
      insurancePctUs: 0.15,
      mpfRatePct: 0.3464,
      mpfMin: 33.58,
      mpfMax: 651.50,
      hmfRatePct: 0.125,
      capitalPct: 8,
      importCashDays: 45,
      usCashDays: 0,
      carryingPct: 22,
      importLeadDays: 75,
      usLeadDays: 14,
      supplierTravelImport: 4500,
      supplierTravelUs: 0,
      otherOnetimeImport: 0,
      otherOnetimeUs: 0,
      smallDamagePctImport: 1.5,
      smallPurchasingPctImport: 1.0,
      smallFillPctImport: 2.0,
      smallDamagePctUs: 0.4,
      smallPurchasingPctUs: 0.3,
      smallFillPctUs: 0.5,
      riskImport: {},
      riskUs: {}
    };
  }

  function applyProductPreset(input, productLine) {
    var preset = PRODUCT_PRESETS[productLine] || PRODUCT_PRESETS.mouldings;
    var next = {};
    var key;
    for (key in input) next[key] = input[key];
    next.productLine = PRODUCT_PRESETS[productLine] ? productLine : 'mouldings';
    next.weightPerFootLb = preset.weightPerFootLb;
    next.pieceLengthFt = preset.pieceLengthFt;
    next.annualVolume = preset.annualVolume;
    next.volumeMode = preset.volumeMode;
    next.importPricePerLf = preset.importPricePerLf;
    next.usPricePerLf = preset.usPricePerLf;
    next.toolingCost = preset.toolingCost;
    return next;
  }

  function normalize(raw) {
    var d = defaultInputs();
    var input = {};
    var key;
    for (key in d) input[key] = d[key];
    if (raw) {
      for (key in raw) {
        if (Object.prototype.hasOwnProperty.call(raw, key)) input[key] = raw[key];
      }
    }
    input.scenarioTitle = String(input.scenarioTitle || d.scenarioTitle).slice(0, 120);
    input.productLine = PRODUCT_PRESETS[input.productLine] ? input.productLine : 'mouldings';
    input.htsId = findById(HTS_PRESETS, input.htsId) ? input.htsId : '3916.20.00.20';
    input.origin = findById(ORIGINS, input.origin) ? input.origin : 'cn';
    input.region = findById(REGIONS, input.region) ? input.region : 'northeast';
    input.volumeMode = input.volumeMode === 'pieces' ? 'pieces' : 'lf';
    input.containerMode = CONTAINERS[input.containerMode] ? input.containerMode : '40';
    input.quoteTerms = input.quoteTerms === 'cif' ? 'cif' : 'fob';
    input.toolingSide = (input.toolingSide === 'us' || input.toolingSide === 'split') ? input.toolingSide : 'import';
    input.pieceLengthFt = num(input.pieceLengthFt, 16);
    if ([8, 12, 16, 20].indexOf(input.pieceLengthFt) === -1) input.pieceLengthFt = 16;
    input.annualVolume = num(input.annualVolume, 0);
    input.weightPerFootLb = num(input.weightPerFootLb, 0);
    input.importPricePerLf = num(input.importPricePerLf, 0);
    input.usPricePerLf = num(input.usPricePerLf, 0);
    input.toolingCost = num(input.toolingCost, 0);
    input.toolingYears = Math.max(1, num(input.toolingYears, 3));
    input.onetimeYears = Math.max(1, num(input.onetimeYears, 3));
    input.manualBaseDutyPct = num(input.manualBaseDutyPct, 5.8);
    input.manualExtraDutyPct = num(input.manualExtraDutyPct, 0);
    input.dutyOverridePct = optionalNumber(input.dutyOverridePct);
    input.shipmentsPerYearImport = optionalNumber(input.shipmentsPerYearImport);
    input.shipmentsPerYearUs = optionalNumber(input.shipmentsPerYearUs);
    input.oceanFreightPerContainer = optionalNumber(input.oceanFreightPerContainer);
    input.inlandPerLbImport = optionalNumber(input.inlandPerLbImport);
    input.inlandPerLbUs = optionalNumber(input.inlandPerLbUs);
    [
      'packagingPerLfImport', 'packagingPerLfUs', 'inlandMinImport', 'inlandMinUs', 'lclMinimum',
      'brokeragePerShipment', 'entryPerShipment', 'insurancePctImport', 'insurancePctUs',
      'mpfRatePct', 'mpfMin', 'mpfMax', 'hmfRatePct', 'capitalPct', 'importCashDays', 'usCashDays',
      'carryingPct', 'importLeadDays', 'usLeadDays', 'supplierTravelImport', 'supplierTravelUs',
      'otherOnetimeImport', 'otherOnetimeUs', 'smallDamagePctImport', 'smallPurchasingPctImport',
      'smallFillPctImport', 'smallDamagePctUs', 'smallPurchasingPctUs', 'smallFillPctUs'
    ].forEach(function (name) {
      input[name] = num(input[name], d[name]);
    });
    if (!input.riskImport || typeof input.riskImport !== 'object') input.riskImport = {};
    if (!input.riskUs || typeof input.riskUs !== 'object') input.riskUs = {};
    return input;
  }

  function volumeFor(input) {
    var annualLf;
    var annualPieces;
    if (input.volumeMode === 'pieces') {
      annualPieces = input.annualVolume;
      annualLf = annualPieces * input.pieceLengthFt;
    } else {
      annualLf = input.annualVolume;
      annualPieces = input.pieceLengthFt > 0 ? annualLf / input.pieceLengthFt : 0;
    }
    return {
      mode: input.volumeMode,
      annualLf: annualLf,
      annualPieces: annualPieces,
      annualWeightLb: annualLf * input.weightPerFootLb,
      pieceLengthFt: input.pieceLengthFt
    };
  }

  function perUnit(annual, volume) {
    return {
      annual: round2(annual),
      perLf: volume.annualLf > 0 ? annual / volume.annualLf : 0,
      perPiece: volume.mode === 'pieces' && volume.annualPieces > 0 ? annual / volume.annualPieces : null
    };
  }

  function row(id, group, label, kind, importSide, usSide, inTotal) {
    return {
      id: id,
      group: group,
      label: label,
      kind: kind,
      inTotal: !!inTotal,
      import: importSide,
      us: usSide
    };
  }

  function moneySide(annual, volume, formula) {
    var u = perUnit(annual, volume);
    return { annual: u.annual, perLf: u.perLf, perPiece: u.perPiece, formula: formula, rating: null };
  }

  function ratingSide(rating, formula) {
    return { annual: null, perLf: null, perPiece: null, formula: formula, rating: rating };
  }

  function sumAnnual(rows, side, predicate) {
    var cents = 0;
    rows.forEach(function (item) {
      if (!predicate(item)) return;
      var value = item[side].annual;
      if (typeof value === 'number' && Number.isFinite(value)) cents += Math.round(value * 100);
    });
    return cents / 100;
  }

  function oceanPlan(input, volume, shipments) {
    var region = findById(REGIONS, input.region);
    var box = CONTAINERS[input.containerMode];
    var mexico = isMexico(input.origin);
    var coast = mexico ? 'land' : (region.id === 'west-coast' || region.id === 'mountain'
      ? 'uswc'
      : (region.id === 'south-central' ? 'gulf' : 'usec'));
    var tablePerShipment;
    var tableNote;
    if (mexico) {
      tablePerShipment = round2(MX_TRUCK[input.region] * MX_FACTOR[input.containerMode]);
      tableNote = 'Mexico planning truck rate for ' + region.name + ' at the ' + box.label + ' stand in. Mexico freight is a truck movement, not an ocean box. Inland freight is not added again unless you type a rate.';
    } else if (input.containerMode === 'lcl') {
      var rate40 = OCEAN_40[input.origin][coast];
      var perLb = (rate40 / CONTAINERS['40'].capacityLb) * 1.65;
      var weightEach = volume.annualWeightLb / shipments;
      tablePerShipment = round2(Math.max(input.lclMinimum, perLb * weightEach));
      tableNote = 'LCL planning rate is the 40 ft ocean rate of ' + money(rate40) + ' divided by 32,000 lb, times 1.65, with a minimum of ' + money(input.lclMinimum) + ' per shipment.';
    } else {
      var base40 = OCEAN_40[input.origin][coast];
      tablePerShipment = round2(base40 * box.factor);
      tableNote = 'Planning estimate ' + money(base40) + ' per 40 ft box to the ' + (coast === 'uswc' ? 'West Coast' : coast === 'gulf' ? 'Gulf' : 'East Coast') + ', times ' + box.factor + ' for ' + box.label + '.';
    }
    var edited = input.oceanFreightPerContainer !== null;
    var perShipment = edited ? round2(input.oceanFreightPerContainer) : tablePerShipment;
    return {
      perShipment: perShipment,
      annual: round2(perShipment * shipments),
      source: edited ? 'edited' : 'table',
      tablePerShipment: tablePerShipment,
      note: edited
        ? 'Edited ocean or truck cost of ' + money(perShipment) + ' per shipment, times ' + shipments + ' shipment' + (shipments === 1 ? '' : 's') + '.'
        : tableNote + ' Times ' + shipments + ' shipment' + (shipments === 1 ? '' : 's') + '.',
      gateway: mexico ? 'Mexico cross border truck to ' + region.name : region.gateway,
      coast: coast,
      mexico: mexico
    };
  }

  function inlandAnnual(perLb, weight, minEach, shipments) {
    var variable = perLb * weight;
    var floor = minEach * shipments;
    return {
      annual: round2(Math.max(variable, floor)),
      perLb: perLb,
      usedMinimum: floor > variable + 0.0001
    };
  }

  function autoRisk(origin, leadDays) {
    var longLead = num(leadDays, 0) >= 60;
    if (origin === 'cn') {
      return { tariff: 'High', lead: longLead ? 'High' : 'Medium', quality: 'Medium', fill: 'Medium', currency: 'Medium' };
    }
    if (origin === 'vn' || origin === 'th' || origin === 'in') {
      return { tariff: 'Medium', lead: longLead ? 'High' : 'Medium', quality: 'Medium', fill: 'Medium', currency: 'Medium' };
    }
    if (origin === 'mx-usmca') {
      return { tariff: 'Low', lead: 'Medium', quality: 'Medium', fill: 'Medium', currency: 'Low' };
    }
    if (origin === 'mx-non' || origin === 'mx-unsure') {
      return { tariff: 'Medium', lead: 'Medium', quality: 'Medium', fill: 'Medium', currency: 'Low' };
    }
    return { tariff: 'Medium', lead: longLead ? 'High' : 'Medium', quality: 'Medium', fill: 'Medium', currency: 'High' };
  }

  function domesticRisk() {
    return { tariff: 'Low', lead: 'Low', quality: 'Low', fill: 'Low', currency: 'Low' };
  }

  function mergeRisk(auto, override) {
    var ratings = {};
    var sources = {};
    Object.keys(auto).forEach(function (key) {
      var value = override && override[key];
      if (value === 'Low' || value === 'Medium' || value === 'High') {
        ratings[key] = value;
        sources[key] = 'edited';
      } else {
        ratings[key] = auto[key];
        sources[key] = 'automatic';
      }
    });
    return { ratings: ratings, sources: sources, automatic: auto };
  }

  function riskFormula(label, sideName, merged, key, reason) {
    var rating = merged.ratings[key];
    if (merged.sources[key] === 'edited') {
      return label + ' for ' + sideName + ' is edited to ' + rating + '. The automatic rating is ' + merged.automatic[key] + '. ' + reason + ' Risk ratings are not added to the dollar total.';
    }
    return label + ' for ' + sideName + ' is automatic: ' + rating + '. ' + reason + ' Risk ratings are not added to the dollar total.';
  }

  function calculate(raw) {
    var input = normalize(raw);
    if (input.annualVolume < 0 || input.weightPerFootLb < 0 || input.importPricePerLf < 0 || input.usPricePerLf < 0) {
      return { ok: false, error: 'Volume, weight, and prices need to be zero or greater.' };
    }
    if (input.dutyOverridePct !== null && input.dutyOverridePct < 0) {
      return { ok: false, error: 'Total duty percent needs to be zero or greater.' };
    }
    var volume = volumeFor(input);
    var tariff = tariffFor(input);
    var box = CONTAINERS[input.containerMode];
    var importShipmentsAuto = planImportShipments(volume.annualWeightLb, input.containerMode);
    var usShipmentsAuto = planUsShipments(volume.annualWeightLb);
    var importShipments = input.shipmentsPerYearImport === null
      ? importShipmentsAuto
      : Math.max(1, Math.round(input.shipmentsPerYearImport));
    var usShipments = input.shipmentsPerYearUs === null
      ? usShipmentsAuto
      : Math.max(1, Math.round(input.shipmentsPerYearUs));
    var moq = belowContainerMinimum(volume.annualWeightLb, input.containerMode);
    var ocean = oceanPlan(input, volume, importShipments);

    var importPerLb = input.inlandPerLbImport === null
      ? (ocean.mexico ? 0 : INLAND_IMPORT_PER_LB[input.region])
      : input.inlandPerLbImport;
    var usPerLb = input.inlandPerLbUs === null ? INLAND_US_PER_LB[input.region] : input.inlandPerLbUs;
    var importMin = ocean.mexico && input.inlandPerLbImport === null ? 0 : input.inlandMinImport;
    var inlandImport = inlandAnnual(importPerLb, volume.annualWeightLb, importMin, importShipments);
    var inlandUs = inlandAnnual(usPerLb, volume.annualWeightLb, input.inlandMinUs, usShipments);

    function goods(pricePerLf, packPerLf) {
      return {
        merchandise: round2(pricePerLf * volume.annualLf),
        packaging: round2(packPerLf * volume.annualLf)
      };
    }
    var gImport = goods(input.importPricePerLf, input.packagingPerLfImport);
    var gUs = goods(input.usPricePerLf, input.packagingPerLfUs);

    var insImport = round2((gImport.merchandise + gImport.packaging + ocean.annual) * input.insurancePctImport / 100);
    var insUs = round2((gUs.merchandise + gUs.packaging + inlandUs.annual) * input.insurancePctUs / 100);

    var dutiable = gImport.merchandise + gImport.packaging;
    if (input.quoteTerms === 'cif') dutiable += ocean.annual + insImport;
    dutiable = round2(dutiable);
    var duty = round2(dutiable * tariff.appliedPct / 100);

    var mpf = 0;
    var mpfEach = 0;
    if (dutiable > 0 && importShipments > 0) {
      var enteredEach = dutiable / importShipments;
      mpfEach = round2(clamp(enteredEach * (input.mpfRatePct / 100), input.mpfMin, input.mpfMax));
      mpf = round2(mpfEach * importShipments);
    }
    var hmfBase = round2(gImport.merchandise + gImport.packaging + ocean.annual);
    var hmfApplies = !ocean.mexico && input.hmfRatePct > 0;
    var hmf = hmfApplies ? round2(hmfBase * input.hmfRatePct / 100) : 0;

    var brokerage = round2(input.brokeragePerShipment * importShipments);
    var entry = round2(input.entryPerShipment * importShipments);

    var landedImport = round2(
      gImport.merchandise + gImport.packaging + ocean.annual + inlandImport.annual +
      insImport + duty + mpf + hmf + brokerage + entry
    );
    var landedUs = round2(gUs.merchandise + gUs.packaging + inlandUs.annual + insUs);

    var carryImport = carryingCost(landedImport, input.carryingPct, input.importLeadDays, importShipments);
    var carryUs = carryingCost(landedUs, input.carryingPct, input.usLeadDays, usShipments);
    var capitalImport = round2((gImport.merchandise + gImport.packaging) * (input.capitalPct / 100) * (input.importCashDays / 365));
    var capitalUs = round2((gUs.merchandise + gUs.packaging) * (input.capitalPct / 100) * (input.usCashDays / 365));

    var toolingAnnual = input.toolingCost > 0 ? round2(input.toolingCost / input.toolingYears) : 0;
    var toolImport = input.toolingSide === 'us' ? 0 : (input.toolingSide === 'split' ? round2(toolingAnnual / 2) : toolingAnnual);
    var toolUs = input.toolingSide === 'import' ? 0 : (input.toolingSide === 'split' ? round2(toolingAnnual - toolImport) : toolingAnnual);

    var otherImport = round2(input.otherOnetimeImport / input.onetimeYears);
    var otherUs = round2(input.otherOnetimeUs / input.onetimeYears);

    var smallImport = bundleParts(landedImport, input.smallDamagePctImport, input.smallPurchasingPctImport, input.smallFillPctImport);
    var smallUs = bundleParts(landedUs, input.smallDamagePctUs, input.smallPurchasingPctUs, input.smallFillPctUs);

    var importRisk = mergeRisk(autoRisk(input.origin, input.importLeadDays), input.riskImport);
    var usRisk = mergeRisk(domesticRisk(), input.riskUs);

    var moqMessage = moq
      ? 'Annual weight of ' + round2(volume.annualWeightLb).toLocaleString('en-US') + ' lb is below the ' + box.label + ' planning minimum of ' + box.minimumLb.toLocaleString('en-US') + ' lb. Freight is still priced as a full ' + box.label + '. Switch to LCL, or raise the volume, if the box would ship light.'
      : '';

    var rows = [];

    rows.push(row('quoted', 'a', 'Quoted Merchandise', 'money',
      moneySide(gImport.merchandise, volume,
        'Quoted merchandise = price per linear foot x annual linear feet = ' + money(input.importPricePerLf) + ' x ' +
        volume.annualLf.toLocaleString('en-US') + ' = ' + money(gImport.merchandise) + '.' +
        (volume.mode === 'pieces' ? ' Piece price = ' + money(input.importPricePerLf) + ' x ' + volume.pieceLengthFt + ' ft = ' + money(input.importPricePerLf * volume.pieceLengthFt) + '.' : '')),
      moneySide(gUs.merchandise, volume,
        'Quoted merchandise = price per linear foot x annual linear feet = ' + money(input.usPricePerLf) + ' x ' +
        volume.annualLf.toLocaleString('en-US') + ' = ' + money(gUs.merchandise) + '.' +
        (volume.mode === 'pieces' ? ' Piece price = ' + money(input.usPricePerLf) + ' x ' + volume.pieceLengthFt + ' ft = ' + money(input.usPricePerLf * volume.pieceLengthFt) + '.' : '')),
      true));

    rows.push(row('packaging', 'a', 'Packaging', 'money',
      moneySide(gImport.packaging, volume, 'Packaging = ' + money(input.packagingPerLfImport) + ' per linear foot x ' + volume.annualLf.toLocaleString('en-US') + ' linear feet = ' + money(gImport.packaging) + '.'),
      moneySide(gUs.packaging, volume, 'Packaging = ' + money(input.packagingPerLfUs) + ' per linear foot x ' + volume.annualLf.toLocaleString('en-US') + ' linear feet = ' + money(gUs.packaging) + '.'),
      true));

    rows.push(row('ocean', 'a', ocean.mexico ? 'Cross Border Truck' : 'Ocean Freight', 'money',
      moneySide(ocean.annual, volume, ocean.note + ' Annual freight = ' + money(ocean.perShipment) + ' x ' + importShipments + ' = ' + money(ocean.annual) + '.'),
      moneySide(0, volume, 'Ocean freight is $0.00. American Pro ships from Linden, NJ. Domestic freight is on the next freight row.'),
      true));

    rows.push(row('mpf', 'a', 'Merchandise Processing Fee', 'money',
      moneySide(mpf, volume, dutiable > 0
        ? 'MPF per entry = clamp(entered value x ' + input.mpfRatePct + '%, minimum ' + money(input.mpfMin) + ', maximum ' + money(input.mpfMax) + '). Entered value per shipment = ' + money(dutiable) + ' / ' + importShipments + '. Per entry = ' + money(mpfEach) + '. Annual MPF = ' + money(mpfEach) + ' x ' + importShipments + ' = ' + money(mpf) + '.'
        : 'MPF is $0.00 because dutiable value is zero.'),
      moneySide(0, volume, 'Merchandise processing fee applies to a customs entry. A shipment from Linden, NJ is not a customs entry, so MPF is $0.00.'),
      true));

    rows.push(row('hmf', 'a', 'Harbor Maintenance Fee', 'money',
      moneySide(hmf, volume, hmfApplies
        ? 'HMF = (merchandise + packaging + ocean or truck freight) x ' + input.hmfRatePct + '% = ' + money(hmfBase) + ' x ' + input.hmfRatePct + '% = ' + money(hmf) + '. HMF is an ocean-port fee.'
        : 'HMF is $0.00. Harbor maintenance fee is not applied to this origin. Mexico planning moves by truck, and a zero rate stays at zero.'),
      moneySide(0, volume, 'Harbor maintenance fee is not charged on a domestic shipment from Linden, NJ, so HMF is $0.00.'),
      true));

    rows.push(row('inland', 'a', 'Inland or Domestic Freight', 'money',
      moneySide(inlandImport.annual, volume, ocean.mexico && input.inlandPerLbImport === null
        ? 'Inland freight is $0.00. The Mexico truck rate is already a door to door planning figure. Type a dollars per pound rate if you want a separate inland leg. Gateway note: ' + ocean.gateway + '.'
        : 'Inland freight = the greater of ' + inlandImport.perLb + ' per lb x ' + round2(volume.annualWeightLb).toLocaleString('en-US') + ' lb (' + money(inlandImport.perLb * volume.annualWeightLb) + ') and the minimum of ' + money(importMin) + ' x ' + importShipments + ' shipments. Result = ' + money(inlandImport.annual) + '. Gateway: ' + ocean.gateway + '.' + (input.inlandPerLbImport === null ? ' This per pound rate is the planning table.' : ' This per pound rate was edited.')),
      moneySide(inlandUs.annual, volume, 'Freight from Linden, NJ = the greater of ' + usPerLb + ' per lb x ' + round2(volume.annualWeightLb).toLocaleString('en-US') + ' lb (' + money(usPerLb * volume.annualWeightLb) + ') and the minimum of ' + money(input.inlandMinUs) + ' x ' + usShipments + ' deliveries. Result = ' + money(inlandUs.annual) + '.' + (input.inlandPerLbUs === null ? ' This per pound rate is the planning table for the selected region.' : ' This per pound rate was edited.')),
      true));

    rows.push(row('insurance', 'a', 'Cargo Insurance', 'money',
      moneySide(insImport, volume, 'Insurance = (merchandise + packaging + ocean or truck freight) x ' + input.insurancePctImport + '% = ' + money(gImport.merchandise + gImport.packaging + ocean.annual) + ' x ' + input.insurancePctImport + '% = ' + money(insImport) + '.'),
      moneySide(insUs, volume, 'Insurance = (merchandise + packaging + freight from Linden, NJ) x ' + input.insurancePctUs + '% = ' + money(gUs.merchandise + gUs.packaging + inlandUs.annual) + ' x ' + input.insurancePctUs + '% = ' + money(insUs) + '.'),
      true));

    var dutyFormula = 'Duty = dutiable value x total duty rate = ' + money(dutiable) + ' x ' + pctText(tariff.appliedPct) + ' = ' + money(duty) + '. ';
    if (input.quoteTerms === 'cif') {
      dutyFormula += 'Dutiable value includes merchandise, packaging, ocean or truck freight, and insurance because the quote is treated as CIF. ';
    } else {
      dutyFormula += 'Dutiable value is merchandise plus packaging. Ocean freight and insurance are not dutiable on the default FOB quote. ';
    }
    if (tariff.overridden) {
      dutyFormula += 'The rate is an override. The table rate is ' + pctText(tariff.computedPct) + '.';
    } else if (tariff.mexicoUnsure) {
      dutyFormula += 'Mexico (Not Sure) uses the conservative non-USMCA rate of ' + pctText(tariff.nonUsmcaPct) + '. USMCA qualifying duty would be ' + pctText(0) + ', and the importer must claim it.';
    } else {
      dutyFormula += 'Table rate = base ' + pctText(tariff.basePct);
      tariff.layers.forEach(function (layer) {
        dutyFormula += ' + ' + pctText(layer.pct) + (layer.code ? ' (' + layer.code + ')' : '');
      });
      dutyFormula += ' = ' + pctText(tariff.computedPct) + '.';
    }

    rows.push(row('duty', 'a', 'Import Duty', 'money',
      moneySide(duty, volume, dutyFormula),
      moneySide(0, volume, 'Import duty is $0.00. American Pro product manufactured in Linden, NJ does not carry this HTS duty layer.'),
      true));

    rows.push(row('brokerage', 'a', 'Customs Brokerage', 'money',
      moneySide(brokerage, volume, 'Brokerage = ' + money(input.brokeragePerShipment) + ' per shipment x ' + importShipments + ' = ' + money(brokerage) + '.'),
      moneySide(0, volume, 'Customs brokerage is $0.00 on the American Pro side because a Linden, NJ shipment is not a customs entry.'),
      true));

    rows.push(row('entry', 'a', 'Customs Entry', 'money',
      moneySide(entry, volume, 'Customs entry and related per shipment fees = ' + money(input.entryPerShipment) + ' x ' + importShipments + ' = ' + money(entry) + '.'),
      moneySide(0, volume, 'Customs entry fees are $0.00 on the American Pro side.'),
      true));

    var landedImportCheck = sumAnnual(rows, 'import', function (item) { return item.group === 'a' && item.inTotal; });
    var landedUsCheck = sumAnnual(rows, 'us', function (item) { return item.group === 'a' && item.inTotal; });

    rows.push(row('landed', 'a', 'Landed Cost', 'subtotal',
      moneySide(landedImportCheck, volume, 'Landed cost = quoted merchandise + packaging + ocean or truck + MPF + HMF + inland freight + insurance + duty + brokerage + customs entry = ' + money(landedImportCheck) + '.'),
      moneySide(landedUsCheck, volume, 'Landed cost = quoted merchandise + packaging + freight from Linden, NJ + insurance. Duty, MPF, HMF, brokerage, and customs entry are $0.00. Total = ' + money(landedUsCheck) + '.'),
      false));

    var importDays = daysOfSupply(input.importLeadDays, importShipments);
    var usDays = daysOfSupply(input.usLeadDays, usShipments);
    rows.push(row('carrying', 'b', 'Inventory Carrying', 'money',
      moneySide(carryImport, volume, 'Days of supply = half the lead time + half the days between shipments = (' + input.importLeadDays + ' / 2) + ((365 / ' + importShipments + ') / 2) = ' + round2(importDays) + ' days. Carrying cost = landed cost x ' + input.carryingPct + '% x days / 365 = ' + money(landedImportCheck) + ' x ' + input.carryingPct + '% x ' + round2(importDays) + ' / 365 = ' + money(carryImport) + '.'),
      moneySide(carryUs, volume, 'Days of supply = half the lead time + half the days between deliveries = (' + input.usLeadDays + ' / 2) + ((365 / ' + usShipments + ') / 2) = ' + round2(usDays) + ' days. Carrying cost = landed cost x ' + input.carryingPct + '% x days / 365 = ' + money(landedUsCheck) + ' x ' + input.carryingPct + '% x ' + round2(usDays) + ' / 365 = ' + money(carryUs) + '.'),
      true));

    rows.push(row('capital', 'b', 'Cost of Capital', 'money',
      moneySide(capitalImport, volume, 'Cost of capital = (merchandise + packaging) x ' + input.capitalPct + '% x cash days / 365 = ' + money(gImport.merchandise + gImport.packaging) + ' x ' + input.capitalPct + '% x ' + input.importCashDays + ' / 365 = ' + money(capitalImport) + '.'),
      moneySide(capitalUs, volume, 'Cost of capital = (merchandise + packaging) x ' + input.capitalPct + '% x cash days / 365 = ' + money(gUs.merchandise + gUs.packaging) + ' x ' + input.capitalPct + '% x ' + input.usCashDays + ' / 365 = ' + money(capitalUs) + '. The default of 0 days treats American Pro terms as Net 30, so the goods are in hand before payment.'),
      true));

    rows.push(row('tooling', 'b', 'Tooling Amortization', 'money',
      moneySide(toolImport, volume, input.toolingCost > 0
        ? 'Annual tooling = ' + money(input.toolingCost) + ' / ' + input.toolingYears + ' years = ' + money(toolingAnnual) + '. This side receives ' + money(toolImport) + ' because tooling is assigned to ' + input.toolingSide + '.'
        : 'Tooling amortization is $0.00 because tooling / program setup cost is zero.'),
      moneySide(toolUs, volume, input.toolingCost > 0
        ? 'Annual tooling = ' + money(input.toolingCost) + ' / ' + input.toolingYears + ' years = ' + money(toolingAnnual) + '. This side receives ' + money(toolUs) + ' because tooling is assigned to ' + input.toolingSide + '.'
        : 'Tooling amortization is $0.00 because tooling / program setup cost is zero.'),
      true));

    rows.push(row('travel', 'b', 'Supplier Travel', 'money',
      moneySide(round2(input.supplierTravelImport), volume, 'Supplier travel is an annual planning allowance of ' + money(input.supplierTravelImport) + '. It is not amortized.'),
      moneySide(round2(input.supplierTravelUs), volume, 'Supplier travel on the American Pro side is ' + money(input.supplierTravelUs) + '. The default is $0.00 because the mill is in Linden, NJ.'),
      true));

    rows.push(row('other', 'b', 'Other One Time Costs', 'money',
      moneySide(otherImport, volume, 'Other one time costs = ' + money(input.otherOnetimeImport) + ' / ' + input.onetimeYears + ' years = ' + money(otherImport) + '.'),
      moneySide(otherUs, volume, 'Other one time costs = ' + money(input.otherOnetimeUs) + ' / ' + input.onetimeYears + ' years = ' + money(otherUs) + '.'),
      true));

    var cashImport = sumAnnual(rows, 'import', function (item) { return item.group === 'b' && item.inTotal; });
    var cashUs = sumAnnual(rows, 'us', function (item) { return item.group === 'b' && item.inTotal; });
    rows.push(row('cash', 'b', 'Cash, Inventory and One Time Subtotal', 'subtotal',
      moneySide(cashImport, volume, 'Subtotal = inventory carrying + cost of capital + tooling amortization + supplier travel + other one time costs = ' + money(cashImport) + '.'),
      moneySide(cashUs, volume, 'Subtotal = inventory carrying + cost of capital + tooling amortization + supplier travel + other one time costs = ' + money(cashUs) + '.'),
      false));

    function riskReasonImport(key) {
      if (key === 'tariff') {
        if (input.origin === 'cn') return 'China includes Section 301 List 2 at 25% (9903.88.02) plus the July 2026 Section 301 layer at 12.5% (9903.05.31).';
        if (input.origin === 'mx-usmca') return 'USMCA qualifying duty in this table is 0%, so tariff exposure is low until a claim is wrong.';
        if (input.origin === 'mx-unsure') return 'The sheet uses the conservative non-USMCA rate because USMCA must be claimed by the importer.';
        return 'The rating follows the additional duty layers on this origin in the HTS 2026 Revision 24 table.';
      }
      if (key === 'lead') return 'Lead time on this case is ' + input.importLeadDays + ' days. 60 days or more is rated High for disruption.';
      if (key === 'quality') return 'Quality and warranty distance stay at the planning default until you edit them.';
      if (key === 'fill') return 'Line fill and restock reliability stay at the planning default until you edit them. The dollar effect, if you want one, is in Small Factors.';
      return 'Currency exposure stays at the planning default for this origin.';
    }
    var riskLabels = [
      ['riskTariff', 'tariff', 'Tariff and Trade Policy'],
      ['riskLead', 'lead', 'Lead Time and Disruption'],
      ['riskQuality', 'quality', 'Quality and Warranty Distance'],
      ['riskFill', 'fill', 'Line Fill and Restock'],
      ['riskCurrency', 'currency', 'Payment and Currency']
    ];
    riskLabels.forEach(function (item) {
      rows.push(row(item[0], 'c', item[2], 'rating',
        ratingSide(importRisk.ratings[item[1]], riskFormula(item[2], 'the import case', importRisk, item[1], riskReasonImport(item[1]))),
        ratingSide(usRisk.ratings[item[1]], riskFormula(item[2], 'American Pro', usRisk, item[1], 'American Pro ships from Linden, NJ in US dollars, with no import duty layer on this sheet and a shorter replenishment lead time.')),
        false));
    });

    rows.push(row('smallDamage', 'd', 'Damage, Claims, and Warranty', 'money',
      moneySide(smallImport.damage, volume, 'Damage, claims, and warranty = landed cost x ' + input.smallDamagePctImport + '% = ' + money(landedImportCheck) + ' x ' + input.smallDamagePctImport + '% = ' + money(smallImport.damage) + '. This line is part of the bundle and is not added a second time.'),
      moneySide(smallUs.damage, volume, 'Damage, claims, and warranty = landed cost x ' + input.smallDamagePctUs + '% = ' + money(landedUsCheck) + ' x ' + input.smallDamagePctUs + '% = ' + money(smallUs.damage) + '. This line is part of the bundle and is not added a second time.'),
      false));
    rows.push(row('smallPurchasing', 'd', 'Purchasing and Monitoring', 'money',
      moneySide(smallImport.purchasing, volume, 'Purchasing and monitoring = landed cost x ' + input.smallPurchasingPctImport + '% = ' + money(landedImportCheck) + ' x ' + input.smallPurchasingPctImport + '% = ' + money(smallImport.purchasing) + '.'),
      moneySide(smallUs.purchasing, volume, 'Purchasing and monitoring = landed cost x ' + input.smallPurchasingPctUs + '% = ' + money(landedUsCheck) + ' x ' + input.smallPurchasingPctUs + '% = ' + money(smallUs.purchasing) + '.'),
      false));
    rows.push(row('smallFill', 'd', 'Line Fill and Restock Reliability', 'money',
      moneySide(smallImport.fill, volume, 'Line fill and restock = landed cost x ' + input.smallFillPctImport + '% = ' + money(landedImportCheck) + ' x ' + input.smallFillPctImport + '% = ' + money(smallImport.fill) + '.'),
      moneySide(smallUs.fill, volume, 'Line fill and restock = landed cost x ' + input.smallFillPctUs + '% = ' + money(landedUsCheck) + ' x ' + input.smallFillPctUs + '% = ' + money(smallUs.fill) + '.'),
      false));
    rows.push(row('smallBundle', 'd', 'Small Factors Bundle', 'money',
      moneySide(smallImport.total, volume, 'Small factors bundle = damage + purchasing and monitoring + line fill = ' + money(smallImport.damage) + ' + ' + money(smallImport.purchasing) + ' + ' + money(smallImport.fill) + ' = ' + money(smallImport.total) + '. Only this bundle total is added to true cost.'),
      moneySide(smallUs.total, volume, 'Small factors bundle = damage + purchasing and monitoring + line fill = ' + money(smallUs.damage) + ' + ' + money(smallUs.purchasing) + ' + ' + money(smallUs.fill) + ' = ' + money(smallUs.total) + '. Only this bundle total is added to true cost.'),
      true));

    var tcoImport = sumAnnual(rows, 'import', function (item) { return item.inTotal; });
    var tcoUs = sumAnnual(rows, 'us', function (item) { return item.inTotal; });
    rows.push(row('tco', 't', 'True Total Cost of Ownership', 'total',
      moneySide(tcoImport, volume, 'True total = landed cost + cash, inventory, and one time subtotal + small factors bundle = ' + money(landedImportCheck) + ' + ' + money(cashImport) + ' + ' + money(smallImport.total) + ' = ' + money(tcoImport) + '. Risk ratings are not included.'),
      moneySide(tcoUs, volume, 'True total = landed cost + cash, inventory, and one time subtotal + small factors bundle = ' + money(landedUsCheck) + ' + ' + money(cashUs) + ' + ' + money(smallUs.total) + ' = ' + money(tcoUs) + '. Risk ratings are not included.'),
      false));

    var savings = round2(tcoImport - tcoUs);
    return {
      ok: true,
      input: input,
      volume: volume,
      tariff: tariff,
      logistics: {
        gateway: ocean.gateway,
        coast: ocean.coast,
        mexicoTruck: ocean.mexico,
        container: box,
        importShipments: importShipments,
        usShipments: usShipments,
        importShipmentsAutomatic: input.shipmentsPerYearImport === null,
        usShipmentsAutomatic: input.shipmentsPerYearUs === null,
        importShipmentsAuto: importShipmentsAuto,
        usShipmentsAuto: usShipmentsAuto,
        moqWarning: moq,
        moqMessage: moqMessage,
        oceanPerShipment: ocean.perShipment,
        oceanAnnual: ocean.annual,
        oceanSource: ocean.source,
        oceanTablePerShipment: ocean.tablePerShipment,
        inlandImportPerLb: importPerLb,
        inlandUsPerLb: usPerLb,
        inlandImportSource: input.inlandPerLbImport === null ? 'table' : 'edited',
        inlandUsSource: input.inlandPerLbUs === null ? 'table' : 'edited',
        inlandImportAnnual: inlandImport.annual,
        inlandUsAnnual: inlandUs.annual,
        mpfAnnual: mpf,
        hmfAnnual: hmf,
        hmfApplies: hmfApplies,
        brokerageAnnual: brokerage,
        entryAnnual: entry,
        dutiable: dutiable,
        landedImport: landedImportCheck,
        landedUs: landedUsCheck
      },
      rows: rows,
      importTco: tcoImport,
      usTco: tcoUs,
      savingsAnnual: savings,
      savingsPerLf: volume.annualLf > 0 ? savings / volume.annualLf : 0,
      risk: { import: importRisk, us: usRisk }
    };
  }

  function buildSummary(result) {
    if (!result || !result.ok) return '';
    var input = result.input;
    var product = PRODUCT_PRESETS[input.productLine];
    var origin = findById(ORIGINS, input.origin);
    var region = findById(REGIONS, input.region);
    var lines = [
      '[Comparison summary from the American Pro US vs. Import TCO Calculator]',
      'American Pro Building Products, a Brand of Patwin Plastics. Manufactured in Linden, NJ.',
      'This is a distributor and dealer planning sheet. It is not a quote and not a customs entry.',
      'Scenario: ' + input.scenarioTitle,
      'Product line: ' + product.label,
      'HTS: ' + result.tariff.htsId + ' ' + result.tariff.htsName,
      'Origin: ' + origin.name,
      'US destination: ' + region.name,
      'Volume: ' + (input.volumeMode === 'pieces'
        ? result.volume.annualPieces.toLocaleString('en-US') + ' pieces at ' + result.volume.pieceLengthFt + ' ft (' + result.volume.annualLf.toLocaleString('en-US') + ' linear feet)'
        : result.volume.annualLf.toLocaleString('en-US') + ' linear feet'),
      'Weight: ' + input.weightPerFootLb + ' lb per foot',
      'Import quoted price: ' + money(input.importPricePerLf) + ' per linear foot',
      'American Pro quoted price: ' + money(input.usPricePerLf) + ' per linear foot',
      'Duty used: ' + pctText(result.tariff.appliedPct) + (result.tariff.overridden ? ' (override)' : ' (table rate)'),
      'Import true total cost of ownership: ' + money(result.importTco) + ' per year',
      'American Pro true total cost of ownership: ' + money(result.usTco) + ' per year',
      'Annual difference (import minus American Pro): ' + money(result.savingsAnnual),
      'Rates checked against USITC HTS 2026 Revision 24 (Dec 7, 2026).',
      'Confirm the entry with a customs broker before you buy.',
      '[End comparison summary]'
    ];
    return lines.join('\n');
  }

  function serializeCase(input) {
    return {
      app: CASE_APP,
      version: CASE_VERSION,
      savedAt: new Date().toISOString(),
      inputs: normalize(input)
    };
  }

  function parseCase(source) {
    var data = source;
    if (typeof source === 'string') {
      try {
        data = JSON.parse(source);
      } catch (err) {
        return { ok: false, error: 'That file is not valid JSON.' };
      }
    }
    if (!data || data.app !== CASE_APP) {
      return { ok: false, error: 'That file is not an American Pro TCO case.' };
    }
    if (data.version !== CASE_VERSION || !data.inputs) {
      return { ok: false, error: 'That case file version is not supported.' };
    }
    return { ok: true, inputs: normalize(data.inputs) };
  }

  function trackPayload(action) {
    var allowed = {
      print: 1,
      save: 1,
      load: 1,
      reset: 1,
      clear_saved: 1,
      attach: 1,
      quote_plain: 1,
      resume_on: 1,
      resume_off: 1
    };
    if (typeof action !== 'string' || !allowed[action]) {
      throw new Error('Analytics action is not allowed.');
    }
    return { event: 'tco_' + action };
  }

  return {
    HTS_PRESETS: HTS_PRESETS,
    ORIGINS: ORIGINS,
    REGIONS: REGIONS,
    CONTAINERS: CONTAINERS,
    OCEAN_40: OCEAN_40,
    INLAND_IMPORT_PER_LB: INLAND_IMPORT_PER_LB,
    INLAND_US_PER_LB: INLAND_US_PER_LB,
    PRODUCT_PRESETS: PRODUCT_PRESETS,
    CASE_APP: CASE_APP,
    CASE_VERSION: CASE_VERSION,
    defaultInputs: defaultInputs,
    applyProductPreset: applyProductPreset,
    normalize: normalize,
    tariffFor: tariffFor,
    planImportShipments: planImportShipments,
    planUsShipments: planUsShipments,
    belowContainerMinimum: belowContainerMinimum,
    daysOfSupply: daysOfSupply,
    carryingCost: carryingCost,
    bundleParts: bundleParts,
    calculate: calculate,
    buildSummary: buildSummary,
    serializeCase: serializeCase,
    parseCase: parseCase,
    trackPayload: trackPayload,
    money: money,
    round2: round2
  };
});
