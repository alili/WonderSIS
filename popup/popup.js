(function () {
  'use strict';

  const DEFAULT_SETTINGS = {
    enabled: true,
    modernTheme: true,
    loginEnhance: true,
    creationEnhance: true,
    tableAnalytics: true,
    injectTableIrrCols: true
  };

  const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);
  const STORAGE_KEY = 'ws_settings';
  const NEWSIS_LOGIN_URL = 'https://m.aia.com.cn/NewSIS/SIS/web/login/login.html';

  function getEl(id) {
    return document.getElementById(id);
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
    detectActiveTab();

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
