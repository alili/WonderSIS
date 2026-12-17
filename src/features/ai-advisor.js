(function (root) {
  'use strict';

  var HOME_CARD_ID = 'wsHomeAiCard';
  var MODAL_OVERLAY_ID = 'wsAiPlanModalOverlay';

  var SAMPLES = [
    {
      label: '低预算基础保障',
      text: '28岁女，有社保，年预算8000，想配百万医疗和重疾险'
    },
    {
      label: '高端医疗 + 养老',
      text: '38岁男，有社保，年预算5万，想配高端特需医疗和退休养老金'
    },
    {
      label: '子女教育 + 增额寿',
      text: '35岁妈妈给4岁儿子存教育金和稳健储蓄，年预算10万'
    }
  ];

  var CATEGORY_LABELS = {
    medical: '医疗险',
    critical_illness: '重疾险',
    annuity: '年金险',
    whole_life: '增额终身寿',
    pension: '个人养老金',
    accident: '意外险',
    term_life: '定期寿险'
  };

  var uiState = {
    page: '',
    settings: null,
    observer: null,
    config: null,
    inputText: '',
    analyzing: false,
    recording: false,
    recordMode: '', // 'speech' | 'media'
    recognition: null,
    mediaRecorder: null,
    mediaStream: null,
    mediaChunks: [],
    recordTimer: null,
    recordSeconds: 0,
    activePlan: null
  };

  function getSettingsApi() {
    return root && root.WonderSIS && root.WonderSIS.Settings ? root.WonderSIS.Settings : null;
  }

  function getAiClient() {
    return root && root.WonderSIS && root.WonderSIS.AiClient ? root.WonderSIS.AiClient : null;
  }

  function getAccountCenter() {
    return root && root.WonderSIS && root.WonderSIS.AccountCenter ? root.WonderSIS.AccountCenter : null;
  }

  function getDirectProposalApi() {
    return root && root.WonderSIS && root.WonderSIS.AiaDirectProposal ? root.WonderSIS.AiaDirectProposal : null;
  }

  function resolveOccLocal(age, hint, explicitType) {
    var dp = getDirectProposalApi();
    if (dp && typeof dp.resolveOccupation === 'function') {
      return dp.resolveOccupation(age, hint, explicitType);
    }
    var nAge = Number(age);
    var txt = String(hint || '');
    if (explicitType === 'child' || (Number.isFinite(nAge) && nAge <= 6) || /儿童|幼儿|宝宝|婴儿/.test(txt)) {
      return { type: 'child', code: 'RE3', name: '儿童' };
    }
    if (explicitType === 'student' || (Number.isFinite(nAge) && nAge >= 7 && nAge <= 17) || /学生|小学|中学|大学/.test(txt)) {
      return { type: 'student', code: 'NA1', name: '学生' };
    }
    if (explicitType === 'retired' || (Number.isFinite(nAge) && nAge >= 60) || /退休|离休/.test(txt)) {
      return { type: 'retired', code: 'RE4', name: '退休人员' };
    }
    return { type: 'adult_office', code: 'AA1', name: '企业内勤人员(不从事危险工作)' };
  }

  function toast(msg, type) {
    var s = getSettingsApi();
    if (s && typeof s.showToast === 'function') {
      s.showToast(msg, type);
    }
  }

  function esc(val) {
    return String(val === null || val === undefined ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function resolveCreateUrl() {
    var p = (typeof window !== 'undefined' && window.location && window.location.pathname) ? String(window.location.pathname) : '';
    if (p.indexOf('/NewSIS/SIS/web/') !== -1) {
      return '../createRecommendation/createRecommendationIndex.html';
    }
    return '/NewSIS/SIS/web/createRecommendation/createRecommendationIndex.html';
  }

  function stopVoiceRecording(cancelOnly) {
    if (uiState.recordTimer) {
      clearInterval(uiState.recordTimer);
      uiState.recordTimer = null;
    }
    if (uiState.recognition) {
      try {
        if (cancelOnly && typeof uiState.recognition.abort === 'function') uiState.recognition.abort();
        else if (typeof uiState.recognition.stop === 'function') uiState.recognition.stop();
      } catch (e) {}
      uiState.recognition = null;
    }
    if (uiState.mediaRecorder) {
      try {
        if (uiState.mediaRecorder.state !== 'inactive') {
          uiState.mediaRecorder.stop();
        }
      } catch (e2) {}
      if (cancelOnly) uiState.mediaRecorder = null;
    }
    if (cancelOnly && uiState.mediaStream) {
      try {
        uiState.mediaStream.getTracks().forEach(function (t) { t.stop(); });
      } catch (e3) {}
      uiState.mediaStream = null;
    }
    uiState.recording = false;
    uiState.recordMode = '';
    uiState.recordSeconds = 0;
    syncVoiceButtonUi();
  }

  function syncVoiceButtonUi() {
    if (typeof document === 'undefined') return;
    var btn = document.getElementById('wsAiVoiceBtn');
    var statusEl = document.getElementById('wsAiVoiceStatus');
    if (btn) {
      btn.classList.toggle('is-recording', Boolean(uiState.recording));
      btn.textContent = uiState.recording ? ('⏹ 停止录音 (' + uiState.recordSeconds + 's)') : '🎤 语音输入';
    }
    if (statusEl) {
      statusEl.textContent = uiState.recording ? '正在聆听客户需求，请清晰说出年龄、预算与险种...' : '';
      statusEl.style.display = uiState.recording ? 'inline-flex' : 'none';
    }
  }

  function appendRecognizedText(chunk) {
    var clean = String(chunk || '').trim();
    if (!clean) return;
    var ta = typeof document !== 'undefined' ? document.getElementById('wsAiHomeInput') : null;
    var prev = ta ? String(ta.value || '').trim() : String(uiState.inputText || '').trim();
    var next = prev ? (prev + '，' + clean) : clean;
    uiState.inputText = next;
    if (ta) {
      ta.value = next;
      ta.focus();
    }
  }

  function startVoiceInput() {
    if (uiState.recording) {
      stopVoiceRecording(false);
      return;
    }

    var SpeechRec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (SpeechRec) {
      try {
        var rec = new SpeechRec();
        rec.lang = 'zh-CN';
        rec.continuous = true;
        rec.interimResults = true;
        var baseText = (document.getElementById('wsAiHomeInput') && document.getElementById('wsAiHomeInput').value || '').trim();
        var finalSeg = '';

        rec.onresult = function (evt) {
          var interim = '';
          for (var i = evt.resultIndex; i < evt.results.length; i++) {
            var transcript = evt.results[i][0] ? evt.results[i][0].transcript : '';
            if (evt.results[i].isFinal) finalSeg += transcript;
            else interim += transcript;
          }
          var merged = [baseText, finalSeg, interim].filter(Boolean).join('，');
          uiState.inputText = merged;
          var ta = document.getElementById('wsAiHomeInput');
          if (ta) ta.value = merged;
        };
        rec.onerror = function (ev) {
          var code = ev && ev.error ? String(ev.error) : '';
          stopVoiceRecording(true);
          if (code === 'not-allowed' || code === 'service-not-allowed') {
            toast('麦克风权限未开启，请允许访问麦克风或改用文字输入', 'info');
          } else if (code && code !== 'aborted') {
            toast('语音识别未完成，请尝试靠近麦克风或直接打字', 'info');
          }
        };
        rec.onend = function () {
          if (uiState.recording && uiState.recordMode === 'speech') {
            stopVoiceRecording(false);
          }
        };

        uiState.recognition = rec;
        uiState.recording = true;
        uiState.recordMode = 'speech';
        uiState.recordSeconds = 0;
        uiState.recordTimer = setInterval(function () {
          uiState.recordSeconds += 1;
          syncVoiceButtonUi();
          if (uiState.recordSeconds >= 60) stopVoiceRecording(false);
        }, 1000);
        syncVoiceButtonUi();
        rec.start();
        return;
      } catch (e) {
        stopVoiceRecording(true);
      }
    }

    // 降级：若配置了服务端 ASR 且环境支持 MediaRecorder
    var hasAsr = Boolean(uiState.config && uiState.config.asrConfigured);
    var canMedia = typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function' && typeof MediaRecorder !== 'undefined';
    if (hasAsr && canMedia) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        var chunks = [];
        var mr = new MediaRecorder(stream);
        uiState.mediaStream = stream;
        uiState.mediaRecorder = mr;
        uiState.mediaChunks = chunks;
        uiState.recording = true;
        uiState.recordMode = 'media';
        uiState.recordSeconds = 0;
        uiState.recordTimer = setInterval(function () {
          uiState.recordSeconds += 1;
          syncVoiceButtonUi();
          if (uiState.recordSeconds >= 60) stopVoiceRecording(false);
        }, 1000);
        syncVoiceButtonUi();

        mr.ondataavailable = function (e) {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        mr.onstop = function () {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
          uiState.mediaStream = null;
          uiState.mediaRecorder = null;
          if (chunks.length === 0) return;
          var blob = new Blob(chunks, { type: mr.mimeType || 'audio/webm' });
          var client = getAiClient();
          if (!client) return;
          toast('正在将语音转为文字...', 'info');
          client.transcribeAudioBlob(blob).then(function (txt) {
            if (txt) {
              appendRecognizedText(txt);
              toast('语音转写完成', 'success');
            } else {
              toast('未识别到清晰语音，请重试或改用打字', 'info');
            }
          }).catch(function (err) {
            toast(err.message || '语音转文字失败', 'error');
          });
        };
        mr.start();
      }).catch(function () {
        toast('无法访问麦克风，请检查浏览器或系统麦克风权限', 'info');
      });
      return;
    }

    toast('当前浏览器不支持原生语音识别，可直接使用系统键盘听写或文字输入', 'info');
  }

  function buildEditablePlanFromAnalysis(analysis, rawText) {
    var cust = (analysis && analysis.customer) || {};
    var app = cust.applicant || {};
    var ins = cust.insured || {};
    var recs = Array.isArray(analysis && analysis.recommendations) ? analysis.recommendations : [];
    var rel = cust.relation || 'self';
    var appAge = Number.isFinite(Number(app.age)) ? Number(app.age) : 35;
    var insAge = rel === 'self' ? appAge : (Number.isFinite(Number(ins.age)) ? Number(ins.age) : 35);
    var appOcc = resolveOccLocal(appAge, app.occupationName || app.occupationKeyword || rawText, app.occupationType);
    var insOcc = rel === 'self'
      ? appOcc
      : resolveOccLocal(insAge, ins.occupationName || ins.occupationKeyword || rawText, ins.occupationType);

    return {
      id: 'plan_' + Date.now(),
      rawInput: String(rawText || ''),
      engineMode: (analysis && analysis.engineMode) || 'rules_fallback',
      model: (analysis && analysis.model) || '',
      summary: (analysis && analysis.summary) || '',
      warnings: Array.isArray(analysis && analysis.warnings) ? analysis.warnings.slice() : [],
      matchedRules: Array.isArray(analysis && analysis.matchedRules) ? analysis.matchedRules.slice() : [],
      customer: {
        relation: rel,
        relationCode: cust.relationCode || (rel === 'child' ? '25' : rel === 'spouse' ? '21' : rel === 'parent' ? '23' : '20'),
        applicant: {
          name: app.name || '张先生',
          gender: app.gender === 'F' ? 'F' : 'M',
          age: appAge,
          occupationKeyword: app.occupationKeyword || appOcc.name,
          occupationCode: app.occupationCode || appOcc.code,
          occupationName: app.occupationName || appOcc.name,
          occupationType: app.occupationType || appOcc.type
        },
        insured: {
          name: ins.name || (rel === 'self' ? (app.name || '张先生') : '被保人'),
          gender: ins.gender === 'F' ? 'F' : 'M',
          age: insAge,
          occupationKeyword: ins.occupationKeyword || insOcc.name,
          occupationCode: ins.occupationCode || insOcc.code,
          occupationName: ins.occupationName || insOcc.name,
          occupationType: ins.occupationType || insOcc.type,
          hasSocialSecurity: ins.hasSocialSecurity === false ? false : true
        },
        annualBudget: cust.annualBudget ? Number(cust.annualBudget) : 0,
        goals: Array.isArray(cust.goals) ? cust.goals.slice() : []
      },
      items: recs.map(function (r, idx) {
        return {
          uid: 'item_' + idx + '_' + Date.now(),
          enabled: true,
          status: 'pending',
          productId: r.productId || '',
          productCode: r.productCode || '',
          productName: r.productName || '',
          category: r.category || 'medical',
          matchKeywords: Array.isArray(r.matchKeywords) ? r.matchKeywords.slice() : [],
          planTier: r.planTier || '',
          amountMode: r.amountMode || 'coverage',
          amountValue: Number(r.amountValue || 0),
          estimatedAnnualPremium: Number(r.estimatedAnnualPremium || 0),
          paymentPeriod: r.paymentPeriod || '',
          coveragePeriod: r.coveragePeriod || '终身',
          payoutAge: r.payoutAge ? Number(r.payoutAge) : null,
          riders: Array.isArray(r.riders) ? r.riders.slice() : [],
          availableRiders: Array.isArray(r.availableRiders) ? r.availableRiders.slice() : [],
          calcRuleNote: r.calcRuleNote || '',
          reason: r.reason || '',
          matchedRuleName: r.matchedRuleName || ''
        };
      })
    };
  }

  function closePlanEditor() {
    if (typeof document === 'undefined') return;
    var ov = document.getElementById(MODAL_OVERLAY_ID);
    if (ov && ov.parentNode) ov.parentNode.removeChild(ov);
  }

  function buildCatalogProductMap() {
    var list = (uiState.config && Array.isArray(uiState.config.products)) ? uiState.config.products : [];
    var map = {};
    list.forEach(function (p) { map[p.id] = p; });
    return { list: list, map: map };
  }

  function openPlanEditor(plan) {
    if (typeof document === 'undefined' || !document.body) return;
    closePlanEditor();
    uiState.activePlan = plan;

    var overlay = document.createElement('div');
    overlay.id = MODAL_OVERLAY_ID;
    overlay.className = 'ws-ai-modal-overlay';

    var modal = document.createElement('div');
    modal.className = 'ws-ai-modal';
    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    var catalog = buildCatalogProductMap();

    function syncPlanSummaryHeader() {
      var sumEl = modal.querySelector('#wsAiEditorLiveSummary');
      if (!sumEl) return;
      var enabledItems = plan.items.filter(function (x) { return x.enabled; });
      var totalPrem = enabledItems.reduce(function (acc, item) {
        if (item.amountMode === 'premium') return acc + Number(item.amountValue || 0);
        return acc + Number(item.estimatedAnnualPremium || 0);
      }, 0);
      var budgetStr = plan.customer.annualBudget > 0 ? (' · 目标年预算 ¥' + Number(plan.customer.annualBudget).toLocaleString()) : '';
      sumEl.textContent = '已选 ' + enabledItems.length + ' 款产品 · 预估年交约 ¥' + Math.round(totalPrem).toLocaleString() + budgetStr;
    }

    function renderItemsList() {
      var listWrap = modal.querySelector('#wsAiEditorItems');
      if (!listWrap) return;

      if (plan.items.length === 0) {
        listWrap.innerHTML = '<div class="ws-ai-empty-recs">暂无推荐产品，请点击下方「+ 添加一款产品」手动配置。</div>';
        syncPlanSummaryHeader();
        return;
      }

      listWrap.innerHTML = plan.items.map(function (item, idx) {
        var prodOptions = '<option value="">-- 自定义 / 不关联后台目录 --</option>' + catalog.list.map(function (cp) {
          return '<option value="' + esc(cp.id) + '"' + (item.productId === cp.id ? ' selected' : '') + '>' + esc(cp.name) + (cp.productCode ? ' (' + esc(cp.productCode) + ')' : '') + '</option>';
        }).join('');

        var quickAmounts = item.amountMode === 'premium'
          ? [10000, 30000, 50000, 100000]
          : (item.amountMode === 'unit' ? [1, 5, 10, 20] : [300000, 500000, 1000000]);
        var quickBtns = quickAmounts.map(function (amt) {
          var lbl = item.amountMode === 'unit' ? (amt + '份') : (amt >= 10000 ? (amt / 10000) + '万' : String(amt));
          return '<button type="button" class="ws-ai-amt-chip" data-idx="' + idx + '" data-amt="' + amt + '">' + lbl + '</button>';
        }).join('');

        var modeAmountLabel = item.amountMode === 'premium'
          ? '推荐年交保费（元 · 按保费算保额）'
          : (item.amountMode === 'plan'
            ? '保障计划保额（元 · 选计划档次）'
            : (item.amountMode === 'unit' ? '推荐份数（份）' : '推荐基本保额（元 · 按保额算保费）'));

        var catalogProd = item.productId ? catalog.map[item.productId] : null;
        var availRiders = (Array.isArray(item.availableRiders) && item.availableRiders.length > 0)
          ? item.availableRiders
          : (catalogProd && Array.isArray(catalogProd.availableRiders) ? catalogProd.availableRiders : []);
        var curRiders = Array.isArray(item.riders) ? item.riders : [];
        var riderChipsHtml = '';
        if (availRiders.length > 0) {
          riderChipsHtml = '<div class="ws-ai-rider-chips">' + availRiders.map(function (rd, rIdx) {
            var rdLabel = rd.code ? (rd.name + '(' + rd.code + ')') : rd.name;
            var isChecked = curRiders.some(function (cr) {
              if (typeof cr === 'object' && cr) return (rd.code && cr.code === rd.code) || cr.name === rd.name;
              var s = String(cr || '');
              return (rd.code && s.indexOf(rd.code) !== -1) || s.indexOf(rd.name) !== -1;
            });
            var amtHint = Number(rd.defaultAmount || 0) > 0
              ? (' · ' + (rd.defaultAmount >= 10000 ? (rd.defaultAmount / 10000) + '万' : rd.defaultAmount))
              : '';
            return '<label class="ws-ai-rider-chip' + (isChecked ? ' is-checked' : '') + '">' +
              '<input type="checkbox" class="js-ai-rider-cb" data-item-idx="' + idx + '" data-rider-idx="' + rIdx + '"' + (isChecked ? ' checked' : '') + ' />' +
              '<span>' + esc(rdLabel + amtHint) + '</span>' +
            '</label>';
          }).join('') + '</div>';
        }

        return '<div class="ws-ai-rec-card' + (item.enabled ? '' : ' is-disabled') + '" data-item-idx="' + idx + '">' +
          '<div class="ws-ai-rec-head">' +
            '<label class="ws-ai-rec-check"><input type="checkbox" class="js-ai-item-enabled"' + (item.enabled ? ' checked' : '') + ' /> <span>纳入生成</span></label>' +
            '<span class="ws-ai-cat-tag">' + esc(CATEGORY_LABELS[item.category] || item.category) + '</span>' +
            (item.matchedRuleName ? '<span class="ws-ai-rule-tag">' + esc(item.matchedRuleName) + '</span>' : '') +
            '<button type="button" class="ws-ai-del-item" data-idx="' + idx + '" title="删除该产品">移除</button>' +
          '</div>' +
          '<div class="ws-ai-rec-grid">' +
            '<div class="ws-ai-field"><label>目录快速切换</label><select class="js-ai-item-catalog">' + prodOptions + '</select></div>' +
            '<div class="ws-ai-field"><label>产品名称（用于选产品定位）</label><input type="text" class="js-ai-item-name" value="' + esc(item.productName) + '" /></div>' +
            '<div class="ws-ai-field"><label>产品代码（如 G_QAUWT / G_DIMB）</label><input type="text" class="js-ai-item-code" value="' + esc(item.productCode) + '" /></div>' +
            '<div class="ws-ai-field"><label>计划/档次</label><input type="text" class="js-ai-item-tier" value="' + esc(item.planTier) + '" placeholder="如：特需计划 / 星享版" /></div>' +
            '<div class="ws-ai-field"><label>保费计算方式</label><select class="js-ai-item-mode">' +
              '<option value="coverage"' + (item.amountMode === 'coverage' ? ' selected' : '') + '>按基本保额算保费</option>' +
              '<option value="premium"' + (item.amountMode === 'premium' ? ' selected' : '') + '>按年交保费算保额</option>' +
              '<option value="plan"' + (item.amountMode === 'plan' ? ' selected' : '') + '>按计划档次（固定保额）</option>' +
              '<option value="unit"' + (item.amountMode === 'unit' ? ' selected' : '') + '>按份数</option>' +
            '</select></div>' +
            '<div class="ws-ai-field"><label>' + esc(modeAmountLabel) + '</label><input type="number" class="js-ai-item-amt" min="0" step="' + (item.amountMode === 'unit' ? '1' : '1000') + '" value="' + Number(item.amountValue || 0) + '" /><div class="ws-ai-amt-chips">' + quickBtns + '</div></div>' +
            '<div class="ws-ai-field"><label>交费期间</label><input type="text" class="js-ai-item-pay" value="' + esc(item.paymentPeriod) + '" placeholder="如：20年 / 5年 / 1年" /></div>' +
            '<div class="ws-ai-field"><label>保障期 / 领取年龄</label><div class="ws-ai-inline-pair"><input type="text" class="js-ai-item-cov" value="' + esc(item.coveragePeriod || '') + '" placeholder="终身 / 1年" /><input type="number" class="js-ai-item-payout" value="' + (item.payoutAge ? Number(item.payoutAge) : '') + '" placeholder="领取岁" /></div></div>' +
          '</div>' +
          '<div class="ws-ai-field"><label>配套附加险选择' + (availRiders.length > 0 ? '（勾选或自定义）' : '（逗号分隔）') + '</label>' + riderChipsHtml + '<input type="text" class="js-ai-item-riders" value="' + esc(curRiders.map(function (r) { return typeof r === 'object' && r ? (r.code ? (r.name + '(' + r.code + ')') : r.name) : String(r); }).join(', ')) + '" placeholder="例如：恶性肿瘤多次赔(QCCR10)" /></div>' +
          ((item.calcRuleNote || (catalogProd && catalogProd.calcRuleNote)) ? '<div class="ws-ai-rec-calc-note">📐 ' + esc(item.calcRuleNote || catalogProd.calcRuleNote) + '</div>' : '') +
          (item.reason ? '<div class="ws-ai-rec-reason">💡 ' + esc(item.reason) + '</div>' : '') +
        '</div>';
      }).join('');

      listWrap.querySelectorAll('.ws-ai-rec-card').forEach(function (card) {
        var i = Number(card.getAttribute('data-item-idx'));
        var item = plan.items[i];
        card.querySelector('.js-ai-item-enabled').onchange = function (e) {
          item.enabled = Boolean(e.target.checked);
          card.classList.toggle('is-disabled', !item.enabled);
          syncPlanSummaryHeader();
        };
        card.querySelector('.js-ai-item-catalog').onchange = function (e) {
          var cp = catalog.map[e.target.value];
          if (cp) {
            item.productId = cp.id;
            item.productCode = cp.productCode || '';
            item.productName = cp.name;
            item.category = cp.category;
            item.matchKeywords = Array.isArray(cp.matchKeywords) ? cp.matchKeywords.slice() : [];
            item.amountMode = cp.amountMode || item.amountMode;
            item.availableRiders = Array.isArray(cp.availableRiders) ? cp.availableRiders.slice() : [];
            item.calcRuleNote = cp.calcRuleNote || '';
            if (cp.defaultAmount) item.amountValue = Number(cp.defaultAmount);
            if (cp.planTiers && cp.planTiers[0]) item.planTier = cp.planTiers[0];
            if (cp.defaultPaymentPeriod) item.paymentPeriod = cp.defaultPaymentPeriod;
            if (cp.defaultCoveragePeriod) item.coveragePeriod = cp.defaultCoveragePeriod;
            if (Array.isArray(cp.defaultRiders)) item.riders = cp.defaultRiders.slice();
            renderItemsList();
          } else {
            item.productId = '';
          }
        };
        card.querySelector('.js-ai-item-name').oninput = function (e) { item.productName = e.target.value; };
        card.querySelector('.js-ai-item-code').oninput = function (e) { item.productCode = e.target.value.trim(); };
        card.querySelector('.js-ai-item-tier').oninput = function (e) { item.planTier = e.target.value.trim(); };
        card.querySelector('.js-ai-item-mode').onchange = function (e) {
          item.amountMode = e.target.value;
          renderItemsList();
        };
        card.querySelector('.js-ai-item-amt').oninput = function (e) {
          item.amountValue = Number(e.target.value || 0);
          if (item.amountMode === 'premium') item.estimatedAnnualPremium = item.amountValue;
          syncPlanSummaryHeader();
        };
        card.querySelector('.js-ai-item-pay').oninput = function (e) { item.paymentPeriod = e.target.value.trim(); };
        card.querySelector('.js-ai-item-cov').oninput = function (e) { item.coveragePeriod = e.target.value.trim(); };
        card.querySelector('.js-ai-item-payout').oninput = function (e) {
          item.payoutAge = e.target.value ? Number(e.target.value) : null;
        };
        card.querySelector('.js-ai-item-riders').oninput = function (e) {
          item.riders = String(e.target.value || '').split(/[,，]+/).map(function (x) { return x.trim(); }).filter(Boolean);
        };
      });

      listWrap.querySelectorAll('.js-ai-rider-cb').forEach(function (cb) {
        cb.onchange = function () {
          var iIdx = Number(cb.getAttribute('data-item-idx'));
          var rIdx = Number(cb.getAttribute('data-rider-idx'));
          var it = plan.items[iIdx];
          var cp = it && it.productId ? catalog.map[it.productId] : null;
          var avail = (it && Array.isArray(it.availableRiders) && it.availableRiders.length > 0)
            ? it.availableRiders
            : (cp && Array.isArray(cp.availableRiders) ? cp.availableRiders : []);
          var rd = avail[rIdx];
          if (!it || !rd) return;
          var label = rd.code ? (rd.name + '(' + rd.code + ')') : rd.name;
          var list = Array.isArray(it.riders) ? it.riders.slice() : [];
          list = list.filter(function (cr) {
            var s = typeof cr === 'object' && cr ? String(cr.code || cr.name || '') : String(cr || '');
            return !((rd.code && s.indexOf(rd.code) !== -1) || s.indexOf(rd.name) !== -1);
          });
          if (cb.checked) {
            list.push(label);
          }
          it.riders = list;
          renderItemsList();
        };
      });

      listWrap.querySelectorAll('.ws-ai-amt-chip').forEach(function (btn) {
        btn.onclick = function () {
          var i = Number(btn.getAttribute('data-idx'));
          var amt = Number(btn.getAttribute('data-amt'));
          plan.items[i].amountValue = amt;
          if (plan.items[i].amountMode === 'premium') plan.items[i].estimatedAnnualPremium = amt;
          renderItemsList();
        };
      });

      listWrap.querySelectorAll('.ws-ai-del-item').forEach(function (btn) {
        btn.onclick = function () {
          var i = Number(btn.getAttribute('data-idx'));
          plan.items.splice(i, 1);
          renderItemsList();
        };
      });

      syncPlanSummaryHeader();
    }

    function renderModalBody() {
      var c = plan.customer;
      var engineLabel = plan.engineMode === 'llm' ? 'AI 大模型精准分析' : '策略规则引擎匹配';
      var warnHtml = (plan.warnings && plan.warnings.length > 0)
        ? '<div class="ws-ai-warn-box">⚠️ ' + esc(plan.warnings.join('；')) + '</div>'
        : '';

      modal.innerHTML = [
        '<div class="ws-ai-modal-head">',
          '<div><h3>AI 智能配单方案 · 二次编辑确认</h3><p id="wsAiEditorLiveSummary" class="ws-ai-modal-sub"></p></div>',
          '<div class="ws-ai-modal-head-right"><span class="ws-ai-engine-badge">' + esc(engineLabel) + '</span><button type="button" id="wsAiModalCloseBtn" class="ws-ai-modal-close">×</button></div>',
        '</div>',
        '<div class="ws-ai-modal-body">',
          (plan.summary ? '<div class="ws-ai-summary-banner">✨ ' + esc(plan.summary) + '</div>' : ''),
          warnHtml,
          '<div class="ws-ai-section">',
            '<div class="ws-ai-section-title">1. 客户信息确认（仅在本地自动填表使用）</div>',
            '<div class="ws-ai-rec-grid">',
              '<div class="ws-ai-field"><label>投被保人关系</label><select id="wsAiCustRelation">' +
                '<option value="self"' + (c.relation === 'self' ? ' selected' : '') + '>本人（投保人=被保人）</option>' +
                '<option value="child"' + (c.relation === 'child' ? ' selected' : '') + '>为子女投保</option>' +
                '<option value="spouse"' + (c.relation === 'spouse' ? ' selected' : '') + '>为配偶投保</option>' +
                '<option value="parent"' + (c.relation === 'parent' ? ' selected' : '') + '>为父母投保</option>' +
              '</select></div>',
              '<div class="ws-ai-field"><label>投保人姓名</label><input id="wsAiAppName" type="text" value="' + esc(c.applicant.name) + '" /></div>',
              '<div class="ws-ai-field"><label>投保人性别</label><select id="wsAiAppGender"><option value="M"' + (c.applicant.gender === 'M' ? ' selected' : '') + '>男</option><option value="F"' + (c.applicant.gender === 'F' ? ' selected' : '') + '>女</option></select></div>',
              '<div class="ws-ai-field"><label>投保人年龄</label><input id="wsAiAppAge" type="number" min="18" max="100" value="' + Number(c.applicant.age || 35) + '" /></div>',
              '<div class="ws-ai-field"><label>投保人职业（成人默认 AA1）</label><select id="wsAiAppOcc">' +
                '<option value="adult_office"' + (c.applicant.occupationType === 'adult_office' || !c.applicant.occupationType ? ' selected' : '') + '>成年默认内勤 (AA1)</option>' +
                '<option value="retired"' + (c.applicant.occupationType === 'retired' ? ' selected' : '') + '>退休人员 (RE4)</option>' +
                '<option value="student"' + (c.applicant.occupationType === 'student' ? ' selected' : '') + '>在校学生 (NA1)</option>' +
              '</select></div>',
              '<div class="ws-ai-field"><label>年总预算（元）</label><input id="wsAiBudget" type="number" min="0" step="1000" value="' + Number(c.annualBudget || 0) + '" /></div>',
              '<div class="ws-ai-field"><label>被保人社保</label><select id="wsAiSocial"><option value="1"' + (c.insured.hasSocialSecurity !== false ? ' selected' : '') + '>有社保</option><option value="0"' + (c.insured.hasSocialSecurity === false ? ' selected' : '') + '>无社保</option></select></div>',
            '</div>',
            '<div id="wsAiInsuredRow" class="ws-ai-rec-grid" style="margin-top:8px;' + (c.relation === 'self' ? 'display:none;' : '') + '">',
              '<div class="ws-ai-field"><label>被保人姓名</label><input id="wsAiInsName" type="text" value="' + esc(c.insured.name) + '" /></div>',
              '<div class="ws-ai-field"><label>被保人性别</label><select id="wsAiInsGender"><option value="M"' + (c.insured.gender === 'M' ? ' selected' : '') + '>男</option><option value="F"' + (c.insured.gender === 'F' ? ' selected' : '') + '>女</option></select></div>',
              '<div class="ws-ai-field"><label>被保人年龄</label><input id="wsAiInsAge" type="number" min="0" max="105" value="' + Number(c.insured.age || 0) + '" /></div>',
              '<div class="ws-ai-field"><label>被保人职业（智能识别）</label><select id="wsAiInsOcc">' +
                '<option value="adult_office"' + (c.insured.occupationType === 'adult_office' ? ' selected' : '') + '>成年内勤 (AA1)</option>' +
                '<option value="child"' + (c.insured.occupationType === 'child' ? ' selected' : '') + '>学龄前儿童 (RE3)</option>' +
                '<option value="student"' + (c.insured.occupationType === 'student' ? ' selected' : '') + '>学生 (NA1)</option>' +
                '<option value="retired"' + (c.insured.occupationType === 'retired' ? ' selected' : '') + '>退休人员 (RE4)</option>' +
              '</select></div>',
            '</div>',
          '</div>',
          '<div class="ws-ai-section">',
            '<div class="ws-ai-section-head"><span class="ws-ai-section-title">2. 匹配产品与额度调整</span><button type="button" id="wsAiAddItemBtn" class="ws-ai-btn-ghost">+ 添加一款产品</button></div>',
            '<div id="wsAiEditorItems" class="ws-ai-items-list"></div>',
          '</div>',
        '</div>',
        '<div id="wsAiDirectStatusBar" class="ws-ai-direct-status" style="display:none;"></div>',
        '<div class="ws-ai-modal-foot">',
          '<button type="button" id="wsAiBackBtn" class="ws-ai-btn-ghost">返回修改描述</button>',
          '<div class="ws-ai-foot-right">',
            '<button type="button" id="wsAiSaveDraftBtn" class="ws-ai-btn-ghost">保存草稿</button>',
            '<button type="button" id="wsAiStepAutofillBtn" class="ws-ai-btn-ghost">分步填表</button>',
            '<button type="button" id="wsAiConfirmStartBtn" class="ws-ai-btn-primary">✨ 确认并直接生成建议书</button>',
          '</div>',
        '</div>'
      ].join('');

      modal.querySelector('#wsAiModalCloseBtn').onclick = closePlanEditor;
      modal.querySelector('#wsAiBackBtn').onclick = closePlanEditor;
      overlay.onclick = function (e) {
        if (e.target === overlay) closePlanEditor();
      };

      var relSel = modal.querySelector('#wsAiCustRelation');
      var insRow = modal.querySelector('#wsAiInsuredRow');
      var appOccSel = modal.querySelector('#wsAiAppOcc');
      var insOccSel = modal.querySelector('#wsAiInsOcc');
      relSel.onchange = function () {
        c.relation = relSel.value;
        c.relationCode = c.relation === 'child' ? '25' : c.relation === 'spouse' ? '21' : c.relation === 'parent' ? '23' : '20';
        insRow.style.display = c.relation === 'self' ? 'none' : '';
      };
      modal.querySelector('#wsAiAppName').oninput = function (e) { c.applicant.name = e.target.value; };
      modal.querySelector('#wsAiAppGender').onchange = function (e) { c.applicant.gender = e.target.value; };
      modal.querySelector('#wsAiAppAge').oninput = function (e) {
        c.applicant.age = Number(e.target.value || 30);
        var autoAppOcc = resolveOccLocal(c.applicant.age, '', '');
        c.applicant.occupationType = autoAppOcc.type;
        c.applicant.occupationCode = autoAppOcc.code;
        c.applicant.occupationName = autoAppOcc.name;
        if (appOccSel) appOccSel.value = autoAppOcc.type;
      };
      if (appOccSel) {
        appOccSel.onchange = function (e) {
          var occ = resolveOccLocal(c.applicant.age, '', e.target.value);
          c.applicant.occupationType = occ.type;
          c.applicant.occupationCode = occ.code;
          c.applicant.occupationName = occ.name;
        };
      }
      modal.querySelector('#wsAiBudget').oninput = function (e) { c.annualBudget = Number(e.target.value || 0); syncPlanSummaryHeader(); };
      modal.querySelector('#wsAiSocial').onchange = function (e) { c.insured.hasSocialSecurity = e.target.value === '1'; };
      modal.querySelector('#wsAiInsName').oninput = function (e) { c.insured.name = e.target.value; };
      modal.querySelector('#wsAiInsGender').onchange = function (e) { c.insured.gender = e.target.value; };
      modal.querySelector('#wsAiInsAge').oninput = function (e) {
        c.insured.age = Number(e.target.value || 0);
        var autoInsOcc = resolveOccLocal(c.insured.age, '', '');
        c.insured.occupationType = autoInsOcc.type;
        c.insured.occupationCode = autoInsOcc.code;
        c.insured.occupationName = autoInsOcc.name;
        if (insOccSel) insOccSel.value = autoInsOcc.type;
      };
      if (insOccSel) {
        insOccSel.onchange = function (e) {
          var occ = resolveOccLocal(c.insured.age, '', e.target.value);
          c.insured.occupationType = occ.type;
          c.insured.occupationCode = occ.code;
          c.insured.occupationName = occ.name;
        };
      }

      modal.querySelector('#wsAiAddItemBtn').onclick = function () {
        var firstProd = catalog.list[0];
        plan.items.push({
          uid: 'item_add_' + Date.now(),
          enabled: true,
          status: 'pending',
          productId: firstProd ? firstProd.id : '',
          productCode: firstProd ? (firstProd.productCode || '') : '',
          productName: firstProd ? firstProd.name : '',
          category: firstProd ? firstProd.category : 'medical',
          matchKeywords: firstProd && firstProd.matchKeywords ? firstProd.matchKeywords.slice() : [],
          planTier: firstProd && firstProd.planTiers && firstProd.planTiers[0] ? firstProd.planTiers[0] : '',
          amountMode: firstProd ? firstProd.amountMode : 'coverage',
          amountValue: firstProd ? Number(firstProd.defaultAmount || 500000) : 500000,
          estimatedAnnualPremium: firstProd && firstProd.amountMode === 'premium' ? Number(firstProd.defaultAmount || 0) : 3000,
          paymentPeriod: firstProd ? (firstProd.defaultPaymentPeriod || '20年') : '20年',
          coveragePeriod: '终身',
          payoutAge: null,
          riders: [],
          reason: '顾问手动追加配置',
          matchedRuleName: '手动添加'
        });
        renderItemsList();
      };

      modal.querySelector('#wsAiSaveDraftBtn').onclick = function () {
        var client = getAiClient();
        if (client && typeof client.pushPlanHistory === 'function') {
          client.pushPlanHistory(plan);
          toast('已保存到最近方案历史', 'success');
        }
      };

      function buildAutofillPayload() {
        if (c.relation === 'self') {
          c.insured.name = c.applicant.name;
          c.insured.gender = c.applicant.gender;
          c.insured.age = c.applicant.age;
          c.insured.occupationType = c.applicant.occupationType;
          c.insured.occupationCode = c.applicant.occupationCode;
          c.insured.occupationName = c.applicant.occupationName;
        }
        var selectedItems = plan.items.filter(function (x) { return x.enabled && String(x.productName || x.productCode || '').trim(); });
        if (selectedItems.length === 0) {
          toast('请至少勾选并填写 1 款有效产品', 'error');
          return null;
        }
        return {
          id: plan.id,
          rawInput: plan.rawInput,
          summary: plan.summary,
          customer: plan.customer,
          items: selectedItems.map(function (it, idx) {
            return Object.assign({}, it, { status: idx === 0 ? 'active' : 'pending' });
          }),
          activeIndex: 0
        };
      }

      function runFallbackStepAutofill(autofillPayload) {
        var client = getAiClient();
        if (client) {
          client.pushPlanHistory(plan);
          client.saveAutofillPlan(autofillPayload);
        } else {
          try {
            localStorage.setItem('ws_ai_autofill_plan_v1', JSON.stringify(Object.assign({ type: 'ws_ai_autofill_plan_v1', createdAt: Date.now() }, autofillPayload)));
          } catch (e) {}
        }
        try {
          if (typeof localStorage !== 'undefined' && localStorage) {
            localStorage.removeItem('directData');
            localStorage.removeItem('ws_poi_quick_proposal');
          }
        } catch (e2) {}
        closePlanEditor();
        toast('已生成 AI 自动配单任务，正在进入计划书流程...', 'success');
        if (typeof window !== 'undefined' && window.location) {
          window.location.href = resolveCreateUrl();
        }
      }

      var stepAutofillBtn = modal.querySelector('#wsAiStepAutofillBtn');
      if (stepAutofillBtn) {
        stepAutofillBtn.onclick = function () {
          var payload = buildAutofillPayload();
          if (payload) runFallbackStepAutofill(payload);
        };
      }

      modal.querySelector('#wsAiConfirmStartBtn').onclick = function () {
        var payload = buildAutofillPayload();
        if (!payload) return;

        var dp = getDirectProposalApi();
        if (!dp || typeof dp.generateProposalDirectly !== 'function') {
          runFallbackStepAutofill(payload);
          return;
        }

        var btn = modal.querySelector('#wsAiConfirmStartBtn');
        var statusBar = modal.querySelector('#wsAiDirectStatusBar');
        btn.disabled = true;
        btn.textContent = '正在生成建议书...';
        if (statusBar) {
          statusBar.style.display = 'block';
          statusBar.textContent = '⚡ 正在连接 AIA 接口直连生成建议书...';
        }

        var client = getAiClient();
        if (client) client.pushPlanHistory(plan);

        dp.generateProposalDirectly(payload, {
          onProgress: function (step, msg) {
            if (statusBar) {
              statusBar.textContent = '⚡ [' + step + '/4] ' + msg;
            }
          }
        }).then(function (res) {
          closePlanEditor();
          toast('建议书已直接生成，正在打开计划书页面...', 'success');
          if (typeof window !== 'undefined' && window.location && res && res.redirectUrl) {
            window.location.href = res.redirectUrl;
          }
        }).catch(function (err) {
          btn.disabled = false;
          btn.textContent = '✨ 确认并直接生成建议书';
          var errMsg = (err && err.message) || '直连生成未完成';
          if (statusBar) {
            statusBar.innerHTML = '⚠️ ' + esc(errMsg) + '，可点击左侧「分步填表」自动接力完成。';
          }
          toast(errMsg, 'info');
        });
      };

      renderItemsList();
    }

    renderModalBody();
  }

  function handleAnalyzeClick() {
    if (uiState.analyzing) return;
    if (uiState.recording) stopVoiceRecording(false);

    var ta = typeof document !== 'undefined' ? document.getElementById('wsAiHomeInput') : null;
    var text = ta ? String(ta.value || '').trim() : String(uiState.inputText || '').trim();
    uiState.inputText = text;
    if (!text) {
      toast('请先语音或文字输入客户情况（如年龄、预算、保障需求）', 'info');
      if (ta && typeof ta.focus === 'function') ta.focus();
      return;
    }

    if (uiState.config && uiState.config.allowed === false) {
      toast(uiState.config.denyReason || '当前账号暂无 AI 配单权限，请先开通会员', 'info');
      var ac = getAccountCenter();
      if (ac && typeof ac.open === 'function') ac.open('subscription');
      return;
    }

    var client = getAiClient();
    if (!client) {
      toast('AI 客户端尚未就绪，请刷新重试', 'error');
      return;
    }

    uiState.analyzing = true;
    syncAnalyzeButtonUi();

    client.analyzeCustomerText(text).then(function (resp) {
      uiState.analyzing = false;
      syncAnalyzeButtonUi();
      if (resp.quota && uiState.config) {
        uiState.config.remainingToday = resp.quota.remainingToday;
        uiState.config.usedToday = resp.quota.usedToday;
        updateHomeQuotaBadge();
      }
      var editablePlan = buildEditablePlanFromAnalysis(resp.result, text);
      openPlanEditor(editablePlan);
    }).catch(function (err) {
      uiState.analyzing = false;
      syncAnalyzeButtonUi();
      if (err && err.status === 403) {
        toast(err.message || '请开通会员后使用', 'info');
        var ac = getAccountCenter();
        if (ac && typeof ac.open === 'function') ac.open('subscription');
        return;
      }
      toast((err && err.message) || 'AI 分析失败，请稍后重试', 'error');
    });
  }

  function syncAnalyzeButtonUi() {
    if (typeof document === 'undefined') return;
    var btn = document.getElementById('wsAiAnalyzeBtn');
    if (!btn) return;
    btn.disabled = Boolean(uiState.analyzing);
    btn.textContent = uiState.analyzing ? 'AI 正在匹配方案...' : '✨ AI 智能分析匹配';
  }

  function updateHomeQuotaBadge() {
    if (typeof document === 'undefined') return;
    var badge = document.getElementById('wsAiQuotaBadge');
    if (!badge) return;
    var cfg = uiState.config;
    if (!cfg) {
      badge.textContent = '已开启隐私脱敏';
      return;
    }
    if (!cfg.allowed) {
      badge.textContent = '需会员权益解锁';
      return;
    }
    badge.textContent = '今日剩余 ' + Number(cfg.remainingToday || 0) + ' / ' + Number(cfg.dailyLimit || 30) + ' 次';
  }

  function openHistoryPopover() {
    var client = getAiClient();
    var list = client && typeof client.readPlanHistory === 'function' ? client.readPlanHistory() : [];
    if (!list.length) {
      toast('暂无历史 AI 方案草稿', 'info');
      return;
    }
    openPlanEditor(JSON.parse(JSON.stringify(list[0])));
  }

  function ensureHomeCard() {
    if (typeof document === 'undefined' || uiState.page !== 'home') return false;
    var cont = document.querySelector('.landing_page .landing_page_cont');
    var list = cont ? cont.querySelector('ul.cle') : null;
    if (!cont || !list) return false;
    if (document.getElementById(HOME_CARD_ID)) return true;

    var card = document.createElement('section');
    card.id = HOME_CARD_ID;
    card.className = 'ws-ai-home-card';

    var sampleChips = SAMPLES.map(function (s, idx) {
      return '<button type="button" class="ws-ai-sample-chip" data-sample-idx="' + idx + '">' + esc(s.label) + '</button>';
    }).join('');

    card.innerHTML = [
      '<div class="ws-ai-card-head">',
        '<div class="ws-ai-card-title-wrap">',
          '<span class="ws-ai-spark">AI</span>',
          '<div>',
            '<h3>AI 智能配单识别</h3>',
            '<p>语音或输入客户年龄、预算与需求，自动匹配产品与额度并填入后续计划书</p>',
          '</div>',
        '</div>',
        '<div class="ws-ai-card-badges">',
          '<span class="ws-ai-privacy-pill" title="姓名与电话仅留本地填表，不上传云端">🔒 隐私脱敏</span>',
          '<span id="wsAiQuotaBadge" class="ws-ai-quota-pill">已开启隐私脱敏</span>',
          '<button type="button" id="wsAiHistoryBtn" class="ws-ai-history-btn">最近方案</button>',
        '</div>',
      '</div>',
      '<div class="ws-ai-input-wrap">',
        '<textarea id="wsAiHomeInput" rows="2" placeholder="例如：王先生38岁，有社保，年预算4万，想配中高端医疗和退休养老金；或点击右侧语音输入...">' + esc(uiState.inputText) + '</textarea>',
      '</div>',
      '<div class="ws-ai-card-foot">',
        '<div class="ws-ai-samples">' + sampleChips + '<span id="wsAiVoiceStatus" class="ws-ai-voice-status" style="display:none;"></span></div>',
        '<div class="ws-ai-actions">',
          '<button type="button" id="wsAiVoiceBtn" class="ws-ai-voice-btn">🎤 语音输入</button>',
          '<button type="button" id="wsAiAnalyzeBtn" class="ws-ai-analyze-btn">✨ AI 智能分析匹配</button>',
        '</div>',
      '</div>'
    ].join('');

    cont.insertBefore(card, list);

    var ta = card.querySelector('#wsAiHomeInput');
    ta.addEventListener('input', function () {
      uiState.inputText = ta.value;
    });
    ta.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        handleAnalyzeClick();
      }
    });

    card.querySelectorAll('.ws-ai-sample-chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-sample-idx'));
        var sample = SAMPLES[idx];
        if (!sample) return;
        uiState.inputText = sample.text;
        ta.value = sample.text;
        ta.focus();
      });
    });

    card.querySelector('#wsAiVoiceBtn').addEventListener('click', startVoiceInput);
    card.querySelector('#wsAiAnalyzeBtn').addEventListener('click', handleAnalyzeClick);
    card.querySelector('#wsAiHistoryBtn').addEventListener('click', openHistoryPopover);

    updateHomeQuotaBadge();
    return true;
  }

  function observeDom() {
    if (typeof MutationObserver !== 'function' || typeof document === 'undefined') return;
    var target = document.querySelector('.landing_page') || document.body;
    if (!target) return;
    if (uiState.observer) {
      uiState.observer.disconnect();
      uiState.observer = null;
    }
    uiState.observer = new MutationObserver(function () {
      if (uiState.page === 'home') ensureHomeCard();
    });
    uiState.observer.observe(target, { childList: true, subtree: true });
  }

  function init(page, settings) {
    uiState.page = page || '';
    uiState.settings = settings || {};
    if (uiState.page !== 'home') {
      destroy();
      return;
    }
    ensureHomeCard();
    observeDom();

    var client = getAiClient();
    if (client && typeof client.fetchAiConfig === 'function') {
      client.fetchAiConfig(false).then(function (cfg) {
        uiState.config = cfg;
        updateHomeQuotaBadge();
      }).catch(function () {});
    }
    var dp = getDirectProposalApi();
    if (dp && typeof dp.scanAndCacheCatalog === 'function') {
      dp.scanAndCacheCatalog({ force: false }).catch(function () {});
    }
  }

  function destroy() {
    stopVoiceRecording(true);
    closePlanEditor();
    if (uiState.observer) {
      uiState.observer.disconnect();
      uiState.observer = null;
    }
    if (typeof document !== 'undefined') {
      var card = document.getElementById(HOME_CARD_ID);
      if (card && card.parentNode) card.parentNode.removeChild(card);
    }
  }

  var api = {
    init: init,
    destroy: destroy,
    openPlanEditor: openPlanEditor,
    closePlanEditor: closePlanEditor,
    _buildEditablePlanFromAnalysis: buildEditablePlanFromAnalysis,
    _ensureHomeCard: ensureHomeCard
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.AiAdvisor = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
