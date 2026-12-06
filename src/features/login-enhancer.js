(function (root) {
  'use strict';

  var Settings = root && root.WonderSIS && root.WonderSIS.Settings
    ? root.WonderSIS.Settings
    : null;

  var PREFS_KEY = 'ws_login_prefs';
  var initialized = false;

  function loadPrefs() {
    try {
      var raw = localStorage.getItem(PREFS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      // ignore
    }
    return { remember: true, company: '', username: '' };
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (e) {
      // ignore
    }
  }

  function init() {
    if (initialized || typeof document === 'undefined') return;
    var userInput = document.getElementById('userNumberId');
    var passInput = document.getElementById('userPasswordId');
    var compSelect = document.getElementById('userCompanyId');
    var loginBtn = document.querySelector('.login_btn');
    if (!userInput || !passInput || !compSelect) return;

    initialized = true;

    // Enable native browser password manager autofill
    userInput.setAttribute('autocomplete', 'username');
    userInput.setAttribute('name', 'username');
    passInput.setAttribute('autocomplete', 'current-password');
    passInput.setAttribute('name', 'password');

    var prefs = loadPrefs();
    if (prefs.remember) {
      if (prefs.company && compSelect.querySelector('option[value="' + prefs.company + '"]')) {
        compSelect.value = prefs.company;
        compSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (prefs.username && !userInput.value) {
        userInput.value = prefs.username;
        userInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    // Add remember checkbox cleanly after company selector parent <p>
    var compParent = compSelect.closest('p') || compSelect.parentElement;
    if (compParent && !document.getElementById('wsRememberLoginBox')) {
      var wrap = document.createElement('label');
      wrap.id = 'wsRememberLoginBox';
      wrap.className = 'ws-login-remember';

      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = 'wsRememberLoginCb';
      cb.checked = prefs.remember !== false;

      var span = document.createElement('span');
      span.textContent = '记住分公司与账号';

      wrap.appendChild(cb);
      wrap.appendChild(span);
      compParent.insertAdjacentElement('afterend', wrap);

      cb.addEventListener('change', function () {
        if (!cb.checked) {
          savePrefs({ remember: false, company: '', username: '' });
        } else {
          savePrefs({
            remember: true,
            company: compSelect.value || '',
            username: userInput.value || ''
          });
        }
      });
    }

    function persistCurrentPrefs() {
      var cb = document.getElementById('wsRememberLoginCb');
      var shouldRemember = cb ? cb.checked : true;
      if (shouldRemember) {
        savePrefs({
          remember: true,
          company: compSelect.value || '',
          username: userInput.value ? userInput.value.trim() : ''
        });
      }
    }

    compSelect.addEventListener('change', persistCurrentPrefs);
    if (loginBtn) {
      loginBtn.addEventListener('click', persistCurrentPrefs, true);
    }

    function handleEnter(e) {
      if (e.key === 'Enter' && loginBtn) {
        e.preventDefault();
        persistCurrentPrefs();
        loginBtn.click();
      }
    }

    userInput.addEventListener('keydown', handleEnter);
    passInput.addEventListener('keydown', handleEnter);
    compSelect.addEventListener('keydown', handleEnter);

    if (Settings && prefs.company && prefs.remember) {
      var selectedOpt = compSelect.options[compSelect.selectedIndex];
      if (selectedOpt && selectedOpt.value) {
        Settings.showToast('已自动选定分公司：' + selectedOpt.textContent.trim(), 'info');
      }
    }
  }

  var api = {
    init: init
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.LoginEnhancer = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
