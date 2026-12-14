(function (root) {
  'use strict';

  function evalNPV(cashflows, r) {
    if (r <= -1.0) return NaN;
    var npv = 0.0;
    var dnpv = 0.0;
    var onePlusR = 1.0 + r;
    // Use iterative discount factor for numerical stability and speed
    var df = 1.0;
    for (var t = 0; t < cashflows.length; t++) {
      var cf = cashflows[t];
      if (cf !== 0) {
        npv += cf * df;
        if (t > 0) {
          dnpv -= t * cf * (df / onePlusR);
        }
      }
      df /= onePlusR;
    }
    return { npv: npv, dnpv: dnpv };
  }

  /**
   * Robust safeguarded Newton-Raphson + Bisection IRR solver.
   * Scans [-0.999, 10.0] to isolate a sign-change bracket near realistic returns
   * before running Newton-Raphson with automatic bisection fallback.
   */
  function calculateIRR(cashflows) {
    if (!Array.isArray(cashflows) || cashflows.length < 2) return null;

    var hasNeg = false;
    var hasPos = false;
    var totalAbs = 0;
    for (var i = 0; i < cashflows.length; i++) {
      var v = cashflows[i];
      if (!Number.isFinite(v)) return null;
      if (v < -1e-9) hasNeg = true;
      if (v > 1e-9) hasPos = true;
      totalAbs += Math.abs(v);
    }
    if (!hasNeg || !hasPos || totalAbs <= 1e-9) return null;

    // Dense grid around typical insurance IRR (-95% to +30%), coarser up to +1000%
    var probes = [-0.999, -0.99, -0.95, -0.90, -0.80, -0.60, -0.40, -0.25, -0.15, -0.08, -0.04, -0.02, -0.01];
    for (var r = 0.0; r <= 0.12 + 1e-9; r += 0.005) {
      probes.push(Number(r.toFixed(4)));
    }
    for (var r2 = 0.14; r2 <= 0.40 + 1e-9; r2 += 0.02) {
      probes.push(Number(r2.toFixed(4)));
    }
    [0.5, 0.75, 1.0, 1.5, 2.0, 3.5, 6.0, 10.0].forEach(function (x) { probes.push(x); });

    // Prefer brackets closest to 0..10% first if multiple sign changes ever exist
    var brackets = [];
    var prevR = probes[0];
    var prevVal = evalNPV(cashflows, prevR).npv;
    if (Math.abs(prevVal) < 1e-10) return prevR;

    for (var p = 1; p < probes.length; p++) {
      var curR = probes[p];
      var curVal = evalNPV(cashflows, curR).npv;
      if (!Number.isFinite(curVal)) continue;
      if (Math.abs(curVal) < 1e-10) return curR;
      if ((prevVal > 0 && curVal < 0) || (prevVal < 0 && curVal > 0)) {
        brackets.push([prevR, curR, prevVal, curVal]);
      }
      prevR = curR;
      prevVal = curVal;
    }

    if (brackets.length === 0) return null;

    // Pick bracket closest to realistic 0.025 rate (avoids spurious deep-negative mathematical roots)
    brackets.sort(function (a, b) {
      var midA = 0.5 * (a[0] + a[1]);
      var midB = 0.5 * (b[0] + b[1]);
      return Math.abs(midA - 0.025) - Math.abs(midB - 0.025);
    });

    var br = brackets[0];
    var lo = br[0];
    var hi = br[1];
    var fLo = br[2];
    var x = 0.5 * (lo + hi);
    var scaleTol = 1e-4 * Math.max(1.0, totalAbs);

    for (var iter = 0; iter < 120; iter++) {
      var res = evalNPV(cashflows, x);
      var f = res.npv;
      var df = res.dnpv;

      if (!Number.isFinite(f)) break;
      if (Math.abs(f) < 1e-9 || Math.abs(hi - lo) < 1e-11) {
        return Math.abs(f) < scaleTol ? x : null;
      }

      if ((f > 0 && fLo > 0) || (f < 0 && fLo < 0)) {
        lo = x;
        fLo = f;
      } else {
        hi = x;
      }

      var nextX = null;
      if (Number.isFinite(df) && Math.abs(df) > 1e-14) {
        var candidate = x - f / df;
        if (candidate > lo && candidate < hi) {
          nextX = candidate;
        }
      }
      if (nextX === null) {
        nextX = 0.5 * (lo + hi);
      }
      if (Math.abs(nextX - x) < 1e-11) {
        var check = evalNPV(cashflows, nextX).npv;
        return Math.abs(check) < scaleTol ? nextX : null;
      }
      x = nextX;
    }

    var finalNpv = evalNPV(cashflows, x).npv;
    return Number.isFinite(finalNpv) && Math.abs(finalNpv) < scaleTol ? x : null;
  }

  function getScenarioRow(row, scenarioKey, realizationRate) {
    var g = row.guaranteed;
    var d = row.dividend;
    if (scenarioKey === 'guaranteed' || !d) {
      return g;
    }
    if (scenarioKey === 'dividend') {
      return d;
    }
    // Simulated realization rate: G + rate * (D - G)
    var rate = Number.isFinite(realizationRate) ? realizationRate : 1.0;
    return {
      cashValue: g.cashValue + rate * (d.cashValue - g.cashValue),
      annualAnnuity: g.annualAnnuity + rate * (d.annualAnnuity - g.annualAnnuity),
      cumulativeAnnuity: g.cumulativeAnnuity + rate * (d.cumulativeAnnuity - g.cumulativeAnnuity),
      totalLiving: g.totalLiving + rate * (d.totalLiving - g.totalLiving),
      deathBenefit: g.deathBenefit + rate * (d.deathBenefit - g.deathBenefit)
    };
  }

  function getScenarioRowPremiums(row, scenarioKey, realizationRate) {
    var g = row.guaranteed || {};
    var d = row.dividend;
    if (scenarioKey === 'guaranteed' || !d) {
      return Number.isFinite(g.cumulativePremium)
        ? { annual: Number(g.annualPremium || 0), cumulative: Number(g.cumulativePremium || 0) }
        : { annual: Number(row.annualPremium || 0), cumulative: Number(row.cumulativePremium || 0) };
    }
    if (scenarioKey === 'dividend') {
      return Number.isFinite(d.cumulativePremium)
        ? { annual: Number(d.annualPremium || 0), cumulative: Number(d.cumulativePremium || 0) }
        : { annual: Number(row.annualPremium || 0), cumulative: Number(row.cumulativePremium || 0) };
    }
    if (Number.isFinite(g.cumulativePremium) && Number.isFinite(d.cumulativePremium)) {
      var rate = Number.isFinite(realizationRate) ? realizationRate : 1.0;
      return {
        annual: Number(g.annualPremium || 0) + rate * (Number(d.annualPremium || 0) - Number(g.annualPremium || 0)),
        cumulative: Number(g.cumulativePremium || 0) + rate * (Number(d.cumulativePremium || 0) - Number(g.cumulativePremium || 0))
      };
    }
    return { annual: Number(row.annualPremium || 0), cumulative: Number(row.cumulativePremium || 0) };
  }

  function buildCashflows(rows, targetIdx, scenarioKey, options) {
    var opts = options || {};
    var premiumTiming = opts.premiumTiming === 'end' ? 'end' : 'start';
    var includeAnnuityFlow = opts.includeAnnuityFlow !== false;
    var realizationRate = Number.isFinite(opts.realizationRate) ? opts.realizationRate : 1.0;

    if (!rows || targetIdx < 0 || targetIdx >= rows.length) return [];
    var targetRow = rows[targetIdx];
    var maxT = Math.max(1, targetRow.policyYear);
    var cf = new Array(maxT + 1).fill(0);

    for (var i = 0; i <= targetIdx; i++) {
      var r = rows[i];
      var y = r.policyYear;
      var premInfo = getScenarioRowPremiums(r, scenarioKey, realizationRate);
      var premTime = premiumTiming === 'start' ? Math.max(0, y - 1) : y;
      if (premTime <= maxT && premInfo.annual > 0) {
        cf[premTime] -= premInfo.annual;
      }

      if (includeAnnuityFlow) {
        var scen = getScenarioRow(r, scenarioKey, realizationRate);
        if (scen.annualAnnuity > 0 && y <= maxT) {
          cf[y] += scen.annualAnnuity;
        }
      }
    }

    var targetScen = getScenarioRow(targetRow, scenarioKey, realizationRate);
    if (includeAnnuityFlow) {
      // Prevent double-counting cumulative annuity already summed in totalLiving!
      var terminalCV;
      if (targetScen.totalLiving > 0 && targetScen.cumulativeAnnuity > 0) {
        terminalCV = Math.max(0, targetScen.totalLiving - targetScen.cumulativeAnnuity);
      } else {
        terminalCV = targetScen.cashValue;
      }
      cf[maxT] += terminalCV;
    } else {
      cf[maxT] += targetScen.totalLiving;
    }

    return cf;
  }

  /**
   * Capital-weighted equivalent simple annualized interest rate (折合单利):
   * Net Profit / Sum(AnnualPremium_i * HoldingYears_i)
   */
  function calculateSimpleRate(rows, targetIdx, totalBenefit, options, scenarioKey) {
    var opts = options || {};
    var premiumTiming = opts.premiumTiming === 'end' ? 'end' : 'start';
    var realizationRate = Number.isFinite(opts.realizationRate) ? opts.realizationRate : 1.0;
    if (!rows || targetIdx < 0 || targetIdx >= rows.length) return null;

    var targetRow = rows[targetIdx];
    var targetYear = targetRow.policyYear;
    var targetPrem = scenarioKey ? getScenarioRowPremiums(targetRow, scenarioKey, realizationRate).cumulative : targetRow.cumulativePremium;
    var cumPrem = targetPrem;
    if (!Number.isFinite(cumPrem) || cumPrem <= 0) return null;

    var weightedCapitalYears = 0;
    for (var i = 0; i <= targetIdx; i++) {
      var r = rows[i];
      var annPrem = scenarioKey ? getScenarioRowPremiums(r, scenarioKey, realizationRate).annual : r.annualPremium;
      if (annPrem > 0) {
        var holding = targetYear - r.policyYear + (premiumTiming === 'start' ? 1 : 0);
        if (holding > 0) {
          weightedCapitalYears += annPrem * holding;
        }
      }
    }

    if (weightedCapitalYears <= 0) {
      // Fallback if annualPremium column wasn't itemized
      weightedCapitalYears = cumPrem * Math.max(1, targetYear);
    }

    var netProfit = totalBenefit - cumPrem;
    return netProfit / weightedCapitalYears;
  }

  function computeRowScenarioMetrics(rows, idx, scenarioKey, options) {
    var row = rows[idx];
    var opts = options || {};
    var realizationRate = Number.isFinite(opts.realizationRate) ? opts.realizationRate : 1.0;
    var scen = getScenarioRow(row, scenarioKey, realizationRate);
    var premInfo = getScenarioRowPremiums(row, scenarioKey, realizationRate);
    var cumPrem = premInfo.cumulative;

    var cashflows = buildCashflows(rows, idx, scenarioKey, opts);
    var irr = calculateIRR(cashflows);
    var simpleRate = calculateSimpleRate(rows, idx, scen.totalLiving, opts, scenarioKey);
    var netProfit = scen.totalLiving - cumPrem;
    var roi = cumPrem > 0 ? netProfit / cumPrem : null;
    var multiple = cumPrem > 0 ? scen.totalLiving / cumPrem : null;

    return {
      annualPremium: premInfo.annual,
      cumulativePremium: cumPrem,
      cashValue: scen.cashValue,
      annualAnnuity: scen.annualAnnuity,
      cumulativeAnnuity: scen.cumulativeAnnuity,
      totalLiving: scen.totalLiving,
      deathBenefit: scen.deathBenefit,
      netProfit: netProfit,
      roi: roi,
      multiple: multiple,
      simpleRate: simpleRate,
      irr: irr
    };
  }

  function findBreakeven(analyzedRows, scenarioKey) {
    for (var i = 0; i < analyzedRows.length; i++) {
      var row = analyzedRows[i];
      var m = row[scenarioKey];
      var refPrem = (m && Number.isFinite(m.cumulativePremium)) ? m.cumulativePremium : row.cumulativePremium;
      if (m && refPrem > 0 && m.totalLiving >= refPrem) {
        return {
          rowIndex: i,
          policyYear: row.policyYear,
          age: row.age,
          totalLiving: m.totalLiving,
          cumulativePremium: refPrem
        };
      }
    }
    return null;
  }

  function selectMilestones(analyzedRows) {
    if (!analyzedRows || !analyzedRows.length) return [];
    var targetYears = [5, 10, 15, 20, 25, 30, 40, 50];
    var targetAges = [60, 65, 70, 75, 80, 85, 90, 100];
    var chosenMap = {};

    analyzedRows.forEach(function (r, idx) {
      if (targetYears.indexOf(r.policyYear) !== -1 ||
          (r.age !== null && targetAges.indexOf(r.age) !== -1) ||
          idx === analyzedRows.length - 1) {
        chosenMap[idx] = r;
      }
    });

    var keys = Object.keys(chosenMap).map(Number).sort(function (a, b) { return a - b; });
    return keys.map(function (k) { return chosenMap[k]; });
  }

  function pickDefaultFocusIndex(analyzedRows) {
    if (!analyzedRows || !analyzedRows.length) return 0;
    for (var i = 0; i < analyzedRows.length; i++) {
      if (analyzedRows[i].age === 80) return i;
    }
    for (var j = 0; j < analyzedRows.length; j++) {
      if (analyzedRows[j].policyYear === 30) return j;
    }
    return analyzedRows.length - 1;
  }

  function analyzeIllustration(parsed, options) {
    var opts = Object.assign({
      premiumTiming: 'start',
      includeAnnuityFlow: true,
      realizationRate: 1.0
    }, options || {});

    var rows = (parsed && parsed.rows) || [];
    var hasDividend = Boolean(parsed && parsed.mapping && parsed.mapping.hasDividend);
    var hasSimulated = hasDividend && Math.abs(opts.realizationRate - 1.0) > 1e-6;

    var analyzedRows = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var gMetrics = computeRowScenarioMetrics(rows, i, 'guaranteed', opts);
      var dMetrics = hasDividend ? computeRowScenarioMetrics(rows, i, 'dividend', opts) : null;
      var sMetrics = hasSimulated ? computeRowScenarioMetrics(rows, i, 'simulated', opts) : null;

      analyzedRows.push({
        rowIndex: i,
        trEl: r.trEl,
        policyYear: r.policyYear,
        age: r.age,
        annualPremium: r.annualPremium,
        cumulativePremium: r.cumulativePremium,
        guaranteed: gMetrics,
        dividend: dMetrics,
        simulated: sMetrics
      });
    }

    var breakeven = {
      guaranteed: findBreakeven(analyzedRows, 'guaranteed'),
      dividend: hasDividend ? findBreakeven(analyzedRows, 'dividend') : null,
      simulated: hasSimulated ? findBreakeven(analyzedRows, 'simulated') : null
    };

    var milestones = selectMilestones(analyzedRows);
    var defaultFocusRowIndex = pickDefaultFocusIndex(analyzedRows);
    var meta = (parsed && parsed.meta) || {};

    var lastRow = analyzedRows.length ? analyzedRows[analyzedRows.length - 1] : null;
    var guarTotalPrem = lastRow && lastRow.guaranteed ? lastRow.guaranteed.cumulativePremium : 0;
    var divTotalPrem = lastRow && lastRow.dividend ? lastRow.dividend.cumulativePremium : 0;
    var defaultTotalPrem = meta.totalPremium || (lastRow ? lastRow.cumulativePremium : 0);

    return {
      options: opts,
      hasDividend: hasDividend,
      hasSimulated: hasSimulated,
      hasAnnuity: Boolean(parsed && parsed.mapping && parsed.mapping.hasAnnuity),
      isInterleavedLayout: Boolean(parsed && parsed.mapping && parsed.mapping.isInterleavedLayout),
      nonGuaranteedLabel: (parsed && parsed.mapping && parsed.mapping.nonGuaranteedLabel) || '红利',
      rows: analyzedRows,
      breakeven: breakeven,
      milestones: milestones,
      defaultFocusRowIndex: defaultFocusRowIndex,
      summary: {
        totalPremium: defaultTotalPrem,
        guaranteedTotalPremium: guarTotalPrem || defaultTotalPrem,
        dividendTotalPremium: divTotalPrem || defaultTotalPrem,
        paymentYears: meta.paymentYears || 0,
        startAge: meta.startAge,
        endAge: meta.endAge,
        maxPolicyYear: meta.maxPolicyYear || (analyzedRows.length ? analyzedRows[analyzedRows.length - 1].policyYear : 0),
        annualPremiumFirst: meta.annualPremiumFirst || (analyzedRows.length ? analyzedRows[0].annualPremium : 0),
        productType: meta.productType || 'savings'
      }
    };
  }

  var api = {
    calculateIRR: calculateIRR,
    buildCashflows: buildCashflows,
    calculateSimpleRate: calculateSimpleRate,
    analyzeIllustration: analyzeIllustration
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.Finance = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
