(function () {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    modernTheme: true,
    loginEnhance: true,
    autoRelogin: true,
    creationEnhance: true,
    tableAnalytics: true,
    injectTableIrrCols: true,
    assetCache: true
  };

  const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);
  const STORAGE_KEY = 'ws_settings';
  const CREDS_STORAGE_KEY = 'ws_login_credentials_v1';
  const VAULT_KEY_STORAGE_KEY = 'ws_login_vault_key_v1';
  const RUNTIME_STORAGE_KEY = 'ws_login_runtime_v1';
  const NEWSIS_LOGIN_URL = 'https://m.aia.com.cn/NewSIS/SIS/web/login/login.html';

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

  function renderCacheStats(stats) {
    const safe = stats || {};
    const largeJsEl = getEl('statLargeJsCount');
    const hitsEl = getEl('statCacheHits');
    const savedEl = getEl('statBytesSaved');
    const topListEl = getEl('cacheTopList');

    if (largeJsEl) largeJsEl.textContent = String(Number(safe.largeJsCount) || 0);
    if (hitsEl) hitsEl.textContent = String(Number(safe.cacheHits) || 0);
    if (savedEl) savedEl.textContent = formatBytes(Number(safe.bytesSaved) || 0);

    if (!topListEl) return;
    while (topListEl.firstChild) {
      topListEl.removeChild(topListEl.firstChild);
    }

    const files = Array.isArray(safe.topLargeJs) ? safe.topLargeJs.slice(0, 3) : [];
    if (!files.length) {
      const empty = document.createElement('div');
      empty.className = 'cache-empty';
      empty.textContent = '访问 NewSIS 页面后自动缓存大 JS';
      topListEl.appendChild(empty);
      return;
    }

    files.forEach(function (item) {
      const row = document.createElement('div');
      row.className = 'cache-file-row';

      const name = document.createElement('span');
      name.className = 'cache-file-name';
      name.textContent = item.name || 'script.js';
      name.title = item.url || item.name || '';

      const meta = document.createElement('span');
      meta.className = 'cache-file-meta';
      const sizeText = formatBytes(item.size || 0);
      const hits = Number(item.hits) || 0;
      meta.textContent = hits > 0 ? sizeText + ' · ' + hits + '次' : sizeText;

      row.appendChild(name);
      row.appendChild(meta);
      topListEl.appendChild(row);
    });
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
