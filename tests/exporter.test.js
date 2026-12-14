'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var os = require('node:os');
var path = require('node:path');
var execFileSync = require('node:child_process').execFileSync;

var TableParser = require('../src/core/table-parser.js');
var Finance = require('../src/core/finance.js');
var Exporter = require('../src/core/exporter.js');
var fixtures = require('./fixtures/aia-tables.js');

test('Exporter.buildCSV: produces UTF-8 BOM, headers, and computed IRR columns', function () {
  var tableEl = fixtures.createTableFromHtml(fixtures.FIXTURE_B_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed);
  var csv = Exporter.buildCSV(parsed, analysis);

  assert.equal(csv.charCodeAt(0), 0xFEFF);
  var lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 1 + 75);
  assert.ok(lines[0].indexOf('保单年度') !== -1);
  assert.ok(lines[0].indexOf('保证IRR(复利)') !== -1);
  assert.ok(lines[0].indexOf('红利IRR(复利)') !== -1);
  assert.ok(lines[75].indexOf('2.84%') !== -1);
  assert.ok(lines[75].indexOf('1.61%') !== -1);
});

test('Exporter.buildXLSX: generates valid ZIP + OOXML XML sheets verified by Python zipfile & ElementTree', function () {
  var tableEl = fixtures.createTableFromHtml(fixtures.FIXTURE_A_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed);
  var metadata = {
    title: '友邦传世鑫选年金保险（分红型）',
    insured: { name: '王测试', gender: '男', age: '52岁' }
  };

  var xlsxBytes = Exporter.buildXLSX(parsed, analysis, metadata);
  assert.ok(xlsxBytes instanceof Uint8Array);
  // PK zip signature
  assert.equal(xlsxBytes[0], 0x50);
  assert.equal(xlsxBytes[1], 0x4B);

  var tmpFile = path.join(os.tmpdir(), 'wondersis_test_' + Date.now() + '.xlsx');
  fs.writeFileSync(tmpFile, xlsxBytes);

  try {
    var pyScript = [
      'import sys, zipfile, xml.etree.ElementTree as ET',
      'p = sys.argv[1]',
      'with zipfile.ZipFile(p, "r") as zf:',
      '    bad = zf.testzip()',
      '    assert bad is None, f"Corrupt zip entry: {bad}"',
      '    names = set(zf.namelist())',
      '    expected = {"[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"}',
      '    assert expected.issubset(names), f"Missing files: {expected - names}"',
      '    for n in expected:',
      '        ET.fromstring(zf.read(n))',
      '    s1 = ET.fromstring(zf.read("xl/worksheets/sheet1.xml"))',
      '    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}',
      '    merges = s1.findall(".//m:mergeCell", ns)',
      '    merge_refs = [m.attrib["ref"] for m in merges]',
      '    assert any(ref.startswith("A1:") for ref in merge_refs), f"Expected A1 disclaimer merge, got {merge_refs}"',
      '    assert len(merges) >= 6, f"Expected merged disclaimer and headers, got {len(merges)}"',
      '    rows = s1.findall(".//m:sheetData/m:row", ns)',
      '    assert len(rows) == 1 + 3 + 36, f"Expected 40 rows, got {len(rows)}"',
      '    s1_r1_text = rows[0].find("./m:c[1]/m:is/m:t", ns).text',
      '    assert s1_r1_text == "本文档仅用于交流学习，请勿作为展业资料直接发送给客户", f"Unexpected sheet1 row1: {s1_r1_text}"',
      '    s1_r2_text = rows[1].find("./m:c[1]/m:is/m:t", ns).text',
      '    assert s1_r2_text == "保单年度", f"Expected header on row2, got {s1_r2_text}"',
      '    pane = s1.find(".//m:sheetViews/m:sheetView/m:pane", ns)',
      '    assert pane.attrib["ySplit"] == "4", f"Expected ySplit=4, got {pane.attrib}"',
      '    s2 = ET.fromstring(zf.read("xl/worksheets/sheet2.xml"))',
      '    s2_rows = s2.findall(".//m:sheetData/m:row", ns)',
      '    assert len(s2_rows) > 9',
      '    s2_r1_text = s2_rows[0].find("./m:c[1]/m:is/m:t", ns).text',
      '    assert s2_r1_text == "本文档仅用于交流学习，请勿作为展业资料直接发送给客户", f"Unexpected sheet2 row1: {s2_r1_text}"',
      'print("XLSX_VALID_OK")'
    ].join('\n');

    var output = execFileSync('python3', ['-c', pyScript, tmpFile], { encoding: 'utf8' });
    assert.ok(output.indexOf('XLSX_VALID_OK') !== -1);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('Exporter.buildTextSummary: produces concise formatted WeChat summary', function () {
  var tableEl = fixtures.createTableFromHtml(fixtures.FIXTURE_B_HTML);
  var parsed = TableParser.parseTable(tableEl);
  var analysis = Finance.analyzeIllustration(parsed);
  var summary = Exporter.buildTextSummary(parsed, analysis, { title: '传世盈佳珍藏版' }, 74);

  assert.ok(summary.indexOf('传世盈佳珍藏版') !== -1);
  assert.ok(summary.indexOf('900,000') !== -1);
  assert.ok(summary.indexOf('2.84%') !== -1);
  assert.ok(summary.indexOf('9.36%') !== -1);
});
