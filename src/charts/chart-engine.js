(function (root) {
  'use strict';

  var Settings = root && root.WonderSIS && root.WonderSIS.Settings
    ? root.WonderSIS.Settings
    : null;

  var fmtCurrency = Settings ? Settings.formatCurrency : function (n) { return Math.round(n).toLocaleString('zh-CN'); };
  var fmtCompact = Settings ? Settings.formatCompactCurrency : function (n) { return Math.round(n).toLocaleString('zh-CN'); };
  var fmtPercent = Settings ? Settings.formatPercent : function (r) { return r === null ? '—' : (r * 100).toFixed(2) + '%'; };
  var fmtMult = Settings ? Settings.formatMultiple : function (m) { return m === null ? '—' : m.toFixed(2) + '×'; };

  var COLORS = {
    crimson: '#C8102E',
    crimsonFillTop: 'rgba(200, 16, 46, 0.22)',
    crimsonFillBot: 'rgba(200, 16, 46, 0.01)',
    amber: '#D97706',
    amberFillTop: 'rgba(217, 119, 6, 0.16)',
    amberFillBot: 'rgba(217, 119, 6, 0.01)',
    slate: '#64748B',
    teal: '#0284C7',
    emerald: '#059669',
    roseDown: '#E11D48',
    grid: '#EEECE8',
    axis: '#9CA3AF',
    text: '#141821',
    muted: '#525866',
    surface: '#FFFFFF'
  };

  function niceBounds(minVal, maxVal, zeroFloor) {
    var lo = Number.isFinite(minVal) ? minVal : 0;
    var hi = Number.isFinite(maxVal) ? maxVal : 1;
    if (zeroFloor && lo > 0) lo = 0;
    if (Math.abs(hi - lo) < 1e-9) {
      hi = lo + (Math.abs(lo) > 1 ? Math.abs(lo) * 0.2 : 1);
    }
    var range = hi - lo;
    var roughStep = range / 5;
    var mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
    var norm = roughStep / mag;
    var niceStep = 1;
    if (norm <= 1) niceStep = 1;
    else if (norm <= 2) niceStep = 2;
    else if (norm <= 2.5) niceStep = 2.5;
    else if (norm <= 5) niceStep = 5;
    else niceStep = 10;
    var step = niceStep * mag;

    var niceMin = zeroFloor && lo >= 0 ? 0 : Math.floor(lo / step) * step;
    var niceMax = Math.ceil(hi / step) * step;
    if (niceMax <= niceMin) niceMax = niceMin + step;

    var ticks = [];
    for (var v = niceMin; v <= niceMax + step * 0.01; v += step) {
      ticks.push(v);
    }
    return { min: niceMin, max: niceMax, step: step, ticks: ticks };
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function ChartInstance(containerEl) {
    this.container = containerEl;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ws-chart-canvas';
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'ws-chart-tooltip';
    this.tooltip.style.display = 'none';

    this.container.innerHTML = '';
    this.container.appendChild(this.canvas);
    this.container.appendChild(this.tooltip);

    this.state = {
      mode: 'growth',
      analysis: null,
      options: {
        showDeathBenefit: false,
        showSimpleRate: true,
        focusPositiveIrr: true,
        focusRowIndex: null
      }
    };
    this.hoverIndex = -1;
    this.hitRegions = [];

    var self = this;
    this._onMouseMove = function (e) { self.handlePointerMove(e); };
    this._onTouchMove = function (e) { self.handlePointerMove(e); };
    this._onClick = function (e) { self.handlePointerMove(e); };
    this._onMouseLeave = function () {
      self.hoverIndex = -1;
      self.tooltip.style.display = 'none';
      self.render();
    };
    this.canvas.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('click', this._onClick);
    this.canvas.addEventListener('touchstart', this._onTouchMove, { passive: true });
    this.canvas.addEventListener('touchmove', this._onTouchMove, { passive: true });
    this.canvas.addEventListener('mouseleave', this._onMouseLeave);

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(function () {
        self.render();
      });
      this._ro.observe(this.container);
    } else {
      this._onResize = function () { self.render(); };
      window.addEventListener('resize', this._onResize);
    }
  }

  ChartInstance.prototype.destroy = function () {
    this.canvas.removeEventListener('mousemove', this._onMouseMove);
    this.canvas.removeEventListener('click', this._onClick);
    this.canvas.removeEventListener('touchstart', this._onTouchMove);
    this.canvas.removeEventListener('touchmove', this._onTouchMove);
    this.canvas.removeEventListener('mouseleave', this._onMouseLeave);
    if (this._ro) this._ro.disconnect();
    if (this._onResize) window.removeEventListener('resize', this._onResize);
  };

  ChartInstance.prototype.resize = function () {
    this.render();
  };

  ChartInstance.prototype.setFocusRowIndex = function (rowIndex) {
    this.state.options.focusRowIndex = rowIndex;
    this.render();
  };

  ChartInstance.prototype.setData = function (analysis, mode, options) {
    this.state.analysis = analysis;
    if (mode) this.state.mode = mode;
    if (options) {
      this.state.options = Object.assign({}, this.state.options, options);
    }
    this.hoverIndex = -1;
    this.tooltip.style.display = 'none';
    this.render();
  };

  function getClientCoords(e) {
    if (e && e.touches && e.touches.length > 0) {
      return { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY };
    }
    return { clientX: e ? e.clientX : 0, clientY: e ? e.clientY : 0 };
  }

  function findLocalRowIndex(rows, targetRowIndex) {
    if (!Number.isFinite(targetRowIndex) || targetRowIndex === null || !rows) return -1;
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].rowIndex === targetRowIndex) return i;
    }
    return -1;
  }

  function drawFocusTag(ctx, gx, padTop, plotLeft, plotWidth, row) {
    if (!row) return;
    var label = (row.age !== null && row.age !== undefined ? row.age + '岁' : '第' + row.policyYear + '年');
    ctx.save();
    ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    var tw = ctx.measureText(label).width + 10;
    var tx = Math.min(Math.max(plotLeft + 2, gx - tw / 2), plotLeft + plotWidth - tw - 2);
    var ty = Math.max(2, padTop - 19);
    ctx.fillStyle = COLORS.crimson;
    roundRectPath(ctx, tx, ty, tw, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, tx + tw / 2, ty + 8);
    ctx.restore();
  }

  ChartInstance.prototype.handlePointerMove = function (e) {
    if (!this.hitRegions.length) return;
    var coords = getClientCoords(e);
    var rect = this.canvas.getBoundingClientRect();
    var mx = coords.clientX - rect.left;
    var my = coords.clientY - rect.top;

    var bestIdx = -1;
    var bestDist = Infinity;
    for (var i = 0; i < this.hitRegions.length; i++) {
      var hr = this.hitRegions[i];
      var dist = Math.abs(mx - hr.x);
      if (dist < bestDist && mx >= hr.xMin && mx <= hr.xMax) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    if (bestIdx !== this.hoverIndex) {
      this.hoverIndex = bestIdx;
      this.render();
    }

    if (bestIdx !== -1) {
      var region = this.hitRegions[bestIdx];
      this.showTooltip(region, mx, my, rect.width, rect.height);
      if (region && typeof region.rowIndex === 'number' && region.rowIndex !== this.state.options.focusRowIndex) {
        this.state.options.focusRowIndex = region.rowIndex;
        if (typeof this.state.options.onFocusRowChange === 'function') {
          this.state.options.onFocusRowChange(region.rowIndex);
        }
      }
    } else {
      this.tooltip.style.display = 'none';
    }
  };

  ChartInstance.prototype.showTooltip = function (region, mx, my, w, h) {
    var htmlLines = region.tooltipLines || [];
    if (!htmlLines.length) {
      this.tooltip.style.display = 'none';
      return;
    }

    this.tooltip.innerHTML = '';
    var titleEl = document.createElement('div');
    titleEl.className = 'ws-tt-title';
    titleEl.textContent = region.title;
    this.tooltip.appendChild(titleEl);

    htmlLines.forEach(function (item) {
      var row = document.createElement('div');
      row.className = 'ws-tt-row';
      var dot = document.createElement('span');
      dot.className = 'ws-tt-dot';
      dot.style.backgroundColor = item.color || COLORS.slate;
      var lbl = document.createElement('span');
      lbl.className = 'ws-tt-label';
      lbl.textContent = item.label;
      var val = document.createElement('span');
      val.className = 'ws-tt-val';
      val.textContent = item.value;
      row.appendChild(dot);
      row.appendChild(lbl);
      row.appendChild(val);
      this.tooltip.appendChild(row);
    }, this);

    this.tooltip.style.display = 'block';
    var tw = this.tooltip.offsetWidth || 200;
    var th = this.tooltip.offsetHeight || 110;
    var left = mx + 14;
    if (left + tw > w - 8) left = Math.max(8, mx - tw - 14);
    var top = Math.min(Math.max(8, my - th / 2), Math.max(8, h - th - 8));
    this.tooltip.style.left = left + 'px';
    this.tooltip.style.top = top + 'px';
  };

  ChartInstance.prototype.render = function () {
    var analysis = this.state.analysis;
    var width = this.container.clientWidth || 720;
    var height = this.container.clientHeight || 340;
    if (width < 50 || height < 50) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.canvas.style.width = width + 'px';
    this.canvas.style.height = height + 'px';

    var ctx = this.canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (!analysis || !analysis.rows || !analysis.rows.length) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = '13px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暂无足够利益数据用于绘制图表', width / 2, height / 2);
      return;
    }

    this.drawScene(ctx, width, height, this.hoverIndex, false);
  };

  ChartInstance.prototype.drawScene = function (ctx, width, height, hoverIdx, isExport) {
    var mode = this.state.mode;
    var analysis = this.state.analysis;
    var opts = this.state.options;
    this.hitRegions = [];

    if (mode === 'growth') {
      this.drawGrowthChart(ctx, width, height, analysis, opts, hoverIdx, isExport);
    } else if (mode === 'irr') {
      this.drawIrrChart(ctx, width, height, analysis, opts, hoverIdx, isExport);
    } else if (mode === 'cashflow') {
      this.drawCashflowChart(ctx, width, height, analysis, opts, hoverIdx, isExport);
    } else if (mode === 'milestones') {
      this.drawMilestonesChart(ctx, width, height, analysis, opts, hoverIdx, isExport);
    }
  };

  ChartInstance.prototype.drawLegend = function (ctx, items, padLeft, topY) {
    ctx.font = '500 11.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    var x = padLeft;
    items.forEach(function (it) {
      if (it.dashed) {
        ctx.save();
        ctx.strokeStyle = it.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(x, topY);
        ctx.lineTo(x + 14, topY);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = it.color;
        roundRectPath(ctx, x, topY - 4, 10, 8, 2);
        ctx.fill();
      }
      ctx.fillStyle = COLORS.text;
      ctx.fillText(it.label, x + (it.dashed ? 18 : 14), topY);
      x += ctx.measureText(it.label).width + (it.dashed ? 34 : 30);
    });
  };

  ChartInstance.prototype.drawGrowthChart = function (ctx, width, height, analysis, opts, hoverIdx, isExport) {
    var rows = analysis.rows;
    var hasDiv = analysis.hasDividend;
    var hasSim = analysis.hasSimulated;
    var ngLabel = analysis.nonGuaranteedLabel || '红利';

    var pad = { top: 36, right: 54, bottom: 48, left: 68 };
    var plotW = Math.max(40, width - pad.left - pad.right);
    var plotH = Math.max(40, height - pad.top - pad.bottom);

    var series = [
      { key: 'prem', label: '累计已交保费', color: COLORS.slate, dashed: true, getVal: function (r) { return r.cumulativePremium; } },
      { key: 'gTotal', label: '保证生存总利益', color: COLORS.amber, fill: true, getVal: function (r) { return r.guaranteed.totalLiving; } }
    ];

    if (hasDiv) {
      series.push({ key: 'dTotal', label: ngLabel + '生存总利益', color: COLORS.crimson, fill: true, getVal: function (r) { return r.dividend.totalLiving; } });
    }
    if (hasSim) {
      var simPct = Math.round((analysis.options.realizationRate || 1) * 100);
      series.push({ key: 'sTotal', label: '模拟实现率(' + simPct + '%)', color: COLORS.teal, dashed: true, getVal: function (r) { return r.simulated.totalLiving; } });
    }
    if (opts.showDeathBenefit) {
      series.push({
        key: 'death',
        label: hasDiv ? (ngLabel + '总身故保障') : '保证身故保障',
        color: '#0F766E',
        dashed: true,
        getVal: function (r) { return hasDiv && r.dividend ? r.dividend.deathBenefit : r.guaranteed.deathBenefit; }
      });
    }

    var maxV = 0;
    rows.forEach(function (r) {
      series.forEach(function (s) {
        var v = s.getVal(r);
        if (Number.isFinite(v) && v > maxV) maxV = v;
      });
    });
    var bounds = niceBounds(0, maxV * 1.06, true);

    var legendItems = series.map(function (s) { return { label: s.label, color: s.color, dashed: s.dashed }; });
    this.drawLegend(ctx, legendItems, pad.left, 14);

    // Y gridlines
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    bounds.ticks.forEach(function (tick) {
      var py = pad.top + plotH - ((tick - bounds.min) / (bounds.max - bounds.min)) * plotH;
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.fillText(fmtCompact(tick), pad.left - 8, py);
    });

    var n = rows.length;
    var xAt = function (i) {
      return n === 1 ? pad.left + plotW / 2 : pad.left + (i / (n - 1)) * plotW;
    };
    var yAt = function (v) {
      return pad.top + plotH - ((v - bounds.min) / (bounds.max - bounds.min)) * plotH;
    };

    // Premium multiple benchmark reference lines & right Y-axis labels
    var basePrem = (analysis.summary && analysis.summary.totalPremium > 0)
      ? analysis.summary.totalPremium
      : (rows.length > 0 ? (rows[rows.length - 1].cumulativePremium || 0) : 0);
    if (basePrem > 0 && bounds.max > basePrem) {
      var maxMult = bounds.max / basePrem;
      var multStep = 1;
      if (maxMult > 5.5 && maxMult <= 11) multStep = 2;
      else if (maxMult > 11 && maxMult <= 26) multStep = 5;
      else if (maxMult > 26 && maxMult <= 55) multStep = 10;
      else if (maxMult > 55) multStep = Math.ceil(maxMult / 5 / 10) * 10;

      var multTicks = [];
      if (1 * basePrem <= bounds.max * 0.98) {
        multTicks.push(1);
      }
      var curM = multStep === 1 ? 2 : multStep;
      while (curM * basePrem <= bounds.max * 0.98 && multTicks.length < 6) {
        if (multTicks.indexOf(curM) === -1) {
          multTicks.push(curM);
        }
        curM += multStep;
      }

      if (multTicks.length > 0) {
        ctx.save();
        ctx.font = '600 10px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillStyle = COLORS.muted;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('保费倍数', pad.left + plotW + 6, pad.top - 4);

        var lastLabelY = Infinity;
        multTicks.forEach(function (m) {
          var my = yAt(m * basePrem);
          if (my < pad.top + 4 || my > pad.top + plotH - 4) return;
          var isOne = m === 1;
          ctx.strokeStyle = isOne ? 'rgba(5, 150, 105, 0.34)' : 'rgba(200, 16, 46, 0.22)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(pad.left, my);
          ctx.lineTo(pad.left + plotW, my);
          ctx.stroke();

          if (Math.abs(lastLabelY - my) >= 16) {
            ctx.fillStyle = isOne ? COLORS.emerald : COLORS.crimson;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(m + '×', pad.left + plotW + 6, my);
            lastLabelY = my;
          }
        });
        ctx.restore();
      }
    }

    // X-axis labels
    var xStep = Math.max(1, Math.ceil(n / 9));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var xi = 0; xi < n; xi += xStep) {
      var xr = rows[xi];
      var xx = xAt(xi);
      ctx.fillStyle = COLORS.muted;
      ctx.fillText((xr.age !== null ? xr.age + '岁' : '第' + xr.policyYear + '年'), xx, pad.top + plotH + 8);
      ctx.fillStyle = '#9CA3AF';
      ctx.fillText('Y' + xr.policyYear, xx, pad.top + plotH + 22);
    }

    // Draw series areas & lines (draw dividend first so fill stacks cleanly)
    var drawOrder = series.slice();
    drawOrder.forEach(function (s) {
      if (s.fill) {
        var grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
        if (s.color === COLORS.crimson) {
          grad.addColorStop(0, COLORS.crimsonFillTop);
          grad.addColorStop(1, COLORS.crimsonFillBot);
        } else {
          grad.addColorStop(0, COLORS.amberFillTop);
          grad.addColorStop(1, COLORS.amberFillBot);
        }
        ctx.beginPath();
        for (var i = 0; i < n; i++) {
          var px = xAt(i);
          var py = yAt(s.getVal(rows[i]));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(xAt(n - 1), pad.top + plotH);
        ctx.lineTo(xAt(0), pad.top + plotH);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }

      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.key === 'dTotal' ? 2.6 : 2;
      if (s.dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (var k = 0; k < n; k++) {
        var lx = xAt(k);
        var ly = yAt(s.getVal(rows[k]));
        if (k === 0) ctx.moveTo(lx, ly);
        else ctx.lineTo(lx, ly);
      }
      ctx.stroke();
      ctx.restore();
    });

    // Breakeven callout markers
    var beMarkers = [];
    if (analysis.breakeven.guaranteed) {
      beMarkers.push({ be: analysis.breakeven.guaranteed, color: COLORS.amber, label: '保证持平 Y' + analysis.breakeven.guaranteed.policyYear });
    }
    if (hasDiv && analysis.breakeven.dividend) {
      beMarkers.push({ be: analysis.breakeven.dividend, color: COLORS.crimson, label: ngLabel + '持平 Y' + analysis.breakeven.dividend.policyYear });
    }
    beMarkers.forEach(function (bm, idx) {
      var bx = xAt(bm.be.rowIndex);
      var by = yAt(bm.be.totalLiving);
      ctx.fillStyle = bm.color;
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = '600 10.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      var tw = ctx.measureText(bm.label).width + 10;
      var tagX = Math.min(Math.max(pad.left + 4, bx - tw / 2), pad.left + plotW - tw - 4);
      var tagY = Math.max(pad.top + 4, by - 24 - idx * 18);
      ctx.fillStyle = bm.color;
      roundRectPath(ctx, tagX, tagY, tw, 17, 4);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bm.label, tagX + tw / 2, tagY + 8.5);
    });

    // Hit regions & hover highlight
    for (var hi = 0; hi < n; hi++) {
      var r = rows[hi];
      var hx = xAt(hi);
      var ttLines = [
        { color: COLORS.slate, label: '累计保费', value: fmtCurrency(r.cumulativePremium, 0) + ' 元' },
        { color: COLORS.amber, label: '保证总利益', value: fmtCurrency(r.guaranteed.totalLiving, 0) + ' 元（' + fmtMult(r.guaranteed.multiple) + '）' }
      ];
      if (hasDiv && r.dividend) {
        ttLines.push({ color: COLORS.crimson, label: ngLabel + '总利益', value: fmtCurrency(r.dividend.totalLiving, 0) + ' 元（' + fmtMult(r.dividend.multiple) + '）' });
      }
      if (hasSim && r.simulated) {
        ttLines.push({ color: COLORS.teal, label: '模拟总利益', value: fmtCurrency(r.simulated.totalLiving, 0) + ' 元' });
      }
      if (opts.showDeathBenefit) {
        var dbVal = hasDiv && r.dividend ? r.dividend.deathBenefit : r.guaranteed.deathBenefit;
        ttLines.push({ color: '#0F766E', label: '身故保障', value: fmtCurrency(dbVal, 0) + ' 元' });
      }

      this.hitRegions.push({
        rowIndex: r.rowIndex,
        x: hx,
        xMin: pad.left,
        xMax: pad.left + plotW,
        title: '第 ' + r.policyYear + ' 保单年度' + (r.age !== null ? '（' + r.age + ' 岁）' : ''),
        tooltipLines: ttLines
      });
    }

    var activeIdx = (hoverIdx >= 0 && hoverIdx < n)
      ? hoverIdx
      : (!isExport ? findLocalRowIndex(rows, opts.focusRowIndex) : -1);
    if (activeIdx >= 0 && activeIdx < n) {
      var hRow = rows[activeIdx];
      var gx = xAt(activeIdx);
      ctx.save();
      ctx.strokeStyle = hoverIdx >= 0 ? 'rgba(200, 16, 46, 0.45)' : 'rgba(200, 16, 46, 0.35)';
      ctx.lineWidth = hoverIdx >= 0 ? 1.2 : 1.1;
      if (hoverIdx < 0) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(gx, pad.top);
      ctx.lineTo(gx, pad.top + plotH);
      ctx.stroke();
      ctx.restore();
      drawFocusTag(ctx, gx, pad.top, pad.left, plotW, hRow);

      series.forEach(function (s) {
        var py = yAt(s.getVal(hRow));
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(gx, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
  };

  ChartInstance.prototype.drawIrrChart = function (ctx, width, height, analysis, opts, hoverIdx, isExport) {
    var allRows = analysis.rows;
    var hasDiv = analysis.hasDividend;
    var hasSim = analysis.hasSimulated;
    var ngLabel = analysis.nonGuaranteedLabel || '红利';

    var startIdx = 0;
    if (opts.focusPositiveIrr) {
      for (var i = 0; i < allRows.length; i++) {
        var refRate = hasDiv && allRows[i].dividend ? allRows[i].dividend.irr : allRows[i].guaranteed.irr;
        if (refRate !== null && refRate > -0.15) {
          startIdx = Math.max(0, i - 1);
          break;
        }
      }
      if (startIdx >= allRows.length - 3) startIdx = 0;
    }

    var rows = allRows.slice(startIdx);
    var pad = { top: 36, right: 24, bottom: 48, left: 60 };
    var plotW = Math.max(40, width - pad.left - pad.right);
    var plotH = Math.max(40, height - pad.top - pad.bottom);

    var series = [
      { label: '保证利益 IRR', color: COLORS.amber, getVal: function (r) { return r.guaranteed.irr; } }
    ];
    if (hasDiv) {
      series.push({ label: ngLabel + '演示 IRR', color: COLORS.crimson, getVal: function (r) { return r.dividend.irr; } });
    }
    if (hasSim) {
      series.push({ label: '模拟实现率 IRR', color: COLORS.teal, getVal: function (r) { return r.simulated.irr; } });
    }
    if (opts.showSimpleRate) {
      series.push({
        label: hasDiv ? (ngLabel + '折合单利') : '保证折合单利',
        color: hasDiv ? '#FB7185' : '#F59E0B',
        dashed: true,
        getVal: function (r) { return hasDiv && r.dividend ? r.dividend.simpleRate : r.guaranteed.simpleRate; }
      });
    }

    var minR = 0;
    var maxR = 0.04;
    rows.forEach(function (r) {
      series.forEach(function (s) {
        var v = s.getVal(r);
        if (v !== null && Number.isFinite(v)) {
          var clamped = Math.max(-0.20, v);
          if (clamped < minR) minR = clamped;
          if (clamped > maxR) maxR = clamped;
        }
      });
    });
    if (opts.focusPositiveIrr && minR > -0.02) minR = 0;
    var bounds = niceBounds(minR, Math.max(maxR * 1.12, 0.035), minR >= 0);

    this.drawLegend(ctx, series.map(function (s) { return { label: s.label, color: s.color, dashed: s.dashed }; }), pad.left, 14);

    var n = rows.length;
    var xAt = function (idx) { return n === 1 ? pad.left + plotW / 2 : pad.left + (idx / (n - 1)) * plotW; };
    var yAt = function (v) {
      var cl = Math.min(bounds.max, Math.max(bounds.min, v));
      return pad.top + plotH - ((cl - bounds.min) / (bounds.max - bounds.min)) * plotH;
    };

    // Gridlines
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    bounds.ticks.forEach(function (tick) {
      var py = yAt(tick);
      ctx.strokeStyle = Math.abs(tick) < 1e-6 ? '#CBD5E1' : COLORS.grid;
      ctx.lineWidth = Math.abs(tick) < 1e-6 ? 1.4 : 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.fillText((tick * 100).toFixed(1) + '%', pad.left - 8, py);
    });

    // Subtle benchmark reference lines (2.5% on right above line, 3.0% on left above line)
    [
      { rate: 0.025, align: 'right', x: pad.left + plotW - 6, base: 'bottom', yOff: -3 },
      { rate: 0.03, align: 'left', x: pad.left + 6, base: 'bottom', yOff: -3 }
    ].forEach(function (bm) {
      if (bm.rate > bounds.min && bm.rate < bounds.max) {
        var by = yAt(bm.rate);
        ctx.save();
        ctx.strokeStyle = 'rgba(5, 150, 105, 0.28)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pad.left, by);
        ctx.lineTo(pad.left + plotW, by);
        ctx.stroke();
        ctx.fillStyle = COLORS.emerald;
        ctx.textAlign = bm.align;
        ctx.textBaseline = bm.base;
        ctx.font = '10px -apple-system, sans-serif';
        ctx.fillText('参考 ' + (bm.rate * 100).toFixed(1) + '%', bm.x, by + bm.yOff);
        ctx.restore();
      }
    });

    // X labels
    var xStep = Math.max(1, Math.ceil(n / 9));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    for (var xi = 0; xi < n; xi += xStep) {
      var xr = rows[xi];
      var xx = xAt(xi);
      ctx.fillStyle = COLORS.muted;
      ctx.fillText((xr.age !== null ? xr.age + '岁' : 'Y' + xr.policyYear), xx, pad.top + plotH + 8);
      ctx.fillStyle = '#9CA3AF';
      ctx.fillText('Y' + xr.policyYear, xx, pad.top + plotH + 22);
    }

    series.forEach(function (s) {
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.label.indexOf('红利演示') !== -1 ? 2.6 : 2;
      if (s.dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      var started = false;
      for (var k = 0; k < n; k++) {
        var val = s.getVal(rows[k]);
        if (val === null || !Number.isFinite(val)) {
          started = false;
          continue;
        }
        var lx = xAt(k);
        var ly = yAt(val);
        if (!started) {
          ctx.moveTo(lx, ly);
          started = true;
        } else {
          ctx.lineTo(lx, ly);
        }
      }
      ctx.stroke();
      ctx.restore();
    });

    for (var hi = 0; hi < n; hi++) {
      var r = rows[hi];
      var tt = [];
      if (hasDiv && r.dividend) {
        tt.push({ color: COLORS.crimson, label: ngLabel + ' IRR / 单利', value: fmtPercent(r.dividend.irr) + ' / ' + fmtPercent(r.dividend.simpleRate) });
      }
      tt.push({ color: COLORS.amber, label: '保证 IRR / 单利', value: fmtPercent(r.guaranteed.irr) + ' / ' + fmtPercent(r.guaranteed.simpleRate) });
      if (hasSim && r.simulated) {
        tt.push({ color: COLORS.teal, label: '模拟 IRR', value: fmtPercent(r.simulated.irr) });
      }
      this.hitRegions.push({
        rowIndex: r.rowIndex,
        x: xAt(hi),
        xMin: pad.left,
        xMax: pad.left + plotW,
        title: '第 ' + r.policyYear + ' 保单年度' + (r.age !== null ? '（' + r.age + ' 岁）' : ''),
        tooltipLines: tt
      });
    }

    var activeIdx = (hoverIdx >= 0 && hoverIdx < n)
      ? hoverIdx
      : (!isExport ? findLocalRowIndex(rows, opts.focusRowIndex) : -1);
    if (activeIdx >= 0 && activeIdx < n) {
      var hr = rows[activeIdx];
      var gx = xAt(activeIdx);
      ctx.save();
      ctx.strokeStyle = hoverIdx >= 0 ? 'rgba(200, 16, 46, 0.45)' : 'rgba(200, 16, 46, 0.35)';
      ctx.lineWidth = hoverIdx >= 0 ? 1.2 : 1.1;
      if (hoverIdx < 0) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(gx, pad.top);
      ctx.lineTo(gx, pad.top + plotH);
      ctx.stroke();
      ctx.restore();
      drawFocusTag(ctx, gx, pad.top, pad.left, plotW, hr);

      series.forEach(function (s) {
        var v = s.getVal(hr);
        if (v === null || !Number.isFinite(v)) return;
        var py = yAt(v);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(gx, py, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
  };

  ChartInstance.prototype.drawCashflowChart = function (ctx, width, height, analysis, opts, hoverIdx, isExport) {
    var rows = analysis.rows;
    var hasDiv = analysis.hasDividend;
    var isAnnuity = analysis.hasAnnuity;

    var pad = { top: 36, right: 64, bottom: 40, left: 64 };
    var plotW = Math.max(40, width - pad.left - pad.right);
    var plotH = Math.max(40, height - pad.top - pad.bottom);

    var items = rows.map(function (r, i) {
      var scen = hasDiv && r.dividend ? r.dividend : r.guaranteed;
      var inflow = isAnnuity
        ? scen.annualAnnuity
        : Math.max(0, scen.totalLiving - (i > 0 ? (hasDiv && rows[i - 1].dividend ? rows[i - 1].dividend.totalLiving : rows[i - 1].guaranteed.totalLiving) : 0) - r.annualPremium);
      var cumLine = isAnnuity ? scen.cumulativeAnnuity : scen.netProfit;
      return {
        row: r,
        outflow: -r.annualPremium,
        inflow: inflow,
        cumLine: cumLine
      };
    });

    var minBar = 0;
    var maxBar = 1;
    var minLine = 0;
    var maxLine = 1;
    items.forEach(function (it) {
      if (it.outflow < minBar) minBar = it.outflow;
      if (it.inflow > maxBar) maxBar = it.inflow;
      if (it.cumLine < minLine) minLine = it.cumLine;
      if (it.cumLine > maxLine) maxLine = it.cumLine;
    });

    var barBounds = niceBounds(minBar * 1.1, maxBar * 1.1, false);
    var lineBounds = niceBounds(Math.min(0, minLine), maxLine * 1.1, minLine >= 0);

    this.drawLegend(ctx, [
      { label: '当年保费投入', color: COLORS.roseDown },
      { label: isAnnuity ? (hasDiv ? '当年红利年金领取' : '当年保证年金领取') : '当年现价净增量', color: COLORS.emerald },
      { label: isAnnuity ? '累计领取年金(右轴)' : '累计净收益(右轴)', color: COLORS.amber, dashed: false }
    ], pad.left, 14);

    var n = items.length;
    var slotW = plotW / n;
    var barW = Math.max(2, Math.min(18, slotW * 0.65));
    var yBar = function (v) { return pad.top + plotH - ((v - barBounds.min) / (barBounds.max - barBounds.min)) * plotH; };
    var yLine = function (v) { return pad.top + plotH - ((v - lineBounds.min) / (lineBounds.max - lineBounds.min)) * plotH; };
    var zeroY = yBar(0);

    // Gridlines (left axis)
    ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    barBounds.ticks.forEach(function (t) {
      var py = yBar(t);
      ctx.strokeStyle = Math.abs(t) < 1e-6 ? '#94A3B8' : COLORS.grid;
      ctx.lineWidth = Math.abs(t) < 1e-6 ? 1.3 : 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();

      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtCompact(t), pad.left - 8, py);
    });

    // Right axis ticks
    ctx.textAlign = 'left';
    lineBounds.ticks.forEach(function (t) {
      var py = yLine(t);
      ctx.fillStyle = COLORS.amber;
      ctx.fillText(fmtCompact(t), pad.left + plotW + 8, py);
    });

    var xStep = Math.max(1, Math.ceil(n / 9));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var xi = 0; xi < n; xi += xStep) {
      var r = items[xi].row;
      var cx = pad.left + (xi + 0.5) * slotW;
      ctx.fillStyle = COLORS.muted;
      ctx.fillText((r.age !== null ? r.age + '岁' : 'Y' + r.policyYear), cx, pad.top + plotH + 8);
    }

    // Bars
    items.forEach(function (it, idx) {
      var cx = pad.left + (idx + 0.5) * slotW;
      if (it.outflow < 0) {
        var yTop = zeroY;
        var yBot = yBar(it.outflow);
        ctx.fillStyle = idx === hoverIdx ? '#BE123C' : COLORS.roseDown;
        ctx.fillRect(cx - barW / 2, yTop, barW, Math.max(1, yBot - yTop));
      }
      if (it.inflow > 0) {
        var yInTop = yBar(it.inflow);
        ctx.fillStyle = idx === hoverIdx ? '#047857' : COLORS.emerald;
        ctx.fillRect(cx - barW / 2, yInTop, barW, Math.max(1, zeroY - yInTop));
      }
    });

    // Cumulative line
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    items.forEach(function (it, idx) {
      var cx = pad.left + (idx + 0.5) * slotW;
      var ly = yLine(it.cumLine);
      if (idx === 0) ctx.moveTo(cx, ly);
      else ctx.lineTo(cx, ly);
    });
    ctx.stroke();

    for (var hi = 0; hi < n; hi++) {
      var item = items[hi];
      var r2 = item.row;
      var cx2 = pad.left + (hi + 0.5) * slotW;
      this.hitRegions.push({
        rowIndex: r2.rowIndex,
        x: cx2,
        xMin: pad.left,
        xMax: pad.left + plotW,
        title: '第 ' + r2.policyYear + ' 保单年度' + (r2.age !== null ? '（' + r2.age + ' 岁）' : ''),
        tooltipLines: [
          { color: COLORS.roseDown, label: '当年保费投入', value: fmtCurrency(r2.annualPremium, 0) + ' 元' },
          { color: COLORS.emerald, label: isAnnuity ? '当年年金领取' : '当年现价净增', value: fmtCurrency(item.inflow, 0) + ' 元' },
          { color: COLORS.amber, label: isAnnuity ? '累计领取年金' : '累计净收益', value: fmtCurrency(item.cumLine, 0) + ' 元' }
        ]
      });
    }

    var activeIdx = (hoverIdx >= 0 && hoverIdx < n)
      ? hoverIdx
      : (!isExport ? findLocalRowIndex(items.map(function (it) { return it.row; }), opts.focusRowIndex) : -1);
    if (activeIdx >= 0 && activeIdx < n) {
      var hcx = pad.left + (activeIdx + 0.5) * slotW;
      ctx.save();
      ctx.strokeStyle = hoverIdx >= 0 ? 'rgba(200, 16, 46, 0.45)' : 'rgba(200, 16, 46, 0.30)';
      ctx.lineWidth = 1.1;
      if (hoverIdx < 0) ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hcx, pad.top);
      ctx.lineTo(hcx, pad.top + plotH);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = COLORS.amber;
      ctx.beginPath();
      ctx.arc(hcx, yLine(items[activeIdx].cumLine), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };

  ChartInstance.prototype.drawMilestonesChart = function (ctx, width, height, analysis, opts, hoverIdx, isExport) {
    var ms = analysis.milestones || [];
    var hasDiv = analysis.hasDividend;
    var ngLabel = analysis.nonGuaranteedLabel || '红利';
    if (ms.length > 8) {
      // Pick up to 8 balanced milestones including last
      var step = Math.ceil(ms.length / 8);
      var filtered = [];
      for (var i = 0; i < ms.length; i += step) filtered.push(ms[i]);
      if (filtered[filtered.length - 1] !== ms[ms.length - 1]) filtered[filtered.length - 1] = ms[ms.length - 1];
      ms = filtered;
    }

    var pad = { top: 40, right: 24, bottom: 48, left: 68 };
    var plotW = Math.max(40, width - pad.left - pad.right);
    var plotH = Math.max(40, height - pad.top - pad.bottom);

    var maxV = 0;
    ms.forEach(function (m) {
      if (m.cumulativePremium > maxV) maxV = m.cumulativePremium;
      if (m.guaranteed.totalLiving > maxV) maxV = m.guaranteed.totalLiving;
      if (hasDiv && m.dividend && m.dividend.totalLiving > maxV) maxV = m.dividend.totalLiving;
    });
    var bounds = niceBounds(0, maxV * 1.14, true);

    var legend = [
      { label: '累计已交保费', color: COLORS.slate },
      { label: '保证生存总利益', color: COLORS.amber }
    ];
    if (hasDiv) legend.push({ label: ngLabel + '生存总利益', color: COLORS.crimson });
    this.drawLegend(ctx, legend, pad.left, 14);

    var yAt = function (v) { return pad.top + plotH - ((v - bounds.min) / (bounds.max - bounds.min)) * plotH; };

    ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    bounds.ticks.forEach(function (t) {
      var py = yAt(t);
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + plotW, py);
      ctx.stroke();
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(fmtCompact(t), pad.left - 8, py);
    });

    var gCount = ms.length;
    var groupW = plotW / Math.max(1, gCount);
    var barsPerGroup = hasDiv ? 3 : 2;
    var barW = Math.min(24, (groupW * 0.68) / barsPerGroup);
    var gap = 4;

    ms.forEach(function (m, idx) {
      var center = pad.left + (idx + 0.5) * groupW;
      var totalBarsW = barsPerGroup * barW + (barsPerGroup - 1) * gap;
      var xStart = center - totalBarsW / 2;

      var bars = [
        { val: m.cumulativePremium, color: COLORS.slate },
        { val: m.guaranteed.totalLiving, color: COLORS.amber }
      ];
      if (hasDiv && m.dividend) {
        bars.push({ val: m.dividend.totalLiving, color: COLORS.crimson });
      }

      if (idx === hoverIdx || (!isExport && m.rowIndex === opts.focusRowIndex)) {
        ctx.fillStyle = 'rgba(200, 16, 46, 0.06)';
        roundRectPath(ctx, center - groupW * 0.44, pad.top, groupW * 0.88, plotH, 6);
        ctx.fill();
      }

      bars.forEach(function (b, bIdx) {
        var bx = xStart + bIdx * (barW + gap);
        var by = yAt(b.val);
        var bh = Math.max(1, pad.top + plotH - by);
        ctx.fillStyle = b.color;
        roundRectPath(ctx, bx, by, barW, bh, 3);
        ctx.fill();
      });

      // Badge above top bar
      var topScen = hasDiv && m.dividend ? m.dividend : m.guaranteed;
      var topY = yAt(topScen.totalLiving);
      var badgeText = fmtMult(topScen.multiple) + ' · ' + fmtPercent(topScen.irr, 1);
      ctx.fillStyle = hasDiv ? COLORS.crimson : COLORS.amber;
      ctx.font = '600 10px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(badgeText, center, Math.max(pad.top + 10, topY - 4));

      // X axis label
      ctx.fillStyle = COLORS.text;
      ctx.font = '600 11.5px -apple-system, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillText((m.age !== null ? m.age + '岁' : '第' + m.policyYear + '年'), center, pad.top + plotH + 8);
      ctx.fillStyle = COLORS.muted;
      ctx.font = '10.5px -apple-system, sans-serif';
      ctx.fillText('第' + m.policyYear + '年', center, pad.top + plotH + 24);

      var tt = [
        { color: COLORS.slate, label: '累计保费', value: fmtCurrency(m.cumulativePremium, 0) + ' 元' },
        { color: COLORS.amber, label: '保证总利益', value: fmtCurrency(m.guaranteed.totalLiving, 0) + ' 元（IRR ' + fmtPercent(m.guaranteed.irr) + '）' }
      ];
      if (hasDiv && m.dividend) {
        tt.push({ color: COLORS.crimson, label: ngLabel + '总利益', value: fmtCurrency(m.dividend.totalLiving, 0) + ' 元（IRR ' + fmtPercent(m.dividend.irr) + '）' });
      }
      this.hitRegions.push({
        rowIndex: m.rowIndex,
        x: center,
        xMin: pad.left,
        xMax: pad.left + plotW,
        title: '第 ' + m.policyYear + ' 保单年度' + (m.age !== null ? '（' + m.age + ' 岁）' : ''),
        tooltipLines: tt
      });
    }, this);
  };

  ChartInstance.prototype.exportJPG = function (filename, titleText, subtitleText) {
    if (!this.state.analysis) return;
    var w = 1040;
    var h = 540;
    var off = document.createElement('canvas');
    var scale = 2;
    off.width = w * scale;
    off.height = h * scale;
    var ctx = off.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    // Top accent bar
    ctx.fillStyle = COLORS.crimson;
    ctx.fillRect(0, 0, w, 5);

    ctx.fillStyle = COLORS.text;
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(titleText || '友邦计划书利益演示图表', 28, 20);

    ctx.fillStyle = COLORS.muted;
    ctx.font = '12.5px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText(subtitleText || '', 28, 46);

    ctx.save();
    ctx.translate(16, 72);
    this.drawScene(ctx, w - 32, h - 106, -1, true);
    ctx.restore();

    ctx.fillStyle = '#9CA3AF';
    ctx.font = '11px -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Generated by WonderSIS · 红利及演示利益属非保证利益，仅供参考', w - 28, h - 22);

    off.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename || 'WonderSIS_Chart.jpg';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 1500);
    }, 'image/jpeg', 0.92);
  };

  ChartInstance.prototype.exportPNG = ChartInstance.prototype.exportJPG;

  var api = {
    ChartInstance: ChartInstance
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.ChartEngine = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
