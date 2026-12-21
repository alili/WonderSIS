(function () {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    modernTheme: true,
    loginEnhance: true,
    autoRelogin: true,
    creationEnhance: true,
    policyReview: true,
    tableAnalytics: true,
    injectTableIrrCols: true,
    assetCache: true,
    aiAdvisor: false
  };

  const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);
  const STORAGE_KEY = 'ws_settings';
  const CREDS_STORAGE_KEY = 'ws_login_credentials_v1';
  const VAULT_KEY_STORAGE_KEY = 'ws_login_vault_key_v1';
  const RUNTIME_STORAGE_KEY = 'ws_login_runtime_v1';
  const NEWSIS_LOGIN_URL = 'https://m.aia.com.cn/NewSIS/SIS/web/login/login.html';
  const ACCOUNT_SESSION_KEY = 'ws_account_session_v1';

  function renderAccountSummary(sess) {
    const codeEl = getEl('popupAgentCode');
    const badgeEl = getEl('popupTierBadge');
    const metaEl = getEl('popupAccountMeta');
    if (!codeEl || !badgeEl || !metaEl) return;

    const snap = sess && sess.snapshot;
    if (!snap || !snap.user) {
      codeEl.textContent = '未登录/未同步';
      badgeEl.textContent = '待连接';
      metaEl.textContent = '打开 AIA NewSIS 或保单检视自动建档';
      return;
    }

    codeEl.textContent = snap.user.agentCode || sess.agentCode || '已登录';
    const ent = snap.entitlements || {};
    if (ent.subscriptionTier === 'pro') {
      badgeEl.textContent = '进阶订阅';
    } else if (ent.subscriptionTier === 'basic') {
      badgeEl.textContent = '基础订阅';
    } else if (ent.trialActive) {
      badgeEl.textContent = '试用剩 ' + ent.trialDaysLeft + ' 天';
    } else {
      badgeEl.textContent = '试用已到期';
    }

    const pts = Number(snap.user.pointsBalance || 0).toLocaleString();
    const poiTotal = snap.poiQuota && typeof snap.poiQuota.total === 'number' ? snap.poiQuota.total : 0;
    metaEl.textContent = '积分：' + pts + ' · 保单检视余次：' + poiTotal + ' 次';
  }

  function loadAccountSummary() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try {
        chrome.storage.local.get(ACCOUNT_SESSION_KEY, function (res) {
          if (chrome.runtime && chrome.runtime.lastError) {
            renderAccountSummary(null);
            return;
          }
          renderAccountSummary(res ? res[ACCOUNT_SESSION_KEY] : null);
        });
        return;
      } catch (e) {
        // fallback
      }
    }
    renderAccountSummary(null);
  }

  function getEl(id) {
    return document.getElementById(id);
  }

  function maskUsername(username) {
    const raw = String(username || '').trim();
    if (!raw) return '';
    if (raw.length <= 2) return raw.charAt(0) + '*';
    if (raw.length <= 6) return raw.charAt(0) + '***' + raw.slice(-1);
    return raw.slice(0, 3) + '***' + raw.slice(-3);
  }

  function renderSavedCredsStatus(record) {
    const textEl = getEl('savedCredsText');
    const clearBtn = getEl('clearSavedCredsBtn');
    if (!textEl || !clearBtn) return;

    const hasUser = Boolean(record && record.username);
    const hasCipher = Boolean(record && record.passwordCipher && record.passwordCipher.data);

    if (hasUser && hasCipher) {
      textEl.textContent = '已保存凭据：' + maskUsername(record.username) + '（本地加密）';
      clearBtn.disabled = false;
    } else if (hasUser) {
      textEl.textContent = '已保存账号：' + maskUsername(record.username) + '（未存密码）';
      clearBtn.disabled = false;
    } else {
      textEl.textContent = '尚未保存登录凭据';
      clearBtn.disabled = true;
    }
  }

  function loadSavedCredsStatus() {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try {
        chrome.storage.local.get(CREDS_STORAGE_KEY, function (res) {
          if (chrome.runtime && chrome.runtime.lastError) {
            renderSavedCredsStatus(null);
            return;
          }
          renderSavedCredsStatus(res ? res[CREDS_STORAGE_KEY] : null);
        });
        return;
      } catch (e) {
        // fallback below
      }
    }
    renderSavedCredsStatus(null);
  }

  function formatBytes(bytes) {
    const val = Number(bytes);
    if (!Number.isFinite(val) || val <= 0) return '0 KB';
    if (val < 1024) return Math.round(val) + ' B';
    const kb = val / 1024;
    if (kb < 100) return kb.toFixed(1).replace(/\.0$/, '') + ' KB';
    if (kb < 1024) return Math.round(kb) + ' KB';
    const mb = kb / 1024;
    return mb.toFixed(2).replace(/0$/, '').replace(/\.0$/, '') + ' MB';
  }

  function applyVersionPill() {
    const pill = getEl('versionPill');
    if (!pill) return;
    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
      try {
        const manifest = chrome.runtime.getManifest();
        if (manifest && manifest.version) {
          pill.textContent = 'v' + manifest.version;
        }
      } catch (e) {
        // Keep static fallback text
      }
    }
  }

  function applyFormState(settings) {
    SETTING_KEYS.forEach(function (key) {
      const el = getEl('opt-' + key);
      if (el) {
        el.checked = Boolean(settings[key]);
      }
    });
    const subCard = getEl('subOptionsCard');
    if (subCard) {
      subCard.classList.toggle('disabled', !settings.enabled);
    }
    const autoReloginRow = getEl('autoReloginRow');
    if (autoReloginRow) {
      autoReloginRow.classList.toggle('disabled', !settings.enabled || !settings.loginEnhance);
    }
    const cacheCard = getEl('cacheStatsCard');
    if (cacheCard) {
      cacheCard.classList.toggle('disabled', !settings.enabled || !settings.assetCache);
    }
  }

  const cacheViewState = {
    stats: null,
    expanded: false,
    filterType: 'all',
    query: ''
  };

  function getTypeBadgeInfo(type) {
    if (type === 'js') return { label: 'JS', cls: 'type-js' };
    if (type === 'image') return { label: 'PNG', cls: 'type-image' };
    if (type === 'css') return { label: 'CSS', cls: 'type-css' };
    if (type === 'font') return { label: '字体', cls: 'type-font' };
    return { label: '其他', cls: '' };
  }

  function formatCacheFileMeta(item) {
    const sizeVal = Number(item && item.size) || 0;
    const hits = Number(item && item.hits) || 0;
    if (sizeVal > 0) {
      const sizeText = formatBytes(sizeVal);
      return hits > 0 ? sizeText + ' · ' + hits + '次' : sizeText;
    }
    return hits > 0 ? hits + '次' : '已缓存';
  }

  function renderCacheAllList() {
    const panel = getEl('cacheAllPanel');
    const listEl = getEl('cacheAllList');
    const toggleBtn = getEl('toggleCacheListBtn');
    const safe = cacheViewState.stats || {};
    const allFiles = Array.isArray(safe.cachedFiles) ? safe.cachedFiles : [];

    if (toggleBtn) {
      if (!allFiles.length) {
        toggleBtn.disabled = true;
        toggleBtn.textContent = '查看名单';
        cacheViewState.expanded = false;
      } else {
        toggleBtn.disabled = false;
        toggleBtn.textContent = cacheViewState.expanded ? '收起名单' : '查看名单 (' + allFiles.length + ')';
      }
    }

    if (!panel || !listEl) return;
    panel.hidden = !cacheViewState.expanded || !allFiles.length;
    if (panel.hidden) return;

    while (listEl.firstChild) {
      listEl.removeChild(listEl.firstChild);
    }

    const filterType = cacheViewState.filterType || 'all';
    const q = String(cacheViewState.query || '').trim().toLowerCase();
    const filtered = allFiles.filter(function (item) {
      if (!item) return false;
      const t = item.type || 'other';
      if (filterType === 'js' && t !== 'js') return false;
      if (filterType === 'image' && t !== 'image') return false;
      if (filterType === 'other' && t !== 'css' && t !== 'font' && t !== 'other') return false;
      if (!q) return true;
      const hay = ((item.name || '') + ' ' + (item.url || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'cache-empty';
      empty.textContent = '当前筛选条件下无匹配文件';
      listEl.appendChild(empty);
      return;
    }

    filtered.forEach(function (item) {
      const row = document.createElement('div');
      row.className = 'cache-file-row';

      const badgeInfo = getTypeBadgeInfo(item.type);
      const badge = document.createElement('span');
      badge.className = 'cache-type-badge' + (badgeInfo.cls ? ' ' + badgeInfo.cls : '');
      badge.textContent = badgeInfo.label;

      const name = document.createElement('span');
      name.className = 'cache-file-name';
      name.textContent = item.name || 'asset';
      name.title = item.url || item.name || '';

      const meta = document.createElement('span');
      meta.className = 'cache-file-meta';
      meta.textContent = formatCacheFileMeta(item);

      row.appendChild(badge);
      row.appendChild(name);
      row.appendChild(meta);
      listEl.appendChild(row);
    });
  }

  function renderCacheStats(stats) {
    const safe = stats || {};
    cacheViewState.stats = safe;
    const largeJsEl = getEl('statLargeJsCount');
    const hitsEl = getEl('statCacheHits');
    const savedEl = getEl('statBytesSaved');
    const topListEl = getEl('cacheTopList');

    if (largeJsEl) largeJsEl.textContent = String(Number(safe.largeJsCount) || 0);
    if (hitsEl) hitsEl.textContent = String(Number(safe.cacheHits) || 0);
    if (savedEl) savedEl.textContent = formatBytes(Number(safe.bytesSaved) || 0);

    if (topListEl) {
      while (topListEl.firstChild) {
        topListEl.removeChild(topListEl.firstChild);
      }

      const topSource = Array.isArray(safe.topLargeJs) && safe.topLargeJs.length
        ? safe.topLargeJs
        : (Array.isArray(safe.cachedFiles) ? safe.cachedFiles : []);
      const files = topSource.slice(0, 3);
      if (!files.length) {
        const empty = document.createElement('div');
        empty.className = 'cache-empty';
        empty.textContent = '访问 NewSIS 页面后自动缓存静态资源';
        topListEl.appendChild(empty);
      } else {
        files.forEach(function (item) {
          const row = document.createElement('div');
          row.className = 'cache-file-row';

          const name = document.createElement('span');
          name.className = 'cache-file-name';
          name.textContent = item.name || 'script.js';
          name.title = item.url || item.name || '';

          const meta = document.createElement('span');
          meta.className = 'cache-file-meta';
          meta.textContent = formatCacheFileMeta(item);

          row.appendChild(name);
          row.appendChild(meta);
          topListEl.appendChild(row);
        });
      }
    }

    renderCacheAllList();
  }

  function loadCacheStats() {
    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
      try {
        chrome.runtime.sendMessage({ type: 'WS_GET_CACHE_STATS' }, function (res) {
          if (chrome.runtime.lastError || !res || !res.ok) {
            renderCacheStats(null);
            return;
          }
          renderCacheStats(res.stats);
        });
        return;
      } catch (e) {
        // Fallback below
      }
    }
    renderCacheStats(null);
  }

  function readSettings(callback) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(STORAGE_KEY, function (result) {
        const merged = Object.assign({}, DEFAULT_SETTINGS, (result && result[STORAGE_KEY]) || {});
        callback(merged);
      });
    } else {
      callback(Object.assign({}, DEFAULT_SETTINGS));
    }
  }

  function writeSettings(settings) {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      const payload = {};
      payload[STORAGE_KEY] = settings;
      chrome.storage.local.set(payload);
    }
  }

  function detectActiveTab() {
    const banner = getEl('tabStatusBanner');
    const text = getEl('tabStatusText');
    if (!banner || !text) return;

    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        const activeTab = tabs && tabs[0];
        const url = (activeTab && activeTab.url) || '';
        const isNewSis = /^https?:\/\/m\.aia\.com\.cn\/NewSIS\//i.test(url);
        if (isNewSis) {
          banner.classList.remove('status-idle');
          banner.classList.add('status-active');
          text.textContent = '已连接到当前友邦 NewSIS 页面';
        } else {
          banner.classList.remove('status-active');
          banner.classList.add('status-idle');
          text.textContent = '当前标签页非 AIA NewSIS 站点';
        }
      });
    } else {
      text.textContent = '就绪（m.aia.com.cn/NewSIS/* 自动生效）';
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    applyVersionPill();
    detectActiveTab();
    loadCacheStats();
    loadSavedCredsStatus();
    loadAccountSummary();

    let currentSettings = Object.assign({}, DEFAULT_SETTINGS);
    readSettings(function (loaded) {
      currentSettings = loaded;
      applyFormState(currentSettings);
    });

    SETTING_KEYS.forEach(function (key) {
      const el = getEl('opt-' + key);
      if (!el) return;
      el.addEventListener('change', function () {
        currentSettings[key] = el.checked;
        applyFormState(currentSettings);
        writeSettings(currentSettings);
      });
    });

    const clearSavedCredsBtn = getEl('clearSavedCredsBtn');
    if (clearSavedCredsBtn) {
      clearSavedCredsBtn.addEventListener('click', function () {
        clearSavedCredsBtn.disabled = true;
        clearSavedCredsBtn.textContent = '清除中...';

        function finishClear() {
          renderSavedCredsStatus(null);
          clearSavedCredsBtn.textContent = '已清除';
          setTimeout(function () {
            clearSavedCredsBtn.textContent = '清除密码';
          }, 1400);
        }

        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local && typeof chrome.storage.local.remove === 'function') {
          try {
            chrome.storage.local.remove([CREDS_STORAGE_KEY, VAULT_KEY_STORAGE_KEY, RUNTIME_STORAGE_KEY], function () {
              if (chrome.runtime) {
                void chrome.runtime.lastError;
              }
              finishClear();
            });
            return;
          } catch (e) {
            // Fallback below
          }
        }
        finishClear();
      });
    }

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, areaName) {
        if (areaName === 'local' && changes && changes[CREDS_STORAGE_KEY]) {
          renderSavedCredsStatus(changes[CREDS_STORAGE_KEY].newValue || null);
        }
      });
    }

    const toggleCacheListBtn = getEl('toggleCacheListBtn');
    if (toggleCacheListBtn) {
      toggleCacheListBtn.addEventListener('click', function () {
        cacheViewState.expanded = !cacheViewState.expanded;
        renderCacheAllList();
      });
    }

    const cacheFilterTabs = getEl('cacheFilterTabs');
    if (cacheFilterTabs) {
      cacheFilterTabs.addEventListener('click', function (e) {
        const btn = e.target && e.target.closest ? e.target.closest('.cache-filter-tab') : null;
        if (!btn) return;
        const type = btn.getAttribute('data-type') || 'all';
        cacheViewState.filterType = type;
        cacheFilterTabs.querySelectorAll('.cache-filter-tab').forEach(function (tab) {
          tab.classList.toggle('active', tab === btn);
        });
        renderCacheAllList();
      });
    }

    const cacheSearchInput = getEl('cacheSearchInput');
    if (cacheSearchInput) {
      cacheSearchInput.addEventListener('input', function () {
        cacheViewState.query = cacheSearchInput.value || '';
        renderCacheAllList();
      });
    }

    const clearBtn = getEl('clearCacheBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        const originalText = '清空缓存';
        clearBtn.disabled = true;
        clearBtn.textContent = '清空中...';

        function finishReset(stats) {
          renderCacheStats(stats || null);
          clearBtn.textContent = '已清空';
          setTimeout(function () {
            clearBtn.textContent = originalText;
            clearBtn.disabled = false;
          }, 1600);
        }

        if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
          try {
            chrome.runtime.sendMessage({ type: 'WS_CLEAR_ASSET_CACHE' }, function (res) {
              void chrome.runtime.lastError;
              finishReset(res && res.stats);
            });
            return;
          } catch (e) {
            // Fallback below
          }
        }
        finishReset(null);
      });
    }

    const openBtn = getEl('openNewSisBtn');
    if (openBtn) {
      openBtn.addEventListener('click', function () {
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url: NEWSIS_LOGIN_URL });
        } else {
          window.open(NEWSIS_LOGIN_URL, '_blank');
        }
      });
    }

    const openPoiBtn = getEl('openPolicyReviewBtn');
    if (openPoiBtn) {
      openPoiBtn.addEventListener('click', function () {
        const poiUrl = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
          ? chrome.runtime.getURL('src/poi/index.html')
          : '../src/poi/index.html';
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url: poiUrl });
        } else {
          window.open(poiUrl, '_blank');
        }
      });
    }

    const openAccountBtn = getEl('openAccountCenterBtn');
    if (openAccountBtn) {
      openAccountBtn.addEventListener('click', function () {
        const accountUrl = (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getURL === 'function')
          ? chrome.runtime.getURL('src/account/index.html')
          : '../src/account/index.html';
        if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
          chrome.tabs.create({ url: accountUrl });
        } else {
          window.open(accountUrl, '_blank');
        }
      });
    }

    const resetBtn = getEl('resetSettingsBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        currentSettings = Object.assign({}, DEFAULT_SETTINGS);
        applyFormState(currentSettings);
        writeSettings(currentSettings);
      });
    }
  });
})();
