(function (root) {
  'use strict';

  var Settings = root && root.WonderSIS && root.WonderSIS.Settings
    ? root.WonderSIS.Settings
    : (typeof require !== 'undefined' ? require('./settings.js') : null);

  var parseNumericText = Settings
    ? Settings.parseNumericText
    : function (str) {
        if (typeof str === 'number') return Number.isFinite(str) ? str : 0;
        if (str === null || str === undefined) return 0;
        var cleaned = String(str).replace(/[\s,，￥$¥元%]/g, '').trim();
        if (!cleaned || cleaned === '-' || cleaned === '--' || cleaned === '—' || cleaned === '/') return 0;
        var n = Number(cleaned);
        return Number.isFinite(n) ? n : 0;
      };

  function cleanCellText(cell) {
    if (!cell) return '';
    return String(cell.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isInjectedEl(el) {
    if (!el || !el.classList) return false;
    return el.classList.contains('ws-injected-col') ||
      el.classList.contains('ws-injected-row') ||
      (el.getAttribute && el.getAttribute('data-ws-injected') === '1');
  }

  function getHeaderRows(tableEl) {
    if (!tableEl) return [];
    var rows = [];
    if (tableEl.tHead && tableEl.tHead.rows && tableEl.tHead.rows.length > 0) {
      rows = Array.prototype.slice.call(tableEl.tHead.rows);
    } else if (tableEl.querySelectorAll) {
      var theadTrs = tableEl.querySelectorAll('thead tr');
      if (theadTrs && theadTrs.length > 0) {
        rows = Array.prototype.slice.call(theadTrs);
      } else {
        var allTrs = tableEl.querySelectorAll('tr');
        for (var i = 0; i < allTrs.length; i++) {
          var tr = allTrs[i];
          var hasTh = tr.querySelectorAll && tr.querySelectorAll('th').length > 0;
          if (hasTh) rows.push(tr);
          else break;
        }
      }
    }
    return rows.filter(function (tr) {
      return !isInjectedEl(tr);
    });
  }

  function getBodyRows(tableEl) {
    if (!tableEl) return [];
    var rows = [];
    if (tableEl.tBodies && tableEl.tBodies.length > 0) {
      for (var b = 0; b < tableEl.tBodies.length; b++) {
        var tb = tableEl.tBodies[b];
        if (tb && tb.rows) {
          rows = rows.concat(Array.prototype.slice.call(tb.rows));
        }
      }
    } else if (tableEl.querySelectorAll) {
      var tbodyTrs = tableEl.querySelectorAll('tbody tr');
      if (tbodyTrs && tbodyTrs.length > 0) {
        rows = Array.prototype.slice.call(tbodyTrs);
      } else {
        var all = Array.prototype.slice.call(tableEl.querySelectorAll('tr'));
        var headerCount = getHeaderRows(tableEl).length;
        rows = all.slice(headerCount);
      }
    }
    return rows.filter(function (tr) {
      return !isInjectedEl(tr);
    });
  }

  function getRowCells(tr) {
    if (!tr) return [];
    var list = tr.cells
      ? Array.prototype.slice.call(tr.cells)
      : (tr.children ? Array.prototype.slice.call(tr.children) : []);
    return list.filter(function (cell) {
      return !isInjectedEl(cell);
    });
  }

  function isGuaranteedLabel(text) {
    var s = String(text || '').trim();
    if (!s || /^保证(利益)?_/.test(s)) return false;
    return /^(保证|保证利益|保证利益演示|保证演示|保底|最低保证|低档)$/.test(s) ||
      /保证利益|保证演示|保底|最低保证/.test(s);
  }

  function isNonGuaranteedLabel(text) {
    var s = String(text || '').trim();
    if (!s || isGuaranteedLabel(s)) return false;
    return /^(非保证|红利|红利利益演示|红利演示|演示利益|预期利益|中档|高档|乐观)$/.test(s) ||
      /红利利益演示|演示利益|预期利益|中档|高档|非保证/.test(s);
  }

  function classifyScenarioFromPath(path, hasDividendGroup) {
    for (var i = 0; i < path.length; i++) {
      if (isNonGuaranteedLabel(path[i])) return 'dividend';
      if (isGuaranteedLabel(path[i])) return 'guaranteed';
    }

    var leaf = path.length ? path[path.length - 1] : '';
    var isBaseCol = path.length === 1 &&
      /^(保单年度|年度|被保险人年龄|年龄|周岁|当年度?保险费|当年度?保费|累计保险费|累计保费|年交保费|年缴保费|期交保费|追加保险费|保单管理费)$/.test(leaf);
    if (isBaseCol) return 'base';
    if (/保单年度|被保险人年龄|当年度保险费|累计保险费|期交保险费|追加保险费/.test(leaf) && path.length === 1) return 'base';

    return hasDividendGroup ? 'base' : 'guaranteed';
  }

  function extractMetricLabel(path) {
    for (var i = path.length - 1; i >= 0; i--) {
      if (!isGuaranteedLabel(path[i]) && !isNonGuaranteedLabel(path[i])) {
        return path[i];
      }
    }
    return path.length ? path[path.length - 1] : '';
  }

  function flattenHeaderGrid(tableEl) {
    var headerRows = getHeaderRows(tableEl);
    if (!headerRows.length) {
      return { grid: [], columns: [], headerRowCount: 0 };
    }

    var rowCount = headerRows.length;
    var grid = [];
    for (var r = 0; r < rowCount; r++) {
      grid.push([]);
    }

    for (var rIdx = 0; rIdx < rowCount; rIdx++) {
      var cells = getRowCells(headerRows[rIdx]);
      var colCursor = 0;
      for (var cIdx = 0; cIdx < cells.length; cIdx++) {
        var cell = cells[cIdx];
        while (grid[rIdx][colCursor] !== undefined) {
          colCursor++;
        }
        var rowSpan = parseInt(cell.rowSpan || (cell.getAttribute && cell.getAttribute('rowspan')) || 1, 10);
        var colSpan = parseInt(cell.colSpan || (cell.getAttribute && cell.getAttribute('colspan')) || 1, 10);
        if (!Number.isFinite(rowSpan) || rowSpan < 1) rowSpan = 1;
        if (!Number.isFinite(colSpan) || colSpan < 1) colSpan = 1;
        var text = cleanCellText(cell);

        for (var dr = 0; dr < rowSpan; dr++) {
          var targetRow = rIdx + dr;
          if (targetRow >= rowCount) continue;
          for (var dc = 0; dc < colSpan; dc++) {
            grid[targetRow][colCursor + dc] = text;
          }
        }
        colCursor += colSpan;
      }
    }

    var maxCols = 0;
    for (var r2 = 0; r2 < rowCount; r2++) {
      if (grid[r2].length > maxCols) maxCols = grid[r2].length;
    }

    var hasDividendGroup = false;
    var hasTopLevelDividend = false;
    var sawNonGuaranteedWord = false;
    var sawDividendWord = false;
    for (var r0 = 0; r0 < rowCount; r0++) {
      for (var c0 = 0; c0 < maxCols; c0++) {
        var cellTxt = String(grid[r0][c0] || '');
        if (isNonGuaranteedLabel(cellTxt)) {
          hasDividendGroup = true;
          if (r0 === 0) hasTopLevelDividend = true;
          if (/非保证/.test(cellTxt)) sawNonGuaranteedWord = true;
          if (/红利/.test(cellTxt)) sawDividendWord = true;
        }
      }
    }
    var isInterleavedLayout = hasDividendGroup && !hasTopLevelDividend;
    var nonGuaranteedLabel = (sawNonGuaranteedWord && !sawDividendWord) ? '非保证' : '红利';

    var columns = [];
    for (var col = 0; col < maxCols; col++) {
      var path = [];
      for (var row = 0; row < rowCount; row++) {
        var val = grid[row][col];
        if (val && (path.length === 0 || path[path.length - 1] !== val)) {
          path.push(val);
        }
      }
      var topGroup = grid[0][col] || (path[0] || '');
      var leafLabel = path.length ? path[path.length - 1] : '';
      var metricLabel = extractMetricLabel(path);
      var scenario = classifyScenarioFromPath(path, hasDividendGroup);
      columns.push({
        index: col,
        topGroup: topGroup,
        path: path,
        label: leafLabel,
        leafLabel: leafLabel,
        metricLabel: metricLabel,
        fullLabel: path.join(' / '),
        scenario: scenario
      });
    }

    return {
      grid: grid,
      columns: columns,
      headerRowCount: rowCount,
      hasDividendGroup: hasDividendGroup,
      isInterleavedLayout: isInterleavedLayout,
      nonGuaranteedLabel: nonGuaranteedLabel
    };
  }

  function findFirstCol(columns, predicateList) {
    for (var p = 0; p < predicateList.length; p++) {
      var pred = predicateList[p];
      for (var i = 0; i < columns.length; i++) {
        if (pred(columns[i])) return columns[i].index;
      }
    }
    return null;
  }

  function detectScenarioFields(scenarioCols, isDividend) {
    var result = {
      cashValue: null,
      deathBenefit: null,
      annualAnnuity: null,
      annualAnnuityCols: [],
      cumulativeAnnuity: null,
      totalLiving: null,
      bonusCashValue: null,
      cumulativePremium: null,
      transferPremium: null,
      annualCashDividend: null,
      cumulativeCashDividend: null
    };

    if (!scenarioCols.length) return result;
    var lblOf = function (c) { return c.metricLabel || c.leafLabel || ''; };

    // Bonus cash value (e.g. 累计增额红利的现金价值)
    result.bonusCashValue = findFirstCol(scenarioCols, [
      function (c) { return /增额红利的现金价值|红利现金价值/.test(lblOf(c)); }
    ]);

    // Cash value / surrender value
    // Must NOT match 保证利益_* inside dividend group or 增额红利的现金价值
    var isValidCashValue = function (c) {
      var l = lblOf(c);
      if (/增额红利|红利现金价值|身故|满期|生存总利益|总生存/.test(l)) return false;
      if (/年金(?!险_)/.test(l)) return false;
      if (isDividend && /^保证(利益)?_/.test(l)) return false;
      return true;
    };

    result.cashValue = findFirstCol(scenarioCols, [
      function (c) { return isValidCashValue(c) && /总退保|总现金价值/.test(lblOf(c)) && !/^保证(利益)?_/.test(lblOf(c)); },
      function (c) { return isValidCashValue(c) && /^(退保金|退保给付|现金价值)/.test(lblOf(c)); },
      function (c) { return isValidCashValue(c) && /退保|现金价值/.test(lblOf(c)) && !/^保证(利益)?_/.test(lblOf(c)); },
      function (c) { return isValidCashValue(c) && /退保|现金价值/.test(lblOf(c)); }
    ]);

    // Death benefit
    var isValidDeath = function (c) {
      var l = lblOf(c);
      if (/增额红利|退保|现金价值|年金|满期|生存总利益/.test(l)) return false;
      if (isDividend && /^保证(利益)?_/.test(l)) return false;
      return true;
    };

    result.deathBenefit = findFirstCol(scenarioCols, [
      function (c) { return isValidDeath(c) && /总身故/.test(lblOf(c)) && !/^保证(利益)?_/.test(lblOf(c)); },
      function (c) { return isValidDeath(c) && /^(身故保险金|身故给付)/.test(lblOf(c)); },
      function (c) { return isValidDeath(c) && /身故/.test(lblOf(c)) && !/^保证(利益)?_/.test(lblOf(c)); },
      function (c) { return isValidDeath(c) && /身故/.test(lblOf(c)); }
    ]);

    // Annual annuity / survival benefit (exclude internal transfers to universal account)
    var annualCandidates = scenarioCols.filter(function (c) {
      var l = lblOf(c);
      if (/累计|红利|身故|退保|现金价值|生存总利益|转入|万能|个人账户|进入/.test(l)) return false;
      return /(当年|当年度).*(年金|生存金|满期金|给付)/.test(l) || /^(年金|生存金|满期金)/.test(l);
    });

    if (annualCandidates.length > 0) {
      var aggregate = annualCandidates.filter(function (c) {
        var l = lblOf(c);
        var isSubType = /生存年金|享老年金|关爱金|特别生存金|祝寿金/.test(l) && !/总年金/.test(l);
        return !isSubType;
      });
      if (aggregate.length > 0) {
        result.annualAnnuity = aggregate[0].index;
        result.annualAnnuityCols = [aggregate[0].index];
      } else {
        result.annualAnnuity = annualCandidates[0].index;
        result.annualAnnuityCols = annualCandidates.map(function (c) { return c.index; });
      }
    }

    // Cumulative annuity
    result.cumulativeAnnuity = findFirstCol(scenarioCols, [
      function (c) { return /累计(总)?(年金|生存金|满期金|生存年金|领取)/.test(lblOf(c)) && !/红利/.test(lblOf(c)); },
      function (c) { return /累计.*(年金|满期金|生存金)/.test(lblOf(c)) && !/红利/.test(lblOf(c)); }
    ]);

    // Total living benefit
    result.totalLiving = findFirstCol(scenarioCols, [
      function (c) { return /生存总利益|总生存利益|总生存给付/.test(lblOf(c)); }
    ]);

    // Scenario-specific premiums (e.g. universal rider 转入保险费 & 累计保险费)
    result.cumulativePremium = findFirstCol(scenarioCols, [
      function (c) { return /累计.*(保险费|保费)/.test(lblOf(c)); }
    ]);
    result.transferPremium = findFirstCol(scenarioCols, [
      function (c) { return /转入.*(保险费|保费)/.test(lblOf(c)); }
    ]);

    // Cash dividend columns (for cash-dividend main policies)
    result.annualCashDividend = findFirstCol(scenarioCols, [
      function (c) { return /(当年|当年度).*现金红利/.test(lblOf(c)) && !/累计|转入/.test(lblOf(c)); }
    ]);
    result.cumulativeCashDividend = findFirstCol(scenarioCols, [
      function (c) { return /累计.*现金红利/.test(lblOf(c)) && !/转入/.test(lblOf(c)); }
    ]);

    return result;
  }

  function detectColumnMapping(columns, headerMeta) {
    var lblOf = function (c) { return c.metricLabel || c.leafLabel || ''; };
    var baseCols = columns.filter(function (c) { return c.scenario === 'base'; });
    var searchBase = baseCols.length ? baseCols : columns;

    var policyYear = findFirstCol(searchBase, [
      function (c) { return /^(保单年度|年度)$/.test(lblOf(c)); },
      function (c) { return /保单年度|年度/.test(lblOf(c)); }
    ]);

    var age = findFirstCol(searchBase, [
      function (c) { return /^(被保险人年龄|年龄)$/.test(lblOf(c)); },
      function (c) { return /被保险人年龄|年龄|周岁/.test(lblOf(c)); }
    ]);

    var annualPremium = findFirstCol(searchBase, [
      function (c) { return /^(当年度保险费|当年度保费|年交保费|年缴保费|期交保险费)$/.test(lblOf(c)); },
      function (c) { return /当年.*(保险费|保费)|年交保费|年缴保费|期交保费/.test(lblOf(c)) && !/累计|追加|转入/.test(lblOf(c)); }
    ]);

    var extraPremiumCols = searchBase.filter(function (c) {
      return c.index !== annualPremium && /追加.*(保险费|保费)/.test(lblOf(c));
    }).map(function (c) { return c.index; });

    var cumulativePremium = findFirstCol(baseCols, [
      function (c) { return /^(累计保险费|累计保费)$/.test(lblOf(c)); },
      function (c) { return /累计.*(保险费|保费)|累计已交/.test(lblOf(c)); }
    ]);

    var guaranteedCols = columns.filter(function (c) { return c.scenario === 'guaranteed'; });
    var dividendCols = columns.filter(function (c) { return c.scenario === 'dividend'; });

    var guaranteed = detectScenarioFields(guaranteedCols, false);
    var dividend = detectScenarioFields(dividendCols, true);

    var hasDividend = dividendCols.length > 0 && (dividend.cashValue !== null || dividend.totalLiving !== null);
    var hasAnnuity = Boolean(
      guaranteed.annualAnnuity !== null ||
      guaranteed.cumulativeAnnuity !== null ||
      dividend.annualAnnuity !== null ||
      dividend.cumulativeAnnuity !== null
    );

    // Identify redundant / duplicate / always-zero columns for "精简核心列" view
    var redundantColIndices = [];
    var compactHiddenColIndices = [];
    var hasGuarTotalCV = guaranteedCols.some(function (c) { return /总退保|总现金价值/.test(lblOf(c)); });
    var hasDivTotalCV = dividendCols.some(function (c) { return /总退保|总现金价值/.test(lblOf(c)); });
    var hasUniversalProcessCols = columns.some(function (c) {
      return /初始费用|当年度进入个人账户|持续奖金|保单管理费|风险保险费/.test(lblOf(c));
    });

    columns.forEach(function (c) {
      var lbl = lblOf(c);
      if (/增额红利/.test(lbl) && !/现金价值/.test(lbl)) {
        compactHiddenColIndices.push(c.index);
      }
      if (hasUniversalProcessCols && /初始费用|当年度进入个人账户|持续奖金|保单管理费|风险保险费/.test(lbl)) {
        compactHiddenColIndices.push(c.index);
      }
      if (/个人账户价值/.test(lbl) && (guaranteed.cashValue !== null || dividend.cashValue !== null)) {
        compactHiddenColIndices.push(c.index);
      }
      if (c.scenario === 'guaranteed' && hasGuarTotalCV && /^(年金险|主险|万能险)_.*(退保|现金价值)/.test(lbl)) {
        compactHiddenColIndices.push(c.index);
      }
      if (c.scenario === 'dividend' && hasDivTotalCV && /^(年金险|主险|万能险)_.*(退保|现金价值)/.test(lbl)) {
        compactHiddenColIndices.push(c.index);
      }
      if (c.scenario === 'dividend' && hasDividend && /^保证(利益)?_/.test(lbl)) {
        redundantColIndices.push(c.index);
        return;
      }
      if (c.scenario === 'guaranteed') {
        if (/增额红利|现金红利/.test(lbl)) {
          redundantColIndices.push(c.index);
          return;
        }
        if (/^保证(利益)?_/.test(lbl) &&
            ((/退保|现金价值/.test(lbl) && guaranteed.cashValue !== null && guaranteed.cashValue !== c.index) ||
             (/身故/.test(lbl) && guaranteed.deathBenefit !== null && guaranteed.deathBenefit !== c.index))) {
          redundantColIndices.push(c.index);
        }
      }
    });

    return {
      policyYear: policyYear,
      age: age,
      annualPremium: annualPremium,
      extraPremiumCols: extraPremiumCols,
      cumulativePremium: cumulativePremium,
      guaranteed: guaranteed,
      dividend: dividend,
      hasDividend: hasDividend,
      hasAnnuity: hasAnnuity,
      isInterleavedLayout: Boolean(headerMeta && headerMeta.isInterleavedLayout),
      nonGuaranteedLabel: (headerMeta && headerMeta.nonGuaranteedLabel) || '红利',
      redundantColIndices: redundantColIndices,
      compactHiddenColIndices: compactHiddenColIndices
    };
  }

  function mergeMapping(detected, customMapping) {
    if (!customMapping) return detected;
    var merged = Object.assign({}, detected);
    ['policyYear', 'age', 'annualPremium', 'cumulativePremium'].forEach(function (k) {
      if (customMapping[k] !== undefined) merged[k] = customMapping[k];
    });
    if (customMapping.guaranteed) {
      merged.guaranteed = Object.assign({}, detected.guaranteed, customMapping.guaranteed);
      if (customMapping.guaranteed.annualAnnuity !== undefined && !customMapping.guaranteed.annualAnnuityCols) {
        merged.guaranteed.annualAnnuityCols = customMapping.guaranteed.annualAnnuity !== null
          ? [customMapping.guaranteed.annualAnnuity]
          : [];
      }
    }
    if (customMapping.dividend) {
      merged.dividend = Object.assign({}, detected.dividend, customMapping.dividend);
      if (customMapping.dividend.annualAnnuity !== undefined && !customMapping.dividend.annualAnnuityCols) {
        merged.dividend.annualAnnuityCols = customMapping.dividend.annualAnnuity !== null
          ? [customMapping.dividend.annualAnnuity]
          : [];
      }
    }
    merged.hasDividend = Boolean(
      detected.hasDividend ||
      (merged.dividend && (merged.dividend.cashValue !== null || merged.dividend.totalLiving !== null))
    );
    return merged;
  }

  function readCellNumber(cells, colIdx) {
    if (colIdx === null || colIdx === undefined || colIdx < 0 || colIdx >= cells.length) return 0;
    return parseNumericText(cells[colIdx].textContent);
  }

  function readAnnuityAmount(cells, fieldMap) {
    if (fieldMap.annualAnnuityCols && fieldMap.annualAnnuityCols.length > 0) {
      var sum = 0;
      for (var i = 0; i < fieldMap.annualAnnuityCols.length; i++) {
        sum += readCellNumber(cells, fieldMap.annualAnnuityCols[i]);
      }
      return sum;
    }
    return readCellNumber(cells, fieldMap.annualAnnuity);
  }

  function parseTable(tableEl, customMapping) {
    var headerInfo = flattenHeaderGrid(tableEl);
    var detected = detectColumnMapping(headerInfo.columns, headerInfo);
    var mapping = mergeMapping(detected, customMapping);
    var bodyTrs = getBodyRows(tableEl);

    var rows = [];
    var rawRows = [];
    var prevCumPrem = 0;
    var prevGuarCumPrem = 0;
    var prevDivCumPrem = 0;
    var prevGuarCumAnn = 0;
    var prevDivCumAnn = 0;

    for (var i = 0; i < bodyTrs.length; i++) {
      var tr = bodyTrs[i];
      var cells = getRowCells(tr);
      if (cells.length < 3) continue;

      var rawValues = cells.map(function (c) { return cleanCellText(c); });
      var pyAttr = tr.getAttribute ? parseInt(tr.getAttribute('py'), 10) : NaN;
      var ageAttr = tr.getAttribute ? parseInt(tr.getAttribute('attage'), 10) : NaN;

      var policyYear = mapping.policyYear !== null
        ? Math.round(readCellNumber(cells, mapping.policyYear))
        : (Number.isFinite(pyAttr) ? pyAttr : rows.length + 1);
      if (!policyYear && Number.isFinite(pyAttr)) policyYear = pyAttr;

      // Skip summary/footnote/invalid non-year rows
      if (!Number.isFinite(policyYear) || policyYear <= 0) continue;

      var age = mapping.age !== null
        ? Math.round(readCellNumber(cells, mapping.age))
        : (Number.isFinite(ageAttr) ? ageAttr : null);
      if ((age === null || age === 0) && Number.isFinite(ageAttr) && ageAttr >= 0) {
        if (mapping.age === null || cleanCellText(cells[mapping.age]) === '') {
          age = ageAttr;
        }
      }

      var extraPremSum = 0;
      if (mapping.extraPremiumCols && mapping.extraPremiumCols.length) {
        for (var ep = 0; ep < mapping.extraPremiumCols.length; ep++) {
          extraPremSum += readCellNumber(cells, mapping.extraPremiumCols[ep]);
        }
      }
      var hasBaseAnnPrem = mapping.annualPremium !== null;
      var baseAnnPrem = hasBaseAnnPrem
        ? (readCellNumber(cells, mapping.annualPremium) + extraPremSum)
        : 0;

      var cumPrem = mapping.cumulativePremium !== null
        ? readCellNumber(cells, mapping.cumulativePremium)
        : 0;
      var annPrem = hasBaseAnnPrem
        ? baseAnnPrem
        : Math.max(0, cumPrem - prevCumPrem);

      if (mapping.cumulativePremium === null) {
        cumPrem = prevCumPrem + annPrem;
      }
      prevCumPrem = cumPrem;

      // Guaranteed fields
      var gMap = mapping.guaranteed;
      var gHasScenPrem = gMap.cumulativePremium !== null || gMap.transferPremium !== null;
      var gScenAnnPrem = null;
      var gScenCumPrem = null;
      if (gHasScenPrem) {
        gScenCumPrem = gMap.cumulativePremium !== null
          ? readCellNumber(cells, gMap.cumulativePremium)
          : 0;
        if (gMap.transferPremium !== null) {
          gScenAnnPrem = baseAnnPrem + readCellNumber(cells, gMap.transferPremium);
        } else {
          gScenAnnPrem = Math.max(0, gScenCumPrem - prevGuarCumPrem);
        }
        if (gMap.cumulativePremium === null) {
          gScenCumPrem = prevGuarCumPrem + gScenAnnPrem;
        }
        prevGuarCumPrem = gScenCumPrem;
      }

      var gCV = readCellNumber(cells, gMap.cashValue);
      var gDeath = readCellNumber(cells, gMap.deathBenefit);
      var gCumAnn = gMap.cumulativeAnnuity !== null
        ? readCellNumber(cells, gMap.cumulativeAnnuity)
        : 0;
      var gAnnAnn = (gMap.annualAnnuity !== null || (gMap.annualAnnuityCols && gMap.annualAnnuityCols.length))
        ? readAnnuityAmount(cells, gMap)
        : Math.max(0, gCumAnn - prevGuarCumAnn);
      if (gMap.cumulativeAnnuity === null) {
        gCumAnn = prevGuarCumAnn + gAnnAnn;
      }
      prevGuarCumAnn = gCumAnn;
      var gTotalLiving = gMap.totalLiving !== null
        ? readCellNumber(cells, gMap.totalLiving)
        : (gCV + gCumAnn);

      if (mapping.cumulativePremium === null && gScenCumPrem !== null) {
        annPrem = gScenAnnPrem;
        cumPrem = gScenCumPrem;
      }

      // Dividend / Non-guaranteed fields
      var dData = null;
      if (mapping.hasDividend) {
        var dMap = mapping.dividend;
        var dHasScenPrem = dMap.cumulativePremium !== null || dMap.transferPremium !== null;
        var dScenAnnPrem = null;
        var dScenCumPrem = null;
        if (dHasScenPrem) {
          dScenCumPrem = dMap.cumulativePremium !== null
            ? readCellNumber(cells, dMap.cumulativePremium)
            : 0;
          if (dMap.transferPremium !== null) {
            dScenAnnPrem = baseAnnPrem + readCellNumber(cells, dMap.transferPremium);
          } else {
            dScenAnnPrem = Math.max(0, dScenCumPrem - prevDivCumPrem);
          }
          if (dMap.cumulativePremium === null) {
            dScenCumPrem = prevDivCumPrem + dScenAnnPrem;
          }
          prevDivCumPrem = dScenCumPrem;
        }

        var dCV = dMap.cashValue !== null ? readCellNumber(cells, dMap.cashValue) : gCV;
        var dDeath = dMap.deathBenefit !== null ? readCellNumber(cells, dMap.deathBenefit) : gDeath;
        var dBonusCV = readCellNumber(cells, dMap.bonusCashValue);
        var dCumAnn = dMap.cumulativeAnnuity !== null
          ? readCellNumber(cells, dMap.cumulativeAnnuity)
          : (dMap.cashValue === null ? gCumAnn : 0);
        var dAnnAnn = (dMap.annualAnnuity !== null || (dMap.annualAnnuityCols && dMap.annualAnnuityCols.length))
          ? readAnnuityAmount(cells, dMap)
          : (dMap.cashValue === null ? gAnnAnn : Math.max(0, dCumAnn - prevDivCumAnn));
        if (dMap.cashValue === null && dMap.annualCashDividend !== null) {
          dAnnAnn += readCellNumber(cells, dMap.annualCashDividend);
        }
        if (dMap.cashValue === null && dMap.cumulativeCashDividend !== null) {
          dCumAnn += readCellNumber(cells, dMap.cumulativeCashDividend);
        } else if (dMap.cumulativeAnnuity === null && dMap.cashValue !== null) {
          dCumAnn = prevDivCumAnn + dAnnAnn;
        }
        prevDivCumAnn = dCumAnn;
        var dTotalLiving = dMap.totalLiving !== null
          ? readCellNumber(cells, dMap.totalLiving)
          : (dCV + dCumAnn);

        dData = {
          cashValue: dCV,
          annualAnnuity: dAnnAnn,
          cumulativeAnnuity: dCumAnn,
          totalLiving: dTotalLiving,
          deathBenefit: dDeath,
          bonusCashValue: dBonusCV
        };
        if (dScenCumPrem !== null) {
          dData.annualPremium = dScenAnnPrem;
          dData.cumulativePremium = dScenCumPrem;
        }
      }

      var gData = {
        cashValue: gCV,
        annualAnnuity: gAnnAnn,
        cumulativeAnnuity: gCumAnn,
        totalLiving: gTotalLiving,
        deathBenefit: gDeath
      };
      if (gScenCumPrem !== null) {
        gData.annualPremium = gScenAnnPrem;
        gData.cumulativePremium = gScenCumPrem;
      }

      rawRows.push(rawValues);
      rows.push({
        rowIndex: rows.length,
        trEl: tr,
        policyYear: policyYear,
        age: age,
        annualPremium: annPrem,
        cumulativePremium: cumPrem,
        guaranteed: gData,
        dividend: dData
      });
    }

    var paymentYears = 0;
    for (var j = 0; j < rows.length; j++) {
      if (rows[j].annualPremium > 0) paymentYears++;
    }
    var lastRow = rows.length ? rows[rows.length - 1] : null;
    var firstRow = rows.length ? rows[0] : null;

    var meta = {
      startAge: firstRow ? firstRow.age : null,
      endAge: lastRow ? lastRow.age : null,
      maxPolicyYear: lastRow ? lastRow.policyYear : 0,
      totalPremium: lastRow ? lastRow.cumulativePremium : 0,
      annualPremiumFirst: firstRow ? firstRow.annualPremium : 0,
      paymentYears: paymentYears,
      productType: mapping.hasAnnuity ? 'annuity' : 'savings'
    };

    return {
      columns: headerInfo.columns,
      headerGrid: headerInfo.grid,
      headerRowCount: headerInfo.headerRowCount,
      mapping: mapping,
      rows: rows,
      rawRows: rawRows,
      meta: meta
    };
  }

  function extractProposalMetadata(doc) {
    var d = doc || (typeof document !== 'undefined' ? document : null);
    var result = {
      title: '',
      policyholder: null,
      insured: null,
      plans: [],
      advisor: null
    };
    if (!d) return result;

    // Customer info tab (#nojtxId)
    var custCards = d.querySelectorAll('#customerDetailId > ul.newCustomer > li');
    custCards.forEach(function (li) {
      var identityEl = li.querySelector('.info .identity');
      var role = identityEl ? cleanCellText(identityEl) : '';
      var textSpans = li.querySelectorAll('p');
      var info = { role: role, name: '', gender: '', age: '', job: '', relation: '' };
      textSpans.forEach(function (p) {
        var txt = cleanCellText(p);
        var span = p.querySelector('span');
        var val = span ? cleanCellText(span) : '';
        if (txt.indexOf('姓名') !== -1) info.name = val;
        else if (txt.indexOf('性别') !== -1) info.gender = val;
        else if (txt.indexOf('年龄') !== -1) info.age = val;
        else if (txt.indexOf('职业') !== -1) info.job = val;
        else if (txt.indexOf('关系') !== -1) info.relation = val;
      });
      if (role.indexOf('投保') !== -1) result.policyholder = info;
      else if (role.indexOf('被保') !== -1) result.insured = info;
    });

    // Contract plans table (#bxjhDeId)
    var planRows = d.querySelectorAll('table#contractPlan tbody#bxjhDeId tr');
    planRows.forEach(function (tr) {
      if (tr.classList.contains('contractTitle') || tr.classList.contains('yearPayment')) return;
      var tds = tr.querySelectorAll('td');
      if (tds.length >= 4) {
        var pName = cleanCellText(tds[0].querySelector('p') || tds[0]);
        if (pName) {
          result.plans.push({
            name: pName,
            sumAssured: cleanCellText(tds[1]),
            annualPremium: cleanCellText(tds[2]),
            paymentTerm: cleanCellText(tds[3]),
            coverageTerm: tds[4] ? cleanCellText(tds[4]) : ''
          });
        }
      }
    });

    if (result.plans.length > 0) {
      result.title = result.plans[0].name;
    }

    // Cover page advisor info (#jysrId)
    var advLis = d.querySelectorAll('#jysrId li');
    if (advLis.length > 0) {
      result.advisor = Array.prototype.slice.call(advLis).map(cleanCellText).filter(Boolean).join(' · ');
    }

    return result;
  }

  var api = {
    flattenHeaderGrid: flattenHeaderGrid,
    detectColumnMapping: detectColumnMapping,
    parseTable: parseTable,
    extractProposalMetadata: extractProposalMetadata
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.TableParser = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
