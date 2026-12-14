(function (root) {
  'use strict';

  var Settings = root && root.WonderSIS && root.WonderSIS.Settings
    ? root.WonderSIS.Settings
    : (typeof require !== 'undefined' ? require('./settings.js') : null);

  var formatCurrency = Settings
    ? Settings.formatCurrency
    : function (n, dec) {
        if (n === null || n === undefined || !Number.isFinite(n)) return '—';
        return n.toFixed(dec || 0);
      };

  var formatPercent = Settings
    ? Settings.formatPercent
    : function (r, dec) {
        if (r === null || r === undefined || !Number.isFinite(r)) return '—';
        return (r * 100).toFixed(dec || 2) + '%';
      };

  var formatMultiple = Settings
    ? Settings.formatMultiple
    : function (m) {
        if (m === null || m === undefined || !Number.isFinite(m)) return '—';
        return m.toFixed(2) + '×';
      };

  // Precompute CRC-32 table
  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var i = 0; i < 256; i++) {
      var c = i;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      table[i] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function encodeUtf8(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(str, 'utf8'));
    }
    var arr = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) arr.push(c);
      else if (c < 0x800) arr.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
      else arr.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
    }
    return new Uint8Array(arr);
  }

  function buildZipStore(entries) {
    var fileRecords = [];
    var offset = 0;

    entries.forEach(function (entry) {
      var nameBytes = encodeUtf8(entry.name);
      var dataBytes = typeof entry.data === 'string' ? encodeUtf8(entry.data) : entry.data;
      var crc = crc32(dataBytes);

      var lfh = new Uint8Array(30 + nameBytes.length);
      var dv = new DataView(lfh.buffer);
      dv.setUint32(0, 0x04034B50, true);
      dv.setUint16(4, 20, true);      // version needed
      dv.setUint16(6, 0x0800, true);  // UTF-8 filename flag
      dv.setUint16(8, 0, true);       // compression: Store (0)
      dv.setUint16(10, 0, true);      // mod time
      dv.setUint16(12, 0x5421, true); // mod date
      dv.setUint32(14, crc, true);
      dv.setUint32(18, dataBytes.length, true);
      dv.setUint32(22, dataBytes.length, true);
      dv.setUint16(26, nameBytes.length, true);
      dv.setUint16(28, 0, true);
      lfh.set(nameBytes, 30);

      fileRecords.push({
        nameBytes: nameBytes,
        dataBytes: dataBytes,
        lfh: lfh,
        crc: crc,
        offset: offset
      });

      offset += lfh.length + dataBytes.length;
    });

    var cdParts = [];
    var cdSize = 0;

    fileRecords.forEach(function (rec) {
      var cdh = new Uint8Array(46 + rec.nameBytes.length);
      var dv = new DataView(cdh.buffer);
      dv.setUint32(0, 0x02014B50, true);
      dv.setUint16(4, 20, true);      // version made by
      dv.setUint16(6, 20, true);      // version needed
      dv.setUint16(8, 0x0800, true);  // UTF-8 flag
      dv.setUint16(10, 0, true);      // Store
      dv.setUint16(12, 0, true);      // mod time
      dv.setUint16(14, 0x5421, true); // mod date
      dv.setUint32(16, rec.crc, true);
      dv.setUint32(20, rec.dataBytes.length, true);
      dv.setUint32(24, rec.dataBytes.length, true);
      dv.setUint16(28, rec.nameBytes.length, true);
      dv.setUint16(30, 0, true);
      dv.setUint16(32, 0, true);
      dv.setUint16(34, 0, true);
      dv.setUint16(36, 0, true);
      dv.setUint32(38, 0, true);
      dv.setUint32(42, rec.offset, true);
      cdh.set(rec.nameBytes, 46);
      cdParts.push(cdh);
      cdSize += cdh.length;
    });

    var eocd = new Uint8Array(22);
    var eodv = new DataView(eocd.buffer);
    eodv.setUint32(0, 0x06054B50, true);
    eodv.setUint16(4, 0, true);
    eodv.setUint16(6, 0, true);
    eodv.setUint16(8, fileRecords.length, true);
    eodv.setUint16(10, fileRecords.length, true);
    eodv.setUint32(12, cdSize, true);
    eodv.setUint32(16, offset, true);
    eodv.setUint16(20, 0, true);

    var totalSize = offset + cdSize + eocd.length;
    var out = new Uint8Array(totalSize);
    var pos = 0;

    fileRecords.forEach(function (rec) {
      out.set(rec.lfh, pos);
      pos += rec.lfh.length;
      out.set(rec.dataBytes, pos);
      pos += rec.dataBytes.length;
    });

    cdParts.forEach(function (cdh) {
      out.set(cdh, pos);
      pos += cdh.length;
    });

    out.set(eocd, pos);
    return out;
  }

  function escapeXml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colToLetter(colIdx) {
    var n = colIdx + 1;
    var s = '';
    while (n > 0) {
      var rem = (n - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function makeCellRef(rowIdx1, colIdx0) {
    return colToLetter(colIdx0) + String(rowIdx1);
  }

  function renderCellXml(rowIdx1, colIdx0, val, styleId) {
    var ref = makeCellRef(rowIdx1, colIdx0);
    var sAttr = styleId ? ' s="' + styleId + '"' : '';
    if (typeof val === 'number' && Number.isFinite(val)) {
      return '<c r="' + ref + '" t="n"' + sAttr + '><v>' + String(val) + '</v></c>';
    }
    var txt = escapeXml(val === null || val === undefined ? '' : String(val));
    return '<c r="' + ref + '" t="inlineStr"' + sAttr + '><is><t xml:space="preserve">' + txt + '</t></is></c>';
  }

  function parseRawCellNumber(str) {
    if (typeof str === 'number') return Number.isFinite(str) ? str : null;
    if (!str) return null;
    var cleaned = String(str).replace(/[\s,，￥$¥元]/g, '').trim();
    if (!cleaned || cleaned === '-' || cleaned === '--' || cleaned === '—' || cleaned === '/') return null;
    if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
      var n = Number(cleaned);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  }

  function escapeCsvCell(val) {
    var s = String(val === null || val === undefined ? '' : val);
    if (/[",\r\n]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  function getCalcColumnsSpec(analysis) {
    var cols = [
      { key: 'g_total', group: 'WonderSIS 测算（保证）', label: '保证生存总利益', kind: 'currency', scenario: 'guaranteed', field: 'totalLiving' },
      { key: 'g_irr', group: 'WonderSIS 测算（保证）', label: '保证IRR(复利)', kind: 'percent', scenario: 'guaranteed', field: 'irr' },
      { key: 'g_simple', group: 'WonderSIS 测算（保证）', label: '保证折合单利', kind: 'percent', scenario: 'guaranteed', field: 'simpleRate' },
      { key: 'g_mult', group: 'WonderSIS 测算（保证）', label: '保证回报倍数', kind: 'multiple', scenario: 'guaranteed', field: 'multiple' }
    ];
    if (analysis && analysis.hasDividend) {
      var ngLabel = analysis.nonGuaranteedLabel || '红利';
      cols.push(
        { key: 'd_total', group: 'WonderSIS 测算（' + ngLabel + '）', label: ngLabel + '生存总利益', kind: 'currency', scenario: 'dividend', field: 'totalLiving' },
        { key: 'd_irr', group: 'WonderSIS 测算（' + ngLabel + '）', label: ngLabel + 'IRR(复利)', kind: 'percent', scenario: 'dividend', field: 'irr' },
        { key: 'd_simple', group: 'WonderSIS 测算（' + ngLabel + '）', label: ngLabel + '折合单利', kind: 'percent', scenario: 'dividend', field: 'simpleRate' },
        { key: 'd_mult', group: 'WonderSIS 测算（' + ngLabel + '）', label: ngLabel + '回报倍数', kind: 'multiple', scenario: 'dividend', field: 'multiple' }
      );
    }
    if (analysis && analysis.hasSimulated) {
      var pct = Math.round((analysis.options.realizationRate || 1) * 100);
      cols.push(
        { key: 's_total', group: '模拟实现率(' + pct + '%)', label: '模拟生存总利益', kind: 'currency', scenario: 'simulated', field: 'totalLiving' },
        { key: 's_irr', group: '模拟实现率(' + pct + '%)', label: '模拟IRR(复利)', kind: 'percent', scenario: 'simulated', field: 'irr' }
      );
    }
    return cols;
  }

  function buildCSV(parsed, analysis) {
    var origCols = (parsed && parsed.columns) || [];
    var calcCols = getCalcColumnsSpec(analysis);

    var headerRow = origCols.map(function (c) {
      return c.fullLabel || c.leafLabel || ('列' + (c.index + 1));
    }).concat(calcCols.map(function (cc) {
      return cc.label;
    }));

    var lines = [headerRow.map(escapeCsvCell).join(',')];
    var rawRows = (parsed && parsed.rawRows) || [];
    var analyzedRows = (analysis && analysis.rows) || [];

    for (var i = 0; i < analyzedRows.length; i++) {
      var raw = rawRows[i] || [];
      var aRow = analyzedRows[i];
      var outCells = [];

      for (var c = 0; c < origCols.length; c++) {
        var rawText = raw[c] !== undefined ? raw[c] : '';
        var num = parseRawCellNumber(rawText);
        outCells.push(num !== null ? num : rawText);
      }

      calcCols.forEach(function (cc) {
        var scenObj = aRow[cc.scenario];
        var val = scenObj ? scenObj[cc.field] : null;
        if (val === null || val === undefined || !Number.isFinite(val)) {
          outCells.push('');
        } else if (cc.kind === 'percent') {
          outCells.push((val * 100).toFixed(2) + '%');
        } else if (cc.kind === 'multiple') {
          outCells.push(val.toFixed(2));
        } else {
          outCells.push(Math.round(val * 100) / 100);
        }
      });

      lines.push(outCells.map(escapeCsvCell).join(','));
    }

    return '\uFEFF' + lines.join('\r\n');
  }

  var EXCEL_DISCLAIMER_TEXT = '本文档仅用于交流学习，请勿作为展业资料直接发送给客户';

  /**
   * Style indices in xl/styles.xml:
   * 0: Default body (Calibri/PingFang, 10pt)
   * 1: Top Header Crimson (#C8102E fill, bold white, centered)
   * 2: Sub Header Rose (#FBE8EC fill, bold #7F1D1D, centered)
   * 3: Body Text/Int centered
   * 4: Body Zebra Text/Int centered (#F9FAFB)
   * 5: Currency #,##0.00 (white)
   * 6: Currency #,##0.00 (zebra)
   * 7: Percent 0.00% (white)
   * 8: Percent 0.00% (zebra)
   * 9: Multiple 0.00"×" (white)
   * 10: Multiple 0.00"×" (zebra)
   * 11: Section Title Banner (#1E293B fill, bold white, left)
   * 12: Breakeven Highlight Currency (#ECFDF5 fill, bold #065F46)
   * 13: Breakeven Highlight Percent (#ECFDF5 fill, bold #065F46)
   * 14: Bold Label Key (#F3F4F6 fill, bold #111827)
   * 15: Summary Value Left (#FFFFFF, #111827)
   * 16: Study Disclaimer Banner (#FFFBEB fill, bold #92400E, left)
   */
  function buildStylesXml() {
    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      '  <numFmts count="3">',
      '    <numFmt numFmtId="164" formatCode="#,##0.00"/>',
      '    <numFmt numFmtId="165" formatCode="0.00%"/>',
      '    <numFmt numFmtId="166" formatCode="0.00&quot;x&quot;"/>',
      '  </numFmts>',
      '  <fonts count="6">',
      '    <font><sz val="10"/><color rgb="FF111827"/><name val="Microsoft YaHei"/></font>',
      '    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Microsoft YaHei"/></font>',
      '    <font><b/><sz val="10"/><color rgb="FF7F1D1D"/><name val="Microsoft YaHei"/></font>',
      '    <font><b/><sz val="10"/><color rgb="FF065F46"/><name val="Microsoft YaHei"/></font>',
      '    <font><b/><sz val="10"/><color rgb="FF111827"/><name val="Microsoft YaHei"/></font>',
      '    <font><b/><sz val="10"/><color rgb="FF92400E"/><name val="Microsoft YaHei"/></font>',
      '  </fonts>',
      '  <fills count="8">',
      '    <fill><patternFill patternType="none"/></fill>',
      '    <fill><patternFill patternType="gray125"/></fill>',
      '    <fill><patternFill patternType="solid"><fgColor rgb="FFC8102E"/></patternFill></fill>',
      '    <fill><patternFill patternType="solid"><fgColor rgb="FFFBE8EC"/></patternFill></fill>',
      '    <fill><patternFill patternType="solid"><fgColor rgb="FFF9FAFB"/></patternFill></fill>',
      '    <fill><patternFill patternType="solid"><fgColor rgb="FF1E293B"/></patternFill></fill>',
      '    <fill><patternFill patternType="solid"><fgColor rgb="FFECFDF5"/></patternFill></fill>',
      '    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFBEB"/></patternFill></fill>',
      '  </fills>',
      '  <borders count="2">',
      '    <border><left/><right/><top/><bottom/><diagonal/></border>',
      '    <border>',
      '      <left style="thin"><color rgb="FFE5E7EB"/></left>',
      '      <right style="thin"><color rgb="FFE5E7EB"/></right>',
      '      <top style="thin"><color rgb="FFE5E7EB"/></top>',
      '      <bottom style="thin"><color rgb="FFE5E7EB"/></bottom>',
      '      <diagonal/>',
      '    </border>',
      '  </borders>',
      '  <cellStyleXfs count="1">',
      '    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>',
      '  </cellStyleXfs>',
      '  <cellXfs count="17">',
      '    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1"/>',
      '    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
      '    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>',
      '    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
      '    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>',
      '    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
      '    <xf numFmtId="164" fontId="0" fillId="4" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
      '    <xf numFmtId="165" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
      '    <xf numFmtId="165" fontId="0" fillId="4" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
      '    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
      '    <xf numFmtId="166" fontId="0" fillId="4" borderId="1" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
      '    <xf numFmtId="0" fontId="1" fillId="5" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
      '    <xf numFmtId="164" fontId="3" fillId="6" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
      '    <xf numFmtId="165" fontId="3" fillId="6" borderId="1" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
      '    <xf numFmtId="0" fontId="4" fillId="4" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
      '    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
      '    <xf numFmtId="0" fontId="5" fillId="7" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
      '  </cellXfs>',
      '  <cellStyles count="1">',
      '    <cellStyle name="Normal" xfId="0" builtinId="0"/>',
      '  </cellStyles>',
      '</styleSheet>'
    ].join('\n');
  }

  function computeHeaderMerges(headerGrid, totalHeaderRows, origColCount, calcCols, rowOffset) {
    var offset = rowOffset || 0;
    // Build combined header matrix of [totalHeaderRows][totalCols]
    var totalCols = origColCount + calcCols.length;
    var matrix = [];
    for (var r = 0; r < totalHeaderRows; r++) {
      var row = [];
      for (var c = 0; c < origColCount; c++) {
        row.push((headerGrid[r] && headerGrid[r][c]) || '');
      }
      for (var cc = 0; cc < calcCols.length; cc++) {
        if (totalHeaderRows === 1) {
          row.push(calcCols[cc].label);
        } else if (r === totalHeaderRows - 1) {
          row.push(calcCols[cc].label);
        } else {
          row.push(calcCols[cc].group);
        }
      }
      matrix.push(row);
    }

    var merges = [];
    var visited = [];
    for (var rr = 0; rr < totalHeaderRows; rr++) {
      visited.push(new Array(totalCols).fill(false));
    }

    for (var r0 = 0; r0 < totalHeaderRows; r0++) {
      for (var c0 = 0; c0 < totalCols; c0++) {
        if (visited[r0][c0]) continue;
        var val = matrix[r0][c0];
        if (!val) {
          visited[r0][c0] = true;
          continue;
        }
        // Horizontal span while value matches and top ancestors match
        var cEnd = c0;
        while (cEnd + 1 < totalCols && !visited[r0][cEnd + 1] && matrix[r0][cEnd + 1] === val) {
          var sameAbove = true;
          for (var up = 0; up < r0; up++) {
            if (matrix[up][cEnd + 1] !== matrix[up][c0]) {
              sameAbove = false;
              break;
            }
          }
          if (!sameAbove) break;
          cEnd++;
        }
        // Vertical span downward if all cells in [c0..cEnd] have identical val
        var rEnd = r0;
        while (rEnd + 1 < totalHeaderRows) {
          var allMatch = true;
          for (var chk = c0; chk <= cEnd; chk++) {
            if (visited[rEnd + 1][chk] || matrix[rEnd + 1][chk] !== val) {
              allMatch = false;
              break;
            }
          }
          if (!allMatch) break;
          rEnd++;
        }

        for (var mr = r0; mr <= rEnd; mr++) {
          for (var mc = c0; mc <= cEnd; mc++) {
            visited[mr][mc] = true;
          }
        }
        if (rEnd > r0 || cEnd > c0) {
          merges.push(makeCellRef(r0 + 1 + offset, c0) + ':' + makeCellRef(rEnd + 1 + offset, cEnd));
        }
      }
    }

    return { matrix: matrix, merges: merges };
  }

  function buildSheet1Xml(parsed, analysis) {
    var origCols = (parsed && parsed.columns) || [];
    var headerGrid = (parsed && parsed.headerGrid) || [];
    var calcCols = getCalcColumnsSpec(analysis);
    var headerRowCount = Math.max(1, headerGrid.length);

    if (headerGrid.length === 0) {
      headerGrid = [origCols.map(function (c) { return c.leafLabel || ''; })];
    }

    var disclaimerRowCount = 1;
    var hdr = computeHeaderMerges(headerGrid, headerRowCount, origCols.length, calcCols, disclaimerRowCount);
    var totalCols = origCols.length + calcCols.length;
    var rawRows = (parsed && parsed.rawRows) || [];
    var analyzedRows = (analysis && analysis.rows) || [];

    var breakevenYearG = analysis && analysis.breakeven && analysis.breakeven.guaranteed
      ? analysis.breakeven.guaranteed.policyYear : null;
    var breakevenYearD = analysis && analysis.breakeven && analysis.breakeven.dividend
      ? analysis.breakeven.dividend.policyYear : null;

    var colWidths = new Array(totalCols).fill(14);
    for (var ci = 0; ci < origCols.length; ci++) {
      var lbl = origCols[ci].leafLabel || '';
      colWidths[ci] = Math.min(26, Math.max(11, lbl.length * 2 + 4));
    }
    for (var cci = 0; cci < calcCols.length; cci++) {
      colWidths[origCols.length + cci] = Math.max(15, calcCols[cci].label.length * 2 + 3);
    }

    var colsXml = '<cols>';
    for (var w = 0; w < totalCols; w++) {
      colsXml += '<col min="' + (w + 1) + '" max="' + (w + 1) + '" width="' + colWidths[w] + '" customWidth="1"/>';
    }
    colsXml += '</cols>';

    var rowsXml = [];
    // Row 1: Compliance disclaimer banner
    var disclaimerCells = [];
    for (var dc = 0; dc < totalCols; dc++) {
      disclaimerCells.push(renderCellXml(1, dc, dc === 0 ? EXCEL_DISCLAIMER_TEXT : '', 16));
    }
    rowsXml.push('<row r="1" ht="22" customHeight="1">' + disclaimerCells.join('') + '</row>');

    var merges = [];
    if (totalCols > 1) {
      merges.push(makeCellRef(1, 0) + ':' + makeCellRef(1, totalCols - 1));
    }
    merges = merges.concat(hdr.merges);

    // Header rows
    for (var r = 0; r < hdr.matrix.length; r++) {
      var rowNum = disclaimerRowCount + r + 1;
      var styleId = r === 0 ? 1 : 2;
      var cells = [];
      for (var c = 0; c < totalCols; c++) {
        cells.push(renderCellXml(rowNum, c, hdr.matrix[r][c], styleId));
      }
      rowsXml.push('<row r="' + rowNum + '" ht="24" customHeight="1">' + cells.join('') + '</row>');
    }

    // Data rows
    for (var i = 0; i < analyzedRows.length; i++) {
      var dataRowNum = disclaimerRowCount + headerRowCount + i + 1;
      var isZebra = i % 2 === 1;
      var raw = rawRows[i] || [];
      var aRow = analyzedRows[i];
      var isBE = (breakevenYearG && aRow.policyYear === breakevenYearG) ||
                 (breakevenYearD && aRow.policyYear === breakevenYearD);
      var rowCells = [];

      for (var oc = 0; oc < origCols.length; oc++) {
        var rawText = raw[oc] !== undefined ? raw[oc] : '';
        var num = parseRawCellNumber(rawText);
        var isYearOrAge = oc === parsed.mapping.policyYear || oc === parsed.mapping.age;
        if (num !== null) {
          var st = isYearOrAge ? (isZebra ? 4 : 3) : (isBE ? 12 : (isZebra ? 6 : 5));
          rowCells.push(renderCellXml(dataRowNum, oc, num, st));
        } else {
          rowCells.push(renderCellXml(dataRowNum, oc, rawText, isZebra ? 4 : 3));
        }
      }

      for (var cc = 0; cc < calcCols.length; cc++) {
        var spec = calcCols[cc];
        var scenObj = aRow[spec.scenario];
        var val = scenObj ? scenObj[spec.field] : null;
        var colPos = origCols.length + cc;
        if (val === null || val === undefined || !Number.isFinite(val)) {
          rowCells.push(renderCellXml(dataRowNum, colPos, '—', isZebra ? 4 : 3));
        } else {
          var calcStyle = 5;
          if (spec.kind === 'percent') calcStyle = isBE ? 13 : (isZebra ? 8 : 7);
          else if (spec.kind === 'multiple') calcStyle = isZebra ? 10 : 9;
          else calcStyle = isBE ? 12 : (isZebra ? 6 : 5);
          rowCells.push(renderCellXml(dataRowNum, colPos, val, calcStyle));
        }
      }

      rowsXml.push('<row r="' + dataRowNum + '" ht="19" customHeight="1">' + rowCells.join('') + '</row>');
    }

    var mergesXml = '';
    if (merges.length > 0) {
      mergesXml = '<mergeCells count="' + merges.length + '">' +
        merges.map(function (ref) { return '<mergeCell ref="' + ref + '"/>'; }).join('') +
        '</mergeCells>';
    }

    var freezeCol = 2;
    var freezeRowCount = disclaimerRowCount + headerRowCount;
    var topLeftAfterFreeze = makeCellRef(freezeRowCount + 1, freezeCol);

    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      '  <sheetViews>',
      '    <sheetView workbookViewId="0">',
      '      <pane xSplit="' + freezeCol + '" ySplit="' + freezeRowCount + '" topLeftCell="' + topLeftAfterFreeze + '" activePane="bottomRight" state="frozen"/>',
      '    </sheetView>',
      '  </sheetViews>',
      '  <sheetFormatPr defaultRowHeight="19"/>',
      '  ' + colsXml,
      '  <sheetData>',
      rowsXml.join('\n'),
      '  </sheetData>',
      mergesXml,
      '</worksheet>'
    ].join('\n');
  }

  function buildSheet2Xml(parsed, analysis, metadata) {
    var s = (analysis && analysis.summary) || {};
    var meta = metadata || {};
    var opts = (analysis && analysis.options) || {};
    var beG = analysis && analysis.breakeven && analysis.breakeven.guaranteed;
    var beD = analysis && analysis.breakeven && analysis.breakeven.dividend;
    var hasDividend = Boolean(analysis && analysis.hasDividend);
    var ngLabel = (analysis && analysis.nonGuaranteedLabel) || '红利';

    var rowsXml = [];
    var r = 1;

    function addBanner(text, spanCols, styleId) {
      var st = styleId || 11;
      var cells = [];
      for (var c = 0; c < spanCols; c++) {
        cells.push(renderCellXml(r, c, c === 0 ? text : '', st));
      }
      rowsXml.push('<row r="' + r + '" ht="24" customHeight="1">' + cells.join('') + '</row>');
      var ref = makeCellRef(r, 0) + ':' + makeCellRef(r, spanCols - 1);
      r++;
      return ref;
    }

    var merges = [];
    var spanCols = hasDividend ? 11 : 7;
    merges.push(addBanner(EXCEL_DISCLAIMER_TEXT, spanCols, 16));
    merges.push(addBanner('WonderSIS 计划书收益率与核心指标摘要', spanCols));

    var infoPairs = [
      ['主险产品名称', meta.title || (parsed && parsed.meta && parsed.meta.productType === 'annuity' ? '友邦年金/储蓄计划' : '友邦寿险/储蓄计划')],
      ['被保险人', meta.insured ? (meta.insured.name + ' (' + meta.insured.gender + ', ' + meta.insured.age + ')') : ((s.startAge !== null && s.startAge !== undefined ? s.startAge + '岁起保' : '—'))],
      ['累计总保费', s.totalPremium || 0, 'currency'],
      ['交费期 / 演示期', (s.paymentYears || '—') + ' 年交 / 演示 ' + (s.maxPolicyYear || '—') + ' 年（至 ' + (s.endAge !== null && s.endAge !== undefined ? s.endAge + '岁' : '—') + '）'],
      ['保证利益≥累计保费年度', beG ? ('第 ' + beG.policyYear + ' 保单年度（' + beG.age + ' 岁）') : '演示期内未超累计保费'],
      [ngLabel + '利益≥累计保费年度', hasDividend ? (beD ? ('第 ' + beD.policyYear + ' 保单年度（' + beD.age + ' 岁）') : '演示期内未超累计保费') : '无非保证演示'],
      ['测算口径说明', (opts.premiumTiming === 'end' ? '年末交费' : '年初交费（行业标准）') + ' · ' + (opts.includeAnnuityFlow !== false ? '年金逐年现金流计入IRR' : '终值一次性口径')]
    ];

    infoPairs.forEach(function (pair) {
      var c0 = renderCellXml(r, 0, pair[0], 14);
      var c1 = pair[2] === 'currency'
        ? renderCellXml(r, 1, pair[1], 5)
        : renderCellXml(r, 1, pair[1], 15);
      var extra = [c0, c1];
      for (var k = 2; k < 5; k++) extra.push(renderCellXml(r, k, '', 15));
      rowsXml.push('<row r="' + r + '" ht="20" customHeight="1">' + extra.join('') + '</row>');
      merges.push(makeCellRef(r, 1) + ':' + makeCellRef(r, 4));
      r++;
    });

    r++; // blank spacing row
    merges.push(addBanner('关键里程碑收益率对比表', spanCols));

    var headers = ['保单年度', '年龄', '累计保费', '保证生存总利益', '保证IRR', '保证折合单利', '保证倍数'];
    if (hasDividend) {
      headers.push(ngLabel + '生存总利益', ngLabel + 'IRR', ngLabel + '折合单利', ngLabel + '倍数');
    }
    var hdrCells = headers.map(function (h, idx) {
      return renderCellXml(r, idx, h, 1);
    });
    rowsXml.push('<row r="' + r + '" ht="24" customHeight="1">' + hdrCells.join('') + '</row>');
    r++;

    var milestones = (analysis && analysis.milestones) || [];
    milestones.forEach(function (m, idx) {
      var zebra = idx % 2 === 1;
      var cells = [
        renderCellXml(r, 0, m.policyYear, zebra ? 4 : 3),
        renderCellXml(r, 1, m.age !== null ? m.age : '—', zebra ? 4 : 3),
        renderCellXml(r, 2, m.cumulativePremium, zebra ? 6 : 5),
        renderCellXml(r, 3, m.guaranteed.totalLiving, zebra ? 6 : 5),
        renderCellXml(r, 4, m.guaranteed.irr !== null ? m.guaranteed.irr : '—', m.guaranteed.irr !== null ? (zebra ? 8 : 7) : (zebra ? 4 : 3)),
        renderCellXml(r, 5, m.guaranteed.simpleRate !== null ? m.guaranteed.simpleRate : '—', m.guaranteed.simpleRate !== null ? (zebra ? 8 : 7) : (zebra ? 4 : 3)),
        renderCellXml(r, 6, m.guaranteed.multiple !== null ? m.guaranteed.multiple : '—', m.guaranteed.multiple !== null ? (zebra ? 10 : 9) : (zebra ? 4 : 3))
      ];
      if (hasDividend && m.dividend) {
        cells.push(
          renderCellXml(r, 7, m.dividend.totalLiving, zebra ? 6 : 5),
          renderCellXml(r, 8, m.dividend.irr !== null ? m.dividend.irr : '—', m.dividend.irr !== null ? (zebra ? 8 : 7) : (zebra ? 4 : 3)),
          renderCellXml(r, 9, m.dividend.simpleRate !== null ? m.dividend.simpleRate : '—', m.dividend.simpleRate !== null ? (zebra ? 8 : 7) : (zebra ? 4 : 3)),
          renderCellXml(r, 10, m.dividend.multiple !== null ? m.dividend.multiple : '—', m.dividend.multiple !== null ? (zebra ? 10 : 9) : (zebra ? 4 : 3))
        );
      }
      rowsXml.push('<row r="' + r + '" ht="19" customHeight="1">' + cells.join('') + '</row>');
      r++;
    });

    var colsXml = '<cols>' +
      '<col min="1" max="1" width="22" customWidth="1"/>' +
      '<col min="2" max="2" width="14" customWidth="1"/>' +
      '<col min="3" max="11" width="17" customWidth="1"/>' +
      '</cols>';

    var mergesXml = merges.length
      ? '<mergeCells count="' + merges.length + '">' + merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>'
      : '';

    return [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
      '  <sheetViews><sheetView workbookViewId="0"/></sheetViews>',
      '  <sheetFormatPr defaultRowHeight="19"/>',
      '  ' + colsXml,
      '  <sheetData>',
      rowsXml.join('\n'),
      '  </sheetData>',
      mergesXml,
      '</worksheet>'
    ].join('\n');
  }

  function buildXLSX(parsed, analysis, metadata) {
    var contentTypes = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
      '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
      '  <Default Extension="xml" ContentType="application/xml"/>',
      '  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
      '  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
      '  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
      '  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
      '</Types>'
    ].join('\n');

    var rootRels = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
      '  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
      '</Relationships>'
    ].join('\n');

    var workbookXml = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
      '  <sheets>',
      '    <sheet name="保障利益演示表" sheetId="1" r:id="rId1"/>',
      '    <sheet name="收益率与核心指标摘要" sheetId="2" r:id="rId2"/>',
      '  </sheets>',
      '</workbook>'
    ].join('\n');

    var workbookRels = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
      '  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>',
      '  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>',
      '  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
      '</Relationships>'
    ].join('\n');

    var entries = [
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rootRels },
      { name: 'xl/workbook.xml', data: workbookXml },
      { name: 'xl/_rels/workbook.xml.rels', data: workbookRels },
      { name: 'xl/styles.xml', data: buildStylesXml() },
      { name: 'xl/worksheets/sheet1.xml', data: buildSheet1Xml(parsed, analysis) },
      { name: 'xl/worksheets/sheet2.xml', data: buildSheet2Xml(parsed, analysis, metadata) }
    ];

    return buildZipStore(entries);
  }

  function buildTextSummary(parsed, analysis, metadata, focusRowIndex) {
    var meta = metadata || {};
    var s = (analysis && analysis.summary) || {};
    var rows = (analysis && analysis.rows) || [];
    var idx = (typeof focusRowIndex === 'number' && rows[focusRowIndex])
      ? focusRowIndex
      : (analysis && typeof analysis.defaultFocusRowIndex === 'number' ? analysis.defaultFocusRowIndex : Math.max(0, rows.length - 1));
    var focus = rows[idx];

    var lines = [];
    lines.push('【' + (meta.title || '友邦保险计划书利益测算摘要') + '】');
    if (meta.insured && meta.insured.name) {
      lines.push('被保险人：' + meta.insured.name + '（' + (meta.insured.gender || '') + ' ' + (meta.insured.age || '') + '）');
    } else if (s.startAge !== null && s.startAge !== undefined) {
      lines.push('投保年龄：' + s.startAge + ' 岁（演示至 ' + s.endAge + ' 岁）');
    }
    lines.push('交费概况：' + (s.paymentYears || '—') + ' 年交，累计总保费 ' + formatCurrency(s.totalPremium, 0) + ' 元');

    var beG = analysis.breakeven && analysis.breakeven.guaranteed;
    var beD = analysis.breakeven && analysis.breakeven.dividend;
    var ngLabel = (analysis && analysis.nonGuaranteedLabel) || '红利';
    if (analysis.hasDividend) {
      lines.push('总利益≥累计保费：' + ngLabel + '演示第 ' + (beD ? beD.policyYear + ' 年(' + beD.age + '岁)' : '—') + '｜保证利益第 ' + (beG ? beG.policyYear + ' 年(' + beG.age + '岁)' : '—'));
    } else {
      lines.push('总利益≥累计保费：第 ' + (beG ? beG.policyYear + ' 年(' + beG.age + '岁)' : '—'));
    }

    if (focus) {
      lines.push('');
      lines.push('▶ 当前关注节点（第 ' + focus.policyYear + ' 年 / ' + focus.age + ' 岁）：');
      lines.push('  • 保证总利益：' + formatCurrency(focus.guaranteed.totalLiving, 0) + ' 元（' + formatMultiple(focus.guaranteed.multiple) + '，IRR ' + formatPercent(focus.guaranteed.irr) + '，折合单利 ' + formatPercent(focus.guaranteed.simpleRate) + '）');
      if (analysis.hasDividend && focus.dividend) {
        lines.push('  • ' + ngLabel + '总利益：' + formatCurrency(focus.dividend.totalLiving, 0) + ' 元（' + formatMultiple(focus.dividend.multiple) + '，IRR ' + formatPercent(focus.dividend.irr) + '，折合单利 ' + formatPercent(focus.dividend.simpleRate) + '）');
      }
    }

    var keyMilestones = (analysis.milestones || []).filter(function (m) {
      return [10, 20, 30].indexOf(m.policyYear) !== -1 || [60, 70, 80, 90].indexOf(m.age) !== -1;
    }).slice(0, 5);

    if (keyMilestones.length > 0) {
      lines.push('');
      lines.push('▶ 关键节点速览：');
      keyMilestones.forEach(function (m) {
        if (analysis.hasDividend && m.dividend) {
          lines.push('  • ' + m.age + '岁(第' + m.policyYear + '年)：' + ngLabel + '总利益 ' + formatCurrency(m.dividend.totalLiving, 0) + '（IRR ' + formatPercent(m.dividend.irr) + '）｜保证 ' + formatCurrency(m.guaranteed.totalLiving, 0) + '（IRR ' + formatPercent(m.guaranteed.irr) + '）');
        } else {
          lines.push('  • ' + m.age + '岁(第' + m.policyYear + '年)：总利益 ' + formatCurrency(m.guaranteed.totalLiving, 0) + '（IRR ' + formatPercent(m.guaranteed.irr) + '，单利 ' + formatPercent(m.guaranteed.simpleRate) + '）');
        }
      });
    }

    lines.push('');
    lines.push('注：红利及演示利益属于非保证利益，仅供参考；IRR按实际保费与领取现金流精确测算。');
    return lines.join('\n');
  }

  function buildSafeFilename(metadata, parsed, ext) {
    var meta = metadata || {};
    var parts = ['友邦计划书'];
    if (meta.title) parts.push(meta.title);
    if (meta.insured && meta.insured.name) parts.push(meta.insured.name);
    else if (parsed && parsed.meta && parsed.meta.startAge !== null) parts.push(parsed.meta.startAge + '岁');
    var dateStr = new Date().toISOString().slice(0, 10);
    parts.push(dateStr);
    var safe = parts.join('_').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '');
    return safe + '.' + (ext || 'xlsx');
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  }

  var api = {
    buildCSV: buildCSV,
    buildXLSX: buildXLSX,
    buildTextSummary: buildTextSummary,
    buildSafeFilename: buildSafeFilename,
    downloadBlob: downloadBlob,
    buildZipStore: buildZipStore
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.Exporter = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
