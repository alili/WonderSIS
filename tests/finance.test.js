'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var TableParser = require('../src/core/table-parser.js');
var Finance = require('../src/core/finance.js');
var fixtures = require('./fixtures/aia-tables.js');

test('TableParser: accurately parses Fixture A (23 cols, 3-row header, Annuity + Dividend)', function () {
  var tableEl = fixtures.createTableFromHtml(fixtures.FIXTURE_A_HTML);
  var parsed = TableParser.parseTable(tableEl);

  assert.equal(parsed.columns.length, 23);
  assert.equal(parsed.headerRowCount, 3);
  assert.equal(parsed.mapping.hasDividend, true);
  assert.equal(parsed.mapping.hasAnnuity, true);

  assert.equal(parsed.mapping.policyYear, 0);
  assert.equal(parsed.mapping.age, 1);
  assert.equal(parsed.mapping.annualPremium, 2);
  assert.equal(parsed.mapping.cumulativePremium, 3);

  // Dividend scenario indices
  assert.equal(parsed.mapping.dividend.cashValue, 7);       // 总退保给付（总现金价值）
  assert.equal(parsed.mapping.dividend.deathBenefit, 8);    // 总身故给付
  assert.equal(parsed.mapping.dividend.annualAnnuity, 11);  // 当年度总年金/满期金给付 (aggregate, not sub-col 9/10)
  assert.equal(parsed.mapping.dividend.cumulativeAnnuity, 12);
  assert.equal(parsed.mapping.dividend.totalLiving, 13);

  // Guaranteed scenario indices
  assert.equal(parsed.mapping.guaranteed.cashValue, 16);    // 退保金（现金价值）
  assert.equal(parsed.mapping.guaranteed.deathBenefit, 17); // 身故保险金
  assert.equal(parsed.mapping.guaranteed.annualAnnuity, 20);// 当年度年金/满期金 (aggregate)
  assert.equal(parsed.mapping.guaranteed.cumulativeAnnuity, 21);
  assert.equal(parsed.mapping.guaranteed.totalLiving, 22);

  assert.equal(parsed.rows.length, 36);
  var row9 = parsed.rows[8];
  assert.equal(row9.policyYear, 9);
  assert.equal(row9.age, 60);
  assert.equal(row9.dividend.cashValue, 1590120);
  assert.equal(row9.dividend.annualAnnuity, 72626);
  assert.equal(row9.dividend.cumulativeAnnuity, 208005);
  assert.equal(row9.dividend.totalLiving, 1798125);
});

test('TableParser: accurately parses Fixture B (18 cols, 2-row header, excludes duplicate 保证利益_* cols)', function () {
  var tableEl = fixtures.createTableFromHtml(fixtures.FIXTURE_B_HTML);
  var parsed = TableParser.parseTable(tableEl);

  assert.equal(parsed.columns.length, 18);
  assert.equal(parsed.headerRowCount, 2);
  assert.equal(parsed.mapping.hasDividend, true);
  assert.equal(parsed.mapping.hasAnnuity, false);

  // Must pick dividend total CV (col 5), NOT 保证利益_退保金（现金价值）(col 10) or 累计增额红利的现金价值 (col 8)
  assert.equal(parsed.mapping.dividend.deathBenefit, 4);
  assert.equal(parsed.mapping.dividend.cashValue, 5);
  assert.equal(parsed.mapping.dividend.bonusCashValue, 8);

  // Guaranteed CV col 12 (总退保金)
  assert.equal(parsed.mapping.guaranteed.deathBenefit, 11);
  assert.equal(parsed.mapping.guaranteed.cashValue, 12);

  // Redundant cols include cols 9, 10 (保证利益_* under 红利) and cols 13, 14, 15, 16, 17 under 保证
  assert.ok(parsed.mapping.redundantColIndices.indexOf(9) !== -1);
  assert.ok(parsed.mapping.redundantColIndices.indexOf(10) !== -1);
  assert.ok(parsed.mapping.redundantColIndices.indexOf(13) !== -1);

  assert.equal(parsed.rows.length, 75);
  var y75 = parsed.rows[74];
  assert.equal(y75.policyYear, 75);
  assert.equal(y75.age, 104);
  assert.equal(y75.dividend.totalLiving, 7135567);
  assert.equal(y75.guaranteed.totalLiving, 2943600);
});

test('TableParser: parses Fixture C (traditional single-scenario 1-row header)', function () {
  var tableEl = fixtures.createTableFromHtml(fixtures.FIXTURE_C_HTML);
  var parsed = TableParser.parseTable(tableEl);

  assert.equal(parsed.columns.length, 6);
  assert.equal(parsed.mapping.hasDividend, false);
  assert.equal(parsed.mapping.hasAnnuity, false);
  assert.equal(parsed.mapping.guaranteed.cashValue, 4);
  assert.equal(parsed.mapping.guaranteed.deathBenefit, 5);
  assert.equal(parsed.rows.length, 6);
  assert.equal(parsed.rows[5].guaranteed.totalLiving, 375000);
});

test('Finance.calculateIRR: matches closed-form financial solutions and rejects invalid streams', function () {
  // 1-year +10% lump sum
  var r1 = Finance.calculateIRR([-100, 110]);
  assert.ok(Math.abs(r1 - 0.10) < 1e-6);

  // 1-year loss -78.55% (similar to Year 1 Whole-Life surrender value)
  var rLoss = Finance.calculateIRR([-300000, 64341]);
  assert.ok(Math.abs(rLoss - (64341 / 300000 - 1)) < 1e-6);

  // Exact breakeven 0%
  var rZero = Finance.calculateIRR([-100, -100, 200]);
  assert.ok(Math.abs(rZero - 0.0) < 1e-6);

  // 3-pay level IRR: -100 at t=0,1,2 -> 330.651 at t=3 => r = 5%
  var target = 100 * Math.pow(1.05, 3) + 100 * Math.pow(1.05, 2) + 100 * 1.05;
  var r3 = Finance.calculateIRR([-100, -100, -100, target]);
  assert.ok(Math.abs(r3 - 0.05) < 1e-6);

  // Invalid streams (all negative or empty)
  assert.equal(Finance.calculateIRR([-100, -100]), null);
  assert.equal(Finance.calculateIRR([0, 0, 0]), null);
});

test('Finance.analyzeIllustration: Fixture B Year 75 matches actuarial IRR and simple rate', function () {
  var tableEl = fixtures.createTableFromHtml(fixtures.FIXTURE_B_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed, { premiumTiming: 'start' });

  var y75 = analysis.rows[74];
  // Expected dividend IRR ~ 2.84%, guaranteed IRR ~ 1.61%, dividend simple rate ~ 9.36%
  assert.ok(Math.abs(y75.dividend.irr - 0.02838) < 0.0005, 'dividend IRR was ' + y75.dividend.irr);
  assert.ok(Math.abs(y75.guaranteed.irr - 0.01614) < 0.0005, 'guaranteed IRR was ' + y75.guaranteed.irr);
  assert.ok(Math.abs(y75.dividend.simpleRate - 0.093627) < 0.0005, 'simple rate was ' + y75.dividend.simpleRate);

  // Breakeven detection
  assert.ok(analysis.breakeven.dividend !== null);
  assert.equal(analysis.breakeven.dividend.policyYear, 6);
  assert.ok(analysis.breakeven.guaranteed !== null);
  assert.equal(analysis.breakeven.guaranteed.policyYear, 7);
});

test('Finance.buildCashflows & realizationRate: Fixture A annuity avoids maturity double-counting and blends cleanly', function () {
  var tableEl = fixtures.createTableFromHtml(fixtures.FIXTURE_A_HTML);
  var parsed = TableParser.parseTable(tableEl);

  // Row 9 (index 8): totalLiving 1,798,125 - cumulativeAnnuity 208,005 = 1,590,120 terminal CV
  var cf9 = Finance.buildCashflows(parsed.rows, 8, 'dividend', { premiumTiming: 'start', includeAnnuityFlow: true });
  assert.equal(cf9.length, 10);
  assert.equal(cf9[0], -1510731.5);
  assert.equal(cf9[9], 72626 + 1590120);

  // Row 36 (index 35): totalLiving 2,545,025 equals cumulativeAnnuity 2,545,025 -> terminalCV = 0 (no double count of 8,461)
  var cf36 = Finance.buildCashflows(parsed.rows, 35, 'dividend', { premiumTiming: 'start', includeAnnuityFlow: true });
  assert.equal(cf36.length, 37);
  assert.equal(cf36[36], 108781);

  // Realization rate blending (0% == guaranteed, 50% == midpoint, 100% == dividend)
  var a50 = Finance.analyzeIllustration(parsed, { realizationRate: 0.5 });
  assert.equal(a50.hasSimulated, true);
  var row9 = a50.rows[8];
  var expectedMid = 0.5 * (row9.guaranteed.totalLiving + row9.dividend.totalLiving);
  assert.ok(Math.abs(row9.simulated.totalLiving - expectedMid) < 1e-6);

  var a0 = Finance.analyzeIllustration(parsed, { realizationRate: 0.0 });
  assert.ok(Math.abs(a0.rows[8].simulated.totalLiving - a0.rows[8].guaranteed.totalLiving) < 1e-6);
});
