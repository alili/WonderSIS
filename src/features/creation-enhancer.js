(function (root) {
  'use strict';

  var Settings = root && root.WonderSIS && root.WonderSIS.Settings
    ? root.WonderSIS.Settings
    : null;

  function safeClickElement(el) {
    if (!el) return;
    var tag = String(el.tagName || '').toUpperCase();
    var href = (typeof el.getAttribute === 'function' ? el.getAttribute('href') : '') || '';
    var isJsUrl = tag === 'A' && /^\s*javascript:/i.test(href);
    if (isJsUrl) {
      if (typeof el.dispatchEvent === 'function' && typeof MouseEvent === 'function') {
        var preventJsNav = function (ev) {
          if (ev && typeof ev.preventDefault === 'function') {
            ev.preventDefault();
          }
        };
        if (typeof el.addEventListener === 'function') {
          el.addEventListener('click', preventJsNav, false);
        }
        try {
          el.dispatchEvent(new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            view: typeof window !== 'undefined' ? window : undefined
          }));
        } finally {
          if (typeof el.removeEventListener === 'function') {
            el.removeEventListener('click', preventJsNav, false);
          }
        }
      }
      return;
    }
    if (typeof el.click === 'function') {
      el.click();
    }
  }

  var PRESETS_KEY = 'ws_customer_presets';
  var FAVORITES_KEY = 'ws_favorite_products';
  var QUICK_PROPOSAL_KEY = 'ws_poi_quick_proposal';
  var QUICK_PROPOSAL_TTL_MS = 15 * 60 * 1000;

  var BUILTIN_PRESETS = [
    {
      id: 'builtin_m30',
      label: '30岁男',
      builtin: true,
      relation: 0, // 本人
      tName: '王先生',
      tAge: 30,
      tGender: 'M',
      tJobName: '企业内勤人员(不从事危险工作)',
      tJobCode: 'AA1'
    },
    {
      id: 'builtin_f30',
      label: '30岁女',
      builtin: true,
      relation: 0,
      tName: '李女士',
      tAge: 30,
      tGender: 'F',
      tJobName: '企业内勤人员(不从事危险工作)',
      tJobCode: 'AA1'
    },
    {
      id: 'builtin_m60',
      label: '60岁男',
      builtin: true,
      relation: 0,
      tName: '陈先生',
      tAge: 60,
      tGender: 'M',
      tJobName: '企业内勤人员(不从事危险工作)',
      tJobCode: 'AA1'
    },
    {
      id: 'builtin_f60',
      label: '60岁女',
      builtin: true,
      relation: 0,
      tName: '赵女士',
      tAge: 60,
      tGender: 'F',
      tJobName: '企业内勤人员(不从事危险工作)',
      tJobCode: 'AA1'
    },
    {
      id: 'builtin_child0',
      label: '0岁男宝',
      builtin: true,
      relation: 3, // 子女
      tName: '张先生',
      tAge: 32,
      tGender: 'M',
      tJobName: '企业内勤人员(不从事危险工作)',
      tJobCode: 'AA1',
      bName: '张宝宝',
      bAge: 0,
      bGender: 'M',
      bJobName: '儿童',
      bJobCode: 'RE3'
    },
    {
      id: 'builtin_child0_f',
      label: '0岁女宝',
      builtin: true,
      relation: 3, // 子女
      tName: '林女士',
      tAge: 32,
      tGender: 'F',
      tJobName: '企业内勤人员(不从事危险工作)',
      tJobCode: 'AA1',
      bName: '林宝宝',
      bAge: 0,
      bGender: 'F',
      bJobName: '儿童',
      bJobCode: 'RE3'
    }
  ];

  function createEl(tag, attrs, children) {
    if (Settings && Settings.createEl) return Settings.createEl(tag, attrs, children);
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] === null || attrs[k] === undefined) return;
        if (k === 'className') el.className = attrs[k];
        else if (k === 'textContent') el.textContent = attrs[k];
        else el.setAttribute(k, attrs[k]);
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined) return;
        if (typeof child === 'string' || typeof child === 'number') {
          el.appendChild(document.createTextNode(String(child)));
        } else {
          el.appendChild(child);
        }
      });
    }
    return el;
  }

  function toast(msg, type) {
    if (Settings && Settings.showToast) Settings.showToast(msg, type);
  }

  function assignRawInputValue(el, val) {
    if (!el) return;
    try {
      if (typeof HTMLInputElement !== 'undefined' && HTMLInputElement.prototype) {
        var desc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        if (desc && typeof desc.set === 'function' && el instanceof HTMLInputElement) {
          desc.set.call(el, val);
          return;
        }
      }
    } catch (e) {}
    el.value = val;
  }

  function setInputValue(el, val) {
    if (!el) return;
    assignRawInputValue(el, val);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  function commitDobAndAge(dobInput, ageInput, iso, ageVal) {
    if (dobInput && iso !== undefined && iso !== null) {
      assignRawInputValue(dobInput, iso);
      if (typeof dobInput.dispatchEvent === 'function') {
        dobInput.dispatchEvent(new Event('input', { bubbles: true }));
        dobInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    if (ageInput && ageVal !== undefined && ageVal !== null) {
      assignRawInputValue(ageInput, String(ageVal));
      if (typeof ageInput.dispatchEvent === 'function') {
        ageInput.dispatchEvent(new Event('input', { bubbles: true }));
        ageInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    if (dobInput || ageInput) {
      setTimeout(function () {
        if (dobInput && iso !== undefined && iso !== null && dobInput.value !== iso) {
          assignRawInputValue(dobInput, iso);
          if (typeof dobInput.dispatchEvent === 'function') {
            dobInput.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        if (ageInput && ageVal !== undefined && ageVal !== null && ageInput.value !== String(ageVal)) {
          assignRawInputValue(ageInput, String(ageVal));
          if (typeof ageInput.dispatchEvent === 'function') {
            ageInput.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
      }, 0);
    }
  }

  function computeBirthDate(age) {
    var d = new Date();
    var numAge = Number(age || 0);
    if (numAge === 0) {
      var prev = new Date(d.getFullYear(), d.getMonth() - 1, Math.min(d.getDate(), 28));
      var py = prev.getFullYear();
      var pm = String(prev.getMonth() + 1).padStart(2, '0');
      var pd = String(prev.getDate()).padStart(2, '0');
      return py + '-' + pm + '-' + pd;
    }
    var safeDate = new Date(d.getFullYear() - numAge, d.getMonth(), d.getDate() - 7);
    var year = safeDate.getFullYear();
    var m = String(safeDate.getMonth() + 1).padStart(2, '0');
    var day = String(safeDate.getDate()).padStart(2, '0');
    return year + '-' + m + '-' + day;
  }

  function parseFlexibleBirthDate(raw) {
    var text = String(raw || '').trim();
    if (!text) return null;
    var m = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (!m) {
      m = text.match(/^(\d{4})(\d{2})(\d{2})$/);
    }
    if (!m) return null;
    var year = Number(m[1]);
    var month = Number(m[2]);
    var day = Number(m[3]);
    var now = new Date();
    var maxYear = now.getFullYear();
    if (year < 1900 || year > maxYear || month < 1 || month > 12 || day < 1) return null;
    var daysInMonth = new Date(year, month, 0).getDate();
    if (day > daysInMonth) return null;
    var candidate = new Date(year, month - 1, day);
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (candidate.getTime() > today.getTime()) return null;
    return {
      year: year,
      month: month,
      day: day,
      iso: String(year) + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0')
    };
  }

  function computeAgeFromBirthDate(year, month, day) {
    var now = new Date();
    var age = now.getFullYear() - year;
    var mDiff = (now.getMonth() + 1) - month;
    if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
      age -= 1;
    }
    return Math.max(0, age);
  }

  function syncMyProposalsFilterStates() {
    if (typeof document === 'undefined' || !document) return;
    var filterItems = document.querySelectorAll('ul.my_idea > li');
    filterItems.forEach(function (li) {
      var dateStart = li.querySelector('#test3, .myRecommendationSearch_test3');
      if (dateStart || li.classList.contains('ws-date-range-field')) {
        var dateEnd = li.querySelector('#test4, .myRecommendationSearch_test4');
        var del1 = li.querySelector('span.my_idea_del_1');
        var del2 = li.querySelector('span.my_idea_del_2');
        if (del1) del1.classList.toggle('ws-has-value', Boolean(dateStart && dateStart.value));
        if (del2) del2.classList.toggle('ws-has-value', Boolean(dateEnd && dateEnd.value));
        return;
      }
      var inp = li.querySelector('input');
      if (!inp) return;
      var hasVal = Boolean(inp.value);
      li.classList.toggle('ws-has-value', hasVal);
      var delBtn = li.querySelector('span.my_idea_del');
      if (delBtn) delBtn.classList.toggle('ws-has-value', hasVal);
    });
  }

  function hasRowDataCells(tr) {
    if (!tr || tr.tagName !== 'TR') return false;
    if (tr.style && tr.style.display === 'none') return false;
    var kids = tr.children || [];
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] && kids[i].tagName === 'TD') return true;
    }
    return false;
  }

  function cleanStrayNullTextNodes(container) {
    if (!container || !container.childNodes) return;
    var nodes = Array.prototype.slice.call(container.childNodes);
    nodes.forEach(function (node) {
      if (node && node.nodeType === 3 && String(node.nodeValue || '').trim() === 'null') {
        if (typeof node.remove === 'function') node.remove();
        else if (container.removeChild) container.removeChild(node);
      }
    });
  }

  function parseDeletePropArgs(onclickStr) {
    if (!onclickStr || typeof onclickStr !== 'string') return null;
    var m = /deletemyprop\(\s*['"]([^'"]*)['"]\s*,\s*['"]([^'"]*)['"]\s*,\s*['"]([^'"]*)['"]\s*,\s*([^)]*)\)/.exec(onclickStr);
    if (!m) return null;
    var rawGroup = String(m[4] || '').trim().replace(/^['"]|['"]$/g, '');
    var groupId = (!rawGroup || rawGroup === 'null' || rawGroup === 'undefined')
      ? null
      : (/^\d+$/.test(rawGroup) ? Number(rawGroup) : rawGroup);
    return {
      propId: m[1],
      stepNum: m[2],
      page: m[3] || '1',
      groupId: groupId
    };
  }

  function findRowDeleteTrigger(tr) {
    if (!tr || !tr.querySelector) return null;
    var iconDel = tr.querySelector('.icon_del');
    if (iconDel) return iconDel;
    var btns = tr.querySelectorAll ? tr.querySelectorAll('button, .bg_black2') : [];
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i];
      if (!btn) continue;
      var onclick = btn.getAttribute ? (btn.getAttribute('onclick') || '') : '';
      var text = String(btn.textContent || '').trim();
      if (onclick.indexOf('deletemyprop') !== -1 || text === '删除') {
        return btn;
      }
    }
    return null;
  }

  function getRowSummaryLabel(tr, deleteArgs) {
    if (deleteArgs && deleteArgs.propId) {
      return '序号 ' + deleteArgs.propId;
    }
    if (!tr) return '建议书';
    var nameEl = tr.querySelector('.plan_name, .mypronameClass');
    var txt = String((nameEl && nameEl.textContent) || tr.textContent || '').replace(/\s+/g, ' ').trim();
    return txt.length > 24 ? txt.slice(0, 24) + '...' : (txt || '建议书');
  }

  function getBatchTargetRows(activeTable, activeKey) {
    if (!activeTable || activeKey === 'hot') return [];
    var tbody = activeTable.querySelector('tbody');
    if (!tbody) return [];
    var rows = Array.prototype.slice.call(tbody.children || []).filter(hasRowDataCells);
    var result = [];
    rows.forEach(function (tr) {
      var trigger = findRowDeleteTrigger(tr);
      if (!trigger) return;
      var control = null;
      var checked = false;
      if (activeKey === 'ed' || (tr.classList && tr.classList.contains('completed_tr'))) {
        var nativeCb = tr.querySelector('.flx input[type="checkbox"]') || tr.querySelector('input[type="checkbox"]');
        var isVisible = Boolean(nativeCb && !(nativeCb.style && nativeCb.style.display === 'none'));
        if (isVisible) {
          control = { kind: 'native-cb', el: nativeCb };
          checked = Boolean(nativeCb.checked);
        } else {
          var customCb = tr.querySelector('.ws-batch-cb');
          if (customCb) {
            control = { kind: 'custom-cb', el: customCb };
            checked = customCb.getAttribute('aria-checked') === 'true';
          }
        }
      } else {
        var rowCb = tr.querySelector('input.ws-batch-row-cb');
        if (rowCb) {
          control = { kind: 'row-cb', el: rowCb };
          checked = Boolean(rowCb.checked);
        }
      }
      if (!control) return;
      var onclickStr = trigger.getAttribute ? trigger.getAttribute('onclick') : '';
      var deleteArgs = parseDeletePropArgs(onclickStr);
      result.push({
        tr: tr,
        trigger: trigger,
        control: control,
        checked: checked,
        deleteArgs: deleteArgs,
        summary: getRowSummaryLabel(tr, deleteArgs)
      });
    });
    return result;
  }

  function syncBatchCheckboxes(activeTable, activeKey) {
    if (!activeTable || activeKey === 'hot') return;
    if (activeKey === 'ed') {
      var cards = activeTable.querySelectorAll('tbody.tbodyEd tr.completed_tr');
      cards.forEach(function (tr) {
        if (!findRowDeleteTrigger(tr)) return;
        var flx = tr.querySelector('.flx');
        if (!flx) return;
        var nativeCb = flx.querySelector('input[type="checkbox"]');
        var isHidden = Boolean(nativeCb && nativeCb.style && nativeCb.style.display === 'none');
        var existingCustom = flx.querySelector('.ws-batch-cb');
        var cbParent = (nativeCb && nativeCb.parentNode) || flx;
        if (isHidden) {
          if (!existingCustom) {
            var btn = createEl('button', {
              type: 'button',
              role: 'checkbox',
              'aria-checked': 'false',
              'aria-label': '勾选用于批量删除',
              title: '勾选用于批量删除',
              className: 'ws-batch-cb'
            });
            if (nativeCb && nativeCb.nextSibling && cbParent.insertBefore) {
              cbParent.insertBefore(btn, nativeCb.nextSibling);
            } else if (cbParent.firstChild && cbParent.insertBefore) {
              cbParent.insertBefore(btn, cbParent.firstChild);
            } else {
              cbParent.appendChild(btn);
            }
          }
        } else if (existingCustom) {
          if (typeof existingCustom.remove === 'function') existingCustom.remove();
          else if (existingCustom.parentNode && existingCustom.parentNode.removeChild) existingCustom.parentNode.removeChild(existingCustom);
          else if (flx.removeChild) flx.removeChild(existingCustom);
        }
      });
      return;
    }

    if (activeKey === 'ing' || activeKey === 'mine') {
      var headTr = activeTable.querySelector('thead tr');
      if (headTr && !headTr.querySelector('th.ws-batch-th')) {
        var th = createEl('th', { className: 'ws-batch-th' }, [
          createEl('input', {
            type: 'checkbox',
            className: 'ws-batch-head-cb',
            'aria-label': '全选本页'
          })
        ]);
        if (headTr.firstChild && headTr.insertBefore) {
          headTr.insertBefore(th, headTr.firstChild);
        } else {
          headTr.appendChild(th);
        }
      }

      var tbody = activeTable.querySelector('tbody');
      if (!tbody) return;
      var rows = Array.prototype.slice.call(tbody.children || []).filter(hasRowDataCells);
      rows.forEach(function (tr) {
        if (!findRowDeleteTrigger(tr)) return;
        if (!tr.querySelector('td.ws-batch-td')) {
          var td = createEl('td', { className: 'ws-batch-td' }, [
            createEl('input', {
              type: 'checkbox',
              className: 'ws-batch-row-cb',
              'aria-label': '选择此建议书'
            })
          ]);
          if (tr.firstChild && tr.insertBefore) {
            tr.insertBefore(td, tr.firstChild);
          } else {
            tr.appendChild(td);
          }
        }
      });
    }
  }

  function ensureBatchToolbar(tableWrap) {
    if (!tableWrap) return null;
    var bar = document.getElementById('wsProposalsBatchBar');
    if (bar) return bar;
    bar = createEl('div', { id: 'wsProposalsBatchBar', className: 'ws-proposals-batch-bar ws-hidden' }, [
      createEl('div', { className: 'ws-batch-bar-left' }, [
        createEl('label', { className: 'ws-batch-select-all-label' }, [
          createEl('input', { type: 'checkbox', id: 'wsProposalsSelectAll', className: 'ws-batch-select-all' }),
          createEl('span', { textContent: '全选本页' })
        ]),
        createEl('span', { id: 'wsProposalsBatchCount', className: 'ws-batch-count', textContent: '已选 0 项' })
      ]),
      createEl('div', { className: 'ws-batch-bar-right' }, [
        createEl('button', {
          type: 'button',
          id: 'wsProposalsBatchDeleteBtn',
          className: 'ws-batch-delete-btn',
          textContent: '批量删除',
          disabled: 'disabled'
        })
      ])
    ]);
    if (tableWrap.parentNode && tableWrap.parentNode.insertBefore) {
      tableWrap.parentNode.insertBefore(bar, tableWrap);
    }
    return bar;
  }

  function setBatchAllChecked(activeTable, activeKey, targetChecked) {
    var items = getBatchTargetRows(activeTable, activeKey);
    items.forEach(function (item) {
      var ctrl = item.control;
      if (ctrl.kind === 'native-cb') {
        if (Boolean(ctrl.el.checked) !== targetChecked) {
          if (typeof ctrl.el.click === 'function') ctrl.el.click();
          if (Boolean(ctrl.el.checked) !== targetChecked) {
            ctrl.el.checked = targetChecked;
          }
        }
      } else if (ctrl.kind === 'custom-cb') {
        ctrl.el.setAttribute('aria-checked', targetChecked ? 'true' : 'false');
        ctrl.el.classList.toggle('is-checked', targetChecked);
      } else if (ctrl.kind === 'row-cb') {
        ctrl.el.checked = targetChecked;
      }
    });
    syncMyProposalsState();
  }

  function runDomFallbackBatchDelete(selectedItems, tableWrap, delBtn) {
    var total = selectedItems.length;
    var removedCount = 0;
    selectedItems.forEach(function (item, idx) {
      if (delBtn) delBtn.textContent = '删除中 (' + (idx + 1) + '/' + total + ')...';
      if (item.tr && item.tr.parentNode) {
        if (typeof item.tr.remove === 'function') item.tr.remove();
        else item.tr.parentNode.removeChild(item.tr);
        removedCount++;
      }
    });
    if (tableWrap) delete tableWrap.dataset.wsBatchDeleting;
    syncMyProposalsState();
    toast('已删除 ' + removedCount + ' 项记录', 'success');
  }

  function executeBatchDelete(selectedItems, activeKey) {
    var tableWrap = document.querySelector('.my_idea_table');
    if (!selectedItems || selectedItems.length === 0) return;
    if (tableWrap && tableWrap.dataset.wsBatchDeleting === '1') return;

    var delBtn = document.getElementById('wsProposalsBatchDeleteBtn');
    if (tableWrap) tableWrap.dataset.wsBatchDeleting = '1';
    if (delBtn) {
      delBtn.disabled = true;
      delBtn.textContent = '删除中 (0/' + selectedItems.length + ')...';
    }

    var allHaveArgs = selectedItems.every(function (item) {
      return Boolean(item.deleteArgs && item.deleteArgs.propId);
    });

    if (!allHaveArgs || typeof CustomEvent !== 'function') {
      runDomFallbackBatchDelete(selectedItems, tableWrap, delBtn);
      return;
    }

    var requestId = 'ws_bd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    var ackReceived = false;
    var bridgeSupported = false;
    var rowByPropId = {};
    selectedItems.forEach(function (item) {
      if (item.deleteArgs && item.deleteArgs.propId) {
        rowByPropId[String(item.deleteArgs.propId)] = item.tr;
      }
    });

    function cleanup() {
      document.removeEventListener('ws-batch-delete-ack', onAck);
      document.removeEventListener('ws-batch-delete-progress', onProgress);
      document.removeEventListener('ws-batch-delete-done', onDone);
    }

    function parseDetail(ev) {
      try {
        return typeof ev.detail === 'string' ? JSON.parse(ev.detail) : ev.detail;
      } catch (e) {
        return null;
      }
    }

    function onAck(ev) {
      var data = parseDetail(ev);
      if (!data || data.requestId !== requestId) return;
      ackReceived = true;
      bridgeSupported = Boolean(data.supported);
    }

    function onProgress(ev) {
      var data = parseDetail(ev);
      if (!data || data.requestId !== requestId) return;
      if (delBtn) {
        delBtn.textContent = '删除中 (' + data.done + '/' + data.total + ')...';
      }
      if (data.ok && data.propId && rowByPropId[String(data.propId)]) {
        var tr = rowByPropId[String(data.propId)];
        if (tr && tr.classList) tr.classList.add('ws-row-deleting');
      }
    }

    function onDone(ev) {
      var data = parseDetail(ev);
      if (!data || data.requestId !== requestId) return;
      cleanup();
      if (tableWrap) delete tableWrap.dataset.wsBatchDeleting;
      var okCount = (data.successIds && data.successIds.length) || 0;
      var failCount = (data.failed && data.failed.length) || 0;
      if (failCount === 0) {
        toast('已成功删除 ' + okCount + ' 项记录', 'success');
      } else if (okCount > 0) {
        toast('成功删除 ' + okCount + ' 项，' + failCount + ' 项失败', 'warn');
      } else {
        var firstMsg = data.failed[0] && data.failed[0].message ? data.failed[0].message : '删除失败';
        toast(firstMsg, 'error');
      }
      syncMyProposalsState();
    }

    document.addEventListener('ws-batch-delete-ack', onAck);
    document.addEventListener('ws-batch-delete-progress', onProgress);
    document.addEventListener('ws-batch-delete-done', onDone);

    document.dispatchEvent(new CustomEvent('ws-batch-delete-req', {
      detail: JSON.stringify({
        requestId: requestId,
        activeKey: activeKey,
        items: selectedItems.map(function (item) { return item.deleteArgs; })
      })
    }));

    if (!ackReceived || !bridgeSupported) {
      cleanup();
      runDomFallbackBatchDelete(selectedItems, tableWrap, delBtn);
    }
  }

  function closeBatchDeleteConfirmModal() {
    var existing = document.getElementById('wsBatchDeleteConfirmModal');
    if (existing) {
      if (typeof existing.remove === 'function') existing.remove();
      else if (existing.parentNode) existing.parentNode.removeChild(existing);
    }
  }

  function openBatchDeleteConfirmModal(selectedItems, activeKey) {
    closeBatchDeleteConfirmModal();
    if (!selectedItems || selectedItems.length === 0) return;
    var noun = activeKey === 'mine' ? '个模板' : '份建议书';
    var previewList = selectedItems.slice(0, 3).map(function (item) { return item.summary; }).join('、');
    if (selectedItems.length > 3) previewList += ' 等';

    var modal = createEl('div', { id: 'wsBatchDeleteConfirmModal', className: 'ws-batch-modal-backdrop' }, [
      createEl('div', { className: 'ws-batch-modal', role: 'dialog', 'aria-modal': 'true' }, [
        createEl('h3', { className: 'ws-batch-modal-title', textContent: '确认批量删除' }),
        createEl('p', {
          className: 'ws-batch-modal-desc',
          textContent: '确定要删除选中的 ' + selectedItems.length + ' ' + noun + '吗？删除后将无法恢复。'
        }),
        createEl('p', { className: 'ws-batch-modal-preview', textContent: previewList }),
        createEl('div', { className: 'ws-batch-modal-actions' }, [
          createEl('button', {
            type: 'button',
            id: 'wsBatchDeleteCancelBtn',
            className: 'ws-batch-modal-cancel',
            textContent: '取消'
          }),
          createEl('button', {
            type: 'button',
            id: 'wsBatchDeleteConfirmBtn',
            className: 'ws-batch-modal-confirm',
            textContent: '确认删除 (' + selectedItems.length + ')'
          })
        ])
      ])
    ]);

    modal.addEventListener('click', function (e) {
      if (e && e.target === modal) closeBatchDeleteConfirmModal();
    });
    var cancelBtn = modal.querySelector('#wsBatchDeleteCancelBtn');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', closeBatchDeleteConfirmModal);
    }
    var confirmBtn = modal.querySelector('#wsBatchDeleteConfirmBtn');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', function () {
        closeBatchDeleteConfirmModal();
        executeBatchDelete(selectedItems, activeKey);
      });
    }
    if (document.body) {
      document.body.appendChild(modal);
    }
  }

  function stripLeadingChevronFromProductNames(tableWrap) {
    if (!tableWrap || typeof tableWrap.querySelectorAll !== 'function') return;
    var targets = tableWrap.querySelectorAll('.mypronameClass, .completed_tr .inner_table li:not(.t_header) .lisBox > span:first-child, .completed_tr .trFlexBoxMainFJ > span:first-child');
    targets.forEach(function (el) {
      if (!el || !el.childNodes) return;
      for (var i = 0; i < el.childNodes.length; i++) {
        var node = el.childNodes[i];
        if (!node) continue;
        if (node.nodeType === 3) {
          var raw = String(node.nodeValue || '');
          var cleaned = raw.replace(/^[\s\u00a0]*[>›»]+[\s\u00a0]*/, '');
          if (cleaned !== raw && raw.trim()) {
            node.nodeValue = cleaned;
            break;
          }
          if (raw.trim()) break;
        }
      }
    });
  }

  function enhanceCompletedProposalCards(tableWrap) {
    if (!tableWrap || !tableWrap.querySelectorAll) return;
    var cards = tableWrap.querySelectorAll('tbody.tbodyEd tr.completed_tr');
    cards.forEach(function (tr) {
      var flx = tr.querySelector('.flx');
      if (!flx || (flx.dataset && flx.dataset.wsCardHeaderEnhanced === '1')) return;

      var policyBox = tr.querySelector('.policy_box');
      var nativeCb = null;
      var customCb = null;
      var groupIcon = null;
      var delIcon = null;
      var timeSpans = [];
      var viewsSpans = [];
      var rightExtraSpans = [];

      var directChildren = Array.prototype.slice.call(flx.children || []);
      directChildren.forEach(function (child) {
        if (!child || !child.tagName) return;
        var tag = String(child.tagName).toUpperCase();
        var cls = child.classList;
        if (tag === 'INPUT' && child.type === 'checkbox') {
          nativeCb = child;
        } else if (cls && cls.contains('ws-batch-cb')) {
          customCb = child;
        } else if (cls && cls.contains('groupIcon')) {
          groupIcon = child;
        } else if (cls && cls.contains('icon_del')) {
          delIcon = child;
        } else if (tag === 'SPAN') {
          var spanText = String(child.textContent || '').replace(/\s+/g, ' ').trim();
          if (/^(生成时间|时间)\s*[：:]/.test(spanText)) {
            if (cls) cls.add('ws-card-time');
            timeSpans.push(child);
          } else if (/^点击量\s*[：:]/.test(spanText) || spanText.indexOf('点击量') !== -1) {
            if (cls) cls.add('ws-card-views');
            viewsSpans.push(child);
          } else {
            rightExtraSpans.push(child);
          }
        }
      });

      var planNameEl = null;
      var goodStartEl = null;
      var partySpans = [];
      var otherMetaSpans = [];
      var premiumSpans = [];

      if (policyBox) {
        var avatars = policyBox.querySelectorAll ? policyBox.querySelectorAll('img') : [];
        Array.prototype.slice.call(avatars || []).forEach(function (img) {
          if (img.classList) img.classList.add('ws-card-avatar-hidden');
        });

        planNameEl = policyBox.querySelector ? policyBox.querySelector('.plan_name') : null;
        goodStartEl = policyBox.querySelector ? policyBox.querySelector('.icon_goodStart') : null;

        var infoRoot = (policyBox.querySelector && policyBox.querySelector('.policy_info')) || policyBox;
        var infoSpans = infoRoot.querySelectorAll ? infoRoot.querySelectorAll('span') : [];
        Array.prototype.slice.call(infoSpans || []).forEach(function (sp) {
          if (!sp || sp === planNameEl || sp === goodStartEl) return;
          var txt = String(sp.textContent || '').replace(/\s+/g, ' ').trim();
          if (/^序号\s*[：:]/.test(txt)) {
            if (sp.classList) sp.classList.add('ws-card-serial-hidden');
            return;
          }
          if (!txt) return;
          if (sp.classList) sp.classList.add('ws-card-meta-item');
          if (/^(首年)?总保费\s*[：:]|保费\s*[：:]/.test(txt)) {
            if (sp.classList) sp.classList.add('ws-card-premium');
            premiumSpans.push(sp);
          } else if (/^(投保人|被保人)\s*[：:]/.test(txt)) {
            if (sp.classList) sp.classList.add('ws-card-party');
            partySpans.push(sp);
          } else {
            otherMetaSpans.push(sp);
          }
        });
      }

      var headerTop = createEl('div', { className: 'ws-card-header-top' });
      var headerLeft = createEl('div', { className: 'ws-card-header-left' });
      var headerRight = createEl('div', { className: 'ws-card-header-right' });

      if (nativeCb) headerLeft.appendChild(nativeCb);
      if (customCb) headerLeft.appendChild(customCb);
      if (groupIcon) headerLeft.appendChild(groupIcon);

      var hasPlanTitle = Boolean(planNameEl && String(planNameEl.textContent || '').trim());
      if (planNameEl) {
        if (planNameEl.classList) {
          planNameEl.classList.add('ws-card-plan-name');
          if (!hasPlanTitle) planNameEl.classList.add('ws-card-plan-name-empty');
        }
        if (hasPlanTitle && planNameEl.getAttribute && planNameEl.setAttribute && !planNameEl.getAttribute('title')) {
          planNameEl.setAttribute('title', String(planNameEl.textContent || '').replace(/\s+/g, ' ').trim());
        }
        headerLeft.appendChild(planNameEl);
      }
      if (goodStartEl) {
        if (goodStartEl.classList) goodStartEl.classList.add('ws-card-goodstart');
        headerLeft.appendChild(goodStartEl);
      }

      var allSummarySpans = partySpans.concat(otherMetaSpans, premiumSpans);
      if (allSummarySpans.length > 0) {
        if (!hasPlanTitle && flx.classList) {
          flx.classList.add('ws-card-header-no-title');
        }
        var inlineSummary = createEl('div', { className: 'ws-card-header-summary ws-card-header-summary-inline' });
        allSummarySpans.forEach(function (sp) { inlineSummary.appendChild(sp); });
        headerLeft.appendChild(inlineSummary);
      }

      var btnBox = tr.querySelector ? tr.querySelector('.btn_box') : null;
      timeSpans.forEach(function (sp) { headerRight.appendChild(sp); });
      viewsSpans.forEach(function (sp) { headerRight.appendChild(sp); });
      rightExtraSpans.forEach(function (sp) { headerRight.appendChild(sp); });
      if (btnBox) {
        if (btnBox.classList) btnBox.classList.add('ws-btn-box-inline');
        headerRight.appendChild(btnBox);
      }
      if (delIcon) headerRight.appendChild(delIcon);

      headerTop.appendChild(headerLeft);
      headerTop.appendChild(headerRight);
      flx.appendChild(headerTop);

      if (policyBox && policyBox.classList) {
        policyBox.classList.add('ws-policy-box-merged');
      }
      if (flx.classList) {
        flx.classList.add('ws-card-header-merged');
      }
      if (flx.dataset) {
        flx.dataset.wsCardHeaderEnhanced = '1';
      }
    });
  }

  function syncMyProposalsState() {
    if (typeof document === 'undefined' || !document) return;
    var tableWrap = document.querySelector('.my_idea_table');
    if (!tableWrap || tableWrap.dataset.wsProposalsSyncing === '1') return;
    tableWrap.dataset.wsProposalsSyncing = '1';

    try {
      var TAB_KEYS = ['ing', 'ed', 'hot', 'mine'];
      var TAB_LABELS = ['进行中', '已完成', '人气模板', '我的模板'];
      var tabItems = Array.prototype.slice.call(document.querySelectorAll('ul.my_idea_repla > li'));
      var tables = Array.prototype.slice.call(tableWrap.querySelectorAll('table'));

      // Remove stray text nodes like "null" foster-parented out of AIA's tbodyHot template literal
      cleanStrayNullTextNodes(tableWrap);
      tables.forEach(cleanStrayNullTextNodes);

      var hiddenTableCount = 0;
      var firstVisibleTableIdx = -1;
      tables.forEach(function (tbl, idx) {
        if (tbl.querySelector && tbl.querySelector('tbody.tbodyEd')) {
          tbl.classList.add('ws-completed-table');
        }
        if (tbl.style && tbl.style.display === 'none') {
          hiddenTableCount++;
        } else if (firstVisibleTableIdx === -1) {
          firstVisibleTableIdx = idx;
        }
      });

      var activeIdx = -1;
      if (tables.length > 0 && hiddenTableCount > 0 && firstVisibleTableIdx !== -1) {
        activeIdx = firstVisibleTableIdx;
      } else {
        for (var t = 0; t < tabItems.length; t++) {
          var li = tabItems[t];
          var bg = (li.style && (li.style.backgroundColor || li.style.background)) || '';
          var span = li.querySelector('span');
          var spanBorder = (span && span.style && span.style.borderBottom) || '';
          if (/#fff|255\s*,\s*255\s*,\s*255/i.test(bg) || /solid|2px/i.test(spanBorder)) {
            activeIdx = t;
            break;
          }
        }
      }
      if (activeIdx < 0) {
        activeIdx = firstVisibleTableIdx >= 0 ? firstVisibleTableIdx : 0;
      }

      tabItems.forEach(function (li, idx) {
        li.classList.toggle('ws-tab-active', idx === activeIdx);
      });

      var activeKey = TAB_KEYS[activeIdx] || 'ing';
      var activeLabel = TAB_LABELS[activeIdx] || '进行中';
      tableWrap.dataset.wsActiveTab = activeKey;

      var pager = document.getElementById('biuuu_city');
      if (pager && pager.parentElement) {
        pager.parentElement.classList.add('ws-pagination-wrap');
      }

      var anyTableHasRows = false;
      tables.forEach(function (tbl) {
        var tbody = tbl.querySelector('tbody');
        if (!tbody) return;
        var rows = Array.prototype.slice.call(tbody.children || []);
        if (rows.some(hasRowDataCells)) {
          anyTableHasRows = true;
        }
      });

      var activeTable = tables[activeIdx] || null;
      var activeTbody = activeTable ? activeTable.querySelector('tbody') : null;
      var activeRows = activeTbody ? Array.prototype.slice.call(activeTbody.children || []).filter(hasRowDataCells) : [];
      var rowCount = activeRows.length;

      enhanceCompletedProposalCards(tableWrap);
      stripLeadingChevronFromProductNames(tableWrap);
      syncBatchCheckboxes(activeTable, activeKey);
      var batchItems = getBatchTargetRows(activeTable, activeKey);
      var batchSelected = batchItems.filter(function (item) { return item.checked; });

      if (activeKey === 'ing' || activeKey === 'mine') {
        batchItems.forEach(function (item) {
          if (item.tr && item.tr.classList) {
            item.tr.classList.toggle('ws-row-selected', item.checked);
          }
        });
      }

      var selectedCount = 0;
      document.querySelectorAll('tbody.tbodyEd tr.completed_tr').forEach(function (tr) {
        var cb = tr.querySelector('.flx input[type="checkbox"]') || tr.querySelector('input[type="checkbox"]');
        var isVisible = Boolean(cb && !(cb.style && cb.style.display === 'none'));
        var isNativeChecked = Boolean(isVisible && cb.checked);
        var customCb = tr.querySelector('.ws-batch-cb');
        var isCustomChecked = Boolean(customCb && customCb.getAttribute('aria-checked') === 'true');
        tr.classList.toggle('ws-card-selected', isNativeChecked || isCustomChecked);
        if (isNativeChecked) selectedCount++;
      });

      var batchBar = ensureBatchToolbar(tableWrap);
      if (batchBar) {
        var showBatchBar = activeKey !== 'hot' && batchItems.length > 0;
        batchBar.classList.toggle('ws-hidden', !showBatchBar);
        var selectAllEl = batchBar.querySelector('#wsProposalsSelectAll');
        var headCbEl = activeTable ? activeTable.querySelector('input.ws-batch-head-cb') : null;
        var allChecked = batchItems.length > 0 && batchSelected.length === batchItems.length;
        var someChecked = batchSelected.length > 0 && batchSelected.length < batchItems.length;
        [selectAllEl, headCbEl].forEach(function (cb) {
          if (!cb) return;
          cb.checked = allChecked;
          cb.indeterminate = someChecked;
        });

        var countEl = batchBar.querySelector('#wsProposalsBatchCount');
        if (countEl) {
          countEl.textContent = batchSelected.length > 0
            ? ('已选 ' + batchSelected.length + ' / ' + batchItems.length + ' 项')
            : '已选 0 项';
        }
        var delBtn = batchBar.querySelector('#wsProposalsBatchDeleteBtn');
        if (delBtn && tableWrap.dataset.wsBatchDeleting !== '1') {
          delBtn.disabled = batchSelected.length === 0;
          delBtn.textContent = batchSelected.length > 0
            ? ('批量删除 (' + batchSelected.length + ')')
            : '批量删除';
        }
      }

      var badge = document.getElementById('wsProposalsStatusBadge');
      if (badge) {
        badge.classList.remove('ws-status-warn', 'ws-status-synced');
        if (activeKey === 'ed' && selectedCount > 0) {
          badge.textContent = '已勾选 ' + selectedCount + ' 份待合并';
          badge.classList.add('ws-status-warn');
        } else {
          badge.textContent = activeLabel + ' · 本页 ' + rowCount + ' 条';
        }
      }

      var pinDesk = document.querySelector('.pin_desk');
      if (pinDesk) {
        var mergeHint = document.getElementById('wsProposalsMergeHint');
        if (!mergeHint) {
          mergeHint = createEl('span', {
            id: 'wsProposalsMergeHint',
            className: 'ws-proposals-merge-hint'
          });
          var mergeBtn = pinDesk.querySelector('button.mergerProposal');
          if (mergeBtn && pinDesk.insertBefore) {
            pinDesk.insertBefore(mergeHint, mergeBtn);
          } else {
            pinDesk.appendChild(mergeHint);
          }
        }
        mergeHint.textContent = selectedCount > 0
          ? ('已勾选 ' + selectedCount + ' 份建议书，可直接合并导出')
          : '勾选已完成卡片左上角复选框即可合并建议书';
      }

      var hasPaginationContent = Boolean(pager && ((pager.children && pager.children.length > 0) || String(pager.textContent || '').trim()));
      if (anyTableHasRows || hasPaginationContent) {
        tableWrap.dataset.wsHasActivity = '1';
      }
      var hasActivity = tableWrap.dataset.wsHasActivity === '1';

      var emptyEl = document.getElementById('wsProposalsEmpty');
      if (!emptyEl) {
        emptyEl = createEl('div', {
          id: 'wsProposalsEmpty',
          className: 'ws-proposals-empty ws-hidden',
          textContent: '当前筛选条件下暂无建议书记录'
        });
        tableWrap.appendChild(emptyEl);
      }
      emptyEl.classList.toggle('ws-hidden', !(hasActivity && rowCount === 0));

      syncMyProposalsFilterStates();
    } finally {
      delete tableWrap.dataset.wsProposalsSyncing;
    }
  }

  function enhanceMyProposals() {
    var container = document.querySelector('.contain.allContain') || document.querySelector('.contain');
    if (container && !document.getElementById('wsMyProposalsHeader')) {
      var stepHeader = createEl('div', { id: 'wsMyProposalsHeader', className: 'ws-step-header' }, [
        createEl('div', { className: 'ws-step-header-left' }, [
          createEl('span', { className: 'ws-step-pill', textContent: 'PROPOSALS' }),
          createEl('div', {}, [
            createEl('h2', { textContent: '我的建议书' }),
            createEl('p', { textContent: '统一检索、继续编辑、查看利益演示或勾选合并历史建议书' })
          ])
        ]),
        createEl('div', { className: 'ws-proposals-header-actions' }, [
          createEl('span', {
            id: 'wsProposalsStatusBadge',
            className: 'ws-relation-status',
            textContent: '进行中'
          }),
          createNewProposalLink()
        ])
      ]);
      if (container.insertBefore) {
        container.insertBefore(stepHeader, container.firstChild);
      } else {
        container.appendChild(stepHeader);
      }
    }

    var searchIdea = document.querySelector('ul.my_idea');
    var searchBtn = document.querySelector('.myRecommendationSearch');
    var tableWrap = document.querySelector('.my_idea_table');

    if (searchIdea) {
      var dateStart = searchIdea.querySelector('#test3, .myRecommendationSearch_test3');
      var dateLi = dateStart ? (dateStart.closest ? dateStart.closest('li') : dateStart.parentNode) : null;
      if (dateLi) {
        dateLi.classList.add('ws-date-range-field');
        if (!dateLi.querySelector('.ws-date-range-row')) {
          var del1 = dateLi.querySelector('span.my_idea_del_1');
          var dateEnd = dateLi.querySelector('#test4, .myRecommendationSearch_test4');
          var del2 = dateLi.querySelector('span.my_idea_del_2');
          var dateRow = createEl('div', { className: 'ws-date-range-row' });

          dateRow.appendChild(dateStart);
          if (del1) dateRow.appendChild(del1);
          dateRow.appendChild(createEl('span', { className: 'ws-date-sep', textContent: '–' }));
          if (dateEnd) dateRow.appendChild(dateEnd);
          if (del2) dateRow.appendChild(del2);

          if (dateLi.childNodes) {
            Array.prototype.slice.call(dateLi.childNodes).forEach(function (node) {
              if (node && node.nodeType === 3) {
                if (typeof node.remove === 'function') node.remove();
                else if (dateLi.removeChild) dateLi.removeChild(node);
              }
            });
          }
          dateLi.appendChild(dateRow);
        }
      }

      if (searchBtn && !searchBtn.querySelector('.ws-filter-reset-btn')) {
        var resetBtn = createEl('button', {
          type: 'button',
          className: 'ws-filter-reset-btn',
          textContent: '重置'
        });
        resetBtn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          searchIdea.querySelectorAll('input').forEach(function (inp) {
            inp.value = '';
          });
          syncMyProposalsFilterStates();
          if (tableWrap) tableWrap.dataset.wsHasActivity = '1';
          var trigger = searchBtn.querySelector('.my_idea_serect') || searchBtn;
          trigger.click();
          syncMyProposalsState();
        });
        var searchInner = searchBtn.querySelector('.my_idea_serect');
        if (searchInner && searchInner.insertAdjacentElement) {
          searchInner.insertAdjacentElement('afterend', resetBtn);
        } else {
          searchBtn.appendChild(resetBtn);
        }
      }

      var filterInputs = searchIdea.querySelectorAll('input');
      filterInputs.forEach(function (inp) {
        if (!inp.dataset.wsValueSyncBound) {
          inp.dataset.wsValueSyncBound = '1';
          inp.addEventListener('input', syncMyProposalsFilterStates);
          inp.addEventListener('change', syncMyProposalsFilterStates);
        }

        // AIA already binds keydown Enter on tinsured, binsured, and explain
        var hasNativeEnter = inp.classList && (
          inp.classList.contains('myRecommendationSearch_tinsured') ||
          inp.classList.contains('myRecommendationSearch_binsured') ||
          inp.classList.contains('myRecommendationSearch_explain')
        );
        if (searchBtn && !hasNativeEnter && !inp.dataset.wsEnterBound) {
          inp.dataset.wsEnterBound = '1';
          inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (tableWrap) tableWrap.dataset.wsHasActivity = '1';
              var trigger = searchBtn.querySelector('.my_idea_serect') || searchBtn;
              trigger.click();
            }
          });
        }
      });

      searchIdea.querySelectorAll('span.my_idea_del, span.my_idea_del_1, span.my_idea_del_2').forEach(function (delEl) {
        if (delEl.dataset.wsClearSyncBound) return;
        delEl.dataset.wsClearSyncBound = '1';
        delEl.addEventListener('click', function () {
          setTimeout(syncMyProposalsFilterStates, 0);
        });
      });
    }

    if (searchBtn && !searchBtn.dataset.wsProposalsClickBound) {
      searchBtn.dataset.wsProposalsClickBound = '1';
      searchBtn.addEventListener('click', function () {
        if (tableWrap) tableWrap.dataset.wsHasActivity = '1';
        setTimeout(syncMyProposalsState, 0);
      });
    }

    var tabsList = document.querySelector('ul.my_idea_repla');
    if (tabsList && !tabsList.dataset.wsProposalsBound) {
      tabsList.dataset.wsProposalsBound = '1';
      tabsList.addEventListener('click', function () {
        if (tableWrap) tableWrap.dataset.wsHasActivity = '1';
        setTimeout(syncMyProposalsState, 0);
      });
      if (typeof MutationObserver === 'function') {
        var tabObs = new MutationObserver(function () {
          syncMyProposalsState();
        });
        tabObs.observe(tabsList, {
          attributes: true,
          attributeFilter: ['style'],
          subtree: true
        });
      }
    }

    if (tableWrap && !tableWrap.dataset.wsProposalsBound) {
      tableWrap.dataset.wsProposalsBound = '1';
      tableWrap.addEventListener('change', function (e) {
        if (!e || !e.target) return;
        if (e.target.classList && e.target.classList.contains('ws-batch-head-cb')) {
          var tables = Array.prototype.slice.call(tableWrap.querySelectorAll('table'));
          var activeKey = tableWrap.dataset.wsActiveTab || 'ing';
          var tabIdxMap = { ing: 0, ed: 1, hot: 2, mine: 3 };
          var activeTable = tables[tabIdxMap[activeKey]] || tables.filter(function (tbl) {
            return !(tbl.style && tbl.style.display === 'none');
          })[0] || tables[0];
          setBatchAllChecked(activeTable, activeKey, Boolean(e.target.checked));
          return;
        }
        if (e.target.type === 'checkbox') {
          syncMyProposalsState();
        }
      });
      tableWrap.addEventListener('click', function (e) {
        if (!e || !e.target) return;
        if (e.target.classList && e.target.classList.contains('ws-batch-cb')) {
          e.preventDefault();
          e.stopPropagation();
          var nextChecked = e.target.getAttribute('aria-checked') !== 'true';
          e.target.setAttribute('aria-checked', nextChecked ? 'true' : 'false');
          e.target.classList.toggle('is-checked', nextChecked);
          syncMyProposalsState();
          return;
        }
        if (e.target.type === 'checkbox') {
          setTimeout(syncMyProposalsState, 0);
        }
      });

      if (typeof MutationObserver === 'function') {
        var tableObs = new MutationObserver(function (mutations) {
          var sawTbodyChildList = false;
          mutations.forEach(function (m) {
            if (m.type === 'childList' && m.target && m.target.tagName === 'TBODY') {
              sawTbodyChildList = true;
            }
          });
          if (sawTbodyChildList) {
            tableWrap.dataset.wsHasActivity = '1';
          }
          syncMyProposalsState();
        });
        tableObs.observe(tableWrap, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['style']
        });
      }
    }

    syncMyProposalsState();

    var batchBar = document.getElementById('wsProposalsBatchBar');
    if (batchBar && !batchBar.dataset.wsBatchBound) {
      batchBar.dataset.wsBatchBound = '1';
      var selectAllEl = batchBar.querySelector('#wsProposalsSelectAll');
      if (selectAllEl) {
        selectAllEl.addEventListener('change', function () {
          var activeKey = (tableWrap && tableWrap.dataset.wsActiveTab) || 'ing';
          var tables = tableWrap ? Array.prototype.slice.call(tableWrap.querySelectorAll('table')) : [];
          var tabIdxMap = { ing: 0, ed: 1, hot: 2, mine: 3 };
          var activeTable = tables[tabIdxMap[activeKey]] || tables.filter(function (tbl) {
            return !(tbl.style && tbl.style.display === 'none');
          })[0] || null;
          setBatchAllChecked(activeTable, activeKey, Boolean(selectAllEl.checked));
        });
      }
      var batchDelBtn = batchBar.querySelector('#wsProposalsBatchDeleteBtn');
      if (batchDelBtn) {
        batchDelBtn.addEventListener('click', function () {
          var activeKey = (tableWrap && tableWrap.dataset.wsActiveTab) || 'ing';
          var tables = tableWrap ? Array.prototype.slice.call(tableWrap.querySelectorAll('table')) : [];
          var tabIdxMap = { ing: 0, ed: 1, hot: 2, mine: 3 };
          var activeTable = tables[tabIdxMap[activeKey]] || tables.filter(function (tbl) {
            return !(tbl.style && tbl.style.display === 'none');
          })[0] || null;
          var selectedItems = getBatchTargetRows(activeTable, activeKey).filter(function (item) {
            return item.checked;
          });
          openBatchDeleteConfirmModal(selectedItems, activeKey);
        });
      }
    }
  }

  var customerProposalCounts = Object.create(null);
  var customerQueryInFlight = null;

  function safeJsonParse(raw) {
    if (!raw || typeof raw !== 'string') return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function getAiaOriginPath() {
    if (typeof window !== 'undefined' && window.location && window.location.pathname) {
      var pathname = String(window.location.pathname);
      var idx = pathname.indexOf('/SIS/');
      if (idx !== -1) return pathname.slice(0, idx) + '/';
    }
    return '/NewSIS/';
  }

  function callAiaRestApi(method, payload) {
    var fetchFn = (typeof root !== 'undefined' && root.fetch) || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) return Promise.reject(new Error('fetch unavailable'));

    var token = '';
    var loginParamData = {};
    var loginApp = '';
    var isIP = '';
    var version = '';
    var oktaFlag = '';
    var saveRec = {};

    try {
      if (typeof localStorage !== 'undefined') {
        token = localStorage.getItem('ACCESS_TOKEN') || '';
        loginParamData = safeJsonParse(localStorage.getItem('loginParamData')) || {};
        loginApp = safeJsonParse(localStorage.getItem('loginApp')) || '';
        isIP = safeJsonParse(localStorage.getItem('isIP')) || '';
        version = safeJsonParse(localStorage.getItem('version')) || '';
        oktaFlag = safeJsonParse(localStorage.getItem('oktaFlag')) || '';
        saveRec = safeJsonParse(localStorage.getItem('saveRecommendationData')) || {};
      }
    } catch (e) {
      // ignore storage errors
    }

    var body = Object.assign({}, payload || {});
    if (token) {
      body.sessionToken = token;
      body.source = 'newsis';
      body.loginApp = loginApp;
      body.subChnl = body.subChnl || loginParamData.subChnl || '';
      body.isIP = isIP;
      body.version = version;
      body.accountCode = body.accountCode || loginParamData.accountCode || '';
      body.companyCode = body.companyCode || loginParamData.companyCode || '';
      body.appDate = body.appDate || saveRec.applyDate || '';
      body.oktaFlag = oktaFlag;
    }
    body.bizFlow = Date.now();

    return fetchFn(getAiaOriginPath() + method, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'token': token,
        'osType': ''
      },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res || !res.ok) {
        throw new Error('HTTP ' + (res ? res.status : 'error'));
      }
      return res.json();
    });
  }

  function getCurrentCustomerSearchParams() {
    var cached = null;
    try {
      if (typeof sessionStorage !== 'undefined') {
        cached = safeJsonParse(sessionStorage.getItem('customerParam'));
      }
    } catch (e) {
      // ignore
    }

    var inputs = document.querySelectorAll('ul.my_idea1 > li input');
    var nameVal = (inputs[0] && inputs[0].value) || (cached && cached.name) || '';
    var sexRaw = (inputs[1] && inputs[1].value) || (cached && cached.sex) || '';
    var birthdayVal = (inputs[2] && inputs[2].value) || (cached && cached.birthday) || '';
    var idNumberVal = (inputs[3] && inputs[3].value) || (cached && cached.idNumber) || '';
    var sexVal = sexRaw === '' ? '' : (sexRaw === '男' || sexRaw === 'M' ? 'M' : 'F');

    var currPage = (cached && cached.currentPage) || 1;
    var currEl = document.querySelector('#biuuu_city .laypage_curr');
    if (currEl && currEl.textContent) {
      var parsedCurr = parseInt(currEl.textContent.trim(), 10);
      if (Number.isFinite(parsedCurr) && parsedCurr > 0) currPage = parsedCurr;
    }

    var loginParamData = {};
    try {
      if (typeof localStorage !== 'undefined') {
        loginParamData = safeJsonParse(localStorage.getItem('loginParamData')) || {};
      }
    } catch (e) {
      // ignore
    }

    return {
      id: '',
      accountCode: loginParamData.accountCode || '',
      name: nameVal,
      sex: sexVal,
      birthday: birthdayVal,
      idNumber: idNumberVal,
      companyCode: loginParamData.companyCode || '',
      currentPage: currPage,
      webSource: 'newsis',
      pageSize: 10
    };
  }

  function updateCustomerBadgeEl(li, count, isLoading) {
    if (!li) return;
    var badge = li.querySelector('.ws-cust-prop-badge');
    if (!badge) return;
    if (isLoading) {
      if (badge.textContent !== '...') badge.textContent = '...';
      if (!badge.classList.contains('ws-count-loading')) {
        badge.classList.remove('ws-count-zero', 'ws-count-positive');
        badge.classList.add('ws-count-loading');
      }
      return;
    }
    var n = typeof count === 'number' && Number.isFinite(count) ? count : null;
    if (n === null) {
      if (badge.textContent !== '—') badge.textContent = '—';
      if (!badge.classList.contains('ws-count-zero')) {
        badge.classList.remove('ws-count-loading', 'ws-count-positive');
        badge.classList.add('ws-count-zero');
      }
      return;
    }
    var nextText = n + ' 份';
    var nextCls = n > 0 ? 'ws-count-positive' : 'ws-count-zero';
    if (li.dataset.wsProposalCount !== String(n)) {
      li.dataset.wsProposalCount = String(n);
    }
    if (badge.textContent !== nextText) {
      badge.textContent = nextText;
    }
    if (!badge.classList.contains(nextCls) || badge.classList.contains('ws-count-loading')) {
      badge.classList.remove('ws-count-zero', 'ws-count-positive', 'ws-count-loading');
      badge.classList.add(nextCls);
    }
  }

  function runWithConcurrency(items, limit, worker) {
    var idx = 0;
    var workers = [];
    var count = Math.min(limit, items.length);
    for (var i = 0; i < count; i++) {
      workers.push((function next() {
        if (idx >= items.length) return Promise.resolve();
        var item = items[idx++];
        return Promise.resolve(worker(item)).catch(function () {}).then(next);
      })());
    }
    return Promise.all(workers);
  }

  function hydrateCustomerProposalCounts() {
    if (typeof document === 'undefined' || !document) return Promise.resolve();
    var rows = Array.prototype.slice.call(document.querySelectorAll('.my_client_table > ul > li[dataList-num]'));
    if (!rows.length) return Promise.resolve();

    var needsId = rows.some(function (li) { return !li.dataset.wsCustomerId; });
    var needsCount = rows.some(function (li) {
      var cid = li.dataset.wsCustomerId;
      return !cid || customerProposalCounts[cid] === undefined;
    });
    if (!needsId && !needsCount) return Promise.resolve();
    if (customerQueryInFlight) return customerQueryInFlight;

    var loginParamData = {};
    var loginData = {};
    try {
      if (typeof localStorage !== 'undefined') {
        loginParamData = safeJsonParse(localStorage.getItem('loginParamData')) || {};
        loginData = safeJsonParse(localStorage.getItem('loginData')) || {};
      }
    } catch (e) {
      // ignore
    }
    var isAllProposal = Boolean(loginData && loginData.isAllProposal);

    var ensureIdsPromise = needsId
      ? callAiaRestApi('rest/customerManage/selectCustomerManage', getCurrentCustomerSearchParams()).then(function (data) {
          var list = (data && data.customerManageList) || [];
          rows.forEach(function (li) {
            var idx = parseInt(li.getAttribute('dataList-num'), 10);
            var cust = Number.isFinite(idx) ? list[idx] : null;
            if (cust && cust.id) {
              li.dataset.wsCustomerId = String(cust.id);
            }
          });
        })
      : Promise.resolve();

    customerQueryInFlight = ensureIdsPromise
      .then(function () {
        var targets = [];
        rows.forEach(function (li) {
          var cid = li.dataset.wsCustomerId;
          if (!cid) return;
          if (customerProposalCounts[cid] !== undefined) {
            updateCustomerBadgeEl(li, customerProposalCounts[cid], false);
            return;
          }
          updateCustomerBadgeEl(li, null, true);
          targets.push({ li: li, cid: cid });
        });
        if (!targets.length) return null;

        return runWithConcurrency(targets, 4, function (item) {
          return callAiaRestApi('rest/queryProposal/queryProposalform', {
            customerCode: item.cid,
            channel: loginParamData.channel || '',
            accountCode: loginParamData.accountCode || '',
            companyCode: loginParamData.companyCode || ''
          }).then(function (res) {
            var relist = (res && Array.isArray(res.relist)) ? res.relist : [];
            var visibleCount = relist.filter(function (el) {
              return el && (isAllProposal || !el.groupId);
            }).length;
            customerProposalCounts[item.cid] = visibleCount;
            updateCustomerBadgeEl(item.li, visibleCount, false);
          }).catch(function () {
            updateCustomerBadgeEl(item.li, null, false);
          });
        });
      })
      .catch(function () {
        rows.forEach(function (li) {
          if (li.dataset.wsProposalCount === undefined) {
            updateCustomerBadgeEl(li, null, false);
          }
        });
      })
      .then(function () {
        customerQueryInFlight = null;
        syncMyCustomersSelectionUI();
      });

    return customerQueryInFlight;
  }

  function syncMyCustomersFilterStates() {
    if (typeof document === 'undefined' || !document) return;
    var items = document.querySelectorAll('ul.my_idea1 > li');
    items.forEach(function (li) {
      var inp = li.querySelector('input');
      if (!inp) return;
      li.classList.toggle('ws-has-value', Boolean(inp.value));
    });
  }

  function syncMyCustomersSelectionUI() {
    if (typeof document === 'undefined' || !document) return;
    var rows = Array.prototype.slice.call(document.querySelectorAll('.my_client_table > ul > li[dataList-num]'));
    var selectedRows = [];
    var totalProposals = 0;
    var knownProposalCount = false;

    rows.forEach(function (li) {
      var cb = li.querySelector('.ws-cust-checkbox');
      var checked = Boolean(cb && cb.checked);
      li.classList.toggle('ws-card-selected', checked);
      if (checked) {
        selectedRows.push(li);
        if (li.dataset.wsProposalCount !== undefined) {
          var cnt = parseInt(li.dataset.wsProposalCount, 10);
          if (Number.isFinite(cnt)) {
            totalProposals += cnt;
            knownProposalCount = true;
          }
        }
      }
    });

    var selectAll = document.getElementById('wsCustomersSelectAll');
    if (selectAll) {
      selectAll.checked = rows.length > 0 && selectedRows.length === rows.length;
      selectAll.indeterminate = selectedRows.length > 0 && selectedRows.length < rows.length;
      selectAll.disabled = rows.length === 0;
    }

    var summaryEl = document.getElementById('wsCustomersSelectionSummary');
    if (summaryEl) {
      summaryEl.classList.toggle('ws-has-selection', selectedRows.length > 0);
      if (selectedRows.length > 0) {
        summaryEl.textContent = knownProposalCount
          ? ('已选 ' + selectedRows.length + ' 位客户（共关联 ' + totalProposals + ' 份计划书）')
          : ('已选 ' + selectedRows.length + ' 位客户');
      } else {
        summaryEl.textContent = '勾选客户即可批量删除';
      }
    }

    var batchBtn = document.getElementById('wsCustomersBatchDeleteBtn');
    if (batchBtn) {
      batchBtn.disabled = selectedRows.length === 0;
      batchBtn.textContent = selectedRows.length > 0
        ? ('批量删除 (' + selectedRows.length + ')')
        : '批量删除';
    }

    var statusBadge = document.getElementById('wsCustomersStatusBadge');
    if (statusBadge) {
      statusBadge.classList.remove('ws-status-warn', 'ws-status-synced');
      if (selectedRows.length > 0) {
        statusBadge.textContent = '已勾选 ' + selectedRows.length + ' 位';
        statusBadge.classList.add('ws-status-warn');
      } else {
        statusBadge.textContent = '本页 ' + rows.length + ' 位客户';
      }
    }
  }

  function openBatchDeleteCustomersModal(selectedRows) {
    if (!selectedRows || !selectedRows.length) return;
    var existing = document.getElementById('wsCustomersBatchModal');
    if (existing) existing.remove();

    var totalProposals = 0;
    selectedRows.forEach(function (li) {
      var cnt = parseInt(li.dataset.wsProposalCount || '0', 10);
      if (Number.isFinite(cnt)) totalProposals += cnt;
    });

    var descText = totalProposals > 0
      ? ('即将删除已选中的 ' + selectedRows.length + ' 位客户（名下共关联 ' + totalProposals + ' 份计划书），删除后不可恢复，是否继续？')
      : ('即将删除已选中的 ' + selectedRows.length + ' 位客户，删除后不可恢复，是否继续？');

    var cancelBtn = createEl('button', {
      type: 'button',
      className: 'ws-cust-modal-cancel',
      textContent: '取消'
    });
    var confirmBtn = createEl('button', {
      type: 'button',
      className: 'ws-cust-modal-confirm',
      textContent: '确认删除 (' + selectedRows.length + ')'
    });

    var backdrop = createEl('div', {
      id: 'wsCustomersBatchModal',
      className: 'ws-cust-modal-backdrop'
    }, [
      createEl('div', { className: 'ws-cust-modal-card' }, [
        createEl('div', { className: 'ws-cust-modal-header', textContent: '确认批量删除客户' }),
        createEl('div', { className: 'ws-cust-modal-body', textContent: descText }),
        createEl('div', { className: 'ws-cust-modal-footer' }, [cancelBtn, confirmBtn])
      ])
    ]);

    cancelBtn.addEventListener('click', function () {
      backdrop.remove();
    });
    backdrop.addEventListener('click', function (e) {
      if (e && e.target === backdrop && !confirmBtn.disabled) {
        backdrop.remove();
      }
    });

    confirmBtn.addEventListener('click', function () {
      cancelBtn.disabled = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = '准备中...';

      var ensureIds = selectedRows.some(function (li) { return !li.dataset.wsCustomerId; })
        ? callAiaRestApi('rest/customerManage/selectCustomerManage', getCurrentCustomerSearchParams()).then(function (data) {
            var list = (data && data.customerManageList) || [];
            selectedRows.forEach(function (li) {
              var idx = parseInt(li.getAttribute('dataList-num'), 10);
              var cust = Number.isFinite(idx) ? list[idx] : null;
              if (cust && cust.id) li.dataset.wsCustomerId = String(cust.id);
            });
          }).catch(function () {})
        : Promise.resolve();

      ensureIds.then(function () {
        var targets = selectedRows
          .map(function (li) { return { li: li, id: li.dataset.wsCustomerId }; })
          .filter(function (t) { return Boolean(t.id); });

        if (!targets.length) {
          backdrop.remove();
          toast('未获取到客户编号，请刷新页面后重试', 'warn');
          return;
        }

        var done = 0;
        var successCount = 0;
        var failCount = 0;

        return runWithConcurrency(targets, 3, function (t) {
          return callAiaRestApi('rest/customerManage/deleteCustomerManage', { id: t.id })
            .then(function (res) {
              if (res && res.success == 1) {
                successCount++;
                delete customerProposalCounts[t.id];
              } else {
                failCount++;
              }
            })
            .catch(function () {
              failCount++;
            })
            .then(function () {
              done++;
              confirmBtn.textContent = '正在删除 ' + done + '/' + targets.length + '...';
            });
        }).then(function () {
          backdrop.remove();
          if (failCount === 0) {
            toast('成功删除 ' + successCount + ' 位客户', 'success');
          } else {
            toast('删除完成：成功 ' + successCount + ' 位，失败 ' + failCount + ' 位', 'warn');
          }

          var selectAll = document.getElementById('wsCustomersSelectAll');
          if (selectAll) {
            selectAll.checked = false;
            selectAll.indeterminate = false;
          }

          var searchBtn = document.querySelector('ul.my_idea1 .my_idea_serect');
          if (searchBtn && typeof searchBtn.click === 'function') {
            searchBtn.click();
          } else {
            selectedRows.forEach(function (li) {
              if (li.parentNode) li.parentNode.removeChild(li);
            });
            syncMyCustomersState();
          }
        });
      });
    });

    document.body.appendChild(backdrop);
  }

  function syncMyCustomersState() {
    if (typeof document === 'undefined' || !document) return;
    var tableWrap = document.querySelector('.my_client_table');
    if (!tableWrap || tableWrap.dataset.wsCustomersSyncing === '1') return;
    tableWrap.dataset.wsCustomersSyncing = '1';

    try {
      var listUl = tableWrap.querySelector('ul');
      var allItems = listUl ? Array.prototype.slice.call(listUl.children || []) : [];
      var headerLi = null;
      var customerRows = [];

      allItems.forEach(function (li) {
        if (!li || li.tagName !== 'LI') return;
        if (li.hasAttribute && li.hasAttribute('dataList-num')) {
          customerRows.push(li);
        } else if (!headerLi && li.querySelector && li.querySelector('th')) {
          headerLi = li;
        }
      });

      if (headerLi) {
        var headerTr = headerLi.querySelector('table.my_idea_td10 tr');
        if (headerTr && !headerTr.querySelector('.ws-cust-check-th')) {
          var checkTh = createEl('th', { className: 'ws-cust-check-th' });
          if (headerTr.insertBefore) {
            headerTr.insertBefore(checkTh, headerTr.firstChild);
          } else {
            headerTr.appendChild(checkTh);
          }
        }
      }

      customerRows.forEach(function (li) {
        var rowTr = li.querySelector('table.my_idea_td10 tr');
        if (rowTr && !rowTr.querySelector('.ws-cust-check-td')) {
          var cb = createEl('input', {
            type: 'checkbox',
            className: 'ws-cust-checkbox'
          });
          var checkTd = createEl('td', { className: 'ws-cust-check-td' }, cb);
          if (rowTr.insertBefore) {
            rowTr.insertBefore(checkTd, rowTr.firstChild);
          } else {
            rowTr.appendChild(checkTd);
          }
        }

        var recordBtn = li.querySelector('button.idea_record');
        if (recordBtn && !recordBtn.querySelector('.ws-cust-prop-badge')) {
          var badge = createEl('span', {
            className: 'ws-cust-prop-badge ws-count-loading',
            textContent: '...'
          });
          recordBtn.appendChild(badge);
        }

        // If the proposal sub-table is currently expanded and populated, sync count from DOM immediately
        var subTable = li.querySelector('table.clienHuan');
        var subDrawer = subTable ? subTable.parentNode : null;
        if (subTable && subDrawer && !(subDrawer.style && subDrawer.style.display === 'none')) {
          var subRows = Array.prototype.slice.call(subTable.querySelectorAll('tr'));
          var visibleProposalRows = subRows.filter(function (tr) {
            if (tr.style && tr.style.display === 'none') return false;
            return Boolean(tr.querySelector('td'));
          });
          if (subRows.length > 1 || visibleProposalRows.length > 0) {
            var cid = li.dataset.wsCustomerId;
            if (cid) customerProposalCounts[cid] = visibleProposalRows.length;
            updateCustomerBadgeEl(li, visibleProposalRows.length, false);
          }
        } else if (li.dataset.wsCustomerId && customerProposalCounts[li.dataset.wsCustomerId] !== undefined) {
          updateCustomerBadgeEl(li, customerProposalCounts[li.dataset.wsCustomerId], false);
        }
      });

      var pager = document.getElementById('biuuu_city');
      if (pager && pager.parentElement) {
        pager.parentElement.classList.add('ws-pagination-wrap');
      }

      var hasPaginationContent = Boolean(pager && ((pager.children && pager.children.length > 0) || String(pager.textContent || '').trim()));
      if (headerLi || customerRows.length > 0 || hasPaginationContent) {
        tableWrap.dataset.wsHasActivity = '1';
      }
      var hasActivity = tableWrap.dataset.wsHasActivity === '1';

      var emptyEl = document.getElementById('wsCustomersEmpty');
      if (!emptyEl) {
        emptyEl = createEl('div', {
          id: 'wsCustomersEmpty',
          className: 'ws-proposals-empty ws-hidden',
          textContent: '当前筛选条件下暂无客户记录'
        });
        tableWrap.appendChild(emptyEl);
      }
      emptyEl.classList.toggle('ws-hidden', !(hasActivity && customerRows.length === 0));

      syncMyCustomersFilterStates();
      syncMyCustomersSelectionUI();
      hydrateCustomerProposalCounts();
    } finally {
      delete tableWrap.dataset.wsCustomersSyncing;
    }
  }

  function enhanceMyCustomers() {
    var container = document.querySelector('.contain.allContain') || document.querySelector('.contain');
    if (container && !document.getElementById('wsMyCustomersHeader')) {
      var stepHeader = createEl('div', { id: 'wsMyCustomersHeader', className: 'ws-step-header' }, [
        createEl('div', { className: 'ws-step-header-left' }, [
          createEl('span', { className: 'ws-step-pill', textContent: 'CUSTOMERS' }),
          createEl('div', {}, [
            createEl('h2', { textContent: '我的客户' }),
            createEl('p', { textContent: '快速检索客户档案、查看名下计划书数量并支持批量清理管理' })
          ])
        ]),
        createEl('div', { className: 'ws-proposals-header-actions' }, [
          createEl('span', {
            id: 'wsCustomersStatusBadge',
            className: 'ws-relation-status',
            textContent: '本页 0 位客户'
          }),
          createNewProposalLink()
        ])
      ]);
      if (container.insertBefore) {
        container.insertBefore(stepHeader, container.firstChild);
      } else {
        container.appendChild(stepHeader);
      }
    }

    var searchUl = document.querySelector('ul.my_idea1');
    var searchBtn = searchUl ? searchUl.querySelector('.my_idea_serect') : null;
    var tableWrap = document.querySelector('.my_client_table');

    if (searchUl) {
      if (searchBtn) {
        var searchLi = searchBtn.closest ? searchBtn.closest('li') : searchBtn.parentNode;
        if (searchLi) {
          searchLi.classList.add('ws-cust-search-actions');
          if (!searchLi.querySelector('.ws-filter-reset-btn')) {
            var resetBtn = createEl('button', {
              type: 'button',
              className: 'ws-filter-reset-btn',
              textContent: '重置'
            });
            resetBtn.addEventListener('click', function (e) {
              e.preventDefault();
              e.stopPropagation();
              searchUl.querySelectorAll('input').forEach(function (inp) {
                inp.value = '';
              });
              syncMyCustomersFilterStates();
              if (tableWrap) tableWrap.dataset.wsHasActivity = '1';
              searchBtn.click();
              syncMyCustomersState();
            });
            if (searchBtn.insertAdjacentElement) {
              searchBtn.insertAdjacentElement('afterend', resetBtn);
            } else {
              searchLi.appendChild(resetBtn);
            }
          }
        }
      }

      searchUl.querySelectorAll('input').forEach(function (inp) {
        if (!inp.dataset.wsValueSyncBound) {
          inp.dataset.wsValueSyncBound = '1';
          inp.addEventListener('input', syncMyCustomersFilterStates);
          inp.addEventListener('change', syncMyCustomersFilterStates);
        }
        if (searchBtn && !inp.dataset.wsEnterBound) {
          inp.dataset.wsEnterBound = '1';
          inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (tableWrap) tableWrap.dataset.wsHasActivity = '1';
              searchBtn.click();
            }
          });
        }
      });

      searchUl.querySelectorAll('span.my_client_del').forEach(function (delEl) {
        if (delEl.dataset.wsClearSyncBound) return;
        delEl.dataset.wsClearSyncBound = '1';
        delEl.addEventListener('click', function () {
          setTimeout(syncMyCustomersFilterStates, 0);
        });
      });
    }

    if (tableWrap && !document.getElementById('wsCustomersBatchBar')) {
      var selectAllInput = createEl('input', {
        type: 'checkbox',
        id: 'wsCustomersSelectAll'
      });
      var batchDeleteBtn = createEl('button', {
        type: 'button',
        id: 'wsCustomersBatchDeleteBtn',
        className: 'ws-batch-delete-btn',
        disabled: true,
        textContent: '批量删除'
      });
      var batchBar = createEl('div', {
        id: 'wsCustomersBatchBar',
        className: 'ws-customers-batch-bar'
      }, [
        createEl('div', { className: 'ws-customers-batch-left' }, [
          createEl('label', { className: 'ws-batch-select-all' }, [
            selectAllInput,
            createEl('span', { textContent: '全选本页' })
          ]),
          createEl('span', {
            id: 'wsCustomersSelectionSummary',
            className: 'ws-batch-summary',
            textContent: '勾选客户即可批量删除'
          })
        ]),
        batchDeleteBtn
      ]);

      selectAllInput.addEventListener('change', function () {
        var checked = Boolean(selectAllInput.checked);
        tableWrap.querySelectorAll('.ws-cust-checkbox').forEach(function (cb) {
          cb.checked = checked;
        });
        syncMyCustomersSelectionUI();
      });

      batchDeleteBtn.addEventListener('click', function () {
        var selectedRows = Array.prototype.slice.call(tableWrap.querySelectorAll('ul > li[dataList-num]'))
          .filter(function (li) {
            var cb = li.querySelector('.ws-cust-checkbox');
            return Boolean(cb && cb.checked);
          });
        openBatchDeleteCustomersModal(selectedRows);
      });

      if (tableWrap.parentNode && tableWrap.parentNode.insertBefore) {
        tableWrap.parentNode.insertBefore(batchBar, tableWrap);
      }
    }

    if (tableWrap && !tableWrap.dataset.wsCustomersBound) {
      tableWrap.dataset.wsCustomersBound = '1';
      tableWrap.addEventListener('change', function (e) {
        if (e && e.target && e.target.classList && e.target.classList.contains('ws-cust-checkbox')) {
          syncMyCustomersSelectionUI();
        }
      });

      if (typeof MutationObserver === 'function') {
        var custObsTimer = null;
        var custObs = new MutationObserver(function (mutations) {
          if (tableWrap.dataset.wsCustomersSyncing === '1') return;
          var hasMeaningfulChange = false;
          if (Array.isArray(mutations)) {
            for (var mi = 0; mi < mutations.length; mi++) {
              var m = mutations[mi];
              var t = m && m.target;
              if (t && t.closest && t.closest('.ws-cust-prop-badge, .ws-cust-check-td, .ws-cust-check-th, #wsCustomersEmpty')) {
                continue;
              }
              hasMeaningfulChange = true;
              break;
            }
          } else {
            hasMeaningfulChange = true;
          }
          if (!hasMeaningfulChange) return;
          if (custObsTimer) clearTimeout(custObsTimer);
          custObsTimer = setTimeout(function () {
            custObsTimer = null;
            syncMyCustomersState();
          }, 30);
        });
        custObs.observe(tableWrap, {
          childList: true,
          subtree: true
        });
      }
    }

    syncMyCustomersState();
  }

  function enhanceOccupationModal(modalRoot) {
    if (!modalRoot || modalRoot.dataset.wsJobEnhanced) return;
    modalRoot.dataset.wsJobEnhanced = '1';

    var abBar = modalRoot.querySelector('.ab');
    if (!abBar) return;

    var searchWrap = createEl('div', { className: 'ws-job-search-wrap' });
    var searchInput = createEl('input', {
      type: 'text',
      className: 'ws-job-search-input',
      placeholder: '搜索职业关键词或代码，如：内勤、AA1、教师、医生、儿童...'
    });
    searchWrap.appendChild(searchInput);

    var quickJobs = [
      { label: 'AA1 企业内勤', query: 'AA1' },
      { label: 'AA2 外勤人员', query: 'AA2' },
      { label: '儿童/幼儿', query: '儿童' },
      { label: '学生', query: '学生' },
      { label: '退休', query: '退休' }
    ];

    quickJobs.forEach(function (qj) {
      var btn = createEl('button', {
        type: 'button',
        className: 'ws-chip-btn',
        textContent: qj.label
      });
      btn.addEventListener('click', function () {
        searchInput.value = qj.query;
        filterJobs(qj.query);
      });
      searchWrap.appendChild(btn);
    });

    abBar.insertAdjacentElement('afterend', searchWrap);

    function filterJobs(rawQuery) {
      var q = String(rawQuery || '').trim().toLowerCase();
      var lists = modalRoot.querySelectorAll('.job_1 ul li, .job_2 ul li, .job_3 ul li');
      lists.forEach(function (li) {
        if (!q) {
          li.classList.remove('ws-hidden');
          return;
        }
        var txt = (li.textContent || '').toLowerCase();
        var code = (li.getAttribute('datacode') || '').toLowerCase();
        var name = (li.getAttribute('dataname') || '').toLowerCase();
        var matched = txt.indexOf(q) !== -1 || code.indexOf(q) !== -1 || name.indexOf(q) !== -1;
        li.classList.toggle('ws-hidden', !matched);
      });
    }

    searchInput.addEventListener('input', function () {
      filterJobs(searchInput.value);
    });

    setTimeout(function () {
      searchInput.focus();
    }, 60);
  }

  function updateRelationStatus() {
    var badge = document.getElementById('wsRelationStatus');
    if (!badge) return;
    var checked = document.querySelector('#customerRelationId input[type="radio"]:checked');
    badge.classList.remove('ws-status-warn', 'ws-status-synced');
    if (!checked) {
      badge.textContent = '请先选择与投保人关系';
      badge.classList.add('ws-status-warn');
      return;
    }
    if (checked.id === 'relatin_b_0') {
      badge.textContent = '当前关系：本人（已同步投保人信息）';
      badge.classList.add('ws-status-synced');
      return;
    }
    var lbl = checked.id ? document.querySelector('label[for="' + checked.id + '"]') : null;
    var relText = (checked.getAttribute('datacname') || (lbl && lbl.textContent) || '非本人').trim();
    badge.textContent = '当前关系：' + relText;
  }

  function setOccupationFields(nameEl, codeEl, jobName, jobCode, dropdownSelector) {
    if (codeEl) {
      codeEl.value = jobCode || '';
      if (codeEl.classList) codeEl.classList.remove('borr_red');
    }
    if (nameEl) {
      // Do NOT dispatch input/blur on #jobId1/#bbrjobId1: AIA clears #jobId on input(setTimeout 0) and wipes both on blur.
      nameEl.value = jobName || '';
      if (nameEl.classList) nameEl.classList.remove('borr_red');
    }
    if (dropdownSelector && typeof document !== 'undefined' && document.querySelectorAll) {
      document.querySelectorAll(dropdownSelector).forEach(function (dd) {
        dd.innerHTML = '';
        if (dd.style) dd.style.display = 'none';
      });
    }
  }

  function applyCustomerPreset(preset) {
    // Policyholder
    setInputValue(document.getElementById('userNameId'), preset.tName || '');
    commitDobAndAge(
      document.getElementById('test1'),
      document.getElementById('userAgeId'),
      preset.tBirthDate || computeBirthDate(preset.tAge),
      preset.tAge
    );

    var tGenderEl = document.getElementById(preset.tGender === 'F' ? 't_f' : 't_m');
    if (tGenderEl) tGenderEl.click();

    if (preset.tJobName || preset.tJobCode) {
      setOccupationFields(
        document.getElementById('jobId1'),
        document.getElementById('jobId'),
        preset.tJobName,
        preset.tJobCode,
        '.careerName'
      );
    }

    // Relation
    var relIdx = typeof preset.relation === 'number' ? preset.relation : 0;
    var relEl = document.getElementById('relatin_b_' + relIdx);
    var wasChecked = Boolean(relEl && relEl.checked);
    if (relEl) {
      relEl.click();
      if (wasChecked) {
        relEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    updateRelationStatus();

    // Sync/fill insured fields
    if (relIdx !== 0) {
      setTimeout(function () {
        setInputValue(document.getElementById('bbrNameId'), preset.bName || '');
        if (preset.bAge !== undefined) {
          commitDobAndAge(
            document.getElementById('test2'),
            document.getElementById('bbrAgeId'),
            preset.bBirthDate || computeBirthDate(preset.bAge),
            preset.bAge
          );
        }
        var bGenderEl = document.getElementById(preset.bGender === 'F' ? 'b_f' : 'b_m');
        if (bGenderEl) bGenderEl.click();
        if (preset.bJobName || preset.bJobCode) {
          setOccupationFields(
            document.getElementById('bbrjobId1'),
            document.getElementById('bbrjobId'),
            preset.bJobName,
            preset.bJobCode,
            '.careerName1'
          );
        }
        updateRelationStatus();
      }, 80);
    } else {
      setTimeout(function () {
        var selfDob = preset.tBirthDate || computeBirthDate(preset.tAge);
        setInputValue(document.getElementById('bbrNameId'), preset.tName || '');
        commitDobAndAge(
          document.getElementById('test2'),
          document.getElementById('bbrAgeId'),
          selfDob,
          preset.tAge
        );
        var bSelfGenderEl = document.getElementById(preset.tGender === 'F' ? 'b_f' : 'b_m');
        if (bSelfGenderEl) bSelfGenderEl.click();
        if (preset.tJobName || preset.tJobCode) {
          setOccupationFields(
            document.getElementById('bbrjobId1'),
            document.getElementById('bbrjobId'),
            preset.tJobName,
            preset.tJobCode,
            '.careerName1'
          );
        }
        updateRelationStatus();
      }, 80);
    }

    // Remark
    var remarkEl = document.getElementById('bbrRemarkId');
    if (remarkEl && (!remarkEl.value || (remarkEl.dataset && remarkEl.dataset.wsAutoRemark === '1'))) {
      var targetAge = relIdx === 0 ? preset.tAge : preset.bAge;
      var targetName = relIdx === 0 ? preset.tName : (preset.bName || preset.tName);
      if (remarkEl.dataset) remarkEl.dataset.wsAutoRemark = '1';
      setInputValue(remarkEl, preset.customRemark || (targetName + '_' + targetAge + '岁计划书'));
    }

    toast('已填充客户预设：' + preset.label, 'success');
  }

  function readDirectProductData() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      var raw = localStorage.getItem('directData');
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.optionalCode) {
        return parsed;
      }
    } catch (e) {
      // Ignore malformed localStorage.directData
    }
    return null;
  }

  function clearDirectProductData() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.removeItem('directData');
      }
    } catch (e) {
      // Ignore localStorage removal errors
    }
  }

  function isValidQuickProposalPayload(parsed) {
    if (!parsed || typeof parsed !== 'object' || parsed.type !== QUICK_PROPOSAL_KEY) return false;
    var ts = Number(parsed.timestamp || 0);
    if (ts > 0 && (Date.now() - ts) > QUICK_PROPOSAL_TTL_MS) return false;
    return true;
  }

  function readPoiQuickProposal() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        var raw = localStorage.getItem(QUICK_PROPOSAL_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (isValidQuickProposalPayload(parsed)) return parsed;
          localStorage.removeItem(QUICK_PROPOSAL_KEY);
        }
      }
    } catch (e) {
      // Ignore malformed quick proposal payload
    }
    return null;
  }

  function clearPoiQuickProposal() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.removeItem(QUICK_PROPOSAL_KEY);
      }
    } catch (e) {
      // Ignore localStorage removal errors
    }
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.storage.local.remove) {
        chrome.storage.local.remove(QUICK_PROPOSAL_KEY);
      }
    } catch (e2) {
      // Ignore extension storage removal errors
    }
  }

  function hydratePoiQuickProposalFromStorage(callback) {
    var localPayload = readPoiQuickProposal();
    if (localPayload) {
      callback(localPayload);
      return;
    }
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.storage.local.get) {
        chrome.storage.local.get(QUICK_PROPOSAL_KEY, function (res) {
          var payload = res && res[QUICK_PROPOSAL_KEY];
          if (isValidQuickProposalPayload(payload)) {
            try {
              if (typeof localStorage !== 'undefined' && localStorage) {
                localStorage.setItem(QUICK_PROPOSAL_KEY, JSON.stringify(payload));
              }
            } catch (err) {}
            callback(payload);
          } else {
            if (payload) clearPoiQuickProposal();
            callback(null);
          }
        });
        return;
      }
    } catch (e) {
      // Ignore extension storage read errors
    }
    callback(null);
  }

  function resolveQuickBirthDate(client) {
    var bday = client && client.birthday ? String(client.birthday).trim() : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(bday)) return bday;
    var age = client && client.age !== null && client.age !== undefined ? parseInt(client.age, 10) : NaN;
    if (Number.isFinite(age) && age >= 0 && age <= 105) {
      return computeBirthDate(age);
    }
    if (/^\d{4}$/.test(bday)) return bday + '-01-01';
    return '';
  }

  function resolveQuickAge(client) {
    if (client && client.age !== null && client.age !== undefined && client.age !== '') {
      var n = parseInt(client.age, 10);
      if (Number.isFinite(n) && n >= 0 && n <= 105) return n;
    }
    var bday = client && client.birthday ? String(client.birthday).trim() : '';
    var m = bday.match(/(\d{4})/);
    if (m) {
      var age = new Date().getFullYear() - parseInt(m[1], 10);
      if (age >= 0 && age <= 105) return age;
    }
    return null;
  }

  function applyQuickProposalOnCustomer(payload) {
    if (!payload || !payload.client) return false;
    var client = payload.client;
    var resolvedAge = resolveQuickAge(client);
    var resolvedName = client.name ? String(client.name).trim() : '';
    var resolvedGender = client.gender === 'F' ? 'F' : 'M';
    var resolvedBirth = resolveQuickBirthDate(client);

    var tJobName = (client.occupation && String(client.occupation).trim()) || '企业内勤人员(不从事危险工作)';
    var tJobCode = (client.occupationCode && String(client.occupationCode).trim()) || 'AA1';

    // Always consume payload once on customer step to prevent back-navigation loops
    clearPoiQuickProposal();

    if (resolvedAge === null) {
      if (resolvedName) {
        setInputValue(document.getElementById('userNameId'), resolvedName);
      }
      setOccupationFields(
        document.getElementById('jobId1'),
        document.getElementById('jobId'),
        tJobName,
        tJobCode,
        '.careerName'
      );
      var selfRel = document.getElementById('relatin_b_0');
      if (selfRel) selfRel.click();
      updateRelationStatus();
      var ageInput = document.getElementById('userAgeId');
      if (ageInput && typeof ageInput.focus === 'function') ageInput.focus();
      toast('已带入客户姓名，请补充客户年龄后点击下一步', 'info');
      return false;
    }

    var displayClientName = resolvedName || '客户';
    var preset = {
      label: displayClientName + '·' + resolvedAge + '岁（快捷测算）',
      relation: 0,
      tName: displayClientName,
      tAge: resolvedAge,
      tBirthDate: resolvedBirth,
      tGender: resolvedGender,
      tJobName: tJobName,
      tJobCode: tJobCode,
      customRemark: displayClientName + '_' + resolvedAge + '岁_' + (payload.planLabel || '快捷测算')
    };

    applyCustomerPreset(preset);

    setTimeout(function () {
      var tNameOk = Boolean(document.getElementById('userNameId')?.value?.trim());
      var tAgeOk = Boolean(document.getElementById('userAgeId')?.value?.trim());
      var tJobOk = Boolean(document.getElementById('jobId')?.value?.trim());
      if (tNameOk && tAgeOk && tJobOk) {
        var nextBtn = document.querySelector('.next_tap');
        if (nextBtn) {
          toast('已自动填充客户信息，正在前往产品配置测算…', 'info');
          safeClickElement(nextBtn);
        }
      }
    }, 220);

    return true;
  }

  function createNewProposalLink() {
    var link = createEl('a', {
      className: 'ws-proposals-new-btn',
      href: '../createRecommendation/createRecommendationIndex.html',
      textContent: '+ 新建建议书'
    });
    link.addEventListener('click', clearDirectProductData);
    return link;
  }

  var dobCalendarState = {
    popover: null,
    activeInput: null,
    activeAgeInput: null,
    viewYear: new Date().getFullYear() - 30,
    viewMonth: new Date().getMonth() + 1,
    mode: 'days', // 'days' | 'years'
    yearPageStart: Math.floor((new Date().getFullYear() - 30) / 12) * 12,
    globalBound: false
  };

  function closeDobCalendar() {
    if (dobCalendarState.popover && dobCalendarState.popover.parentNode) {
      dobCalendarState.popover.parentNode.removeChild(dobCalendarState.popover);
    }
    dobCalendarState.popover = null;
    dobCalendarState.activeInput = null;
    dobCalendarState.activeAgeInput = null;
  }

  function positionDobCalendar(popover, anchorEl) {
    if (!popover || !anchorEl || typeof anchorEl.getBoundingClientRect !== 'function') return;
    var rect = anchorEl.getBoundingClientRect();
    var vw = (typeof window !== 'undefined' && window.innerWidth) || 1200;
    var vh = (typeof window !== 'undefined' && window.innerHeight) || 800;
    var popW = 292;
    var popH = 326;
    var margin = 10;
    var gap = 6;
    var top = (vh - rect.bottom - margin >= popH + gap || vh - rect.bottom >= rect.top)
      ? Math.min(rect.bottom + gap, vh - popH - margin)
      : Math.max(margin, rect.top - popH - gap);
    top = Math.max(margin, Math.min(top, vh - popH - margin));
    var left = Math.max(margin, Math.min(rect.left, vw - popW - margin));
    popover.style.top = Math.round(top) + 'px';
    popover.style.left = Math.round(left) + 'px';
  }

  function syncAgeFromDobInput(dobInput, ageInput, parsed) {
    if (!parsed || !ageInput) return;
    var age = computeAgeFromBirthDate(parsed.year, parsed.month, parsed.day);
    assignRawInputValue(ageInput, String(age));
    if (typeof ageInput.dispatchEvent === 'function') {
      ageInput.dispatchEvent(new Event('input', { bubbles: true }));
      ageInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function renderDobCalendarContent() {
    var pop = dobCalendarState.popover;
    if (!pop || typeof document === 'undefined') return;
    pop.innerHTML = '';

    var now = new Date();
    var todayY = now.getFullYear();
    var todayM = now.getMonth() + 1;
    var todayD = now.getDate();
    var selected = parseFlexibleBirthDate(dobCalendarState.activeInput && dobCalendarState.activeInput.value);

    // Header
    var header = createEl('div', { className: 'ws-cal-header' });
    var prevBtn = createEl('button', { type: 'button', className: 'ws-cal-nav', textContent: '‹', title: '上一页' });
    var nextBtn = createEl('button', { type: 'button', className: 'ws-cal-nav', textContent: '›', title: '下一页' });

    var yearLabel = dobCalendarState.mode === 'years'
      ? (dobCalendarState.yearPageStart + ' - ' + Math.min(todayY, dobCalendarState.yearPageStart + 11) + '年')
      : (dobCalendarState.viewYear + '年 ▾');
    var yearBtn = createEl('button', {
      type: 'button',
      className: 'ws-cal-head-btn' + (dobCalendarState.mode === 'years' ? ' is-active' : ''),
      textContent: yearLabel,
      title: '切换年份矩阵'
    });
    var monthBtn = createEl('button', {
      type: 'button',
      className: 'ws-cal-head-btn' + (dobCalendarState.mode === 'months' ? ' is-active' : ''),
      textContent: dobCalendarState.viewMonth + '月 ▾',
      title: '切换月份矩阵'
    });

    yearBtn.addEventListener('click', function () {
      if (dobCalendarState.mode === 'years') {
        dobCalendarState.mode = 'days';
      } else {
        dobCalendarState.mode = 'years';
        dobCalendarState.yearPageStart = Math.max(1920, Math.min(todayY - 11, Math.floor(dobCalendarState.viewYear / 12) * 12));
      }
      renderDobCalendarContent();
    });
    monthBtn.addEventListener('click', function () {
      dobCalendarState.mode = dobCalendarState.mode === 'months' ? 'days' : 'months';
      renderDobCalendarContent();
    });

    prevBtn.addEventListener('click', function () {
      if (dobCalendarState.mode === 'years') {
        dobCalendarState.yearPageStart = Math.max(1920, dobCalendarState.yearPageStart - 12);
      } else if (dobCalendarState.mode === 'months') {
        dobCalendarState.viewYear = Math.max(1900, dobCalendarState.viewYear - 1);
      } else {
        dobCalendarState.viewMonth -= 1;
        if (dobCalendarState.viewMonth < 1) {
          dobCalendarState.viewMonth = 12;
          dobCalendarState.viewYear = Math.max(1900, dobCalendarState.viewYear - 1);
        }
      }
      renderDobCalendarContent();
    });
    nextBtn.addEventListener('click', function () {
      if (dobCalendarState.mode === 'years') {
        dobCalendarState.yearPageStart = Math.min(todayY - 11, dobCalendarState.yearPageStart + 12);
      } else if (dobCalendarState.mode === 'months') {
        dobCalendarState.viewYear = Math.min(todayY, dobCalendarState.viewYear + 1);
      } else {
        dobCalendarState.viewMonth += 1;
        if (dobCalendarState.viewMonth > 12) {
          dobCalendarState.viewMonth = 1;
          dobCalendarState.viewYear = Math.min(todayY, dobCalendarState.viewYear + 1);
        }
      }
      renderDobCalendarContent();
    });

    header.appendChild(prevBtn);
    header.appendChild(createEl('div', { className: 'ws-cal-selects' }, [yearBtn, monthBtn]));
    header.appendChild(nextBtn);
    pop.appendChild(header);

    if (dobCalendarState.mode === 'years') {
      var yearGrid = createEl('div', { className: 'ws-cal-year-grid' });
      var startY = dobCalendarState.yearPageStart;
      for (var yi = 0; yi < 12; yi++) {
        var yr = startY + yi;
        if (yr < 1900 || yr > todayY) continue;
        (function (targetYear) {
          var yBtn = createEl('button', {
            type: 'button',
            className: 'ws-cal-year-btn' + (targetYear === dobCalendarState.viewYear ? ' is-active' : ''),
            textContent: targetYear + '年'
          });
          yBtn.addEventListener('click', function () {
            dobCalendarState.viewYear = targetYear;
            if (dobCalendarState.viewYear === todayY && dobCalendarState.viewMonth > todayM) {
              dobCalendarState.viewMonth = todayM;
            }
            dobCalendarState.mode = 'months';
            renderDobCalendarContent();
          });
          yearGrid.appendChild(yBtn);
        })(yr);
      }
      pop.appendChild(yearGrid);
    } else if (dobCalendarState.mode === 'months') {
      var monthGrid = createEl('div', { className: 'ws-cal-month-grid' });
      for (var mi = 1; mi <= 12; mi++) {
        (function (targetMonth) {
          var isFutureMonth = dobCalendarState.viewYear > todayY || (dobCalendarState.viewYear === todayY && targetMonth > todayM);
          var mBtn = createEl('button', {
            type: 'button',
            className: 'ws-cal-month-btn' +
              (targetMonth === dobCalendarState.viewMonth ? ' is-active' : '') +
              (isFutureMonth ? ' is-disabled' : ''),
            textContent: targetMonth + '月'
          });
          if (isFutureMonth) {
            mBtn.disabled = true;
          } else {
            mBtn.addEventListener('click', function () {
              dobCalendarState.viewMonth = targetMonth;
              dobCalendarState.mode = 'days';
              renderDobCalendarContent();
            });
          }
          monthGrid.appendChild(mBtn);
        })(mi);
      }
      pop.appendChild(monthGrid);
    } else {
      var weekdays = createEl('div', { className: 'ws-cal-weekdays' });
      ['一', '二', '三', '四', '五', '六', '日'].forEach(function (wd) {
        weekdays.appendChild(createEl('span', { textContent: wd }));
      });
      pop.appendChild(weekdays);

      var daysGrid = createEl('div', { className: 'ws-cal-days' });
      var vy = dobCalendarState.viewYear;
      var vm = dobCalendarState.viewMonth;
      var firstDay = new Date(vy, vm - 1, 1).getDay(); // 0=Sun..6=Sat
      var leadEmpty = (firstDay + 6) % 7; // Monday-first
      var totalDays = new Date(vy, vm, 0).getDate();

      for (var eIdx = 0; eIdx < leadEmpty; eIdx++) {
        daysGrid.appendChild(createEl('span', { className: 'ws-cal-day is-empty' }));
      }

      for (var d = 1; d <= totalDays; d++) {
        (function (dayNum) {
          var isFuture = vy > todayY || (vy === todayY && vm > todayM) || (vy === todayY && vm === todayM && dayNum > todayD);
          var isSelected = Boolean(selected && selected.year === vy && selected.month === vm && selected.day === dayNum);
          var isToday = vy === todayY && vm === todayM && dayNum === todayD;
          var cls = 'ws-cal-day' +
            (isSelected ? ' is-selected' : '') +
            (isToday ? ' is-today' : '') +
            (isFuture ? ' is-disabled' : '');
          var btn = createEl('button', {
            type: 'button',
            className: cls,
            textContent: String(dayNum)
          });
          if (isFuture) {
            btn.disabled = true;
          } else {
            btn.addEventListener('click', function () {
              var iso = String(vy) + '-' + String(vm).padStart(2, '0') + '-' + String(dayNum).padStart(2, '0');
              var ageVal = computeAgeFromBirthDate(vy, vm, dayNum);
              var targetInput = dobCalendarState.activeInput;
              var targetAge = dobCalendarState.activeAgeInput;
              if (targetInput) {
                commitDobAndAge(targetInput, targetAge, iso, ageVal);
              }
              closeDobCalendar();
            });
          }
          daysGrid.appendChild(btn);
        })(d);
      }
      pop.appendChild(daysGrid);
    }

    // Footer shortcuts
    var footer = createEl('div', { className: 'ws-cal-footer' });
    var babyBtn = createEl('button', { type: 'button', className: 'ws-cal-foot-btn', textContent: '0岁(1个月前)' });
    babyBtn.addEventListener('click', function () {
      var dob0 = computeBirthDate(0);
      var parsed0 = parseFlexibleBirthDate(dob0);
      if (dobCalendarState.activeInput) {
        var age0 = parsed0 ? computeAgeFromBirthDate(parsed0.year, parsed0.month, parsed0.day) : 0;
        commitDobAndAge(dobCalendarState.activeInput, dobCalendarState.activeAgeInput, dob0, age0);
      }
      closeDobCalendar();
    });
    var closeBtn = createEl('button', { type: 'button', className: 'ws-cal-foot-btn', textContent: '关闭' });
    closeBtn.addEventListener('click', closeDobCalendar);
    footer.appendChild(babyBtn);
    footer.appendChild(closeBtn);
    pop.appendChild(footer);
  }

  function openDobCalendarFor(inputEl, ageInputEl) {
    if (!inputEl || typeof document === 'undefined' || !document.body) return;
    if (dobCalendarState.popover && dobCalendarState.activeInput === inputEl) {
      positionDobCalendar(dobCalendarState.popover, inputEl);
      return;
    }
    closeDobCalendar();

    var parsed = parseFlexibleBirthDate(inputEl.value);
    var now = new Date();
    if (parsed) {
      dobCalendarState.viewYear = parsed.year;
      dobCalendarState.viewMonth = parsed.month;
    } else {
      var ageVal = ageInputEl && ageInputEl.value ? Number(ageInputEl.value) : 30;
      var fallbackYear = Number.isFinite(ageVal) && ageVal >= 0 && ageVal <= 120
        ? now.getFullYear() - ageVal
        : now.getFullYear() - 30;
      dobCalendarState.viewYear = fallbackYear;
      dobCalendarState.viewMonth = now.getMonth() + 1;
    }
    dobCalendarState.mode = 'days';
    dobCalendarState.activeInput = inputEl;
    dobCalendarState.activeAgeInput = ageInputEl || null;

    var pop = createEl('div', {
      id: 'wsDobCalendarPopover',
      className: 'ws-cal-popover',
      role: 'dialog',
      'aria-label': '选择出生日期'
    });
    pop.addEventListener('mousedown', function (e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
    });
    document.body.appendChild(pop);
    dobCalendarState.popover = pop;

    renderDobCalendarContent();
    positionDobCalendar(pop, inputEl);

    if (!dobCalendarState.globalBound) {
      dobCalendarState.globalBound = true;
      document.addEventListener('mousedown', function (e) {
        if (!dobCalendarState.popover) return;
        var t = e && e.target;
        if (dobCalendarState.popover.contains(t)) return;
        if (dobCalendarState.activeInput && (t === dobCalendarState.activeInput || (t && t.closest && t.closest('.ws-dob-cal-btn')))) return;
        closeDobCalendar();
      }, true);
      document.addEventListener('keydown', function (e) {
        if (e && e.key === 'Escape' && dobCalendarState.popover) {
          closeDobCalendar();
        }
      });
    }
  }

  function initDobCalendarPickers() {
    if (typeof document === 'undefined') return;
    [
      { dobId: 'test1', ageId: 'userAgeId' },
      { dobId: 'test2', ageId: 'bbrAgeId' }
    ].forEach(function (pair) {
      var dobInput = document.getElementById(pair.dobId);
      if (!dobInput) return;
      var ageInput = document.getElementById(pair.ageId);

      // Unlock manual input
      if (typeof dobInput.removeAttribute === 'function') dobInput.removeAttribute('readonly');
      dobInput.readOnly = false;
      if (typeof dobInput.setAttribute === 'function') {
        dobInput.setAttribute('placeholder', 'yyyy-mm-dd');
        dobInput.setAttribute('inputmode', 'numeric');
        dobInput.setAttribute('maxlength', '10');
        dobInput.setAttribute('autocomplete', 'off');
      }

      if (dobInput.dataset && dobInput.dataset.wsCalBound === '1') return;
      if (dobInput.dataset) dobInput.dataset.wsCalBound = '1';

      // Intercept native Mobiscroll wheel triggers on capture phase while keeping input focusable/editable
      ['click', 'mousedown', 'touchstart'].forEach(function (evName) {
        dobInput.addEventListener(evName, function (e) {
          if (e && typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
          openDobCalendarFor(dobInput, ageInput);
        }, true);
      });
      dobInput.addEventListener('focus', function (e) {
        if (e && typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      }, true);

      // Manual typing compatibility
      dobInput.addEventListener('input', function () {
        var parsed = parseFlexibleBirthDate(dobInput.value);
        if (!parsed) return;
        syncAgeFromDobInput(dobInput, ageInput, parsed);
        if (dobCalendarState.popover && dobCalendarState.activeInput === dobInput) {
          dobCalendarState.viewYear = parsed.year;
          dobCalendarState.viewMonth = parsed.month;
          dobCalendarState.mode = 'days';
          renderDobCalendarContent();
        }
      });

      dobInput.addEventListener('blur', function () {
        var parsed = parseFlexibleBirthDate(dobInput.value);
        if (parsed && dobInput.value !== parsed.iso) {
          setInputValue(dobInput, parsed.iso);
          syncAgeFromDobInput(dobInput, ageInput, parsed);
        }
      });

      dobInput.addEventListener('keydown', function (e) {
        if (!e) return;
        if (e.key === 'Enter') {
          var parsed = parseFlexibleBirthDate(dobInput.value);
          if (parsed) {
            setInputValue(dobInput, parsed.iso);
            syncAgeFromDobInput(dobInput, ageInput, parsed);
          }
          closeDobCalendar();
        } else if (e.key === 'Escape') {
          closeDobCalendar();
        }
      });

      // Add calendar toggle button right after dobInput without changing parentNode
      var parent = dobInput.parentNode;
      if (parent && typeof parent.insertBefore === 'function' && (!parent.querySelector || !parent.querySelector('.ws-dob-cal-btn[data-ws-for="' + pair.dobId + '"]'))) {
        var calBtn = createEl('button', {
          type: 'button',
          className: 'ws-dob-cal-btn',
          'data-ws-for': pair.dobId,
          title: '打开日历选择生日',
          'aria-label': '打开日历选择生日'
        }, [
          createEl('span', { textContent: '📅', 'aria-hidden': 'true' })
        ]);
        calBtn.addEventListener('click', function (e) {
          if (e && typeof e.preventDefault === 'function') e.preventDefault();
          if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
          if (dobCalendarState.popover && dobCalendarState.activeInput === dobInput) {
            closeDobCalendar();
          } else {
            openDobCalendarFor(dobInput, ageInput);
          }
        });
        parent.insertBefore(calBtn, dobInput.nextSibling || null);
      }
    });
  }

  function setupInlineCustomerSuggestions() {
    var configs = [
      { inputId: 'userNameId', listSelector: '.userCustomerListCss', boxId: 'wsUserCustomerSuggestDiv' },
      { inputId: 'bbrNameId', listSelector: '.bbrCustomerListCss', boxId: 'wsBbrCustomerSuggestDiv' }
    ];

    configs.forEach(function (cfg) {
      var input = document.getElementById(cfg.inputId);
      var nativeList = document.querySelector(cfg.listSelector);
      if (!input || !nativeList) return;

      var hostTd = input.closest ? input.closest('td') : input.parentElement;
      if (!hostTd) return;

      var box = document.getElementById(cfg.boxId);
      if (!box) {
        box = createEl('div', { id: cfg.boxId, className: 'ws-customer-suggest-div ws-hidden' });
        hostTd.appendChild(box);
      }

      function isHiddenNode(el) {
        if (!el) return true;
        if (el.hidden) return true;
        if (el.style && el.style.display === 'none') return true;
        var st = el.getAttribute ? (el.getAttribute('style') || '') : '';
        return /display\s*:\s*none/i.test(st);
      }

      function collectItems() {
        if (isHiddenNode(nativeList)) {
          return [];
        }
        var items = [];
        var seen = new Set();
        var liNodes = nativeList.querySelectorAll ? nativeList.querySelectorAll('li') : [];
        var candidates = [];

        if (liNodes && liNodes.length > 0) {
          Array.prototype.forEach.call(liNodes, function (li) {
            if (!li || isHiddenNode(li)) return;
            if (li.querySelector && li.querySelector('li')) return;
            candidates.push(li);
          });
        } else {
          var anchorNodes = nativeList.querySelectorAll ? nativeList.querySelectorAll('a') : [];
          if (anchorNodes && anchorNodes.length > 0) {
            candidates = Array.prototype.slice.call(anchorNodes);
          } else {
            // Unwrap single wrapper container(s) (e.g. .userCustomerListCss > div > div*N)
            var container = nativeList;
            var depth = 0;
            while (
              container &&
              container.children &&
              container.children.length === 1 &&
              container.children[0] &&
              container.children[0].children &&
              container.children[0].children.length > 0 &&
              depth < 4
            ) {
              container = container.children[0];
              depth++;
            }
            if (container && container.children && container.children.length > 0) {
              Array.prototype.forEach.call(container.children, function (child) {
                if (!child || isHiddenNode(child)) return;
                if (child.tagName === 'UL' || child.tagName === 'OL') return;
                candidates.push(child);
              });
            } else if (nativeList.querySelectorAll) {
              candidates = Array.prototype.slice.call(nativeList.querySelectorAll('div, p'));
            }
          }
        }

        candidates.forEach(function (el) {
          if (!el || isHiddenNode(el)) return;
          var txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt || seen.has(txt)) return;
          seen.add(txt);
          items.push({ el: el, text: txt });
        });
        return items;
      }

      function syncBox() {
        if (typeof document === 'undefined') return;
        var items = collectItems();
        box.innerHTML = '';
        if (Array.isArray(box.children)) box.children.length = 0;
        if (items.length === 0) {
          if (box.classList) box.classList.add('ws-hidden');
          return;
        }
        if (box.classList) box.classList.remove('ws-hidden');
        box.appendChild(createEl('span', {
          className: 'ws-customer-suggest-label',
          textContent: '联想客户'
        }));
        items.forEach(function (item) {
          var btn = createEl('button', {
            type: 'button',
            className: 'ws-customer-suggest-chip',
            textContent: item.text
          });
          btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            safeClickElement(item.el);
            setTimeout(syncBox, 30);
          });
          box.appendChild(btn);
        });
      }

      if (!nativeList.dataset || nativeList.dataset.wsSuggestBound !== '1') {
        if (nativeList.dataset) nativeList.dataset.wsSuggestBound = '1';
        if (typeof MutationObserver !== 'undefined') {
          var obs = new MutationObserver(syncBox);
          obs.observe(nativeList, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ['style', 'class']
          });
        }
        input.addEventListener('input', function () {
          setTimeout(syncBox, 30);
        });
      }

      syncBox();
    });
  }

  function enhanceCustomerStep() {
    var container = document.querySelector('.main_contain');
    if (!container) return;

    // Tag native form cards and composite cells idempotently without relocating nodes
    container.querySelectorAll('.man_news').forEach(function (card) {
      if (card.querySelector('#userNameId')) card.classList.add('ws-card-applicant');
      else if (card.querySelector('#bbrNameId') || card.querySelector('#customerRelationId')) card.classList.add('ws-card-insured');
      else if (card.querySelector('#bbrRemarkId') || card.querySelector('#boolBank')) card.classList.add('ws-card-remark');
    });

    ['test1', 'test2'].forEach(function (id) {
      var inp = document.getElementById(id);
      var td = inp && inp.closest('td');
      if (td) td.classList.add('ws-dob-cell');
    });
    initDobCalendarPickers();
    setupInlineCustomerSuggestions();

    container.querySelectorAll('.customer_group_content, .customer_act_content').forEach(function (box) {
      var td = box.closest('td');
      if (td) td.classList.add('ws-select-row-cell');
    });

    var nextTap = container.querySelector('.next_tap');
    if (nextTap) {
      var actP = nextTap.closest('p');
      if (actP) actP.classList.add('ws-form-actions');
    }

    var moreInsured = container.querySelector('.write_more1, .shou_write1');
    if (moreInsured) {
      var moreP = moreInsured.closest('p');
      if (moreP) moreP.classList.add('ws-card-more-row');
    }

    if (!document.getElementById('wsCustomerStepHeader')) {
      var directData = readDirectProductData();
      var stepSubText = directData
        ? '产品直通车：填写投保人与被保险人基础信息后，将自动定位所选产品配置'
        : '填写投保人与被保险人基础信息，随后进入产品配置与利益演示';
      var stepHeader = createEl('div', { id: 'wsCustomerStepHeader', className: 'ws-step-header' }, [
        createEl('div', { className: 'ws-step-header-left' }, [
          createEl('span', { className: 'ws-step-pill', textContent: 'STEP 1 / 4' }),
          createEl('div', {}, [
            createEl('h2', { textContent: '客户信息录入' }),
            createEl('p', { textContent: stepSubText })
          ])
        ]),
        createEl('span', { id: 'wsRelationStatus', className: 'ws-relation-status' })
      ]);
      container.insertBefore(stepHeader, container.firstChild);
    }

    var relTd = document.getElementById('customerRelationId');
    if (relTd && !relTd.dataset.wsRelBound) {
      relTd.dataset.wsRelBound = '1';
      relTd.addEventListener('change', updateRelationStatus);
      relTd.addEventListener('click', function () {
        setTimeout(updateRelationStatus, 0);
      });
      var relObs = new MutationObserver(function () {
        updateRelationStatus();
      });
      relObs.observe(relTd, { childList: true, attributes: true, subtree: true });
    }
    updateRelationStatus();

    var bar = document.getElementById('wsCustomerPresetsBar');
    if (!bar) {
      bar = createEl('div', { id: 'wsCustomerPresetsBar', className: 'ws-helper-bar' });
      var hdrEl = document.getElementById('wsCustomerStepHeader');
      if (hdrEl && hdrEl.parentNode === container) {
        hdrEl.insertAdjacentElement('afterend', bar);
      } else {
        container.insertBefore(bar, container.firstChild);
      }
    } else {
      return;
    }

    function renderBar(customPresets) {
      bar.innerHTML = '';
      bar.appendChild(createEl('span', { className: 'ws-helper-label', textContent: 'WonderSIS 快捷填表' }));

      BUILTIN_PRESETS.forEach(function (preset) {
        var btn = createEl('button', {
          type: 'button',
          className: 'ws-chip-btn',
          textContent: preset.label
        });
        btn.addEventListener('click', function () {
          applyCustomerPreset(preset);
        });
        bar.appendChild(btn);
      });

      (customPresets || []).forEach(function (cp) {
        var chip = createEl('button', {
          type: 'button',
          className: 'ws-chip-btn'
        });
        chip.appendChild(document.createTextNode(cp.label));
        var del = createEl('span', { className: 'ws-chip-del', textContent: '×', title: '删除模板' });
        del.addEventListener('click', function (e) {
          e.stopPropagation();
          var next = customPresets.filter(function (x) { return x.id !== cp.id; });
          Settings.storageSet(PRESETS_KEY, next).then(function () {
            renderBar(next);
            toast('已删除自定义客户模板', 'info');
          });
        });
        chip.appendChild(del);
        chip.addEventListener('click', function () {
          applyCustomerPreset(cp);
        });
        bar.appendChild(chip);
      });

      var remarkBtn = createEl('button', {
        type: 'button',
        className: 'ws-chip-btn',
        textContent: '一键生成备注'
      });
      remarkBtn.addEventListener('click', function () {
        var bName = (document.getElementById('bbrNameId') && document.getElementById('bbrNameId').value) ||
                    (document.getElementById('userNameId') && document.getElementById('userNameId').value) || '客户';
        var bAge = (document.getElementById('bbrAgeId') && document.getElementById('bbrAgeId').value) ||
                   (document.getElementById('userAgeId') && document.getElementById('userAgeId').value) || '';
        var dateStr = new Date().toISOString().slice(0, 10);
        setInputValue(document.getElementById('bbrRemarkId'), bName + '_' + bAge + '岁_' + dateStr);
        toast('已生成建议书备注', 'success');
      });
      bar.appendChild(remarkBtn);

      var saveBtn = createEl('button', {
        type: 'button',
        className: 'ws-chip-btn ws-chip-action',
        textContent: '+ 保存当前为模板'
      });
      saveBtn.addEventListener('click', function () {
        var tName = (document.getElementById('userNameId') && document.getElementById('userNameId').value.trim()) || '自定义客户';
        var tAge = parseInt((document.getElementById('userAgeId') && document.getElementById('userAgeId').value) || '30', 10);
        var tFemale = document.getElementById('t_f') && document.getElementById('t_f').checked;
        var tJobName = (document.getElementById('jobId1') && document.getElementById('jobId1').value) || '';
        var tJobCode = (document.getElementById('jobId') && document.getElementById('jobId').value) || '';

        var relIdx = 0;
        for (var i = 0; i <= 4; i++) {
          var rel = document.getElementById('relatin_b_' + i);
          if (rel && rel.checked) { relIdx = i; break; }
        }

        var bName = document.getElementById('bbrNameId') ? document.getElementById('bbrNameId').value.trim() : tName;
        var bAge = document.getElementById('bbrAgeId') ? parseInt(document.getElementById('bbrAgeId').value || String(tAge), 10) : tAge;
        var bFemale = document.getElementById('b_f') && document.getElementById('b_f').checked;
        var bJobName = document.getElementById('bbrjobId1') ? document.getElementById('bbrjobId1').value : tJobName;
        var bJobCode = document.getElementById('bbrjobId') ? document.getElementById('bbrjobId').value : tJobCode;

        var newPreset = {
          id: 'custom_' + Date.now(),
          label: tName + '·' + tAge + '岁' + (tFemale ? '女' : '男'),
          relation: relIdx,
          tName: tName,
          tAge: Number.isFinite(tAge) ? tAge : 30,
          tGender: tFemale ? 'F' : 'M',
          tJobName: tJobName,
          tJobCode: tJobCode,
          bName: bName,
          bAge: Number.isFinite(bAge) ? bAge : 30,
          bGender: bFemale ? 'F' : 'M',
          bJobName: bJobName,
          bJobCode: bJobCode
        };

        var next = (customPresets || []).concat([newPreset]).slice(-8);
        Settings.storageSet(PRESETS_KEY, next).then(function () {
          renderBar(next);
          toast('已保存客户模板：' + newPreset.label, 'success');
        });
      });
      bar.appendChild(saveBtn);
    }

    if (Settings && Settings.storageGet) {
      Settings.storageGet(PRESETS_KEY, []).then(renderBar);
    } else {
      renderBar([]);
    }

    // Observe occupation picker modal
    if (!document.body.dataset.wsJobObserverAttached) {
      document.body.dataset.wsJobObserverAttached = '1';
      var jobObserver = new MutationObserver(function () {
        var modal = document.querySelector('.job_tankuang');
        if (modal) enhanceOccupationModal(modal);
      });
      jobObserver.observe(document.body, { childList: true, subtree: true });
    }

    hydratePoiQuickProposalFromStorage(function (quickPayload) {
      if (quickPayload) {
        applyQuickProposalOnCustomer(quickPayload);
        return;
      }
      hydrateAiAutofillPlanFromStorage(function (aiPlan) {
        if (aiPlan) {
          applyAiPlanOnCustomer(aiPlan);
        }
      });
    });
  }

  function getVisibleCategoryTabs(tagsEl) {
    if (!tagsEl) return [];
    var result = [];
    tagsEl.querySelectorAll('li[data-categorycode]').forEach(function (tabLi) {
      if (tabLi.hidden) return;
      var st = tabLi.getAttribute('style') || '';
      if (tabLi.style.display === 'none' || /display\s*:\s*none/i.test(st)) return;

      var code = (tabLi.getAttribute('data-categorycode') || '').trim();
      if (!code) return;

      var aEl = tabLi.querySelector('a');
      var spanEl = aEl ? aEl.querySelector('span') : null;
      var badgeText = spanEl ? (spanEl.textContent || '').trim() : '';
      var badgeBg = spanEl ? (spanEl.style.backgroundImage || spanEl.style.background || '') : '';

      var name = '';
      if (aEl) {
        Array.prototype.forEach.call(aEl.childNodes, function (node) {
          if (node !== spanEl) name += (node.textContent || '');
        });
      }
      name = name.trim() || (tabLi.textContent || '').trim();

      result.push({
        code: code,
        name: name,
        badgeText: badgeText,
        badgeBg: badgeBg,
        tabEl: tabLi
      });
    });
    return result;
  }

  function snapshotProductList(listsEl) {
    if (!listsEl) return { items: [], emptyMessage: '' };
    var items = [];
    listsEl.querySelectorAll('li[data-code]').forEach(function (li) {
      var clone = li.cloneNode(true);
      clone.classList.remove('active', 'bg_gray', 'ws-hidden', 'ws-card-active', 'ws-card-dimmed');
      if (typeof clone.removeAttribute === 'function') clone.removeAttribute('onclick');
      var oldFav = clone.querySelector('.ws-fav-btn');
      if (oldFav && oldFav.parentNode) oldFav.parentNode.removeChild(oldFav);
      items.push(clone);
    });

    var emptyMessage = '';
    if (items.length === 0) {
      var fallbackLi = listsEl.querySelector('li');
      if (fallbackLi) {
        emptyMessage = (fallbackLi.textContent || '').trim();
      }
    }
    return { items: items, emptyMessage: emptyMessage };
  }

  function pruneEmptySubListPlaceholders(subListEl) {
    if (!subListEl || !subListEl.children) return;
    Array.prototype.slice.call(subListEl.children).forEach(function (child) {
      if (!child || child.tagName !== 'DIV') return;
      if (child.classList && (child.classList.contains('product-item-info') || child.classList.contains('info'))) return;
      var hasText = Boolean((child.textContent || '').trim());
      var hasChildren = typeof child.querySelector === 'function'
        ? Boolean(child.querySelector('*'))
        : Boolean(child.children && child.children.length > 0);
      if (!hasText && !hasChildren && child.parentNode) {
        child.parentNode.removeChild(child);
      }
    });
  }

  function hasSubListContent(subListEl) {
    if (!subListEl) return false;
    var hasText = Boolean((subListEl.textContent || '').trim());
    var hasChildren = Boolean(subListEl.children && subListEl.children.length > 0);
    if (!hasText && !hasChildren) return false;
    if (subListEl.children && subListEl.children.length > 0) {
      for (var i = 0; i < subListEl.children.length; i++) {
        var child = subListEl.children[i];
        if (!child) continue;
        if (child.classList && (child.classList.contains('product-item-info') || child.classList.contains('info'))) return true;
        if ((child.textContent || '').trim()) return true;
        if (child.children && child.children.length > 0) return true;
      }
      return false;
    }
    return hasText;
  }

  function getSubListSignature(subListEl, cardLi) {
    var code = cardLi ? (cardLi.getAttribute('data-code') || '').trim() : '';
    var txt = (subListEl && subListEl.textContent || '').replace(/\s+/g, ' ').trim();
    return code + '::' + txt;
  }

  function setExpandedCardState(sectionsRoot, activeCardLi) {
    if (!sectionsRoot) return;
    sectionsRoot.querySelectorAll('ul.ws-category-grid > li[data-code]').forEach(function (li) {
      li.classList.remove('active');
      li.classList.remove('bg_gray');
      if (!activeCardLi) {
        li.classList.remove('ws-card-active');
        li.classList.remove('ws-card-dimmed');
      } else if (li === activeCardLi) {
        li.classList.add('ws-card-active');
        li.classList.remove('ws-card-dimmed');
      } else {
        li.classList.remove('ws-card-active');
        li.classList.add('ws-card-dimmed');
      }
    });
  }

  function mountSubListIntoSection(sectionsRoot, subListEl, cardLi) {
    if (!sectionsRoot || !subListEl || !cardLi) return false;
    pruneEmptySubListPlaceholders(subListEl);
    if (!hasSubListContent(subListEl)) return false;

    var grid = cardLi.closest('ul.ws-category-grid');
    if (!grid) return false;

    var subSig = getSubListSignature(subListEl, cardLi);
    var existingMounted = sectionsRoot.querySelector('.product_sub_list_tab');
    if (existingMounted && existingMounted !== subListEl && existingMounted.parentNode === grid && existingMounted._wsSubSig === subSig) {
      subListEl._wsStaleSub = true;
      setExpandedCardState(sectionsRoot, cardLi);
      return true;
    }

    sectionsRoot.querySelectorAll('.product_sub_list_tab').forEach(function (el) {
      if (el !== subListEl && el.parentNode) el.parentNode.removeChild(el);
    });

    subListEl._wsSubSig = subSig;

    setExpandedCardState(sectionsRoot, cardLi);

    var visibleLis = Array.prototype.filter.call(
      grid.querySelectorAll(':scope > li[data-code]'),
      function (el) { return !el.classList.contains('ws-hidden'); }
    );
    var idx = visibleLis.indexOf(cardLi);
    if (idx === -1) {
      grid.appendChild(subListEl);
      return true;
    }
    var rowEndIdx = Math.min(visibleLis.length - 1, Math.floor(idx / 3) * 3 + 2);
    var anchor = visibleLis[rowEndIdx];
    if (anchor && anchor.nextSibling) {
      grid.insertBefore(subListEl, anchor.nextSibling);
    } else {
      grid.appendChild(subListEl);
    }
    return true;
  }

  var isSyncingProductExpress = false;
  var productExpressObserver = null;
  var lastExpressCacheSig = '';

  function readFavoriteProductsSync() {
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        var raw = localStorage.getItem(FAVORITES_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      }
    } catch (e) {}
    return [];
  }

  function saveFavoriteProducts(arr) {
    var clean = Array.isArray(arr)
      ? arr.map(function (c) { return String(c || '').trim(); }).filter(Boolean)
      : [];
    if (Settings && Settings.storageSet) {
      Settings.storageSet(FAVORITES_KEY, clean);
    }
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(clean));
      }
    } catch (e) {}
    try {
      if (typeof window !== 'undefined' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsFavoriteProducts) {
        window.webkit.messageHandlers.wsFavoriteProducts.postMessage({ action: 'save', favorites: clean });
      }
    } catch (e2) {}
    return clean;
  }

  function hydrateFavoriteProducts(callback) {
    var localArr = readFavoriteProductsSync();
    if (Settings && Settings.storageGet) {
      Settings.storageGet(FAVORITES_KEY, []).then(function (arr) {
        var list = Array.isArray(arr) && arr.length > 0 ? arr : localArr;
        if (list.length > 0 && localArr.length === 0) {
          try {
            if (typeof localStorage !== 'undefined' && localStorage) {
              localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
            }
          } catch (e) {}
        }
        callback(list || []);
      });
      return;
    }
    callback(localArr);
  }

  function shouldDefaultOnlyFavorites(favoritesSet, isDirectFlow) {
    if (isDirectFlow || !isProFavoritesAllowed()) return false;
    return Boolean(favoritesSet && Object.keys(favoritesSet).length > 0);
  }

  function getExpressProductState(rsjd) {
    if (!rsjd) return { favoritesSet: {}, onlyFavorites: false, tabCache: {}, loadingTab: null, loadTimer: null, pendingClick: null, renderedSig: '' };
    if (!rsjd._wsExpressState) {
      var st = {
        favoritesSet: {},
        onlyFavorites: false,
        _wsOnlyFavUserToggled: false,
        tabCache: {},
        loadingTab: null,
        loadTimer: null,
        pendingClick: null,
        renderedSig: ''
      };
      readFavoriteProductsSync().forEach(function (c) { st.favoritesSet[c] = true; });
      if (shouldDefaultOnlyFavorites(st.favoritesSet, Boolean(readPoiQuickProposal()))) {
        st.onlyFavorites = true;
      }
      rsjd._wsExpressState = st;
    }
    return rsjd._wsExpressState;
  }

  function isProFavoritesAllowed() {
    var ac = root && root.WonderSIS && root.WonderSIS.AccountClient;
    if (!ac || typeof ac.getCachedSnapshot !== 'function' || typeof ac.isProposalProAllowed !== 'function') {
      return true;
    }
    var snap = ac.getCachedSnapshot();
    if (!snap || !snap.entitlements) return true;
    return Boolean(ac.isProposalProAllowed(snap));
  }

  function wireExpressFavButton(li, favKey, expressState, onToggle) {
    if (!li || !favKey) return;
    var existingFav = li.querySelector('.ws-fav-btn');
    if (!isProFavoritesAllowed()) {
      if (existingFav && existingFav.parentNode) existingFav.parentNode.removeChild(existingFav);
      return;
    }
    var isFav = Boolean(expressState.favoritesSet[favKey]);
    if (!existingFav) {
      var favBtn = createEl('button', {
        type: 'button',
        className: 'ws-fav-btn' + (isFav ? ' ws-fav-on' : ''),
        title: '收藏常用产品（保单检视补充时将优先/仅展示已收藏产品）',
        textContent: isFav ? '★' : '☆'
      });
      favBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (expressState.favoritesSet[favKey]) delete expressState.favoritesSet[favKey];
        else expressState.favoritesSet[favKey] = true;
        var nextFav = Boolean(expressState.favoritesSet[favKey]);
        favBtn.classList.toggle('ws-fav-on', nextFav);
        favBtn.textContent = nextFav ? '★' : '☆';
        saveFavoriteProducts(Object.keys(expressState.favoritesSet));
        if (typeof onToggle === 'function') onToggle();
      });
      li.appendChild(favBtn);
    } else {
      if (existingFav.classList.contains('ws-fav-on') !== isFav) {
        existingFav.classList.toggle('ws-fav-on', isFav);
      }
      var nextTxt = isFav ? '★' : '☆';
      if (existingFav.textContent !== nextTxt) existingFav.textContent = nextTxt;
    }
  }

  function decorateExpressCard(li, expressState, onFavToggle) {
    var code = String(li.getAttribute('data-code') || '').trim();
    var titleEl = li.querySelector('.product_txt');
    var titleText = String(titleEl ? titleEl.textContent : li.textContent || '').replace(/\s+/g, ' ').trim();
    var isEmpty = !code && !titleText;
    if (isEmpty) return { isEmpty: true, code: '', titleText: '', favKey: '' };

    if (!li.classList.contains('ws-express-card')) {
      li.classList.add('ws-express-card');
    }
    if (!li.querySelector('.ws-express-card-footer')) {
      var footer = createEl('div', { className: 'ws-express-card-footer' });
      footer.appendChild(createEl('span', {
        className: 'ws-express-card-code',
        textContent: code || '产品组合'
      }));
      var actionWrap = createEl('span', { className: 'ws-express-card-action' }, [
        createEl('span', { textContent: '选择产品' })
      ]);
      var arrowImg = li.querySelector('img');
      if (arrowImg && arrowImg.parentNode !== actionWrap) {
        actionWrap.appendChild(arrowImg);
      }
      footer.appendChild(actionWrap);
      li.appendChild(footer);
    }
    var favKey = code || titleText;
    wireExpressFavButton(li, favKey, expressState, onFavToggle);
    return { isEmpty: false, code: code, titleText: titleText, favKey: favKey };
  }

  function collectVisibleExpressTabs(rsjd) {
    var tabs = [];
    if (!rsjd) return tabs;
    var tabEls = rsjd.querySelectorAll('.contentProcess > div');
    tabEls.forEach(function (tabEl, idx) {
      var name = String(tabEl.textContent || '').replace(/\s+/g, '').trim();
      if (!name || tabEl.classList.contains('ws-empty-tab')) return;
      tabs.push({ el: tabEl, name: name, idx: idx });
    });
    return tabs;
  }

  function syncProductExpressState() {
    if (typeof document === 'undefined' || !document) return;
    if (isSyncingProductExpress) return;
    isSyncingProductExpress = true;
    var rsjd = null;
    var listsEl = null;

    try {
      rsjd = document.getElementById('rsjdId') || document.querySelector('.contentChild') || document.body;
      var expressState = getExpressProductState(rsjd);
      var processEls = rsjd ? rsjd.querySelectorAll('.contentProcess') : [];
      processEls.forEach(function (proc) {
        var hasText = String(proc.textContent || '').trim().length > 0;
        if (proc.classList.contains('ws-empty-process') !== !hasText) {
          proc.classList.toggle('ws-empty-process', !hasText);
        }
        if (hasText) {
          Array.prototype.forEach.call(proc.children || [], function (tab) {
            var tabText = String(tab.textContent || '').trim();
            var hasImg = Boolean(tab.querySelector && tab.querySelector('img'));
            var shouldHideTab = !tabText && !hasImg;
            if (tab.classList && tab.classList.contains('ws-empty-tab') !== shouldHideTab) {
              tab.classList.toggle('ws-empty-tab', shouldHideTab);
            }
          });
        }
      });

      listsEl = document.querySelector('ul.product_lists');
      var toolbar = document.getElementById('wsProductExpressToolbar');
      var searchInp = toolbar ? toolbar.querySelector('.ws-product-search-input') : null;
      var resetBtn = toolbar ? toolbar.querySelector('.ws-filter-reset-btn') : null;
      var favFilterBtn = document.getElementById('wsProductExpressFavBtn');
      var toolbarCount = toolbar ? toolbar.querySelector('.ws-kpi-sub') : null;
      var headerBadge = document.getElementById('wsProductExpressCountBadge');
      var emptyState = document.getElementById('wsProductExpressEmpty');
      var sectionsRoot = document.getElementById('wsProductExpressSections');

      var query = searchInp ? String(searchInp.value || '').trim().toLowerCase() : '';
      var hasFilter = Boolean(query || expressState.onlyFavorites);
      if (resetBtn && Boolean(resetBtn.disabled) !== !query) {
        resetBtn.disabled = !query;
      }
      if (favFilterBtn && favFilterBtn.classList.contains('ws-chip-active') !== expressState.onlyFavorites) {
        favFilterBtn.classList.toggle('ws-chip-active', expressState.onlyFavorites);
      }

      var totalCount = 0;
      var visibleCount = 0;
      var visibleTabs = collectVisibleExpressTabs(rsjd);
      var shouldExpandTabs = visibleTabs.length > 1;

      if (listsEl) {
        var expressQuickPayload = rsjd && rsjd._wsExpressQuickPayload;
          if (expressQuickPayload && !rsjd._wsExpressTabApplied && expressQuickPayload.expressTab) {
          if (expressState.queueClickTimer) {
            clearTimeout(expressState.queueClickTimer);
            expressState.queueClickTimer = null;
            expressState.loadingTab = null;
          }
          for (var ti = 0; ti < visibleTabs.length; ti++) {
            var tabInfo = visibleTabs[ti];
            if (tabInfo.name.indexOf(expressQuickPayload.expressTab) !== -1) {
              rsjd._wsExpressTabApplied = true;
              if (!tabInfo.el.classList.contains('processact')) {
                (function (targetTab) {
                  setTimeout(function () { safeClickElement(targetTab); }, 0);
                })(tabInfo.el);
                return;
              }
              break;
            }
          }
        }

        var items = Array.prototype.filter.call(listsEl.children || [], function (el) {
          return el.tagName === 'LI';
        });

        var preferredSearch = expressQuickPayload && (expressQuickPayload.productCode || expressQuickPayload.searchHint);
        if (expressQuickPayload && !rsjd._wsExpressHintApplied && preferredSearch && searchInp && !searchInp.value && items.length > 0) {
          var hintLow = String(preferredSearch).toLowerCase();
          var anyHit = items.some(function (li) {
            var c = String(li.getAttribute('data-code') || '').trim();
            var tEl = li.querySelector('.product_txt');
            var tTxt = String(tEl ? tEl.textContent : li.textContent || '').replace(/\s+/g, ' ').trim();
            return (c || tTxt) && (tTxt + ' ' + c).toLowerCase().indexOf(hintLow) !== -1;
          });
          rsjd._wsExpressHintApplied = true;
          if (anyHit) {
            searchInp.value = preferredSearch;
            query = hintLow;
            hasFilter = true;
            if (resetBtn && resetBtn.disabled) resetBtn.disabled = false;
          }
        }

        var activeTabEl = rsjd ? rsjd.querySelector('.contentProcess > div.processact') : null;
        if (!activeTabEl && visibleTabs.length > 0) activeTabEl = visibleTabs[0].el;
        var activeTabName = activeTabEl ? String(activeTabEl.textContent || '').replace(/\s+/g, '').trim() : '';
        var cachedProductsForTab = [];
        var validLis = [];

        items.forEach(function (li) {
          var info = decorateExpressCard(li, expressState, function () {
            syncProductExpressState();
          });

          if (li.classList.contains('ws-empty-item') !== info.isEmpty) {
            li.classList.toggle('ws-empty-item', info.isEmpty);
          }
          if (info.isEmpty) {
            if (li.classList.contains('ws-card-hidden')) {
              li.classList.remove('ws-card-hidden');
            }
            return;
          }

          if (!li.dataset.wsLastExpressBound && typeof li.addEventListener === 'function') {
            li.dataset.wsLastExpressBound = '1';
            li.addEventListener('click', function () {
              try {
                if (typeof localStorage !== 'undefined' && localStorage) {
                  localStorage.setItem('ws_last_express_product_v1', JSON.stringify({
                    code: info.code,
                    name: info.titleText,
                    ts: Date.now()
                  }));
                }
              } catch (e) {}
            });
          }

          validLis.push(li);
          if (activeTabName && info.titleText) {
            cachedProductsForTab.push({ code: info.code, name: info.titleText });
          }

          var haystack = (info.titleText + ' ' + info.code).toLowerCase();
          var matchQ = !query || haystack.indexOf(query) !== -1;
          var matchF = !expressState.onlyFavorites || Boolean(expressState.favoritesSet[info.favKey]);
          var matched = matchQ && matchF;
          if (li.classList.contains('ws-card-hidden') !== !matched) {
            li.classList.toggle('ws-card-hidden', !matched);
          }
          if (!shouldExpandTabs) {
            totalCount += 1;
            if (matched) visibleCount += 1;
          }
        });

        if (shouldExpandTabs && activeTabName && validLis.length > 0) {
          expressState.tabCache[activeTabName] = validLis.map(function (li) {
            return typeof li.cloneNode === 'function' ? li.cloneNode(true) : li;
          });
          if (expressState.loadingTab === activeTabName) {
            expressState.loadingTab = null;
            if (expressState.loadTimer) {
              clearTimeout(expressState.loadTimer);
              expressState.loadTimer = null;
            }
          }
        }

        // Handle pending click on an expanded card after its tab finishes loading
        if (expressState.pendingClick && expressState.pendingClick.tabName === activeTabName && validLis.length > 0) {
          var pending = expressState.pendingClick;
          expressState.pendingClick = null;
          var nativeLi = null;
          for (var vi = 0; vi < validLis.length; vi++) {
            var vLi = validLis[vi];
            var vCode = String(vLi.getAttribute('data-code') || '').trim();
            var vTitleEl = vLi.querySelector('.product_txt');
            var vTitle = String(vTitleEl ? vTitleEl.textContent : vLi.textContent || '').replace(/\s+/g, ' ').trim();
            if ((pending.code && vCode === pending.code) || (!pending.code && pending.titleText && vTitle === pending.titleText)) {
              nativeLi = vLi;
              break;
            }
          }
          if (nativeLi && typeof nativeLi.click === 'function') {
            setTimeout(function () { safeClickElement(nativeLi); }, 0);
          }
        }

        if (activeTabName && cachedProductsForTab.length > 0 && typeof localStorage !== 'undefined' && localStorage) {
          try {
            var nextTabJson = JSON.stringify(cachedProductsForTab);
            var sig = activeTabName + '::' + nextTabJson;
            var prevRaw = localStorage.getItem('ws_express_products_cache_v1');
            if (!prevRaw || sig !== lastExpressCacheSig) {
              var cacheMap = prevRaw ? JSON.parse(prevRaw) : {};
              if (!cacheMap || typeof cacheMap !== 'object') cacheMap = {};
              if (JSON.stringify(cacheMap[activeTabName] || null) !== nextTabJson) {
                cacheMap[activeTabName] = cachedProductsForTab;
                localStorage.setItem('ws_express_products_cache_v1', JSON.stringify(cacheMap));
                try {
                  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.set === 'function') {
                    chrome.storage.local.set({ ws_express_products_cache_v1: cacheMap });
                  }
                } catch (extErr) {
                  // Ignore extension storage errors
                }
                try {
                  if (typeof window !== 'undefined' && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsExpressProducts) {
                    window.webkit.messageHandlers.wsExpressProducts.postMessage({ action: 'save', cache: cacheMap });
                  }
                } catch (iosErr) {
                  // Ignore native bridge errors
                }
              }
              lastExpressCacheSig = sig;
            }
          } catch (e) {
            // Ignore storage errors
          }
        }

        if (shouldExpandTabs && sectionsRoot) {
          if (rsjd && !rsjd.classList.contains('ws-express-tabs-expanded')) {
            rsjd.classList.add('ws-express-tabs-expanded');
          }
          sectionsRoot.hidden = false;
          if (sectionsRoot.style) sectionsRoot.style.display = '';

          // Build signature so we don't rebuild DOM unnecessarily
          var renderSig = visibleTabs.map(function (t) {
            var snap = expressState.tabCache[t.name];
            return t.name + ':' + (snap ? snap.length : 'loading');
          }).join('|');

          if (expressState.renderedSig !== renderSig) {
            expressState.renderedSig = renderSig;
            sectionsRoot.innerHTML = '';

            visibleTabs.forEach(function (tabItem) {
              var snap = expressState.tabCache[tabItem.name];
              var sec = createEl('section', {
                className: 'ws-express-section',
                'data-express-tab': tabItem.name
              });
              var secHeader = createEl('div', { className: 'ws-express-section-header' }, [
                createEl('div', { className: 'ws-category-title-wrap' }, [
                  createEl('span', { className: 'ws-category-pill', textContent: '分类' }),
                  createEl('h3', { className: 'ws-category-title', textContent: tabItem.name })
                ]),
                createEl('span', { className: 'ws-category-count', textContent: snap ? (snap.length + ' 项') : '加载中' })
              ]);
              sec.appendChild(secHeader);

              if (!snap) {
                sec.appendChild(createEl('div', {
                  className: 'ws-category-loading',
                  textContent: '正在加载该分类产品...'
                }));
              } else if (snap.length === 0) {
                sec.appendChild(createEl('div', {
                  className: 'ws-category-empty',
                  textContent: '该分类暂无产品组合'
                }));
              } else {
                var grid = createEl('ul', { className: 'ws-express-grid' });
                snap.forEach(function (clonedSrc) {
                  var cCode = String(clonedSrc.getAttribute('data-code') || '').trim();
                  var cTitleEl = clonedSrc.querySelector('.product_txt');
                  var cTitle = String(cTitleEl ? cTitleEl.textContent : clonedSrc.textContent || '').replace(/\s+/g, ' ').trim();
                  var card;
                  if (typeof clonedSrc.cloneNode === 'function') {
                    card = clonedSrc.cloneNode(true);
                  } else {
                    card = createEl('li', { className: 'ws-express-card', 'data-code': cCode }, [
                      createEl('div', { className: 'product_txt', textContent: cTitle })
                    ]);
                    decorateExpressCard(card, expressState, function () {
                      syncProductExpressState();
                    });
                  }
                  // Re-bind fav button because cloneNode drops listeners
                  var staleFav = card.querySelector('.ws-fav-btn');
                  if (staleFav && staleFav.parentNode) staleFav.parentNode.removeChild(staleFav);
                  wireExpressFavButton(card, cCode || cTitle, expressState, function () {
                    syncProductExpressState();
                  });

                  card.addEventListener('click', function () {
                    var curActive = rsjd ? rsjd.querySelector('.contentProcess > div.processact') : null;
                    var curName = curActive ? String(curActive.textContent || '').replace(/\s+/g, '').trim() : '';
                    if (curName === tabItem.name) {
                      var curItems = Array.prototype.filter.call(listsEl.children || [], function (el) {
                        return el.tagName === 'LI' && !el.classList.contains('ws-empty-item');
                      });
                      for (var ci = 0; ci < curItems.length; ci++) {
                        var nCode = String(curItems[ci].getAttribute('data-code') || '').trim();
                        var nTitleEl = curItems[ci].querySelector('.product_txt');
                        var nTitle = String(nTitleEl ? nTitleEl.textContent : curItems[ci].textContent || '').replace(/\s+/g, ' ').trim();
                        if ((cCode && nCode === cCode) || (!cCode && cTitle && nTitle === cTitle)) {
                          safeClickElement(curItems[ci]);
                          return;
                        }
                      }
                    }
                    expressState.pendingClick = { tabName: tabItem.name, code: cCode, titleText: cTitle };
                    safeClickElement(tabItem.el);
                  });
                  grid.appendChild(card);
                });
                sec.appendChild(grid);
              }
              sectionsRoot.appendChild(sec);
            });
          }

          // Filter and update counts across all expanded sections
          sectionsRoot.querySelectorAll('.ws-express-section').forEach(function (sec) {
            var cards = sec.querySelectorAll('ul.ws-express-grid > li');
            var secTotal = cards.length;
            var secVis = 0;
            cards.forEach(function (card) {
              var cCode = String(card.getAttribute('data-code') || '').trim();
              var cTitleEl = card.querySelector('.product_txt');
              var cTitle = String(cTitleEl ? cTitleEl.textContent : card.textContent || '').replace(/\s+/g, ' ').trim();
              var favKey = cCode || cTitle;
              wireExpressFavButton(card, favKey, expressState, function () {
                syncProductExpressState();
              });
              var haystack = (cTitle + ' ' + cCode).toLowerCase();
              var matchQ = !query || haystack.indexOf(query) !== -1;
              var matchF = !expressState.onlyFavorites || Boolean(expressState.favoritesSet[favKey]);
              var show = matchQ && matchF;
              if (card.classList.contains('ws-card-hidden') !== !show) {
                card.classList.toggle('ws-card-hidden', !show);
              }
              totalCount += 1;
              if (show) {
                visibleCount += 1;
                secVis += 1;
              }
            });
            var secCountEl = sec.querySelector('.ws-category-count');
            if (secCountEl) {
              var secTxt = hasFilter ? (secVis + ' / ' + secTotal + ' 项') : (secTotal + ' 项');
              if (secCountEl.textContent !== secTxt) secCountEl.textContent = secTxt;
            }
            var hideSec = hasFilter && secTotal > 0 && secVis === 0;
            if (sec.classList.contains('ws-hidden') !== hideSec) {
              sec.classList.toggle('ws-hidden', hideSec);
            }
          });

          // Queue next uncached tab automatically (unless quick auto-click is pending)
          var waitingQuickAutoClick = Boolean(
            expressQuickPayload &&
            !rsjd._wsExpressAutoClicked &&
            (expressQuickPayload.productCode || expressQuickPayload.productName)
          );
          if (!waitingQuickAutoClick && !expressState.loadingTab && !expressState.pendingClick) {
            var nextTab = null;
            for (var nt = 0; nt < visibleTabs.length; nt++) {
              if (!expressState.tabCache[visibleTabs[nt].name]) {
                nextTab = visibleTabs[nt];
                break;
              }
            }
            if (nextTab && typeof nextTab.el.click === 'function') {
              expressState.loadingTab = nextTab.name;
              expressState.loadTimer = setTimeout(function () {
                if (expressState.loadingTab === nextTab.name && !expressState.tabCache[nextTab.name]) {
                  expressState.tabCache[nextTab.name] = [];
                  expressState.loadingTab = null;
                  expressState.loadTimer = null;
                  syncProductExpressState();
                }
              }, 6000);
              if (expressState.loadTimer && typeof expressState.loadTimer.unref === 'function') {
                expressState.loadTimer.unref();
              }
              expressState.queueClickTimer = setTimeout(function () {
                expressState.queueClickTimer = null;
                if (rsjd && rsjd._wsExpressQuickPayload) return;
                safeClickElement(nextTab.el);
              }, 50);
              if (expressState.queueClickTimer && typeof expressState.queueClickTimer.unref === 'function') {
                expressState.queueClickTimer.unref();
              }
            }
          }
        } else if (rsjd && rsjd.classList.contains('ws-express-tabs-expanded')) {
          rsjd.classList.remove('ws-express-tabs-expanded');
          if (sectionsRoot) {
            sectionsRoot.hidden = true;
            if (sectionsRoot.style) sectionsRoot.style.display = 'none';
          }
        }

        if (expressQuickPayload && !rsjd._wsExpressAutoClicked && (expressQuickPayload.productCode || expressQuickPayload.productName) && items.length > 0) {
          var targetCode = String(expressQuickPayload.productCode || '').trim();
          var targetName = String(expressQuickPayload.productName || '').replace(/\s+/g, ' ').trim();
          var matchedLi = null;
          var matchedTitle = '';
          for (var mi = 0; mi < items.length; mi++) {
            var cand = items[mi];
            if (cand.classList && cand.classList.contains('ws-empty-item')) continue;
            var candCode = String(cand.getAttribute('data-code') || '').trim();
            var candTitleEl = cand.querySelector('.product_txt');
            var candTitle = String(candTitleEl ? candTitleEl.textContent : cand.textContent || '').replace(/\s+/g, ' ').trim();
            if (targetCode && candCode && candCode === targetCode) {
              matchedLi = cand;
              matchedTitle = candTitle || candCode;
              break;
            }
            if (!matchedLi && targetName && candTitle && candTitle === targetName) {
              matchedLi = cand;
              matchedTitle = candTitle;
            }
          }
          if (matchedLi && typeof matchedLi.click === 'function') {
            rsjd._wsExpressAutoClicked = true;
            toast('已定位产品：' + matchedTitle + '，正在进入客户信息页…', 'info');
            (function (targetCard) {
              setTimeout(function () { safeClickElement(targetCard); }, 80);
            })(matchedLi);
          }
        }
      }

      var countText = hasFilter
        ? ('筛选 ' + visibleCount + ' / ' + totalCount + ' 项')
        : (shouldExpandTabs ? ('共 ' + totalCount + ' 项') : ('本类 ' + totalCount + ' 项'));

      if (headerBadge && headerBadge.textContent !== countText) {
        headerBadge.textContent = countText;
      }
      if (toolbarCount && toolbarCount.textContent !== countText) {
        toolbarCount.textContent = countText;
      }

      if (emptyState) {
        var showEmpty = hasFilter && visibleCount === 0;
        if (Boolean(emptyState.hidden) !== !showEmpty) {
          emptyState.hidden = !showEmpty;
        }
        var nextDisplay = showEmpty ? '' : 'none';
        if (emptyState.style && emptyState.style.display !== nextDisplay) {
          emptyState.style.display = nextDisplay;
        }
        var emptyDesc = emptyState.querySelector('.ws-empty-desc');
        if (emptyDesc) {
          var nextDesc = expressState.onlyFavorites && !query
            ? '暂无已收藏的产品组合，请点击产品卡片右上角 ☆ 收藏常用产品，或取消“仅看收藏”筛选。'
            : (query ? '未找到与“' + query + '”匹配的产品组合，请尝试更换关键词或清空筛选。' : '请尝试更换关键词或清空筛选条件。');
          if (emptyDesc.textContent !== nextDesc) {
            emptyDesc.textContent = nextDesc;
          }
        }
      }
    } finally {
      var activeExpressObs = (rsjd && rsjd._wsExpressObserver) || (listsEl && listsEl._wsExpressObserver) || productExpressObserver;
      if (activeExpressObs && typeof activeExpressObs.takeRecords === 'function') {
        activeExpressObs.takeRecords();
      }
      isSyncingProductExpress = false;
    }
  }

  function enhanceProductExpress() {
    var container = document.querySelector('.contain.allContain') || document.querySelector('.contain');
    var rsjd = document.getElementById('rsjdId') || document.querySelector('.contentChild');
    var listsEl = document.querySelector('ul.product_lists');
    if (!container && !rsjd) return;

    if (container && !document.getElementById('wsProductExpressHeader')) {
      var stepHeader = createEl('div', { id: 'wsProductExpressHeader', className: 'ws-step-header' }, [
        createEl('div', { className: 'ws-step-header-left' }, [
          createEl('span', { className: 'ws-step-pill', textContent: 'EXPRESS' }),
          createEl('div', {}, [
            createEl('h2', { textContent: '产品直通车' }),
            createEl('p', { textContent: '按产品大类快速浏览与检索产品组合，一键开启计划书试算' })
          ])
        ]),
        createEl('div', { className: 'ws-proposals-header-actions' }, [
          createEl('span', {
            id: 'wsProductExpressCountBadge',
            className: 'ws-relation-status',
            textContent: '本类 0 项'
          }),
          createNewProposalLink()
        ])
      ]);
      if (container.insertBefore) {
        container.insertBefore(stepHeader, container.firstChild);
      } else {
        container.appendChild(stepHeader);
      }
    }

    if (listsEl && listsEl.parentNode && !document.getElementById('wsProductExpressToolbar')) {
      var listWrap = listsEl.parentNode;
      var toolbar = createEl('div', { id: 'wsProductExpressToolbar', className: 'ws-helper-bar' });
      toolbar.appendChild(createEl('span', { className: 'ws-helper-label', textContent: '组合快筛' }));

      var searchInp = createEl('input', {
        type: 'text',
        className: 'ws-product-search-input',
        placeholder: '输入产品或组合名称关键词筛选，如：养老、医疗、传世、G_PPB...'
      });
      searchInp.addEventListener('input', function () {
        syncProductExpressState();
      });
      toolbar.appendChild(searchInp);

      var resetBtn = createEl('button', {
        type: 'button',
        className: 'ws-filter-reset-btn',
        textContent: '清空',
        disabled: true
      });
      resetBtn.addEventListener('click', function () {
        searchInp.value = '';
        syncProductExpressState();
        searchInp.focus();
      });
      toolbar.appendChild(resetBtn);

      var expressStateForToolbar = getExpressProductState(rsjd || document.getElementById('rsjdId') || document.querySelector('.contentChild') || document.body);
      if (isProFavoritesAllowed()) {
        var favFilterBtn = createEl('button', {
          type: 'button',
          id: 'wsProductExpressFavBtn',
          className: 'ws-chip-btn' + (expressStateForToolbar.onlyFavorites ? ' ws-chip-active' : ''),
          textContent: '★ 仅看收藏'
        });
        favFilterBtn.addEventListener('click', function () {
          var expState = getExpressProductState(rsjd || document.getElementById('rsjdId') || document.querySelector('.contentChild') || document.body);
          expState._wsOnlyFavUserToggled = true;
          expState.onlyFavorites = !expState.onlyFavorites;
          favFilterBtn.classList.toggle('ws-chip-active', expState.onlyFavorites);
          syncProductExpressState();
        });
        toolbar.appendChild(favFilterBtn);
      } else {
        expressStateForToolbar.onlyFavorites = false;
      }

      toolbar.appendChild(createEl('span', {
        className: 'ws-kpi-sub',
        textContent: '本类 0 项'
      }));

      listWrap.insertBefore(toolbar, listsEl);
    }

    if (listsEl && listsEl.parentNode && !document.getElementById('wsProductExpressSections')) {
      var sectionsRoot = createEl('div', {
        id: 'wsProductExpressSections',
        className: 'ws-express-sections',
        hidden: true,
        style: { display: 'none' }
      });
      listsEl.parentNode.insertBefore(sectionsRoot, listsEl);
    }

    var expressTargetForFav = rsjd || document.getElementById('rsjdId') || document.querySelector('.contentChild') || document.body;
    if (expressTargetForFav && !expressTargetForFav._wsExpressFavHydrated) {
      expressTargetForFav._wsExpressFavHydrated = true;
      hydrateFavoriteProducts(function (arr) {
        var expState = getExpressProductState(expressTargetForFav);
        expState.favoritesSet = {};
        (arr || []).forEach(function (c) { expState.favoritesSet[c] = true; });
        if (!expState._wsOnlyFavUserToggled && shouldDefaultOnlyFavorites(expState.favoritesSet, Boolean(readPoiQuickProposal()))) {
          expState.onlyFavorites = true;
        }
        syncProductExpressState();
      });
    }

    if (listsEl && listsEl.parentNode && !document.getElementById('wsProductExpressEmpty')) {
      var emptyBox = createEl('div', {
        id: 'wsProductExpressEmpty',
        className: 'ws-empty-state',
        hidden: true,
        style: { display: 'none' }
      }, [
        createEl('p', { className: 'ws-empty-title', textContent: '未找到匹配的产品组合' }),
        createEl('p', { className: 'ws-empty-desc', textContent: '请尝试更换关键词或清空筛选条件。' }),
        createEl('button', {
          type: 'button',
          className: 'ws-filter-reset-btn',
          textContent: '清空筛选'
        })
      ]);
      var emptyResetBtn = emptyBox.querySelector('button');
      if (emptyResetBtn) {
        emptyResetBtn.addEventListener('click', function () {
          var inp = document.querySelector('#wsProductExpressToolbar .ws-product-search-input');
          if (inp) inp.value = '';
          var expState = getExpressProductState(rsjd || document.getElementById('rsjdId') || document.querySelector('.contentChild') || document.body);
          expState._wsOnlyFavUserToggled = true;
          expState.onlyFavorites = false;
          syncProductExpressState();
        });
      }
      listsEl.parentNode.appendChild(emptyBox);
    }

    var observeTarget = rsjd || listsEl;
    if (observeTarget && typeof MutationObserver !== 'undefined' && !observeTarget._wsExpressObserver) {
      var debounceSync = null;
      var observer = new MutationObserver(function () {
        if (isSyncingProductExpress) return;
        if (debounceSync) clearTimeout(debounceSync);
        debounceSync = setTimeout(function () {
          debounceSync = null;
          syncProductExpressState();
        }, 40);
      });
      observer.observe(observeTarget, { childList: true, subtree: true });
      observeTarget._wsExpressObserver = observer;
      productExpressObserver = observer;
    }

    syncProductExpressState();

    hydratePoiQuickProposalFromStorage(function (quickPayload) {
      if (!quickPayload) return;
      var targetRsjd = rsjd || document.getElementById('rsjdId') || document.querySelector('.contentChild');
      if (targetRsjd) {
        targetRsjd._wsExpressQuickPayload = quickPayload;
      }

      if (container && !document.getElementById('wsExpressQuickBanner')) {
        var clientDesc = [];
        if (quickPayload.client?.name) clientDesc.push(quickPayload.client.name);
        if (quickPayload.client?.age !== null && quickPayload.client?.age !== undefined && quickPayload.client.age !== '') {
          clientDesc.push(quickPayload.client.age + '岁');
        }
        var summaryText = '快捷测算：' + (quickPayload.planLabel || quickPayload.planKey || '产品直通车') +
          (clientDesc.length ? '（' + clientDesc.join(' · ') + '，点击下方任意产品将自动填写客户信息并进入配置）' : '（点击下方任意产品将快速进入计划书配置）');

        var banner = createEl('div', { id: 'wsExpressQuickBanner', className: 'ws-express-quick-banner' }, [
          createEl('span', { className: 'ws-express-quick-text', textContent: '⚡ ' + summaryText }),
          createEl('button', {
            type: 'button',
            className: 'ws-filter-reset-btn',
            textContent: '取消快捷填表'
          })
        ]);
        var cancelBtn = banner.querySelector('button');
        if (cancelBtn) {
          cancelBtn.addEventListener('click', function () {
            clearPoiQuickProposal();
            if (targetRsjd) targetRsjd._wsExpressQuickPayload = null;
            if (typeof banner.remove === 'function') banner.remove();
            else if (banner.parentNode && typeof banner.parentNode.removeChild === 'function') banner.parentNode.removeChild(banner);
            else { banner.hidden = true; if (banner.style) banner.style.display = 'none'; }
          });
        }
        var headerEl = document.getElementById('wsProductExpressHeader');
        if (headerEl && headerEl.parentNode === container) {
          if (typeof headerEl.insertAdjacentElement === 'function') {
            headerEl.insertAdjacentElement('afterend', banner);
          } else if (typeof container.insertBefore === 'function') {
            container.insertBefore(banner, headerEl.nextSibling || null);
          } else {
            container.appendChild(banner);
          }
        } else {
          container.insertBefore(banner, container.firstChild);
        }
      }

      syncProductExpressState();
      hydrateAiAutofillPlanFromStorage(function (expAiPlan) {
        if (expAiPlan) {
          applyAiPlanOnProduct(expAiPlan, null, listsEl, null);
        }
      });
    });
  }

  function enhanceProductStep() {
    var productShow = document.querySelector('.product_show');
    var listsEl = document.querySelector('ul.product_lists');
    if (!productShow || !listsEl) return;

    var tagsEl = productShow.querySelector('ul.product_sub_tags');
    var rootEl = document.querySelector('.contain2') || productShow.parentNode;
    var initialDirectData = readDirectProductData();
    var state = productShow._wsProductState;
    if (!state) {
      var initFavs = {};
      readFavoriteProductsSync().forEach(function (c) { initFavs[c] = true; });
      state = {
        favoritesSet: initFavs,
        onlyFavorites: shouldDefaultOnlyFavorites(initFavs, Boolean(initialDirectData) || Boolean(readAiAutofillPlanSync())),
        _wsOnlyFavUserToggled: false,
        query: '',
        categoryCache: {},
        renderedSignatures: {},
        loadingCode: null,
        loadTimer: null,
        pendingClick: null,
        activeSectionCard: null,
        directExpressMode: Boolean(initialDirectData),
        directData: initialDirectData
      };
      productShow._wsProductState = state;
    }

    if (rootEl && !document.getElementById('wsProductStepHeader')) {
      var prodHeaderSub = state.directExpressMode
        ? '产品直通车模式：正在自动定位所选产品并进入配置，也可切换分类或展开全部分类'
        : '已展开全部产品分类，支持跨分类关键词快筛与收藏';
      var stepHeader = createEl('div', { id: 'wsProductStepHeader', className: 'ws-step-header' }, [
        createEl('div', { className: 'ws-step-header-left' }, [
          createEl('span', { className: 'ws-step-pill', textContent: 'STEP 2 / 4' }),
          createEl('div', {}, [
            createEl('h2', { textContent: '选择主险产品' }),
            createEl('p', { textContent: prodHeaderSub })
          ])
        ])
      ]);
      rootEl.insertBefore(stepHeader, rootEl.firstChild);
    }

    var toolbar = document.getElementById('wsProductToolbar');
    var countBadge;
    var favFilterBtn;

    if (!toolbar) {
      toolbar = createEl('div', { id: 'wsProductToolbar', className: 'ws-helper-bar' });
      toolbar.appendChild(createEl('span', { className: 'ws-helper-label', textContent: '产品快筛' }));

      var searchInp = createEl('input', {
        type: 'text',
        className: 'ws-product-search-input',
        placeholder: '输入产品名称或代码关键词快速筛选，如：传世盈佳、传世鑫选、WLABD...'
      });
      searchInp.addEventListener('input', function () {
        state.query = searchInp.value.trim().toLowerCase();
        applyProductCards();
      });
      toolbar.appendChild(searchInp);

      if (isProFavoritesAllowed()) {
        favFilterBtn = createEl('button', {
          type: 'button',
          className: 'ws-chip-btn ws-fav-filter-btn' + (state.onlyFavorites ? ' ws-chip-active' : ''),
          textContent: '★ 仅看收藏'
        });
        favFilterBtn.addEventListener('click', function () {
          state._wsOnlyFavUserToggled = true;
          state.onlyFavorites = !state.onlyFavorites;
          favFilterBtn.classList.toggle('ws-chip-active', state.onlyFavorites);
          applyProductCards();
        });
        toolbar.appendChild(favFilterBtn);
      } else {
        state.onlyFavorites = false;
      }

      if (state.directExpressMode) {
        var expandAllBtn = createEl('button', {
          type: 'button',
          id: 'wsExpandAllTabsBtn',
          className: 'ws-chip-btn',
          textContent: '展开全部分类'
        });
        expandAllBtn.addEventListener('click', function () {
          clearDirectProductData();
          state.directExpressMode = false;
          state.directData = null;
          expandAllBtn.hidden = true;
          expandAllBtn.style.display = 'none';
          var subEl = document.querySelector('#wsProductStepHeader p');
          if (subEl) subEl.textContent = '已展开全部产品分类，支持跨分类关键词快筛与收藏';
          var secRoot = document.getElementById('wsProductSections');
          if (secRoot) secRoot.hidden = false;
          processCategoryQueue();
        });
        toolbar.appendChild(expandAllBtn);
      }

      countBadge = createEl('span', {
        className: 'ws-kpi-sub',
        textContent: ''
      });
      toolbar.appendChild(countBadge);

      listsEl.parentNode.insertBefore(toolbar, listsEl);
    } else {
      countBadge = toolbar.querySelector('.ws-kpi-sub');
    }

    var sectionsRoot = document.getElementById('wsProductSections');
    if (!sectionsRoot) {
      sectionsRoot = createEl('div', { id: 'wsProductSections', className: 'ws-product-sections' });
      if (state.directExpressMode) sectionsRoot.hidden = true;
      listsEl.parentNode.insertBefore(sectionsRoot, listsEl);
    }

    function wireFavButton(li, code) {
      var existingFav = li.querySelector('.ws-fav-btn');
      if (!isProFavoritesAllowed()) {
        if (existingFav && existingFav.parentNode) existingFav.parentNode.removeChild(existingFav);
        return;
      }
      if (!existingFav) {
        var favBtn = createEl('button', {
          type: 'button',
          className: 'ws-fav-btn',
          title: '收藏常用产品',
          textContent: state.favoritesSet[code] ? '★' : '☆'
        });
        if (state.favoritesSet[code]) favBtn.classList.add('ws-fav-on');

        favBtn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (state.favoritesSet[code]) delete state.favoritesSet[code];
          else state.favoritesSet[code] = true;
          favBtn.classList.toggle('ws-fav-on', Boolean(state.favoritesSet[code]));
          favBtn.textContent = state.favoritesSet[code] ? '★' : '☆';
          var arr = Object.keys(state.favoritesSet);
          saveFavoriteProducts(arr);
          if (state.onlyFavorites) applyProductCards();
        });
        li.appendChild(favBtn);
      } else {
        existingFav.classList.toggle('ws-fav-on', Boolean(state.favoritesSet[code]));
        existingFav.textContent = state.favoritesSet[code] ? '★' : '☆';
      }
    }

    function applyProductCards() {
      var favBtnEl = favFilterBtn || (toolbar && toolbar.querySelector('.ws-fav-filter-btn'));
      if (favBtnEl && favBtnEl.classList.contains('ws-chip-active') !== state.onlyFavorites) {
        favBtnEl.classList.toggle('ws-chip-active', state.onlyFavorites);
      }
      var useExpanded = productShow.classList.contains('ws-tabs-expanded') &&
        sectionsRoot.querySelectorAll('.ws-category-section').length > 0;
      var totalCount = 0;
      var visibleCount = 0;

      if (useExpanded) {
        var hasFilter = Boolean(state.query || state.onlyFavorites);
        sectionsRoot.querySelectorAll('.ws-category-section').forEach(function (sec) {
          var lis = sec.querySelectorAll('ul.ws-category-grid > li[data-code]');
          var secVisible = 0;
          lis.forEach(function (li) {
            var code = (li.getAttribute('data-code') || '').trim();
            var txtEl = li.querySelector('.product_txt');
            var name = (txtEl ? txtEl.textContent : li.textContent || '').trim();
            wireFavButton(li, code);

            var matchQuery = !state.query ||
              name.toLowerCase().indexOf(state.query) !== -1 ||
              code.toLowerCase().indexOf(state.query) !== -1;
            var matchFav = !state.onlyFavorites || Boolean(state.favoritesSet[code]);
            var show = matchQuery && matchFav;

            li.classList.toggle('ws-hidden', !show);
            totalCount++;
            if (show) {
              visibleCount++;
              secVisible++;
            }
          });

          var secBadge = sec.querySelector('.ws-category-count');
          if (secBadge) {
            if (lis.length === 0) {
              secBadge.textContent = sec.querySelector('.ws-category-loading') ? '加载中' : '0 款';
            } else if (hasFilter) {
              secBadge.textContent = secVisible + ' / ' + lis.length + ' 款';
            } else {
              secBadge.textContent = lis.length + ' 款';
            }
          }

          sec.classList.toggle('ws-hidden', hasFilter && secVisible === 0);

          var activeLi = sec.querySelector('ul.ws-category-grid > li[data-code].ws-card-active');
          var hideSub = Boolean(activeLi && activeLi.classList.contains('ws-hidden'));
          sec.querySelectorAll('.product_sub_list_tab').forEach(function (sub) {
            sub.classList.toggle('ws-hidden', hideSub);
          });
        });
      } else {
        var lis = listsEl.querySelectorAll('li[data-code]');
        lis.forEach(function (li) {
          var code = (li.getAttribute('data-code') || '').trim();
          var txtEl = li.querySelector('.product_txt');
          var name = (txtEl ? txtEl.textContent : li.textContent || '').trim();
          wireFavButton(li, code);

          var matchQuery = !state.query ||
            name.toLowerCase().indexOf(state.query) !== -1 ||
            code.toLowerCase().indexOf(state.query) !== -1;
          var matchFav = !state.onlyFavorites || Boolean(state.favoritesSet[code]);
          var show = matchQuery && matchFav;

          li.classList.toggle('ws-hidden', !show);
          totalCount++;
          if (show) visibleCount++;
        });

        var activeGroupLi = listsEl.querySelector('li[data-code].active');
        var hideSubList = Boolean(activeGroupLi && activeGroupLi.classList.contains('ws-hidden'));
        listsEl.querySelectorAll('.product_sub_list').forEach(function (sub) {
          sub.classList.toggle('ws-hidden', hideSubList);
        });
      }

      if (countBadge) {
        countBadge.textContent = '显示 ' + visibleCount + ' / ' + totalCount + ' 款产品';
      }
    }

    function handleExpandedCardClick(categoryCode, productCode, cardLi) {
      if (state.pendingClick &&
          state.pendingClick.categoryCode === categoryCode &&
          state.pendingClick.productCode === productCode) {
        return;
      }
      var hasMountedSub = Boolean(sectionsRoot.querySelector('.product_sub_list_tab'));
      var wasActive = cardLi.classList.contains('ws-card-active') && hasMountedSub;
      sectionsRoot.querySelectorAll('.product_sub_list_tab').forEach(function (el) {
        if (el.parentNode) el.parentNode.removeChild(el);
      });

      if (wasActive) {
        setExpandedCardState(sectionsRoot, null);
        state.activeSectionCard = null;
        var currentNativeActive = listsEl.querySelector('li[data-code].active');
        if (currentNativeActive) safeClickElement(currentNativeActive);
        return;
      }

      state.activeSectionCard = {
        categoryCode: categoryCode,
        productCode: productCode,
        cardLi: cardLi
      };
      setExpandedCardState(sectionsRoot, cardLi);

      var activeTab = tagsEl ? tagsEl.querySelector('li[data-categorycode].active') : null;
      var activeTabCode = activeTab ? (activeTab.getAttribute('data-categorycode') || '').trim() : '';
      var nativeLi = listsEl.querySelector('li[data-code="' + productCode + '"]');

      if (activeTabCode === categoryCode && nativeLi) {
        var existingSubs = listsEl.querySelectorAll('.product_sub_list_tab');
        var existingSub = null;
        for (var e = existingSubs.length - 1; e >= 0; e--) {
          if (!existingSubs[e]._wsStaleSub) {
            existingSub = existingSubs[e];
            break;
          }
        }
        if (nativeLi.classList.contains('active') && existingSub && hasSubListContent(existingSub)) {
          mountSubListIntoSection(sectionsRoot, existingSub, cardLi);
          return;
        }
        safeClickElement(nativeLi);
        return;
      }

      var targetTab = tagsEl ? tagsEl.querySelector('li[data-categorycode="' + categoryCode + '"]') : null;
      if (targetTab) {
        if (state.loadTimer) {
          clearTimeout(state.loadTimer);
          state.loadTimer = null;
        }
        var cachedSnap = state.categoryCache[categoryCode];
        if (!cachedSnap || !cachedSnap.items || cachedSnap.items.length === 0) {
          state.loadingCode = categoryCode;
        }
        state.pendingClick = {
          categoryCode: categoryCode,
          productCode: productCode,
          cardLi: cardLi
        };
        safeClickElement(targetTab);
      }
    }

    function renderExpandedSections(tabs) {
      if (!tabs || tabs.length === 0) return;
      productShow.classList.add('ws-tabs-expanded');

      tabs.forEach(function (tabInfo) {
        var snap = state.categoryCache[tabInfo.code];
        var sig = snap
          ? 'loaded:' + snap.items.length + ':' + (snap.emptyMessage || '')
          : 'loading';

        var sec = sectionsRoot.querySelector('.ws-category-section[data-categorycode="' + tabInfo.code + '"]');
        if (!sec) {
          sec = createEl('section', {
            className: 'ws-category-section',
            'data-categorycode': tabInfo.code
          });
          sectionsRoot.appendChild(sec);
        } else if (state.renderedSignatures[tabInfo.code] === sig) {
          return;
        }
        state.renderedSignatures[tabInfo.code] = sig;
        sec.innerHTML = '';

        var titleWrap = createEl('div', { className: 'ws-category-title-wrap' });
        if (tabInfo.badgeText) {
          titleWrap.appendChild(createEl('span', {
            className: 'ws-category-pill',
            textContent: tabInfo.badgeText
          }));
        } else if (tabInfo.badgeBg) {
          var iconSpan = createEl('span', { className: 'ws-category-icon' });
          iconSpan.style.background = tabInfo.badgeBg;
          iconSpan.style.backgroundSize = 'cover';
          titleWrap.appendChild(iconSpan);
        }
        titleWrap.appendChild(createEl('h3', {
          className: 'ws-category-title',
          textContent: tabInfo.name
        }));

        var header = createEl('div', { className: 'ws-category-header' }, [
          titleWrap,
          createEl('span', { className: 'ws-category-count', textContent: '' })
        ]);
        sec.appendChild(header);

        if (!snap) {
          sec.appendChild(createEl('div', {
            className: 'ws-category-loading',
            textContent: '正在加载产品...'
          }));
        } else if (snap.items.length > 0) {
          var grid = createEl('ul', { className: 'ws-category-grid' });
          snap.items.forEach(function (origClone) {
            var li = origClone.cloneNode(true);
            var prodCode = (li.getAttribute('data-code') || '').trim();
            li.addEventListener('click', function (e) {
              if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
              handleExpandedCardClick(tabInfo.code, prodCode, li);
            });
            grid.appendChild(li);
          });
          sec.appendChild(grid);
        } else {
          sec.appendChild(createEl('div', {
            className: 'ws-category-empty',
            textContent: snap.emptyMessage || '该分类暂无可选产品'
          }));
        }
      });

      applyProductCards();
    }

    function processCategoryQueue() {
      if (state.directExpressMode) {
        applyProductCards();
        return;
      }

      var tabs = getVisibleCategoryTabs(tagsEl);
      if (tabs.length === 0) {
        applyProductCards();
        return;
      }

      var activeTab = null;
      for (var i = 0; i < tabs.length; i++) {
        if (tabs[i].tabEl.classList.contains('active')) {
          activeTab = tabs[i];
          break;
        }
      }
      if (!activeTab) activeTab = tabs[0];

      if (activeTab && !state.categoryCache[activeTab.code] && listsEl.querySelector('li')) {
        state.categoryCache[activeTab.code] = snapshotProductList(listsEl);
        if (state.loadingCode === activeTab.code) {
          state.loadingCode = null;
          if (state.loadTimer) {
            clearTimeout(state.loadTimer);
            state.loadTimer = null;
          }
        }
      }

      renderExpandedSections(tabs);

      if (state.loadingCode) return;
      if (activeTab && !state.categoryCache[activeTab.code]) return;

      var nextTab = null;
      for (var j = 0; j < tabs.length; j++) {
        if (!state.categoryCache[tabs[j].code]) {
          nextTab = tabs[j];
          break;
        }
      }

      if (nextTab) {
        state.loadingCode = nextTab.code;
        state.loadTimer = setTimeout(function () {
          if (state.loadingCode === nextTab.code && !state.categoryCache[nextTab.code]) {
            state.categoryCache[nextTab.code] = { items: [], emptyMessage: '该分类加载超时' };
            state.loadingCode = null;
            state.loadTimer = null;
            processCategoryQueue();
          }
        }, 6000);
        safeClickElement(nextTab.tabEl);
      }
    }

    if (Settings && Settings.storageGet && !productShow.dataset.wsFavLoaded) {
      productShow.dataset.wsFavLoaded = '1';
      Settings.storageGet(FAVORITES_KEY, []).then(function (arr) {
        state.favoritesSet = {};
        (arr || []).forEach(function (c) { state.favoritesSet[c] = true; });
        if (!state._wsOnlyFavUserToggled && shouldDefaultOnlyFavorites(state.favoritesSet, state.directExpressMode)) {
          state.onlyFavorites = true;
        }
        applyProductCards();
      });
    }

    if (!listsEl.dataset.wsListObserver) {
      listsEl.dataset.wsListObserver = '1';
      var listObs = new MutationObserver(function () {
        if (state.directExpressMode) {
          applyProductCards();
          var directSubTab = listsEl.querySelector('.product_sub_list_tab');
          if (directSubTab) {
            pruneEmptySubListPlaceholders(directSubTab);
            if (typeof directSubTab.scrollIntoView === 'function') {
              try { directSubTab.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
            }
          }
          return;
        }

        function resolveLiveActiveCard() {
          var activeCard = state.activeSectionCard;
          if (!activeCard) return null;
          if (activeCard.cardLi && activeCard.cardLi.parentNode) return activeCard.cardLi;
          if (activeCard.productCode) {
            var rebound = sectionsRoot.querySelector('ul.ws-category-grid > li[data-code="' + activeCard.productCode + '"]');
            if (rebound) {
              activeCard.cardLi = rebound;
              return rebound;
            }
          }
          return null;
        }

        function isSubTabMatchingActiveCard() {
          if (!state.activeSectionCard || !state.activeSectionCard.productCode) return true;
          var curNativeActive = listsEl.querySelector('li[data-code].active');
          var curNativeCode = curNativeActive ? (curNativeActive.getAttribute('data-code') || '').trim() : '';
          if (curNativeCode && curNativeCode !== state.activeSectionCard.productCode) {
            return false;
          }
          return true;
        }

        function tryMountSubList(subTab) {
          if (!subTab) return;
          if (!isSubTabMatchingActiveCard()) return;
          pruneEmptySubListPlaceholders(subTab);
          if (hasSubListContent(subTab)) {
            if (!state.activeSectionCard || !state.activeSectionCard.cardLi) {
              var activeAiForMount = readAiAutofillPlanSync();
              if (activeAiForMount) {
                var nativeActiveLi = listsEl.querySelector('li[data-code].active');
                var activeProdCode = nativeActiveLi ? (nativeActiveLi.getAttribute('data-code') || '').trim() : '';
                if (activeProdCode) {
                  var matchedCloneLi = sectionsRoot.querySelector('ul.ws-category-grid > li[data-code="' + activeProdCode + '"]');
                  var matchedSec = matchedCloneLi ? matchedCloneLi.closest('.ws-category-section') : null;
                  if (matchedCloneLi) {
                    setExpandedCardState(sectionsRoot, matchedCloneLi);
                    state.activeSectionCard = {
                      categoryCode: matchedSec ? (matchedSec.getAttribute('data-categorycode') || '').trim() : '',
                      productCode: activeProdCode,
                      cardLi: matchedCloneLi
                    };
                  }
                }
              }
            }
            var targetCard = resolveLiveActiveCard();
            if (targetCard) {
              var mountSeq = state._wsMountSeq = (state._wsMountSeq || 0) + 1;
              Promise.resolve().then(function () {
                if (state._wsMountSeq !== mountSeq) return;
                if (subTab.parentNode === listsEl && !state.pendingClick && isSubTabMatchingActiveCard()) {
                  var liveCard = resolveLiveActiveCard();
                  if (liveCard) {
                    mountSubListIntoSection(sectionsRoot, subTab, liveCard);
                  }
                }
              });
            }
            return;
          }

          if (!subTab._wsSubObserver && typeof MutationObserver === 'function') {
            var subObs = new MutationObserver(function () {
              if (subTab.parentNode !== listsEl) {
                subObs.disconnect();
                subTab._wsSubObserver = null;
                return;
              }
              pruneEmptySubListPlaceholders(subTab);
              if (hasSubListContent(subTab)) {
                subObs.disconnect();
                subTab._wsSubObserver = null;
                if (!state.pendingClick) {
                  tryMountSubList(subTab);
                }
              }
            });
            subTab._wsSubObserver = subObs;
            subObs.observe(subTab, { childList: true, subtree: true, characterData: true });
          }
        }

        var dispatchedPendingClick = false;
        if (listsEl.querySelector('li')) {
          var activeTab = tagsEl ? tagsEl.querySelector('li[data-categorycode].active') : null;
          var activeCode = activeTab ? (activeTab.getAttribute('data-categorycode') || '').trim() : '';
          var existingSnap = activeCode ? state.categoryCache[activeCode] : null;
          var shouldCache = !existingSnap || (state.loadingCode === activeCode && (!existingSnap.items || existingSnap.items.length === 0));
          if (activeCode && shouldCache) {
            state.categoryCache[activeCode] = snapshotProductList(listsEl);
          }
          if (activeCode && state.loadingCode === activeCode) {
            state.loadingCode = null;
            if (state.loadTimer) {
              clearTimeout(state.loadTimer);
              state.loadTimer = null;
            }
          }

          if (state.pendingClick && activeCode === state.pendingClick.categoryCode) {
            var pending = state.pendingClick;
            var nativeTarget = listsEl.querySelector('li[data-code="' + pending.productCode + '"]');
            state.pendingClick = null;
            if (nativeTarget) {
              var staleSubs = listsEl.querySelectorAll('.product_sub_list_tab');
              for (var s = 0; s < staleSubs.length; s++) {
                staleSubs[s]._wsStaleSub = true;
              }
              dispatchedPendingClick = true;
              safeClickElement(nativeTarget);
            }
          }
        }

        if (!state.pendingClick && !dispatchedPendingClick) {
          var subTabs = listsEl.querySelectorAll('.product_sub_list_tab');
          var freshSubTab = null;
          for (var t = subTabs.length - 1; t >= 0; t--) {
            if (!subTabs[t]._wsStaleSub) {
              freshSubTab = subTabs[t];
              break;
            }
          }
          if (freshSubTab) {
            tryMountSubList(freshSubTab);
          }
        }

        processCategoryQueue();
        var activeAiPlan = readAiAutofillPlanSync();
        if (activeAiPlan) {
          applyAiPlanOnProduct(activeAiPlan, state, listsEl, sectionsRoot);
        }
      });
      listObs.observe(listsEl, { childList: true });
    }

    if (tagsEl && !tagsEl.dataset.wsTagsObserver) {
      tagsEl.dataset.wsTagsObserver = '1';
      var tagsObs = new MutationObserver(function () {
        processCategoryQueue();
      });
      tagsObs.observe(tagsEl, { childList: true });
    }

    processCategoryQueue();
    hydrateAiAutofillPlanFromStorage(function (aiPlan) {
      if (aiPlan) {
        applyAiPlanOnProduct(aiPlan, state, listsEl, sectionsRoot);
      }
    });
  }

  var isMutatingRidersDom = false;
  var ridersObserver = null;
  var MAX_RADIO_OPTIONS = 40;
  var activeRidersScanFn = null;

  function getValidOptionLis(ul) {
    if (!ul) return [];
    return Array.prototype.slice.call(ul.children).filter(function (li) {
      if (!li || li.tagName !== 'LI') return false;
      var st = li.getAttribute('style') || '';
      if (li.style.display === 'none' || /display\s*:\s*none/i.test(st)) return false;
      return Boolean((li.textContent || '').trim());
    });
  }

  function findDirectRadioGroup(parentEl) {
    if (!parentEl || !parentEl.children) return null;
    for (var i = 0; i < parentEl.children.length; i++) {
      var child = parentEl.children[i];
      if (child.classList && child.classList.contains('ws-radio-group')) return child;
    }
    return null;
  }

  function triggerNativeInput(inp) {
    if (!inp) return;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function findOptionLi(selectDiv, optText) {
    if (!selectDiv) return null;
    var freshUl = selectDiv.querySelector('.mytest1Box ul.mytest1');
    var freshLis = getValidOptionLis(freshUl);
    for (var i = 0; i < freshLis.length; i++) {
      if ((freshLis[i].textContent || '').trim() === optText) {
        return freshLis[i];
      }
    }
    return null;
  }

  function clearMatrixSelections(matrixRoot, exceptDiv) {
    if (!matrixRoot) return;
    var firstInp = null;
    matrixRoot.querySelectorAll('.select_div input.test1Tip').forEach(function (inp) {
      var sd = inp.closest('.select_div');
      if (!firstInp) firstInp = inp;
      if (exceptDiv && sd === exceptDiv) return;
      if (!inp.disabled) inp.value = '';
    });
    document.querySelectorAll('.contain2 [rel="result"]').forEach(function (node) {
      if (node.parentNode) node.parentNode.removeChild(node);
    });
    if (firstInp) triggerNativeInput(firstInp);
  }

  function autoSelectUniqueMatrixOptions(matrixRoot) {
    if (!matrixRoot) return;
    for (var pass = 0; pass < 5; pass++) {
      var changed = false;
      var divs = matrixRoot.querySelectorAll('.select_div');
      for (var i = 0; i < divs.length; i++) {
        var sd = divs[i];
        var inp = sd.querySelector('input.test1Tip');
        var ul = sd.querySelector('.mytest1Box ul.mytest1');
        if (!inp || !ul || inp.disabled || (inp.value || '').trim() !== '') continue;
        var validLis = getValidOptionLis(ul);
        if (validLis.length === 1) {
          validLis[0].click();
          changed = true;
          break;
        }
      }
      if (!changed) break;
    }
  }

  function scheduleRidersRescan() {
    if (typeof activeRidersScanFn !== 'function') return;
    activeRidersScanFn();
    setTimeout(activeRidersScanFn, 60);
    setTimeout(activeRidersScanFn, 200);
  }

  function syncAttrMatrixToolbar(matrixRoot) {
    if (!matrixRoot || !matrixRoot.parentNode) return;
    var divs = matrixRoot.querySelectorAll('.select_div');
    var existingBar = document.getElementById('wsAttrMatrixBar');
    if (divs.length < 2) {
      if (existingBar && existingBar.parentNode) {
        isMutatingRidersDom = true;
        try {
          existingBar.parentNode.removeChild(existingBar);
        } finally {
          isMutatingRidersDom = false;
        }
      }
      return;
    }

    var selectedCount = 0;
    divs.forEach(function (sd) {
      var inp = sd.querySelector('input.test1Tip');
      if (inp && (inp.value || '').trim() !== '') selectedCount++;
    });

    isMutatingRidersDom = true;
    try {
      if (!existingBar) {
        existingBar = createEl('div', { id: 'wsAttrMatrixBar', className: 'ws-attr-matrix-bar' }, [
          createEl('div', { className: 'ws-attr-matrix-status' }, [
            createEl('span', { className: 'ws-attr-matrix-count', textContent: '' }),
            createEl('span', { textContent: '项 · 选项按组合自动联动，点击灰显项可自动切换' })
          ]),
          createEl('button', {
            type: 'button',
            className: 'ws-chip-btn ws-attr-reset-btn',
            textContent: '重置已选'
          })
        ]);
        var resetBtn = existingBar.querySelector('.ws-attr-reset-btn');
        resetBtn.addEventListener('click', function () {
          isMutatingRidersDom = true;
          try {
            clearMatrixSelections(matrixRoot);
          } finally {
            isMutatingRidersDom = false;
          }
          scheduleRidersRescan();
        });
        matrixRoot.parentNode.insertBefore(existingBar, matrixRoot);
      }

      var countEl = existingBar.querySelector('.ws-attr-matrix-count');
      if (countEl) countEl.textContent = '已选 ' + selectedCount + ' / ' + divs.length;
      var btnEl = existingBar.querySelector('.ws-attr-reset-btn');
      if (btnEl) btnEl.disabled = selectedCount === 0;
    } finally {
      isMutatingRidersDom = false;
    }
  }

  function parseAgeNumber(raw) {
    if (raw === null || raw === undefined || raw === '') return null;
    var num = parseInt(String(raw).trim(), 10);
    if (!Number.isFinite(num) || num < 0 || num >= 120) return null;
    return num;
  }

  function extractInsuredAgeFromRecord(rec) {
    if (!rec || typeof rec !== 'object') return null;
    var list = Array.isArray(rec.customerList) ? rec.customerList : null;
    if (list && list.length > 0) {
      var target = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i] && String(list[i].customerType) === '2') {
          target = list[i];
          break;
        }
      }
      if (!target) target = list[0];
      if (target && typeof target === 'object') {
        var ageVal = parseAgeNumber(target.age);
        if (ageVal !== null) return ageVal;
        if (target.birthday) {
          var parsedBd = parseFlexibleBirthDate(String(target.birthday));
          if (parsedBd) {
            return computeAgeFromBirthDate(parsedBd.year, parsedBd.month, parsedBd.day);
          }
        }
      }
    }
    if (rec.insured && typeof rec.insured === 'object') {
      var insAge = parseAgeNumber(rec.insured.age);
      if (insAge !== null) return insAge;
    }
    return null;
  }

  function getInsuredAgeForRadioHint() {
    var win = typeof window !== 'undefined' ? window : null;
    var ls = typeof localStorage !== 'undefined' ? localStorage : null;
    var candidates = [];

    if (win) {
      if (win.saveRecommendationData && typeof win.saveRecommendationData === 'object') {
        candidates.push(win.saveRecommendationData);
      }
      if (Array.isArray(win.saveRecommendationDataList) && win.saveRecommendationDataList.length > 0) {
        candidates.push(win.saveRecommendationDataList[0]);
      }
    }
    if (ls && typeof ls.getItem === 'function') {
      try {
        var rawSingle = ls.getItem('saveRecommendationData');
        if (rawSingle) candidates.push(safeJsonParse(rawSingle));
      } catch (e) {}
      try {
        var rawList = ls.getItem('saveRecommendationDataList');
        if (rawList) {
          var parsedList = safeJsonParse(rawList);
          if (Array.isArray(parsedList) && parsedList.length > 0) {
            candidates.push(parsedList[0]);
          }
        }
      } catch (e) {}
    }

    for (var i = 0; i < candidates.length; i++) {
      var age = extractInsuredAgeFromRecord(candidates[i]);
      if (age !== null) return age;
    }

    if (typeof document !== 'undefined' && document) {
      var ageEl = document.getElementById('bbrAgeId') || document.getElementById('bAge');
      if (ageEl && ageEl.value !== undefined) {
        var domAge = parseAgeNumber(ageEl.value);
        if (domAge !== null) return domAge;
      }
    }

    return null;
  }

  function getPayUntilAgeHint(optText, insuredAge) {
    if (!optText || typeof insuredAge !== 'number' || !Number.isFinite(insuredAge) || insuredAge < 0) {
      return '';
    }
    var m = String(optText).match(/^\s*交至\s*(\d{1,3})\s*周?岁\s*$/);
    if (!m) return '';
    var targetAge = parseInt(m[1], 10);
    var payYears = targetAge - insuredAge;
    if (!Number.isFinite(payYears) || payYears <= 0 || payYears >= 120) return '';
    return '（缴费' + payYears + '年）';
  }

  function syncCustomDropdownToRadios(selectDiv) {
    if (!selectDiv) return;
    var input = selectDiv.querySelector('input.test1Tip');
    var ul = selectDiv.querySelector('.mytest1Box ul.mytest1');
    if (!input || !ul) return;

    var isAttrMatrix = Boolean(selectDiv.closest('#select_condition_lists'));
    var matrixRoot = isAttrMatrix ? selectDiv.closest('#select_condition_lists') : null;
    var optionLis = getValidOptionLis(ul);
    var optionTexts = optionLis.map(function (li) {
      return (li.textContent || '').trim();
    });

    var displayOpts = optionTexts;
    if (isAttrMatrix) {
      var allOpts = Array.isArray(selectDiv._wsAllOpts) ? selectDiv._wsAllOpts.slice() : [];
      if (allOpts.length === 0) {
        allOpts = optionTexts.slice();
      } else {
        optionTexts.forEach(function (t) {
          if (allOpts.indexOf(t) === -1) allOpts.push(t);
        });
      }
      selectDiv._wsAllOpts = allOpts;
      displayOpts = allOpts;
    } else {
      delete selectDiv._wsAllOpts;
    }

    var existingGroup = findDirectRadioGroup(selectDiv);
    var rowLi = selectDiv.closest('li');

    if (displayOpts.length === 0 || displayOpts.length > MAX_RADIO_OPTIONS) {
      if (selectDiv.classList.contains('ws-select-radio-mode') || existingGroup) {
        isMutatingRidersDom = true;
        try {
          selectDiv.classList.remove('ws-select-radio-mode');
          if (rowLi) rowLi.classList.remove('ws-radio-row');
          if (existingGroup && existingGroup.parentNode) existingGroup.parentNode.removeChild(existingGroup);
          delete selectDiv.dataset.wsRadioSig;
          delete selectDiv.dataset.wsRadioOpts;
          delete selectDiv._wsAllOpts;
        } finally {
          isMutatingRidersDom = false;
        }
      }
      return;
    }

    var currentVal = (input.value || '').trim();
    var isDisabled = Boolean(input.disabled);
    var insuredAge = getInsuredAgeForRadioHint();
    var ageKey = insuredAge === null ? '' : String(insuredAge);
    var optsKey = displayOpts.join('\u001f') + '||age:' + ageKey;
    var availKey = optionTexts.join('\u001f');
    var sig = optsKey + '||' + availKey + '||' + currentVal + '||' + (isDisabled ? '1' : '0');

    if (selectDiv.dataset.wsRadioSig === sig && existingGroup) {
      return;
    }

    var availableSet = {};
    optionTexts.forEach(function (t) {
      availableSet[t] = true;
    });

    isMutatingRidersDom = true;
    try {
      selectDiv.classList.add('ws-select-radio-mode');
      if (rowLi) rowLi.classList.add('ws-radio-row');

      var group = existingGroup;
      if (!group || selectDiv.dataset.wsRadioOpts !== optsKey) {
        if (group && group.parentNode) group.parentNode.removeChild(group);

        var labelEl = selectDiv.previousElementSibling;
        var labelText = labelEl ? (labelEl.textContent || '').trim() : '参数选择';
        group = createEl('div', {
          className: 'ws-radio-group',
          role: 'radiogroup',
          'aria-label': labelText
        });

        displayOpts.forEach(function (optText) {
          var hintText = getPayUntilAgeHint(optText, insuredAge);
          var btnChildren = [
            createEl('span', { className: 'ws-radio-dot' }),
            createEl('span', { className: 'ws-radio-text', textContent: optText })
          ];
          if (hintText) {
            btnChildren.push(createEl('span', { className: 'ws-radio-hint', textContent: hintText }));
          }
          var btn = createEl('button', {
            type: 'button',
            className: 'ws-radio-pill',
            role: 'radio',
            'data-ws-value': optText
          }, btnChildren);

          btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (input.disabled) return;

            if (isAttrMatrix && matrixRoot) {
              var activeVal = (input.value || '').trim();
              isMutatingRidersDom = true;
              try {
                if (activeVal === optText) {
                  // Case A: Deselect active pill to relax constraints
                  input.value = '';
                  document.querySelectorAll('.contain2 [rel="result"]').forEach(function (node) {
                    if (node.parentNode) node.parentNode.removeChild(node);
                  });
                  triggerNativeInput(input);
                } else {
                  var directLi = findOptionLi(selectDiv, optText);
                  if (directLi) {
                    // Case B: Select compatible option & auto-fill unique remaining options
                    directLi.click();
                    autoSelectUniqueMatrixOptions(matrixRoot);
                  } else {
                    // Case C: Break incompatible deadlock by keeping compatible siblings and clearing conflicting ones
                    var prevOthers = [];
                    matrixRoot.querySelectorAll('.select_div').forEach(function (sd) {
                      if (sd === selectDiv) return;
                      var sibInp = sd.querySelector('input.test1Tip');
                      if (sibInp && !sibInp.disabled && (sibInp.value || '').trim() !== '') {
                        prevOthers.push({ div: sd, val: sibInp.value.trim() });
                      }
                    });
                    clearMatrixSelections(matrixRoot);
                    var restoredLi = findOptionLi(selectDiv, optText);
                    if (restoredLi) restoredLi.click();
                    prevOthers.forEach(function (item) {
                      var keepLi = findOptionLi(item.div, item.val);
                      if (keepLi) keepLi.click();
                    });
                    autoSelectUniqueMatrixOptions(matrixRoot);
                  }
                }
              } finally {
                isMutatingRidersDom = false;
              }
              scheduleRidersRescan();
              return;
            }

            var targetLi = findOptionLi(selectDiv, optText);
            if (targetLi) {
              targetLi.click();
            }
            scheduleRidersRescan();
          });

          group.appendChild(btn);
        });

        selectDiv.appendChild(group);
        selectDiv.dataset.wsRadioOpts = optsKey;
      }

      group.classList.toggle('ws-radio-group-dense', displayOpts.length >= 10);
      group.querySelectorAll('.ws-radio-pill').forEach(function (btn) {
        var val = btn.getAttribute('data-ws-value') || '';
        var isSelected = currentVal !== '' && val === currentVal;
        var isAvailable = Boolean(availableSet[val]);
        var isIncompatible = isAttrMatrix && !isAvailable && !isSelected;

        btn.classList.toggle('ws-radio-checked', isSelected);
        btn.classList.toggle('ws-radio-incompatible', isIncompatible);
        btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
        btn.title = isIncompatible ? '与当前已选项暂不兼容，点击将自动切换并重置冲突项' : '';
        btn.disabled = isDisabled;
      });
      group.classList.toggle('ws-radio-disabled', isDisabled);
      selectDiv.dataset.wsRadioSig = sig;
    } finally {
      isMutatingRidersDom = false;
    }

    if (!input.dataset.wsRadioSyncBound) {
      input.dataset.wsRadioSyncBound = '1';
      input.addEventListener('input', function () {
        if (!isMutatingRidersDom) scheduleRidersRescan();
      });
      input.addEventListener('change', function () {
        if (!isMutatingRidersDom) scheduleRidersRescan();
      });
    }
  }

  function syncNativeSelectToRadios(selectEl) {
    if (!selectEl || selectEl.closest('.ws-select-radio-mode')) return;
    var parent = selectEl.parentElement;
    if (!parent) return;

    var opts = Array.prototype.slice.call(selectEl.options || []).filter(function (opt) {
      if (!opt) return false;
      var txt = (opt.textContent || '').trim();
      if (!txt) return false;
      if (opt.value === '' && /^(请选择|--)/.test(txt)) return false;
      return true;
    });
    var existingGroup = findDirectRadioGroup(parent);

    if (opts.length === 0 || opts.length > MAX_RADIO_OPTIONS) {
      if (selectEl.classList.contains('ws-native-select-hidden') || existingGroup) {
        isMutatingRidersDom = true;
        try {
          selectEl.classList.remove('ws-native-select-hidden');
          if (existingGroup && existingGroup.parentNode) existingGroup.parentNode.removeChild(existingGroup);
          delete selectEl.dataset.wsRadioSig;
          delete selectEl.dataset.wsRadioOpts;
        } finally {
          isMutatingRidersDom = false;
        }
      }
      return;
    }

    var currentVal = selectEl.value;
    var isDisabled = Boolean(selectEl.disabled);
    var insuredAge = getInsuredAgeForRadioHint();
    var ageKey = insuredAge === null ? '' : String(insuredAge);
    var optsKey = opts.map(function (o) { return o.value + ':' + (o.textContent || '').trim(); }).join('\u001f') + '||age:' + ageKey;
    var sig = optsKey + '||' + currentVal + '||' + (isDisabled ? '1' : '0');
    if (selectEl.dataset.wsRadioSig === sig && existingGroup) return;

    isMutatingRidersDom = true;
    try {
      selectEl.classList.add('ws-native-select-hidden');
      var group = existingGroup;
      if (!group || selectEl.dataset.wsRadioOpts !== optsKey) {
        if (group && group.parentNode) group.parentNode.removeChild(group);
        group = createEl('div', { className: 'ws-radio-group', role: 'radiogroup' });
        opts.forEach(function (opt) {
          var txt = (opt.textContent || '').trim();
          var hintText = getPayUntilAgeHint(txt, insuredAge);
          var btnChildren = [
            createEl('span', { className: 'ws-radio-dot' }),
            createEl('span', { className: 'ws-radio-text', textContent: txt })
          ];
          if (hintText) {
            btnChildren.push(createEl('span', { className: 'ws-radio-hint', textContent: hintText }));
          }
          var btn = createEl('button', {
            type: 'button',
            className: 'ws-radio-pill',
            role: 'radio',
            'data-ws-value': opt.value
          }, btnChildren);
          btn.addEventListener('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            if (selectEl.disabled) return;
            selectEl.value = opt.value;
            triggerNativeInput(selectEl);
            scheduleRidersRescan();
          });
          group.appendChild(btn);
        });
        selectEl.insertAdjacentElement('afterend', group);
        selectEl.dataset.wsRadioOpts = optsKey;
      }

      group.classList.toggle('ws-radio-group-dense', opts.length >= 10);
      group.querySelectorAll('.ws-radio-pill').forEach(function (btn) {
        var isSelected = currentVal !== '' && btn.getAttribute('data-ws-value') === currentVal;
        btn.classList.toggle('ws-radio-checked', isSelected);
        btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
        btn.disabled = isDisabled;
      });
      group.classList.toggle('ws-radio-disabled', isDisabled);
      selectEl.dataset.wsRadioSig = sig;
    } finally {
      isMutatingRidersDom = false;
    }

    if (!selectEl.dataset.wsNativeRadioBound) {
      selectEl.dataset.wsNativeRadioBound = '1';
      selectEl.addEventListener('change', function () {
        if (!isMutatingRidersDom) scheduleRidersRescan();
      });
    }
  }

  function getGzRiderItems(fujiaBox) {
    if (!fujiaBox || !fujiaBox.children) return [];
    return Array.prototype.slice.call(fujiaBox.children).filter(function (el) {
      if (!el || el.tagName !== 'DIV') return false;
      if (el.classList.contains('ws-gz-detail-empty')) return false;
      if (el.classList.contains('fujiaItem') || el.classList.contains('education-parent-group')) return true;
      var cls = (el.getAttribute && el.getAttribute('class')) || '';
      if (/\bfujiaItem_\d+\b/.test(cls)) return true;
      return Boolean(el.querySelector && el.querySelector('.tipsTitle, .bgBox'));
    });
  }

  function getGzRiderKey(item, idx) {
    if (item && item.id) return String(item.id);
    return 'idx_' + idx;
  }

  function getGzRiderCheckbox(item) {
    if (!item || !item.querySelector) return null;
    var box = item.querySelector('.checkBoxBox');
    if (box && box.querySelectorAll) {
      var inputs = box.querySelectorAll('input');
      for (var i = 0; i < inputs.length; i++) {
        if (!inputs[i].type || inputs[i].type === 'checkbox') return inputs[i];
      }
    }
    return item.querySelector('input.education-parent-checkbox') || null;
  }

  function getGzRiderTitle(item) {
    if (!item || !item.querySelector) return '';
    var tipsTitle = item.querySelector('.tipsTitle');
    var titleTextEl = tipsTitle && tipsTitle.querySelector ? tipsTitle.querySelector('.titleText') : null;
    if (titleTextEl) {
      if (titleTextEl.childNodes && titleTextEl.childNodes.length > 0) {
        var directParts = [];
        for (var i = 0; i < titleTextEl.childNodes.length; i++) {
          var node = titleTextEl.childNodes[i];
          if (node.nodeType === 3) {
            directParts.push(node.nodeValue || '');
          } else if (node.nodeType === 1 && node.classList && !node.classList.contains('selectTips')) {
            directParts.push(node.textContent || '');
          }
        }
        var joined = directParts.join(' ').replace(/\s+/g, ' ').trim();
        if (joined) return joined;
      }
      return (titleTextEl.textContent || '').replace(/\s+/g, ' ').trim();
    }
    if (!tipsTitle) return item.id || '未命名附加险';
    var parts = [];
    if (tipsTitle.childNodes && tipsTitle.childNodes.length > 0) {
      for (var j = 0; j < tipsTitle.childNodes.length; j++) {
        var cn = tipsTitle.childNodes[j];
        if (cn.nodeType === 3) {
          parts.push(cn.nodeValue || '');
        } else if (cn.nodeType === 1 && cn.classList &&
          !cn.classList.contains('toggleImg') &&
          !cn.classList.contains('ws-gz-detail-action') &&
          !cn.classList.contains('selectTips')) {
          parts.push(cn.textContent || '');
        }
      }
      var titleStr = parts.join(' ').replace(/\s+/g, ' ').trim();
      if (titleStr) return titleStr;
    }
    return (tipsTitle.textContent || '').replace(/\s+/g, ' ').trim() || item.id || '未命名附加险';
  }

  function getGzRiderTips(item) {
    if (!item || !item.querySelector) return '';
    var tipEl = item.querySelector('.selectTips');
    return tipEl ? (tipEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
  }

  function getGzRiderSummary(item) {
    if (!item || !item.querySelectorAll) return '';
    var lists = item.querySelectorAll('ul.select_lists');
    var rows = [];
    lists.forEach(function (ul) {
      Array.prototype.slice.call(ul.children || []).forEach(function (child) {
        if (child && child.tagName === 'LI') rows.push(child);
      });
    });
    var payVal = '';
    var termVal = '';
    var extraVals = [];
    rows.forEach(function (li) {
      if (li.style && li.style.display === 'none') return;
      var labelEl = li.querySelector('p.select_condition');
      var label = labelEl ? (labelEl.textContent || '').replace(/\s+/g, ' ').trim() : '';
      var inp = li.querySelector('input.test1Tip');
      var sel = li.querySelector('select');
      var val = '';
      if (inp && inp.value) val = String(inp.value).trim();
      else if (sel && sel.value) val = String(sel.value).trim();
      if (!val) return;
      if (label.indexOf('交费') !== -1 || label.indexOf('缴费') !== -1) {
        payVal = val;
      } else if (label.indexOf('保险期间') !== -1 || label.indexOf('保障期间') !== -1) {
        termVal = val;
      } else if (extraVals.length < 2) {
        extraVals.push(val);
      }
    });
    var summary = [];
    if (payVal) summary.push(payVal);
    if (termVal) summary.push(termVal);
    if (summary.length === 0 && extraVals.length > 0) summary = extraVals;
    return summary.join(' · ');
  }

  function toggleGzRiderSelection(item) {
    var cb = getGzRiderCheckbox(item);
    if (!cb) return false;
    if (cb.disabled) {
      var mask = item.querySelector('.checkBoxMask');
      if (mask && mask.click) mask.click();
      return false;
    }
    if (cb.click) {
      cb.click();
    } else {
      cb.checked = !cb.checked;
      triggerNativeInput(cb);
    }
    scheduleRidersRescan();
    return true;
  }

  function ensureGzRidersShell(fujiaContain, fujiaBox) {
    if (!fujiaContain || !fujiaBox) return null;
    fujiaContain.classList.add('ws-gz-riders-shell');

    var rightPane = fujiaContain.querySelector('.ws-gz-riders-right');
    if (!rightPane) {
      rightPane = createEl('div', { className: 'ws-gz-riders-right' });
      if (fujiaBox.parentNode === fujiaContain) {
        fujiaContain.insertBefore(rightPane, fujiaBox);
      } else {
        fujiaContain.appendChild(rightPane);
      }
      rightPane.appendChild(fujiaBox);
    } else if (fujiaBox.parentNode !== rightPane) {
      rightPane.appendChild(fujiaBox);
    }

    var leftPane = fujiaContain.querySelector('.ws-gz-riders-left');
    if (!leftPane) {
      leftPane = createEl('div', { className: 'ws-gz-riders-left' }, [
        createEl('div', { className: 'ws-gz-left-header' }, [
          createEl('div', { className: 'ws-gz-left-search-wrap' }, [
            createEl('input', {
              type: 'text',
              id: 'wsGzRiderSearch',
              className: 'ws-gz-search-input',
              placeholder: '搜索附加险名称或代码...',
              autocomplete: 'off'
            }),
            createEl('button', {
              type: 'button',
              id: 'wsGzRiderSearchClear',
              className: 'ws-gz-search-clear ws-hidden',
              title: '清空搜索',
              textContent: '×'
            })
          ]),
          createEl('div', { className: 'ws-gz-filter-tabs', role: 'tablist' }, [
            createEl('button', {
              type: 'button',
              className: 'ws-gz-filter-tab ws-active',
              'data-ws-filter': 'all'
            }, [
              '全部 ',
              createEl('span', { id: 'wsGzCountAll', className: 'ws-gz-tab-count', textContent: '0' })
            ]),
            createEl('button', {
              type: 'button',
              className: 'ws-gz-filter-tab',
              'data-ws-filter': 'checked'
            }, [
              '已选 ',
              createEl('span', { id: 'wsGzCountChecked', className: 'ws-gz-tab-count', textContent: '0' })
            ])
          ])
        ]),
        createEl('ul', { id: 'wsGzRiderList', className: 'ws-gz-rider-list' }),
        createEl('div', {
          id: 'wsGzRiderListEmpty',
          className: 'ws-gz-empty ws-hidden',
          textContent: '暂无匹配的附加险'
        })
      ]);
      fujiaContain.insertBefore(leftPane, rightPane);

      var searchInp = leftPane.querySelector('#wsGzRiderSearch');
      var searchClear = leftPane.querySelector('#wsGzRiderSearchClear');
      if (searchInp) {
        searchInp.addEventListener('input', function () {
          syncGzRidersSplitLayout(fujiaContain, fujiaBox);
        });
      }
      if (searchClear) {
        searchClear.addEventListener('click', function () {
          if (searchInp) {
            searchInp.value = '';
            if (searchInp.focus) searchInp.focus();
          }
          syncGzRidersSplitLayout(fujiaContain, fujiaBox);
        });
      }
      leftPane.querySelectorAll('.ws-gz-filter-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
          var mode = tab.getAttribute('data-ws-filter') || 'all';
          fujiaBox.dataset.wsFilterMode = mode;
          leftPane.querySelectorAll('.ws-gz-filter-tab').forEach(function (t) {
            t.classList.toggle('ws-active', t === tab);
          });
          syncGzRidersSplitLayout(fujiaContain, fujiaBox);
        });
      });
    }

    var detailEmpty = rightPane.querySelector('#wsGzRiderDetailEmpty');
    if (!detailEmpty) {
      detailEmpty = createEl('div', {
        id: 'wsGzRiderDetailEmpty',
        className: 'ws-gz-detail-empty ws-hidden',
        textContent: '请从左侧列表选择一项附加险，即可在右侧配置交费期间和保险期间'
      });
      rightPane.appendChild(detailEmpty);
    }

    return { leftPane: leftPane, rightPane: rightPane, detailEmpty: detailEmpty };
  }

  function syncGzDetailItemChrome(item, meta) {
    if (!item) return;
    var bgBox = item.querySelector('.bgBox');
    var tipsTitle = bgBox && bgBox.querySelector('.tipsTitle');
    if (tipsTitle) {
      var actionBtn = tipsTitle.querySelector('.ws-gz-detail-action');
      if (!actionBtn) {
        actionBtn = createEl('button', {
          type: 'button',
          className: 'ws-gz-detail-action'
        });
        actionBtn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          toggleGzRiderSelection(item);
        });
        tipsTitle.appendChild(actionBtn);
      }

      actionBtn.classList.remove('ws-is-bound', 'ws-is-checked', 'ws-is-disabled', 'ws-is-available');
      if (meta.isBoundMain) {
        actionBtn.textContent = '主险绑定 · 必选';
        actionBtn.classList.add('ws-is-bound');
        actionBtn.disabled = true;
      } else if (meta.isChecked) {
        actionBtn.textContent = '✓ 已添加（点击取消）';
        actionBtn.classList.add('ws-is-checked');
        actionBtn.disabled = false;
      } else if (meta.isDisabled) {
        actionBtn.textContent = '暂不可选';
        actionBtn.classList.add('ws-is-disabled');
        actionBtn.disabled = false;
      } else {
        actionBtn.textContent = '+ 添加此附加险';
        actionBtn.classList.add('ws-is-available');
        actionBtn.disabled = false;
      }
    }

    if (bgBox) {
      var hint = bgBox.querySelector('.ws-gz-unselected-hint');
      var showHint = !meta.isBoundMain && !meta.isChecked;
      if (showHint) {
        if (!hint) {
          hint = createEl('div', { className: 'ws-gz-unselected-hint' }, [
            createEl('div', {
              className: 'ws-gz-unselected-text',
              textContent: meta.isDisabled
                ? (meta.tips || '当前主险配置下暂不可选择此附加险')
                : '勾选启用此附加险后，即可配置交费期间、保险期间与保额等参数'
            }),
            createEl('button', {
              type: 'button',
              className: 'ws-gz-unselected-btn',
              textContent: '+ 添加并配置参数'
            })
          ]);
          var btn = hint.querySelector('.ws-gz-unselected-btn');
          if (btn) {
            btn.addEventListener('click', function (e) {
              e.preventDefault();
              e.stopPropagation();
              toggleGzRiderSelection(item);
            });
          }
          bgBox.appendChild(hint);
        }
        var txtEl = hint.querySelector('.ws-gz-unselected-text');
        var actBtn = hint.querySelector('.ws-gz-unselected-btn');
        if (txtEl) {
          txtEl.textContent = meta.isDisabled
            ? (meta.tips || '当前主险配置下暂不可选择此附加险')
            : '勾选启用此附加险后，即可配置交费期间、保险期间与保额等参数';
        }
        if (actBtn) {
          actBtn.classList.toggle('ws-hidden', meta.isDisabled);
        }
        hint.classList.remove('ws-hidden');
      } else if (hint) {
        hint.classList.add('ws-hidden');
      }
    }
  }

  function syncGzRidersSplitLayout(fujiaContain, fujiaBox) {
    if (!fujiaContain || !fujiaBox) return;

    isMutatingRidersDom = true;
    try {
      var shell = ensureGzRidersShell(fujiaContain, fujiaBox);
      if (!shell) return;

      var items = getGzRiderItems(fujiaBox);
      var records = items.map(function (item, idx) {
        var cb = getGzRiderCheckbox(item);
        var hasCheckbox = Boolean(cb);
        var isBoundMain = !hasCheckbox;
        var isChecked = hasCheckbox ? Boolean(cb.checked) : true;
        var isDisabled = hasCheckbox ? Boolean(cb.disabled) : false;
        return {
          item: item,
          key: getGzRiderKey(item, idx),
          code: item.id || '',
          title: getGzRiderTitle(item),
          tips: getGzRiderTips(item),
          summary: getGzRiderSummary(item),
          hasCheckbox: hasCheckbox,
          isBoundMain: isBoundMain,
          isChecked: isChecked,
          isDisabled: isDisabled
        };
      });

      var activeKey = (fujiaBox.dataset && fujiaBox.dataset.wsActiveRiderKey) || '';
      var hasActive = records.some(function (r) { return r.key === activeKey; });
      if (!hasActive && records.length > 0) {
        var firstChecked = null;
        for (var i = 0; i < records.length; i++) {
          if (records[i].hasCheckbox && records[i].isChecked) {
            firstChecked = records[i];
            break;
          }
        }
        activeKey = (firstChecked || records[0]).key;
        fujiaBox.dataset.wsActiveRiderKey = activeKey;
      }

      records.forEach(function (rec) {
        var isActive = rec.key === activeKey;
        rec.item.classList.toggle('ws-gz-item-active', isActive);
        rec.item.classList.toggle('ws-gz-item-hidden', !isActive);
        rec.item.classList.toggle('ws-gz-item-checked', rec.isChecked);
        rec.item.classList.toggle('ws-gz-item-disabled', rec.isDisabled && !rec.isChecked);
        syncGzDetailItemChrome(rec.item, rec);
      });

      if (shell.detailEmpty) {
        shell.detailEmpty.classList.toggle('ws-hidden', records.length > 0);
      }

      var searchInp = shell.leftPane.querySelector('#wsGzRiderSearch');
      var searchClear = shell.leftPane.querySelector('#wsGzRiderSearchClear');
      var rawQuery = searchInp ? String(searchInp.value || '').trim() : '';
      var query = rawQuery.toLowerCase();
      if (searchClear) searchClear.classList.toggle('ws-hidden', !rawQuery);

      var filterMode = (fujiaBox.dataset && fujiaBox.dataset.wsFilterMode) || 'all';
      var checkedCount = records.filter(function (r) { return r.isChecked; }).length;
      var countAllEl = shell.leftPane.querySelector('#wsGzCountAll');
      var countCheckedEl = shell.leftPane.querySelector('#wsGzCountChecked');
      if (countAllEl) countAllEl.textContent = String(records.length);
      if (countCheckedEl) countCheckedEl.textContent = String(checkedCount);

      var filtered = records.filter(function (rec) {
        if (filterMode === 'checked' && !rec.isChecked) return false;
        if (!query) return true;
        var hay = (rec.title + ' ' + rec.code + ' ' + rec.summary).toLowerCase();
        return hay.indexOf(query) !== -1;
      });

      var listEl = shell.leftPane.querySelector('#wsGzRiderList');
      var emptyEl = shell.leftPane.querySelector('#wsGzRiderListEmpty');
      if (listEl) {
        var sig = activeKey + '||' + filterMode + '||' + query + '||' + filtered.map(function (r) {
          return [r.key, r.title, r.code, r.isChecked ? '1' : '0', r.isDisabled ? '1' : '0', r.isBoundMain ? '1' : '0', r.summary, r.tips].join(':');
        }).join('|');

        if (listEl.dataset.wsRenderSig !== sig) {
          listEl.dataset.wsRenderSig = sig;
          while (listEl.firstChild) listEl.removeChild(listEl.firstChild);

          filtered.forEach(function (rec) {
            var isActive = rec.key === activeKey;
            var checkNode;
            if (rec.isBoundMain) {
              checkNode = createEl('span', {
                className: 'ws-gz-row-lock',
                title: '与主险绑定必选',
                textContent: '必选'
              });
            } else {
              checkNode = createEl('button', {
                type: 'button',
                className: 'ws-gz-check-btn' + (rec.isChecked ? ' ws-checked' : '') + (rec.isDisabled && !rec.isChecked ? ' ws-disabled' : ''),
                'aria-pressed': rec.isChecked ? 'true' : 'false',
                title: rec.isChecked ? '取消勾选' : (rec.isDisabled ? '暂不可选' : '勾选此附加险'),
                textContent: rec.isChecked ? '✓' : ''
              });
              checkNode.addEventListener('click', function (e) {
                e.preventDefault();
                e.stopPropagation();
                fujiaBox.dataset.wsActiveRiderKey = rec.key;
                toggleGzRiderSelection(rec.item);
              });
            }

            var subText = '';
            if (rec.isChecked) {
              subText = rec.summary || (rec.isBoundMain ? '主险绑定 · 已启用' : '已启用 · 无需额外参数');
            } else if (rec.isDisabled) {
              subText = rec.tips || '当前主险条件下不可选';
            } else {
              subText = rec.tips || '点击勾选并配置交费/保险期间';
            }

            var titleChildren = [
              createEl('span', { className: 'ws-gz-row-name', title: rec.title, textContent: rec.title })
            ];
            if (rec.code) {
              titleChildren.push(createEl('span', { className: 'ws-gz-row-code', textContent: rec.code }));
            }

            var row = createEl('li', {
              className: 'ws-gz-rider-row' +
                (isActive ? ' ws-active' : '') +
                (rec.isChecked ? ' ws-checked' : '') +
                (rec.isDisabled && !rec.isChecked ? ' ws-disabled' : ''),
              'data-ws-rider-key': rec.key
            }, [
              createEl('div', { className: 'ws-gz-row-check' }, [checkNode]),
              createEl('div', { className: 'ws-gz-row-main' }, [
                createEl('div', { className: 'ws-gz-row-title', title: rec.title }, titleChildren),
                createEl('div', { className: 'ws-gz-row-sub', textContent: subText })
              ]),
              createEl('span', { className: 'ws-gz-row-arrow', textContent: '›' })
            ]);

            row.addEventListener('click', function () {
              fujiaBox.dataset.wsActiveRiderKey = rec.key;
              if (!rec.isChecked && !rec.isBoundMain && !rec.isDisabled) {
                toggleGzRiderSelection(rec.item);
              }
              syncGzRidersSplitLayout(fujiaContain, fujiaBox);
            });

            listEl.appendChild(row);
          });
        }
      }

      if (emptyEl) {
        if (filtered.length === 0) {
          emptyEl.textContent = query
            ? '未找到匹配「' + rawQuery + '」的附加险'
            : (filterMode === 'checked' ? '暂未勾选任何附加险' : '当前主险暂无可选附加险');
          emptyEl.classList.remove('ws-hidden');
        } else {
          emptyEl.classList.add('ws-hidden');
        }
      }
    } finally {
      isMutatingRidersDom = false;
    }
  }

  function syncRidersCollapse() {
    var optBoxes = document.querySelectorAll('.optProductBox.select_contain');
    for (var i = 0; i < optBoxes.length; i++) {
      var optBox = optBoxes[i];
      var hasVisibleText = Boolean((optBox.textContent || '').trim());
      var hasVisibleControl = Boolean(optBox.querySelector('input:not([type="hidden"]), select, textarea, button, img'));
      optBox.classList.toggle('ws-hidden', !hasVisibleText && !hasVisibleControl);
    }

    var fujiaContain = document.querySelector('.fujiaContain');
    if (!fujiaContain) return;
    var fujiaTips = document.querySelector('.fujiaTips');
    var fujiaBox = fujiaContain.querySelector('.fujiaBox');

    if (fujiaBox) {
      syncGzRidersSplitLayout(fujiaContain, fujiaBox);
    }

    isMutatingRidersDom = true;
    try {
      fujiaContain.classList.remove('ws-collapsed');
      if (fujiaTips) {
        fujiaTips.classList.remove('ws-fujia-toggle', 'ws-collapsed');
        if (fujiaTips.getAttribute('role') === 'button') fujiaTips.removeAttribute('role');
        fujiaTips.removeAttribute('tabindex');
        fujiaTips.removeAttribute('aria-expanded');
        var meta = fujiaTips.querySelector('.ws-fujia-meta');
        if (meta && meta.parentNode) meta.parentNode.removeChild(meta);
      }
    } finally {
      isMutatingRidersDom = false;
    }
  }

  function isAddRisksPage() {
    if (typeof document === 'undefined') return false;
    return Boolean(
      document.querySelector('.select_add') &&
      document.getElementById('mainRisks') &&
      document.getElementById('selectRed')
    );
  }

  function findDirectChildByTag(parent, tagName) {
    if (!parent || !parent.children) return null;
    var target = String(tagName || '').toUpperCase();
    for (var i = 0; i < parent.children.length; i++) {
      if (parent.children[i].tagName === target) return parent.children[i];
    }
    return null;
  }

  function isMainRiskCardSelected(card, totalCards) {
    if (totalCards === 1) return true;
    var img = card.querySelector('img');
    if (img && img.style && img.style.display === 'block') return true;
    var borderStr = (card.style && ((card.style.borderColor || '') + ' ' + (card.style.border || ''))) || '';
    return /#de3c65|222,\s*60,\s*101/i.test(borderStr);
  }

  function enhanceAddRisksInline(rootEl) {
    var selectAdd = document.querySelector('.select_add');
    var mainRisks = document.getElementById('mainRisks');
    var fujiaxuan = document.getElementById('fujiaxuan');
    var selectedRed = document.getElementById('selectedRed');
    var selectRed = document.getElementById('selectRed');
    if (!selectAdd || !mainRisks || !selectRed) return;

    var mainCard = mainRisks.closest ? mainRisks.closest('.selected_product') : null;
    var ridersCard = fujiaxuan && fujiaxuan.closest ? fujiaxuan.closest('.selected_product') : null;

    isMutatingRidersDom = true;
    try {
      if (mainCard) mainCard.classList.add('ws-card-main-risks');
      if (ridersCard) ridersCard.classList.add('ws-card-add-risks');

      var triggerBtn = (ridersCard || rootEl || document).querySelector('.text_alert');
      if (triggerBtn) {
        var triggerBox = triggerBtn.closest ? triggerBtn.closest('.product_box') : triggerBtn.parentElement;
        if (triggerBox) triggerBox.classList.add('ws-add-risks-trigger-box');
        if (!triggerBtn.dataset.wsBlockPopup) {
          triggerBtn.dataset.wsBlockPopup = '1';
          triggerBtn.addEventListener('click', function (e) {
            e.preventDefault();
            if (e.stopImmediatePropagation) e.stopImmediatePropagation();
            if (e.stopPropagation) e.stopPropagation();
          }, true);
        }
      }

      var layerWrap = selectAdd.closest ? selectAdd.closest('.layui-layer') : null;
      if (layerWrap) {
        var times = layerWrap.getAttribute('times');
        if (times) {
          var shade = document.getElementById('layui-layer-shade' + times);
          if (shade && shade.parentNode) shade.parentNode.removeChild(shade);
        } else if (layerWrap.previousElementSibling &&
          layerWrap.previousElementSibling.classList &&
          layerWrap.previousElementSibling.classList.contains('layui-layer-shade')) {
          var prevShade = layerWrap.previousElementSibling;
          if (prevShade.parentNode) prevShade.parentNode.removeChild(prevShade);
        }
        if (selectAdd.parentNode) selectAdd.parentNode.removeChild(selectAdd);
        if (layerWrap.parentNode) layerWrap.parentNode.removeChild(layerWrap);
        if (document.body && document.body.classList) {
          document.body.classList.remove('bodyHidden');
        }
      }

      if (ridersCard) {
        if (fujiaxuan && fujiaxuan.parentNode === ridersCard) {
          if (selectAdd.parentNode !== ridersCard || fujiaxuan.nextElementSibling !== selectAdd) {
            fujiaxuan.insertAdjacentElement('afterend', selectAdd);
          }
        } else if (selectAdd.parentNode !== ridersCard) {
          ridersCard.appendChild(selectAdd);
        }
      }
      selectAdd.classList.add('ws-select-add-inline');
      if (selectAdd.style && selectAdd.style.display === 'none') {
        selectAdd.style.display = '';
      }

      var cardTitle = findDirectChildByTag(ridersCard, 'P');
      if (cardTitle && !document.getElementById('wsAddRisksCardMeta')) {
        cardTitle.appendChild(createEl('span', {
          id: 'wsAddRisksCardMeta',
          className: 'ws-card-header-meta'
        }));
      }

      var selectLeft = selectAdd.querySelector('.select_left');
      var selectLeftTitle = selectLeft && selectLeft.querySelector('.select_left_title');
      if (selectLeftTitle && !document.getElementById('wsSelectedRidersCount')) {
        selectLeftTitle.appendChild(createEl('span', {
          id: 'wsSelectedRidersCount',
          className: 'ws-pane-count'
        }));
      }

      var selectRight = selectAdd.querySelector('.select_right');
      var selectTags = selectRight && selectRight.querySelector('.select_tags');
      if (selectTags && !document.getElementById('wsRiderSearchInput')) {
        var searchWrap = createEl('div', { className: 'ws-rider-search-wrap' }, [
          createEl('input', {
            type: 'text',
            id: 'wsRiderSearchInput',
            className: 'ws-rider-search-input',
            placeholder: '搜索附加险名称或代码...',
            autocomplete: 'off'
          }),
          createEl('button', {
            type: 'button',
            id: 'wsRiderSearchClear',
            className: 'ws-rider-search-clear ws-hidden',
            title: '清空搜索',
            textContent: '×'
          }),
          createEl('span', {
            id: 'wsSelectableRidersCount',
            className: 'ws-pane-count'
          })
        ]);
        selectTags.appendChild(searchWrap);

        var searchInput = document.getElementById('wsRiderSearchInput');
        var searchClear = document.getElementById('wsRiderSearchClear');
        if (searchInput) {
          searchInput.addEventListener('input', function () {
            syncAddRisksState();
          });
        }
        if (searchClear) {
          searchClear.addEventListener('click', function () {
            if (searchInput) {
              searchInput.value = '';
              if (searchInput.focus) searchInput.focus();
            }
            syncAddRisksState();
          });
        }
      }

      if (selectedRed && !document.getElementById('wsSelectedRedEmpty')) {
        selectedRed.insertAdjacentElement('afterend', createEl('div', {
          id: 'wsSelectedRedEmpty',
          className: 'ws-add-risks-empty ws-hidden',
          textContent: '暂未选择险种'
        }));
      }
      if (selectRed && !document.getElementById('wsSelectRedEmpty')) {
        selectRed.insertAdjacentElement('afterend', createEl('div', {
          id: 'wsSelectRedEmpty',
          className: 'ws-add-risks-empty ws-hidden'
        }));
      }

      if (!selectRed.dataset.wsRowClickBound) {
        selectRed.dataset.wsRowClickBound = '1';
        selectRed.addEventListener('click', function (e) {
          var target = e.target;
          var li = target && target.closest ? target.closest('li') : null;
          if (!li || !selectRed.contains(li)) return;
          if (target.closest && target.closest('label, input')) return;
          var lbl = li.querySelector('label');
          if (lbl && lbl.click) lbl.click();
        });
      }
    } finally {
      isMutatingRidersDom = false;
    }
  }

  function syncAddRisksState() {
    var selectAdd = document.querySelector('.select_add');
    var mainRisks = document.getElementById('mainRisks');
    var fujiaxuan = document.getElementById('fujiaxuan');
    var selectedRed = document.getElementById('selectedRed');
    var selectRed = document.getElementById('selectRed');
    if (!selectAdd || !mainRisks || !selectRed) return;

    isMutatingRidersDom = true;
    try {
      var ridersCard = fujiaxuan && fujiaxuan.closest ? fujiaxuan.closest('.selected_product') : null;
      if (ridersCard && selectAdd.parentNode !== ridersCard) {
        if (fujiaxuan && fujiaxuan.parentNode === ridersCard) {
          fujiaxuan.insertAdjacentElement('afterend', selectAdd);
        } else {
          ridersCard.appendChild(selectAdd);
        }
      }
      selectAdd.classList.add('ws-select-add-inline');
      if (selectAdd.style && selectAdd.style.display === 'none') {
        selectAdd.style.display = '';
      }

      var mainCards = mainRisks.querySelectorAll('.product_name');
      var hasMainSelected = false;
      mainCards.forEach(function (card) {
        var selected = isMainRiskCardSelected(card, mainCards.length);
        card.classList.toggle('ws-main-selected', selected);
        if (selected) hasMainSelected = true;
      });

      var selectedLis = selectedRed
        ? Array.prototype.slice.call(selectedRed.children).filter(function (el) { return el.tagName === 'LI'; })
        : [];
      var removableSelected = 0;
      selectedLis.forEach(function (li) {
        var hasLabel = Boolean(li.querySelector('label'));
        li.classList.toggle('ws-risk-removable', hasLabel);
        li.classList.toggle('ws-risk-locked', !hasLabel);
        if (hasLabel) removableSelected++;
      });
      var totalSelected = selectedLis.length;

      var searchInput = document.getElementById('wsRiderSearchInput');
      var searchClear = document.getElementById('wsRiderSearchClear');
      var rawQuery = searchInput ? String(searchInput.value || '').trim() : '';
      var query = rawQuery.toLowerCase();
      if (searchClear) {
        searchClear.classList.toggle('ws-hidden', !rawQuery);
      }

      var selectLis = Array.prototype.slice.call(selectRed.children).filter(function (el) {
        return el.tagName === 'LI';
      });
      var totalSelectable = 0;
      var visibleSelectable = 0;
      var hasNotice = false;

      selectLis.forEach(function (li) {
        var lbl = li.querySelector('label');
        var codeEl = li.querySelector('i');
        var nameEl = li.querySelector('span');
        var isSelectable = Boolean(lbl || codeEl);

        if (!isSelectable) {
          li.classList.add('ws-rider-notice');
          li.classList.remove('ws-hidden');
          hasNotice = true;
          return;
        }

        li.classList.remove('ws-rider-notice');
        totalSelectable++;
        var codeTxt = (codeEl ? codeEl.textContent : '') || '';
        var nameTxt = (nameEl ? nameEl.textContent : '') || '';
        var combined = (codeTxt + ' ' + nameTxt + ' ' + (li.textContent || '')).toLowerCase();
        var matched = !query || combined.indexOf(query) !== -1;
        li.classList.toggle('ws-hidden', !matched);
        if (matched) visibleSelectable++;
      });

      var selCountEl = document.getElementById('wsSelectedRidersCount');
      if (selCountEl) selCountEl.textContent = totalSelected + ' 项';

      var availCountEl = document.getElementById('wsSelectableRidersCount');
      if (availCountEl) {
        availCountEl.textContent = query
          ? '匹配 ' + visibleSelectable + ' / ' + totalSelectable + ' 项'
          : '共 ' + totalSelectable + ' 项';
      }

      var cardMetaEl = document.getElementById('wsAddRisksCardMeta');
      if (cardMetaEl) {
        cardMetaEl.textContent = '已选 ' + totalSelected + ' 项 · 可选 ' + totalSelectable + ' 项';
      }

      var summaryEl = document.getElementById('wsAddRisksSummary');
      if (summaryEl) {
        summaryEl.classList.remove('ws-status-warn', 'ws-status-synced');
        if (mainCards.length > 1 && !hasMainSelected) {
          summaryEl.textContent = '请先选择主险产品';
          summaryEl.classList.add('ws-status-warn');
        } else if (removableSelected > 0) {
          summaryEl.textContent = '已加选 ' + removableSelected + ' 项附加险 · 可选 ' + totalSelectable + ' 项';
          summaryEl.classList.add('ws-status-synced');
        } else {
          summaryEl.textContent = '未加选附加险 · 可选 ' + totalSelectable + ' 项';
        }
      }

      var selectedEmptyEl = document.getElementById('wsSelectedRedEmpty');
      if (selectedEmptyEl) {
        selectedEmptyEl.textContent = '暂未选择险种';
        selectedEmptyEl.classList.toggle('ws-hidden', totalSelected > 0);
      }

      var selectEmptyEl = document.getElementById('wsSelectRedEmpty');
      if (selectEmptyEl) {
        if (query && totalSelectable > 0 && visibleSelectable === 0) {
          selectEmptyEl.textContent = '未找到匹配「' + rawQuery + '」的附加险';
          selectEmptyEl.classList.remove('ws-hidden');
        } else if (totalSelectable === 0 && !hasNotice) {
          if (mainCards.length > 1 && !hasMainSelected) {
            selectEmptyEl.textContent = '请先在上方选择主险产品，可选附加险将自动展示';
          } else if (totalSelected > 0) {
            selectEmptyEl.textContent = '当前主险暂无更多可选附加险，可直接点击「下一步」';
          } else {
            selectEmptyEl.textContent = '正在加载可选附加险...';
          }
          selectEmptyEl.classList.remove('ws-hidden');
        } else {
          selectEmptyEl.classList.add('ws-hidden');
        }
      }
    } finally {
      isMutatingRidersDom = false;
    }
  }

  function enhanceOverviewStep() {
    var rootEl = document.querySelector('.contain2') ||
      (document.querySelector('.person_premium') && document.querySelector('.person_premium').parentElement) ||
      (document.querySelector('.profitShowIndex-ul') && document.querySelector('.profitShowIndex-ul').parentElement) ||
      document.body;
    if (!rootEl) return;

    if (!document.getElementById('wsOverviewStepHeader')) {
      var stepHeader = createEl('div', { id: 'wsOverviewStepHeader', className: 'ws-step-header' }, [
        createEl('div', { className: 'ws-step-header-left' }, [
          createEl('span', { className: 'ws-step-pill', textContent: 'STEP 3 / 4' }),
          createEl('div', {}, [
            createEl('h2', { textContent: '利益演示概览' }),
            createEl('p', { textContent: '核对客户信息与投保方案保额及保费，确认后继续生成建议书' })
          ])
        ])
      ]);
      rootEl.insertBefore(stepHeader, rootEl.firstChild);
    }

    function markAmountColumns() {
      var tables = rootEl.querySelectorAll('table');
      tables.forEach(function (tbl) {
        var thead = tbl.tHead || tbl.querySelector('thead');
        var headerRow = thead ? thead.rows[thead.rows.length - 1] : tbl.querySelector('tr');
        if (!headerRow || !headerRow.cells) return;
        var centerIdx = new Set();
        Array.prototype.slice.call(headerRow.cells).forEach(function (cell, idx) {
          var txt = String(cell.textContent || '').replace(/\s+/g, '');
          if (/(?:保额|保费|金额|份数|合计|年交|首期|费用|交费|期间|代码)/.test(txt)) {
            centerIdx.add(idx);
            cell.classList.add('ws-overview-num-cell');
          }
        });
        if (!centerIdx.size) return;
        tbl.querySelectorAll('tbody tr, tr').forEach(function (tr) {
          if (tr === headerRow || !tr.cells) return;
          Array.prototype.slice.call(tr.cells).forEach(function (td, idx) {
            if (centerIdx.has(idx)) {
              td.classList.add('ws-overview-num-cell');
            }
          });
        });
      });
    }

    markAmountColumns();

    function styleOverviewActionButtons() {
      var scope = document.body || rootEl;
      if (!scope || typeof scope.querySelectorAll !== 'function') return;
      var candidates = scope.querySelectorAll('a, button, input[type="button"], input[type="submit"]');
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        if (!el || !el.classList) continue;
        if (el.closest && el.closest('.ws-step-header, ul.left-header, .left_bar, .layui-layer')) continue;
        var rawTxt = el.tagName === 'INPUT' ? (el.value || '') : (el.textContent || '');
        var txt = String(rawTxt).replace(/\s+/g, '').trim();
        if (!txt) continue;

        var isPrimary = el.classList.contains('buildProposal') ||
          /^(?:生成建议书|预览建议书|查看建议书|确认生成|下一步)$/.test(txt);
        var isSecondary = el.classList.contains('lastStep') ||
          el.classList.contains('set_btn') ||
          /^(?:上一步|返回|修改|取消)$/.test(txt) ||
          /预核保|健管服务/.test(txt);

        if (!isPrimary && !isSecondary) continue;
        if (isPrimary) {
          el.classList.add('ws-overview-btn-primary');
          el.classList.remove('ws-overview-btn-secondary');
        } else {
          el.classList.add('ws-overview-btn-secondary');
          el.classList.remove('ws-overview-btn-primary');
        }
        if (el.parentNode && el.parentNode.classList &&
            !el.parentNode.classList.contains('ws-overview-actions') &&
            el.parentNode !== document.body) {
          el.parentNode.classList.add('ws-overview-actions');
        }
      }
    }

    styleOverviewActionButtons();

    function shouldAutoSkipOverview() {
      var ref = String((typeof document !== 'undefined' && document.referrer) || '').toLowerCase();
      if (ref.indexOf('recommendation') !== -1 || ref.indexOf('profitdemo.html') !== -1) {
        try {
          if (typeof localStorage !== 'undefined' && localStorage) {
            localStorage.removeItem('ws_skip_overview_ts');
          }
        } catch (e) {}
        return false;
      }
      if (ref.indexOf('calculaedpremium') !== -1 || ref.indexOf('calculatedpremium') !== -1) {
        return true;
      }
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          var ts = Number(localStorage.getItem('ws_skip_overview_ts') || 0);
          if (ts > 0 && Date.now() - ts < 60 * 1000) {
            return true;
          }
        }
      } catch (e2) {}
      return false;
    }

    function findOverviewNextButton(scope) {
      var container = scope || rootEl || document.body;
      if (!container || typeof container.querySelectorAll !== 'function') return null;
      var priorityGroups = [
        container.querySelectorAll('.prev_next_btn a, .prev_next_btn button, p.font_rig a, p.font_rig button, .btn_box a, .btn_box button'),
        container.querySelectorAll('a, button, input[type="button"], input[type="submit"]')
      ];
      for (var gi = 0; gi < priorityGroups.length; gi++) {
        var candidates = priorityGroups[gi];
        for (var ci = 0; ci < candidates.length; ci++) {
          var el = candidates[ci];
          if (!el || (el.classList && el.classList.contains('lastStep'))) continue;
          if (el.style && el.style.display === 'none') continue;
          var txt = String(el.tagName === 'INPUT' ? (el.value || '') : (el.textContent || '')).replace(/\s+/g, '');
          var onclickAttr = String((typeof el.getAttribute === 'function' ? el.getAttribute('onclick') : '') || '');
          if (/上一步|返回|修改|取消|重置/.test(txt)) continue;
          if (/^(?:生成建议书|预览建议书|查看建议书|确认生成|下一步|继续)$/.test(txt) ||
              /生成建议书|预览建议书|下一步/.test(txt)) {
            return el;
          }
          if (onclickAttr && /(?:next|create|submit|recommendation|profit)/i.test(onclickAttr) &&
              !/(?:last|prev|back|return)/i.test(onclickAttr)) {
            return el;
          }
        }
      }
      return null;
    }

    function revealOverviewOnAbort() {
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
        document.documentElement.classList.remove('ws-overview-skipping');
      }
      if (typeof window !== 'undefined' && window.__wsPageLoader && typeof window.__wsPageLoader.done === 'function') {
        window.__wsPageLoader.done();
      }
    }

    function isOverviewBenefitReady() {
      if (typeof window !== 'undefined') {
        if (window.zhaohui === false) return false;
        if (Array.isArray(window.saveRecommendationDataList) && window.saveRecommendationDataList.length > 0) {
          return window.saveRecommendationDataList.every(function (item) {
            return item && item.calculateBenefitA && item.calculateBenefitA.proposalId;
          });
        }
        if (window.saveRecommendationData && typeof window.saveRecommendationData === 'object') {
          return Boolean(window.saveRecommendationData.calculateBenefitA && window.saveRecommendationData.calculateBenefitA.proposalId);
        }
      }
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          var rawList = localStorage.getItem('saveRecommendationDataList');
          if (rawList) {
            var parsedList = JSON.parse(rawList);
            if (Array.isArray(parsedList) && parsedList.length > 0) {
              return parsedList.every(function (item) {
                return item && item.calculateBenefitA && item.calculateBenefitA.proposalId;
              });
            }
          }
          var rawSingle = localStorage.getItem('saveRecommendationData');
          if (rawSingle) {
            var parsedSingle = JSON.parse(rawSingle);
            if (parsedSingle && typeof parsedSingle === 'object') {
              return Boolean(parsedSingle.calculateBenefitA && parsedSingle.calculateBenefitA.proposalId);
            }
          }
        }
      } catch (e) {}
      return true;
    }

    function hasBlockingOverviewLayer() {
      if (typeof document === 'undefined' || typeof document.querySelector !== 'function') return false;
      return Boolean(document.querySelector('.layui-layer-dialog, .layui-layer-page:not(.ws-hidden)'));
    }

    function tryAutoSkipOverview() {
      if (rootEl.dataset && rootEl.dataset.wsOverviewAutoSkipped === '1') return true;
      if (!shouldAutoSkipOverview()) {
        revealOverviewOnAbort();
        return true;
      }
      if (hasBlockingOverviewLayer() || (typeof window !== 'undefined' && window.zhaohui === false)) {
        revealOverviewOnAbort();
        return false;
      }
      if (!isOverviewBenefitReady()) {
        return false;
      }
      var nextBtn = findOverviewNextButton(document.body || rootEl);
      if (!nextBtn || typeof nextBtn.click !== 'function') return false;

      if (rootEl.dataset) rootEl.dataset.wsOverviewAutoSkipped = '1';
      if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
        document.documentElement.classList.add('ws-overview-skipping');
      }
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          localStorage.removeItem('ws_skip_overview_ts');
        }
      } catch (e) {}
      if (typeof window !== 'undefined' && window.__wsPageLoader && typeof window.__wsPageLoader.set === 'function') {
        window.__wsPageLoader.set(90);
      }
      captureFinalCreatedProposal('step-overview');
      var t = setTimeout(function () {
        safeClickElement(nextBtn);
      }, 60);
      if (t && typeof t.unref === 'function') t.unref();
      return true;
    }

    if (!tryAutoSkipOverview()) {
      var skipStartedAt = Date.now();
      var pollTimer = setInterval(function () {
        if (tryAutoSkipOverview()) {
          clearInterval(pollTimer);
        } else if (Date.now() - skipStartedAt > 10000) {
          clearInterval(pollTimer);
          revealOverviewOnAbort();
        }
      }, 80);
      if (pollTimer && typeof pollTimer.unref === 'function') pollTimer.unref();

      if (typeof MutationObserver !== 'undefined' && document.body && !document.body.dataset.wsOverviewSkipObserver) {
        document.body.dataset.wsOverviewSkipObserver = '1';
        var skipObs = new MutationObserver(function () {
          if (tryAutoSkipOverview()) {
            skipObs.disconnect();
            clearInterval(pollTimer);
          }
        });
        skipObs.observe(document.body, { childList: true, subtree: true });
        var timeoutTimer = setTimeout(function () {
          skipObs.disconnect();
          clearInterval(pollTimer);
          revealOverviewOnAbort();
        }, 10000);
        if (timeoutTimer && typeof timeoutTimer.unref === 'function') timeoutTimer.unref();
      }
    }
  }

  function enhanceRidersStep() {
    var rootEl = document.querySelector('.contain2') || document.querySelector('.select_contain') || document.body;
    if (!rootEl) return;

    var addRisksMode = isAddRisksPage();

    if (!document.getElementById('wsRidersStepHeader')) {
      isMutatingRidersDom = true;
      try {
        var headerChildren = [
          createEl('div', { className: 'ws-step-header-left' }, [
            createEl('span', { className: 'ws-step-pill', textContent: 'STEP 2 / 4' }),
            createEl('div', {}, [
              createEl('h2', { textContent: addRisksMode ? '选择附加险' : '产品参数与附加险配置' }),
              createEl('p', {
                textContent: addRisksMode
                  ? '确认已选主险后，直接在下方勾选或取消附加险，点选实时生效'
                  : '参数下拉已转为联动单选组，点选自动过滤兼容项，点击灰显项可一键切换'
              })
            ])
          ])
        ];
        if (addRisksMode) {
          headerChildren.push(createEl('span', {
            id: 'wsAddRisksSummary',
            className: 'ws-relation-status'
          }));
        }
        var stepHeader = createEl('div', { id: 'wsRidersStepHeader', className: 'ws-step-header' }, headerChildren);
        rootEl.insertBefore(stepHeader, rootEl.firstChild);
      } finally {
        isMutatingRidersDom = false;
      }
    }

    function scanRidersDom() {
      if (typeof document === 'undefined' || isMutatingRidersDom) return;
      if (isAddRisksPage()) {
        enhanceAddRisksInline(rootEl);
        syncAddRisksState();
        return;
      }
      document.querySelectorAll('.contain2 .select_div').forEach(syncCustomDropdownToRadios);
      document.querySelectorAll('.contain2 select').forEach(syncNativeSelectToRadios);
      var matrixRoot = document.getElementById('select_condition_lists');
      if (matrixRoot) syncAttrMatrixToolbar(matrixRoot);
      syncRidersCollapse();
      var activeAiPlan = readAiAutofillPlanSync();
      if (activeAiPlan) {
        applyAiPlanOnRiders(activeAiPlan, rootEl);
      }
    }

    activeRidersScanFn = scanRidersDom;
    scanRidersDom();
    setTimeout(scanRidersDom, 120);
    setTimeout(scanRidersDom, 400);

    var debouncedScan = Settings && Settings.debounce ? Settings.debounce(scanRidersDom, 80) : scanRidersDom;
    if (ridersObserver) {
      ridersObserver.disconnect();
      ridersObserver = null;
    }
    ridersObserver = new MutationObserver(function () {
      if (!isMutatingRidersDom) debouncedScan();
    });
    ridersObserver.observe(rootEl, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'value', 'style', 'class']
    });
  }

  function makeRailSvgIcon(kind, clsName) {
    var svgNS = 'http://www.w3.org/2000/svg';
    var makeSvgEl = function (tag) {
      return typeof document.createElementNS === 'function'
        ? document.createElementNS(svgNS, tag)
        : document.createElement(tag);
    };
    var svg = makeSvgEl('svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    if (clsName) svg.setAttribute('class', clsName);

    var iconMap = {
      'file-plus': [
        ['path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' }],
        ['polyline', { points: '14 2 14 8 20 8' }],
        ['line', { x1: '12', y1: '18', x2: '12', y2: '12' }],
        ['line', { x1: '9', y1: '15', x2: '15', y2: '15' }]
      ],
      compass: [
        ['circle', { cx: '12', cy: '12', r: '10' }],
        ['polygon', { points: '16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76' }]
      ],
      'file-text': [
        ['path', { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' }],
        ['polyline', { points: '14 2 14 8 20 8' }],
        ['line', { x1: '16', y1: '13', x2: '8', y2: '13' }],
        ['line', { x1: '16', y1: '17', x2: '8', y2: '17' }],
        ['line', { x1: '10', y1: '9', x2: '8', y2: '9' }]
      ],
      users: [
        ['path', { d: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' }],
        ['circle', { cx: '9', cy: '7', r: '4' }],
        ['path', { d: 'M23 21v-2a4 4 0 0 0-3-3.87' }],
        ['path', { d: 'M16 3.13a4 4 0 0 1 0 7.75' }]
      ],
      sliders: [
        ['line', { x1: '4', y1: '21', x2: '4', y2: '14' }],
        ['line', { x1: '4', y1: '10', x2: '4', y2: '3' }],
        ['line', { x1: '12', y1: '21', x2: '12', y2: '12' }],
        ['line', { x1: '12', y1: '8', x2: '12', y2: '3' }],
        ['line', { x1: '20', y1: '21', x2: '20', y2: '16' }],
        ['line', { x1: '20', y1: '12', x2: '20', y2: '3' }],
        ['line', { x1: '1', y1: '14', x2: '7', y2: '14' }],
        ['line', { x1: '9', y1: '8', x2: '15', y2: '8' }],
        ['line', { x1: '17', y1: '16', x2: '23', y2: '16' }]
      ],
      'log-out': [
        ['path', { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4' }],
        ['polyline', { points: '16 17 21 12 16 7' }],
        ['line', { x1: '21', y1: '12', x2: '9', y2: '12' }]
      ],
      'shield-check': [
        ['path', { d: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' }],
        ['polyline', { points: '9 12 11 14 15 10' }]
      ],
      grid: [
        ['rect', { x: '3', y: '3', width: '7', height: '7', rx: '1.5' }],
        ['rect', { x: '14', y: '3', width: '7', height: '7', rx: '1.5' }],
        ['rect', { x: '14', y: '14', width: '7', height: '7', rx: '1.5' }],
        ['rect', { x: '3', y: '14', width: '7', height: '7', rx: '1.5' }]
      ]
    };

    var els = iconMap[kind] || iconMap.grid;
    els.forEach(function (item) {
      var node = makeSvgEl(item[0]);
      Object.keys(item[1]).forEach(function (attr) {
        node.setAttribute(attr, item[1][attr]);
      });
      svg.appendChild(node);
    });
    return svg;
  }

  function resolveLeftRailIconKind(li) {
    var cls = li.className || '';
    var txt = (li.textContent || '').replace(/\s+/g, '');
    if (cls.indexOf('creatNewSis') !== -1 || txt.indexOf('新建建议书') !== -1) return 'file-plus';
    if (cls.indexOf('remittanceExpress') !== -1 || txt.indexOf('产品直通车') !== -1) return 'compass';
    if (cls.indexOf('myNewSis') !== -1 || txt.indexOf('我的建议书') !== -1) return 'file-text';
    if (cls.indexOf('myCustomer1') !== -1 || txt.indexOf('我的客户') !== -1) return 'users';
    if (cls.indexOf('ws-policy-review-tab') !== -1 || txt.indexOf('保单检视') !== -1) return 'shield-check';
    if (cls.indexOf('commentSet') !== -1 || txt.indexOf('通用设置') !== -1) return 'sliders';
    return 'grid';
  }

  function isNativeElementHidden(el) {
    if (!el) return false;
    if (el.hidden === true) return true;
    if (el.getAttribute && el.getAttribute('hidden') !== null) return true;
    if (el.style && (el.style.display === 'none' || el.style.visibility === 'hidden')) return true;
    var attrStyle = el.getAttribute ? String(el.getAttribute('style') || '') : '';
    if (attrStyle && /(?:display\s*:\s*none|visibility\s*:\s*hidden)/i.test(attrStyle)) return true;
    if (el.classList) {
      if (el.classList.contains('hide') || el.classList.contains('hidden') ||
          el.classList.contains('none') || el.classList.contains('dn') ||
          el.classList.contains('d-none')) {
        return true;
      }
    }
    return false;
  }

  function parseSwitchToken(text, stripLabel) {
    if (text == null) return null;
    var norm = String(text).replace(/\s+/g, '');
    if (stripLabel) {
      norm = norm.replace(/开门红|提前开放/g, '');
    }
    norm = norm.replace(/^[:：\-_/|]+|[:：\-_/|]+$/g, '');
    if (!norm) return null;
    if (/关闭|未开|未启|已关|禁用|停用|不开启|关|否|off|false|close|closed|disable|disabled|inactive|unchecked|unselect|unselected/i.test(norm)) {
      return false;
    }
    if (/开启|已开|已启|启用|打开|开|是|on|true|open|opened|enable|enabled|active|checked|select|selected/i.test(norm)) {
      return true;
    }
    return null;
  }

  function parseImgSrcSwitchState(src) {
    if (!src) return null;
    var clean = String(src).split(/[?#]/)[0];
    var file = clean.split('/').pop() || clean;
    var stripped = file.replace(/goodstart|preopen/gi, '');
    if (!stripped) return null;
    if (/(?:^|[_\-.])(off|close|closed|uncheck|unchecked|unselect|unselected|disable|disabled|inactive|gray|grey|no|false|0)(?:[_\-.]|$)|关|未/i.test(stripped)) {
      return false;
    }
    if (/(?:^|[_\-.])(on|open|opened|check|checked|select|selected|enable|enabled|active|red|orange|yes|true|1)(?:[_\-.]|$)|开/i.test(stripped)) {
      return true;
    }
    return null;
  }

  function parseClassSwitchState(clsStr) {
    if (!clsStr) return null;
    var tokens = String(clsStr).trim().split(/\s+/);
    var filtered = [];
    for (var i = 0; i < tokens.length; i++) {
      var tk = tokens[i];
      if (!tk) continue;
      if (/^ws-/i.test(tk)) continue;
      if (tk === 'goodStart' || tk === 'preOpen' || tk === 'left-header' || tk === 'bg_low_blue') continue;
      filtered.push(tk);
    }
    if (!filtered.length) return null;
    var joined = filtered.join(' ');
    if (/(?:^|[\s_\-])(off|close|closed|inactive|uncheck|unchecked|unselect|unselected|disable|disabled)(?:$|[\s_\-])/i.test(joined) ||
        /(?:Off|Close|Closed|Inactive|Uncheck|Unchecked|Unselect|Unselected|Disable|Disabled)$/.test(joined)) {
      return false;
    }
    if (/(?:^|[\s_\-])(active|on|open|opened|check|checked|select|selected|cur|current|bg_orange|enable|enabled)(?:$|[\s_\-])/i.test(joined) ||
        /(?:Active|On|Open|Opened|Check|Checked|Select|Selected|Enable|Enabled)$/.test(joined)) {
      return true;
    }
    return null;
  }

  function readStorageSwitchValue(storage) {
    if (!storage || typeof storage.getItem !== 'function') return null;
    var keys = ['goodStart', 'isGoodStart', 'goodStartFlag', 'goodStartStatus', 'goodStartOpen', 'goodstart'];
    for (var i = 0; i < keys.length; i++) {
      var val = storage.getItem(keys[i]);
      if (val != null && val !== '') {
        var parsed = parseSwitchToken(val, true);
        if (parsed !== null) return parsed;
        if (val === '0' || /^n$/i.test(val)) return false;
        if (val === '1' || /^y$/i.test(val)) return true;
      }
    }
    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      for (var j = 0; j < storage.length; j++) {
        var k = storage.key(j);
        if (!k || /^ws_/i.test(k)) continue;
        if (!/goodstart/i.test(k)) continue;
        var v = storage.getItem(k);
        if (v != null && v !== '') {
          var p = parseSwitchToken(v, true);
          if (p !== null) return p;
          if (v === '0' || /^n$/i.test(v)) return false;
          if (v === '1' || /^y$/i.test(v)) return true;
        }
      }
    }
    return null;
  }

  function parseStorageSwitchState() {
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage) {
        var sVal = readStorageSwitchValue(sessionStorage);
        if (sVal !== null) return sVal;
      }
    } catch (_) {}
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        var lVal = readStorageSwitchValue(localStorage);
        if (lVal !== null) return lVal;
      }
    } catch (_) {}
    return null;
  }

  function stripWsClasses(clsStr) {
    return String(clsStr || '')
      .split(/\s+/)
      .filter(function (tk) { return tk && !/^ws-/i.test(tk); })
      .sort()
      .join(' ');
  }

  function buildGoodStartDomSignature(li) {
    if (!li) return '';
    var parts = ['cls:' + stripWsClasses(li.className)];
    if (li.style && li.style.cssText) parts.push('sty:' + li.style.cssText);
    var ch = li.children || [];
    for (var i = 0; i < ch.length; i++) {
      var node = ch[i];
      if (!node || (node.classList && node.classList.contains('ws-rail-switch-ui'))) continue;
      var sub = [node.tagName || ''];
      sub.push('c=' + stripWsClasses(node.className));
      var src = node.getAttribute ? node.getAttribute('src') : (node.src || '');
      if (src) sub.push('src=' + src);
      if (node.style) {
        if (node.style.display) sub.push('d=' + node.style.display);
        if (node.style.background) sub.push('bg=' + node.style.background);
        if (node.style.backgroundImage) sub.push('bgi=' + node.style.backgroundImage);
      }
      if (node.hidden) sub.push('hid=1');
      var txt = (node.textContent || '').replace(/\s+/g, '');
      if (txt) sub.push('t=' + txt);
      if (node.querySelectorAll) {
        var imgs = node.querySelectorAll('img');
        for (var j = 0; j < imgs.length; j++) {
          var im = imgs[j];
          var imSrc = im.getAttribute ? im.getAttribute('src') : (im.src || '');
          sub.push('img[' + j + ']=' + imSrc + ':' + stripWsClasses(im.className) + ':' + (isNativeElementHidden(im) ? 'H' : 'V'));
        }
      }
      parts.push(sub.join('|'));
    }
    try {
      if (typeof sessionStorage !== 'undefined' && sessionStorage && typeof sessionStorage.getItem === 'function') {
        var gs = sessionStorage.getItem('goodStart');
        if (gs != null) parts.push('ss:' + gs);
      }
    } catch (_) {}
    return parts.join(';;');
  }

  function detectRailSwitchState(li) {
    if (!li) return { known: true, on: false, signature: '' };
    var sig = buildGoodStartDomSignature(li);

    // P1: 原生 checkbox / radio
    var chk = li.querySelector ? li.querySelector('input[type="checkbox"], input[type="radio"]') : null;
    if (chk && typeof chk.checked === 'boolean') {
      return { known: true, on: !!chk.checked, signature: sig };
    }

    // P2: aria-checked / data-* 状态属性（跳过 data-ws-*）
    var stateAttrs = ['aria-checked', 'data-checked', 'data-open', 'data-status', 'data-state', 'data-flag', 'data-on', 'data-switch'];
    var attrTargets = [li];
    var chAll = li.children || [];
    for (var a0 = 0; a0 < chAll.length; a0++) {
      var nd = chAll[a0];
      if (!nd || (nd.classList && nd.classList.contains('ws-rail-switch-ui'))) continue;
      if (isNativeElementHidden(nd)) continue;
      attrTargets.push(nd);
    }
    for (var t = 0; t < attrTargets.length; t++) {
      var target = attrTargets[t];
      if (!target || typeof target.getAttribute !== 'function') continue;
      for (var k = 0; k < stateAttrs.length; k++) {
        var attrVal = target.getAttribute(stateAttrs[k]);
        if (attrVal != null && attrVal !== '') {
          var attrParsed = parseSwitchToken(attrVal, false);
          if (attrParsed !== null) {
            return { known: true, on: attrParsed, signature: sig };
          }
        }
      }
    }

    // P3: 仅采集原生可见子节点文本，且先剥离「开门红」「提前开放」标签词
    var rawText = '';
    var hasNativeChild = false;
    for (var i = 0; i < chAll.length; i++) {
      var node = chAll[i];
      if (!node || (node.classList && node.classList.contains('ws-rail-switch-ui'))) continue;
      hasNativeChild = true;
      if (isNativeElementHidden(node)) continue;
      rawText += ' ' + (node.textContent || '');
    }
    if (!hasNativeChild) {
      rawText = li.textContent || '';
    }
    var textParsed = parseSwitchToken(rawText, true);
    if (textParsed !== null) {
      return { known: true, on: textParsed, signature: sig };
    }

    // P4: 原生可见 <img> 的 src / alt / title / className
    if (li.querySelectorAll) {
      var imgs = li.querySelectorAll('img');
      for (var m = 0; m < imgs.length; m++) {
        var img = imgs[m];
        if (!img || isNativeElementHidden(img)) continue;
        if (img.parentNode && img.parentNode !== li && isNativeElementHidden(img.parentNode)) continue;
        var imgSrc = img.getAttribute ? (img.getAttribute('src') || img.src || '') : (img.src || '');
        var imgSrcParsed = parseImgSrcSwitchState(imgSrc);
        if (imgSrcParsed !== null) {
          return { known: true, on: imgSrcParsed, signature: sig };
        }
        var imgAltTitle = '';
        if (img.getAttribute) {
          imgAltTitle = (img.getAttribute('alt') || '') + ' ' + (img.getAttribute('title') || '');
        }
        var imgAltParsed = parseSwitchToken(imgAltTitle, true);
        if (imgAltParsed !== null) {
          return { known: true, on: imgAltParsed, signature: sig };
        }
        var imgClsParsed = parseClassSwitchState(img.className);
        if (imgClsParsed !== null) {
          return { known: true, on: imgClsParsed, signature: sig };
        }
      }
    }

    // P5: li 自身及原生可见子节点的 className
    var liClsParsed = parseClassSwitchState(li.className);
    if (liClsParsed !== null) {
      return { known: true, on: liClsParsed, signature: sig };
    }
    for (var c = 0; c < chAll.length; c++) {
      var cNode = chAll[c];
      if (!cNode || (cNode.classList && cNode.classList.contains('ws-rail-switch-ui'))) continue;
      if (isNativeElementHidden(cNode)) continue;
      var cClsParsed = parseClassSwitchState(cNode.className);
      if (cClsParsed !== null) {
        return { known: true, on: cClsParsed, signature: sig };
      }
    }

    // P6: sessionStorage / localStorage 标志
    var storageParsed = parseStorageSwitchState();
    if (storageParsed !== null) {
      return { known: true, on: storageParsed, signature: sig };
    }

    // P7: 无语义签名映射兜底（纯「开门红」默认 false，点击后若 DOM 签名变化则翻转并记忆）
    if (!li._wsSwitchSigMap) li._wsSwitchSigMap = Object.create(null);
    if (Object.prototype.hasOwnProperty.call(li._wsSwitchSigMap, sig)) {
      return { known: false, on: !!li._wsSwitchSigMap[sig], signature: sig };
    }
    if (li._wsPendingClickUntil && Date.now() <= li._wsPendingClickUntil &&
        li._wsLastSig !== undefined && sig !== li._wsLastSig) {
      var flipped = !li._wsLastOn;
      li._wsSwitchSigMap[sig] = flipped;
      return { known: false, on: flipped, signature: sig };
    }
    li._wsSwitchSigMap[sig] = false;
    return { known: false, on: false, signature: sig };
  }

  function isRailSwitchOn(li) {
    return detectRailSwitchState(li).on;
  }

  function clearGoodStartResyncTimers(li) {
    if (!li || !li._wsResyncTimers) return;
    for (var i = 0; i < li._wsResyncTimers.length; i++) {
      clearTimeout(li._wsResyncTimers[i]);
    }
    li._wsResyncTimers = [];
  }

  function scheduleGoodStartResync(li) {
    if (!li) return;
    clearGoodStartResyncTimers(li);
    var delays = [0, 80, 250];
    li._wsResyncTimers = [];
    for (var i = 0; i < delays.length; i++) {
      (function (delay) {
        var timer = setTimeout(function () {
          syncLeftRailDom();
        }, delay);
        li._wsResyncTimers.push(timer);
      })(delays[i]);
    }
  }

  function isInteractiveSwitchChild(el) {
    if (!el || !el.tagName) return false;
    var tag = String(el.tagName).toUpperCase();
    if (tag === 'INPUT') {
      var type = String((el.getAttribute && el.getAttribute('type')) || el.type || '').toLowerCase();
      return type === 'checkbox' || type === 'radio';
    }
    if (tag === 'A' || tag === 'BUTTON' || tag === 'LABEL') return true;
    if (el.getAttribute && el.getAttribute('onclick')) return true;
    return false;
  }

  function findInteractiveSwitchTarget(li) {
    if (!li) return null;
    var queue = [];
    var ch = li.children || [];
    for (var i = 0; i < ch.length; i++) {
      if (ch[i] && (!ch[i].classList || !ch[i].classList.contains('ws-rail-switch-ui'))) {
        queue.push(ch[i]);
      }
    }
    while (queue.length) {
      var node = queue.shift();
      if (isInteractiveSwitchChild(node)) return node;
      var sub = node.children || [];
      for (var j = 0; j < sub.length; j++) {
        if (sub[j] && (!sub[j].classList || !sub[j].classList.contains('ws-rail-switch-ui'))) {
          queue.push(sub[j]);
        }
      }
    }
    return null;
  }

  function findFallbackClickableChild(li) {
    if (!li) return null;
    var ch = li.children || [];
    var priorityTags = ['IMG', 'SPAN', 'H6', 'P'];
    for (var p = 0; p < priorityTags.length; p++) {
      for (var i = 0; i < ch.length; i++) {
        var node = ch[i];
        if (!node || (node.classList && node.classList.contains('ws-rail-switch-ui'))) continue;
        if (String(node.tagName || '').toUpperCase() === priorityTags[p]) return node;
      }
    }
    for (var j = 0; j < ch.length; j++) {
      var anyNode = ch[j];
      if (!anyNode || (anyNode.classList && anyNode.classList.contains('ws-rail-switch-ui'))) continue;
      return anyNode;
    }
    return null;
  }

  function enhanceGoodStartSwitch(li) {
    if (!li || !li.classList) return;
    if (!li.classList.contains('ws-rail-switch-item')) {
      li.classList.add('ws-rail-switch-item');
    }
    if (!li._wsGoodStartClickBound && typeof li.addEventListener === 'function') {
      li._wsGoodStartClickBound = true;
      li.addEventListener('change', function () {
        li._wsPendingClickUntil = Date.now() + 800;
        scheduleGoodStartResync(li);
      });
      li.addEventListener('click', function (e) {
        if (li._wsForwardingClick) return;
        if (li._wsFallbackForwardTimer) {
          clearTimeout(li._wsFallbackForwardTimer);
          li._wsFallbackForwardTimer = null;
        }
        var beforeSig = li._wsLastSig;
        var beforeOn = li._wsLastOn;
        li._wsPendingClickUntil = Date.now() + 800;
        scheduleGoodStartResync(li);

        var interactiveTarget = findInteractiveSwitchTarget(li);
        var targetNode = e && e.target ? e.target : null;
        if (interactiveTarget &&
            targetNode !== interactiveTarget &&
            !(typeof interactiveTarget.contains === 'function' && targetNode && interactiveTarget.contains(targetNode)) &&
            (typeof interactiveTarget.click === 'function' || typeof interactiveTarget.dispatchEvent === 'function')) {
          li._wsForwardingClick = true;
          try {
            safeClickElement(interactiveTarget);
          } finally {
            li._wsForwardingClick = false;
          }
          scheduleGoodStartResync(li);
          return;
        }

        if (!interactiveTarget && (!targetNode || targetNode === li || (targetNode.classList && targetNode.classList.contains('ws-rail-switch-ui')))) {
          li._wsFallbackForwardTimer = setTimeout(function () {
            li._wsFallbackForwardTimer = null;
            if (li._wsForwardingClick) return;
            var curState = detectRailSwitchState(li);
            if (curState.signature === beforeSig && !!curState.on === !!beforeOn) {
              var fallbackChild = findFallbackClickableChild(li);
              if (fallbackChild && (typeof fallbackChild.click === 'function' || typeof fallbackChild.dispatchEvent === 'function')) {
                li._wsForwardingClick = true;
                try {
                  safeClickElement(fallbackChild);
                } finally {
                  li._wsForwardingClick = false;
                }
                li._wsPendingClickUntil = Date.now() + 800;
                scheduleGoodStartResync(li);
              }
            }
          }, 30);
        }
      });
    }

    var labelText = '开门红';
    var state = detectRailSwitchState(li);
    var isOn = !!state.on;
    var nextVal = isOn ? '1' : '0';

    if (!li._wsSwitchSigMap) li._wsSwitchSigMap = Object.create(null);
    if (state.known && state.signature) {
      li._wsSwitchSigMap[state.signature] = isOn;
    }
    var prevKnownOn = li._wsLastOn;
    li._wsLastSig = state.signature;
    li._wsLastOn = isOn;
    if (prevKnownOn !== undefined && prevKnownOn !== isOn) {
      li._wsPendingClickUntil = 0;
      clearGoodStartResyncTimers(li);
    }

    var children = li.children || [];
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      if (!child || !child.classList) continue;
      if (child.classList.contains('ws-rail-switch-ui')) continue;
      if (isInteractiveSwitchChild(child)) {
        child.classList.remove('ws-rail-switch-native-hidden');
        if (!child.classList.contains('ws-rail-switch-native-hitbox')) {
          child.classList.add('ws-rail-switch-native-hitbox');
        }
      } else {
        child.classList.remove('ws-rail-switch-native-hitbox');
        if (!child.classList.contains('ws-rail-switch-native-hidden')) {
          child.classList.add('ws-rail-switch-native-hidden');
        }
      }
    }

    var ui = li.querySelector ? li.querySelector('.ws-rail-switch-ui') : null;
    if (!ui) {
      ui = createEl('div', { className: 'ws-rail-switch-ui', 'aria-hidden': 'true' }, [
        createEl('span', { className: 'ws-rail-switch-label', textContent: labelText }),
        createEl('span', { className: 'ws-rail-switch-track' }, [
          createEl('span', { className: 'ws-rail-switch-thumb' })
        ])
      ]);
      li.appendChild(ui);
    }

    var prevVal = li.getAttribute ? li.getAttribute('data-ws-switch-on') : null;
    if (prevVal !== nextVal) {
      if (li.setAttribute) li.setAttribute('data-ws-switch-on', nextVal);
      if (li.dataset) li.dataset.wsSwitchOn = nextVal;
      if (isOn) li.classList.add('ws-switch-on');
      else li.classList.remove('ws-switch-on');
      if (li.setAttribute) li.setAttribute('title', labelText + '：' + (isOn ? '已开启' : '已关闭'));
    } else if (isOn && !li.classList.contains('ws-switch-on')) {
      li.classList.add('ws-switch-on');
    } else if (!isOn && li.classList.contains('ws-switch-on')) {
      li.classList.remove('ws-switch-on');
    }
  }

  function syncLeftRailBottomGroup(leftHeader) {
    if (!leftHeader) return;
    var items = leftHeader.querySelectorAll('li');
    var firstBottom = null;
    var bestOrder = 9999;
    for (var i = 0; i < items.length; i++) {
      var li = items[i];
      if (!li || !li.classList) continue;
      var isBottom = li.classList.contains('goodStart') ||
        li.classList.contains('ws-account-rail-tab');
      if (!isBottom) continue;
      var styleDisp = li.style && li.style.display;
      var attrStyle = li.getAttribute ? String(li.getAttribute('style') || '') : '';
      if (styleDisp === 'none' || /display\s*:\s*none/i.test(attrStyle)) continue;
      var ord = li.classList.contains('ws-account-rail-tab') ? 90 : 95;
      if (ord < bestOrder) {
        bestOrder = ord;
        firstBottom = li;
      }
    }
    for (var j = 0; j < items.length; j++) {
      var item = items[j];
      if (!item || !item.classList) continue;
      if (item !== firstBottom && item.classList.contains('ws-rail-bottom-first')) {
        item.classList.remove('ws-rail-bottom-first');
      }
    }
    if (firstBottom && firstBottom.classList && !firstBottom.classList.contains('ws-rail-bottom-first')) {
      firstBottom.classList.add('ws-rail-bottom-first');
    }
  }

  var leftRailObserver = null;
  var isSyncingLeftRail = false;
  var leftRailSyncTimer = null;
  var lastLeftRailSyncAt = 0;

  function resolveHomeUrl() {
    var p = typeof window !== 'undefined' && window.location && window.location.pathname
      ? String(window.location.pathname)
      : '';
    var idx = p.indexOf('/NewSIS/SIS/web/');
    if (idx !== -1) {
      return p.slice(0, idx) + '/NewSIS/SIS/web/home/home.html';
    }
    return '/NewSIS/SIS/web/home/home.html';
  }

  function navigateToHome() {
    if (typeof window === 'undefined' || !window.location) return;
    window.location.href = resolveHomeUrl();
  }

  function bindLeftRailLogoHome(li) {
    if (!li) return;
    if (li.dataset && li.dataset.wsHomeBound === '1') return;
    if (li.dataset) li.dataset.wsHomeBound = '1';
    if (typeof li.setAttribute === 'function') {
      li.setAttribute('role', 'button');
      li.setAttribute('tabindex', '0');
      li.setAttribute('title', '返回首页');
      li.setAttribute('aria-label', '返回首页');
    }
    if (typeof li.addEventListener === 'function') {
      li.addEventListener('click', function (e) {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        navigateToHome();
      });
      li.addEventListener('keydown', function (e) {
        if (e && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.stopPropagation();
          navigateToHome();
        }
      });
    }
  }

  function syncLeftRailDom() {
    if (typeof document === 'undefined' || !document) return;
    if (isSyncingLeftRail) return;
    isSyncingLeftRail = true;
    try {
      var leftHeader = document.querySelector('ul.left-header');
      if (leftHeader) {
        var items = leftHeader.querySelectorAll('li');
        for (var i = 0; i < items.length; i++) {
          var li = items[i];
          if (!li || !li.classList) continue;
          if (li.classList.contains('logoArea')) {
            bindLeftRailLogoHome(li);
            continue;
          }
          if (li.classList.contains('preOpen')) {
            continue;
          }
          if (li.classList.contains('goodStart')) {
            enhanceGoodStartSwitch(li);
            continue;
          }
          if (!li.classList.contains('ws-rail-item')) {
            li.classList.add('ws-rail-item');
          }

          var nativeIcons = li.querySelectorAll('img, i, svg:not(.ws-rail-svg)');
          for (var j = 0; j < nativeIcons.length; j++) {
            if (nativeIcons[j].classList && nativeIcons[j].classList.contains('ws-rail-avatar')) continue;
            if (nativeIcons[j].classList && !nativeIcons[j].classList.contains('ws-rail-native-icon-hidden')) {
              nativeIcons[j].classList.add('ws-rail-native-icon-hidden');
            }
          }

          if (!li.querySelector('.ws-rail-icon')) {
            var iconWrap = createEl('span', { className: 'ws-rail-icon', 'aria-hidden': 'true' }, [
              makeRailSvgIcon(resolveLeftRailIconKind(li), 'ws-rail-svg')
            ]);
            li.insertBefore(iconWrap, li.firstChild);
          }
        }
        syncLeftRailBottomGroup(leftHeader);
      }

      var cancelBtn = typeof document.getElementById === 'function'
        ? document.getElementById('cancelAction')
        : document.querySelector('#cancelAction');
      if (leftHeader && leftHeader.classList) {
        var hasFixedLogout = !!(cancelBtn && cancelBtn.parentNode !== leftHeader.parentNode);
        if (leftHeader.classList.contains('ws-has-fixed-logout') !== hasFixedLogout) {
          if (hasFixedLogout) leftHeader.classList.add('ws-has-fixed-logout');
          else leftHeader.classList.remove('ws-has-fixed-logout');
        }
      }
      if (cancelBtn) {
        var cancelImgs = cancelBtn.querySelectorAll('img, i, svg:not(.ws-rail-logout-svg)');
        for (var k = 0; k < cancelImgs.length; k++) {
          if (cancelImgs[k].classList && !cancelImgs[k].classList.contains('ws-rail-native-icon-hidden')) {
            cancelImgs[k].classList.add('ws-rail-native-icon-hidden');
          }
        }
        if (!cancelBtn.querySelector('.ws-rail-logout-icon')) {
          var logoutWrap = createEl('span', { className: 'ws-rail-logout-icon', 'aria-hidden': 'true' }, [
            makeRailSvgIcon('log-out', 'ws-rail-logout-svg')
          ]);
          cancelBtn.insertBefore(logoutWrap, cancelBtn.firstChild);
        }
      }
    } finally {
      if (leftRailObserver && typeof leftRailObserver.takeRecords === 'function') {
        leftRailObserver.takeRecords();
      }
      isSyncingLeftRail = false;
    }
  }

  function enhanceLeftRail() {
    lastLeftRailSyncAt = Date.now();
    syncLeftRailDom();

    // AIA loads ../header/head.html asynchronously into .headUl via jQuery .load().
    // Observe the left rail container (or body until it mounts) so icons are replaced
    // immediately once head.html arrives.
    if (typeof MutationObserver === 'function' && typeof document !== 'undefined') {
      var observeTarget = document.querySelector('.left_bar_lef') ||
        document.querySelector('.headUl') ||
        document.querySelector('.left_bar') ||
        document.body;
      if (observeTarget && !observeTarget.dataset.wsRailObserved) {
        observeTarget.dataset.wsRailObserved = '1';
        if (leftRailObserver) leftRailObserver.disconnect();
        leftRailObserver = new MutationObserver(function () {
          if (isSyncingLeftRail) return;
          var now = Date.now();
          if (now - lastLeftRailSyncAt < 24) {
            if (!leftRailSyncTimer) {
              leftRailSyncTimer = setTimeout(function () {
                leftRailSyncTimer = null;
                lastLeftRailSyncAt = Date.now();
                syncLeftRailDom();
              }, 30);
            }
            return;
          }
          lastLeftRailSyncAt = now;
          syncLeftRailDom();
        });
        leftRailObserver.observe(observeTarget, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['class', 'style', 'src', 'hidden', 'checked', 'aria-checked', 'data-status', 'data-state', 'data-open', 'data-checked', 'data-flag']
        });
      }
    }
  }

  function enhanceStepperSidebar(page) {
    var rig = document.querySelector('.left_bar_rig');
    if (!rig) return;
    rig.classList.add('ws-stepper-enhanced');

    var topBar = rig.querySelector('p');
    if (topBar && !topBar.querySelector('.ws-stepper-title')) {
      var titleEl = createEl('span', { className: 'ws-stepper-title', textContent: '建议书流程' });
      topBar.insertBefore(titleEl, topBar.firstChild);
    }

    var pageToIdx = {
      'step-customer': 0,
      'step-product': 1,
      'step-riders': 1,
      'step-premium': 1,
      'step-overview': 2,
      'proposal-view': 3
    };
    var items = rig.querySelectorAll('ul > li');
    var activeIdx = Object.prototype.hasOwnProperty.call(pageToIdx, page) ? pageToIdx[page] : -1;
    if (activeIdx === -1) {
      for (var k = 0; k < items.length; k++) {
        if (items[k].querySelector('.bor_red')) {
          activeIdx = k;
          break;
        }
      }
      if (activeIdx === -1) activeIdx = 0;
    }

    var activeSub = '当前步骤';
    if (activeIdx === 1) {
      if (page === 'step-product') activeSub = '选择主险';
      else if (page === 'step-riders') activeSub = '配置附加险';
      else if (page === 'step-premium') activeSub = '保费测算';
    }
    var upcomingLabels = ['待填写', '待配置', '待演示', '待生成'];

    items.forEach(function (li, idx) {
      li.classList.remove('ws-step-done', 'ws-step-active', 'ws-step-upcoming');
      var subText;
      if (idx < activeIdx) {
        li.classList.add('ws-step-done');
        subText = '已完成';
      } else if (idx === activeIdx) {
        li.classList.add('ws-step-active');
        subText = activeSub;
      } else {
        li.classList.add('ws-step-upcoming');
        subText = upcomingLabels[idx] || '待进行';
      }

      var h6 = li.querySelector('h6');
      if (h6) {
        var subEl = h6.querySelector('.ws-step-sub');
        if (!subEl) {
          subEl = createEl('small', { className: 'ws-step-sub', textContent: subText });
          h6.appendChild(subEl);
        } else {
          subEl.textContent = subText;
        }
      }
    });
  }

  function enhancePremiumStep() {
    var rootEl = document.querySelector('.contain2') ||
      (document.querySelector('.person_premium') && document.querySelector('.person_premium').parentElement) ||
      document.body;
    if (!rootEl) return;

    if (!document.getElementById('wsPremiumStepHeader')) {
      var stepHeader = createEl('div', { id: 'wsPremiumStepHeader', className: 'ws-step-header' }, [
        createEl('div', { className: 'ws-step-header-left' }, [
          createEl('span', { className: 'ws-step-pill', textContent: 'STEP 2 / 4' }),
          createEl('div', {}, [
            createEl('h2', { textContent: '保费测算' }),
            createEl('p', { textContent: '确认缴费方式并调整保额或保费，点击「计算保费」刷新测算结果' })
          ])
        ])
      ]);
      rootEl.insertBefore(stepHeader, rootEl.firstChild);
    }

    var lastToolAnchor = null;
    var lastCalcCard = null;
    var lastEditedCoverageInput = null;
    if (!rootEl._wsMinCoverageAppliedMap) rootEl._wsMinCoverageAppliedMap = {};

    function parseMinCoverageFromMessage(msg) {
      var text = String(msg || '').replace(/\s+/g, ' ').trim();
      if (!text) return null;
      if (/(?:最高|上限|超出|超过|不能高于|不得高于|不能超过|不得超过|过多|过高)/.test(text) &&
          !/(?:过低|最低|不能低于|不得低于|不能小于|不得小于|不低于|不少于|下限)/.test(text)) {
        return null;
      }
      var isLowTrigger = /(?:保额|保险金额|基本保额).*(?:过低|不能低于|不得低于|不能小于|不得小于|不低于|不少于|大于等于|最低(?:为|是|应为|限额)?)|(?:最低(?:基本)?保额|最小保额|保额下限)/.test(text);
      if (!isLowTrigger) return null;

      var m = text.match(/(?:不能低于|不得低于|不能小于|不得小于|不低于|不少于|大于等于|最低(?:基本)?(?:保额|保险金额)?(?:为|是|应为|限额)?|下限(?:为|是)?)\s*[：:为]?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*(万(?:元)?|元)?/i);
      if (!m) {
        m = text.match(/([0-9][0-9,]*(?:\.[0-9]+)?)\s*(万(?:元)?|元)/i);
      }
      if (!m) return null;

      var rawNum = Number(String(m[1]).replace(/,/g, ''));
      if (!Number.isFinite(rawNum) || rawNum <= 0) return null;
      var unit = String(m[2] || '');
      var isWan = unit.indexOf('万') !== -1;
      var amountInYuan = isWan ? Math.round(rawNum * 10000 * 100) / 100 : rawNum;
      return {
        rawNum: rawNum,
        isWan: isWan,
        amountInYuan: amountInYuan
      };
    }

    function isCoverageInputInWan(inp) {
      if (!inp) return false;
      var cell = inp.closest ? inp.closest('td, div, li') : inp.parentElement;
      var txt = cell ? String(cell.textContent || '') : '';
      return /万元/.test(txt);
    }

    function findCardCoverageInputs(card) {
      if (!card) return [];
      var found = [];
      var seen = new Set();
      function addIfValid(inp) {
        if (!inp || seen.has(inp)) return;
        if (inp.disabled || inp.readOnly) return;
        if (inp.type === 'hidden' || inp.type === 'radio' || inp.type === 'checkbox') return;
        seen.add(inp);
        var tr = inp.closest ? inp.closest('tr') : null;
        var rowText = tr ? String(tr.textContent || '') : String(card.textContent || '');
        found.push({
          input: inp,
          card: card,
          rowText: rowText,
          isWanUnit: isCoverageInputInWan(inp)
        });
      }

      card.querySelectorAll('td[rel="mainRiskscoverageEnable"] input, input[id^="baoe"], input[id*="coverage" i], input[id*="Coverage"]').forEach(addIfValid);
      card.querySelectorAll('table').forEach(function (tbl) {
        var ths = tbl.querySelectorAll('thead th, tr:first-child th');
        var covIdxs = [];
        for (var hi = 0; hi < ths.length; hi++) {
          if (/保额|保险金额/.test(String(ths[hi].textContent || ''))) covIdxs.push(hi);
        }
        if (covIdxs.length === 0) return;
        tbl.querySelectorAll('tbody tr, tr').forEach(function (tr) {
          var cells = tr.cells || tr.querySelectorAll('td');
          covIdxs.forEach(function (ci) {
            if (cells && cells[ci]) {
              cells[ci].querySelectorAll('input').forEach(addIfValid);
            }
          });
        });
      });
      return found;
    }

    function formatCoverageNumericValue(num) {
      if (!Number.isFinite(num) || num <= 0) return '';
      if (Math.abs(num - Math.round(num)) < 1e-6) return String(Math.round(num));
      return String(Math.round(num * 100) / 100);
    }

    function applyMinCoverageFromMessage(msg, sourceModalEl) {
      var parsed = parseMinCoverageFromMessage(msg);
      if (!parsed) return false;

      var allCards = Array.prototype.slice.call(
        document.querySelectorAll('#multipleJsbf .panel.product_table, .contain2 > .panel.product_table')
      );
      var orderedCards = [];
      if (lastEditedCoverageInput && lastEditedCoverageInput.closest) {
        var editedCard = lastEditedCoverageInput.closest('.panel.product_table');
        if (editedCard) orderedCards.push(editedCard);
      }
      if (lastCalcCard && orderedCards.indexOf(lastCalcCard) === -1) {
        orderedCards.push(lastCalcCard);
      }
      allCards.forEach(function (c) {
        if (orderedCards.indexOf(c) === -1) orderedCards.push(c);
      });

      var entries = [];
      orderedCards.forEach(function (c) {
        findCardCoverageInputs(c).forEach(function (e) { entries.push(e); });
      });
      if (entries.length === 0) return false;

      var normMsg = String(msg || '').replace(/\s+/g, '');
      var chosen = null;

      // 1. Prefer entry whose row risk name appears in the error message and current value < target
      for (var i = 0; i < entries.length; i++) {
        var ent = entries[i];
        var targetNum = ent.isWanUnit ? (parsed.amountInYuan / 10000) : parsed.amountInYuan;
        var curRaw = String(ent.input.value || '').replace(/[,，\s]/g, '').trim();
        var curNum = curRaw ? Number(curRaw) : 0;
        var needsRaise = !curRaw || !Number.isFinite(curNum) || curNum < targetNum;
        if (!needsRaise) continue;

        var nameTd = ent.input.closest && ent.input.closest('tr')
          ? ent.input.closest('tr').querySelector('td[rel="mainRisksName"], td:nth-child(2)')
          : null;
        var riskName = nameTd ? String(nameTd.textContent || '').replace(/^主险[:：]\s*/, '').replace(/\s+/g, '') : '';
        if (riskName && normMsg.indexOf(riskName) !== -1) {
          chosen = ent;
          break;
        }
      }

      // 2. Prefer lastEditedCoverageInput if it needs raising
      if (!chosen && lastEditedCoverageInput) {
        for (var j = 0; j < entries.length; j++) {
          if (entries[j].input === lastEditedCoverageInput) {
            var tNum = entries[j].isWanUnit ? (parsed.amountInYuan / 10000) : parsed.amountInYuan;
            var cRaw = String(entries[j].input.value || '').replace(/[,，\s]/g, '').trim();
            var cNum = cRaw ? Number(cRaw) : 0;
            if (!cRaw || !Number.isFinite(cNum) || cNum < tNum) {
              chosen = entries[j];
            }
            break;
          }
        }
      }

      // 3. Fallback: first entry in priority card order whose current value is below target
      if (!chosen) {
        for (var k = 0; k < entries.length; k++) {
          var e2 = entries[k];
          var target2 = e2.isWanUnit ? (parsed.amountInYuan / 10000) : parsed.amountInYuan;
          var raw2 = String(e2.input.value || '').replace(/[,，\s]/g, '').trim();
          var num2 = raw2 ? Number(raw2) : 0;
          if (!raw2 || !Number.isFinite(num2) || num2 < target2) {
            chosen = e2;
            break;
          }
        }
      }
      if (!chosen) return false;

      var finalNum = chosen.isWanUnit ? (parsed.amountInYuan / 10000) : parsed.amountInYuan;
      var finalStr = formatCoverageNumericValue(finalNum);
      if (!finalStr) return false;

      var inputKey = (chosen.input.id || chosen.card.id || 'cov') + ':' + finalStr;
      if (rootEl._wsMinCoverageAppliedMap[inputKey]) return false;
      rootEl._wsMinCoverageAppliedMap[inputKey] = true;

      setInputValue(chosen.input, finalStr);

      if (sourceModalEl) {
        var dismissBtn = sourceModalEl.querySelector('.layui-layer-btn0') ||
          sourceModalEl.querySelector('.layui-layer-close');
        if (dismissBtn && typeof dismissBtn.click === 'function') {
          try { safeClickElement(dismissBtn); } catch (e) {}
        }
      }

      var cardCalcBtn = chosen.card.querySelector('a[onclick*="stepOneEventMoney"]');
      if (cardCalcBtn && typeof cardCalcBtn.click === 'function') {
        var tCalc = setTimeout(function () {
          try { safeClickElement(cardCalcBtn); } catch (e) {}
        }, 60);
        if (tCalc && typeof tCalc.unref === 'function') tCalc.unref();
      }

      toast('检测到保额过低，已自动填写最低保额 ' + finalStr + (chosen.isWanUnit ? ' 万元' : ' 元'), 'info');
      return true;
    }

    function tagPremiumToolButtons(scope) {
      var container = scope || rootEl;
      if (!container) return;
      var candidates = container.querySelectorAll('a, button, input[type="button"], span, div');
      candidates.forEach(function (el) {
        if ((el.tagName === 'SPAN' || el.tagName === 'DIV') && el.children.length > 0) return;
        var txt = (el.tagName === 'INPUT' ? el.value : el.textContent) || '';
        txt = txt.replace(/\s+/g, '');
        if (!txt) return;
        if (txt.indexOf('领取模') !== -1) {
          el.classList.add('ws-prem-tool-btn', 'ws-prem-template-btn');
        } else if (txt.indexOf('保额试算') !== -1) {
          el.classList.add('ws-prem-tool-btn', 'ws-prem-calc-btn');
        } else {
          return;
        }
        if (!el.dataset.wsAnchorBound) {
          el.dataset.wsAnchorBound = '1';
          el.addEventListener('click', function () {
            lastToolAnchor = { el: el, ts: Date.now() };
          }, true);
        }
      });
    }

    function positionAnchoredPopup(modalEl, anchorEl) {
      if (!modalEl || !anchorEl || !document.body.contains(anchorEl)) return;
      var rect = anchorEl.getBoundingClientRect();
      var vw = window.innerWidth || document.documentElement.clientWidth || 1200;
      var vh = window.innerHeight || document.documentElement.clientHeight || 800;
      var popW = modalEl.offsetWidth || 420;
      var popH = modalEl.offsetHeight || 280;
      var margin = 12;
      var gap = 8;

      // Prefer opening above if button is in lower half and there's more room above; otherwise below
      var spaceBelow = vh - rect.bottom - margin;
      var spaceAbove = rect.top - margin;
      var top;
      if (spaceBelow >= popH + gap || spaceBelow >= spaceAbove) {
        top = Math.min(rect.bottom + gap, vh - popH - margin);
      } else {
        top = Math.max(margin, rect.top - popH - gap);
      }
      top = Math.max(margin, Math.min(top, vh - popH - margin));

      // Align right edge with button, clamped inside viewport
      var left = rect.right - popW;
      if (left < margin) left = rect.left;
      left = Math.max(margin, Math.min(left, vw - popW - margin));

      modalEl.style.setProperty('position', 'fixed', 'important');
      modalEl.style.setProperty('top', Math.round(top) + 'px', 'important');
      modalEl.style.setProperty('left', Math.round(left) + 'px', 'important');
      modalEl.style.setProperty('margin', '0', 'important');
    }

    function hideLayerShadeFor(modalEl) {
      var times = modalEl.getAttribute('times');
      if (times) {
        var shade = document.getElementById('layui-layer-shade' + times);
        if (shade) shade.classList.add('ws-popup-no-mask');
      }
      var prev = modalEl.previousElementSibling;
      if (prev && prev.classList && prev.classList.contains('layui-layer-shade')) {
        prev.classList.add('ws-popup-no-mask');
      }
    }

    function isPersonalPensionCard(card) {
      if (!card) return false;
      var titleEl = card.querySelector('.jsbfTitle .planName');
      var nameEl = card.querySelector('td[rel="mainRisksName"]');
      var codeEl = card.querySelector('td[rel="mainRisksCode"]');
      var text = [
        titleEl ? titleEl.textContent : '',
        nameEl ? nameEl.textContent : '',
        codeEl ? codeEl.textContent : ''
      ].join(' ');
      if (/个人养老金|优享未来|优享年年|利享年年/.test(text)) {
        return true;
      }
      try {
        if (typeof localStorage !== 'undefined' && localStorage) {
          var directRaw = localStorage.getItem('directData');
          if (directRaw) {
            var d = JSON.parse(directRaw);
            if (d && (d.optionalCode === 'G_PPB' || d.productCode === 'G_PPB' || /个人养老金/.test(String(d.productName || d.optionalName || '')))) {
              return true;
            }
          }
          var lastRaw = localStorage.getItem('ws_last_express_product_v1');
          if (lastRaw) {
            var last = JSON.parse(lastRaw);
            if (last && (!last.ts || Date.now() - Number(last.ts) < 30 * 60 * 1000)) {
              if (last.code === 'G_PPB' || /个人养老金/.test(String(last.name || ''))) {
                return true;
              }
            }
          }
        }
      } catch (e) {}
      return false;
    }

    function findCardPremiumInput(card) {
      if (!card) return null;
      var direct = card.querySelector('td[rel="mainRiskspreniumEnable"] input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([disabled]):not([readonly])');
      if (direct) return direct;
      var byId = card.querySelector('input[id^="baofei"]:not([type="hidden"]):not([disabled]):not([readonly])');
      if (byId) return byId;
      var tables = card.querySelectorAll('table');
      for (var ti = 0; ti < tables.length; ti++) {
        var tbl = tables[ti];
        var ths = tbl.querySelectorAll('thead th, tr:first-child th');
        var premIdx = -1;
        for (var hi = 0; hi < ths.length; hi++) {
          if (/保费/.test(String(ths[hi].textContent || ''))) {
            premIdx = hi;
            break;
          }
        }
        if (premIdx !== -1) {
          var rows = tbl.querySelectorAll('tbody tr, tr');
          for (var ri = 0; ri < rows.length; ri++) {
            var cells = rows[ri].cells || rows[ri].querySelectorAll('td');
            if (cells && cells[premIdx]) {
              var inp = cells[premIdx].querySelector('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([disabled]):not([readonly])');
              if (inp) return inp;
            }
          }
        }
      }
      return null;
    }

    function maybeAutoFillPersonalPensionPremium(card) {
      if (!card || card.dataset.wsPensionDefaultApplied === '1') return;
      if (!isPersonalPensionCard(card)) return;
      var premInput = findCardPremiumInput(card);
      if (!premInput) return;
      var rawVal = String(premInput.value || '').replace(/[,，\s]/g, '').trim();
      var numVal = rawVal ? Number(rawVal) : 0;
      if (!rawVal || (Number.isFinite(numVal) && numVal === 0)) {
        card.dataset.wsPensionDefaultApplied = '1';
        setInputValue(premInput, '12000');
      }
    }

    function findCardAllPremiumInputs(card) {
      if (!card) return [];
      var found = [];
      var seen = new Set();
      function addIfValid(inp) {
        if (!inp || seen.has(inp)) return;
        if (inp.disabled || inp.readOnly) return;
        if (inp.type === 'hidden' || inp.type === 'radio' || inp.type === 'checkbox') return;
        seen.add(inp);
        found.push(inp);
      }

      card.querySelectorAll('td[rel="mainRiskspreniumEnable"] input, input[id^="baofei"]').forEach(addIfValid);
      card.querySelectorAll('table').forEach(function (tbl) {
        var ths = tbl.querySelectorAll('thead th, tr:first-child th');
        var premIdxs = [];
        for (var hi = 0; hi < ths.length; hi++) {
          if (/保费/.test(String(ths[hi].textContent || ''))) premIdxs.push(hi);
        }
        if (premIdxs.length === 0) return;
        tbl.querySelectorAll('tbody tr, tr').forEach(function (tr) {
          var cells = tr.cells || tr.querySelectorAll('td');
          premIdxs.forEach(function (pi) {
            if (cells && cells[pi]) {
              cells[pi].querySelectorAll('input').forEach(addIfValid);
            }
          });
        });
      });
      return found;
    }

    function findCardEditableAmountInputs(card) {
      if (!card) return [];
      var found = [];
      var seen = new Set();
      findCardAllPremiumInputs(card).forEach(function (inp) {
        if (inp && !seen.has(inp)) {
          seen.add(inp);
          found.push(inp);
        }
      });
      findCardCoverageInputs(card).forEach(function (entry) {
        var inp = entry && entry.input;
        if (inp && !seen.has(inp)) {
          seen.add(inp);
          found.push(inp);
        }
      });
      return found;
    }

    function computeAmountInputsSignature(inputs) {
      return (inputs || []).map(function (inp) {
        return String(inp.value || '').replace(/[,，\s]/g, '').trim();
      }).join('|');
    }

    function areAllAmountInputsFilled(inputs) {
      if (!inputs || inputs.length === 0) return false;
      return inputs.every(function (inp) {
        var raw = String(inp.value || '').replace(/[,，\s]/g, '').trim();
        if (!raw) return false;
        var num = Number(raw);
        return Number.isFinite(num) && num > 0;
      });
    }

    function scheduleAutoCalculatePremium(card, calcBtn, dirtyBadge, delayMs) {
      if (!card || !calcBtn || typeof calcBtn.click !== 'function') return;
      if (card._wsAutoCalcTimer) {
        clearTimeout(card._wsAutoCalcTimer);
        card._wsAutoCalcTimer = null;
      }
      var editableInputs = findCardEditableAmountInputs(card);
      if (!areAllAmountInputsFilled(editableInputs)) return;

      var sig = computeAmountInputsSignature(editableInputs);
      if (card._wsLastAutoCalcSig === sig) return;

      var wait = typeof delayMs === 'number' ? delayMs : 500;
      var t = setTimeout(function () {
        card._wsAutoCalcTimer = null;
        var latestInputs = findCardEditableAmountInputs(card);
        if (!areAllAmountInputsFilled(latestInputs)) return;
        var latestSig = computeAmountInputsSignature(latestInputs);
        if (card._wsLastAutoCalcSig === latestSig) return;
        card._wsLastAutoCalcSig = latestSig;
        lastCalcCard = card;
        if (dirtyBadge && dirtyBadge.classList) dirtyBadge.classList.add('ws-hidden');
        safeClickElement(calcBtn);
      }, wait);
      if (t && typeof t.unref === 'function') t.unref();
      card._wsAutoCalcTimer = t;
    }

    function maybeAutoCalculatePremium(card, cardIdx, calcBtn, dirtyBadge) {
      if (!card || !calcBtn || typeof calcBtn.click !== 'function') return;
      if (!rootEl._wsAutoCalcDoneMap) rootEl._wsAutoCalcDoneMap = {};
      var cardKey = card.id || ('card_' + cardIdx);
      if (rootEl._wsAutoCalcDoneMap[cardKey]) return;

      var editableInputs = findCardEditableAmountInputs(card);
      if (!areAllAmountInputsFilled(editableInputs)) return;

      var sig = computeAmountInputsSignature(editableInputs);
      rootEl._wsAutoCalcDoneMap[cardKey] = true;
      card._wsLastAutoCalcSig = sig;
      var t = setTimeout(function () {
        lastCalcCard = card;
        if (dirtyBadge && dirtyBadge.classList) dirtyBadge.classList.add('ws-hidden');
        safeClickElement(calcBtn);
      }, 60);
      if (t && typeof t.unref === 'function') t.unref();
    }

    function bindPlanCards() {
      tagPremiumToolButtons(rootEl);
      var cards = document.querySelectorAll('#multipleJsbf .panel.product_table, .contain2 > .panel.product_table');
      var badgeIdx = 0;
      cards.forEach(function (card, cardIdx) {
        maybeAutoFillPersonalPensionPremium(card);
        var calcBtn = card.querySelector('a[onclick*="stepOneEventMoney"]');
        if (!calcBtn) return;

        var dirtyBadge = card.querySelector('.ws-premium-dirty-badge');
        if (!dirtyBadge) {
          dirtyBadge = createEl('span', {
            id: badgeIdx === 0 && !document.getElementById('wsPremiumDirtyBadge') ? 'wsPremiumDirtyBadge' : '',
            className: 'ws-step-badge ws-premium-dirty-badge ws-hidden',
            textContent: '参数已变更，请重新计算'
          });
          if (!dirtyBadge.id) dirtyBadge.removeAttribute('id');
          calcBtn.insertAdjacentElement('beforebegin', dirtyBadge);
        }
        badgeIdx++;

        var inputs = card.querySelectorAll('input:not([type="radio"]):not([type="checkbox"])');
        inputs.forEach(function (inp) {
          if (inp.dataset.wsPremBound) return;
          inp.dataset.wsPremBound = '1';
          inp.addEventListener('input', function () {
            lastEditedCoverageInput = inp;
            rootEl._wsMinCoverageAppliedMap = {};
            dirtyBadge.classList.remove('ws-hidden');
            scheduleAutoCalculatePremium(card, calcBtn, dirtyBadge, 500);
          });
          inp.addEventListener('change', function () {
            lastEditedCoverageInput = inp;
            scheduleAutoCalculatePremium(card, calcBtn, dirtyBadge, 120);
          });
          inp.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (card._wsAutoCalcTimer) {
                clearTimeout(card._wsAutoCalcTimer);
                card._wsAutoCalcTimer = null;
              }
              var latestInputs = findCardEditableAmountInputs(card);
              card._wsLastAutoCalcSig = computeAmountInputsSignature(latestInputs);
              lastCalcCard = card;
              dirtyBadge.classList.add('ws-hidden');
              safeClickElement(calcBtn);
            }
          });
        });

        if (!calcBtn.dataset.wsCleanBound) {
          calcBtn.dataset.wsCleanBound = '1';
          calcBtn.addEventListener('click', function () {
            lastCalcCard = card;
            card._wsLastAutoCalcSig = computeAmountInputsSignature(findCardEditableAmountInputs(card));
            dirtyBadge.classList.add('ws-hidden');
          });
        }

        maybeAutoCalculatePremium(card, cardIdx, calcBtn, dirtyBadge);
      });
    }

    function enhancePremiumPopup(modalEl) {
      if (!modalEl || modalEl.dataset.wsPopupEnhanced) return;
      if (modalEl.classList.contains('layui-layer-loading')) return;
      modalEl.dataset.wsPopupEnhanced = '1';
      if (applyMinCoverageFromMessage(modalEl.textContent || '', modalEl)) {
        return;
      }
      modalEl.classList.add('ws-premium-popup');

      var useAnchored = lastToolAnchor && (Date.now() - lastToolAnchor.ts < 2000) && document.body.contains(lastToolAnchor.el);
      if (useAnchored) {
        var anchorEl = lastToolAnchor.el;
        modalEl.classList.add('ws-anchored-popup');
        hideLayerShadeFor(modalEl);
        requestAnimationFrame(function () {
          positionAnchoredPopup(modalEl, anchorEl);
        });
        setTimeout(function () {
          positionAnchoredPopup(modalEl, anchorEl);
        }, 60);

        var onDocClick = function (ev) {
          if (!document.body.contains(modalEl)) {
            document.removeEventListener('mousedown', onDocClick, true);
            return;
          }
          if (modalEl.contains(ev.target) || anchorEl.contains(ev.target)) return;
          var closeBtn = modalEl.querySelector('.layui-layer-close, .layui-layer-btn1');
          if (closeBtn) safeClickElement(closeBtn);
          document.removeEventListener('mousedown', onDocClick, true);
        };
        document.addEventListener('mousedown', onDocClick, true);
      }

      var inputs = modalEl.querySelectorAll('input:not([type="hidden"]):not([type="radio"]):not([type="checkbox"]):not([disabled]):not([readonly])');
      if (inputs.length > 0) {
        setTimeout(function () {
          try { inputs[0].focus(); inputs[0].select && inputs[0].select(); } catch (e) {}
        }, 50);
      }

      modalEl.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') {
          var primaryBtn = modalEl.querySelector('.layui-layer-btn0') ||
            Array.prototype.find.call(modalEl.querySelectorAll('a, button, input[type="button"]'), function (btn) {
              var t = ((btn.tagName === 'INPUT' ? btn.value : btn.textContent) || '').replace(/\s+/g, '');
              return /试算|计算|确定|确认/.test(t);
            });
          if (primaryBtn) {
            e.preventDefault();
            safeClickElement(primaryBtn);
          }
        } else if (e.key === 'Escape') {
          var closeBtn = modalEl.querySelector('.layui-layer-close, .layui-layer-btn1');
          if (closeBtn) {
            e.preventDefault();
            safeClickElement(closeBtn);
          }
        }
      });
    }

    function bindPremiumNextButton() {
      var candidates = rootEl.querySelectorAll('a[onclick*="stepOneEventNext"], .prev_next_btn a, .prev_next_btn button');
      candidates.forEach(function (el) {
        if (!el || (el.classList && el.classList.contains('lastStep'))) return;
        var txt = String(el.textContent || '').replace(/\s+/g, '');
        var onclickAttr = String((typeof el.getAttribute === 'function' ? el.getAttribute('onclick') : '') || '');
        if (/上一步|返回/.test(txt)) return;
        if (onclickAttr.indexOf('stepOneEventNext') !== -1 || /下一步|生成|继续/.test(txt)) {
          if (el.dataset && el.dataset.wsPremNextBound === '1') return;
          if (el.dataset) el.dataset.wsPremNextBound = '1';
          if (typeof el.addEventListener === 'function') {
            el.addEventListener('click', function () {
              try {
                if (typeof localStorage !== 'undefined' && localStorage) {
                  localStorage.setItem('ws_skip_overview_ts', String(Date.now()));
                }
              } catch (e) {}
            });
          }
        }
      });
    }

    bindPlanCards();
    bindPremiumNextButton();
    hydrateAiAutofillPlanFromStorage(function (aiPlan) {
      if (aiPlan) {
        applyAiPlanOnPremium(aiPlan, rootEl);
      }
    });

    var multiContainer = document.getElementById('multipleJsbf');
    if (multiContainer && !multiContainer.dataset.wsPremObserver) {
      multiContainer.dataset.wsPremObserver = '1';
      var obs = new MutationObserver(function () {
        function bindPremiumNextButton() {
      var candidates = rootEl.querySelectorAll('a[onclick*="stepOneEventNext"], .prev_next_btn a, .prev_next_btn button');
      candidates.forEach(function (el) {
        if (!el || (el.classList && el.classList.contains('lastStep'))) return;
        var txt = String(el.textContent || '').replace(/\s+/g, '');
        var onclickAttr = String((typeof el.getAttribute === 'function' ? el.getAttribute('onclick') : '') || '');
        if (/上一步|返回/.test(txt)) return;
        if (onclickAttr.indexOf('stepOneEventNext') !== -1 || /下一步|生成|继续/.test(txt)) {
          if (el.dataset && el.dataset.wsPremNextBound === '1') return;
          if (el.dataset) el.dataset.wsPremNextBound = '1';
          if (typeof el.addEventListener === 'function') {
            el.addEventListener('click', function () {
              try {
                if (typeof localStorage !== 'undefined' && localStorage) {
                  localStorage.setItem('ws_skip_overview_ts', String(Date.now()));
                }
              } catch (e) {}
            });
          }
        }
      });
    }

    bindPlanCards();
    bindPremiumNextButton();
    var premAiPlan = readAiAutofillPlanSync();
    if (premAiPlan) {
      applyAiPlanOnPremium(premAiPlan, rootEl);
    }
      });
      obs.observe(multiContainer, { childList: true, subtree: true });
    }

    if (!window.__wsPremAlertBound && typeof window.alert === 'function') {
      window.__wsPremAlertBound = true;
      var origPremAlert = window.alert;
      window.alert = function (msg) {
        if (Settings.detectPage() === 'step-premium' && applyMinCoverageFromMessage(msg, null)) {
          return undefined;
        }
        return origPremAlert.apply(this, arguments);
      };
    }

    if (!document.body.dataset.wsPremPopupObserver) {
      document.body.dataset.wsPremPopupObserver = '1';
      document.querySelectorAll('.layui-layer').forEach(enhancePremiumPopup);
      var popupObs = new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          m.addedNodes.forEach(function (node) {
            if (node.nodeType !== 1) return;
            if (node.classList && node.classList.contains('layui-layer')) {
              enhancePremiumPopup(node);
            } else if (node.querySelectorAll) {
              node.querySelectorAll('.layui-layer').forEach(enhancePremiumPopup);
            }
          });
        });
      });
      popupObs.observe(document.body, { childList: true, subtree: true });
    }
  }

  var PREFETCH_CACHE_KEY = 'ws_prefetched_steps_v1';

  var DOWNSTREAM_STEP_CANDIDATES = [
    { page: 'step-product', files: ['productSelect.html', '1_new_proposal.html'] },
    { page: 'step-riders', files: ['additionalRisks.html', 'additionalRisks_gz.html'] },
    { page: 'step-premium', files: ['calculaedPremium_1_multiple_all.html'] },
    { page: 'step-overview', files: ['profitShowIndex.html'] },
    { page: 'proposal-view', files: ['recommendation-new.html', 'profitdemo.html'] }
  ];

  function getDownstreamStartIndex(page) {
    if (page === 'step-customer') return 0;
    if (page === 'step-product') return 1;
    if (page === 'step-riders') return 2;
    if (page === 'step-premium') return 3;
    if (page === 'step-overview') return 4;
    return -1;
  }

  function buildStepCandidateUrls(currentHref, page, pageText) {
    var startIdx = getDownstreamStartIndex(page);
    if (startIdx < 0 || !currentHref) return [];

    var baseUrl;
    try {
      baseUrl = new URL(currentHref);
    } catch (e) {
      return [];
    }

    var results = [];
    var seen = new Set();

    function addUrl(raw) {
      if (!raw) return;
      try {
        var resolved = new URL(raw, baseUrl.href);
        if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return;
        if (resolved.origin !== baseUrl.origin) return;
        if (resolved.pathname === baseUrl.pathname) return;
        var clean = resolved.origin + resolved.pathname + resolved.search;
        if (!seen.has(clean)) {
          seen.add(clean);
          results.push(clean);
        }
      } catch (e) {
        // Ignore invalid URLs
      }
    }

    // 1. Discover any explicit downstream .html references in current page markup/inline scripts
    if (pageText) {
      var htmlRefRe = /['"]([^'"\s<>]*?(?:productSelect|1_new_proposal|additionalRisks(?:_gz)?|calculaedPremium[^'"\s<>]*|calculatedPremium[^'"\s<>]*|profitShowIndex|recommendation-new|profitdemo)\.html(?:\?[^'"\s<>]*)?)['"]/gi;
      var m;
      while ((m = htmlRefRe.exec(pageText)) !== null) {
        addUrl(m[1]);
      }
    }

    // 2. Add prioritized same-directory candidates for subsequent steps
    for (var i = startIdx; i < DOWNSTREAM_STEP_CANDIDATES.length; i++) {
      var files = DOWNSTREAM_STEP_CANDIDATES[i].files;
      for (var j = 0; j < files.length; j++) {
        addUrl(files[j]);
      }
    }

    return results;
  }

  function extractStaticAssetsFromHtml(htmlText, htmlUrl, alreadyLoadedSet) {
    if (!htmlText || !htmlUrl) return [];
    var assets = [];
    var seen = new Set();
    var loaded = alreadyLoadedSet || new Set();

    function addAsset(raw, asType) {
      if (!raw) return;
      var trimmed = String(raw).trim();
      if (!trimmed || trimmed.indexOf('javascript:') === 0 || trimmed.indexOf('data:') === 0) return;
      try {
        var resolved = new URL(trimmed, htmlUrl);
        if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return;
        var href = resolved.href;
        if (loaded.has(href) || seen.has(href)) return;
        seen.add(href);
        assets.push({ url: href, as: asType });
      } catch (e) {
        // Ignore invalid asset URLs
      }
    }

    if (typeof DOMParser !== 'undefined') {
      try {
        var doc = new DOMParser().parseFromString(htmlText, 'text/html');
        doc.querySelectorAll('link[rel="stylesheet"][href]').forEach(function (el) {
          addAsset(el.getAttribute('href'), 'style');
        });
        doc.querySelectorAll('script[src]').forEach(function (el) {
          addAsset(el.getAttribute('src'), 'script');
        });
        return assets;
      } catch (e) {
        // Fallback to regex parser below
      }
    }

    var linkRe = /<link\b[^>]*\brel\s*=\s*["']stylesheet["'][^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>|<link\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*\brel\s*=\s*["']stylesheet["'][^>]*>/gi;
    var lm;
    while ((lm = linkRe.exec(htmlText)) !== null) {
      addAsset(lm[1] || lm[2], 'style');
    }

    var scriptRe = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
    var sm;
    while ((sm = scriptRe.exec(htmlText)) !== null) {
      addAsset(sm[1], 'script');
    }

    return assets;
  }

  function readPrefetchState() {
    var empty = { done: {}, miss: {}, assets: {} };
    try {
      var raw = sessionStorage.getItem(PREFETCH_CACHE_KEY);
      if (!raw) return empty;
      var parsed = JSON.parse(raw);
      return {
        done: (parsed && parsed.done) || {},
        miss: (parsed && parsed.miss) || {},
        assets: (parsed && parsed.assets) || {}
      };
    } catch (e) {
      return empty;
    }
  }

  function writePrefetchState(state) {
    try {
      sessionStorage.setItem(PREFETCH_CACHE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota or private mode failures
    }
  }

  function injectPrefetchLink(url, asType) {
    if (!document.head || !url) return;
    if (document.head.querySelector('link[rel="prefetch"][href="' + url.replace(/"/g, '\\"') + '"]')) return;
    var link = document.createElement('link');
    link.rel = 'prefetch';
    if (asType) link.as = asType;
    link.href = url;
    document.head.appendChild(link);
  }

  function collectAlreadyLoadedAssets() {
    var loaded = new Set();
    document.querySelectorAll('script[src]').forEach(function (s) {
      if (s.src) loaded.add(s.src);
    });
    document.querySelectorAll('link[rel="stylesheet"][href]').forEach(function (l) {
      if (l.href) loaded.add(l.href);
    });
    return loaded;
  }

  function scheduleNextStepsPreload(page, settings) {
    if (root.WonderSIS && root.WonderSIS.AssetCache && (!settings || settings.assetCache !== false)) {
      return;
    }
    if (getDownstreamStartIndex(page) < 0) return;
    if (typeof window === 'undefined' || !window.location) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    if (typeof fetch !== 'function') return;

    var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn && (conn.saveData || conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g')) {
      return;
    }

    if (document.documentElement.dataset.wsPreloadScheduled === '1') return;
    document.documentElement.dataset.wsPreloadScheduled = '1';

    function runPreload() {
      var inlineText = '';
      try {
        var parts = [];
        document.querySelectorAll('script:not([src])').forEach(function (s) {
          if (s.textContent) parts.push(s.textContent);
        });
        document.querySelectorAll('a[href]').forEach(function (a) {
          var h = a.getAttribute('href');
          if (h) parts.push('"' + h + '"');
        });
        inlineText = parts.join('\n');
      } catch (e) {
        // Ignore DOM scan errors
      }

      var candidates = buildStepCandidateUrls(window.location.href, page, inlineText);
      if (!candidates.length) return;

      var state = readPrefetchState();
      var loadedSet = collectAlreadyLoadedAssets();
      var queue = candidates.filter(function (u) {
        return !state.done[u] && !state.miss[u];
      });
      if (!queue.length) return;

      var concurrency = 2;
      var cursor = 0;

      function worker() {
        if (cursor >= queue.length) return Promise.resolve();
        var htmlUrl = queue[cursor++];
        return fetch(htmlUrl, { credentials: 'same-origin' })
          .then(function (res) {
            if (!res || !res.ok) {
              state.miss[htmlUrl] = 1;
              writePrefetchState(state);
              return;
            }
            var ct = (res.headers && res.headers.get('content-type')) || '';
            if (ct && ct.toLowerCase().indexOf('text/html') === -1) {
              state.miss[htmlUrl] = 1;
              writePrefetchState(state);
              return;
            }
            return res.text().then(function (html) {
              state.done[htmlUrl] = 1;
              injectPrefetchLink(htmlUrl, 'document');
              var assets = extractStaticAssetsFromHtml(html, htmlUrl, loadedSet);
              assets.forEach(function (asset) {
                if (!state.assets[asset.url]) {
                  state.assets[asset.url] = 1;
                  injectPrefetchLink(asset.url, asset.as);
                }
              });
              writePrefetchState(state);
            });
          })
          .catch(function () {
            // Ignore transient network errors
          })
          .then(worker);
      }

      for (var w = 0; w < Math.min(concurrency, queue.length); w++) {
        worker();
      }
    }

    function scheduleIdle() {
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(runPreload, { timeout: 2500 });
      } else {
        setTimeout(runPreload, 300);
      }
    }

    if (document.readyState === 'complete') {
      scheduleIdle();
    } else {
      window.addEventListener('load', scheduleIdle, { once: true });
    }
  }

  var AI_AUTOFILL_PLAN_KEY = 'ws_ai_autofill_plan_v1';
  var AI_AUTOFILL_TTL_MS = 60 * 60 * 1000;

  function isValidAiAutofillPlan(plan) {
    if (!plan || typeof plan !== 'object' || plan.type !== AI_AUTOFILL_PLAN_KEY) return false;
    var ts = Number(plan.createdAt || 0);
    if (ts > 0 && (Date.now() - ts) > AI_AUTOFILL_TTL_MS) return false;
    if (!Array.isArray(plan.items) || plan.items.length === 0) return false;
    return true;
  }

  function readAiAutofillPlanSync() {
    var ac = root && root.WonderSIS && root.WonderSIS.AiClient;
    if (ac && typeof ac.readAutofillPlanSync === 'function') {
      return ac.readAutofillPlanSync();
    }
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        var raw = localStorage.getItem(AI_AUTOFILL_PLAN_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (isValidAiAutofillPlan(parsed)) return parsed;
          localStorage.removeItem(AI_AUTOFILL_PLAN_KEY);
        }
      }
    } catch (e) {}
    return null;
  }

  function saveAiAutofillPlan(plan) {
    var ac = root && root.WonderSIS && root.WonderSIS.AiClient;
    if (ac && typeof ac.saveAutofillPlan === 'function') {
      return ac.saveAutofillPlan(plan);
    }
    var payload = Object.assign({}, plan || {}, {
      type: AI_AUTOFILL_PLAN_KEY,
      createdAt: (plan && plan.createdAt) || Date.now()
    });
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(AI_AUTOFILL_PLAN_KEY, JSON.stringify(payload));
      }
    } catch (e) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        var obj = {};
        obj[AI_AUTOFILL_PLAN_KEY] = payload;
        chrome.storage.local.set(obj);
      }
    } catch (e2) {}
    return payload;
  }

  function clearAiAutofillPlan() {
    var ac = root && root.WonderSIS && root.WonderSIS.AiClient;
    if (ac && typeof ac.clearAutofillPlan === 'function') {
      ac.clearAutofillPlan();
      return;
    }
    try {
      if (typeof localStorage !== 'undefined' && localStorage) localStorage.removeItem(AI_AUTOFILL_PLAN_KEY);
    } catch (e) {}
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.storage.local.remove) {
        chrome.storage.local.remove(AI_AUTOFILL_PLAN_KEY);
      }
    } catch (e2) {}
  }

  function hydrateAiAutofillPlanFromStorage(callback) {
    var ac = root && root.WonderSIS && root.WonderSIS.AiClient;
    if (ac && typeof ac.readAutofillPlanAsync === 'function') {
      ac.readAutofillPlanAsync(callback);
      return;
    }
    var localPlan = readAiAutofillPlanSync();
    if (localPlan) {
      callback(localPlan);
      return;
    }
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && chrome.storage.local.get) {
        chrome.storage.local.get(AI_AUTOFILL_PLAN_KEY, function (res) {
          var payload = res && res[AI_AUTOFILL_PLAN_KEY];
          if (isValidAiAutofillPlan(payload)) {
            saveAiAutofillPlan(payload);
            callback(payload);
          } else {
            if (payload) clearAiAutofillPlan();
            callback(null);
          }
        });
        return;
      }
    } catch (e) {}
    callback(null);
  }

  function getActiveAiItem(plan) {
    if (!plan || !Array.isArray(plan.items) || plan.items.length === 0) return null;
    var idx = typeof plan.activeIndex === 'number' ? plan.activeIndex : 0;
    if (idx < 0 || idx >= plan.items.length) idx = 0;
    return { item: plan.items[idx], index: idx };
  }

  function resolveCreateRecommendationUrl() {
    var p = (typeof window !== 'undefined' && window.location && window.location.pathname) ? String(window.location.pathname) : '';
    if (p.indexOf('/NewSIS/SIS/web/') !== -1) {
      return '../createRecommendation/createRecommendationIndex.html';
    }
    return '/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html';
  }

  function recordAiStepOutcome(plan, step, action, detail, outcomePatch) {
    if (!plan || !plan.recordId) return;
    var ac = root && root.WonderSIS && root.WonderSIS.AiClient;
    if (ac && typeof ac.recordStepProgress === 'function') {
      ac.recordStepProgress(plan.recordId, step, action, detail, outcomePatch);
    }
  }

  function markAiFilledElement(el, hintTitle) {
    if (!el || !el.classList) return;
    el.classList.add('ws-ai-filled-input');
    if (hintTitle && typeof el.setAttribute === 'function') {
      el.setAttribute('title', hintTitle);
    }
    var row = el.closest ? el.closest('li, tr, .ws-form-row') : null;
    if (row && row.classList) {
      row.classList.add('ws-ai-filled-field');
    }
  }

  function mountAiAutofillDock(page, statusMsg, stepMeta) {
    if (typeof document === 'undefined') return null;
    var plan = readAiAutofillPlanSync();
    var existing = document.getElementById('wsAiAutofillDock');
    var advisor = root && root.WonderSIS && root.WonderSIS.AiAdvisor;
    if (advisor && typeof advisor.updateDrawerState === 'function') {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      advisor.updateDrawerState({
        page: page,
        statusMsg: statusMsg || '',
        stepMeta: stepMeta || null
      });
      return document.getElementById('wsAiSideDrawer') || null;
    }

    if (!plan) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return null;
    }

    var active = getActiveAiItem(plan);
    var c = plan.customer || {};
    var app = c.applicant || {};
    var ins = c.insured || {};
    var targetPerson = c.relation === 'self' ? app : ins;
    var custText = (targetPerson.name || '客户') + ' · ' + (targetPerson.age || '') + '岁' + (targetPerson.gender === 'F' ? '女' : '男') +
      (ins.hasSocialSecurity === false ? ' · 无社保' : ' · 有社保');

    if (!existing) {
      existing = createEl('div', { id: 'wsAiAutofillDock', className: 'ws-ai-dock' });
      var host = document.querySelector('.main_contain') || document.querySelector('.contain2') || document.querySelector('.contain') || document.body;
      if (host && host.insertBefore) {
        host.insertBefore(existing, host.firstChild);
      }
    }

    existing.innerHTML = '';

    var topRow = createEl('div', { className: 'ws-ai-dock-top' }, [
      createEl('div', { className: 'ws-ai-dock-title' }, [
        createEl('span', { className: 'ws-ai-dock-badge', textContent: 'AI 配单助手' }),
        createEl('strong', { textContent: custText })
      ]),
      createEl('div', { className: 'ws-ai-dock-actions' })
    ]);

    var actionsBox = topRow.querySelector('.ws-ai-dock-actions');
    var nextPendingIdx = -1;
    plan.items.forEach(function (it, idx) {
      if (idx !== (active ? active.index : 0) && it.status !== 'done' && nextPendingIdx === -1) {
        nextPendingIdx = idx;
      }
    });

    if (nextPendingIdx !== -1) {
      var nextItem = plan.items[nextPendingIdx];
      var nextProdBtn = createEl('button', {
        type: 'button',
        className: 'ws-ai-dock-btn ws-ai-dock-btn-primary',
        textContent: '下一款开单：' + (nextItem.productName || '待配置')
      });
      nextProdBtn.addEventListener('click', function () {
        plan.activeIndex = nextPendingIdx;
        plan.items.forEach(function (it, idx) {
          if (idx === nextPendingIdx) it.status = 'active';
        });
        saveAiAutofillPlan(plan);
        if (typeof window !== 'undefined' && window.location) {
          window.location.href = resolveCreateRecommendationUrl();
        }
      });
      actionsBox.appendChild(nextProdBtn);
    }

    var exitBtn = createEl('button', {
      type: 'button',
      className: 'ws-ai-dock-btn',
      textContent: '退出配单'
    });
    exitBtn.addEventListener('click', function () {
      clearAiAutofillPlan();
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      toast('已退出 AI 自动配单模式', 'info');
    });
    actionsBox.appendChild(exitBtn);
    existing.appendChild(topRow);

    var queueRow = createEl('div', { className: 'ws-ai-dock-queue' });
    plan.items.forEach(function (it, idx) {
      var isAct = active && idx === active.index;
      var amtStr = it.amountMode === 'premium'
        ? ('年交¥' + Number(it.amountValue || 0).toLocaleString())
        : (it.amountMode === 'coverage' && it.amountValue > 0 ? ('保额' + (it.amountValue >= 10000 ? (it.amountValue / 10000) + '万' : it.amountValue)) : (it.planTier || '默认'));
      var pill = createEl('button', {
        type: 'button',
        className: 'ws-ai-dock-pill' + (isAct ? ' is-active' : '') + (it.status === 'done' ? ' is-done' : ''),
        textContent: (it.status === 'done' ? '✓ ' : (idx + 1) + '. ') + (it.productName || it.productCode) + ' (' + amtStr + ')'
      });
      pill.addEventListener('click', function () {
        plan.activeIndex = idx;
        plan.items[idx].status = 'active';
        saveAiAutofillPlan(plan);
        mountAiAutofillDock(page, '已切换当前配单产品：' + (it.productName || it.productCode));
      });
      queueRow.appendChild(pill);
    });
    existing.appendChild(queueRow);

    if (statusMsg) {
      existing.appendChild(createEl('div', { className: 'ws-ai-dock-status', textContent: '⚡ ' + statusMsg }));
    }
    return existing;
  }

  function resolveRelationRadioIndex(relationKey) {
    var mapRe = {
      self: /本人/,
      spouse: /配偶|夫妻|老公|老婆|丈夫|妻子/,
      child: /子女|儿子|女儿|父母与子女|少儿/,
      parent: /父母|父亲|母亲/
    };
    var fallbackIdx = { self: 0, spouse: 1, child: 2, parent: 3 };
    var re = mapRe[relationKey] || /本人/;
    if (typeof document !== 'undefined') {
      var radios = document.querySelectorAll('#customerRelationId input[type="radio"]');
      for (var i = 0; i < radios.length; i++) {
        var r = radios[i];
        var lbl = r.id ? document.querySelector('label[for="' + r.id + '"]') : null;
        var txt = String(r.getAttribute('datacname') || (lbl && lbl.textContent) || '').trim();
        if (re.test(txt)) {
          var m = /relatin_b_(\d+)/.exec(r.id || '');
          return m ? Number(m[1]) : i;
        }
      }
    }
    return fallbackIdx[relationKey] !== undefined ? fallbackIdx[relationKey] : 0;
  }

  function applyOccupationQuickFill(role, jobName, jobCode) {
    if (typeof document === 'undefined') return false;
    var targetRole = role || 'both';
    var nameStr = String(jobName || '').trim();
    var codeStr = String(jobCode || '').trim();
    if (!nameStr && !codeStr) return false;
    var changed = false;

    if (targetRole === 'applicant' || targetRole === 'both') {
      var tNameEl = document.getElementById('jobId1');
      var tCodeEl = document.getElementById('jobId');
      if (tNameEl || tCodeEl) {
        setOccupationFields(tNameEl, tCodeEl, nameStr, codeStr, '.careerName');
        if (tNameEl) markAiFilledElement(tNameEl, 'AI 助手已填入投保人职业');
        if (tCodeEl) markAiFilledElement(tCodeEl, 'AI 助手已填入投保人职业代码');
        changed = true;
      }
    }

    if (targetRole === 'insured' || targetRole === 'both') {
      var bNameEl = document.getElementById('bbrjobId1');
      var bCodeEl = document.getElementById('bbrjobId');
      if (bNameEl || bCodeEl) {
        setOccupationFields(bNameEl, bCodeEl, nameStr, codeStr, '.careerName1');
        if (bNameEl) markAiFilledElement(bNameEl, 'AI 助手已填入被保人职业');
        if (bCodeEl) markAiFilledElement(bCodeEl, 'AI 助手已填入被保人职业代码');
        changed = true;
      }
    }

    return changed;
  }

  function applyAiPlanOnCustomer(plan) {
    if (!plan || !plan.customer) return false;
    var container = typeof document !== 'undefined' ? document.querySelector('.main_contain') : null;
    if (!container || container.dataset.wsAiCustApplied === '1') return false;
    container.dataset.wsAiCustApplied = '1';

    var c = plan.customer;
    var app = c.applicant || {};
    var ins = c.insured || {};
    var relIdx = resolveRelationRadioIndex(c.relation || 'self');
    var active = getActiveAiItem(plan);
    var prodLabel = active && active.item ? (active.item.productName || 'AI配单') : 'AI配单';

    var ac = root && root.WonderSIS && root.WonderSIS.AiClient ? root.WonderSIS.AiClient : null;
    var dp = root && root.WonderSIS && root.WonderSIS.AiaDirectProposal ? root.WonderSIS.AiaDirectProposal : null;
    var appAgeVal = Number.isFinite(Number(app.age)) ? Number(app.age) : 35;
    var insAgeVal = c.relation === 'self' ? appAgeVal : (Number.isFinite(Number(ins.age)) ? Number(ins.age) : 3);
    var appOccHint = app.occupationCode || app.occupationName || app.occupationKeyword || '';
    var insOccHint = ins.occupationCode || ins.occupationName || ins.occupationKeyword || '';
    var appOcc = (ac && typeof ac.inferOccupationMeta === 'function' && (appOccHint || !dp))
      ? ac.inferOccupationMeta(appAgeVal, appOccHint)
      : ((dp && dp.resolveOccupation)
        ? dp.resolveOccupation(appAgeVal, app.occupationName || app.occupationKeyword, app.occupationType)
        : { code: app.occupationCode || 'AA1', name: app.occupationName || '企业内勤人员(不从事危险工作)' });
    var insOcc = c.relation === 'self'
      ? appOcc
      : ((ac && typeof ac.inferOccupationMeta === 'function' && (insOccHint || !dp))
        ? ac.inferOccupationMeta(insAgeVal, insOccHint)
        : ((dp && dp.resolveOccupation)
          ? dp.resolveOccupation(insAgeVal, ins.occupationName || ins.occupationKeyword, ins.occupationType)
          : { code: ins.occupationCode || (insAgeVal <= 6 ? 'RE3' : (insAgeVal <= 17 ? 'NA1' : (insAgeVal >= 60 ? 'RE4' : 'AA1'))), name: ins.occupationName || (insAgeVal <= 6 ? '儿童' : (insAgeVal <= 17 ? '学生' : (insAgeVal >= 60 ? '退休人员' : '企业内勤人员(不从事危险工作)'))) }));

    var preset = {
      label: (app.name || '客户') + ' · AI配单',
      relation: relIdx,
      tName: app.name || '张先生',
      tAge: appAgeVal,
      tGender: app.gender === 'F' ? 'F' : 'M',
      tJobName: app.occupationName || appOcc.name,
      tJobCode: app.occupationCode || appOcc.code,
      bName: c.relation === 'self' ? (app.name || '张先生') : (ins.name || '被保人'),
      bAge: insAgeVal,
      bGender: c.relation === 'self' ? (app.gender === 'F' ? 'F' : 'M') : (ins.gender === 'F' ? 'F' : 'M'),
      bJobName: c.relation === 'self' ? (app.occupationName || appOcc.name) : (ins.occupationName || insOcc.name),
      bJobCode: c.relation === 'self' ? (app.occupationCode || appOcc.code) : (ins.occupationCode || insOcc.code),
      customRemark: (c.relation === 'self' ? (app.name || '客户') : (ins.name || '客户')) + '_' + prodLabel
    };

    applyCustomerPreset(preset);

    if (typeof document !== 'undefined') {
      var highlightCustomerFields = function () {
        ['userNameId', 'userAgeId', 'test1', 'jobId1', 'jobId', 'bbrNameId', 'bbrAgeId', 'test2', 'bbrjobId1', 'bbrjobId', 'bbrRemarkId'].forEach(function (fid) {
          var fEl = document.getElementById(fid);
          if (fEl && String(fEl.value || '').trim()) {
            markAiFilledElement(fEl, 'AI 已自动填充');
          }
        });
      };
      highlightCustomerFields();
      setTimeout(highlightCustomerFields, 110);

      var ssVal = ins.hasSocialSecurity === false ? '无' : '有';
      var ssRadios = document.querySelectorAll('input[type="radio"][name*="social" i], input[type="radio"][id*="social" i], input[type="radio"][name*="shebao" i]');
      ssRadios.forEach(function (r) {
        var lbl = r.id ? document.querySelector('label[for="' + r.id + '"]') : null;
        var txt = String(r.getAttribute('datacname') || (lbl && lbl.textContent) || '').trim();
        if (txt.indexOf(ssVal) !== -1) {
          safeClickElement(r);
        }
      });

      var snapshotActualCustomer = function () {
        var tAgeInp = document.getElementById('userAgeId') || document.getElementById('tbrAgeId');
        var bAgeInp = document.getElementById('bbrAgeId');
        var tJobNameEl = document.getElementById('jobId1');
        var tJobCodeEl = document.getElementById('jobId');
        var bJobNameEl = document.getElementById('bbrjobId1');
        var bJobCodeEl = document.getElementById('bbrjobId');
        var relCurIdx = 0;
        var relRadios = document.querySelectorAll('#customerRelationId input[type="radio"]');
        relRadios.forEach(function (rr, rIdx) {
          if (rr.checked) relCurIdx = rIdx;
        });
        var relMap = ['self', 'spouse', 'child', 'parent'];
        var tGenderVal = 'M';
        var tFem = document.getElementById('t_f') || document.querySelector('input[name*="tbrSex" i][value="F"], #tbrSexF');
        if (tFem && tFem.checked) tGenderVal = 'F';
        var bGenderVal = tGenderVal;
        var bFem = document.getElementById('b_f') || document.querySelector('input[name*="bbrSex" i][value="F"], #bbrSexF');
        if (bFem && bFem.checked) bGenderVal = 'F';
        var actTage = tAgeInp && tAgeInp.value ? parseInt(tAgeInp.value, 10) : appAgeVal;
        var actBage = bAgeInp && bAgeInp.value ? parseInt(bAgeInp.value, 10) : insAgeVal;
        var actSs = ins.hasSocialSecurity !== false;
        ssRadios.forEach(function (sr) {
          if (sr.checked) {
            var sl = sr.id ? document.querySelector('label[for="' + sr.id + '"]') : null;
            var st = String(sr.getAttribute('datacname') || (sl && sl.textContent) || '');
            if (/无/.test(st)) actSs = false;
            else if (/有/.test(st)) actSs = true;
          }
        });
        recordAiStepOutcome(plan, 'step-customer', 'customer_snapshot', '已记录客户信息', {
          customer: {
            relation: relMap[relCurIdx] || c.relation || 'self',
            applicant: {
              age: actTage,
              gender: tGenderVal,
              occupationName: tJobNameEl ? String(tJobNameEl.value || '') : '',
              occupationCode: tJobCodeEl ? String(tJobCodeEl.value || '') : ''
            },
            insured: {
              age: actBage,
              gender: bGenderVal,
              hasSocialSecurity: actSs,
              occupationName: bJobNameEl ? String(bJobNameEl.value || '') : '',
              occupationCode: bJobCodeEl ? String(bJobCodeEl.value || '') : ''
            }
          }
        });
      };

      snapshotActualCustomer();
      if (!container.dataset.wsAiCustCaptureBound) {
        container.dataset.wsAiCustCaptureBound = '1';
        if (typeof container.addEventListener === 'function') {
          container.addEventListener('change', snapshotActualCustomer);
        }
        if (typeof document.addEventListener === 'function') {
          document.addEventListener('click', function (ev) {
            var t = ev && ev.target;
            var btn = t && t.closest ? t.closest('.nextStep, .prev_next_btn a, a[onclick*="next"]') : null;
            if (btn) snapshotActualCustomer();
          }, true);
        }
      }
    }

    mountAiAutofillDock('step-customer', '已按 AI 方案自动填充客户信息，请核对后点击「下一步」选产品');
    return true;
  }

  function normalizeMatchText(s) {
    return String(s || '').toLowerCase().replace(/[\s\-_()（）【】\[\]\/·]/g, '');
  }

  function extractCoreProductKeywords(item) {
    if (!item || typeof item !== 'object') return [];
    var out = [];
    var seen = {};
    var addKw = function (raw) {
      var s = String(raw || '').trim();
      if (!s || s.length < 2 || seen[s]) return;
      seen[s] = true;
      out.push(s);
    };

    var genericRe = /^(?:重疾|重疾险|医疗|医疗险|年金|养老年金|个人养老金|养老金|养老|增额终身寿|终身寿险|定期寿险|意外险|保险)$/;
    var kws = Array.isArray(item.matchKeywords) ? item.matchKeywords : [];
    kws.forEach(function (kw) {
      var s = String(kw || '').trim();
      if (s && !genericRe.test(s)) addKw(s);
    });

    if (item.productName) {
      String(item.productName).split(/[\/（(]/).forEach(function (seg) {
        var clean = String(seg || '').replace(/[）)]/g, '').trim();
        if (!clean) return;
        var core = clean
          .replace(/^友邦/, '')
          .replace(/(?:个人养老金|养老年金|保障计划|高端医疗|百万医疗|增额终身寿|终身寿险|定期寿险|年金保险|重疾险|医疗险|保险)$/g, '')
          .trim();
        if (core && !genericRe.test(core)) addKw(core);
        if (!genericRe.test(clean)) addKw(clean);
      });
    }

    if (item.productCode) addKw(item.productCode);
    kws.forEach(function (kw) { addKw(kw); });
    return out;
  }

  function matchAiItemAgainstCard(item, code, title) {
    var targetCode = String(item.productCode || '').trim().toLowerCase();
    var cardCode = String(code || '').trim().toLowerCase();
    if (targetCode && cardCode && targetCode === cardCode) return 100;

    var normTitle = normalizeMatchText(title);
    var normName = normalizeMatchText(item.productName);
    if (normName && normTitle && (normTitle.indexOf(normName) !== -1 || normName.indexOf(normTitle) !== -1)) {
      return 80;
    }

    var coreKeywords = extractCoreProductKeywords(item);
    for (var ci = 0; ci < coreKeywords.length; ci++) {
      var nck = normalizeMatchText(coreKeywords[ci]);
      if (nck && nck.length >= 2 && normTitle.indexOf(nck) !== -1) {
        return 70;
      }
    }

    var kws = Array.isArray(item.matchKeywords) ? item.matchKeywords : [];
    for (var i = 0; i < kws.length; i++) {
      var nkw = normalizeMatchText(kws[i]);
      if (nkw && normTitle.indexOf(nkw) !== -1) return 60;
    }
    return 0;
  }

  function applyAiPlanOnProduct(plan, state, listsEl, sectionsRoot) {
    var active = getActiveAiItem(plan);
    if (!active || !active.item) return false;
    var item = active.item;
    var allItems = Array.isArray(plan.items) ? plan.items.filter(function (x) { return x && x.enabled !== false; }) : [item];
    var dockMsg = '正在定位推荐产品：' + (item.productName || item.productCode);

    if (state && state.onlyFavorites && !state._wsOnlyFavUserToggled) {
      state.onlyFavorites = false;
      var favBtn = document.querySelector('#wsProductToolbar .ws-fav-filter-btn');
      if (favBtn && favBtn.classList) favBtn.classList.remove('ws-chip-active');
      var searchForFav = document.querySelector('#wsProductToolbar .ws-product-search-input');
      if (searchForFav && typeof searchForFav.dispatchEvent === 'function') {
        searchForFav.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    var container = (sectionsRoot && sectionsRoot.querySelectorAll('.ws-category-section').length > 0) ? sectionsRoot : listsEl;
    if (!container) {
      mountAiAutofillDock('step-product', dockMsg);
      return false;
    }

    var cards = container.querySelectorAll('li[data-code]');
    var bestLi = null;
    var bestScore = 0;
    var matchedCount = 0;
    cards.forEach(function (li) {
      var code = (li.getAttribute('data-code') || '').trim();
      var txtEl = li.querySelector('.product_txt');
      var title = (txtEl ? txtEl.textContent : li.textContent || '').trim();
      var primaryScore = matchAiItemAgainstCard(item, code, title);
      if (primaryScore > bestScore) {
        bestScore = primaryScore;
        bestLi = li;
      }

      var bestCandidateItem = null;
      var bestCandidateScore = 0;
      for (var ai = 0; ai < allItems.length; ai++) {
        var sc = matchAiItemAgainstCard(allItems[ai], code, title);
        if (sc > bestCandidateScore) {
          bestCandidateScore = sc;
          bestCandidateItem = allItems[ai];
        }
      }
      if (bestCandidateScore >= 60 && bestCandidateItem) {
        matchedCount += 1;
        li.classList.add('ws-ai-matched-card');
        var isPrimaryMatch = bestCandidateItem === item || primaryScore >= 60;
        li.classList.toggle('ws-ai-matched-primary', Boolean(isPrimaryMatch));
        if (bestCandidateItem.reason && typeof li.setAttribute === 'function') {
          li.setAttribute('title', 'AI 推荐理由：' + bestCandidateItem.reason);
        }
        var existingBadge = li.querySelector('.ws-ai-card-badge');
        if (!existingBadge) {
          li.appendChild(createEl('span', {
            className: 'ws-ai-card-badge',
            textContent: isPrimaryMatch ? '✦ AI 首选' : 'AI 推荐'
          }));
        } else {
          existingBadge.textContent = isPrimaryMatch ? '✦ AI 首选' : 'AI 推荐';
        }
      }
    });

    if (!container.dataset.wsAiProdCaptureBound && typeof container.addEventListener === 'function') {
      container.dataset.wsAiProdCaptureBound = '1';
      container.addEventListener('click', function (ev) {
        var t = ev && ev.target;
        var card = t && t.closest ? t.closest('li[data-code]') : null;
        if (!card) return;
        var pCode = (card.getAttribute('data-code') || '').trim();
        var pTitleEl = card.querySelector('.product_txt');
        var pTitle = String(pTitleEl ? pTitleEl.textContent : card.textContent || '').replace(/AI\s*(?:首选|推荐)/g, '').trim();
        var subEl = t && t.closest ? t.closest('.product_sub_list_tab li, .product-item-info, .product_sub_list li') : null;
        var subName = subEl ? String(subEl.textContent || '').replace(/AI\s*推荐/g, '').trim() : '';
        recordAiStepOutcome(plan, 'step-product', 'select_product', '选中产品：' + (pTitle || pCode), {
          selectedProduct: { productCode: pCode, productName: pTitle, subPlanName: subName }
        });
      });
    }

    if (bestLi) {
      var isAlreadyExpanded = bestLi.classList.contains('ws-card-expanded') ||
        bestLi.classList.contains('ws-card-active') ||
        bestLi.classList.contains('active');
      if (!bestLi.dataset.wsAiAutoClicked && (!state || !state.loadingCode)) {
        bestLi.dataset.wsAiAutoClicked = '1';
        if (typeof bestLi.scrollIntoView === 'function') {
          try { bestLi.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
        }
        if (!isAlreadyExpanded) {
          safeClickElement(bestLi);
        }
        var bCode = (bestLi.getAttribute('data-code') || '').trim();
        var bTxtEl = bestLi.querySelector('.product_txt');
        var bTitle = String(bTxtEl ? bTxtEl.textContent : bestLi.textContent || '').replace(/AI\s*(?:首选|推荐)/g, '').trim();
        recordAiStepOutcome(plan, 'step-product', 'auto_focus_product', '定位产品：' + (bTitle || bCode), {
          selectedProduct: { productCode: bCode, productName: bTitle, subPlanName: '' }
        });
      }
      if (item.planTier) {
        var subItems = document.querySelectorAll('.product_sub_list_tab li, .product_sub_list_tab .product-item-info, .product_sub_list li');
        subItems.forEach(function (sub) {
          var subTxt = normalizeMatchText(sub.textContent);
          var tierNorm = normalizeMatchText(item.planTier);
          if (tierNorm && subTxt.indexOf(tierNorm) !== -1) {
            sub.classList.add('ws-ai-matched-card', 'ws-ai-matched-sub');
            if (!sub.querySelector('.ws-ai-sub-badge')) {
              sub.appendChild(createEl('span', { className: 'ws-ai-sub-badge', textContent: 'AI 推荐' }));
            }
          }
        });
      }
      mountAiAutofillDock('step-product', '已高亮 ' + matchedCount + ' 款推荐产品并定位「' + (item.productName || item.productCode) + '」，请确认子计划后进入下一步');
      return true;
    }

    if (state && !state.loadingCode) {
      var searchInp = document.querySelector('#wsProductToolbar .ws-product-search-input');
      if (searchInp && !searchInp.dataset.wsAiFallbackFilled) {
        searchInp.dataset.wsAiFallbackFilled = '1';
        var candKws = extractCoreProductKeywords(item);
        var matchedKw = '';
        for (var ki = 0; ki < candKws.length; ki++) {
          var cand = candKws[ki];
          var normCand = normalizeMatchText(cand);
          if (!normCand) continue;
          var hit = 0;
          cards.forEach(function (card) {
            var cCode = (card.getAttribute('data-code') || '').trim();
            var cTxtEl = card.querySelector('.product_txt');
            var cTitle = (cTxtEl ? cTxtEl.textContent : card.textContent || '').trim();
            if (normalizeMatchText(cCode + ' ' + cTitle).indexOf(normCand) !== -1) {
              hit += 1;
            }
          });
          if (hit > 0) {
            matchedKw = cand;
            break;
          }
        }

        if (matchedKw) {
          searchInp.value = matchedKw;
          if (typeof searchInp.dispatchEvent === 'function') {
            searchInp.dispatchEvent(new Event('input', { bubbles: true }));
          }
          dockMsg = '已按「' + matchedKw + '」筛选，请点选目标产品';
        } else {
          if (searchInp.value) {
            searchInp.value = '';
            if (typeof searchInp.dispatchEvent === 'function') {
              searchInp.dispatchEvent(new Event('input', { bubbles: true }));
            }
          }
          dockMsg = '未自动匹配「' + (item.productName || item.productCode || '推荐产品') + '」，请在列表中选择目标产品';
        }
      }
    }
    mountAiAutofillDock('step-product', dockMsg);
    return false;
  }

  function matchRiderCandidate(riderSpec, text) {
    var rName = typeof riderSpec === 'object' && riderSpec ? String(riderSpec.name || riderSpec.code || '') : String(riderSpec || '');
    var rCode = typeof riderSpec === 'object' && riderSpec ? String(riderSpec.code || '') : '';
    var cleanName = rName.replace(/\([^)]*\)/g, '').trim();
    var rNorm = normalizeMatchText(cleanName || rName);
    var rCodeNorm = normalizeMatchText(rCode);
    var txtNorm = normalizeMatchText(text);
    if (!txtNorm) return false;
    if (rCodeNorm && txtNorm.indexOf(rCodeNorm) !== -1) return true;
    if (rNorm && txtNorm.indexOf(rNorm) !== -1) return true;
    return false;
  }

  function isPayPeriodPillMatch(pillVal, targetPayStr, insuredAge) {
    var normTarget = normalizeTermToken(targetPayStr);
    var normPill = normalizeTermToken(pillVal);
    if (!normTarget || !normPill) return false;
    if (normPill === normTarget || (normTarget.length >= 2 && normPill.indexOf(normTarget) !== -1)) {
      return true;
    }
    var mYears = String(targetPayStr || '').match(/(\d{1,2})\s*年/);
    var mUntil = String(pillVal || '').match(/^\s*交至\s*(\d{1,3})\s*周?岁\s*$/);
    if (mYears && mUntil && typeof insuredAge === 'number' && Number.isFinite(insuredAge) && insuredAge >= 0) {
      var targetYears = parseInt(mYears[1], 10);
      var untilAge = parseInt(mUntil[1], 10);
      if (untilAge - insuredAge === targetYears) return true;
    }
    return false;
  }

  function normalizeTermToken(val) {
    return String(val || '').replace(/\s+/g, '').replace(/交$|期$/g, '').toLowerCase();
  }

  function applyAiPlanOnRiders(plan, rootEl) {
    var active = getActiveAiItem(plan);
    if (!active || !active.item) return false;
    var item = active.item;
    var c = plan.customer || {};
    var ins = c.insured || {};
    var riders = Array.isArray(item.riders) ? item.riders : [];

    if (isAddRisksPage()) {
      var selectRed = document.getElementById('selectRed');
      var matchedCount = 0;
      if (selectRed) {
        var candidates = selectRed.querySelectorAll('li, .select_red_item, label');
        riders.forEach(function (rItem) {
          for (var i = 0; i < candidates.length; i++) {
            var cand = candidates[i];
            if (cand.classList && cand.classList.contains('ws-hidden')) continue;
            if (matchRiderCandidate(rItem, cand.textContent)) {
              if (cand.classList) cand.classList.add('ws-ai-recommended-rider');
              if (!cand.querySelector('.ws-ai-rider-badge')) {
                cand.appendChild(createEl('span', { className: 'ws-ai-rider-badge', textContent: 'AI 推荐' }));
              }
              if (selectRed.dataset.wsAiRidersApplied !== '1') {
                safeClickElement(cand);
              }
              matchedCount += 1;
              break;
            }
          }
        });
        selectRed.dataset.wsAiRidersApplied = '1';
      }
      var redSelected = [];
      if (selectRed) {
        selectRed.querySelectorAll('li.active, li.checked, input:checked').forEach(function (node) {
          var row = node.tagName === 'INPUT' && node.closest ? node.closest('li, label') : node;
          var txt = row ? String(row.textContent || '').replace(/AI\s*推荐/g, '').trim() : '';
          if (txt && redSelected.indexOf(txt) === -1) redSelected.push(txt);
        });
      }
      recordAiStepOutcome(plan, 'step-riders', 'apply_add_risks', '附加险匹配 ' + matchedCount + ' 项', {
        selectedRiders: redSelected
      });
      mountAiAutofillDock('step-riders', riders.length > 0 ? ('附加险匹配完成（高亮并勾选 ' + matchedCount + ' 项），请确认后继续') : '请确认附加险或直接点击下一步');
      return matchedCount > 0;
    }

    var matrixRoot = document.getElementById('select_condition_lists') || rootEl;
    if (!matrixRoot) return false;

    var desiredTokens = [];
    if (item.planTier) desiredTokens.push({ label: '档次', val: item.planTier });
    var isPensionItem = item.category === 'pension' ||
      /个人养老金|优享未来|优享年年|利享年年|G_PPB/i.test(String(item.productName || '') + ' ' + String(item.productCode || ''));
    var desiredPayPeriod = item.paymentPeriod || (isPensionItem ? '20年' : '');
    if (desiredPayPeriod) desiredTokens.push({ label: '交费期', val: desiredPayPeriod });
    if (item.coveragePeriod) desiredTokens.push({ label: '保障期', val: item.coveragePeriod });
    if (item.payoutAge) desiredTokens.push({ label: '领取年龄', val: String(item.payoutAge) + '岁' });
    desiredTokens.push({ label: '社保', val: ins.hasSocialSecurity === false ? '无社保' : '有社保' });

    var insuredAge = getInsuredAgeForRadioHint();
    if (insuredAge === null && Number.isFinite(Number(ins.age))) {
      insuredAge = Number(ins.age);
    }

    var appliedLabels = [];
    var selectDivs = matrixRoot.querySelectorAll('.select_div');
    selectDivs.forEach(function (sd) {
      var inp = sd.querySelector('input.test1Tip');
      if (!inp || inp.disabled) return;
      var rowLabelEl = sd.previousElementSibling;
      var rowLabel = rowLabelEl ? String(rowLabelEl.textContent || '') : '';
      var pills = sd.querySelectorAll('.ws-radio-pill:not(.is-unavailable):not(:disabled)');
      if (!pills || pills.length === 0) return;

      for (var d = 0; d < desiredTokens.length; d++) {
        var tok = desiredTokens[d];
        var normTarget = normalizeTermToken(tok.val);
        if (!normTarget) continue;
        if (tok.label === '交费期' && rowLabel && !/交费|缴费|年期/.test(rowLabel)) continue;
        if (tok.label === '领取年龄' && rowLabel && !/领取|年龄/.test(rowLabel)) continue;
        if (tok.label === '社保' && rowLabel && !/社保|医保/.test(rowLabel)) continue;

        for (var p = 0; p < pills.length; p++) {
          var pill = pills[p];
          var pillVal = String(pill.getAttribute('data-ws-value') || pill.textContent || '').trim();
          var matched = tok.label === '交费期'
            ? isPayPeriodPillMatch(pillVal, tok.val, insuredAge)
            : (function () {
                var normPill = normalizeTermToken(pillVal);
                return normPill === normTarget || (normTarget.length >= 2 && normPill.indexOf(normTarget) !== -1);
              })();
          if (matched) {
            if (pill.classList) pill.classList.add('ws-ai-recommended-pill');
            if (sd.dataset.wsAiSelected !== '1') {
              sd.dataset.wsAiSelected = '1';
              if ((inp.value || '').trim() !== pillVal) {
                safeClickElement(pill);
              }
            }
            appliedLabels.push(tok.label + ':' + pillVal);
            return;
          }
        }
      }
    });

    // 同步高亮与自动勾选 additionalRisks_gz.html 两栏附加险
    var gzMatched = 0;
    var fujiaBox = document.querySelector('.fujiaBox');
    var gzNavItems = document.querySelectorAll('#wsGzRiderList > li');
    if (fujiaBox && riders.length > 0) {
      var gzDetailItems = fujiaBox.querySelectorAll('.fujiaItem, [data-ws-rider-idx], li.fujia_item');
      var shouldAutoCheckGz = fujiaBox.dataset.wsAiGzRidersApplied !== '1';
      gzDetailItems.forEach(function (dItem) {
        var dText = String(dItem.textContent || '');
        var isRec = riders.some(function (rItem) { return matchRiderCandidate(rItem, dText); });
        if (isRec) {
          gzMatched += 1;
          if (dItem.classList) dItem.classList.add('ws-ai-recommended-rider');
          var titleNode = dItem.querySelector('.tipsTitle') || dItem;
          if (titleNode && !titleNode.querySelector('.ws-ai-rider-badge')) {
            titleNode.appendChild(createEl('span', { className: 'ws-ai-rider-badge', textContent: 'AI 推荐' }));
          }
          if (shouldAutoCheckGz) {
            var cb = getGzRiderCheckbox(dItem);
            if (cb && !cb.disabled && !cb.checked) {
              toggleGzRiderSelection(dItem);
            }
          }
        }
      });
      gzNavItems.forEach(function (navLi) {
        var isRecNav = riders.some(function (rItem) { return matchRiderCandidate(rItem, navLi.textContent); });
        if (isRecNav && navLi.classList) {
          navLi.classList.add('ws-ai-recommended-rider');
          if (!navLi.querySelector('.ws-ai-rider-badge')) {
            navLi.appendChild(createEl('span', { className: 'ws-ai-rider-badge', textContent: 'AI 推荐' }));
          }
        }
      });
      fujiaBox.dataset.wsAiGzRidersApplied = '1';
    }

    var actualParams = {};
    selectDivs.forEach(function (sd) {
      var inp = sd.querySelector('input.test1Tip');
      var lblEl = sd.previousElementSibling;
      var lbl = lblEl ? String(lblEl.textContent || '').replace(/[:：\s]/g, '') : '';
      var val = inp ? String(inp.value || '').trim() : '';
      if (lbl && val) actualParams[lbl] = val;
    });
    var actualGzRiders = [];
    if (fujiaBox) {
      fujiaBox.querySelectorAll('input[type="checkbox"]:checked').forEach(function (cb) {
        var wrap = cb.closest ? cb.closest('.fujiaItem, [data-ws-rider-idx], li') : null;
        var titleEl = wrap ? (wrap.querySelector('.tipsTitle') || wrap) : null;
        var nm = titleEl ? String(titleEl.textContent || '').replace(/AI\s*推荐|主险绑定.*|✓.*|\+.*$/g, '').trim() : '';
        if (nm && actualGzRiders.indexOf(nm) === -1) actualGzRiders.push(nm);
      });
    }
    recordAiStepOutcome(plan, 'step-riders', 'apply_params_riders', '参数匹配 ' + appliedLabels.length + ' 项，附加险高亮 ' + gzMatched + ' 项', {
      selectedParams: actualParams,
      selectedRiders: actualGzRiders
    });

    var msgParts = [];
    if (appliedLabels.length > 0) msgParts.push('已匹配参数：' + appliedLabels.join(' · '));
    if (gzMatched > 0) msgParts.push('高亮推荐附加险 ' + gzMatched + ' 项');
    mountAiAutofillDock(
      'step-riders',
      msgParts.length > 0 ? msgParts.join('；') : '请确认当前产品参数后点击下一步'
    );
    return appliedLabels.length > 0 || gzMatched > 0;
  }

  function applyAiPlanOnPremium(plan, rootEl) {
    var active = getActiveAiItem(plan);
    if (!active || !active.item) return false;
    var item = active.item;
    var cards = (rootEl || document).querySelectorAll('#multipleJsbf .panel.product_table, .contain2 > .panel.product_table');
    if (!cards || cards.length === 0) {
      mountAiAutofillDock('step-premium', '正在等待保费测算卡片加载...');
      return false;
    }

    var targetCard = cards[0];
    var itemSig = (item.uid || item.productName || '') + ':' + item.amountMode + ':' + item.amountValue;
    if (targetCard.dataset.wsAiPremApplied === itemSig) {
      mountAiAutofillDock('step-premium', '已填入「' + (item.productName || '') + '」额度并触发保费试算');
      return true;
    }

    var filled = false;
    var amt = Number(item.amountValue || 0);
    var filledCoverage = 0;
    var filledPremium = 0;

    if (amt > 0 && item.amountMode === 'premium') {
      var premInputs = targetCard.querySelectorAll('td[rel="mainRiskspreniumEnable"] input, input[id^="baofei"]');
      for (var i = 0; i < premInputs.length; i++) {
        var pi = premInputs[i];
        if (!pi.disabled && !pi.readOnly && pi.type !== 'hidden') {
          var cellTxt = (pi.closest && pi.closest('td')) ? String(pi.closest('td').textContent || '') : '';
          var isWan = /万元/.test(cellTxt);
          var finalVal = isWan ? String(Math.round((amt / 10000) * 100) / 100) : String(Math.round(amt));
          setInputValue(pi, finalVal);
          markAiFilledElement(pi, 'AI 建议年交保费');
          filledPremium = amt;
          filled = true;
          break;
        }
      }
    }

    if (!filled && amt > 0 && (item.amountMode === 'coverage' || item.amountMode === 'premium')) {
      var covInputs = targetCard.querySelectorAll('td[rel="mainRiskscoverageEnable"] input, input[id^="baoe"], input[id*="coverage" i]');
      for (var j = 0; j < covInputs.length; j++) {
        var ci = covInputs[j];
        if (!ci.disabled && !ci.readOnly && ci.type !== 'hidden') {
          var cTxt = (ci.closest && ci.closest('td, div, li')) ? String(ci.closest('td, div, li').textContent || '') : '';
          var cWan = /万元/.test(cTxt);
          var cVal = cWan ? String(Math.round((amt / 10000) * 100) / 100) : String(Math.round(amt));
          setInputValue(ci, cVal);
          markAiFilledElement(ci, 'AI 建议保额');
          filledCoverage = amt;
          filled = true;
          break;
        }
      }
    }

    // 同步尝试为匹配的附加险行填入默认保额
    var availRiders = Array.isArray(item.availableRiders) ? item.availableRiders : [];
    if (availRiders.length > 0) {
      targetCard.querySelectorAll('tr').forEach(function (tr) {
        var rowTxt = String(tr.textContent || '');
        if (/主险/.test(rowTxt)) return;
        for (var ri = 0; ri < availRiders.length; ri++) {
          var rd = availRiders[ri];
          if (rd && Number(rd.defaultAmount || 0) > 0 && matchRiderCandidate(rd, rowTxt)) {
            var rInp = tr.querySelector('input[type="text"], input[type="number"]');
            if (rInp && !rInp.disabled && !rInp.readOnly && (!rInp.value || Number(rInp.value) === 0)) {
              var rCellTxt = (rInp.closest && rInp.closest('td')) ? String(rInp.closest('td').textContent || '') : '';
              var rWan = /万元/.test(rCellTxt);
              var rVal = rWan ? String(Math.round((rd.defaultAmount / 10000) * 100) / 100) : String(Math.round(rd.defaultAmount));
              setInputValue(rInp, rVal);
              markAiFilledElement(rInp, 'AI 建议附加险保额');
            }
            break;
          }
        }
      });
    }

    targetCard.dataset.wsAiPremApplied = itemSig;
    if (filled) {
      var calcBtn = targetCard.querySelector('a[onclick*="stepOneEventMoney"]');
      if (calcBtn) {
        setTimeout(function () {
          try { safeClickElement(calcBtn); } catch (e) {}
        }, 100);
      }
      plan.items[active.index].status = 'done';
      saveAiAutofillPlan(plan);
      recordAiStepOutcome(plan, 'step-premium', 'fill_premium', '填入建议额度并触发试算', {
        premiumResult: { coverage: filledCoverage || 0, annualPremium: filledPremium || 0 }
      });
      mountAiAutofillDock('step-premium', '已自动填入建议额度并触发试算，确认后可进入利益演示或继续下一款产品');
    } else {
      plan.items[active.index].status = 'done';
      saveAiAutofillPlan(plan);
      recordAiStepOutcome(plan, 'step-premium', 'visit_premium', '进入保费试算页', {});
      mountAiAutofillDock('step-premium', '请核对当前保费/保额输入框并点击「计算保费」');
    }
    return filled;
  }

  function captureFinalCreatedProposal(page) {
    var plan = readAiAutofillPlanSync();
    if (!plan || !plan.recordId) return false;
    var win = typeof window !== 'undefined' ? window : null;
    var recData = (win && win.saveRecommendationData && typeof win.saveRecommendationData === 'object')
      ? win.saveRecommendationData
      : null;
    if (!recData && typeof localStorage !== 'undefined' && localStorage) {
      try {
        var rawSingle = localStorage.getItem('saveRecommendationData');
        if (rawSingle) recData = JSON.parse(rawSingle);
      } catch (e) {}
    }
    if (!recData && win && Array.isArray(win.saveRecommendationDataList) && win.saveRecommendationDataList.length > 0) {
      recData = win.saveRecommendationDataList[0];
    }
    if (!recData && typeof localStorage !== 'undefined' && localStorage) {
      try {
        var rawList = localStorage.getItem('saveRecommendationDataList');
        if (rawList) {
          var parsedList = JSON.parse(rawList);
          if (Array.isArray(parsedList) && parsedList.length > 0) recData = parsedList[0];
        }
      } catch (e2) {}
    }
    if (!recData || typeof recData !== 'object') return false;

    var rawPlanList = Array.isArray(recData.planList) ? recData.planList : [];
    var normPlanList = rawPlanList.map(function (p, idx) {
      return {
        isMain: idx === 0 || String(p.isMain || p.mainRisk || '').toUpperCase() === 'Y' || p.isMain === true,
        productCode: p.productCode || p.planCode || p.code || '',
        productName: p.productName || p.planName || p.name || '',
        paymentPeriod: p.payYear || p.paymentPeriod || p.payPeriod || '',
        coveragePeriod: p.insureYear || p.coveragePeriod || '',
        coverage: Number(p.amount || p.coverage || p.baoe || 0),
        annualPremium: Number(p.premium || p.annualPremium || p.baofei || 0)
      };
    });
    var proposalId = (recData.calculateBenefitA && recData.calculateBenefitA.proposalId) || recData.proposalId || '';
    if (!proposalId && normPlanList.length === 0) return false;

    var finalProposal = {
      proposalId: proposalId,
      capturedAt: Date.now(),
      page: page || '',
      customerList: Array.isArray(recData.customerList) ? recData.customerList : [],
      planList: normPlanList
    };

    recordAiStepOutcome(plan, page || 'proposal-view', 'proposal_created', '已捕获最终生成建议书', {
      finalProposal: finalProposal
    });

    var active = getActiveAiItem(plan);
    if (active && active.item) {
      active.item.status = 'done';
      saveAiAutofillPlan(plan);
    }
    mountAiAutofillDock(page || 'proposal-view', '已归档本次 AI 对比记录（实际方案已记录）');
    return true;
  }

  function reapplyAiPlanOnPage(page) {
    var plan = readAiAutofillPlanSync();
    if (!plan) return false;
    if (page === 'step-customer') {
      var cont = typeof document !== 'undefined' ? document.querySelector('.main_contain') : null;
      if (cont && cont.dataset) delete cont.dataset.wsAiCustApplied;
      return applyAiPlanOnCustomer(plan);
    }
    if (page === 'step-product' || page === 'product-express') {
      if (typeof document !== 'undefined') {
        document.querySelectorAll('li[data-code]').forEach(function (li) {
          if (li.dataset) delete li.dataset.wsAiAutoClicked;
        });
      }
      var listsEl = document.querySelector('ul.product_lists');
      var sectionsRoot = document.getElementById('wsExpandedSections');
      return applyAiPlanOnProduct(plan, null, listsEl, sectionsRoot);
    }
    if (page === 'step-riders') {
      if (typeof document !== 'undefined') {
        var selectRed = document.getElementById('selectRed');
        if (selectRed && selectRed.dataset) delete selectRed.dataset.wsAiRidersApplied;
        var fujiaBox = document.querySelector('.fujiaBox');
        if (fujiaBox && fujiaBox.dataset) delete fujiaBox.dataset.wsAiGzRidersApplied;
        document.querySelectorAll('#select_condition_lists .select_div').forEach(function (sd) {
          if (sd.dataset) delete sd.dataset.wsAiSelected;
        });
      }
      return applyAiPlanOnRiders(plan, document.body);
    }
    if (page === 'step-premium') {
      if (typeof document !== 'undefined') {
        document.querySelectorAll('#multipleJsbf .panel.product_table, .contain2 > .panel.product_table').forEach(function (card) {
          if (card.dataset) delete card.dataset.wsAiPremApplied;
        });
      }
      return applyAiPlanOnPremium(plan, document.body);
    }
    if (page === 'step-overview' || page === 'proposal-view') {
      return captureFinalCreatedProposal(page);
    }
    return false;
  }

  function init(page, settings) {
    // Keep .ws-has-steps synced on .left_bar for environments without :has()
    var leftBar = document.querySelector('.left_bar');
    if (leftBar && leftBar.querySelector('.left_bar_rig')) {
      leftBar.classList.add('ws-has-steps');
    }

    enhanceLeftRail();
    enhanceStepperSidebar(page);

    if (page === 'my-proposals') enhanceMyProposals();
    else if (page === 'my-customers') enhanceMyCustomers();
    else if (page === 'product-express') enhanceProductExpress();
    else if (page === 'step-customer') enhanceCustomerStep();
    else if (page === 'step-product') enhanceProductStep();
    else if (page === 'step-riders') enhanceRidersStep();
    else if (page === 'step-premium') enhancePremiumStep();
    else if (page === 'step-overview') enhanceOverviewStep();

    if (page === 'step-customer' || page === 'step-product' || page === 'product-express' || page === 'step-riders' || page === 'step-premium' || page === 'step-overview' || page === 'proposal-view') {
      hydrateAiAutofillPlanFromStorage(function (aiPlan) {
        if (aiPlan) mountAiAutofillDock(page);
      });
    }

    scheduleNextStepsPreload(page, settings);
  }

  function resetMyCustomersCacheForTest() {
    customerProposalCounts = Object.create(null);
    customerQueryInFlight = null;
  }

  var api = {
    init: init,
    enhanceLeftRail: enhanceLeftRail,
    BUILTIN_PRESETS: BUILTIN_PRESETS,
    _setOccupationFields: setOccupationFields,
    _applyCustomerPreset: applyCustomerPreset,
    _buildStepCandidateUrls: buildStepCandidateUrls,
    _extractStaticAssetsFromHtml: extractStaticAssetsFromHtml,
    _enhanceAddRisksInline: enhanceAddRisksInline,
    _syncAddRisksState: syncAddRisksState,
    _syncGzRidersSplitLayout: syncGzRidersSplitLayout,
    _enhanceMyProposals: enhanceMyProposals,
    _syncMyProposalsState: syncMyProposalsState,
    _parseDeletePropArgs: parseDeletePropArgs,
    _getBatchTargetRows: getBatchTargetRows,
    _enhanceMyCustomers: enhanceMyCustomers,
    _syncMyCustomersState: syncMyCustomersState,
    _enhanceProductExpress: enhanceProductExpress,
    _syncProductExpressState: syncProductExpressState,
    _enhancePremiumStep: enhancePremiumStep,
    _enhanceOverviewStep: enhanceOverviewStep,
    _hydrateCustomerProposalCounts: hydrateCustomerProposalCounts,
    _resetMyCustomersCacheForTest: resetMyCustomersCacheForTest,
    _applyQuickProposalOnCustomer: applyQuickProposalOnCustomer,
    _readPoiQuickProposal: readPoiQuickProposal,
    _parseFlexibleBirthDate: parseFlexibleBirthDate,
    _initDobCalendarPickers: initDobCalendarPickers,
    _setupInlineCustomerSuggestions: setupInlineCustomerSuggestions,
    _openDobCalendarFor: openDobCalendarFor,
    _closeDobCalendar: closeDobCalendar,
    _safeClickElement: safeClickElement,
    _getInsuredAgeForRadioHint: getInsuredAgeForRadioHint,
    _getPayUntilAgeHint: getPayUntilAgeHint,
    _applyAiPlanOnCustomer: applyAiPlanOnCustomer,
    _applyAiPlanOnProduct: applyAiPlanOnProduct,
    _applyAiPlanOnRiders: applyAiPlanOnRiders,
    _applyAiPlanOnPremium: applyAiPlanOnPremium,
    _mountAiAutofillDock: mountAiAutofillDock,
    _reapplyAiPlanOnPage: reapplyAiPlanOnPage,
    _captureFinalCreatedProposal: captureFinalCreatedProposal,
    _applyOccupationQuickFill: applyOccupationQuickFill,
    _extractCoreProductKeywords: extractCoreProductKeywords
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.CreationEnhancer = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
