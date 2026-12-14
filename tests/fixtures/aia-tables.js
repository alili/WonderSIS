'use strict';

/**
 * Lightweight zero-dependency HTML Table -> DOM adapter for Node unit tests.
 * Supports <table>, <thead>, <tbody>, <tr>, <th>, <td> with rowspan, colspan,
 * class, py, attage attributes and standard DOM properties used by TableParser.
 */
function parseAttrs(attrStr) {
  var attrs = {};
  var re = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  var m;
  while ((m = re.exec(attrStr || '')) !== null) {
    attrs[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : m[4]);
  }
  return attrs;
}

function decodeHtmlText(str) {
  return String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeClassList(classStr) {
  var set = new Set(String(classStr || '').split(/\s+/).filter(Boolean));
  return {
    contains: function (c) { return set.has(c); },
    add: function (c) { set.add(c); },
    remove: function (c) { set.delete(c); }
  };
}

function makeMockElement(tagName, attrs, textContent) {
  var el = {
    tagName: tagName.toUpperCase(),
    attrs: attrs || {},
    textContent: textContent || '',
    children: [],
    classList: makeClassList((attrs && attrs['class']) || ''),
    getAttribute: function (k) {
      var val = this.attrs[String(k).toLowerCase()];
      return val !== undefined ? val : null;
    },
    querySelectorAll: function (selector) {
      var results = [];
      var parts = selector.trim().split(/\s+/);
      var wantTag = parts[parts.length - 1].toUpperCase();
      function walk(node) {
        if (!node || !node.children) return;
        node.children.forEach(function (ch) {
          if (ch.tagName === wantTag || (wantTag === 'TR' && ch.tagName === 'TR')) {
            if (parts.length === 1 ||
                (parts[0].toLowerCase() === 'thead' && node._inThead) ||
                (parts[0].toLowerCase() === 'tbody' && node._inTbody)) {
              results.push(ch);
            }
          }
          walk(ch);
        });
      }
      walk(this);
      return results;
    }
  };
  if (attrs && attrs.rowspan) el.rowSpan = parseInt(attrs.rowspan, 10);
  if (attrs && attrs.colspan) el.colSpan = parseInt(attrs.colspan, 10);
  return el;
}

function createTableFromHtml(html) {
  var tableEl = makeMockElement('table', {});
  var tHead = makeMockElement('thead', {});
  tHead._inThead = true;
  tHead.rows = [];
  var tBody = makeMockElement('tbody', {});
  tBody._inTbody = true;
  tBody.rows = [];

  tableEl.tHead = tHead;
  tableEl.tBodies = [tBody];
  tableEl.children = [tHead, tBody];

  function parseRows(sectionHtml, isHead) {
    var trRegex = /<tr([^>]*)>([\s\S]*?)<\/tr>/gi;
    var trMatch;
    var list = [];
    while ((trMatch = trRegex.exec(sectionHtml)) !== null) {
      var tr = makeMockElement('tr', parseAttrs(trMatch[1]));
      tr.cells = [];
      var cellRegex = /<(th|td)([^>]*)>([\s\S]*?)<\/\1>/gi;
      var cMatch;
      while ((cMatch = cellRegex.exec(trMatch[2])) !== null) {
        var cell = makeMockElement(cMatch[1], parseAttrs(cMatch[2]), decodeHtmlText(cMatch[3]));
        tr.cells.push(cell);
        tr.children.push(cell);
      }
      list.push(tr);
      if (isHead) tHead.children.push(tr);
      else tBody.children.push(tr);
    }
    return list;
  }

  var theadMatch = /<thead[^>]*>([\s\S]*?)<\/thead>/i.exec(html);
  var tbodyMatch = /<tbody[^>]*>([\s\S]*?)<\/tbody>/i.exec(html);
  if (theadMatch) tHead.rows = parseRows(theadMatch[1], true);
  if (tbodyMatch) tBody.rows = parseRows(tbodyMatch[1], false);

  return tableEl;
}

// Fixture A: Real AIA Sample 942753280 (传世鑫选年金保险分红型 + 附加自在B款)
// 23 columns, 3-row thead
var FIXTURE_A_HTML = [
  '<table style="width: 234%;">',
  '  <thead>',
  '    <tr>',
  '      <th rowspan="3">保单年度</th>',
  '      <th rowspan="3">被保险人年龄</th>',
  '      <th rowspan="3">当年度保险费</th>',
  '      <th rowspan="3">累计保险费</th>',
  '      <th colspan="10">红利利益演示</th>',
  '      <th colspan="9">保证利益演示</th>',
  '    </tr>',
  '    <tr>',
  '      <th rowspan="2">当年度增额红利</th>',
  '      <th rowspan="2">累计增额红利</th>',
  '      <th rowspan="2">累计增额红利的现金价值</th>',
  '      <th rowspan="2">总退保给付（总现金价值）</th>',
  '      <th rowspan="2">总身故给付</th>',
  '      <th colspan="2">年金/满期金</th>',
  '      <th rowspan="2">当年度总年金/满期金给付</th>',
  '      <th rowspan="2">累计总年金/满期金给付</th>',
  '      <th rowspan="2">生存总利益</th>',
  '      <th rowspan="2">当年度增额红利</th>',
  '      <th rowspan="2">累计增额红利</th>',
  '      <th rowspan="2">退保金（现金价值）</th>',
  '      <th rowspan="2">身故保险金</th>',
  '      <th colspan="2">年金/满期金</th>',
  '      <th rowspan="2">当年度年金/满期金</th>',
  '      <th rowspan="2">累计年金/满期金</th>',
  '      <th rowspan="2">生存总利益</th>',
  '    </tr>',
  '    <tr>',
  '      <th>当年度总生存年金/满期金给付</th>',
  '      <th>当年度总享老年金/满期金给付</th>',
  '      <th>当年度生存年金/满期金</th>',
  '      <th>当年度享老年金/满期金</th>',
  '    </tr>',
  '  </thead>',
  '  <tbody class="myRedActive">',
  '    <tr py="1" attage="52"><td>1</td><td>52</td><td>1,510,731.50</td><td>1,510,731.50</td><td>66</td><td>66</td><td>16,991</td><td>1,043,681</td><td>1,528,860</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,043,681</td><td>0</td><td>0</td><td>1,026,690</td><td>1,510,732</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,026,690</td></tr>',
  '    <tr py="5" attage="56"><td>5</td><td>56</td><td>0.00</td><td>1,510,731.50</td><td>69</td><td>339</td><td>93,464</td><td>1,436,794</td><td>1,604,196</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,436,794</td><td>0</td><td>0</td><td>1,343,330</td><td>1,510,732</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,343,330</td></tr>',
  '    <tr py="6" attage="57"><td>6</td><td>57</td><td>0.00</td><td>1,510,731.50</td><td>70</td><td>409</td><td>110,800</td><td>1,470,500</td><td>1,600,000</td><td>44,000</td><td>24,000</td><td>68,000</td><td>68,000</td><td>1,538,500</td><td>0</td><td>0</td><td>1,365,000</td><td>1,480,000</td><td>42,000</td><td>22,000</td><td>64,000</td><td>64,000</td><td>1,429,000</td></tr>',
  '    <tr py="7" attage="58"><td>7</td><td>58</td><td>0.00</td><td>1,510,731.50</td><td>71</td><td>480</td><td>128,000</td><td>1,510,000</td><td>1,596,000</td><td>45,000</td><td>25,000</td><td>70,000</td><td>138,000</td><td>1,648,000</td><td>0</td><td>0</td><td>1,386,000</td><td>1,454,000</td><td>42,000</td><td>22,000</td><td>64,000</td><td>128,000</td><td>1,514,000</td></tr>',
  '    <tr py="8" attage="59"><td>8</td><td>59</td><td>0.00</td><td>1,510,731.50</td><td>72</td><td>552</td><td>145,000</td><td>1,550,000</td><td>1,593,000</td><td>45,500</td><td>25,500</td><td>71,000</td><td>209,000</td><td>1,759,000</td><td>0</td><td>0</td><td>1,407,000</td><td>1,440,000</td><td>42,000</td><td>22,000</td><td>64,000</td><td>192,000</td><td>1,599,000</td></tr>',
  '    <tr py="9" attage="60"><td>9</td><td>60</td><td>0.00</td><td>1,510,731.50</td><td>73</td><td>625</td><td>162,210</td><td>1,590,120</td><td>1,590,121</td><td>46,217</td><td>26,410</td><td>72,626</td><td>208,005</td><td>1,798,125</td><td>0</td><td>0</td><td>1,427,910</td><td>1,427,910</td><td>42,000</td><td>24,000</td><td>66,000</td><td>192,000</td><td>1,619,910</td></tr>',
  '    <tr py="36" attage="87"><td>36</td><td>87</td><td>0.00</td><td>1,510,731.50</td><td>101</td><td>2,961</td><td>2,961</td><td>8,461</td><td>8,461</td><td>69,224</td><td>39,557</td><td>108,781</td><td>2,545,025</td><td>2,545,025</td><td>0</td><td>0</td><td>5,500</td><td>5,500</td><td>45,500</td><td>26,000</td><td>71,500</td><td>1,979,500</td><td>1,979,500</td></tr>',
  '  </tbody>',
  '</table>'
].join('\n');

// Build full 36-row realistic Fixture A so row-by-row cashflow & IRR are exact across years 1..36
function buildFixtureAFullHtml() {
  var rowsHtml = [];
  var cumDiv = 0;
  var cumGuar = 0;
  for (var y = 1; y <= 36; y++) {
    var age = 51 + y;
    var annPrem = y === 1 ? '1,510,731.50' : '0.00';
    var cumPrem = '1,510,731.50';
    if (y === 1) {
      rowsHtml.push('<tr py="1" attage="52"><td>1</td><td>52</td><td>1,510,731.50</td><td>1,510,731.50</td><td>66</td><td>66</td><td>16,991</td><td>1,043,681</td><td>1,528,860</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,043,681</td><td>0</td><td>0</td><td>1,026,690</td><td>1,510,732</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,026,690</td></tr>');
    } else if (y === 5) {
      rowsHtml.push('<tr py="5" attage="56"><td>5</td><td>56</td><td>0.00</td><td>1,510,731.50</td><td>69</td><td>339</td><td>93,464</td><td>1,436,794</td><td>1,604,196</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,436,794</td><td>0</td><td>0</td><td>1,343,330</td><td>1,510,732</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,343,330</td></tr>');
    } else if (y === 9) {
      cumDiv = 208005;
      cumGuar = 192000;
      rowsHtml.push('<tr py="9" attage="60"><td>9</td><td>60</td><td>0.00</td><td>1,510,731.50</td><td>73</td><td>625</td><td>162,210</td><td>1,590,120</td><td>1,590,121</td><td>46,217</td><td>26,410</td><td>72,626</td><td>208,005</td><td>1,798,125</td><td>0</td><td>0</td><td>1,427,910</td><td>1,427,910</td><td>42,000</td><td>24,000</td><td>66,000</td><td>192,000</td><td>1,619,910</td></tr>');
    } else if (y === 36) {
      rowsHtml.push('<tr py="36" attage="87"><td>36</td><td>87</td><td>0.00</td><td>1,510,731.50</td><td>101</td><td>2,961</td><td>2,961</td><td>8,461</td><td>8,461</td><td>69,224</td><td>39,557</td><td>108,781</td><td>2,545,025</td><td>2,545,025</td><td>0</td><td>0</td><td>5,500</td><td>5,500</td><td>45,500</td><td>26,000</td><td>71,500</td><td>1,979,500</td><td>1,979,500</td></tr>');
    } else {
      var dAnn = y >= 7 ? Math.round(67687 + (y - 7) * 1417) : 0;
      var gAnn = y >= 7 ? (y < 9 ? 63000 : 66185) : 0;
      cumDiv += dAnn;
      cumGuar += gAnn;
      var dCv = y < 9 ? 1100000 + y * 65000 : Math.max(8461, Math.round(1590120 - (y - 9) * 58000));
      var gCv = y < 9 ? 1050000 + y * 55000 : Math.max(5500, Math.round(1427910 - (y - 9) * 52000));
      var dTot = dCv + cumDiv;
      var gTot = gCv + cumGuar;
      rowsHtml.push('<tr py="' + y + '" attage="' + age + '"><td>' + y + '</td><td>' + age + '</td><td>' + annPrem + '</td><td>' + cumPrem + '</td><td>70</td><td>' + (y * 68) + '</td><td>' + (y * 12000) + '</td><td>' + dCv + '</td><td>' + dCv + '</td><td>' + Math.round(dAnn * 0.64) + '</td><td>' + Math.round(dAnn * 0.36) + '</td><td>' + dAnn + '</td><td>' + cumDiv + '</td><td>' + dTot + '</td><td>0</td><td>0</td><td>' + gCv + '</td><td>' + gCv + '</td><td>' + Math.round(gAnn * 0.64) + '</td><td>' + Math.round(gAnn * 0.36) + '</td><td>' + gAnn + '</td><td>' + cumGuar + '</td><td>' + gTot + '</td></tr>');
    }
  }

  return FIXTURE_A_HTML.replace(/<tbody class="myRedActive">[\s\S]*?<\/tbody>/, '<tbody class="myRedActive">\n' + rowsHtml.join('\n') + '\n</tbody>');
}

// Fixture B: Real AIA Sample 942488238 (友邦传世盈佳珍藏版终身寿险分红型)
// 18 columns, 2-row thead, with duplicate 保证利益_* inside 红利利益演示
function buildFixtureBHtml() {
  var rowsHtml = [];
  for (var y = 1; y <= 75; y++) {
    var age = 29 + y;
    var annPrem = y <= 3 ? 300000 : 0;
    var cumPrem = Math.min(3, y) * 300000;

    if (y === 1) {
      rowsHtml.push('<tr py="1" attage="30"><td>1</td><td>30</td><td>300,000.00</td><td>300,000.00</td><td>483,141</td><td>64,341</td><td>3,099</td><td>3,099</td><td>3,141</td><td>480,000</td><td>61,200</td><td>480,000</td><td>61,200</td><td>0</td><td>0</td><td>0</td><td>480,000</td><td>61,200</td></tr>');
    } else if (y === 5) {
      rowsHtml.push('<tr py="5" attage="34"><td>5</td><td>34</td><td>0.00</td><td>900,000.00</td><td>1,510,348</td><td>650,366</td><td>10,089</td><td>39,486</td><td>42,866</td><td>1,440,000</td><td>607,500</td><td>1,440,000</td><td>607,500</td><td>0</td><td>0</td><td>0</td><td>1,440,000</td><td>607,500</td></tr>');
    } else if (y === 75) {
      rowsHtml.push('<tr py="75" attage="104"><td>75</td><td>104</td><td>0.00</td><td>900,000.00</td><td>7,135,679</td><td>7,135,567</td><td>23,310</td><td>1,151,070</td><td>4,191,967</td><td>2,943,600</td><td>2,943,600</td><td>2,943,600</td><td>2,943,600</td><td>0</td><td>0</td><td>0</td><td>2,943,600</td><td>2,943,600</td></tr>');
    } else {
      var dCV, gCV;
      if (y === 2) { dCV = 172179; gCV = 160000; }
      else if (y === 3) { dCV = 331482; gCV = 310000; }
      else if (y === 4) { dCV = 353572; gCV = 330000; }
      else if (y === 6) { dCV = 947378; gCV = 890000; }
      else if (y === 7) { dCV = 975228; gCV = 905000; }
      else if (y < 75) {
        var t = (y - 7) / (75 - 7);
        dCV = Math.round(975228 * Math.pow(7135567 / 975228, t));
        gCV = Math.round(905000 * Math.pow(2943600 / 905000, t));
      }
      var dDeath = Math.max(dCV, Math.round(cumPrem * 1.6));
      var gDeath = Math.max(gCV, Math.round(cumPrem * 1.6));
      rowsHtml.push('<tr py="' + y + '" attage="' + age + '"><td>' + y + '</td><td>' + age + '</td><td>' + annPrem.toLocaleString('en-US', { minimumFractionDigits: 2 }) + '</td><td>' + cumPrem.toLocaleString('en-US', { minimumFractionDigits: 2 }) + '</td><td>' + dDeath + '</td><td>' + dCV + '</td><td>10000</td><td>40000</td><td>' + Math.max(0, dCV - gCV) + '</td><td>' + gDeath + '</td><td>' + gCV + '</td><td>' + gDeath + '</td><td>' + gCV + '</td><td>0</td><td>0</td><td>0</td><td>' + gDeath + '</td><td>' + gCV + '</td></tr>');
    }
  }

  return [
    '<table style="width: 210%;">',
    '  <thead>',
    '    <tr>',
    '      <th rowspan="2">保单年度</th>',
    '      <th rowspan="2">被保险人年龄</th>',
    '      <th rowspan="2">当年度保险费</th>',
    '      <th rowspan="2">累计保险费</th>',
    '      <th colspan="7">红利利益演示</th>',
    '      <th colspan="7">保证利益演示</th>',
    '    </tr>',
    '    <tr>',
    '      <th>总身故保险金</th>',
    '      <th>总退保金（总现金价值）</th>',
    '      <th>当年度增额红利</th>',
    '      <th>累计增额红利</th>',
    '      <th>累计增额红利的现金价值</th>',
    '      <th>保证利益_身故保险金</th>',
    '      <th>保证利益_退保金（现金价值）</th>',
    '      <th>总身故保险金</th>',
    '      <th>总退保金（总现金价值）</th>',
    '      <th>当年度增额红利</th>',
    '      <th>累计增额红利</th>',
    '      <th>累计增额红利的现金价值</th>',
    '      <th>保证利益_身故保险金</th>',
    '      <th>保证利益_退保金（现金价值）</th>',
    '    </tr>',
    '  </thead>',
    '  <tbody class="myRedActive">',
    rowsHtml.join('\n'),
    '  </tbody>',
    '</table>'
  ].join('\n');
}

// Fixture C: Traditional non-dividend single-scenario whole life (1-row thead)
var FIXTURE_C_HTML = [
  '<table>',
  '  <thead>',
  '    <tr>',
  '      <th>保单年度</th>',
  '      <th>被保险人年龄</th>',
  '      <th>当年度保险费</th>',
  '      <th>累计保险费</th>',
  '      <th>现金价值</th>',
  '      <th>身故保险金</th>',
  '    </tr>',
  '  </thead>',
  '  <tbody>',
  '    <tr py="1" attage="30"><td>1</td><td>30</td><td>100,000</td><td>100,000</td><td>50,000</td><td>120,000</td></tr>',
  '    <tr py="2" attage="31"><td>2</td><td>31</td><td>100,000</td><td>200,000</td><td>130,000</td><td>240,000</td></tr>',
  '    <tr py="3" attage="32"><td>3</td><td>32</td><td>100,000</td><td>300,000</td><td>260,000</td><td>360,000</td></tr>',
  '    <tr py="4" attage="33"><td>4</td><td>33</td><td>0</td><td>300,000</td><td>290,000</td><td>360,000</td></tr>',
  '    <tr py="5" attage="34"><td>5</td><td>34</td><td>0</td><td>300,000</td><td>315,000</td><td>360,000</td></tr>',
  '    <tr py="10" attage="39"><td>10</td><td>39</td><td>0</td><td>300,000</td><td>375,000</td><td>400,000</td></tr>',
  '  </tbody>',
  '</table>'
].join('\n');

// Fixture D: Real AIA Sample (传世金生 + 增利宝万能 合并利益演示, 14 cols, 3-row interleaved thead)
var FIXTURE_UNIVERSAL_COMBINED_HTML = [
  '<table style="width: 208%;">',
  '  <thead>',
  '    <tr>',
  '      <th rowspan="3">保单年度</th>',
  '      <th rowspan="3">被保险人年龄</th>',
  '      <th rowspan="3">当年度保险费</th>',
  '      <th rowspan="3">累计保险费</th>',
  '      <th colspan="2">年金/红利/满期金（转入至万能险个人账户）</th>',
  '      <th colspan="6">退保金（现金价值）</th>',
  '      <th colspan="2">总身故保险金</th>',
  '    </tr>',
  '    <tr>',
  '      <th rowspan="2">非保证</th>',
  '      <th rowspan="2">保证</th>',
  '      <th colspan="3">非保证</th>',
  '      <th colspan="3">保证</th>',
  '      <th rowspan="2">非保证</th>',
  '      <th rowspan="2">保证</th>',
  '    </tr>',
  '    <tr>',
  '      <th>年金险_退保金（现金价值）</th>',
  '      <th>万能险_现金价值</th>',
  '      <th>总退保金（总现金价值）</th>',
  '      <th>年金险_退保金（现金价值）</th>',
  '      <th>万能险_现金价值</th>',
  '      <th>总退保金（总现金价值）</th>',
  '    </tr>',
  '  </thead>',
  '  <tbody class="myRedActive">',
  '    <tr py="1" attage="31"><td>1</td><td>31</td><td>100,100.00</td><td>100,100.00</td><td>0</td><td>0</td><td>41,600</td><td>93</td><td>41,693</td><td>41,600</td><td>91</td><td>41,691</td><td>100,160</td><td>100,160</td></tr>',
  '    <tr py="5" attage="35"><td>5</td><td>35</td><td>100,000.00</td><td>500,300.00</td><td>4,524</td><td>0</td><td>278,400</td><td>12,002</td><td>290,402</td><td>278,400</td><td>296</td><td>278,696</td><td>518,294</td><td>500,480</td></tr>',
  '    <tr py="10" attage="40"><td>10</td><td>40</td><td>0.00</td><td>600,300.00</td><td>13,848</td><td>6,892</td><td>358,600</td><td>88,015</td><td>446,615</td><td>358,600</td><td>35,788</td><td>394,388</td><td>726,752</td><td>655,616</td></tr>',
  '    <tr py="20" attage="50"><td>20</td><td>50</td><td>0.00</td><td>600,300.00</td><td>14,251</td><td>6,892</td><td>410,200</td><td>283,830</td><td>694,030</td><td>410,200</td><td>112,076</td><td>522,276</td><td>907,804</td><td>745,152</td></tr>',
  '    <tr py="30" attage="60"><td>30</td><td>60</td><td>0.00</td><td>600,300.00</td><td>14,735</td><td>6,892</td><td>480,300</td><td>552,371</td><td>1,032,671</td><td>480,300</td><td>195,533</td><td>675,833</td><td>1,152,371</td><td>841,640</td></tr>',
  '  </tbody>',
  '</table>'
].join('\n');

// Fixture E: Real AIA Sample (增利宝万能险独立表, 23 cols, 2-row interleaved thead with scenario-specific premiums)
var FIXTURE_UNIVERSAL_RIDER_HTML = [
  '<table style="width: 325%;">',
  '  <thead>',
  '    <tr>',
  '      <th rowspan="2">保单年度</th>',
  '      <th rowspan="2">被保险人年龄</th>',
  '      <th rowspan="2">期交保险费</th>',
  '      <th rowspan="2">追加保险费</th>',
  '      <th colspan="2">转入保险费</th>',
  '      <th colspan="2">累计保险费</th>',
  '      <th colspan="2">初始费用</th>',
  '      <th colspan="2">当年度进入个人账户的金额</th>',
  '      <th colspan="2">持续奖金</th>',
  '      <th rowspan="2">保单管理费</th>',
  '      <th colspan="2">风险保险费</th>',
  '      <th colspan="2">个人账户价值</th>',
  '      <th colspan="2">现金价值</th>',
  '      <th colspan="2">身故保险金</th>',
  '    </tr>',
  '    <tr>',
  '      <th>非保证</th><th>保证</th>',
  '      <th>非保证</th><th>保证</th>',
  '      <th>非保证</th><th>保证</th>',
  '      <th>非保证</th><th>保证</th>',
  '      <th>非保证</th><th>保证</th>',
  '      <th>非保证</th><th>保证</th>',
  '      <th>非保证</th><th>保证</th>',
  '      <th>非保证</th><th>保证</th>',
  '      <th>非保证</th><th>保证</th>',
  '    </tr>',
  '  </thead>',
  '  <tbody class="myRedActive">',
  '    <tr py="1" attage="31"><td>1</td><td>31</td><td>100.00</td><td>0</td><td>0</td><td>0</td><td>100.00</td><td>100.00</td><td>5</td><td>5</td><td>95</td><td>95</td><td>0</td><td>0</td><td>0</td><td>0.02</td><td>0.02</td><td>98</td><td>96</td><td>93</td><td>91</td><td>160</td><td>160</td></tr>',
  '    <tr py="5" attage="35"><td>5</td><td>35</td><td>0.00</td><td>0</td><td>4,524</td><td>0</td><td>11,434.00</td><td>300.00</td><td>45</td><td>0</td><td>4,479</td><td>0</td><td>114</td><td>3</td><td>0</td><td>2.33</td><td>0.07</td><td>12,123</td><td>299</td><td>12,002</td><td>296</td><td>18,294</td><td>480</td></tr>',
  '    <tr py="10" attage="40"><td>10</td><td>40</td><td>0.00</td><td>0</td><td>13,848</td><td>6,892</td><td>79,220.00</td><td>34,760.00</td><td>138</td><td>69</td><td>13,710</td><td>6,823</td><td>138</td><td>69</td><td>0</td><td>22.22</td><td>11.09</td><td>88,015</td><td>35,788</td><td>88,015</td><td>35,788</td><td>126,752</td><td>55,616</td></tr>',
  '    <tr py="20" attage="50"><td>20</td><td>50</td><td>0.00</td><td>0</td><td>14,251</td><td>6,892</td><td>219,860.00</td><td>103,680.00</td><td>143</td><td>69</td><td>14,108</td><td>6,823</td><td>143</td><td>69</td><td>0</td><td>42.54</td><td>50.17</td><td>283,830</td><td>112,076</td><td>283,830</td><td>112,076</td><td>307,804</td><td>145,152</td></tr>',
  '    <tr py="30" attage="60"><td>30</td><td>60</td><td>0.00</td><td>0</td><td>14,735</td><td>6,892</td><td>364,958.00</td><td>172,600.00</td><td>147</td><td>69</td><td>14,588</td><td>6,823</td><td>147</td><td>69</td><td>0</td><td>0.00</td><td>166.30</td><td>552,371</td><td>195,533</td><td>552,371</td><td>195,533</td><td>552,371</td><td>241,640</td></tr>',
  '  </tbody>',
  '</table>'
].join('\n');

// Fixture F: Real AIA Sample (传世金生现金红利年金独立表, 14 cols, 2-row interleaved thead)
var FIXTURE_CASH_DIVIDEND_MAIN_HTML = [
  '<table>',
  '  <thead>',
  '    <tr>',
  '      <th rowspan="2">保单年度</th>',
  '      <th rowspan="2">被保险人年龄</th>',
  '      <th rowspan="2">当年度保险费</th>',
  '      <th rowspan="2">累计保险费</th>',
  '      <th colspan="2">生存总利益</th>',
  '      <th colspan="4">保证利益</th>',
  '      <th colspan="2">当年度现金红利</th>',
  '      <th colspan="2">累计现金红利</th>',
  '    </tr>',
  '    <tr>',
  '      <th>红利利益演示</th><th>保证利益演示</th>',
  '      <th>年金/满期金</th><th>累计年金/满期金</th><th>退保金（现金价值）</th><th>身故保险金</th>',
  '      <th>红利利益演示</th><th>保证利益演示</th>',
  '      <th>红利利益演示</th><th>保证利益演示</th>',
  '    </tr>',
  '  </thead>',
  '  <tbody class="myRedActive">',
  '    <tr py="1" attage="31"><td>1</td><td>31</td><td>100,000.00</td><td>100,000.00</td><td>42,663</td><td>41,600</td><td>0</td><td>0</td><td>41,600</td><td>100,000</td><td>1,063</td><td>0</td><td>1,063</td><td>0</td></tr>',
  '    <tr py="5" attage="35"><td>5</td><td>35</td><td>100,000.00</td><td>500,000.00</td><td>295,252</td><td>278,400</td><td>6,892</td><td>6,892</td><td>278,400</td><td>500,000</td><td>5,718</td><td>0</td><td>16,852</td><td>0</td></tr>',
  '    <tr py="10" attage="40"><td>10</td><td>40</td><td>0.00</td><td>600,000.00</td><td>444,513</td><td>393,060</td><td>6,892</td><td>41,352</td><td>358,600</td><td>600,000</td><td>6,993</td><td>0</td><td>51,453</td><td>0</td></tr>',
  '    <tr py="20" attage="50"><td>20</td><td>50</td><td>0.00</td><td>600,000.00</td><td>637,164</td><td>513,580</td><td>6,892</td><td>110,272</td><td>410,200</td><td>600,000</td><td>7,404</td><td>0</td><td>123,584</td><td>0</td></tr>',
  '    <tr py="30" attage="60"><td>30</td><td>60</td><td>0.00</td><td>600,000.00</td><td>852,855</td><td>652,600</td><td>6,892</td><td>179,192</td><td>480,300</td><td>600,000</td><td>7,897</td><td>0</td><td>200,255</td><td>0</td></tr>',
  '  </tbody>',
  '</table>'
].join('\n');

module.exports = {
  createTableFromHtml: createTableFromHtml,
  FIXTURE_A_HTML: buildFixtureAFullHtml(),
  FIXTURE_B_HTML: buildFixtureBHtml(),
  FIXTURE_C_HTML: FIXTURE_C_HTML,
  FIXTURE_UNIVERSAL_COMBINED_HTML: FIXTURE_UNIVERSAL_COMBINED_HTML,
  FIXTURE_UNIVERSAL_RIDER_HTML: FIXTURE_UNIVERSAL_RIDER_HTML,
  FIXTURE_CASH_DIVIDEND_MAIN_HTML: FIXTURE_CASH_DIVIDEND_MAIN_HTML
};
