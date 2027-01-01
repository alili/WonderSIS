(function (root) {
  'use strict';

  var Settings = root && root.WonderSIS && root.WonderSIS.Settings;
  var TableParser = root && root.WonderSIS && root.WonderSIS.TableParser;
  var Finance = root && root.WonderSIS && root.WonderSIS.Finance;
  var Exporter = root && root.WonderSIS && root.WonderSIS.Exporter;
  var ChartEngine = root && root.WonderSIS && root.WonderSIS.ChartEngine;

  var isMutatingDom = false;
  var activeSuiteInstances = [];
  var mainObserver = null;
  var tabObserver = null;
  var DOCK_BOTTOM_THRESHOLD_PX = 48;
  var DOCK_HIDE_DELAY_MS = 1600;
  var dockHideTimer = null;
  var dockHovering = false;
  var dockFocused = false;
  var dockListenersBound = false;
  var currentSettingsRef = null;
  var sessionChangeBound = false;
  var proposalCheckinInFlight = false;
  var lastProposalCheckinDate = '';
  var activeMultiTableIndex = 0;

  function maybeTriggerProposalCheckin() {
    var acClient = getAccountClient();
    if (!acClient || typeof acClient.dailyCheckin !== 'function') return;
    var sess = typeof acClient.getCachedSessionSync === 'function' ? acClient.getCachedSessionSync() : null;
    if (!sess || !sess.token) return;
    var snap = typeof acClient.getCachedSnapshot === 'function' ? acClient.getCachedSnapshot() : null;
    var todayDate = (snap && snap.checkin && snap.checkin.todayDate) || '';
    if (snap && snap.checkin && snap.checkin.checkedInToday) {
      if (todayDate) lastProposalCheckinDate = todayDate;
      return;
    }
    if (proposalCheckinInFlight) return;
    if (todayDate && lastProposalCheckinDate === todayDate) return;

    proposalCheckinInFlight = true;
    return Promise.resolve(acClient.dailyCheckin({ source: 'proposal_generated' }))
      .then(function (res) {
        var dateDone = (res && res.checkinDate) || (res && res.snapshot && res.snapshot.checkin && res.snapshot.checkin.todayDate) || todayDate || 'done';
        lastProposalCheckinDate = dateDone;
        if (res && res.ok && Number(res.pointsAdded || 0) > 0 && Settings && typeof Settings.showToast === 'function') {
          var msg = res.isStreakBonus
            ? ('🎉 连续 ' + Number(res.streakDays || 7) + ' 天生成建议书！获得 +' + Number(res.pointsAdded) + ' 积分')
            : ('🎉 今日生成建议书打卡成功，获得 +' + Number(res.pointsAdded) + ' 积分（已连签 ' + Number(res.streakDays || 1) + '/7 天）');
          Settings.showToast(msg, 'success');
        }
        return res;
      })
      .catch(function () {
        // 静默忽略重复打卡或网络错误
      })
      .finally(function () {
        proposalCheckinInFlight = false;
      });
  }

  function getAccountClient() {
    return root && root.WonderSIS && root.WonderSIS.AccountClient ? root.WonderSIS.AccountClient : null;
  }

  function getProposalProGateState() {
    var client = getAccountClient();
    if (!client || typeof client.getCachedSnapshot !== 'function') {
      return { allowed: true, mode: 'local', snapshot: null };
    }
    var snapshot = client.getCachedSnapshot();
    if (!snapshot || !snapshot.entitlements) {
      return { allowed: true, mode: 'local', snapshot: null };
    }
    var allowed = typeof client.isProposalProAllowed === 'function'
      ? client.isProposalProAllowed(snapshot)
      : Boolean(snapshot.entitlements.proposalProActive);
    return { allowed: allowed, mode: 'cloud', snapshot: snapshot };
  }

  function createPrivacyNoticeBar() {
    var client = getAccountClient();
    var text = (client && client.PRIVACY_NOTICE_TEXT) || '本系统不上传任何客户隐私信息到服务器，所有计算均依赖官方接口和互联网公开信息';
    return createEl('div', {
      className: 'ws-suite-privacy-bar',
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 16px',
        marginTop: '0',
        borderRadius: '0',
        background: '#ECFDF5',
        borderBottom: '1px solid #A7F3D0',
        color: '#065F46',
        fontSize: '11.5px',
        fontWeight: '700'
      },
      textContent: '🔒 ' + text
    });
  }

  var STUDY_DISCLAIMER_TEXT = '本系统展示数据仅用于学习交流，请勿直接发送给客户，所有物料以公司官方版本为准';
  var STICKY_DISCLAIMER_ID = 'wsProposalStickyDisclaimer';

  function createStudyDisclaimerBar(extraClass) {
    var cls = 'ws-suite-disclaimer-bar' + (extraClass ? (' ' + extraClass) : '');
    return createEl('div', {
      className: cls,
      style: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 16px',
        marginTop: '0',
        borderRadius: '0',
        background: '#FFFBEB',
        borderBottom: '1px solid #FDE68A',
        color: '#92400E',
        fontSize: '11.5px',
        fontWeight: '700'
      },
      textContent: '⚠️ ' + STUDY_DISCLAIMER_TEXT
    });
  }

  function removeStickyDisclaimerBar() {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    var existing = document.getElementById(STICKY_DISCLAIMER_ID);
    if (existing && existing.parentNode) {
      existing.parentNode.removeChild(existing);
    }
    var switchBig = typeof document.querySelector === 'function' ? document.querySelector('.tableSwitch_big') : null;
    if (switchBig && switchBig.classList) {
      switchBig.classList.remove('ws-has-sticky-disclaimer');
    }
    var newContain = document.getElementById('newContain');
    if (newContain && newContain.classList) {
      newContain.classList.remove('ws-has-sticky-disclaimer');
    }
  }

  function isBenefitTableTabActive() {
    if (typeof document === 'undefined') return false;
    var tabs = typeof document.querySelectorAll === 'function'
      ? document.querySelectorAll('.tableSwitch > ul.cle > li')
      : [];
    var benefitTab = null;
    var anyActiveTab = null;
    for (var i = 0; i < tabs.length; i++) {
      var li = tabs[i];
      if (!li) continue;
      var text = String(li.textContent || '').replace(/\s+/g, '').trim();
      if (li.id === 'bzlytitId' || text === '保障利益表') {
        benefitTab = li;
      }
      if (li.classList && li.classList.contains('ws-tab-active')) {
        anyActiveTab = li;
      }
    }
    if (benefitTab) {
      if (benefitTab.classList && benefitTab.classList.contains('ws-tab-active')) {
        return true;
      }
      if (anyActiveTab && anyActiveTab !== benefitTab) {
        return false;
      }
    }
    var bzlybg = typeof document.getElementById === 'function' ? document.getElementById('bzlybgId') : null;
    if (bzlybg) {
      if (bzlybg.style && bzlybg.style.display === 'none') return false;
      if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        try {
          if (window.getComputedStyle(bzlybg).display === 'none') return false;
        } catch (e) {}
      }
      return true;
    }
    if (anyActiveTab) {
      return anyActiveTab === benefitTab;
    }
    var lyys = typeof document.getElementById === 'function' ? document.getElementById('lyysTableId') : null;
    if (lyys && lyys.style && lyys.style.display === 'none') return false;
    return Boolean(lyys);
  }

  function syncStickyDisclaimerVisibility(settings) {
    if (!settings || !settings.enabled || !isBenefitTableTabActive()) {
      removeStickyDisclaimerBar();
      return;
    }
    ensureStickyDisclaimerBar();
  }

  function ensureStickyDisclaimerBar() {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') return null;
    var switchBig = typeof document.querySelector === 'function' ? document.querySelector('.tableSwitch_big') : null;
    var newContain = document.getElementById('newContain');
    var host = switchBig || newContain || document.body;
    if (!host) return null;

    var bar = document.getElementById(STICKY_DISCLAIMER_ID);
    var isInSwitchBig = Boolean(switchBig);
    if (!bar) {
      bar = createStudyDisclaimerBar('ws-proposal-sticky-disclaimer' + (isInSwitchBig ? '' : ' ws-proposal-sticky-standalone'));
      bar.id = STICKY_DISCLAIMER_ID;
      if (!isInSwitchBig && bar.style) {
        bar.style.position = 'sticky';
        bar.style.top = '0';
        bar.style.zIndex = '144';
        bar.style.marginTop = '0';
        bar.style.marginBottom = '10px';
      }
    }

    if (isInSwitchBig) {
      if (bar.parentNode !== switchBig) {
        switchBig.appendChild(bar);
      }
      if (switchBig.classList) switchBig.classList.add('ws-has-sticky-disclaimer');
      if (newContain && newContain.classList) newContain.classList.add('ws-has-sticky-disclaimer');
    } else {
      if (bar.parentNode !== host) {
        host.insertBefore(bar, host.firstChild || null);
      }
      if (newContain && newContain.classList) newContain.classList.remove('ws-has-sticky-disclaimer');
    }
    // Remove any duplicate inline disclaimer bar inside analytics suites
    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('.ws-analytics-suite .ws-suite-disclaimer-bar').forEach(function (dup) {
        if (dup && dup.id !== STICKY_DISCLAIMER_ID && dup.parentNode && typeof dup.parentNode.removeChild === 'function') {
          dup.parentNode.removeChild(dup);
        }
      });
    }
    return bar;
  }

  function createLockedSuiteForTable(blockEl, tableEl, gate) {
    var sig = computeTableSignature(tableEl);
    var state = {
      tableEl: tableEl,
      blockEl: blockEl,
      signature: sig,
      proAllowed: false,
      injectCols: false,
      suiteEl: null,
      toolbarEl: null,
      chartInstance: null
    };
    clearInjectedCols(tableEl);

    var card = createEl('section', {
      className: 'ws-analytics-suite ws-pro-lock-card',
      style: {
        padding: '18px 20px',
        borderRadius: '14px',
        border: '1.5px solid #FECDD3',
        background: 'linear-gradient(135deg, #FFF8F9 0%, #FFFFFF 100%)',
        marginBottom: '14px'
      }
    }, [
      createEl('div', {
        style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }
      }, [
        createEl('div', { style: { flex: '1', minWidth: '240px' } }, [
          createEl('div', {
            style: { fontSize: '15px', fontWeight: '800', color: '#881337', marginBottom: '4px' },
            textContent: '🔒 建议书进阶分析功能已到期（7 天免费试用已结束）'
          }),
          createEl('div', {
            style: { fontSize: '12.5px', color: '#475569', lineHeight: '1.6' },
            textContent: '开通精英会员（2,900 积分/月）或销冠会员即可解锁：保证/非保证 IRR & 单利测算、表内 IRR 列、实现率模拟、交互式图表、导出 JPG 图片与下载 Excel。'
          })
        ]),
        createEl('button', {
          type: 'button',
          className: 'ws-btn ws-btn-primary ws-unlock-pro-btn',
          textContent: '立即开通精英会员'
        })
      ]),
      createPrivacyNoticeBar(),
      (typeof document !== 'undefined' && document.getElementById(STICKY_DISCLAIMER_ID)) ? null : createStudyDisclaimerBar()
    ]);

    var unlockBtn = card.querySelector('.ws-unlock-pro-btn');
    if (unlockBtn) {
      unlockBtn.addEventListener('click', function () {
        var ac = root && root.WonderSIS && root.WonderSIS.AccountCenter;
        if (ac && typeof ac.open === 'function') {
          ac.open('subscription');
        }
      });
    }

    if (blockEl && blockEl.insertBefore) {
      blockEl.insertBefore(card, blockEl.firstChild);
    }
    state.suiteEl = card;
    void gate;
    return {
      state: state,
      destroy: function () {
        if (card.parentNode) card.parentNode.removeChild(card);
      },
      setInjectCols: function () {}
    };
  }

  function findExceedPremiumNode(rows, scenarioKey) {
    if (!rows || !rows.length) return null;
    var eqFallback = null;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var m = row[scenarioKey];
      if (!m || !(row.cumulativePremium > 0)) continue;
      if (m.totalLiving > row.cumulativePremium) {
        return {
          rowIndex: i,
          policyYear: row.policyYear,
          age: row.age,
          totalLiving: m.totalLiving,
          cumulativePremium: row.cumulativePremium,
          trEl: row.trEl || null
        };
      }
      if (!eqFallback && m.totalLiving >= row.cumulativePremium) {
        eqFallback = {
          rowIndex: i,
          policyYear: row.policyYear,
          age: row.age,
          totalLiving: m.totalLiving,
          cumulativePremium: row.cumulativePremium,
          trEl: row.trEl || null
        };
      }
    }
    return eqFallback;
  }

  function formatSignedCurrencyDiff(diff) {
    if (!Number.isFinite(diff)) return '—';
    var absStr = Settings.formatCurrency(Math.abs(diff), 0);
    if (diff > 0) return '+' + absStr + ' 元';
    if (diff < 0) return '-' + absStr + ' 元';
    return '0 元';
  }

  function formatNonNegativePercent(val) {
    if (val === null || val === undefined || !Number.isFinite(val)) return '—';
    return val < 0 ? '-' : Settings.formatPercent(val, 2);
  }

  function createEl(tag, attrs, children) {
    return Settings.createEl(tag, attrs, children);
  }

  function getMetaCacheKey() {
    return 'ws_meta_' + (window.location.search || window.location.pathname || 'default');
  }

  function loadCachedMetadata() {
    try {
      var raw = sessionStorage.getItem(getMetaCacheKey());
      if (raw) return JSON.parse(raw);
    } catch (e) {
      // ignore
    }
    return { title: '', policyholder: null, insured: null, plans: [], advisor: null };
  }

  function saveCachedMetadata(meta) {
    try {
      var existing = loadCachedMetadata();
      var merged = {
        title: meta.title || existing.title,
        policyholder: meta.policyholder || existing.policyholder,
        insured: meta.insured || existing.insured,
        plans: (meta.plans && meta.plans.length) ? meta.plans : existing.plans,
        advisor: meta.advisor || existing.advisor
      };
      sessionStorage.setItem(getMetaCacheKey(), JSON.stringify(merged));
      return merged;
    } catch (e) {
      return meta;
    }
  }

  function syncTopTabsActiveState() {
    var tabs = document.querySelectorAll('.tableSwitch > ul.cle > li');
    tabs.forEach(function (li) {
      var st = li.getAttribute('style') || '';
      var borderBottom = (li.style && li.style.borderBottomStyle) || '';
      var bg = (li.style && (li.style.backgroundColor || li.style.background)) || '';
      var isActive = st.indexOf('217, 74, 118') !== -1 ||
        st.indexOf('178, 179, 180') !== -1 ||
        (borderBottom && borderBottom !== 'none') ||
        bg.indexOf('178') !== -1;
      li.classList.toggle('ws-tab-active', Boolean(isActive));
    });

    var multiTabs = document.querySelectorAll('.multipleTab > div');
    multiTabs.forEach(function (tab) {
      var txt = String(tab.textContent || '');
      if (/^\s*>/.test(txt)) {
        var replaced = false;
        if (tab.childNodes && tab.childNodes.length) {
          for (var i = 0; i < tab.childNodes.length; i++) {
            var n = tab.childNodes[i];
            if (n.nodeType === 3 && /^\s*>/.test(n.nodeValue || '')) {
              n.nodeValue = n.nodeValue.replace(/^\s*>\s*/, '');
              replaced = true;
              break;
            }
          }
        }
        if (!replaced) {
          tab.textContent = txt.replace(/^\s*>\s*/, '');
        }
      }
    });
  }

  function getRowOriginalText(tr) {
    if (!tr) return '';
    var parts = [];
    var cells = tr.children || [];
    for (var i = 0; i < cells.length; i++) {
      if (!cells[i].classList || !cells[i].classList.contains('ws-injected-col')) {
        parts.push(cells[i].textContent || '');
      }
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  }

  function computeTableSignature(tableEl) {
    if (!tableEl) return '';
    var bodyRows = tableEl.querySelectorAll('tbody tr:not(.ws-injected-row)');
    if (!bodyRows.length) return '';
    var first = getRowOriginalText(bodyRows[0]);
    var last = getRowOriginalText(bodyRows[bodyRows.length - 1]);
    return bodyRows.length + '|' + first + '|' + last;
  }

  function getStickyHeaderRows(tableEl) {
    if (!tableEl) return [];
    var thead = tableEl.tHead || (tableEl.querySelector ? tableEl.querySelector('thead') : null);
    var rows = [];
    if (thead && thead.rows && thead.rows.length > 0) {
      rows = Array.prototype.slice.call(thead.rows);
    } else if (tableEl.querySelectorAll) {
      var theadTrs = tableEl.querySelectorAll('thead tr');
      if (theadTrs && theadTrs.length > 0) {
        rows = Array.prototype.slice.call(theadTrs);
      } else {
        var allTrs = Array.prototype.slice.call(tableEl.querySelectorAll('tr') || []);
        for (var i = 0; i < allTrs.length; i++) {
          var tr = allTrs[i];
          var ths = tr.querySelectorAll ? tr.querySelectorAll('th') : null;
          var hasTh = Boolean(ths && ths.length > 0);
          if (!hasTh && tr.children && tr.children.length > 0) {
            for (var c = 0; c < tr.children.length; c++) {
              if (tr.children[c] && tr.children[c].tagName === 'TH') {
                hasTh = true;
                break;
              }
            }
          }
          if (hasTh) rows.push(tr);
          else break;
        }
      }
    }
    return rows.filter(function (tr) {
      return tr && (!tr.classList || !tr.classList.contains('ws-injected-row'));
    });
  }

  function ensureBenefitTableScrollContainer(tableEl) {
    if (!tableEl) return null;
    var existing = tableEl.closest ? tableEl.closest('.ws-benefit-table-scroll, .mytable') : null;
    if (existing) {
      if (existing.classList) existing.classList.add('ws-benefit-table-scroll');
      return existing;
    }
    var parent = tableEl.parentNode || tableEl.parentElement;
    if (parent && parent.classList && parent.classList.contains('ws-benefit-table-scroll')) {
      return parent;
    }
    var isDocTop = typeof document !== 'undefined' && (parent === document.body || parent === document.documentElement);
    if (parent && !isDocTop && typeof parent.insertBefore === 'function' &&
        typeof document !== 'undefined' && typeof document.createElement === 'function') {
      var prevMutating = isMutatingDom;
      isMutatingDom = true;
      try {
        var wrapper = createEl('div', { className: 'ws-benefit-table-scroll' });
        if (wrapper && typeof wrapper.appendChild === 'function') {
          parent.insertBefore(wrapper, tableEl);
          wrapper.appendChild(tableEl);
          return wrapper;
        }
      } finally {
        isMutatingDom = prevMutating;
      }
    }
    return parent || null;
  }

  function measureHeaderRowHeight(tr) {
    if (!tr) return 0;
    var children = tr.children ? Array.prototype.slice.call(tr.children) : [];
    var minSingleSpanHeight = Infinity;
    for (var i = 0; i < children.length; i++) {
      var cell = children[i];
      if (!cell || (cell.classList && cell.classList.contains('ws-col-hidden'))) continue;
      var rs = Math.max(1, parseInt(cell.rowSpan || (cell.getAttribute && cell.getAttribute('rowspan')) || 1, 10) || 1);
      if (rs === 1 && typeof cell.getBoundingClientRect === 'function') {
        var ch = cell.getBoundingClientRect().height;
        if (ch > 0 && ch < minSingleSpanHeight) {
          minSingleSpanHeight = ch;
        }
      }
    }
    if (minSingleSpanHeight < Infinity) return minSingleSpanHeight;
    if (typeof tr.getBoundingClientRect === 'function') {
      var trH = tr.getBoundingClientRect().height;
      return trH > 0 ? trH : 0;
    }
    return 0;
  }

  function cleanupStickyTableSync(tableEl) {
    if (!tableEl) return;
    if (typeof tableEl._wsStickyCleanup === 'function') {
      try { tableEl._wsStickyCleanup(); } catch (e) {}
      tableEl._wsStickyCleanup = null;
    }
  }

  function bindStickyTableSync(tableEl) {
    if (!tableEl || tableEl._wsStickyCleanup) return;
    var scrollEl = (tableEl.closest && tableEl.closest('.ws-benefit-table-scroll, .mytable')) || tableEl.parentElement || tableEl.parentNode;
    if (!scrollEl) return;

    var rafId = 0;
    var scheduleSync = function () {
      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        if (rafId) return;
        rafId = window.requestAnimationFrame(function () {
          rafId = 0;
          updateStickyOffsets(tableEl);
        });
      } else {
        updateStickyOffsets(tableEl);
      }
    };

    var syncScrollClasses = function () {
      if (scrollEl.classList) {
        scrollEl.classList.toggle('ws-table-scrolled', (scrollEl.scrollTop || 0) > 0);
        scrollEl.classList.toggle('ws-table-scrolled-x', (scrollEl.scrollLeft || 0) > 0);
      }
      if (!tableEl.dataset || tableEl.dataset.wsStickyMeasured !== '1') {
        updateStickyOffsets(tableEl);
      }
    };

    syncScrollClasses();
    if (typeof scrollEl.addEventListener === 'function') {
      scrollEl.addEventListener('scroll', syncScrollClasses, { passive: true });
    }

    var ro = null;
    if (typeof ResizeObserver === 'function') {
      try {
        ro = new ResizeObserver(scheduleSync);
        var thead = tableEl.tHead || (tableEl.querySelector ? tableEl.querySelector('thead') : null);
        if (thead && typeof ro.observe === 'function') ro.observe(thead);
        else if (typeof ro.observe === 'function') ro.observe(tableEl);
        if (scrollEl !== tableEl && typeof ro.observe === 'function') ro.observe(scrollEl);
      } catch (e) {
        ro = null;
      }
    }

    var hasWindowResize = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
    if (hasWindowResize) {
      window.addEventListener('resize', scheduleSync, { passive: true });
    }

    tableEl._wsStickyCleanup = function () {
      if (rafId && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (typeof scrollEl.removeEventListener === 'function') {
        scrollEl.removeEventListener('scroll', syncScrollClasses, { passive: true });
      }
      if (scrollEl.classList) {
        scrollEl.classList.remove('ws-table-scrolled');
        scrollEl.classList.remove('ws-table-scrolled-x');
      }
      if (ro && typeof ro.disconnect === 'function') {
        ro.disconnect();
        ro = null;
      }
      if (hasWindowResize && typeof window.removeEventListener === 'function') {
        window.removeEventListener('resize', scheduleSync, { passive: true });
      }
    };
  }

  /**
   * Annotates header <th>/<td> cells with column span bounds and body cells with
   * exact column indices + sticky column classes, safely without breaking AIA DOM.
   */
  function annotateTableCells(tableEl) {
    if (!tableEl) return;
    if (tableEl.classList) tableEl.classList.add('ws-benefit-table');
    ensureBenefitTableScrollContainer(tableEl);

    var headerRows = getStickyHeaderRows(tableEl);

    if (headerRows.length > 0) {
      var grid = [];
      for (var r = 0; r < headerRows.length; r++) grid.push([]);

      for (var rIdx = 0; rIdx < headerRows.length; rIdx++) {
        var hdrTr = headerRows[rIdx];
        if (hdrTr.classList) hdrTr.classList.add('ws-sticky-hdr-row');
        var cells = Array.prototype.slice.call(hdrTr.children || []).filter(function (c) {
          return !c.classList || !c.classList.contains('ws-injected-col');
        });
        var cursor = 0;
        cells.forEach(function (cell) {
          while (grid[rIdx][cursor] !== undefined) cursor++;
          var rs = Math.max(1, parseInt(cell.rowSpan || (cell.getAttribute && cell.getAttribute('rowspan')) || 1, 10) || 1);
          var cs = Math.max(1, parseInt(cell.colSpan || (cell.getAttribute && cell.getAttribute('colspan')) || 1, 10) || 1);
          if (cell.classList) cell.classList.add('ws-sticky-hdr-cell');
          if (cell.dataset) {
            cell.dataset.wsColStart = String(cursor);
            cell.dataset.wsColEnd = String(cursor + cs - 1);
            cell.dataset.wsOrigColspan = String(cs);
            cell.dataset.wsHdrRow = String(rIdx);
          }
          if (cursor === 0 && cs === 1 && cell.classList) cell.classList.add('ws-sticky-col-0');
          if (cursor === 1 && cs === 1 && cell.classList) cell.classList.add('ws-sticky-col-1');
          for (var dr = 0; dr < rs && rIdx + dr < headerRows.length; dr++) {
            for (var dc = 0; dc < cs; dc++) {
              grid[rIdx + dr][cursor + dc] = cell;
            }
          }
          cursor += cs;
        });
      }
    }

    var bodyRows = tableEl.querySelectorAll ? tableEl.querySelectorAll('tbody tr:not(.ws-injected-row)') : [];
    bodyRows.forEach(function (tr) {
      if (tr.classList && tr.classList.contains('ws-sticky-hdr-row')) return;
      var cells = Array.prototype.slice.call(tr.children || []).filter(function (c) {
        return !c.classList || !c.classList.contains('ws-injected-col');
      });
      cells.forEach(function (cell, idx) {
        if (cell.dataset) cell.dataset.wsCol = String(idx);
        if (cell.classList) {
          if (idx === 0) cell.classList.add('ws-sticky-col-0');
          else if (idx === 1) cell.classList.add('ws-sticky-col-1');
        }
      });
    });

    bindStickyTableSync(tableEl);
    updateStickyOffsets(tableEl);
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(function () {
        updateStickyOffsets(tableEl);
      });
    }
  }

  function updateStickyOffsets(tableEl) {
    if (!tableEl) return;
    var hRows = getStickyHeaderRows(tableEl);
    if (hRows.length > 0) {
      var heights = [];
      var hasVisibleRow = false;
      for (var r = 0; r < hRows.length; r++) {
        var rowH = measureHeaderRowHeight(hRows[r]);
        heights.push(rowH);
        if (rowH > 0) hasVisibleRow = true;
      }
      var tableH = typeof tableEl.getBoundingClientRect === 'function' ? tableEl.getBoundingClientRect().height : 0;
      if (!hasVisibleRow && tableH <= 0) {
        if (tableEl.dataset) tableEl.dataset.wsStickyMeasured = '0';
        return;
      }

      var topAcc = 0;
      for (var i = 0; i < hRows.length; i++) {
        var topVal = Math.max(0, Number(topAcc.toFixed(2))) + 'px';
        if (hRows[i].style && typeof hRows[i].style.setProperty === 'function' &&
            hRows[i].style.getPropertyValue('--ws-hdr-top') !== topVal) {
          hRows[i].style.setProperty('--ws-hdr-top', topVal);
        }
        var topProp = '--ws-hdr-top-' + i;
        if (tableEl.style && typeof tableEl.style.setProperty === 'function' &&
            tableEl.style.getPropertyValue(topProp) !== topVal) {
          tableEl.style.setProperty(topProp, topVal);
        }
        topAcc += (heights[i] > 0 ? heights[i] : 34);
      }
      if (tableEl.dataset) tableEl.dataset.wsStickyMeasured = '1';
    }
    var col0Cell = tableEl.querySelector ? tableEl.querySelector('.ws-sticky-col-0:not(.ws-col-hidden)') : null;
    if (col0Cell && typeof col0Cell.getBoundingClientRect === 'function') {
      var w0 = col0Cell.getBoundingClientRect().width;
      if (w0 > 0) {
        var colVal = Math.round(w0) + 'px';
        if (tableEl.style && typeof tableEl.style.setProperty === 'function' &&
            tableEl.style.getPropertyValue('--ws-col0-w') !== colVal) {
          tableEl.style.setProperty('--ws-col0-w', colVal);
        }
      }
    }
  }

  var FORMULA_POPOVER_ID = 'wsMetricFormulaPopover';
  var METRIC_FORMULA_INFO = {
    irr: {
      title: 'IRR（内部收益率）',
      formula: '∑ [ CFₜ / (1 + r)ᵗ ] = 0',
      notes: [
        'CFₜ 为第 t 年现金流：交费为负，领取年金及末期现金价值为正',
        '默认期初交费（t = 年度 - 1），切换期末交费时 t = 年度',
        '计入年金流时末期现价 = 生存总利益 - 累计领取年金（避免重复计算）',
        '计算结果为负值时，表内统一显示为 -'
      ]
    },
    simpleRate: {
      title: '折合单利（资金加权等价单利）',
      formula: '净收益 ÷ ∑(第 i 年保费 × 持有年数ᵢ)',
      notes: [
        '净收益 = 生存总利益 - 累计保费',
        '持有年数ᵢ = 目标年度 - 交费年度 + (期初 1 / 期末 0)',
        '未拆分逐年保费时，按 累计保费 × 目标年度 兜底估算',
        '计算结果为负值时，表内统一显示为 -'
      ]
    }
  };
  var formulaPopoverAnchor = null;
  var formulaPopoverPinned = false;
  var formulaHideTimer = null;
  var formulaListenersBound = false;

  function clearFormulaHideTimer() {
    if (formulaHideTimer) {
      clearTimeout(formulaHideTimer);
      formulaHideTimer = null;
    }
  }

  function hideFormulaPopover() {
    clearFormulaHideTimer();
    formulaPopoverAnchor = null;
    formulaPopoverPinned = false;
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    var pop = document.getElementById(FORMULA_POPOVER_ID);
    if (pop && pop.parentNode) pop.parentNode.removeChild(pop);
  }

  function positionFormulaPopover(pop, anchorEl) {
    if (!pop || !anchorEl || typeof anchorEl.getBoundingClientRect !== 'function' || typeof window === 'undefined') return;
    var rect = anchorEl.getBoundingClientRect();
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 720;
    var popRect = typeof pop.getBoundingClientRect === 'function' ? pop.getBoundingClientRect() : { width: 310, height: 150 };
    var pw = popRect.width || 310;
    var ph = popRect.height || 150;
    var gap = 8;

    var left = rect.left + rect.width / 2 - pw / 2;
    left = Math.max(12, Math.min(vw - pw - 12, left));

    var placeBelow = rect.top < ph + gap + 12;
    var top = placeBelow ? (rect.bottom + gap) : (rect.top - ph - gap);
    if (top + ph > vh - 12) top = Math.max(12, vh - ph - 12);
    if (top < 12) top = Math.min(vh - ph - 12, rect.bottom + gap);

    pop.classList.toggle('is-below', placeBelow);
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }

  function showFormulaPopover(anchorEl, metricKey, options) {
    if (typeof document === 'undefined' || !document.body || !anchorEl) return;
    var info = METRIC_FORMULA_INFO[metricKey];
    if (!info) return;
    var opts = options || {};

    clearFormulaHideTimer();
    var pop = typeof document.getElementById === 'function' ? document.getElementById(FORMULA_POPOVER_ID) : null;
    if (!pop) {
      pop = createEl('div', {
        id: FORMULA_POPOVER_ID,
        className: 'ws-formula-popover',
        role: 'tooltip'
      });
      pop.id = FORMULA_POPOVER_ID;
      document.body.appendChild(pop);
    }

    var notesHtml = info.notes.map(function (line) {
      return '<li>' + line + '</li>';
    }).join('');
    pop.innerHTML = [
      '<div class="ws-formula-popover-head">',
        '<span class="ws-formula-popover-title">' + info.title + '</span>',
        '<button type="button" class="ws-formula-popover-close" aria-label="关闭">×</button>',
      '</div>',
      '<div class="ws-formula-popover-eq">' + info.formula + '</div>',
      '<ul class="ws-formula-popover-notes">' + notesHtml + '</ul>'
    ].join('');

    var closeBtn = pop.querySelector ? pop.querySelector('.ws-formula-popover-close') : null;
    if (closeBtn) {
      closeBtn.onclick = function (e) {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        hideFormulaPopover();
      };
    }

    formulaPopoverAnchor = anchorEl;
    formulaPopoverPinned = Boolean(opts.pinned);
    positionFormulaPopover(pop, anchorEl);
  }

  function scheduleHideFormulaPopover() {
    clearFormulaHideTimer();
    formulaHideTimer = setTimeout(function () {
      if (!formulaPopoverPinned) hideFormulaPopover();
    }, 120);
  }

  function findMetricHeaderTarget(target) {
    if (!target || typeof target.closest !== 'function') return null;
    return target.closest('th.ws-injected-col[data-ws-metric]');
  }

  function bindFormulaPopoverEvents() {
    if (formulaListenersBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
    formulaListenersBound = true;

    var hasPointerEvents = typeof window !== 'undefined' && 'PointerEvent' in window;
    if (hasPointerEvents) {
      document.addEventListener('pointerover', function (e) {
        if (e && e.pointerType && e.pointerType !== 'mouse') return;
        var th = findMetricHeaderTarget(e && e.target);
        if (!th) return;
        if (formulaPopoverPinned && formulaPopoverAnchor && formulaPopoverAnchor !== th) return;
        showFormulaPopover(th, th.dataset.wsMetric, { pinned: formulaPopoverPinned && formulaPopoverAnchor === th });
      }, true);
      document.addEventListener('pointerout', function (e) {
        if (e && e.pointerType && e.pointerType !== 'mouse') return;
        if (formulaPopoverPinned) return;
        var th = findMetricHeaderTarget(e && e.target);
        if (!th) return;
        var related = e && e.relatedTarget;
        var pop = document.getElementById(FORMULA_POPOVER_ID);
        if (related && ((pop && pop.contains && pop.contains(related)) || (th.contains && th.contains(related)))) return;
        scheduleHideFormulaPopover();
      }, true);
    } else {
      document.addEventListener('mouseover', function (e) {
        var th = findMetricHeaderTarget(e && e.target);
        if (!th) return;
        if (formulaPopoverPinned && formulaPopoverAnchor && formulaPopoverAnchor !== th) return;
        showFormulaPopover(th, th.dataset.wsMetric, { pinned: formulaPopoverPinned && formulaPopoverAnchor === th });
      }, true);
      document.addEventListener('mouseout', function (e) {
        if (formulaPopoverPinned) return;
        var th = findMetricHeaderTarget(e && e.target);
        if (!th) return;
        scheduleHideFormulaPopover();
      }, true);
    }

    document.addEventListener('click', function (e) {
      var target = e && e.target;
      var pop = document.getElementById(FORMULA_POPOVER_ID);
      if (pop && pop.contains && pop.contains(target)) return;
      var th = findMetricHeaderTarget(target);
      if (th) {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        if (formulaPopoverPinned && formulaPopoverAnchor === th) {
          hideFormulaPopover();
        } else {
          showFormulaPopover(th, th.dataset.wsMetric, { pinned: true });
        }
        return;
      }
      if (formulaPopoverAnchor) hideFormulaPopover();
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e && e.key === 'Escape' && formulaPopoverAnchor) {
        hideFormulaPopover();
      } else if (e && (e.key === 'Enter' || e.key === ' ')) {
        var th = findMetricHeaderTarget(e.target);
        if (th) {
          e.preventDefault();
          if (formulaPopoverPinned && formulaPopoverAnchor === th) {
            hideFormulaPopover();
          } else {
            showFormulaPopover(th, th.dataset.wsMetric, { pinned: true });
          }
        }
      }
    }, true);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      var reposition = function () {
        if (!formulaPopoverAnchor) return;
        var pop = document.getElementById(FORMULA_POPOVER_ID);
        if (!pop || (document.body && typeof document.body.contains === 'function' && !document.body.contains(formulaPopoverAnchor))) {
          hideFormulaPopover();
          return;
        }
        positionFormulaPopover(pop, formulaPopoverAnchor);
      };
      window.addEventListener('scroll', reposition, true);
      window.addEventListener('resize', reposition);
    }
  }

  function createInjectedMetricHeader(c, scenario) {
    var th = createEl('th', {
      className: 'ws-injected-col ws-metric-th ws-sticky-hdr-cell',
      textContent: c.label,
      tabindex: '0',
      role: 'button',
      'aria-label': c.label + '（悬停或点击查看计算公式）'
    });
    th.dataset.wsScenario = scenario;
    th.dataset.wsMetric = c.field;
    return th;
  }

  function clearInjectedCols(tableEl) {
    if (!tableEl) return;
    hideFormulaPopover();
    var injected = tableEl.querySelectorAll('.ws-injected-col');
    injected.forEach(function (el) {
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    var hdrCells = tableEl.querySelectorAll('thead th[data-ws-orig-colspan], thead td[data-ws-orig-colspan]');
    hdrCells.forEach(function (cell) {
      var orig = parseInt(cell.dataset.wsOrigColspan, 10);
      if (orig > 0 && cell.colSpan !== orig) cell.colSpan = orig;
    });
    var beRows = tableEl.querySelectorAll('tr.ws-row-breakeven');
    beRows.forEach(function (tr) { tr.classList.remove('ws-row-breakeven'); });
    var badges = tableEl.querySelectorAll('.ws-be-badge');
    badges.forEach(function (b) { if (b.parentNode) b.parentNode.removeChild(b); });
  }

  function findAnchorColIndex(parsed, scenario) {
    var mapping = (parsed && parsed.mapping) || {};
    var scenMap = mapping[scenario];
    if (scenMap) {
      if (scenMap.totalLiving !== null && scenMap.totalLiving !== undefined) return scenMap.totalLiving;
      if (scenMap.cashValue !== null && scenMap.cashValue !== undefined) return scenMap.cashValue;
    }
    var cols = (parsed && parsed.columns) || [];
    var lastIdx = null;
    for (var i = 0; i < cols.length; i++) {
      if (cols[i].scenario === scenario) lastIdx = cols[i].index;
    }
    return lastIdx;
  }

  function insertAfterNode(newNode, refNode) {
    if (!refNode || !refNode.parentNode) return;
    refNode.parentNode.insertBefore(newNode, refNode.nextSibling);
  }

  function findLeafHeaderCell(thead, colIdx) {
    if (!thead || colIdx === null || colIdx === undefined) return null;
    var best = null;
    var bestRow = -1;
    var cells = thead.querySelectorAll('th[data-ws-col-start], td[data-ws-col-start]');
    cells.forEach(function (cell) {
      if (cell.classList.contains('ws-injected-col')) return;
      var cStart = parseInt(cell.dataset.wsColStart, 10);
      var cEnd = parseInt(cell.dataset.wsColEnd, 10);
      var hdrRow = parseInt(cell.dataset.wsHdrRow || '0', 10);
      if (colIdx >= cStart && colIdx <= cEnd && hdrRow >= bestRow) {
        best = cell;
        bestRow = hdrRow;
      }
    });
    return best;
  }

  function findRowCellByCol(tr, colIdx) {
    if (!tr || colIdx === null || colIdx === undefined) return null;
    var target = String(colIdx);
    var children = tr.children || [];
    for (var i = 0; i < children.length; i++) {
      var td = children[i];
      if (!td.classList.contains('ws-injected-col') && td.dataset && td.dataset.wsCol === target) {
        return td;
      }
    }
    return null;
  }

  function syncInjectedTableColumns(tableEl, parsed, analysis, enabled) {
    isMutatingDom = true;
    try {
      clearInjectedCols(tableEl);
      if (!enabled || !analysis || !analysis.rows.length) return;

      var hasDiv = analysis.hasDividend;
      var ngLabel = analysis.nonGuaranteedLabel || '红利';
      var useRightGroup = Boolean(parsed && parsed.mapping && parsed.mapping.isInterleavedLayout);
      var colGroups = [];
      if (hasDiv) {
        colGroups.push({
          scenario: 'dividend',
          anchorCol: useRightGroup ? null : findAnchorColIndex(parsed, 'dividend'),
          cols: [
            { label: ngLabel + 'IRR', scenario: 'dividend', field: 'irr' },
            { label: ngLabel + '单利', scenario: 'dividend', field: 'simpleRate' }
          ]
        });
      }
      colGroups.push({
        scenario: 'guaranteed',
        anchorCol: useRightGroup ? null : findAnchorColIndex(parsed, 'guaranteed'),
        cols: [
          { label: '保证IRR', scenario: 'guaranteed', field: 'irr' },
          { label: '保证单利', scenario: 'guaranteed', field: 'simpleRate' }
        ]
      });

      var thead = tableEl.tHead || tableEl.querySelector('thead');
      if (thead && thead.rows.length > 0) {
        var hRows = Array.prototype.slice.call(thead.rows).filter(function (tr) {
          return !tr.classList.contains('ws-injected-row');
        });
        if (useRightGroup) {
          var totalInjectedCols = colGroups.reduce(function (acc, g) { return acc + g.cols.length; }, 0);
          if (hRows.length > 1) {
            var rightGroupTh = createEl('th', {
              className: 'ws-injected-col ws-injected-group-hdr ws-sticky-hdr-cell',
              colspan: String(totalInjectedCols),
              rowspan: String(hRows.length - 1),
              textContent: 'WonderSIS 收益率测算'
            });
            rightGroupTh.dataset.wsInjectedGroup = '1';
            rightGroupTh.dataset.wsOrigColspan = String(totalInjectedCols);
            hRows[0].appendChild(rightGroupTh);
          }
          var leafTargetRow = hRows[hRows.length - 1];
          colGroups.forEach(function (group) {
            group.cols.forEach(function (c) {
              var th = createInjectedMetricHeader(c, group.scenario);
              leafTargetRow.appendChild(th);
            });
          });
        } else {
          colGroups.forEach(function (group) {
            var anchorTh = findLeafHeaderCell(thead, group.anchorCol);
            if (anchorTh && anchorTh.parentNode) {
              var anchorHdrRow = parseInt(anchorTh.dataset.wsHdrRow || '0', 10);
              var leafRs = Math.max(1, parseInt(anchorTh.rowSpan || anchorTh.getAttribute('rowspan') || 1, 10) || 1);
              var refTh = anchorTh;
              group.cols.forEach(function (c) {
                var th = createInjectedMetricHeader(c, group.scenario);
                if (leafRs > 1) th.rowSpan = leafRs;
                th.dataset.wsAnchorCol = String(group.anchorCol);
                th.dataset.wsHdrRow = String(anchorHdrRow);
                insertAfterNode(th, refTh);
                refTh = th;
              });
              // Expand ancestor group headers spanning anchorCol
              thead.querySelectorAll('th[data-ws-col-start], td[data-ws-col-start]').forEach(function (cell) {
                if (cell.classList.contains('ws-injected-col')) return;
                var r = parseInt(cell.dataset.wsHdrRow || '0', 10);
                var cStart = parseInt(cell.dataset.wsColStart, 10);
                var cEnd = parseInt(cell.dataset.wsColEnd, 10);
                if (r < anchorHdrRow && group.anchorCol >= cStart && group.anchorCol <= cEnd) {
                  cell.colSpan = (cell.colSpan || 1) + group.cols.length;
                }
              });
            } else if (hRows.length === 1) {
              group.cols.forEach(function (c) {
                var th = createInjectedMetricHeader(c, group.scenario);
                hRows[0].appendChild(th);
              });
            } else {
              var groupTh = createEl('th', {
                className: 'ws-injected-col ws-sticky-hdr-cell',
                colspan: String(group.cols.length),
                rowspan: String(hRows.length - 1),
                textContent: 'WonderSIS 收益率测算'
              });
              groupTh.dataset.wsScenario = group.scenario;
              hRows[0].appendChild(groupTh);
              var lastHdr = hRows[hRows.length - 1];
              group.cols.forEach(function (c) {
                var th = createInjectedMetricHeader(c, group.scenario);
                lastHdr.appendChild(th);
              });
            }
          });
        }
        bindFormulaPopoverEvents();
      }

      var beG = analysis.breakeven && analysis.breakeven.guaranteed ? analysis.breakeven.guaranteed.rowIndex : -1;
      var beD = analysis.breakeven && analysis.breakeven.dividend ? analysis.breakeven.dividend.rowIndex : -1;

      analysis.rows.forEach(function (aRow, idx) {
        var tr = aRow.trEl;
        if (!tr) return;

        var isBe = idx === beG || idx === beD;
        if (isBe) {
          tr.classList.add('ws-row-breakeven');
        }

        colGroups.forEach(function (group) {
          var anchorTd = findRowCellByCol(tr, group.anchorCol);
          var refTd = anchorTd;
          group.cols.forEach(function (c) {
            var scen = aRow[c.scenario];
            var val = scen ? scen[c.field] : null;
            var txt = formatNonNegativePercent(val);
            var td = createEl('td', {
              className: 'ws-injected-col',
              textContent: txt
            });
            td.dataset.wsScenario = group.scenario;
            if (group.anchorCol !== null && group.anchorCol !== undefined) {
              td.dataset.wsAnchorCol = String(group.anchorCol);
            }
            if (refTd) {
              insertAfterNode(td, refTd);
              refTd = td;
            } else {
              tr.appendChild(td);
            }
          });
        });
      });

      updateStickyOffsets(tableEl);
    } finally {
      isMutatingDom = false;
    }
  }

  function applyTableColumnView(tableEl, parsed, viewMode) {
    isMutatingDom = true;
    try {
      var columns = (parsed && parsed.columns) || [];
      if (!columns.length) return;
      var mapping = parsed.mapping || {};
      var redundantSet = {};
      (mapping.redundantColIndices || []).forEach(function (idx) { redundantSet[idx] = true; });
      var compactHiddenSet = {};
      (mapping.compactHiddenColIndices || []).forEach(function (idx) { compactHiddenSet[idx] = true; });

      var visibleMap = {};
      columns.forEach(function (c) {
        var show = true;
        if (viewMode === 'compact') {
          show = !redundantSet[c.index] && !compactHiddenSet[c.index];
        } else if (viewMode === 'dividend' && mapping.hasDividend) {
          show = c.scenario === 'base' || (c.scenario === 'dividend' && !redundantSet[c.index]);
        } else if (viewMode === 'guaranteed') {
          show = c.scenario === 'base' || (c.scenario === 'guaranteed' && !redundantSet[c.index]);
        }
        visibleMap[c.index] = show;
      });

      // Body cells
      tableEl.querySelectorAll('tbody td[data-ws-col]').forEach(function (td) {
        var colIdx = parseInt(td.dataset.wsCol, 10);
        td.classList.toggle('ws-col-hidden', visibleMap[colIdx] === false);
      });

      // Injected IRR/simpleRate cells
      var scenVisible = {
        guaranteed: viewMode !== 'dividend' || !mapping.hasDividend,
        dividend: viewMode !== 'guaranteed' && Boolean(mapping.hasDividend)
      };
      tableEl.querySelectorAll('.ws-injected-col[data-ws-scenario]').forEach(function (cell) {
        var sc = cell.dataset.wsScenario;
        cell.classList.toggle('ws-col-hidden', scenVisible[sc] === false);
      });

      // Header cells (adjust colSpan for grouped headers)
      var thead = tableEl.tHead || tableEl.querySelector('thead');
      if (thead) {
        var injectedThs = Array.prototype.slice.call(thead.querySelectorAll('th.ws-injected-col[data-ws-anchor-col]'));
        thead.querySelectorAll('th[data-ws-col-start], td[data-ws-col-start]').forEach(function (cell) {
          var cStart = parseInt(cell.dataset.wsColStart, 10);
          var cEnd = parseInt(cell.dataset.wsColEnd, 10);
          var hdrRow = parseInt(cell.dataset.wsHdrRow || '0', 10);
          var visCount = 0;
          for (var c = cStart; c <= cEnd; c++) {
            if (visibleMap[c] !== false) visCount++;
          }
          injectedThs.forEach(function (injTh) {
            if (injTh.classList.contains('ws-col-hidden')) return;
            var aCol = parseInt(injTh.dataset.wsAnchorCol, 10);
            var injHdrRow = parseInt(injTh.dataset.wsHdrRow || '0', 10);
            if (hdrRow < injHdrRow && aCol >= cStart && aCol <= cEnd) {
              visCount++;
            }
          });
          if (visCount === 0) {
            cell.classList.add('ws-col-hidden');
          } else {
            cell.classList.remove('ws-col-hidden');
            cell.colSpan = visCount;
          }
        });
        var groupHdr = thead.querySelector('th.ws-injected-group-hdr[data-ws-injected-group="1"]');
        if (groupHdr) {
          var visInjCount = 0;
          thead.querySelectorAll('th.ws-injected-col[data-ws-scenario]').forEach(function (injLeaf) {
            if (!injLeaf.classList.contains('ws-col-hidden')) visInjCount++;
          });
          if (visInjCount === 0) {
            groupHdr.classList.add('ws-col-hidden');
          } else {
            groupHdr.classList.remove('ws-col-hidden');
            groupHdr.colSpan = visInjCount;
          }
        }
      }

      updateStickyOffsets(tableEl);
    } finally {
      isMutatingDom = false;
    }
  }

  function applyTableRowFilter(analysis, filterState) {
    var rows = analysis.rows || [];
    var milestoneYears = {};
    (analysis.milestones || []).forEach(function (m) { milestoneYears[m.policyYear] = true; });

    var ageMin = filterState.ageMin !== '' && filterState.ageMin !== null ? Number(filterState.ageMin) : null;
    var ageMax = filterState.ageMax !== '' && filterState.ageMax !== null ? Number(filterState.ageMax) : null;

    rows.forEach(function (r, idx) {
      if (!r.trEl) return;
      var show = true;
      if (filterState.mode === 'milestones') {
        show = Boolean(milestoneYears[r.policyYear]);
      } else if (filterState.mode === 'every5') {
        show = r.policyYear === 1 || r.policyYear % 5 === 0 || idx === rows.length - 1;
      } else if (filterState.mode === 'every10') {
        show = r.policyYear === 1 || r.policyYear % 10 === 0 || idx === rows.length - 1;
      }

      if (show && ageMin !== null && Number.isFinite(ageMin) && r.age !== null) {
        if (r.age < ageMin) show = false;
      }
      if (show && ageMax !== null && Number.isFinite(ageMax) && r.age !== null) {
        if (r.age > ageMax) show = false;
      }
      r.trEl.classList.toggle('ws-row-hidden', !show);
    });
  }

  function openMappingSettingsModal(suiteState, onApply) {
    var existing = document.getElementById('wsMappingModal');
    if (existing) existing.remove();

    var parsed = suiteState.parsed;
    var opts = suiteState.calcOptions;
    var columns = parsed.columns || [];

    var backdrop = createEl('div', { id: 'wsMappingModal', className: 'ws-modal-backdrop' });
    var modal = createEl('div', { className: 'ws-modal' });

    var header = createEl('div', { className: 'ws-modal-header' }, [
      createEl('div', { className: 'ws-modal-title', textContent: '测算口径与智能列映射设置' }),
      createEl('button', { type: 'button', className: 'ws-modal-close', textContent: '×' })
    ]);

    var body = createEl('div', { className: 'ws-modal-body' });

    var timingSelect = createEl('select');
    timingSelect.appendChild(createEl('option', { value: 'start', textContent: '年初交费（保险精算与行业主流口径）' }));
    timingSelect.appendChild(createEl('option', { value: 'end', textContent: '年末交费' }));
    timingSelect.value = opts.premiumTiming || 'start';

    var annuitySelect = createEl('select');
    annuitySelect.appendChild(createEl('option', { value: 'flow', textContent: '逐年年金现金流计入 IRR（推荐）' }));
    annuitySelect.appendChild(createEl('option', { value: 'lump', textContent: '终值一次性口径（不折现中间年金）' }));
    annuitySelect.value = opts.includeAnnuityFlow !== false ? 'flow' : 'lump';

    var calcGrid = createEl('div', { className: 'ws-form-grid' }, [
      createEl('div', { className: 'ws-field' }, [createEl('label', { textContent: '保费投入时点' }), timingSelect]),
      createEl('div', { className: 'ws-field' }, [createEl('label', { textContent: '年金/生存金现金流口径' }), annuitySelect])
    ]);
    body.appendChild(calcGrid);

    body.appendChild(createEl('div', {
      className: 'ws-kpi-label',
      textContent: '表头列语义识别（如遇到特殊产品表头可手动纠正）'
    }));

    var colFields = [
      { key: 'policyYear', label: '保单年度列', get: function (m) { return m.policyYear; }, set: function (m, v) { m.policyYear = v; } },
      { key: 'age', label: '被保险人年龄列', get: function (m) { return m.age; }, set: function (m, v) { m.age = v; } },
      { key: 'annualPremium', label: '当年度保费列', get: function (m) { return m.annualPremium; }, set: function (m, v) { m.annualPremium = v; } },
      { key: 'cumulativePremium', label: '累计保费列', get: function (m) { return m.cumulativePremium; }, set: function (m, v) { m.cumulativePremium = v; } },
      { key: 'gCash', label: '保证现金价值列', get: function (m) { return m.guaranteed.cashValue; }, set: function (m, v) { m.guaranteed.cashValue = v; } },
      { key: 'gTotal', label: '保证生存总利益列', get: function (m) { return m.guaranteed.totalLiving; }, set: function (m, v) { m.guaranteed.totalLiving = v; } }
    ];

    if (parsed.mapping.hasDividend) {
      colFields.push(
        { key: 'dCash', label: '红利总现价列', get: function (m) { return m.dividend.cashValue; }, set: function (m, v) { m.dividend.cashValue = v; } },
        { key: 'dTotal', label: '红利生存总利益列', get: function (m) { return m.dividend.totalLiving; }, set: function (m, v) { m.dividend.totalLiving = v; } }
      );
    }

    var mapGrid = createEl('div', { className: 'ws-form-grid' });
    var selectRefs = [];

    colFields.forEach(function (cf) {
      var sel = createEl('select');
      sel.appendChild(createEl('option', { value: '', textContent: '（未映射 / 自动推算）' }));
      columns.forEach(function (c) {
        sel.appendChild(createEl('option', {
          value: String(c.index),
          textContent: '[' + (c.index + 1) + '] ' + (c.fullLabel || c.leafLabel)
        }));
      });
      var cur = cf.get(parsed.mapping);
      sel.value = cur !== null && cur !== undefined ? String(cur) : '';
      selectRefs.push({ field: cf, select: sel });
      mapGrid.appendChild(createEl('div', { className: 'ws-field' }, [
        createEl('label', { textContent: cf.label }),
        sel
      ]));
    });
    body.appendChild(mapGrid);

    var footer = createEl('div', { className: 'ws-modal-footer' });
    var resetBtn = createEl('button', { type: 'button', className: 'ws-btn-light', textContent: '恢复自动识别' });
    var cancelBtn = createEl('button', { type: 'button', className: 'ws-btn-light', textContent: '取消' });
    var applyBtn = createEl('button', { type: 'button', className: 'ws-btn ws-btn-primary', textContent: '应用并重算' });

    footer.appendChild(resetBtn);
    footer.appendChild(cancelBtn);
    footer.appendChild(applyBtn);

    modal.appendChild(header);
    modal.appendChild(body);
    modal.appendChild(footer);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);

    function close() {
      if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }

    header.querySelector('.ws-modal-close').addEventListener('click', close);
    cancelBtn.addEventListener('click', close);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) close();
    });

    resetBtn.addEventListener('click', function () {
      suiteState.customMapping = null;
      suiteState.calcOptions.premiumTiming = 'start';
      suiteState.calcOptions.includeAnnuityFlow = true;
      close();
      onApply();
    });

    applyBtn.addEventListener('click', function () {
      suiteState.calcOptions.premiumTiming = timingSelect.value === 'end' ? 'end' : 'start';
      suiteState.calcOptions.includeAnnuityFlow = annuitySelect.value !== 'lump';

      var custom = { guaranteed: {}, dividend: {} };
      selectRefs.forEach(function (ref) {
        var val = ref.select.value === '' ? null : parseInt(ref.select.value, 10);
        ref.field.set(custom, val);
      });
      suiteState.customMapping = custom;
      close();
      onApply();
    });
  }

  function sanitizeContainerInlineDisplays(containerEl) {
    if (!containerEl) return;
    isMutatingDom = true;
    try {
      if (containerEl.style && containerEl.style.display === 'none') {
        containerEl.style.removeProperty('display');
      }
      var cleanChildren = function (rootEl) {
        if (!rootEl || !rootEl.querySelectorAll) return;
        if (rootEl.style && rootEl.style.display) {
          rootEl.style.removeProperty('display');
        }
        rootEl.querySelectorAll('div, section').forEach(function (el) {
          if (el.style && el.style.display) {
            el.style.removeProperty('display');
          }
        });
      };
      containerEl.querySelectorAll('.ws-analytics-suite, .ws-table-toolbar').forEach(cleanChildren);
      containerEl.querySelectorAll('.inContent-title0, .mytable, [class*="mylycx_"]').forEach(function (el) {
        if (el.style && el.style.display === 'none') {
          el.style.removeProperty('display');
        }
      });
    } finally {
      isMutatingDom = false;
    }
  }

  function extractBlockTitle(blockEl, fallbackTitle, tableEl) {
    var titleSelectors = '.inContent-title, .inContent-title0, .newTitle, .title';
    if (blockEl && blockEl.querySelector) {
      var localTitle = blockEl.querySelector(titleSelectors);
      var localRaw = localTitle ? String(localTitle.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (localRaw) return localRaw;
    }
    var probe = (tableEl && tableEl.closest && tableEl.closest('.mytable')) || blockEl;
    for (var step = 0; step < 3 && probe && probe.previousElementSibling; step++) {
      probe = probe.previousElementSibling;
      var cls = String(probe.className || '');
      if (/(?:inContent-title|newTitle|title)/.test(cls) || /^H[1-4]$/.test(probe.tagName || '')) {
        var sibRaw = String(probe.textContent || '').replace(/\s+/g, ' ').trim();
        if (sibRaw) return sibRaw;
      }
    }
    if (blockEl && blockEl.closest) {
      var section = blockEl.closest('.in-content');
      if (section) {
        var titleEl = section.querySelector('.inContent-title, .inContent-title0, .newTitle');
        var raw = titleEl ? String(titleEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
        if (raw) return raw;
      }
    }
    return fallbackTitle || '友邦保险计划书分析面板';
  }

  function formatMultiTabLabel(rawTitle, index) {
    var t = String(rawTitle || '').replace(/\s+/g, ' ').trim();
    if (!t) return '利益演示表 #' + (index + 1);
    if (t.indexOf('合并利益演示') !== -1) return '合并利益演示';
    var cleaned = t.replace(/利益演示$/, '').trim();
    if (cleaned.length <= 16) return cleaned;
    if (cleaned.indexOf('万能型') !== -1) {
      var mUni = cleaned.match(/([^（(]+)[（(]万能型[）)]/);
      if (mUni) return mUni[1].replace(/^友邦/, '').slice(0, 10) + '（万能型）';
      return '万能险利益演示';
    }
    return cleaned.slice(0, 14) + '…';
  }

  function syncMultiTableTabs(lyysRoot, candidates) {
    if (!lyysRoot || typeof document === 'undefined') return;

    // Count how many candidates share each .in-content wrapper
    var inContentCounts = new Map();
    (candidates || []).forEach(function (c) {
      var ic = c.block && c.block.closest ? c.block.closest('.in-content') : null;
      if (ic) inContentCounts.set(ic, (inContentCounts.get(ic) || 0) + 1);
    });

    var sections = [];
    var seen = [];
    (candidates || []).forEach(function (c) {
      var ic = c.block && c.block.closest ? c.block.closest('.in-content') : null;
      var sec = (ic && inContentCounts.get(ic) === 1) ? ic : (c.block || (c.table && c.table.closest && c.table.closest('.mytable')) || c.table);
      if (sec && seen.indexOf(sec) === -1) {
        seen.push(sec);
        sections.push({
          el: sec,
          table: c.table,
          title: extractBlockTitle(c.block, '利益演示表 #' + (sections.length + 1), c.table)
        });
      }
    });

    var existingSwitcher = lyysRoot.querySelector('.ws-multi-table-switcher');
    if (sections.length < 2) {
      if (existingSwitcher && existingSwitcher.parentNode) {
        existingSwitcher.parentNode.removeChild(existingSwitcher);
      }
      lyysRoot.classList.remove('ws-multi-tabs-active');
      sections.forEach(function (s) {
        s.el.classList.remove('ws-table-section-hidden');
        sanitizeContainerInlineDisplays(s.el);
      });
      activeSuiteInstances.forEach(function (inst) {
        if (inst.state && inst.state.suiteEl) inst.state.suiteEl.classList.remove('ws-table-section-hidden');
        if (inst.state && inst.state.toolbarEl) inst.state.toolbarEl.classList.remove('ws-table-section-hidden');
      });
      return;
    }

    if (activeMultiTableIndex !== 'all' &&
        (!Number.isFinite(activeMultiTableIndex) || activeMultiTableIndex < 0 || activeMultiTableIndex >= sections.length)) {
      activeMultiTableIndex = 0;
    }

    isMutatingDom = true;
    try {
      lyysRoot.classList.add('ws-multi-tabs-active');
      if (!existingSwitcher) {
        existingSwitcher = createEl('div', { className: 'ws-multi-table-switcher' });
        lyysRoot.insertBefore(existingSwitcher, lyysRoot.firstChild);
      }
      existingSwitcher.innerHTML = '';

      function applyVisibility() {
        var visibleTables = new Set();
        sections.forEach(function (s, idx) {
          var show = activeMultiTableIndex === 'all' || activeMultiTableIndex === idx;
          s.el.classList.toggle('ws-table-section-hidden', !show);
          if (show) {
            if (s.table) visibleTables.add(s.table);
            sanitizeContainerInlineDisplays(s.el);
          }
        });
        activeSuiteInstances.forEach(function (inst) {
          if (!inst.state || !inst.state.tableEl) return;
          var showInst = activeMultiTableIndex === 'all' || visibleTables.has(inst.state.tableEl);
          if (inst.state.suiteEl) inst.state.suiteEl.classList.toggle('ws-table-section-hidden', !showInst);
          if (inst.state.toolbarEl) inst.state.toolbarEl.classList.toggle('ws-table-section-hidden', !showInst);
        });
        existingSwitcher.querySelectorAll('.ws-multi-tab-btn').forEach(function (btn) {
          var key = btn.dataset.tabKey;
          var isAct = key === String(activeMultiTableIndex);
          btn.classList.toggle('ws-active', isAct);
        });
        var refreshCharts = function () {
          activeSuiteInstances.forEach(function (inst) {
            if (!inst.state || !inst.state.tableEl) return;
            var sec = inst.state.tableEl.closest ? inst.state.tableEl.closest('.in-content') : null;
            if ((sec && sec.classList.contains('ws-table-section-hidden')) ||
                (inst.state.suiteEl && inst.state.suiteEl.classList.contains('ws-table-section-hidden'))) {
              return;
            }
            if (inst.state.chartInstance && typeof inst.state.chartInstance.resize === 'function') {
              inst.state.chartInstance.resize();
            }
            if (inst.state.tableEl.offsetWidth > 0) {
              updateStickyOffsets(inst.state.tableEl);
            }
          });
        };
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(refreshCharts);
        } else {
          refreshCharts();
        }
      }

      sections.forEach(function (s, idx) {
        var btn = createEl('button', {
          type: 'button',
          className: 'ws-multi-tab-btn' + (activeMultiTableIndex === idx ? ' ws-active' : ''),
          textContent: formatMultiTabLabel(s.title, idx)
        });
        btn.title = s.title;
        btn.dataset.tabKey = String(idx);
        btn.addEventListener('click', function () {
          activeMultiTableIndex = idx;
          applyVisibility();
        });
        existingSwitcher.appendChild(btn);
      });

      var allBtn = createEl('button', {
        type: 'button',
        className: 'ws-multi-tab-btn ws-multi-tab-all' + (activeMultiTableIndex === 'all' ? ' ws-active' : ''),
        textContent: '全部展开'
      });
      allBtn.dataset.tabKey = 'all';
      allBtn.addEventListener('click', function () {
        activeMultiTableIndex = 'all';
        applyVisibility();
      });
      existingSwitcher.appendChild(allBtn);

      applyVisibility();
    } finally {
      isMutatingDom = false;
    }
  }

  function createAnalyticsSuiteForTable(blockEl, tableEl, tableIndex, totalTables, settings) {
    var state = {
      tableEl: tableEl,
      blockEl: blockEl,
      signature: computeTableSignature(tableEl),
      customMapping: null,
      calcOptions: {
        premiumTiming: 'start',
        includeAnnuityFlow: true,
        realizationRate: 1.0
      },
      parsed: null,
      analysis: null,
      focusRowIndex: 0,
      chartMode: 'growth',
      chartOptions: {
        showDeathBenefit: false,
        showSimpleRate: true,
        focusPositiveIrr: true,
        focusRowIndex: 0,
        onFocusRowChange: function (rowIdx) {
          syncFocusRow(rowIdx, { fromChart: true });
        }
      },
      colView: 'all',
      rowFilter: { mode: 'all', ageMin: '', ageMax: '' },
      injectCols: Boolean(settings.injectTableIrrCols),
      chartInstance: null,
      suiteEl: null,
      toolbarEl: null,
      proAllowed: true
    };

    function recompute() {
      state.parsed = TableParser.parseTable(state.tableEl, state.customMapping);
      state.analysis = Finance.analyzeIllustration(state.parsed, state.calcOptions);
      if (state.focusRowIndex >= state.analysis.rows.length || state.focusRowIndex < 0) {
        state.focusRowIndex = state.analysis.defaultFocusRowIndex;
      }
      state.chartOptions.focusRowIndex = state.focusRowIndex;
    }

    recompute();
    state.focusRowIndex = state.analysis.defaultFocusRowIndex;
    state.chartOptions.focusRowIndex = state.focusRowIndex;

    isMutatingDom = true;
    try {
      annotateTableCells(state.tableEl);
    } finally {
      isMutatingDom = false;
    }

    function makeSvgIcon(kind) {
      var svgNS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '2');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');
      svg.setAttribute('class', 'ws-btn-icon');

      var paths = [];
      if (kind === 'excel') {
        paths = ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M8 13h8', 'M8 17h8', 'M10 9H8'];
      } else if (kind === 'jpg') {
        paths = ['M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', 'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z', 'M21 15l-5-5L5 21'];
      } else if (kind === 'copy') {
        paths = ['M9 9h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2z', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'];
      } else if (kind === 'settings') {
        paths = ['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6'];
      }
      paths.forEach(function (d) {
        var p = document.createElementNS(svgNS, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
      });
      return svg;
    }

    function makeIconBtn(cls, iconKind, label) {
      var btn = createEl('button', { type: 'button', className: cls });
      if (iconKind) btn.appendChild(makeSvgIcon(iconKind));
      btn.appendChild(document.createTextNode(label));
      return btn;
    }

    var meta = loadCachedMetadata();
    var fallbackTitle = meta.title || (totalTables > 1 ? '计划书利益演示表 #' + (tableIndex + 1) : '友邦保险计划书分析面板');
    var productTitle = extractBlockTitle(blockEl, fallbackTitle, tableEl);
    var ngLabel = state.analysis.nonGuaranteedLabel || '红利';

    var suite = createEl('section', { className: 'ws-analytics-suite' });
    state.suiteEl = suite;

    // Header
    var header = createEl('div', { className: 'ws-suite-header' });
    var modeBadge = createEl('span', {
      className: 'ws-suite-badge' + (state.analysis.hasDividend ? ' ws-hidden' : ''),
      textContent: state.analysis.hasDividend ? '' : '保证利益演示'
    });
    var titleGroup = createEl('div', { className: 'ws-suite-title-group' }, [
      createEl('div', { className: 'ws-suite-title-row' }, [
        createEl('span', { className: 'ws-suite-title', textContent: productTitle }),
        modeBadge
      ]),
      createEl('div', {
        className: 'ws-suite-subtitle',
        textContent: ''
      })
    ]);

    var actions = createEl('div', { className: 'ws-suite-actions' });
    var btnXlsx = makeIconBtn('ws-btn ws-btn-emerald', 'excel', '下载 Excel');
    var btnJpg = makeIconBtn('ws-btn', 'jpg', '导出 JPG');
    var btnCopy = makeIconBtn('ws-btn', 'copy', '复制摘要');
    var btnSettings = makeIconBtn('ws-btn ws-btn-primary', 'settings', '口径设置');
    var btnToggle = createEl('button', { type: 'button', className: 'ws-btn', textContent: '收起' });

    actions.appendChild(btnXlsx);
    actions.appendChild(btnJpg);
    actions.appendChild(btnCopy);
    actions.appendChild(btnSettings);
    actions.appendChild(btnToggle);

    header.appendChild(titleGroup);
    header.appendChild(actions);
    suite.appendChild(header);

    var body = createEl('div', { className: 'ws-suite-body' });
    body.appendChild(createPrivacyNoticeBar());
    if (typeof document === 'undefined' || !document.getElementById(STICKY_DISCLAIMER_ID)) {
      body.appendChild(createStudyDisclaimerBar());
    }

    // KPI Grid
    var kpiGrid = createEl('div', { className: 'ws-kpi-grid' });
    body.appendChild(kpiGrid);

    // Controls Strip
    var controlsStrip = createEl('div', { className: 'ws-controls-strip' });

    // Age Slider Box
    var ageBox = createEl('div', { className: 'ws-control-box' });
    var ageValSpan = createEl('span', { className: 'ws-control-val', textContent: '' });
    var ageTop = createEl('div', { className: 'ws-control-top' }, [
      createEl('span', { textContent: '目标测算节点（保单年度 / 年龄）' }),
      ageValSpan
    ]);
    var ageSlider = createEl('input', {
      type: 'range',
      className: 'ws-range-slider',
      min: '0',
      max: String(Math.max(0, state.analysis.rows.length - 1)),
      value: String(state.focusRowIndex)
    });
    var ageQuickPills = createEl('div', { className: 'ws-pills-row' });
    ageBox.appendChild(ageTop);
    ageBox.appendChild(ageSlider);
    ageBox.appendChild(ageQuickPills);
    controlsStrip.appendChild(ageBox);

    // Realization Slider Box (shown if hasDividend)
    var simBox = createEl('div', { className: 'ws-control-box' });
    var simValSpan = createEl('span', { className: 'ws-control-val ws-val-amber', textContent: '100%（按演示' + ngLabel + '）' });
    var simTop = createEl('div', { className: 'ws-control-top' }, [
      createEl('span', { textContent: ngLabel + '实现率模拟（非保证部分按比例参考）' }),
      simValSpan
    ]);
    var simSlider = createEl('input', {
      type: 'range',
      className: 'ws-range-slider',
      min: '0',
      max: '120',
      step: '5',
      value: '100'
    });
    var simQuickPills = createEl('div', { className: 'ws-pills-row' });
    [100, 80, 60, 50, 0].forEach(function (pct) {
      var pBtn = createEl('button', {
        type: 'button',
        className: 'ws-chip-btn' + (pct === 100 ? ' ws-chip-active' : ''),
        textContent: pct + '%'
      });
      pBtn.addEventListener('click', function () {
        simSlider.value = String(pct);
        state.calcOptions.realizationRate = pct / 100;
        updateSimulationPills();
        recompute();
        refreshAllUI();
    var hostSection = blockEl && blockEl.closest ? blockEl.closest('.in-content') : null;
    sanitizeContainerInlineDisplays(hostSection || blockEl);
      });
      simQuickPills.appendChild(pBtn);
    });

    function updateSimulationPills() {
      var curPct = Math.round(state.calcOptions.realizationRate * 100);
      simValSpan.textContent = curPct + '%' + (curPct === 100 ? ('（按演示' + ngLabel + '）') : (curPct === 0 ? '（纯保证）' : '（模拟折算）'));
      if (state.analysis.hasDividend) {
        if (curPct === 100) {
          modeBadge.textContent = '';
          modeBadge.classList.add('ws-hidden');
        } else {
          modeBadge.textContent = curPct === 0 ? '模拟口径：纯保证 (0%)' : '模拟实现率：' + curPct + '%';
          modeBadge.classList.remove('ws-hidden');
        }
      }
      simQuickPills.querySelectorAll('.ws-chip-btn').forEach(function (b) {
        b.classList.toggle('ws-chip-active', b.textContent === curPct + '%');
      });
    }

    simSlider.addEventListener('input', function () {
      state.calcOptions.realizationRate = Number(simSlider.value) / 100;
      updateSimulationPills();
      recompute();
      refreshAllUI();
    var hostSection = blockEl && blockEl.closest ? blockEl.closest('.in-content') : null;
    sanitizeContainerInlineDisplays(hostSection || blockEl);
    });

    simBox.appendChild(simTop);
    simBox.appendChild(simSlider);
    simBox.appendChild(simQuickPills);
    if (!state.analysis.hasDividend) {
      simBox.classList.add('ws-hidden');
    }
    controlsStrip.appendChild(simBox);
    body.appendChild(controlsStrip);

    // Chart Studio
    var chartStudio = createEl('div', { className: 'ws-chart-studio' });
    var chartToolbar = createEl('div', { className: 'ws-chart-toolbar' });
    var chartTabs = createEl('div', { className: 'ws-chart-tabs' });
    var chartModes = [
      { id: 'growth', label: '利益成长曲线' },
      { id: 'irr', label: 'IRR & 单利曲线' },
      { id: 'cashflow', label: '现金流分析' },
      { id: 'milestones', label: '关键节点对比' }
    ];
    chartModes.forEach(function (m) {
      var tBtn = createEl('button', {
        type: 'button',
        className: 'ws-chart-tab' + (m.id === state.chartMode ? ' ws-active' : ''),
        textContent: m.label
      });
      tBtn.dataset.mode = m.id;
      tBtn.addEventListener('click', function () {
        state.chartMode = m.id;
        chartTabs.querySelectorAll('.ws-chart-tab').forEach(function (b) {
          b.classList.toggle('ws-active', b.dataset.mode === m.id);
        });
        updateChartToggleVisibility();
        renderChart();
      });
      chartTabs.appendChild(tBtn);
    });

    var chartToggles = createEl('div', { className: 'ws-chart-toggles' });
    var cbDeath = createEl('input', { type: 'checkbox' });
    var lblDeath = createEl('label', {}, [cbDeath, '叠加身故保障']);
    cbDeath.addEventListener('change', function () {
      state.chartOptions.showDeathBenefit = cbDeath.checked;
      renderChart();
    });

    var cbSimple = createEl('input', { type: 'checkbox', checked: 'checked' });
    var lblSimple = createEl('label', {}, [cbSimple, '叠加折合单利']);
    cbSimple.addEventListener('change', function () {
      state.chartOptions.showSimpleRate = cbSimple.checked;
      renderChart();
    });

    var cbFocusPos = createEl('input', { type: 'checkbox', checked: 'checked' });
    var lblFocusPos = createEl('label', {}, [cbFocusPos, '聚焦正收益前后区间']);
    cbFocusPos.addEventListener('change', function () {
      state.chartOptions.focusPositiveIrr = cbFocusPos.checked;
      renderChart();
    });

    chartToggles.appendChild(lblDeath);
    chartToggles.appendChild(lblSimple);
    chartToggles.appendChild(lblFocusPos);

    function updateChartToggleVisibility() {
      lblDeath.classList.toggle('ws-hidden', state.chartMode !== 'growth');
      lblSimple.classList.toggle('ws-hidden', state.chartMode !== 'irr');
      lblFocusPos.classList.toggle('ws-hidden', state.chartMode !== 'irr');
    }
    updateChartToggleVisibility();

    chartToolbar.appendChild(chartTabs);
    chartToolbar.appendChild(chartToggles);
    chartStudio.appendChild(chartToolbar);

    var chartStage = createEl('div', { className: 'ws-chart-stage' });
    chartStudio.appendChild(chartStage);
    body.appendChild(chartStudio);
    suite.appendChild(body);

    // Mount suite above the block (inside #lyysTableId > .in-content or right before .mytable)
    var mytableEl = (tableEl.closest && tableEl.closest('.mytable')) || blockEl.querySelector('.mytable');
    isMutatingDom = true;
    try {
      if (mytableEl) {
        blockEl.insertBefore(suite, mytableEl);
      } else {
        blockEl.insertBefore(suite, blockEl.firstChild);
      }
    } finally {
      isMutatingDom = false;
    }

    // Create Chart Instance after mounting in DOM so dimensions are measurable
    state.chartInstance = new ChartEngine.ChartInstance(chartStage);

    // Build In-Place Table Toolbar
    var tableToolbar = createEl('div', { className: 'ws-table-toolbar' });
    state.toolbarEl = tableToolbar;

    var colTray = createEl('div', { className: 'ws-toolbar-tray' });
    var colGroup = createEl('div', { className: 'ws-toolbar-group' }, [
      createEl('span', { className: 'ws-toolbar-title', textContent: '列预设:' }),
      colTray
    ]);
    var colModes = [
      { id: 'all', label: '全部列' },
      { id: 'compact', label: '精简核心列' }
    ];
    if (state.analysis.hasDividend) {
      colModes.push(
        { id: 'dividend', label: '仅' + ngLabel + '演示' },
        { id: 'guaranteed', label: '仅保证利益' }
      );
    }
    colModes.forEach(function (cm) {
      var btn = createEl('button', {
        type: 'button',
        className: 'ws-chip-btn' + (cm.id === state.colView ? ' ws-chip-active' : ''),
        textContent: cm.label
      });
      btn.dataset.colmode = cm.id;
      btn.addEventListener('click', function () {
        state.colView = cm.id;
        colTray.querySelectorAll('.ws-chip-btn').forEach(function (b) {
          b.classList.toggle('ws-chip-active', b.dataset.colmode === cm.id);
        });
        applyTableColumnView(state.tableEl, state.parsed, state.colView);
      });
      colTray.appendChild(btn);
    });

    var rowTray = createEl('div', { className: 'ws-toolbar-tray' });
    var rowGroup = createEl('div', { className: 'ws-toolbar-group' }, [
      createEl('span', { className: 'ws-toolbar-title', textContent: '年度筛选:' }),
      rowTray
    ]);
    var rowModes = [
      { id: 'all', label: '全部年度' },
      { id: 'milestones', label: '关键节点' },
      { id: 'every5', label: '每5年' },
      { id: 'every10', label: '每10年' }
    ];
    rowModes.forEach(function (rm) {
      var btn = createEl('button', {
        type: 'button',
        className: 'ws-chip-btn' + (rm.id === state.rowFilter.mode ? ' ws-chip-active' : ''),
        textContent: rm.label
      });
      btn.dataset.rowmode = rm.id;
      btn.addEventListener('click', function () {
        state.rowFilter.mode = rm.id;
        rowTray.querySelectorAll('[data-rowmode]').forEach(function (b) {
          b.classList.toggle('ws-chip-active', b.dataset.rowmode === rm.id);
        });
        applyTableRowFilter(state.analysis, state.rowFilter);
      });
      rowTray.appendChild(btn);
    });

    var irrColToggleBtn = createEl('button', {
      type: 'button',
      className: 'ws-chip-btn' + (state.injectCols ? ' ws-chip-active' : ''),
      textContent: '表内显示 IRR / 单利列'
    });
    irrColToggleBtn.addEventListener('click', function () {
      state.injectCols = !state.injectCols;
      state.userToggledInjectCols = true;
      irrColToggleBtn.classList.toggle('ws-chip-active', state.injectCols);
      syncInjectedTableColumns(state.tableEl, state.parsed, state.analysis, state.injectCols);
      applyTableColumnView(state.tableEl, state.parsed, state.colView);
    });

    tableToolbar.appendChild(colGroup);
    tableToolbar.appendChild(rowGroup);
    tableToolbar.appendChild(irrColToggleBtn);

    if (mytableEl) {
      isMutatingDom = true;
      try {
        blockEl.insertBefore(tableToolbar, mytableEl);
      } finally {
        isMutatingDom = false;
      }
    }

    function syncFocusRow(rowIndex, syncOpts) {
      var rows = (state.analysis && state.analysis.rows) || [];
      if (!Number.isFinite(rowIndex) || rowIndex < 0 || rowIndex >= rows.length) return;
      state.focusRowIndex = rowIndex;
      state.chartOptions.focusRowIndex = rowIndex;
      if (ageSlider.value !== String(rowIndex)) ageSlider.value = String(rowIndex);
      refreshKPIsAndSlider();
      if (!(syncOpts && syncOpts.fromChart)) {
        if (state.chartInstance && typeof state.chartInstance.setFocusRowIndex === 'function') {
          state.chartInstance.setFocusRowIndex(rowIndex);
        } else {
          renderChart();
        }
      }
    }

    function buildAgeQuickPills() {
      ageQuickPills.innerHTML = '';
      var rows = state.analysis.rows;
      var targets = [];
      [10, 20, 30].forEach(function (y) {
        var idx = rows.findIndex(function (r) { return r.policyYear === y; });
        if (idx !== -1) targets.push({ idx: idx, label: y + '年' });
      });
      [60, 70, 80, 90].forEach(function (age) {
        var idx = rows.findIndex(function (r) { return r.age === age; });
        if (idx !== -1) targets.push({ idx: idx, label: age + '岁' });
      });
      if (rows.length > 0) {
        targets.push({ idx: rows.length - 1, label: '满期(' + rows[rows.length - 1].age + '岁)' });
      }

      // Deduplicate by idx
      var seen = {};
      targets.forEach(function (t) {
        if (seen[t.idx]) return;
        seen[t.idx] = true;
        var btn = createEl('button', {
          type: 'button',
          className: 'ws-chip-btn' + (t.idx === state.focusRowIndex ? ' ws-chip-active' : ''),
          textContent: t.label
        });
        btn.dataset.idx = String(t.idx);
        btn.addEventListener('click', function () {
          syncFocusRow(t.idx);
        });
        ageQuickPills.appendChild(btn);
      });
    }

    function refreshKPIsAndSlider() {
      var analysis = state.analysis;
      var s = analysis.summary;
      var rows = analysis.rows;
      var curRow = rows[state.focusRowIndex] || rows[rows.length - 1];
      if (!curRow) return;

      var latestMeta = loadCachedMetadata();
      var subtitleEl = header.querySelector('.ws-suite-subtitle');
      var parts = [];
      if (latestMeta.insured && latestMeta.insured.name) {
        parts.push('被保人：' + latestMeta.insured.name + ' (' + (latestMeta.insured.age || (s.startAge + '岁')) + ')');
      } else if (s.startAge !== null) {
        parts.push('起保年龄：' + s.startAge + '岁');
      }
      parts.push('演示周期：' + s.maxPolicyYear + ' 年（至 ' + s.endAge + '岁）');
      parts.push('类型：' + (analysis.hasAnnuity ? '年金/领取型' : '终身储蓄/分红型'));
      subtitleEl.textContent = parts.join('  ·  ');

      ageValSpan.textContent = '第 ' + curRow.policyYear + ' 保单年度（' + (curRow.age !== null ? curRow.age + ' 岁' : '—') + '）';
      var nextMax = String(Math.max(0, rows.length - 1));
      var nextVal = String(state.focusRowIndex);
      if (ageSlider.max !== nextMax) ageSlider.max = nextMax;
      if (ageSlider.value !== nextVal) ageSlider.value = nextVal;
      ageQuickPills.querySelectorAll('.ws-chip-btn').forEach(function (b) {
        b.classList.toggle('ws-chip-active', Number(b.dataset.idx) === state.focusRowIndex);
      });

      kpiGrid.innerHTML = '';
      kpiGrid.classList.toggle('ws-kpi-grid-no-div', !analysis.hasDividend);

      // Card 1: Dividend / Total Benefit > Cumulative Premium Node (locates focus node & chart cursor, no table jump)
      var beG = findExceedPremiumNode(rows, 'guaranteed');
      var beD = analysis.hasDividend ? findExceedPremiumNode(rows, analysis.hasSimulated ? 'simulated' : 'dividend') : null;
      var activeBe = analysis.hasDividend ? beD : beG;

      var beValueRow = createEl('div', { className: 'ws-kpi-value-row' }, [
        createEl('span', {
          className: 'ws-kpi-value',
          textContent: activeBe ? ('第 ' + activeBe.policyYear + ' 年') : '演示期未超累计保费'
        })
      ]);
      if (activeBe && activeBe.age !== null) {
        beValueRow.appendChild(createEl('span', { className: 'ws-kpi-pill', textContent: activeBe.age + '岁' }));
      }
      if (activeBe) {
        beValueRow.appendChild(createEl('span', { className: 'ws-kpi-jump-hint', textContent: '点击定位' }));
      }

      var beSubEl;
      if (analysis.hasDividend && beG) {
        beSubEl = createEl('div', {
          className: 'ws-kpi-sub ws-kpi-sub-clickable',
          role: 'button',
          tabindex: '0',
          title: '点击定位测算节点与图表游标至保证利益超保费年度（第 ' + beG.policyYear + ' 年）',
          textContent: '保证利益＞保费：第 ' + beG.policyYear + ' 年 / ' + beG.age + '岁'
        });
        beSubEl.dataset.wsBeTarget = 'guaranteed';
        beSubEl.addEventListener('click', function (e) {
          e.stopPropagation();
          syncFocusRow(beG.rowIndex);
        });
        beSubEl.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            syncFocusRow(beG.rowIndex);
          }
        });
      } else {
        var beSubText = analysis.hasDividend
          ? '保证利益＞保费：演示期未超累计保费'
          : (beG ? ('届时总利益 ' + Settings.formatCurrency(beG.totalLiving, 0) + ' 元') : '累计总利益暂低于累计保费');
        beSubEl = createEl('div', { className: 'ws-kpi-sub', textContent: beSubText });
      }

      var beCard = createEl('div', {
        className: 'ws-kpi-card ws-kpi-breakeven-subtle' + (activeBe ? ' ws-kpi-clickable' : '')
      }, [
        createEl('div', { className: 'ws-kpi-label', textContent: analysis.hasDividend ? (ngLabel + '利益＞累计保费节点') : '总利益＞累计保费节点' }),
        beValueRow,
        beSubEl
      ]);
      if (activeBe) {
        beCard.setAttribute('role', 'button');
        beCard.setAttribute('tabindex', '0');
        beCard.title = '点击定位测算节点与图表游标至第 ' + activeBe.policyYear + ' 保单年度';
        beCard.addEventListener('click', function () {
          syncFocusRow(activeBe.rowIndex);
        });
        beCard.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            syncFocusRow(activeBe.rowIndex);
          }
        });
      }
      kpiGrid.appendChild(beCard);

      // Card 2: Dividend / Primary IRR
      if (analysis.hasDividend && curRow.dividend) {
        var activeDiv = analysis.hasSimulated && curRow.simulated ? curRow.simulated : curRow.dividend;
        var simSuffix = analysis.hasSimulated ? ' (按' + Math.round(state.calcOptions.realizationRate * 100) + '%实现率)' : '';
        kpiGrid.appendChild(createEl('div', { className: 'ws-kpi-card ws-kpi-accent' }, [
          createEl('div', { className: 'ws-kpi-label', textContent: curRow.age + '岁 · ' + ngLabel + ' IRR' + simSuffix }),
          createEl('div', { className: 'ws-kpi-value', textContent: formatNonNegativePercent(activeDiv.irr) }),
          createEl('div', {
            className: 'ws-kpi-sub',
            textContent: '折合单利 ' + formatNonNegativePercent(activeDiv.simpleRate) + ' · 回报 ' + Settings.formatMultiple(activeDiv.multiple)
          })
        ]));
      }

      // Card 3: Guaranteed IRR
      kpiGrid.appendChild(createEl('div', { className: 'ws-kpi-card ws-kpi-amber' }, [
        createEl('div', { className: 'ws-kpi-label', textContent: curRow.age + '岁 · 保证利益 IRR' }),
        createEl('div', { className: 'ws-kpi-value', textContent: formatNonNegativePercent(curRow.guaranteed.irr) }),
        createEl('div', {
          className: 'ws-kpi-sub',
          textContent: '折合单利 ' + formatNonNegativePercent(curRow.guaranteed.simpleRate) + ' · 回报 ' + Settings.formatMultiple(curRow.guaranteed.multiple)
        })
      ]));

      // Card 4 (Wide): Cumulative Premium vs Total Living Benefit & Total Policy Benefit (incl. Death Benefit)
      var activeScen = analysis.hasDividend && curRow.dividend
        ? (analysis.hasSimulated && curRow.simulated ? curRow.simulated : curRow.dividend)
        : curRow.guaranteed;
      var curCumPrem = (activeScen && Number.isFinite(activeScen.cumulativePremium)) ? activeScen.cumulativePremium : (curRow.cumulativePremium || 0);
      var mainLiving = activeScen.totalLiving || 0;
      var mainPolicyTotal = (activeScen.deathBenefit || 0) + (activeScen.cumulativeAnnuity || 0);
      var livingDiff = mainLiving - curCumPrem;
      var policyDiff = mainPolicyTotal - curCumPrem;
      var livingMult = curCumPrem > 0 ? (mainLiving / curCumPrem) : null;
      var policyMult = curCumPrem > 0 ? (mainPolicyTotal / curCumPrem) : null;

      var compareFooter = analysis.hasDividend && curRow.guaranteed
        ? ('保证生存 ' + Settings.formatCurrency(curRow.guaranteed.totalLiving, 0) + ' 元（' +
            Settings.formatMultiple(curRow.guaranteed.multiple) + '）· 保证含身故 ' +
            Settings.formatCurrency((curRow.guaranteed.deathBenefit || 0) + (curRow.guaranteed.cumulativeAnnuity || 0), 0) + ' 元')
        : ('总交保费 ' + Settings.formatCurrency(s.totalPremium, 0) + ' 元 · ' + (s.paymentYears || '—') + ' 年交');

      kpiGrid.appendChild(createEl('div', { className: 'ws-kpi-card ws-kpi-card-wide ws-kpi-compare-featured' }, [
        createEl('div', {
          className: 'ws-kpi-label',
          textContent: curRow.age + '岁 · 保费与总利益对比（已交保费 ' + Settings.formatCurrency(curCumPrem, 0) + ' 元 / ' + (s.paymentYears || '—') + '年交）'
        }),
        createEl('div', { className: 'ws-kpi-compare-list' }, [
          createEl('div', { className: 'ws-kpi-compare-row' }, [
            createEl('span', { className: 'ws-kpi-compare-name', textContent: analysis.hasDividend ? (ngLabel + '生存总利益') : '生存总利益' }),
            createEl('span', { className: 'ws-kpi-compare-val', textContent: Settings.formatCurrency(mainLiving, 0) + ' 元' }),
            createEl('span', {
              className: 'ws-kpi-mult-pill',
              textContent: '总收益 ' + Settings.formatMultiple(livingMult)
            }),
            createEl('span', {
              className: 'ws-kpi-diff-pill ' + (livingDiff >= 0 ? 'ws-diff-pos' : 'ws-diff-neg'),
              textContent: '较保费 ' + formatSignedCurrencyDiff(livingDiff)
            })
          ]),
          createEl('div', { className: 'ws-kpi-compare-row' }, [
            createEl('span', { className: 'ws-kpi-compare-name', textContent: '保单总利益（含身故）' }),
            createEl('span', { className: 'ws-kpi-compare-val', textContent: Settings.formatCurrency(mainPolicyTotal, 0) + ' 元' }),
            createEl('span', {
              className: 'ws-kpi-mult-pill',
              textContent: '总收益 ' + Settings.formatMultiple(policyMult)
            }),
            createEl('span', {
              className: 'ws-kpi-diff-pill ' + (policyDiff >= 0 ? 'ws-diff-pos' : 'ws-diff-neg'),
              textContent: '较保费 ' + formatSignedCurrencyDiff(policyDiff)
            })
          ])
        ]),
        createEl('div', { className: 'ws-kpi-sub', textContent: compareFooter })
      ]));
    }

    function renderChart() {
      if (state.chartInstance) {
        state.chartInstance.setData(state.analysis, state.chartMode, state.chartOptions);
      }
    }

    function refreshAllUI() {
      buildAgeQuickPills();
      refreshKPIsAndSlider();
      renderChart();
      syncInjectedTableColumns(state.tableEl, state.parsed, state.analysis, state.injectCols);
      applyTableColumnView(state.tableEl, state.parsed, state.colView);
      applyTableRowFilter(state.analysis, state.rowFilter);
    }

    function onAgeSliderChange() {
      syncFocusRow(Number(ageSlider.value));
    }
    ageSlider.addEventListener('input', onAgeSliderChange);
    ageSlider.addEventListener('change', onAgeSliderChange);

    // Prevent host page swipe/drag listeners from swallowing range slider drags
    [ageSlider, simSlider].forEach(function (sl) {
      ['mousedown', 'touchstart', 'pointerdown'].forEach(function (evtName) {
        sl.addEventListener(evtName, function (e) {
          e.stopPropagation();
        });
      });
    });

    btnToggle.addEventListener('click', function () {
      var collapsed = suite.classList.toggle('ws-suite-collapsed');
      btnToggle.textContent = collapsed ? '展开分析面板' : '收起';
      if (!collapsed) renderChart();
    });

    btnXlsx.addEventListener('click', function () {
      try {
        var latestMeta = loadCachedMetadata();
        var bytes = Exporter.buildXLSX(state.parsed, state.analysis, latestMeta);
        var blob = new Blob([bytes], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
        var fname = Exporter.buildSafeFilename(latestMeta, state.parsed, 'xlsx');
        Exporter.downloadBlob(blob, fname);
        Settings.showToast('已生成并下载 Excel：' + fname, 'success');
      } catch (err) {
        Settings.showToast('导出 Excel 失败：' + err.message, 'warn');
      }
    });

    btnJpg.addEventListener('click', function () {
      if (!state.chartInstance) return;
      var latestMeta = loadCachedMetadata();
      var fname = Exporter.buildSafeFilename(latestMeta, state.parsed, 'jpg');
      var modeNames = {
        growth: '利益成长演示曲线',
        irr: 'IRR 与折合单利走势图',
        cashflow: '保费与现金流分布图',
        milestones: '关键里程碑收益对比图'
      };
      var sub = (latestMeta.insured && latestMeta.insured.name ? latestMeta.insured.name + ' · ' : '') +
        (modeNames[state.chartMode] || '') + ' · 累计保费 ' + Settings.formatCurrency(state.analysis.summary.totalPremium, 0) + ' 元';
      state.chartInstance.exportJPG(fname, latestMeta.title || '友邦保险计划书利益分析图', sub);
      Settings.showToast('已导出高清图表 JPG', 'success');
    });

    btnCopy.addEventListener('click', function () {
      var latestMeta = loadCachedMetadata();
      var txt = Exporter.buildTextSummary(state.parsed, state.analysis, latestMeta, state.focusRowIndex);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () {
          Settings.showToast('已复制客户测算摘要，可直接粘贴至微信', 'success');
        }).catch(function () {
          Settings.showToast('剪贴板写入失败，请检查权限', 'warn');
        });
      }
    });

    btnSettings.addEventListener('click', function () {
      openMappingSettingsModal(state, function () {
        recompute();
        refreshAllUI();
    var hostSection = blockEl && blockEl.closest ? blockEl.closest('.in-content') : null;
    sanitizeContainerInlineDisplays(hostSection || blockEl);
        Settings.showToast('已按新口径完成重算', 'success');
      });
    });

    refreshAllUI();
    var hostSection = blockEl && blockEl.closest ? blockEl.closest('.in-content') : null;
    sanitizeContainerInlineDisplays(hostSection || blockEl);

    return {
      state: state,
      destroy: function () {
        isMutatingDom = true;
        try {
          if (state.chartInstance) state.chartInstance.destroy();
          if (state.suiteEl && state.suiteEl.parentNode) state.suiteEl.parentNode.removeChild(state.suiteEl);
          if (state.toolbarEl && state.toolbarEl.parentNode) state.toolbarEl.parentNode.removeChild(state.toolbarEl);
          cleanupStickyTableSync(state.tableEl);
          clearInjectedCols(state.tableEl);
          state.tableEl.querySelectorAll('.ws-row-hidden').forEach(function (el) { el.classList.remove('ws-row-hidden'); });
          state.tableEl.querySelectorAll('.ws-col-hidden').forEach(function (el) { el.classList.remove('ws-col-hidden'); });
        } finally {
          isMutatingDom = false;
        }
      },
      setInjectCols: function (flag) {
        state.injectCols = Boolean(flag);
        irrColToggleBtn.classList.toggle('ws-chip-active', state.injectCols);
        syncInjectedTableColumns(state.tableEl, state.parsed, state.analysis, state.injectCols);
        applyTableColumnView(state.tableEl, state.parsed, state.colView);
      }
    };
  }

  function destroyAllSuites() {
    hideFormulaPopover();
    activeSuiteInstances.forEach(function (inst) { inst.destroy(); });
    activeSuiteInstances = [];
    if (typeof document !== 'undefined') {
      document.querySelectorAll('.ws-multi-table-switcher').forEach(function (el) {
        if (el.parentNode) el.parentNode.removeChild(el);
      });
      document.querySelectorAll('.ws-multi-tabs-active').forEach(function (el) {
        el.classList.remove('ws-multi-tabs-active');
      });
      document.querySelectorAll('.ws-table-section-hidden').forEach(function (el) {
        el.classList.remove('ws-table-section-hidden');
      });
    }
  }

  function isDockAutoHideEnabled(settings) {
    return Boolean(settings && settings.enabled && settings.modernTheme);
  }

  function clearDockHideTimer() {
    if (dockHideTimer) {
      clearTimeout(dockHideTimer);
      dockHideTimer = null;
    }
  }

  function isNearPageBottom() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return true;
    var docEl = document.documentElement;
    var body = document.body;
    var scrollTop = (typeof window.scrollY === 'number' ? window.scrollY : 0) ||
      (docEl && docEl.scrollTop) ||
      (body && body.scrollTop) || 0;
    var viewportHeight = window.innerHeight || (docEl && docEl.clientHeight) || 0;
    var scrollHeight = Math.max(
      docEl ? (docEl.scrollHeight || 0) : 0,
      body ? (body.scrollHeight || 0) : 0
    );
    if (viewportHeight <= 0 || scrollHeight <= 0) return true;
    if (scrollHeight <= viewportHeight + DOCK_BOTTOM_THRESHOLD_PX) return true;
    return scrollTop + viewportHeight >= scrollHeight - DOCK_BOTTOM_THRESHOLD_PX;
  }

  function bindDockElementEvents(dock) {
    if (!dock || (dock.dataset && dock.dataset.wsDockBound === '1')) return;
    if (dock.dataset) dock.dataset.wsDockBound = '1';

    dock.addEventListener('mouseenter', function () {
      dockHovering = true;
      clearDockHideTimer();
      dock.classList.remove('ws-dock-hidden');
    });

    dock.addEventListener('mouseleave', function () {
      dockHovering = false;
      syncFloatingDockVisibility({ fromInteractionEnd: true });
    });

    dock.addEventListener('focusin', function () {
      dockFocused = true;
      clearDockHideTimer();
      dock.classList.remove('ws-dock-hidden');
    });

    dock.addEventListener('focusout', function (e) {
      if (e && e.relatedTarget && dock.contains(e.relatedTarget)) return;
      dockFocused = false;
      syncFloatingDockVisibility({ fromInteractionEnd: true });
    });
  }

  function syncFloatingDockVisibility(options) {
    if (typeof document === 'undefined') return;
    var dock = document.querySelector('.print_div');
    if (!dock) return;

    bindDockElementEvents(dock);

    if (!isDockAutoHideEnabled(currentSettingsRef)) {
      clearDockHideTimer();
      dock.classList.remove('ws-dock-hidden');
      return;
    }

    var isFocusedInside = dockFocused || (document.activeElement && dock.contains(document.activeElement));
    if (isNearPageBottom() || dockHovering || isFocusedInside) {
      clearDockHideTimer();
      dock.classList.remove('ws-dock-hidden');
      return;
    }

    if (options && (options.fromScroll || options.fromInteractionEnd)) {
      dock.classList.remove('ws-dock-hidden');
      clearDockHideTimer();
      dockHideTimer = setTimeout(function () {
        dockHideTimer = null;
        var currentDock = document.querySelector('.print_div');
        if (!currentDock) return;
        if (!isDockAutoHideEnabled(currentSettingsRef)) {
          currentDock.classList.remove('ws-dock-hidden');
          return;
        }
        var focusedNow = dockFocused || (document.activeElement && currentDock.contains(document.activeElement));
        if (isNearPageBottom() || dockHovering || focusedNow) {
          currentDock.classList.remove('ws-dock-hidden');
          return;
        }
        currentDock.classList.add('ws-dock-hidden');
      }, DOCK_HIDE_DELAY_MS);
      return;
    }

    if (!dockHideTimer) {
      dock.classList.add('ws-dock-hidden');
    }
  }

  function ensureDockListeners() {
    if (dockListenersBound || typeof window === 'undefined' || typeof document === 'undefined') return;
    dockListenersBound = true;

    var onScroll = function () {
      syncFloatingDockVisibility({ fromScroll: true });
    };
    var onResize = function () {
      syncFloatingDockVisibility();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onResize, { passive: true });
  }

  function findOverviewPremiumColIdx(headerCells) {
    if (!Array.isArray(headerCells) || headerCells.length === 0) return -1;
    for (var i = 0; i < headerCells.length; i++) {
      if (/首年.*保.*费|首期.*保.*费/.test(headerCells[i])) return i;
    }
    for (var j = 1; j < headerCells.length; j++) {
      if (/保费|保险费/.test(headerCells[j]) && !/交费期间|交费年期/.test(headerCells[j])) return j;
    }
    return headerCells.length >= 3 ? 2 : headerCells.length - 1;
  }

  function isSummaryOverviewRowText(firstText) {
    var t = String(firstText || '').trim();
    return /^(总计|合计|小计)/i.test(t) || /总计\s*[\(（]?年交[\)）]?/i.test(t);
  }

  function isMeaninglessContractRow(texts) {
    if (!Array.isArray(texts) || texts.length === 0) return false;
    var first = String(texts[0] || '').trim();
    if (first !== '主合同') return false;
    for (var i = 1; i < texts.length; i++) {
      if (String(texts[i] || '').trim()) return false;
    }
    return true;
  }

  function extractCustomerCardLines(cardEl) {
    if (!cardEl) return [];
    var lines = [];
    var seen = new Set();
    var leafBlocks = cardEl.querySelectorAll ? cardEl.querySelectorAll('p, dd, dt, h3, h4, .title, li') : [];
    if (leafBlocks && leafBlocks.length > 0) {
      Array.prototype.forEach.call(leafBlocks, function (el) {
        if (!el) return;
        // 跳过包含子 p/dd 的外层容器，避免重复
        if (el.querySelector && el.querySelector('p, dd')) return;
        var t = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (!t || seen.has(t)) return;
        seen.add(t);
        lines.push(t);
      });
    }
    if (lines.length === 0) {
      var rawLines = String(cardEl.textContent || '').split(/\r?\n/);
      rawLines.forEach(function (raw) {
        var t = String(raw || '').replace(/\s+/g, ' ').trim();
        if (!t || seen.has(t)) return;
        seen.add(t);
        lines.push(t);
      });
    }
    return lines;
  }

  function enhanceMultiCustomerDetail() {
    if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
    var custBox = document.getElementById('multipleCustomerDetailId');
    if (!custBox || typeof custBox.querySelectorAll !== 'function') return;
    if (custBox.dataset && custBox.dataset.wsCustomerEnhanced === '1' && custBox.querySelector('.ws-customer-cards-grid')) {
      return;
    }

    var sourceLists = Array.prototype.filter.call(
      custBox.children || [],
      function (ch) {
        return ch && (ch.tagName === 'UL' || ch.tagName === 'DL' || (ch.tagName === 'DIV' && (!ch.classList || (!ch.classList.contains('lit-title') && !ch.classList.contains('ws-customer-cards-grid')))));
      }
    );
    var rawCards = [];
    sourceLists.forEach(function (listEl) {
      if (listEl.tagName === 'UL') {
        Array.prototype.forEach.call(listEl.children || [], function (li) {
          if (li && li.tagName === 'LI') rawCards.push(li);
        });
      } else if (listEl.tagName === 'DL') {
        rawCards.push(listEl);
      } else {
        var subLis = listEl.querySelectorAll ? listEl.querySelectorAll('li, dl') : [];
        if (subLis && subLis.length > 0) {
          Array.prototype.forEach.call(subLis, function (item) { rawCards.push(item); });
        } else if (String(listEl.textContent || '').trim()) {
          rawCards.push(listEl);
        }
      }
    });

    if (rawCards.length === 0) return;

    var parsedCards = [];
    var relationValue = '';

    rawCards.forEach(function (cardEl) {
      var lines = extractCustomerCardLines(cardEl);
      if (lines.length === 0) return;
      var title = '';
      var bodyLines = [];
      lines.forEach(function (line, idx) {
        if (idx === 0 && /^(投保人|被保人|被保险人)$/.test(line)) {
          title = line;
          return;
        }
        var relMatch = line.match(/^与投保人关系\s*[:：]?\s*(.+)$/);
        if (relMatch) {
          relationValue = relMatch[1].trim();
          return;
        }
        bodyLines.push(line);
      });
      if (!title && bodyLines.length > 0) {
        title = bodyLines.shift();
      }
      if (title || bodyLines.length > 0) {
        parsedCards.push({ title: title, lines: bodyLines });
      }
    });

    if (parsedCards.length === 0) return;

    isMutatingDom = true;
    try {
      if (custBox.dataset) custBox.dataset.wsCustomerEnhanced = '1';
      sourceLists.forEach(function (listEl) {
        if (listEl && listEl.classList) listEl.classList.add('ws-plan-source-hidden');
      });
      var prevGrid = custBox.querySelector('.ws-customer-cards-grid');
      if (prevGrid && prevGrid.parentNode) prevGrid.parentNode.removeChild(prevGrid);

      var grid = createEl('div', { className: 'ws-customer-cards-grid' });
      parsedCards.forEach(function (card) {
        var block = createEl('div', { className: 'ws-customer-block' });
        if (card.title) {
          block.appendChild(createEl('div', {
            className: 'ws-customer-block-title',
            textContent: card.title
          }));
        }
        card.lines.forEach(function (ln) {
          block.appendChild(createEl('div', {
            className: 'ws-customer-block-line',
            textContent: ln
          }));
        });
        grid.appendChild(block);
      });

      if (relationValue) {
        var relBlock = createEl('div', { className: 'ws-customer-block ws-customer-relation-block' });
        relBlock.appendChild(createEl('div', {
          className: 'ws-customer-block-title',
          textContent: '与投保人关系'
        }));
        relBlock.appendChild(createEl('div', {
          className: 'ws-customer-relation-value',
          textContent: relationValue
        }));
        grid.appendChild(relBlock);
      }

      custBox.appendChild(grid);
    } finally {
      isMutatingDom = false;
    }
  }

  function enhanceMultiPlanOverview() {
    enhanceMultiCustomerDetail();
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    var containers = document.querySelectorAll('#nojtxId .mutipleContent');
    if (!containers || containers.length === 0) return;

    containers.forEach(function (container) {
      if (!container || typeof container.querySelectorAll !== 'function') return;
      var rawTables = Array.prototype.filter.call(
        container.querySelectorAll('table[id^="contractPlan_"]'),
        function (t) { return !t.classList || !t.classList.contains('ws-unified-plan-table'); }
      );
      if (rawTables.length === 0) return;

      var sigParts = [];
      rawTables.forEach(function (t) {
        var rCount = t.querySelectorAll ? t.querySelectorAll('tr').length : 0;
        sigParts.push((t.id || '') + ':' + rCount);
      });
      var sig = sigParts.join('|');
      if (container.dataset && container.dataset.wsUnifiedSig === sig && container.querySelector('.ws-unified-plan-table')) {
        return;
      }

      // 将紧邻 .mutipleContent 上方的「保险计划」.lit-title 移入卡片顶部，与「客户信息」模块保持一致
      var prevSib = container.previousElementSibling;
      if (prevSib && prevSib.classList && prevSib.classList.contains('lit-title') && /保险计划/.test(prevSib.textContent || '')) {
        container.insertBefore(prevSib, container.firstChild || null);
      }

      // 识别外部粉色产品标题条（>产品名）以及外部「全面保障首年首期保险费合计」提示
      var childNodes = Array.prototype.slice.call(container.children || []);
      var planBanners = [];
      var grandTotalEl = null;
      var grandTotalText = '';
      var grandTotalAmount = '';

      childNodes.forEach(function (ch) {
        if (!ch || ch.tagName === 'TABLE') return;
        if (ch.classList && (ch.classList.contains('lit-title') || ch.classList.contains('ws-unified-plan-table'))) return;
        var txt = String(ch.textContent || '').replace(/\s+/g, ' ').trim();
        if (!txt) return;
        if (/全面保障.*保险费合计|首年首期保险费合计/.test(txt)) {
          grandTotalEl = ch;
          grandTotalText = txt;
          var m = txt.match(/([0-9,]+\.?\d*\s*元?)\s*$/);
          if (m) grandTotalAmount = m[1].trim();
          return;
        }
        if (txt.indexOf('>') === 0) {
          planBanners.push({ el: ch, title: txt.replace(/^>\s*/, '').trim() });
        }
      });

      if (!grandTotalEl && container.nextElementSibling) {
        var nextTxt = String(container.nextElementSibling.textContent || '').replace(/\s+/g, ' ').trim();
        if (/全面保障.*保险费合计|首年首期保险费合计/.test(nextTxt)) {
          grandTotalEl = container.nextElementSibling;
          grandTotalText = nextTxt;
          var nextMatch = nextTxt.match(/([0-9,]+\.?\d*\s*元?)\s*$/);
          if (nextMatch) grandTotalAmount = nextMatch[1].trim();
        }
      }

      var headerCells = null;
      var planGroups = [];

      rawTables.forEach(function (tbl, planIdx) {
        var trs = Array.prototype.slice.call(tbl.querySelectorAll('tr'));
        if (trs.length === 0) return;
        var rows = [];
        trs.forEach(function (tr, rIdx) {
          var cells = Array.prototype.slice.call(tr.children || []);
          if (cells.length === 0) return;
          var texts = cells.map(function (c) { return String(c.textContent || '').replace(/\s+/g, ' ').trim(); });
          var isHdr = rIdx === 0 && (cells[0].tagName === 'TH' || /险种|产品|保额|保费|交费|保障|选择项目/.test(texts.join(' ')));
          if (isHdr) {
            if (!headerCells) headerCells = texts;
            return;
          }
          if (texts.every(function (t) { return !t; })) return;
          if (isMeaninglessContractRow(texts)) return;
          rows.push({ texts: texts });
        });
        if (rows.length > 0) {
          var bannerInfo = planBanners[planIdx] || null;
          planGroups.push({
            index: planIdx,
            bannerTitle: bannerInfo ? bannerInfo.title : '',
            rows: rows
          });
        }
      });

      if (planGroups.length === 0) return;

      var colCount = (headerCells && headerCells.length > 0) ? headerCells.length : (planGroups[0].rows[0].texts.length || 5);
      var premColIdx = findOverviewPremiumColIdx(headerCells);
      if (premColIdx < 0 && colCount >= 3) premColIdx = 2;

      isMutatingDom = true;
      try {
        if (container.dataset) container.dataset.wsUnifiedSig = sig;
        var prevUnified = container.querySelector('.ws-unified-plan-table');
        if (prevUnified && prevUnified.parentNode) {
          prevUnified.parentNode.removeChild(prevUnified);
        }

        rawTables.forEach(function (tbl) {
          if (tbl.classList) tbl.classList.add('ws-plan-source-hidden');
        });
        planBanners.forEach(function (b) {
          if (b.el && b.el.classList) b.el.classList.add('ws-plan-source-hidden');
        });
        if (grandTotalEl && grandTotalEl.classList) {
          grandTotalEl.classList.add('ws-plan-source-hidden');
        }

        var unified = createEl('table', { className: 'ws-unified-plan-table' });
        if (headerCells && headerCells.length > 0) {
          var thead = createEl('thead');
          var hdrTr = createEl('tr');
          headerCells.forEach(function (hTxt) {
            hdrTr.appendChild(createEl('th', { textContent: hTxt }));
          });
          thead.appendChild(hdrTr);
          unified.appendChild(thead);
        }

        var tbody = createEl('tbody');
        var hasAnyBanner = planGroups.some(function (g) { return !!g.bannerTitle; });

        planGroups.forEach(function (group, gIdx) {
          if (group.bannerTitle) {
            var grpTr = createEl('tr', {
              className: 'ws-plan-group-banner' + (gIdx > 0 ? ' ws-plan-group-start' : '')
            });
            var grpTd = createEl('td');
            grpTd.setAttribute('colspan', String(colCount));
            grpTd.appendChild(createEl('span', {
              className: 'ws-plan-group-tag',
              textContent: '计划 ' + (gIdx + 1)
            }));
            grpTd.appendChild(createEl('span', {
              className: 'ws-plan-group-title',
              textContent: group.bannerTitle
            }));
            grpTr.appendChild(grpTd);
            tbody.appendChild(grpTr);
          }

          group.rows.forEach(function (rowObj, rIdx) {
            var firstText = String(rowObj.texts[0] || '').trim();
            var isSummary = isSummaryOverviewRowText(firstText);
            var isMain = !isSummary && (rIdx === 0 || firstText.indexOf('>') === 0 || (firstText.indexOf('主险') !== -1 && firstText.indexOf('附加') === -1));
            var isRider = !isSummary && (!isMain || firstText.indexOf('附加') !== -1);
            if (!isSummary && rIdx === 0 && firstText.indexOf('附加') === -1) {
              isMain = true;
              isRider = false;
            }
            var rowCls = isSummary ? 'ws-plan-row-summary' : (isRider ? 'ws-plan-row-rider' : 'ws-plan-row-main');
            if (!hasAnyBanner && gIdx > 0 && rIdx === 0) rowCls += ' ws-plan-group-start';

            var tr = createEl('tr', { className: rowCls });
            if (isSummary) {
              var summaryVal = '';
              for (var sIdx = 1; sIdx < rowObj.texts.length; sIdx++) {
                if (rowObj.texts[sIdx]) {
                  summaryVal = rowObj.texts[sIdx];
                  break;
                }
              }
              for (var colIdx = 0; colIdx < colCount; colIdx++) {
                var sumTd = createEl('td');
                if (colIdx === 0) {
                  sumTd.appendChild(createEl('span', {
                    className: 'ws-plan-badge ws-plan-badge-summary',
                    textContent: '总计'
                  }));
                  sumTd.appendChild(createEl('span', {
                    className: 'ws-plan-name-text',
                    textContent: firstText
                  }));
                } else if (colIdx === premColIdx) {
                  sumTd.textContent = summaryVal;
                } else {
                  sumTd.textContent = '';
                }
                tr.appendChild(sumTd);
              }
            } else {
              rowObj.texts.forEach(function (cellTxt, cIdx) {
                var td = createEl('td');
                if (cIdx === 0) {
                  var cleanName = cellTxt.replace(/^>\s*/, '');
                  var badgeText = isRider ? '附加险' : ((!hasAnyBanner && planGroups.length > 1) ? ('计划' + (gIdx + 1) + ' 主险') : '主险');
                  td.appendChild(createEl('span', {
                    className: isRider ? 'ws-plan-badge ws-plan-badge-rider' : 'ws-plan-badge ws-plan-badge-main',
                    textContent: badgeText
                  }));
                  td.appendChild(createEl('span', {
                    className: 'ws-plan-name-text',
                    textContent: cleanName
                  }));
                } else {
                  td.textContent = cellTxt;
                }
                tr.appendChild(td);
              });
            }
            tbody.appendChild(tr);
          });
        });

        unified.appendChild(tbody);

        if (grandTotalText && grandTotalAmount) {
          var tfoot = createEl('tfoot');
          var gtTr = createEl('tr', { className: 'ws-plan-row-grand-total' });
          var gtLabel = grandTotalText.split(/[:：]/)[0].trim() || '全面保障首年首期保险费合计';
          for (var gCol = 0; gCol < colCount; gCol++) {
            var gtTd = createEl('td');
            if (gCol === 0) {
              gtTd.appendChild(createEl('span', {
                className: 'ws-plan-grand-total-label',
                textContent: gtLabel
              }));
            } else if (gCol === premColIdx) {
              gtTd.appendChild(createEl('span', {
                className: 'ws-plan-grand-total-amount',
                textContent: grandTotalAmount
              }));
            }
            gtTr.appendChild(gtTd);
          }
          tfoot.appendChild(gtTr);
          unified.appendChild(tfoot);
        }

        container.appendChild(unified);
      } finally {
        isMutatingDom = false;
      }
    });
  }

  function hideNativeRedundantChrome(lyysRoot) {
    var hasDoc = typeof document !== 'undefined' && typeof document.querySelectorAll === 'function';
    var hasRoot = Boolean(lyysRoot && typeof lyysRoot.querySelectorAll === 'function');
    if (!hasDoc && !hasRoot) return;
    if (hasRoot) {
      lyysRoot.querySelectorAll('.newTitle.title.martop15').forEach(function (el) {
        if (el && el.classList) el.classList.add('ws-native-title-hidden');
      });
    }
    var isMajorContainer = function (node) {
      if (!node) return true;
      var cls = String(node.className || '');
      var isDocNode = typeof document !== 'undefined' &&
        (node === document.body || node === document.documentElement);
      return isDocNode ||
        node.id === 'lyysTableId' || node.id === 'bzlybgId' || node.id === 'newContain' ||
        /\bin-content\b/.test(cls) || /mylycx_/.test(cls) || /\bcontent\b/.test(cls) || /\bpage1\b/.test(cls);
    };
    var ageSelector = 'input[placeholder*="精准利益"], input[placeholder*="连续输入年龄"], input[placeholder*="年龄段"]';
    var ageInputs = [];
    var seenInputs = typeof Set === 'function' ? new Set() : null;
    var collectAgeInputs = function (scope) {
      if (!scope || typeof scope.querySelectorAll !== 'function') return;
      scope.querySelectorAll(ageSelector).forEach(function (input) {
        if (!input) return;
        if (seenInputs) {
          if (seenInputs.has(input)) return;
          seenInputs.add(input);
        } else if (ageInputs.indexOf(input) !== -1) {
          return;
        }
        ageInputs.push(input);
      });
    };
    collectAgeInputs(lyysRoot);
    if (hasDoc) collectAgeInputs(document);
    ageInputs.forEach(function (inp) {
      if (!inp || (inp.closest && inp.closest('.ws-analytics-suite, .ws-table-toolbar'))) return;
      var cur = inp.parentElement;
      var targetRow = null;
      while (cur && !isMajorContainer(cur)) {
        targetRow = cur;
        var hasBtn = Boolean(cur.querySelector && cur.querySelector('button, a, input[type="button"]'));
        if (hasBtn) break;
        cur = cur.parentElement;
      }
      if (targetRow && !isMajorContainer(targetRow)) {
        if (targetRow.classList) targetRow.classList.add('ws-native-age-search-hidden');
        if (targetRow.style && typeof targetRow.style.setProperty === 'function') {
          targetRow.style.setProperty('display', 'none', 'important');
        }
      } else {
        if (inp.classList) inp.classList.add('ws-native-age-search-hidden');
        if (inp.style && typeof inp.style.setProperty === 'function') {
          inp.style.setProperty('display', 'none', 'important');
        }
        var sib = inp.nextElementSibling;
        while (sib) {
          var sibText = String(sib.textContent || sib.value || '').replace(/\s+/g, '');
          if (sibText === '查询' || sib.tagName === 'BUTTON' || sib.tagName === 'A' || sib.tagName === 'INPUT') {
            if (sib.classList) sib.classList.add('ws-native-age-search-hidden');
            if (sib.style && typeof sib.style.setProperty === 'function') {
              sib.style.setProperty('display', 'none', 'important');
            }
            if (sibText === '查询') break;
          }
          sib = sib.nextElementSibling;
        }
      }
    });
  }

  function autoExpandCollapsedBenefitSections(lyysRoot) {
    if (!lyysRoot || typeof lyysRoot.querySelectorAll !== 'function') return false;
    var sections = lyysRoot.querySelectorAll('.in-content');
    var triggered = false;
    sections.forEach(function (sec) {
      if (!sec || (sec.dataset && sec.dataset.wsAutoExpanded === '1')) return;
      var zkBtn = sec.querySelector('.zk');
      if (!zkBtn || typeof zkBtn.click !== 'function') return;
      if (zkBtn.style && zkBtn.style.display === 'none') return;
      var newTitle = sec.querySelector('.newTitle');
      var isCollapsedAttr = newTitle && typeof newTitle.getAttribute === 'function' && newTitle.getAttribute('incontent') === '-1';
      var hasPopulatedTable = Boolean(sec.querySelector('.mytable table tbody tr, .mytable table tr'));
      if (isCollapsedAttr || !hasPopulatedTable) {
        if (sec.dataset) sec.dataset.wsAutoExpanded = '1';
        triggered = true;
        setTimeout(function () {
          try { zkBtn.click(); } catch (e) {}
        }, 20);
      }
    });
    return triggered;
  }

  function collectBenefitTableCandidates(lyysRoot) {
    var rootNode = lyysRoot || (typeof document !== 'undefined' ? (document.getElementById('lyysTableId') || document.getElementById('bzlybgId') || document) : null);
    if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return [];
    var blocks = rootNode.querySelectorAll('[class*="mylycx_"]');
    var candidates = [];
    var seenTables = new Set();

    function pushCandidateTable(blk, tbl, multiInBlock) {
      if (!tbl || seenTables.has(tbl)) return;
      if (!computeTableSignature(tbl)) return;
      seenTables.add(tbl);
      var mt = tbl.closest ? tbl.closest('.mytable') : null;
      var blockNode = blk;
      if (multiInBlock) {
        blockNode = (mt && mt.parentElement && mt.parentElement !== blk) ? mt.parentElement : (mt || blk);
      } else if (!blockNode) {
        blockNode = (mt && mt.parentElement) || mt || tbl.parentElement;
      }
      candidates.push({ block: blockNode, table: tbl });
    }

    if (blocks.length > 0) {
      blocks.forEach(function (blk) {
        var mytables = blk.querySelectorAll('.mytable table');
        if (mytables.length > 0) {
          mytables.forEach(function (tbl) {
            pushCandidateTable(blk, tbl, mytables.length > 1);
          });
        } else {
          var directTables = blk.querySelectorAll('table');
          directTables.forEach(function (tbl) {
            pushCandidateTable(blk, tbl, directTables.length > 1);
          });
        }
      });
    }

    // Also collect any .mytable tables inside rootNode that sit outside [class*="mylycx_"]
    var fallbackTables = rootNode.querySelectorAll('.mytable table');
    fallbackTables.forEach(function (tbl) {
      pushCandidateTable(null, tbl, false);
    });

    return candidates;
  }

  function scanAndEnhance(settings, fromSettingsUpdate) {
    if (isMutatingDom) return;

    syncTopTabsActiveState();
    syncFloatingDockVisibility();

    // Capture proposal metadata whenever 首页 or 客户信息 tab renders
    if (document.getElementById('nojtxId') || document.getElementById('first_re_pad')) {
      var extracted = TableParser.extractProposalMetadata(document);
      if (extracted.title || extracted.insured || extracted.advisor) {
        saveCachedMetadata(extracted);
      }
    }

    if (!settings || !settings.enabled) {
      destroyAllSuites();
      removeStickyDisclaimerBar();
      return;
    }

    syncStickyDisclaimerVisibility(settings);

    if (!settings.tableAnalytics) {
      destroyAllSuites();
      return;
    }

    enhanceMultiPlanOverview();

    var lyysRoot = document.getElementById('lyysTableId') || document.getElementById('bzlybgId') || document;
    if (lyysRoot && (!lyysRoot.style || lyysRoot.style.display !== 'none')) {
      hideNativeRedundantChrome(lyysRoot);
      autoExpandCollapsedBenefitSections(lyysRoot);
    }
    var candidates = collectBenefitTableCandidates(lyysRoot);

    if (candidates.length === 0) {
      if (activeSuiteInstances.length > 0) destroyAllSuites();
      return;
    }

    maybeTriggerProposalCheckin();

    var gate = getProposalProGateState();

    // Check if existing instances still match current DOM tables & signatures & entitlement state
    var matchesExisting = activeSuiteInstances.length === candidates.length &&
      activeSuiteInstances.every(function (inst, idx) {
        return inst.state.tableEl === candidates[idx].table &&
          document.body.contains(inst.state.suiteEl) &&
          Boolean(inst.state.proAllowed) === Boolean(gate.allowed) &&
          inst.state.signature === computeTableSignature(candidates[idx].table);
      });

    if (matchesExisting) {
      syncMultiTableTabs(lyysRoot, candidates);
      if (!gate.allowed) return;
      activeSuiteInstances.forEach(function (inst) {
        if ((fromSettingsUpdate || !inst.state.userToggledInjectCols) &&
            inst.state.injectCols !== Boolean(settings.injectTableIrrCols)) {
          inst.state.userToggledInjectCols = false;
          inst.setInjectCols(Boolean(settings.injectTableIrrCols));
        }
        if (inst.state.tableEl && inst.state.tableEl.offsetWidth > 0) {
          updateStickyOffsets(inst.state.tableEl);
        }
      });
      return;
    }

    destroyAllSuites();
    candidates.forEach(function (c, idx) {
      var inst = gate.allowed
        ? createAnalyticsSuiteForTable(c.block, c.table, idx, candidates.length, settings)
        : createLockedSuiteForTable(c.block, c.table, gate);
      activeSuiteInstances.push(inst);
    });
    syncMultiTableTabs(lyysRoot, candidates);
  }

  function init(settings) {
    if (typeof document === 'undefined') return;
    ensureDockListeners();
    scanAndEnhance(settings);

    var debouncedScan = Settings.debounce(function () {
      scanAndEnhance(currentSettingsRef);
    }, 160);

    var acClient = getAccountClient();
    if (!sessionChangeBound && acClient && typeof acClient.onSessionChange === 'function') {
      sessionChangeBound = true;
      acClient.onSessionChange(function () {
        scanAndEnhance(currentSettingsRef);
      });
    }

    var container = document.body || document.getElementById('newContain');
    if (container && !mainObserver) {
      mainObserver = new MutationObserver(function (mutations) {
        if (isMutatingDom) return;
        var hasExternalMutation = !mutations || mutations.some(function (m) {
          var t = m.target;
          if (!t || typeof t.closest !== 'function') return true;
          return !t.closest('.ws-analytics-suite, .ws-table-toolbar, .ws-modal-overlay, .ws-proposal-sticky-disclaimer, .ws-multi-table-switcher, .ws-unified-plan-table');
        });
        if (hasExternalMutation) debouncedScan();
      });
      mainObserver.observe(container, { childList: true, subtree: true });
    }

    var tabList = document.querySelector('.tableSwitch > ul.cle');
    if (tabList && !tabObserver) {
      tabObserver = new MutationObserver(function () {
        syncTopTabsActiveState();
        syncStickyDisclaimerVisibility(currentSettingsRef);
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(function () {
            activeSuiteInstances.forEach(function (inst) {
              if (inst.state && inst.state.tableEl && inst.state.tableEl.offsetWidth > 0) {
                updateStickyOffsets(inst.state.tableEl);
              }
            });
          });
        }
        debouncedScan();
      });
      tabObserver.observe(tabList, { attributes: true, subtree: true, attributeFilter: ['style', 'class'] });
    }

    var multiTabBar = document.querySelector('.multipleTab');
    if (multiTabBar && !multiTabBar.dataset.wsMultiObs) {
      multiTabBar.dataset.wsMultiObs = '1';
      var multiObs = new MutationObserver(function () {
        activeMultiTableIndex = 0;
        syncTopTabsActiveState();
        syncStickyDisclaimerVisibility(currentSettingsRef);
        if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(function () {
            activeSuiteInstances.forEach(function (inst) {
              if (inst.state && inst.state.tableEl && inst.state.tableEl.offsetWidth > 0) {
                updateStickyOffsets(inst.state.tableEl);
              }
            });
          });
        }
        debouncedScan();
      });
      multiObs.observe(multiTabBar, { attributes: true, subtree: true, attributeFilter: ['class'] });
    }
  }

  function updateSettings(nextSettings) {
    currentSettingsRef = nextSettings;
    scanAndEnhance(nextSettings, true);
  }

  function resetDockControllerForTest() {
    clearDockHideTimer();
    dockHovering = false;
    dockFocused = false;
    dockListenersBound = false;
    currentSettingsRef = null;
    proposalCheckinInFlight = false;
    lastProposalCheckinDate = '';
    activeMultiTableIndex = 0;
  }

  var api = {
    init: function (settings) {
      currentSettingsRef = settings;
      init(settings);
    },
    updateSettings: updateSettings,
    destroyAllSuites: destroyAllSuites,
    _computeTableSignature: computeTableSignature,
    _formatNonNegativePercent: formatNonNegativePercent,
    _findExceedPremiumNode: findExceedPremiumNode,
    _formatSignedCurrencyDiff: formatSignedCurrencyDiff,
    _annotateTableCells: annotateTableCells,
    _updateStickyOffsets: updateStickyOffsets,
    _syncInjectedTableColumns: syncInjectedTableColumns,
    _applyTableColumnView: applyTableColumnView,
    _clearInjectedCols: clearInjectedCols,
    _syncFloatingDockVisibility: syncFloatingDockVisibility,
    _isNearPageBottom: isNearPageBottom,
    _resetDockControllerForTest: resetDockControllerForTest,
    _maybeTriggerProposalCheckin: maybeTriggerProposalCheckin,
    _collectBenefitTableCandidates: collectBenefitTableCandidates,
    _syncMultiTableTabs: syncMultiTableTabs,
    _extractBlockTitle: extractBlockTitle,
    _enhanceMultiPlanOverview: enhanceMultiPlanOverview,
    _syncTopTabsActiveState: syncTopTabsActiveState,
    _showFormulaPopover: showFormulaPopover,
    _hideFormulaPopover: hideFormulaPopover,
    _METRIC_FORMULA_INFO: METRIC_FORMULA_INFO
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.BenefitTableEnhancer = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
