'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var path = require('node:path');

var Settings = require('../src/core/settings.js');
var TableParser = require('../src/core/table-parser.js');
var Finance = require('../src/core/finance.js');
var fixtures = require('./fixtures/aia-tables.js');

global.window = global;
global.WonderSIS = {
  Settings: Settings,
  TableParser: TableParser,
  Finance: Finance
};

var BenefitTableEnhancer = require('../src/features/benefit-table-enhancer.js');

var ROOT = path.resolve(__dirname, '..');

function makeClassList(classStr) {
  var set = new Set(String(classStr || '').split(/\s+/).filter(Boolean));
  return {
    contains: function (c) { return set.has(c); },
    add: function () {
      for (var i = 0; i < arguments.length; i++) {
        if (arguments[i]) set.add(arguments[i]);
      }
    },
    remove: function () {
      for (var i = 0; i < arguments.length; i++) {
        set.delete(arguments[i]);
      }
    },
    toggle: function (c, force) {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c);
        return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return Boolean(force);
    }
  };
}

function matchesSelector(el, sel) {
  sel = sel.trim();
  if (!el || !el.tagName) return false;
  var attrRules = [];
  var notRules = [];
  sel = sel.replace(/:not\(([^)]+)\)/g, function (_, inner) {
    notRules.push(inner);
    return '';
  });
  sel = sel.replace(/\[([a-zA-Z0-9_-]+)(?:=["']?([^"'\]]*)["']?)?\]/g, function (_, k, v) {
    attrRules.push({ k: k, v: v });
    return '';
  });
  var tagMatch = /^([a-zA-Z0-9_-]+)/.exec(sel);
  if (tagMatch) {
    if (el.tagName !== tagMatch[1].toUpperCase()) return false;
    sel = sel.slice(tagMatch[0].length);
  }
  var clsMatches = sel.match(/\.([a-zA-Z0-9_-]+)/g) || [];
  for (var i = 0; i < clsMatches.length; i++) {
    if (!el.classList.contains(clsMatches[i].slice(1))) return false;
  }
  for (var j = 0; j < attrRules.length; j++) {
    var rule = attrRules[j];
    var dataKey = rule.k.indexOf('data-') === 0
      ? rule.k.slice(5).replace(/-([a-z])/g, function (_, ch) { return ch.toUpperCase(); })
      : null;
    var val = dataKey && el.dataset && el.dataset[dataKey] !== undefined
      ? el.dataset[dataKey]
      : (el.attrs ? el.attrs[rule.k.toLowerCase()] : undefined);
    if (val === undefined || val === null) return false;
    if (rule.v !== undefined && String(val) !== rule.v) return false;
  }
  for (var k = 0; k < notRules.length; k++) {
    if (matchesSelector(el, notRules[k])) return false;
  }
  return true;
}

function makeMockElement(tagName, attrs, textContent) {
  var styleMap = {};
  var el = {
    nodeType: 1,
    tagName: tagName.toUpperCase(),
    attrs: attrs || {},
    textContent: textContent || '',
    children: [],
    parentNode: null,
    dataset: {},
    classList: makeClassList((attrs && attrs['class']) || ''),
    style: {
      setProperty: function (k, v) { styleMap[k] = String(v); },
      getPropertyValue: function (k) { return styleMap[k] || ''; }
    },
    getAttribute: function (k) {
      var val = this.attrs[String(k).toLowerCase()];
      return val !== undefined ? String(val) : null;
    },
    setAttribute: function (k, v) {
      this.attrs[String(k).toLowerCase()] = String(v);
      if (k.toLowerCase() === 'class') this.classList = makeClassList(v);
      if (k.toLowerCase() === 'colspan') this.colSpan = parseInt(v, 10);
      if (k.toLowerCase() === 'rowspan') this.rowSpan = parseInt(v, 10);
    },
    getBoundingClientRect: function () { return { width: 80, height: 32 }; },
    appendChild: function (child) {
      child.parentNode = this;
      this.children.push(child);
      if (this.tagName === 'TR' && (child.tagName === 'TH' || child.tagName === 'TD')) {
        if (!this.cells) this.cells = [];
        this.cells.push(child);
      }
      return child;
    },
    insertBefore: function (newNode, refNode) {
      if (!refNode) return this.appendChild(newNode);
      var idx = this.children.indexOf(refNode);
      if (idx === -1) return this.appendChild(newNode);
      newNode.parentNode = this;
      this.children.splice(idx, 0, newNode);
      if (this.tagName === 'TR' && (newNode.tagName === 'TH' || newNode.tagName === 'TD')) {
        this.cells = this.children.filter(function (c) { return c.tagName === 'TH' || c.tagName === 'TD'; });
      }
      return newNode;
    },
    removeChild: function (child) {
      var idx = this.children.indexOf(child);
      if (idx !== -1) {
        this.children.splice(idx, 1);
        child.parentNode = null;
        if (this.tagName === 'TR') {
          this.cells = this.children.filter(function (c) { return c.tagName === 'TH' || c.tagName === 'TD'; });
        }
      }
      return child;
    },
    querySelectorAll: function (selector) {
      var selectors = selector.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      var results = [];
      var seen = new Set();
      selectors.forEach(function (single) {
        var parts = single.split(/\s+/);
        function walk(node, ancestorChain) {
          if (!node || !node.children) return;
          node.children.forEach(function (ch) {
            if (matchesSelector(ch, parts[parts.length - 1])) {
              var ok = true;
              if (parts.length > 1) {
                var aIdx = ancestorChain.length - 1;
                for (var p = parts.length - 2; p >= 0; p--) {
                  while (aIdx >= 0 && !matchesSelector(ancestorChain[aIdx], parts[p])) {
                    aIdx--;
                  }
                  if (aIdx < 0) { ok = false; break; }
                  aIdx--;
                }
              }
              if (ok && !seen.has(ch)) {
                seen.add(ch);
                results.push(ch);
              }
            }
            walk(ch, ancestorChain.concat([ch]));
          });
        }
        walk(el, []);
      });
      return results;
    },
    querySelector: function (selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
  };
  Object.defineProperty(el, 'nextSibling', {
    get: function () {
      if (!this.parentNode) return null;
      var siblings = this.parentNode.children;
      var i = siblings.indexOf(this);
      return i !== -1 && i + 1 < siblings.length ? siblings[i + 1] : null;
    }
  });
  Object.defineProperty(el, 'className', {
    get: function () { return this.attrs['class'] || ''; },
    set: function (v) {
      this.attrs['class'] = String(v || '');
      this.classList = makeClassList(v);
    }
  });
  if (attrs && attrs.rowspan) el.rowSpan = parseInt(attrs.rowspan, 10);
  if (attrs && attrs.colspan) el.colSpan = parseInt(attrs.colspan, 10);
  return el;
}

function buildDomTable(html) {
  var tableEl = makeMockElement('table', {});
  var tHead = makeMockElement('thead', {});
  tHead.rows = [];
  var tBody = makeMockElement('tbody', {});
  tBody.rows = [];
  tableEl.tHead = tHead;
  tableEl.tBodies = [tBody];
  tableEl.appendChild(tHead);
  tableEl.appendChild(tBody);

  function parseAttrs(attrStr) {
    var attrs = {};
    var re = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
    var m;
    while ((m = re.exec(attrStr || '')) !== null) {
      attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : m[4]);
    }
    return attrs;
  }

  function decodeHtml(str) {
    return String(str || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function parseSection(sectionHtml, parentEl, rowsArr) {
    var trRegex = /<tr([^>]*)>([\s\S]*?)<\/tr>/gi;
    var trMatch;
    while ((trMatch = trRegex.exec(sectionHtml)) !== null) {
      var tr = makeMockElement('tr', parseAttrs(trMatch[1]));
      tr.cells = [];
      var cellRegex = /<(th|td)([^>]*)>([\s\S]*?)<\/\1>/gi;
      var cMatch;
      while ((cMatch = cellRegex.exec(trMatch[2])) !== null) {
        var cell = makeMockElement(cMatch[1], parseAttrs(cMatch[2]), decodeHtml(cMatch[3]));
        tr.appendChild(cell);
      }
      parentEl.appendChild(tr);
      rowsArr.push(tr);
    }
  }

  var theadMatch = /<thead[^>]*>([\s\S]*?)<\/thead>/i.exec(html);
  var tbodyMatch = /<tbody[^>]*>([\s\S]*?)<\/tbody>/i.exec(html);
  if (theadMatch) parseSection(theadMatch[1], tHead, tHead.rows);
  if (tbodyMatch) parseSection(tbodyMatch[1], tBody, tBody.rows);
  return tableEl;
}

function setupMockDocument() {
  global.document = {
    createElement: function (tag) {
      return makeMockElement(tag, {});
    }
  };
}

test('BenefitTableEnhancer injects IRR/单利 immediately right of total column and marks breakeven by color only (Fixture A)', function () {
  setupMockDocument();
  var tableEl = buildDomTable(fixtures.FIXTURE_A_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed, { premiumTiming: 'start', includeAnnuityFlow: true, realizationRate: 1.0 });

  BenefitTableEnhancer._annotateTableCells(tableEl);
  BenefitTableEnhancer._syncInjectedTableColumns(tableEl, parsed, analysis, true);

  // In Fixture A, row 1 of thead has 红利 生存总利益 (index 13) followed by 保证 当年度增额红利 (index 14).
  // Injected 红利IRR & 红利单利 must appear immediately after 红利 生存总利益, before 保证 当年度增额红利!
  var hdrRow1Labels = tableEl.tHead.rows[1].children.map(function (c) { return c.textContent; });
  var divTotalIdx = hdrRow1Labels.indexOf('生存总利益');
  assert.ok(divTotalIdx !== -1);
  assert.equal(hdrRow1Labels[divTotalIdx + 1], '红利IRR');
  assert.equal(hdrRow1Labels[divTotalIdx + 2], '红利单利');
  assert.equal(hdrRow1Labels[divTotalIdx + 3], '当年度增额红利');

  // Guaranteed IRR & 单利 must appear immediately after 保证 生存总利益 (at the end of guaranteed group)
  var lastIdx = hdrRow1Labels.lastIndexOf('生存总利益');
  assert.equal(hdrRow1Labels[lastIdx + 1], '保证IRR');
  assert.equal(hdrRow1Labels[lastIdx + 2], '保证单利');

  // Group headers in row 0 must expand their colSpan by 2 each
  var divGroupTh = tableEl.tHead.rows[0].children[4];
  var guarGroupTh = tableEl.tHead.rows[0].children[5];
  assert.equal(divGroupTh.textContent, '红利利益演示');
  assert.equal(divGroupTh.colSpan, 12);
  assert.equal(guarGroupTh.textContent, '保证利益演示');
  assert.equal(guarGroupTh.colSpan, 11);

  // Body rows must match header column count (23 + 4 = 27) and place IRR right after col 13 and col 22
  var firstBodyRow = tableEl.tBodies[0].rows[0];
  assert.equal(firstBodyRow.children.length, 27);
  assert.equal(firstBodyRow.children[13].textContent, '1,043,681');
  assert.ok(firstBodyRow.children[14].classList.contains('ws-injected-col'));
  assert.ok(firstBodyRow.children[15].classList.contains('ws-injected-col'));
  assert.equal(firstBodyRow.children[24].textContent, '1,026,690');
  assert.ok(firstBodyRow.children[25].classList.contains('ws-injected-col'));
  assert.ok(firstBodyRow.children[26].classList.contains('ws-injected-col'));

  // Negative IRR / simpleRate in injected table columns must render '-' without digits, while positive values show %
  assert.equal(firstBodyRow.children[14].textContent, '-');
  assert.equal(firstBodyRow.children[15].textContent, '-');
  assert.equal(firstBodyRow.children[25].textContent, '-');
  assert.equal(firstBodyRow.children[26].textContent, '-');
  var lastBodyRow = tableEl.tBodies[0].rows[tableEl.tBodies[0].rows.length - 1];
  assert.match(lastBodyRow.children[14].textContent, /^\d+\.\d{2}%$/);
  assert.match(lastBodyRow.children[15].textContent, /^\d+\.\d{2}%$/);

  // Breakeven row must use ws-row-breakeven color class ONLY, with NO .ws-be-badge or '回本' text
  var beRows = tableEl.querySelectorAll('tr.ws-row-breakeven');
  assert.ok(beRows.length >= 1, 'Expected at least one breakeven row');
  assert.equal(tableEl.querySelectorAll('.ws-be-badge').length, 0, 'Must not inject .ws-be-badge');
  beRows.forEach(function (tr) {
    assert.equal(tr.textContent.indexOf('回本'), -1, 'Must not contain 回本 text in table row');
  });

  // Clearing injected cols restores original colSpans
  BenefitTableEnhancer._clearInjectedCols(tableEl);
  assert.equal(divGroupTh.colSpan, 10);
  assert.equal(guarGroupTh.colSpan, 9);
  assert.equal(firstBodyRow.children.length, 23);
});

test('BenefitTableEnhancer places IRR right of cashValue in Fixture B and filters column presets properly', function () {
  setupMockDocument();
  var tableEl = buildDomTable(fixtures.FIXTURE_B_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed, { premiumTiming: 'start', includeAnnuityFlow: true, realizationRate: 1.0 });

  BenefitTableEnhancer._annotateTableCells(tableEl);
  BenefitTableEnhancer._syncInjectedTableColumns(tableEl, parsed, analysis, true);

  // Fixture B: dividend cashValue is col 5 (总退保金（总现金价值）), guaranteed cashValue is col 12
  var hdrRow1Labels = tableEl.tHead.rows[1].children.map(function (c) { return c.textContent; });
  var firstCvIdx = hdrRow1Labels.indexOf('总退保金（总现金价值）');
  assert.equal(hdrRow1Labels[firstCvIdx + 1], '红利IRR');
  assert.equal(hdrRow1Labels[firstCvIdx + 2], '红利单利');
  assert.equal(hdrRow1Labels[firstCvIdx + 3], '当年度增额红利');

  var secondCvIdx = hdrRow1Labels.lastIndexOf('总退保金（总现金价值）');
  assert.equal(hdrRow1Labels[secondCvIdx + 1], '保证IRR');
  assert.equal(hdrRow1Labels[secondCvIdx + 2], '保证单利');

  // Column preset: 'dividend' hides guaranteed original & injected cols and updates group colSpans
  BenefitTableEnhancer._applyTableColumnView(tableEl, parsed, 'dividend');
  var divGroupTh = tableEl.tHead.rows[0].children[4];
  var guarGroupTh = tableEl.tHead.rows[0].children[5];
  assert.equal(divGroupTh.classList.contains('ws-col-hidden'), false);
  // 5 non-redundant dividend cols + 2 injected dividend cols = 7
  assert.equal(divGroupTh.colSpan, 7);
  assert.equal(guarGroupTh.classList.contains('ws-col-hidden'), true);

  var bodyRow0 = tableEl.tBodies[0].rows[0];
  var visibleBodyCells = bodyRow0.children.filter(function (td) { return !td.classList.contains('ws-col-hidden'); });
  // 4 base cols + 7 dividend cols = 11 visible cells
  assert.equal(visibleBodyCells.length, 11);

  // Column preset: 'guaranteed' hides dividend original & injected cols
  BenefitTableEnhancer._applyTableColumnView(tableEl, parsed, 'guaranteed');
  assert.equal(divGroupTh.classList.contains('ws-col-hidden'), true);
  assert.equal(guarGroupTh.classList.contains('ws-col-hidden'), false);
  // 2 non-redundant guaranteed cols + 2 injected guaranteed cols = 4
  assert.equal(guarGroupTh.colSpan, 4);

  // Column preset: 'compact' (精简核心列) hides 当年度增额红利 & 累计增额红利 while keeping 累计增额红利的现金价值
  BenefitTableEnhancer._applyTableColumnView(tableEl, parsed, 'compact');
  assert.equal(divGroupTh.classList.contains('ws-col-hidden'), false);
  assert.equal(divGroupTh.colSpan, 5);
  assert.equal(guarGroupTh.colSpan, 4);
  assert.equal(bodyRow0.querySelector('td[data-ws-col="6"]').classList.contains('ws-col-hidden'), true);
  assert.equal(bodyRow0.querySelector('td[data-ws-col="7"]').classList.contains('ws-col-hidden'), true);
  assert.equal(bodyRow0.querySelector('td[data-ws-col="8"]').classList.contains('ws-col-hidden'), false);
});

test('wondersis-theme.css overrides table cell/row display for .ws-col-hidden and .ws-row-hidden', function () {
  var css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(css.includes('th.ws-col-hidden'), 'theme.css must override th display for .ws-col-hidden');
  assert.ok(css.includes('td.ws-col-hidden'), 'theme.css must override td display for .ws-col-hidden');
  assert.ok(css.includes('tr.ws-row-hidden'), 'theme.css must override tr display for .ws-row-hidden');
  assert.ok(css.includes('tbody.myRedActive tr.ws-row-breakeven td'), 'breakeven row color must beat 5n+5 zebra striping');
});

test('BenefitTableEnhancer does not display 演示口径：中档红利 badge', function () {
  var enhancerSrc = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  assert.equal(enhancerSrc.indexOf('演示口径：中档红利'), -1);
});

test('Compliance: no 回本 text exists anywhere in src/ or popup/ and range slider is draggable', function () {
  function walkFiles(dir) {
    var out = [];
    fs.readdirSync(dir, { withFileTypes: true }).forEach(function (ent) {
      var full = path.join(dir, ent.name);
      if (ent.isDirectory()) out = out.concat(walkFiles(full));
      else if (/\.(js|html|css|json)$/.test(ent.name)) out.push(full);
    });
    return out;
  }
  var files = walkFiles(path.join(ROOT, 'src')).concat(walkFiles(path.join(ROOT, 'popup')));
  files.forEach(function (f) {
    var content = fs.readFileSync(f, 'utf8');
    assert.equal(content.indexOf('回本'), -1, 'Compliance violation: found 回本 in ' + path.relative(ROOT, f));
  });

  var compCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');
  assert.ok(compCss.includes('pointer-events: auto !important'), 'range slider must enforce pointer-events: auto');
  assert.ok(compCss.includes('touch-action: none !important'), 'range slider must enforce touch-action: none');
});

test('computeTableSignature ignores injected IRR/单利 columns so suite state does not reset', function () {
  setupMockDocument();
  [fixtures.FIXTURE_A_HTML, fixtures.FIXTURE_B_HTML, fixtures.FIXTURE_C_HTML].forEach(function (html) {
    var tableEl = buildDomTable(html);
    var sigBefore = BenefitTableEnhancer._computeTableSignature(tableEl);
    var parsed = TableParser.parseTable(tableEl);
    var analysis = Finance.analyzeIllustration(parsed, { premiumTiming: 'start', includeAnnuityFlow: true, realizationRate: 1.0 });

    BenefitTableEnhancer._annotateTableCells(tableEl);
    BenefitTableEnhancer._syncInjectedTableColumns(tableEl, parsed, analysis, true);
    var sigAfter = BenefitTableEnhancer._computeTableSignature(tableEl);
    assert.equal(sigAfter, sigBefore, 'Signature must remain unchanged after injecting IRR columns');
  });
});

test('wondersis-theme.css constrains .print_div floating dock on narrow viewports', function () {
  var css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(css.includes('max-width: calc(100vw - 116px) !important'), '.print_div must bound width within viewport');
  assert.ok(css.includes('flex-wrap: wrap !important'), '.print_div must wrap buttons cleanly on narrow screens');
  assert.ok(css.includes('white-space: normal !important'), 'thead th must allow wrapping long header text');
  assert.ok(css.includes('width: 84px !important'), 'leaf thead th must enforce compact column width');
  assert.ok(css.includes('background: rgba(255, 255, 255, 0.94) !important'), '.print_div must match frosted workspace surface');
  assert.ok(css.includes('background: var(--ws-crimson) !important'), '.print_div primary action must use global crimson accent');
});

test('formatNonNegativePercent hides negative IRR/simpleRate as - for KPI cards and table cells', function () {
  assert.equal(BenefitTableEnhancer._formatNonNegativePercent(-0.1234), '-');
  assert.equal(BenefitTableEnhancer._formatNonNegativePercent(null), '—');
  assert.equal(BenefitTableEnhancer._formatNonNegativePercent(0.0325), '3.25%');
});

test('findExceedPremiumNode and formatSignedCurrencyDiff compute jump target and premium diff accurately', function () {
  setupMockDocument();
  var tableEl = buildDomTable(fixtures.FIXTURE_B_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed, { premiumTiming: 'start', includeAnnuityFlow: true, realizationRate: 1.0 });

  var node = BenefitTableEnhancer._findExceedPremiumNode(analysis.rows, 'dividend');
  assert.ok(node && node.policyYear === 6, 'Fixture B dividend exceeds cumulativePremium at Year 6');
  assert.ok(node.totalLiving > node.cumulativePremium);

  assert.equal(BenefitTableEnhancer._formatSignedCurrencyDiff(50000), '+50,000 元');
  assert.equal(BenefitTableEnhancer._formatSignedCurrencyDiff(-12000), '-12,000 元');
  assert.equal(BenefitTableEnhancer._formatSignedCurrencyDiff(0), '0 元');
});

test('wondersis-theme.css defines .print_div.ws-dock-hidden auto-hide transition', function () {
  var css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(css.includes('.print_div.ws-dock-hidden'), 'must define .print_div.ws-dock-hidden rule');
  assert.ok(css.includes('translateX(-50%) translateY(calc(100% + 24px)) !important'), 'must slide dock down while preserving center X');
});

test('BenefitTableEnhancer auto-hides .print_div when idle away from bottom and shows on scroll, bottom, hover, or theme off', function () {
  BenefitTableEnhancer._resetDockControllerForTest();
  var dockListeners = {};
  var windowListeners = {};
  var docListeners = {};

  var dockEl = {
    tagName: 'DIV',
    classList: makeClassList('print_div'),
    dataset: {},
    contains: function (node) { return node === dockEl; },
    addEventListener: function (ev, fn) { dockListeners[ev] = fn; }
  };

  var docEl = { scrollHeight: 2400, clientHeight: 800, scrollTop: 0 };
  var bodyEl = { scrollHeight: 2400, scrollTop: 0 };
  global.document = {
    documentElement: docEl,
    body: bodyEl,
    activeElement: null,
    getElementById: function () { return null; },
    querySelector: function (sel) { return sel === '.print_div' ? dockEl : null; },
    querySelectorAll: function () { return []; },
    addEventListener: function (ev, fn) { docListeners[ev] = fn; }
  };
  global.window = global;
  global.scrollY = 0;
  global.innerHeight = 800;
  global.addEventListener = function (ev, fn) { windowListeners[ev] = fn; };

  var origSetTimeout = global.setTimeout;
  var origClearTimeout = global.clearTimeout;
  var origMutationObserver = global.MutationObserver;
  var pendingTimers = [];
  var nextTimerId = 1;
  global.MutationObserver = function () {
    return { observe: function () {}, disconnect: function () {} };
  };
  global.setTimeout = function (fn) {
    var id = nextTimerId++;
    pendingTimers.push({ id: id, fn: fn });
    return id;
  };
  global.clearTimeout = function (id) {
    pendingTimers = pendingTimers.filter(function (t) { return t.id !== id; });
  };

  try {
    var enabledSettings = { enabled: true, modernTheme: true, tableAnalytics: false };
    BenefitTableEnhancer.init(enabledSettings);

    assert.equal(dockEl.classList.contains('ws-dock-hidden'), true, 'dock should be hidden initially when page is tall and at top');

    // Scrolling reveals dock
    global.scrollY = 300;
    windowListeners.scroll();
    assert.equal(dockEl.classList.contains('ws-dock-hidden'), false, 'dock should appear during scroll');
    assert.equal(pendingTimers.length, 1, 'scroll should schedule auto-hide timer');

    // Timer fires after idle -> dock hides again
    pendingTimers.shift().fn();
    assert.equal(dockEl.classList.contains('ws-dock-hidden'), true, 'dock should hide after scroll stops');

    // Hover keeps dock visible
    global.scrollY = 400;
    windowListeners.scroll();
    assert.equal(dockEl.classList.contains('ws-dock-hidden'), false);
    dockListeners.mouseenter();
    assert.equal(pendingTimers.length, 0, 'mouseenter should clear auto-hide timer');
    dockListeners.mouseleave();
    assert.equal(pendingTimers.length, 1, 'mouseleave should reschedule auto-hide');
    pendingTimers.shift().fn();
    assert.equal(dockEl.classList.contains('ws-dock-hidden'), true);

    // Near page bottom keeps dock visible permanently
    global.scrollY = 1560; // 1560 + 800 = 2360 >= 2400 - 48
    windowListeners.scroll();
    assert.equal(dockEl.classList.contains('ws-dock-hidden'), false, 'dock should stay visible near page bottom');
    assert.equal(pendingTimers.length, 0, 'no hide timer should be scheduled at bottom');

    // Moving away from bottom and disabling modernTheme restores dock visibility
    global.scrollY = 200;
    windowListeners.scroll();
    pendingTimers.shift().fn();
    assert.equal(dockEl.classList.contains('ws-dock-hidden'), true);
    BenefitTableEnhancer.updateSettings({ enabled: true, modernTheme: false, tableAnalytics: false });
    assert.equal(dockEl.classList.contains('ws-dock-hidden'), false, 'dock should remain visible when modernTheme is disabled');
  } finally {
    global.setTimeout = origSetTimeout;
    global.clearTimeout = origClearTimeout;
    global.MutationObserver = origMutationObserver;
    BenefitTableEnhancer._resetDockControllerForTest();
  }
});

test('BenefitTableEnhancer omits CSV export and age-range clear controls, and exports charts as JPG', function () {
  var enhancerSrc = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  var chartSrc = fs.readFileSync(path.join(ROOT, 'src/charts/chart-engine.js'), 'utf8');
  var appSrc = fs.readFileSync(path.join(ROOT, 'ios-app/WonderSISApp/WonderSISApp.swift'), 'utf8');

  assert.equal(enhancerSrc.indexOf('下载 CSV'), -1, 'should not render CSV download button');
  assert.equal(enhancerSrc.indexOf('ws-age-input'), -1, 'should not render age-range inputs in row filter');
  assert.equal(enhancerSrc.indexOf('导出 PNG'), -1, 'should not label export button as PNG');
  assert.ok(enhancerSrc.includes('导出 JPG'), 'should label export button as JPG');
  assert.ok(enhancerSrc.includes('ws-kpi-mult-pill'), 'should render total return multiple pill in compare card');
  assert.ok(enhancerSrc.includes('ws-kpi-breakeven-subtle'), 'should de-emphasize breakeven node card');
  assert.ok(enhancerSrc.includes('ws-kpi-compare-featured'), 'should emphasize premium vs benefit comparison card');
  assert.ok(chartSrc.includes("'image/jpeg'"), 'ChartInstance.exportJPG must encode image/jpeg');
  assert.ok(chartSrc.includes('保费倍数'), 'drawGrowthChart must render multiple reference lines on Y axis');
  assert.equal(appSrc.indexOf('slider.horizontal.3'), -1, 'iPadOS app should not render top-right floating toolbar');
  assert.ok(enhancerSrc.includes('ws-suite-disclaimer-bar'), 'must render compliance disclaimer bar');
  assert.ok(
    enhancerSrc.includes('本系统展示数据仅用于学习交流，请勿直接发送给客户，所有物料以公司官方版本为准'),
    'must display full study-only compliance disclaimer text'
  );
});

test('BenefitTableEnhancer keeps disclaimer bar sticky at top of proposal page and removes when disabled', function () {
  var makeNode = function (tag, cls, id) {
    var node = {
      tagName: String(tag || 'DIV').toUpperCase(),
      id: id || '',
      className: cls || '',
      classList: makeClassList(cls || ''),
      style: {},
      dataset: {},
      children: [],
      parentNode: null,
      textContent: '',
      setAttribute: function (k, v) { if (k === 'id') node.id = v; else if (k === 'class') { node.className = v; node.classList = makeClassList(v); } },
      appendChild: function (child) {
        if (!child) return child;
        child.parentNode = node;
        node.children.push(child);
        return child;
      },
      insertBefore: function (child, ref) {
        if (!child) return child;
        child.parentNode = node;
        var idx = ref ? node.children.indexOf(ref) : -1;
        if (idx >= 0) node.children.splice(idx, 0, child);
        else node.children.unshift(child);
        return child;
      },
      removeChild: function (child) {
        var idx = node.children.indexOf(child);
        if (idx >= 0) node.children.splice(idx, 1);
        if (child) child.parentNode = null;
        return child;
      },
      addEventListener: function () {}
    };
    return node;
  };

  var body = makeNode('body');
  var switchBig = makeNode('div', 'tableSwitch_big allContain');
  var switchInner = makeNode('div', 'tableSwitch');
  var tabUl = makeNode('ul', 'cle');
  var tabCover = makeNode('li', '', 'wsTabCover');
  tabCover.textContent = '首页';
  tabCover.getAttribute = function (k) { return k === 'style' ? (tabCover._styleAttr || '') : ''; };
  var tabBenefit = makeNode('li', '', 'bzlytitId');
  tabBenefit.textContent = '保障利益表';
  tabBenefit._styleAttr = 'border-bottom: 2px solid rgb(217, 74, 118); background: rgb(178, 179, 180);';
  tabBenefit.getAttribute = function (k) { return k === 'style' ? (tabBenefit._styleAttr || '') : ''; };
  tabUl.appendChild(tabCover);
  tabUl.appendChild(tabBenefit);
  switchInner.appendChild(tabUl);
  switchBig.appendChild(switchInner);
  var newContain = makeNode('div', 'contain widthContain allContain', 'newContain');
  var bzlybg = makeNode('div', 'content', 'bzlybgId');
  newContain.appendChild(bzlybg);
  body.appendChild(switchBig);
  body.appendChild(newContain);

  var findById = function (rootNode, id) {
    for (var i = 0; i < rootNode.children.length; i++) {
      var c = rootNode.children[i];
      if (c.id === id) return c;
      var found = findById(c, id);
      if (found) return found;
    }
    return null;
  };

  var doc = {
    documentElement: { scrollHeight: 1600, clientHeight: 800, scrollTop: 0 },
    body: body,
    activeElement: null,
    createElement: function (tag) { return makeNode(tag); },
    createTextNode: function (txt) { return { nodeType: 3, nodeValue: String(txt || '') }; },
    querySelector: function (sel) {
      if (sel === '.tableSwitch_big') return switchBig;
      if (sel === '.tableSwitch > ul.cle') return tabUl;
      return null;
    },
    querySelectorAll: function (sel) {
      if (sel === '.tableSwitch > ul.cle > li') return [tabCover, tabBenefit];
      return [];
    },
    getElementById: function (id) { return findById(body, id); },
    addEventListener: function () {}
  };

  var origMutationObserver = global.MutationObserver;
  global.MutationObserver = function () { return { observe: function () {}, disconnect: function () {} }; };
  global.document = doc;
  global.window = global;
  global.innerHeight = 800;
  global.scrollY = 0;
  global.addEventListener = function () {};
  global.location = { pathname: '/NewSIS/SIS/web/profitDemo/recommendation-new-multiple.html' };

  try {
    BenefitTableEnhancer.init({ enabled: true, modernTheme: true, tableAnalytics: false });
    var stickyBar = doc.getElementById('wsProposalStickyDisclaimer');
    assert.ok(stickyBar, 'sticky disclaimer bar must be mounted on benefit table tab');
    assert.equal(stickyBar.parentNode, switchBig, 'sticky disclaimer must mount inside fixed .tableSwitch_big');
    assert.equal(switchBig.classList.contains('ws-has-sticky-disclaimer'), true);
    assert.equal(newContain.classList.contains('ws-has-sticky-disclaimer'), true);
    assert.ok(stickyBar.textContent.includes('本系统展示数据仅用于学习交流，请勿直接发送给客户，所有物料以公司官方版本为准'));

    // Switching to cover tab hides sticky disclaimer
    tabBenefit._styleAttr = '';
    tabCover._styleAttr = 'border-bottom: 2px solid rgb(217, 74, 118); background: rgb(178, 179, 180);';
    bzlybg.style.display = 'none';
    BenefitTableEnhancer.updateSettings({ enabled: true, modernTheme: true, tableAnalytics: false });
    assert.equal(doc.getElementById('wsProposalStickyDisclaimer'), null, 'sticky disclaimer must be hidden on non-benefit tabs');

    // Switching back restores sticky disclaimer, and disabling removes it
    tabCover._styleAttr = '';
    tabBenefit._styleAttr = 'border-bottom: 2px solid rgb(217, 74, 118); background: rgb(178, 179, 180);';
    bzlybg.style.display = 'block';
    BenefitTableEnhancer.updateSettings({ enabled: true, modernTheme: true, tableAnalytics: false });
    assert.ok(doc.getElementById('wsProposalStickyDisclaimer'), 'sticky disclaimer must reappear on benefit table tab');

    BenefitTableEnhancer.updateSettings({ enabled: false, modernTheme: true, tableAnalytics: false });
    assert.equal(doc.getElementById('wsProposalStickyDisclaimer'), null, 'sticky disclaimer must be removed when disabled');
    assert.equal(switchBig.classList.contains('ws-has-sticky-disclaimer'), false);
    assert.equal(newContain.classList.contains('ws-has-sticky-disclaimer'), false);
  } finally {
    global.MutationObserver = origMutationObserver;
    BenefitTableEnhancer._resetDockControllerForTest();
  }
});

test('wondersis-components.css enlarges range slider thumb for iPad touch ergonomics', function () {
  var css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');
  assert.ok(css.includes('width: 26px !important;') && css.includes('height: 26px !important;'), 'slider thumb must be enlarged to at least 26px');
  assert.ok(css.includes('@media (pointer: coarse)') && css.includes('width: 30px !important;'), 'coarse pointer devices (iPad) must get 30px slider thumb');
});

test('BenefitTableEnhancer uses Bento Grid KPI layout and omits 复利 text', function () {
  var enhancerSrc = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  var css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');
  assert.equal(enhancerSrc.indexOf('复利'), -1, 'benefit-table-enhancer must not contain 复利 wording');
  assert.ok(css.includes('grid-template-columns: repeat(12, minmax(0, 1fr))'), 'ws-kpi-grid must use 12-col Bento Grid layout');
  assert.ok(css.includes('grid-row: 1 / span 2;'), 'featured comparison card must span 2 rows in Bento layout');
});

test('BenefitTableEnhancer injects right-side IRR group for interleaved universal headers and isolates multi-table tabs', function () {
  setupMockDocument();
  var tableEl = buildDomTable(fixtures.FIXTURE_UNIVERSAL_COMBINED_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed);

  BenefitTableEnhancer._annotateTableCells(tableEl);
  BenefitTableEnhancer._syncInjectedTableColumns(tableEl, parsed, analysis, true);

  // Interleaved table must NOT inflate original metric colSpans (e.g., 退保金 stays colSpan=6, 总身故保险金 stays colSpan=2)
  var topRow = tableEl.tHead.rows[0].children;
  assert.equal(topRow[5].textContent, '退保金（现金价值）');
  assert.equal(topRow[5].colSpan, 6);
  assert.equal(topRow[6].textContent, '总身故保险金');
  assert.equal(topRow[6].colSpan, 2);

  // Right-side independent group header WonderSIS 收益率测算 (colSpan=4, rowSpan=2)
  var groupHdr = topRow[topRow.length - 1];
  assert.equal(groupHdr.textContent, 'WonderSIS 收益率测算');
  assert.equal(groupHdr.colSpan, 4);
  assert.equal(groupHdr.rowSpan, 2);

  var leafRow = tableEl.tHead.rows[2].children;
  var leafLabels = leafRow.slice(-4).map(function (c) { return c.textContent; });
  assert.deepEqual(leafLabels, ['非保证IRR', '非保证单利', '保证IRR', '保证单利']);

  // Switching to dividend-only hides guaranteed injected cols & shrinks WonderSIS group colSpan to 2
  BenefitTableEnhancer._applyTableColumnView(tableEl, parsed, 'dividend');
  assert.equal(groupHdr.colSpan, 2);
  assert.equal(groupHdr.classList.contains('ws-col-hidden'), false);

  // Clearing removes right-side group cleanly
  BenefitTableEnhancer._clearInjectedCols(tableEl);
  assert.equal(tableEl.tHead.rows[0].children.length, 7);
});

test('ChartEngine cursor syncs bidirectionally with focusRowIndex and breakeven card locates without table scrollIntoView', function () {
  var ChartEngine = require('../src/charts/chart-engine');
  var enhancerSrc = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');

  // 1. BenefitTableEnhancer must NOT call scrollIntoView when clicking breakeven card and must expose guaranteed clickable sub-block
  assert.equal(enhancerSrc.indexOf('scrollIntoView'), -1, 'benefit-table-enhancer must not scroll table on breakeven click');
  assert.ok(enhancerSrc.includes('ws-kpi-sub-clickable'), 'guaranteed breakeven sub-line must be independently clickable');
  assert.ok(enhancerSrc.includes('onFocusRowChange'), 'suite must wire onFocusRowChange for chart -> slider sync');

  // 2. ChartInstance pointer move emits onFocusRowChange with global rowIndex and setFocusRowIndex updates cursor
  setupMockDocument();
  var fakeCtx = {
    save() {}, restore() {}, setTransform() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() {}, fill() {}, arc() {}, fillRect() {}, strokeRect() {}, setLineDash() {}, fillText() {},
    measureText(s) { return { width: String(s || '').length * 7 }; },
    createLinearGradient() { return { addColorStop() {} }; },
    quadraticCurveTo() {}, closePath() {}
  };
  var fakeContainer = {
    clientWidth: 720,
    clientHeight: 320,
    innerHTML: '',
    appendChild() {}
  };
  var origCreateElement = global.document.createElement;
  global.document.createElement = function (tag) {
    if (tag === 'canvas') {
      return {
        className: '',
        width: 720,
        height: 320,
        style: {},
        getContext: function () { return fakeCtx; },
        getBoundingClientRect: function () { return { left: 0, top: 0, width: 720, height: 320 }; },
        addEventListener() {},
        removeEventListener() {}
      };
    }
    return {
      className: '',
      innerHTML: '',
      style: {},
      appendChild() {}
    };
  };

  try {
    var tableEl = buildDomTable(fixtures.FIXTURE_A_HTML);
    var parsed = TableParser.parseTable(tableEl);
    var analysis = Finance.analyzeIllustration(parsed);
    var focusEvents = [];
    var chart = new ChartEngine.ChartInstance(fakeContainer);
    chart.setData(analysis, 'growth', {
      focusRowIndex: 2,
      onFocusRowChange: function (idx) { focusEvents.push(idx); }
    });
    assert.equal(chart.hitRegions.length, analysis.rows.length);
    assert.equal(chart.hitRegions[0].rowIndex, 0);

    // Simulate pointer move to region 10 -> triggers onFocusRowChange(10) and updates focusRowIndex
    var targetRegion = chart.hitRegions[10];
    chart.handlePointerMove({ clientX: targetRegion.x, clientY: 120 });
    assert.equal(chart.state.options.focusRowIndex, targetRegion.rowIndex);
    assert.deepEqual(focusEvents, [targetRegion.rowIndex]);

    // Simulate setFocusRowIndex from slider -> updates chart focusRowIndex cleanly
    chart.setFocusRowIndex(19);
    assert.equal(chart.state.options.focusRowIndex, 19);

    // Switch to IRR chart (sliced rows) -> hitRegions still carry global rowIndex
    chart.setData(analysis, 'irr', { focusRowIndex: 19, focusPositiveIrr: true });
    var lastIrrRegion = chart.hitRegions[chart.hitRegions.length - 1];
    assert.equal(lastIrrRegion.rowIndex, analysis.rows.length - 1);
  } finally {
    global.document.createElement = origCreateElement;
  }
});

test('BenefitTableEnhancer discovers multiple products inside shared .in-content / mylycx_ containers and switches tabs cleanly', function () {
  setupMockDocument();
  BenefitTableEnhancer._resetDockControllerForTest();

  function makeElem(tag, cls) {
    var el = {
      tagName: tag.toUpperCase(),
      _className: cls || '',
      classList: makeClassList(cls || ''),
      get className() { return this._className; },
      set className(v) { this._className = String(v || ''); this.classList = makeClassList(this._className); },
      children: [],
      style: { removeProperty() {} },
      dataset: {},
      parentNode: null,
      parentElement: null,
      textContent: '',
      _listeners: {},
      setAttribute: function (k, v) { this[k] = v; },
      addEventListener: function (ev, fn) {
        this._listeners[ev] = this._listeners[ev] || [];
        this._listeners[ev].push(fn);
      },
      click: function () {
        (this._listeners.click || []).forEach(function (fn) { fn(); });
      },
      appendChild: function (child) {
        child.parentNode = this;
        child.parentElement = this;
        this.children.push(child);
        return child;
      },
      insertBefore: function (child, ref) {
        child.parentNode = this;
        child.parentElement = this;
        var idx = this.children.indexOf(ref);
        if (idx === -1) this.children.push(child);
        else this.children.splice(idx, 0, child);
        return child;
      },
      closest: function (sel) {
        var cur = this;
        while (cur) {
          if (matchesSelector(cur, sel)) return cur;
          cur = cur.parentElement;
        }
        return null;
      },
      querySelector: function (sel) {
        return this.querySelectorAll(sel)[0] || null;
      },
      querySelectorAll: function (sel) {
        var res = [];
        var parts = sel.split(',').map(function (s) { return s.trim(); });
        function walk(node) {
          for (var i = 0; i < (node.children || []).length; i++) {
            var ch = node.children[i];
            if (parts.some(function (p) {
              if (p === '[class*="mylycx_"]') return (ch.className || '').indexOf('mylycx_') !== -1;
              if (p.indexOf(' ') !== -1) {
                var tokens = p.split(/\s+/);
                var tail = tokens[tokens.length - 1];
                if (!matchesSelector(ch, tail)) return false;
                var anc = ch.parentElement;
                while (anc) {
                  if (matchesSelector(anc, tokens[0])) return true;
                  anc = anc.parentElement;
                }
                return false;
              }
              return matchesSelector(ch, p);
            })) {
              res.push(ch);
            }
            walk(ch);
          }
        }
        walk(this);
        return res;
      }
    };
    Object.defineProperty(el, 'previousElementSibling', {
      get: function () {
        if (!this.parentElement) return null;
        var idx = this.parentElement.children.indexOf(this);
        return idx > 0 ? this.parentElement.children[idx - 1] : null;
      }
    });
    return el;
  }

  var origCreate = global.document.createElement;
  global.document.createElement = function (tag) { return makeElem(tag, ''); };
  try {
    var lyysRoot = makeElem('div', '');
    lyysRoot.id = 'lyysTableId';
    var inContent = makeElem('div', 'in-content');
    var mylycx = makeElem('div', 'mylycx_0');
    lyysRoot.appendChild(inContent);
    inContent.appendChild(mylycx);

    // Product 1 inside shared mylycx_0
    var title1 = makeElem('div', 'inContent-title0');
    title1.textContent = '友邦传世盈佳终身寿险利益演示';
    var mt1 = makeElem('div', 'mytable');
    var tbl1 = buildDomTable(fixtures.FIXTURE_A_HTML);
    mt1.appendChild(tbl1);
    tbl1.closest = function (s) { return s === '.mytable' ? mt1 : mt1.closest(s); };
    mylycx.appendChild(title1);
    mylycx.appendChild(mt1);

    // Product 2 inside the SAME mylycx_0
    var title2 = makeElem('div', 'inContent-title0');
    title2.textContent = '友邦增利宝万能型利益演示';
    var mt2 = makeElem('div', 'mytable');
    var tbl2 = buildDomTable(fixtures.FIXTURE_B_HTML);
    mt2.appendChild(tbl2);
    tbl2.closest = function (s) { return s === '.mytable' ? mt2 : mt2.closest(s); };
    mylycx.appendChild(title2);
    mylycx.appendChild(mt2);

    var candidates = BenefitTableEnhancer._collectBenefitTableCandidates(lyysRoot);
    assert.equal(candidates.length, 2, 'must discover all product tables even when sharing one mylycx_/.in-content');
    assert.equal(BenefitTableEnhancer._extractBlockTitle(candidates[0].block, 'fallback', candidates[0].table), '友邦传世盈佳终身寿险利益演示');
    assert.equal(BenefitTableEnhancer._extractBlockTitle(candidates[1].block, 'fallback', candidates[1].table), '友邦增利宝万能型利益演示');

    BenefitTableEnhancer._syncMultiTableTabs(lyysRoot, candidates);
    var switcher = lyysRoot.querySelector('.ws-multi-table-switcher');
    assert.ok(switcher, 'must render multi-table switcher for 2+ products');
    var btns = switcher.querySelectorAll('.ws-multi-tab-btn');
    assert.equal(btns.length, 3, '2 product tabs + 全部展开 button');
    assert.equal(btns[0].textContent, '友邦传世盈佳终身寿险');
    assert.equal(btns[1].textContent, '友邦增利宝万能型');

    // Initially tab 0 visible, tab 1 hidden
    assert.equal(mt1.classList.contains('ws-table-section-hidden'), false);
    assert.equal(mt2.classList.contains('ws-table-section-hidden'), true);

    // Clicking tab 1 switches visibility
    btns[1].click();
    assert.equal(mt1.classList.contains('ws-table-section-hidden'), true);
    assert.equal(mt2.classList.contains('ws-table-section-hidden'), false);

    // Clicking 全部展开 shows both
    btns[2].click();
    assert.equal(mt1.classList.contains('ws-table-section-hidden'), false);
    assert.equal(mt2.classList.contains('ws-table-section-hidden'), false);
  } finally {
    global.document.createElement = origCreate;
  }
});

test('BenefitTableEnhancer auto-expands collapsed .in-content sections with .zk (recommendation-new-multiple.html)', async function () {
  setupMockDocument();
  BenefitTableEnhancer._resetDockControllerForTest();

  var zkClicks = 0;
  var sec = {
    dataset: {},
    querySelector: function (sel) {
      if (sel === '.zk') {
        return {
          style: { display: '' },
          click: function () { zkClicks += 1; }
        };
      }
      if (sel === '.newTitle') {
        return { getAttribute: function (k) { return k === 'incontent' ? '-1' : null; } };
      }
      return null;
    }
  };
  var lyysRoot = {
    style: { display: 'block' },
    querySelectorAll: function (sel) {
      if (sel === '.in-content') return [sec];
      return [];
    }
  };
  global.document.getElementById = function (id) {
    if (id === 'lyysTableId') return lyysRoot;
    return null;
  };
  global.document.querySelector = function () { return null; };
  global.document.querySelectorAll = function () { return []; };
  global.document.addEventListener = function () {};

  BenefitTableEnhancer.init({ enabled: true, tableAnalytics: true, modernTheme: true });
  await new Promise(function (r) { setTimeout(r, 40); });
  assert.equal(zkClicks, 1, 'must auto-click .zk once to expand lazy-collapsed benefit section');
});

test('BenefitTableEnhancer hides native redundant title and age search bar without hiding .in-content', function () {
  setupMockDocument();
  BenefitTableEnhancer._resetDockControllerForTest();

  var titleEl = { classList: makeClassList('newTitle title martop15') };
  var queryBtn = { tagName: 'BUTTON', textContent: '查询' };
  var ageInput = {
    tagName: 'INPUT',
    closest: function () { return null; },
    parentElement: null
  };
  var searchRow = {
    className: 'search-row',
    classList: makeClassList('search-row'),
    parentElement: null,
    querySelector: function (sel) { return sel.indexOf('button') !== -1 ? queryBtn : null; }
  };
  ageInput.parentElement = searchRow;
  var inContent = {
    className: 'in-content',
    classList: makeClassList('in-content'),
    parentElement: null
  };
  searchRow.parentElement = inContent;

  var lyysRoot = {
    id: 'lyysTableId',
    style: { display: 'block' },
    querySelectorAll: function (sel) {
      if (sel === '.newTitle.title.martop15') return [titleEl];
      if (sel.indexOf('精准利益') !== -1) return [ageInput];
      return [];
    }
  };
  inContent.parentElement = lyysRoot;

  global.document.getElementById = function (id) { return id === 'lyysTableId' ? lyysRoot : null; };
  global.document.querySelector = function () { return null; };
  global.document.querySelectorAll = function () { return []; };
  global.document.addEventListener = function () {};

  BenefitTableEnhancer.init({ enabled: true, tableAnalytics: true, modernTheme: true });
  assert.equal(titleEl.classList.contains('ws-native-title-hidden'), true);
  assert.equal(searchRow.classList.contains('ws-native-age-search-hidden'), true);
  assert.equal(inContent.classList.contains('ws-native-age-search-hidden'), false);
});

test('wondersis-theme.css styles multi-product overview (#nojtxId, #multipleCustomerDetailId, contractPlan tables)', function () {
  var css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.match(css, /#nojtxId\s+\.title\.titleTips/);
  assert.match(css, /#nojtxId\s+#multipleCustomerDetailId\s+img/);
  assert.match(css, /#nojtxId\s+#multipleCustomerDetailId/);
  assert.match(css, /#nojtxId\s+\.mutipleContent/);
  assert.match(css, /#nojtxId\s+table\.ws-unified-plan-table/);
});

test('BenefitTableEnhancer._enhanceMultiPlanOverview merges main & rider plans into one unified table', function () {
  setupMockDocument();

  function makeEl(tag, cls) {
    var el = {
      tagName: String(tag || 'div').toUpperCase(),
      _className: cls || '',
      classList: makeClassList(cls || ''),
      get className() { return this._className; },
      set className(v) { this._className = String(v || ''); this.classList = makeClassList(this._className); },
      children: [],
      get firstChild() { return this.children[0] || null; },
      dataset: {},
      textContent: '',
      setAttribute: function (k, v) { this[k] = v; },
      appendChild: function (c) { c.parentNode = this; this.children.push(c); return c; },
      querySelector: function (sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll: function (sel) {
        var res = [];
        function walk(node) {
          for (var i = 0; i < (node.children || []).length; i++) {
            var ch = node.children[i];
            if (sel === 'tr' && ch.tagName === 'TR') res.push(ch);
            else if (sel === 'table[id^="contractPlan_"]' && ch.tagName === 'TABLE' && String(ch.id || '').indexOf('contractPlan_') === 0) res.push(ch);
            else if (sel === '.ws-unified-plan-table' && ch.classList.contains('ws-unified-plan-table')) res.push(ch);
            walk(ch);
          }
        }
        walk(this);
        return res;
      }
    };
    return el;
  }

  var origCreate = global.document.createElement;
  global.document.createElement = function (tag) { return makeEl(tag, ''); };
  try {
    var container = makeEl('div', 'mutipleContent');
    function makePlanTable(id, rowsData) {
      var tbl = makeEl('table', '');
      tbl.id = id;
      rowsData.forEach(function (r, idx) {
        var tr = makeEl('tr', '');
        r.forEach(function (txt) {
          var cell = makeEl(idx === 0 ? 'th' : 'td', '');
          cell.textContent = txt;
          tr.appendChild(cell);
        });
        tbl.appendChild(tr);
      });
      return tbl;
    }

    var t0 = makePlanTable('contractPlan_0', [
      ['险种名称', '基本保额', '首年保费', '交费年期', '保障期限'],
      ['>友邦利享年年2026年金保险（分红型）', '18,207.60', '12,000.00', '20年', '至85周岁']
    ]);
    var t1 = makePlanTable('contractPlan_1', [
      ['险种名称', '基本保额', '首年保费', '交费年期', '保障期限'],
      ['>友邦传世未来2026荣耀版年金保险（分红型）', '3,000.00', '48,768.00', '10年', '至88周岁'],
      ['友邦增利宝（2025）终身寿险（万能型）', '—', '100.00', '趸交', '终身']
    ]);
    container.appendChild(t0);
    container.appendChild(t1);

    global.document.querySelectorAll = function (sel) {
      if (sel === '#nojtxId .mutipleContent') return [container];
      return [];
    };

    BenefitTableEnhancer._enhanceMultiPlanOverview();
    assert.equal(t0.classList.contains('ws-plan-source-hidden'), true);
    assert.equal(t1.classList.contains('ws-plan-source-hidden'), true);

    var unified = container.querySelector('.ws-unified-plan-table');
    assert.ok(unified, 'must render a single unified plan table');
    var bodyRows = unified.children[1].children;
    assert.equal(bodyRows.length, 3, 'unified table must include all main and rider rows across plans');
    assert.equal(bodyRows[0].classList.contains('ws-plan-row-main'), true);
    assert.equal(bodyRows[1].classList.contains('ws-plan-row-main'), true);
    assert.equal(bodyRows[1].classList.contains('ws-plan-group-start'), true);
    assert.equal(bodyRows[2].classList.contains('ws-plan-row-rider'), true);
  } finally {
    global.document.createElement = origCreate;
  }
});

test('BenefitTableEnhancer._enhanceMultiPlanOverview moves title & banners into unified table, drops 主合同, labels 总计, and aligns grand total under premium column', function () {
  setupMockDocument();

  function makeEl(tag, cls) {
    var el = {
      tagName: String(tag || 'div').toUpperCase(),
      _className: cls || '',
      classList: makeClassList(cls || ''),
      get className() { return this._className; },
      set className(v) { this._className = String(v || ''); this.classList = makeClassList(this._className); },
      children: [],
      get firstChild() { return this.children[0] || null; },
      dataset: {},
      textContent: '',
      previousElementSibling: null,
      nextElementSibling: null,
      setAttribute: function (k, v) { this[k] = v; },
      appendChild: function (c) { c.parentNode = this; this.children.push(c); return c; },
      insertBefore: function (c, ref) {
        if (c.parentNode && c.parentNode.children) {
          var idx = c.parentNode.children.indexOf(c);
          if (idx !== -1) c.parentNode.children.splice(idx, 1);
        }
        c.parentNode = this;
        var refIdx = ref ? this.children.indexOf(ref) : -1;
        if (refIdx === -1) this.children.push(c);
        else this.children.splice(refIdx, 0, c);
        return c;
      },
      querySelector: function (sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll: function (sel) {
        var res = [];
        function walk(node) {
          for (var i = 0; i < (node.children || []).length; i++) {
            var ch = node.children[i];
            if (sel === 'tr' && ch.tagName === 'TR') res.push(ch);
            else if (sel === 'table[id^="contractPlan_"]' && ch.tagName === 'TABLE' && String(ch.id || '').indexOf('contractPlan_') === 0) res.push(ch);
            else if (sel === '.ws-unified-plan-table' && ch.classList.contains('ws-unified-plan-table')) res.push(ch);
            walk(ch);
          }
        }
        walk(this);
        return res;
      }
    };
    return el;
  }

  var origCreate = global.document.createElement;
  global.document.createElement = function (tag) { return makeEl(tag, ''); };
  try {
    var root = makeEl('div', '');
    var planTitle = makeEl('div', 'lit-title');
    planTitle.textContent = '保险计划';
    var container = makeEl('div', 'mutipleContent');
    container.previousElementSibling = planTitle;
    root.appendChild(planTitle);
    root.appendChild(container);

    var banner0 = makeEl('div', 'plan-banner');
    banner0.textContent = '>友邦利享年年2026年金保险（分红型）';
    var banner1 = makeEl('div', 'plan-banner');
    banner1.textContent = '>友邦传世未来2026荣耀版年金保险（分红型）';

    function makePlanTable(id, rowsData) {
      var tbl = makeEl('table', '');
      tbl.id = id;
      rowsData.forEach(function (r, idx) {
        var tr = makeEl('tr', '');
        r.forEach(function (txt) {
          var cell = makeEl(idx === 0 ? 'th' : 'td', '');
          cell.textContent = txt;
          tr.appendChild(cell);
        });
        tbl.appendChild(tr);
      });
      return tbl;
    }

    var t0 = makePlanTable('contractPlan_0', [
      ['选择项目', '基本保险金额人民币（元）', '首年年保险费 人民币（元）', '交费期间', '保险期间'],
      ['主合同', '', '', '', ''],
      ['友邦利享年年2026年金保险（分红型）', '18,207.60', '12,000.00', '20年', '至85周岁'],
      ['总计(年交)', '12,000.00', '']
    ]);
    var t1 = makePlanTable('contractPlan_1', [
      ['选择项目', '基本保险金额人民币（元）', '首年年保险费 人民币（元）', '交费期间', '保险期间'],
      ['主合同', '', '', '', ''],
      ['友邦传世未来2026荣耀版年金保险（分红型）', '3,000.00', '48,768.00', '10年', '至88周岁'],
      ['友邦增利宝（2025）终身寿险（万能型）', '详见合同', '100.00', '3年', '终身'],
      ['总计(年交)', '48,868.00', '']
    ]);
    var grandTotalDiv = makeEl('div', 'total-tip');
    grandTotalDiv.textContent = '全面保障首年首期保险费合计: 60,868.00 元';

    container.appendChild(banner0);
    container.appendChild(banner1);
    container.appendChild(t0);
    container.appendChild(t1);
    container.appendChild(grandTotalDiv);

    global.document.querySelectorAll = function (sel) {
      if (sel === '#nojtxId .mutipleContent') return [container];
      return [];
    };

    BenefitTableEnhancer._enhanceMultiPlanOverview();

    // 保险计划标题应移入 .mutipleContent 顶部
    assert.equal(container.children[0], planTitle);
    // 外部横条与总计提示均应隐藏
    assert.equal(banner0.classList.contains('ws-plan-source-hidden'), true);
    assert.equal(banner1.classList.contains('ws-plan-source-hidden'), true);
    assert.equal(grandTotalDiv.classList.contains('ws-plan-source-hidden'), true);

    var unified = container.querySelector('.ws-unified-plan-table');
    assert.ok(unified);
    var bodyRows = unified.children[1].children;
    // 计划1分组行 + 主险 + 总计(年交) + 计划2分组行 + 主险 + 附加险 + 总计(年交) = 7行（已去掉2个“主合同”行）
    assert.equal(bodyRows.length, 7);
    assert.equal(bodyRows[0].classList.contains('ws-plan-group-banner'), true);
    assert.equal(bodyRows[0].children[0].children[1].textContent, '友邦利享年年2026年金保险（分红型）');
    assert.equal(bodyRows[2].classList.contains('ws-plan-row-summary'), true);
    assert.equal(bodyRows[2].children[0].children[0].textContent, '总计');
    assert.equal(bodyRows[2].children[1].textContent, '');
    assert.equal(bodyRows[2].children[2].textContent, '12,000.00');
    assert.equal(bodyRows[5].classList.contains('ws-plan-row-rider'), true);
    assert.equal(bodyRows[6].classList.contains('ws-plan-row-summary'), true);
    assert.equal(bodyRows[6].children[0].children[0].textContent, '总计');
    assert.equal(bodyRows[6].children[2].textContent, '48,868.00');

    var tfoot = unified.children[2];
    assert.equal(tfoot.tagName, 'TFOOT');
    var gtRow = tfoot.children[0];
    assert.equal(gtRow.classList.contains('ws-plan-row-grand-total'), true);
    assert.equal(gtRow.children[0].children[0].textContent, '全面保障首年首期保险费合计');
    assert.equal(gtRow.children[2].children[0].className, 'ws-plan-grand-total-amount');
    assert.equal(gtRow.children[2].children[0].textContent, '60,868.00 元');
  } finally {
    global.document.createElement = origCreate;
  }
});

test('BenefitTableEnhancer strips leading > from .multipleTab and separates 与投保人关系 into third customer block', function () {
  setupMockDocument();

  function makeEl(tag, cls) {
    var el = {
      tagName: String(tag || 'div').toUpperCase(),
      _className: cls || '',
      classList: makeClassList(cls || ''),
      get className() { return this._className; },
      set className(v) { this._className = String(v || ''); this.classList = makeClassList(this._className); },
      children: [],
      childNodes: [],
      get firstChild() { return this.children[0] || null; },
      dataset: {},
      _textContent: '',
      get textContent() {
        if (this.children && this.children.length > 0) {
          return this.children.map(function (c) { return c.textContent; }).join('\n');
        }
        return this._textContent;
      },
      set textContent(v) { this._textContent = String(v || ''); },
      setAttribute: function (k, v) { this[k] = v; },
      appendChild: function (c) { c.parentNode = this; this.children.push(c); return c; },
      querySelector: function (sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll: function (sel) {
        var res = [];
        var selectors = sel.split(',').map(function (s) { return s.trim(); });
        function match(node, s) {
          if (s === 'p' || s === 'dd' || s === 'dt' || s === 'li' || s === 'dl') return node.tagName === s.toUpperCase();
          if (s === '.ws-customer-cards-grid') return node.classList.contains('ws-customer-cards-grid');
          return false;
        }
        function walk(node) {
          for (var i = 0; i < (node.children || []).length; i++) {
            var ch = node.children[i];
            if (selectors.some(function (s) { return match(ch, s); })) res.push(ch);
            walk(ch);
          }
        }
        walk(this);
        return res;
      }
    };
    return el;
  }

  var origCreate = global.document.createElement;
  var origGetById = global.document.getElementById;
  global.document.createElement = function (tag) { return makeEl(tag, ''); };
  try {
    var tab0 = makeEl('div', 'activeTitle');
    tab0.textContent = '保险计划总览';
    var tab1 = makeEl('div', '');
    tab1.textContent = '>利享年年2026年金保险（分红型）';
    var tab2 = makeEl('div', '');
    tab2.textContent = '>传世未来2026荣耀版年金保险（分红型）';

    var custBox = makeEl('div', '');
    custBox.id = 'multipleCustomerDetailId';
    var custTitle = makeEl('div', 'lit-title');
    custTitle.textContent = '客户信息';
    var ul = makeEl('ul', '');

    var li1 = makeEl('li', '');
    var p1a = makeEl('p', ''); p1a.textContent = '投保人';
    var p1b = makeEl('p', ''); p1b.textContent = '姓名 德** 性别 男 年龄 35';
    var p1c = makeEl('p', ''); p1c.textContent = '职业 企业内勤人员(不从事危险工作)(AA1)';
    li1.appendChild(p1a); li1.appendChild(p1b); li1.appendChild(p1c);

    var li2 = makeEl('li', '');
    var p2a = makeEl('p', ''); p2a.textContent = '被保人';
    var p2b = makeEl('p', ''); p2b.textContent = '姓名 德** 性别 男 年龄 35';
    var p2c = makeEl('p', ''); p2c.textContent = '职业 企业内勤人员(不从事危险工作)(AA1)';
    var p2d = makeEl('p', ''); p2d.textContent = '与投保人关系 本人';
    li2.appendChild(p2a); li2.appendChild(p2b); li2.appendChild(p2c); li2.appendChild(p2d);

    ul.appendChild(li1);
    ul.appendChild(li2);
    custBox.appendChild(custTitle);
    custBox.appendChild(ul);

    global.document.getElementById = function (id) {
      if (id === 'multipleCustomerDetailId') return custBox;
      return null;
    };
    global.document.querySelectorAll = function (sel) {
      if (sel === '.multipleTab > div') return [tab0, tab1, tab2];
      return [];
    };

    BenefitTableEnhancer._syncTopTabsActiveState();
    assert.equal(tab0.textContent, '保险计划总览');
    assert.equal(tab1.textContent, '利享年年2026年金保险（分红型）');
    assert.equal(tab2.textContent, '传世未来2026荣耀版年金保险（分红型）');

    BenefitTableEnhancer._enhanceMultiPlanOverview();
    assert.equal(ul.classList.contains('ws-plan-source-hidden'), true);
    var grid = custBox.querySelector('.ws-customer-cards-grid');
    assert.ok(grid, 'must create .ws-customer-cards-grid');
    assert.equal(grid.children.length, 3, 'must render 3 blocks: 投保人, 被保人, 与投保人关系');
    assert.equal(grid.children[0].children[0].textContent, '投保人');
    assert.equal(grid.children[1].children[0].textContent, '被保人');
    assert.equal(grid.children[1].children.length, 3, '被保人 block must not duplicate 与投保人关系');
    assert.equal(grid.children[2].classList.contains('ws-customer-relation-block'), true);
    assert.equal(grid.children[2].children[0].textContent, '与投保人关系');
    assert.equal(grid.children[2].children[1].textContent, '本人');
  } finally {
    global.document.createElement = origCreate;
    global.document.getElementById = origGetById;
  }
});

test('BenefitTableEnhancer hides native age query bar across entire document including outside #lyysTableId', function () {
  var enhancerSrc = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  var css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(enhancerSrc.includes('input[placeholder*="精准利益"]'), 'must match native age query input');
  assert.ok(enhancerSrc.includes("setProperty('display', 'none', 'important')"), 'must force display:none on native age query bar');
  assert.ok(css.includes('#lyysTableId .ws-native-age-search-hidden'), 'CSS must override ID-scoped display rules');
});

test('BenefitTableEnhancer adds hover/click formula popover metadata to IRR and 折合单利 headers', function () {
  setupMockDocument();
  var tableEl = buildDomTable(fixtures.FIXTURE_A_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed, { premiumTiming: 'start', includeAnnuityFlow: true, realizationRate: 1.0 });

  var bodyEl = {
    children: [],
    appendChild: function (child) {
      child.parentNode = this;
      this.children.push(child);
    },
    removeChild: function (child) {
      this.children = this.children.filter(function (c) { return c !== child; });
      child.parentNode = null;
    },
    contains: function (node) { return this.children.indexOf(node) !== -1; }
  };
  var origBody = global.document.body;
  var origGetById = global.document.getElementById;
  global.document.body = bodyEl;
  global.document.getElementById = function (id) {
    return bodyEl.children.find(function (c) { return c.id === id; }) || null;
  };

  try {
    BenefitTableEnhancer._annotateTableCells(tableEl);
    BenefitTableEnhancer._syncInjectedTableColumns(tableEl, parsed, analysis, true);

    var metricThs = tableEl.tHead.querySelectorAll('th.ws-metric-th');
    assert.equal(metricThs.length, 4, 'must tag all 4 injected IRR/单利 headers with ws-metric-th');
    assert.equal(metricThs[0].dataset.wsMetric, 'irr');
    assert.equal(metricThs[1].dataset.wsMetric, 'simpleRate');
    assert.equal(metricThs[0].textContent, '红利IRR');
    assert.equal(metricThs[1].textContent, '红利单利');

    metricThs[0].getBoundingClientRect = function () { return { top: 200, bottom: 230, left: 300, right: 380, width: 80, height: 30 }; };
    BenefitTableEnhancer._showFormulaPopover(metricThs[0], 'irr', { pinned: true });
    var pop = global.document.getElementById('wsMetricFormulaPopover');
    assert.ok(pop, 'formula popover must be mounted on document.body');
    assert.ok(pop.innerHTML.includes('IRR（内部收益率）'));
    assert.ok(pop.innerHTML.includes('∑ [ CFₜ / (1 + r)ᵗ ] = 0'));

    BenefitTableEnhancer._showFormulaPopover(metricThs[1], 'simpleRate', { pinned: true });
    assert.ok(pop.innerHTML.includes('折合单利（资金加权等价单利）'));
    assert.ok(pop.innerHTML.includes('净收益 ÷ ∑(第 i 年保费 × 持有年数ᵢ)'));

    BenefitTableEnhancer._clearInjectedCols(tableEl);
    assert.equal(global.document.getElementById('wsMetricFormulaPopover'), null, 'clearing injected cols must remove popover');
  } finally {
    global.document.body = origBody;
    global.document.getElementById = origGetById;
  }
});

test('wondersis-theme.css and wondersis-components.css enforce sticky thead and cell fallbacks', function () {
  var themeCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  var compCss = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-components.css'), 'utf8');

  assert.match(themeCss, /\.mytable\s+table\s*>\s*thead[\s\S]*?position:\s*sticky\s*!important;\s*top:\s*0\s*!important;/);
  assert.ok(themeCss.includes('.ws-benefit-table-scroll table.ws-benefit-table'), 'theme.css must support .ws-benefit-table-scroll wrapper');
  assert.ok(themeCss.includes('top: var(--ws-hdr-top, 0px) !important;'), 'theme.css must enforce --ws-hdr-top with !important');
  assert.ok(themeCss.includes('.mytable.ws-table-scrolled table > thead'), 'theme.css must style scrolled sticky header shadow');

  assert.ok(compCss.includes('html.ws-enabled.ws-table-on:not(.ws-theme-on)[data-ws-page="proposal-view"]'), 'components.css must include non-theme sticky header fallback');
  assert.ok(compCss.includes('top: var(--ws-hdr-top, 0px) !important;'), 'components.css fallback must stick header cells');
});

test('updateStickyOffsets measures single-rowspan cells accurately, skips hidden tables, supports 5+ rows, and handles headerless thead', function () {
  setupMockDocument();

  // 1) 3-row rowspan header with simulated WebKit inflated tr[0] height
  var tableA = buildDomTable(fixtures.FIXTURE_A_HTML);
  tableA.getBoundingClientRect = function () { return { width: 1200, height: 800 }; };
  var rowHeights = [26.75, 26.75, 54.25];
  Array.prototype.slice.call(tableA.tHead.rows).forEach(function (tr, rIdx) {
    tr.getBoundingClientRect = function () {
      return { width: 1200, height: rIdx === 0 ? 120 : rowHeights[rIdx] };
    };
    tr.children.forEach(function (cell) {
      var rs = parseInt(cell.rowSpan || cell.getAttribute('rowspan') || 1, 10) || 1;
      cell.getBoundingClientRect = function () {
        return { width: 80, height: rs > 1 ? 107.75 : rowHeights[rIdx] };
      };
    });
  });

  BenefitTableEnhancer._annotateTableCells(tableA);
  assert.equal(tableA.classList.contains('ws-benefit-table'), true);
  assert.equal(tableA.dataset.wsStickyMeasured, '1');
  assert.equal(tableA.style.getPropertyValue('--ws-hdr-top-0'), '0px');
  assert.equal(tableA.style.getPropertyValue('--ws-hdr-top-1'), '26.75px');
  assert.equal(tableA.style.getPropertyValue('--ws-hdr-top-2'), '53.5px');
  assert.equal(tableA.tHead.rows[0].style.getPropertyValue('--ws-hdr-top'), '0px');
  assert.equal(tableA.tHead.rows[1].style.getPropertyValue('--ws-hdr-top'), '26.75px');
  assert.equal(tableA.tHead.rows[2].style.getPropertyValue('--ws-hdr-top'), '53.5px');
  assert.equal(tableA.tHead.rows[0].classList.contains('ws-sticky-hdr-row'), true);
  assert.equal(tableA.tHead.rows[0].children[0].classList.contains('ws-sticky-hdr-cell'), true);

  // 2) Hidden state (all heights 0) must not write fake 34px/68px offsets; recovers when visible
  var tableHidden = buildDomTable(fixtures.FIXTURE_A_HTML);
  var isVisible = false;
  tableHidden.getBoundingClientRect = function () { return { width: isVisible ? 1000 : 0, height: isVisible ? 600 : 0 }; };
  Array.prototype.slice.call(tableHidden.tHead.rows).forEach(function (tr) {
    tr.getBoundingClientRect = function () { return { width: 0, height: isVisible ? 28 : 0 }; };
    tr.children.forEach(function (cell) {
      cell.getBoundingClientRect = function () { return { width: 0, height: isVisible ? 28 : 0 }; };
    });
  });

  BenefitTableEnhancer._updateStickyOffsets(tableHidden);
  assert.equal(tableHidden.dataset.wsStickyMeasured, '0');
  assert.equal(tableHidden.style.getPropertyValue('--ws-hdr-top-1'), '');

  isVisible = true;
  BenefitTableEnhancer._updateStickyOffsets(tableHidden);
  assert.equal(tableHidden.dataset.wsStickyMeasured, '1');
  assert.equal(tableHidden.style.getPropertyValue('--ws-hdr-top-0'), '0px');
  assert.equal(tableHidden.style.getPropertyValue('--ws-hdr-top-1'), '28px');
  assert.equal(tableHidden.style.getPropertyValue('--ws-hdr-top-2'), '56px');

  // 3) 5-row thead gets accurate --ws-hdr-top on row 5
  var fiveRowHtml = [
    '<table><thead>',
    '<tr><th>H1</th></tr>',
    '<tr><th>H2</th></tr>',
    '<tr><th>H3</th></tr>',
    '<tr><th>H4</th></tr>',
    '<tr><th>H5</th></tr>',
    '</thead><tbody><tr><td>1</td></tr></tbody></table>'
  ].join('');
  var table5 = buildDomTable(fiveRowHtml);
  table5.getBoundingClientRect = function () { return { width: 400, height: 300 }; };
  Array.prototype.slice.call(table5.tHead.rows).forEach(function (tr) {
    tr.getBoundingClientRect = function () { return { width: 400, height: 22 }; };
    tr.children[0].getBoundingClientRect = function () { return { width: 400, height: 22 }; };
  });
  BenefitTableEnhancer._updateStickyOffsets(table5);
  assert.equal(table5.tHead.rows[4].style.getPropertyValue('--ws-hdr-top'), '88px');

  // 4) Table without <thead> (header rows inside <tbody>) + scroll event lazy sync
  var noTheadTable = buildDomTable(fixtures.FIXTURE_C_HTML);
  var bodyHdrRow = noTheadTable.tHead.rows[0];
  noTheadTable.tHead = null;
  noTheadTable.children = [noTheadTable.tBodies[0]];
  noTheadTable.tBodies[0].children.unshift(bodyHdrRow);
  noTheadTable.tBodies[0].rows.unshift(bodyHdrRow);

  var scrollListeners = {};
  var scrollVisible = false;
  var scrollWrap = {
    classList: makeClassList('mytable'),
    scrollTop: 0,
    scrollLeft: 0,
    addEventListener: function (ev, fn) { scrollListeners[ev] = fn; },
    removeEventListener: function (ev, fn) { if (scrollListeners[ev] === fn) delete scrollListeners[ev]; }
  };
  noTheadTable.closest = function (sel) {
    return sel.indexOf('.mytable') !== -1 ? scrollWrap : null;
  };
  noTheadTable.getBoundingClientRect = function () { return { width: 600, height: scrollVisible ? 400 : 0 }; };
  bodyHdrRow.getBoundingClientRect = function () { return { width: 600, height: scrollVisible ? 30 : 0 }; };
  bodyHdrRow.children.forEach(function (c) {
    c.getBoundingClientRect = function () { return { width: 100, height: scrollVisible ? 30 : 0 }; };
  });

  BenefitTableEnhancer._annotateTableCells(noTheadTable);
  assert.equal(scrollWrap.classList.contains('ws-benefit-table-scroll'), true);
  assert.equal(bodyHdrRow.classList.contains('ws-sticky-hdr-row'), true);
  assert.equal(bodyHdrRow.children[0].classList.contains('ws-sticky-hdr-cell'), true);
  assert.equal(noTheadTable.dataset.wsStickyMeasured, '0');

  scrollVisible = true;
  scrollWrap.scrollTop = 120;
  scrollListeners.scroll();
  assert.equal(scrollWrap.classList.contains('ws-table-scrolled'), true);
  assert.equal(noTheadTable.dataset.wsStickyMeasured, '1');
  assert.equal(bodyHdrRow.style.getPropertyValue('--ws-hdr-top'), '0px');
});
