(function (root) {
  'use strict';

  var Settings = root && root.WonderSIS && root.WonderSIS.Settings
    ? root.WonderSIS.Settings
    : null;

  var PREFS_KEY = 'ws_login_prefs';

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

  function makeSvgIcon(kind) {
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'ws-login-svg');

    var els = [];
    if (kind === 'user') {
      els = [
        ['path', { d: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2' }],
        ['circle', { cx: '12', cy: '7', r: '4' }]
      ];
    } else if (kind === 'lock') {
      els = [
        ['rect', { x: '3', y: '11', width: '18', height: '11', rx: '2', ry: '2' }],
        ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }]
      ];
    } else if (kind === 'building') {
      els = [
        ['path', { d: 'M3 21h18' }],
        ['path', { d: 'M5 21V7l8-4v18' }],
        ['path', { d: 'M19 21V11l-6-4' }],
        ['path', { d: 'M9 9h.01' }],
        ['path', { d: 'M9 13h.01' }],
        ['path', { d: 'M9 17h.01' }]
      ];
    } else if (kind === 'eye') {
      els = [
        ['path', { d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z' }],
        ['circle', { cx: '12', cy: '12', r: '3' }]
      ];
    } else if (kind === 'eye-off') {
      els = [
        ['path', { d: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94' }],
        ['path', { d: 'M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19' }],
        ['line', { x1: '1', y1: '1', x2: '23', y2: '23' }]
      ];
    }

    els.forEach(function (item) {
      var node = document.createElementNS(svgNS, item[0]);
      Object.keys(item[1]).forEach(function (attr) {
        node.setAttribute(attr, item[1][attr]);
      });
      svg.appendChild(node);
    });
    return svg;
  }

  function enhanceStitchLayout(userInput, passInput, compSelect) {
    var cont = document.querySelector('.login_cont');
    var container = document.querySelector('.login_container');
    var leftPanel = document.querySelector('.login_cont_left');
    var rightPanel = document.querySelector('.login_cont_right');

    // 1. Left editorial brand column enhancements
    if (leftPanel && !leftPanel.querySelector('.ws-login-brand-pill')) {
      var badgeWrap = document.createElement('div');
      badgeWrap.className = 'ws-login-brand-top';
      var pill = document.createElement('span');
      pill.className = 'ws-login-brand-pill';
      pill.textContent = 'AIA CHINA';
      badgeWrap.appendChild(pill);
      leftPanel.insertBefore(badgeWrap, leftPanel.firstChild);

      var midWrap = document.createElement('div');
      midWrap.className = 'ws-login-brand-mid';
      var origPs = Array.prototype.slice.call(leftPanel.querySelectorAll('p'));
      origPs.forEach(function (p) {
        midWrap.appendChild(p);
      });
      var bar = document.createElement('div');
      bar.className = 'ws-login-brand-bar';
      midWrap.appendChild(bar);
      leftPanel.appendChild(midWrap);

      var note = document.createElement('div');
      note.className = 'ws-login-brand-note';
      note.textContent = '以精算严谨与私人银行级体验，为高净值客户提供清晰、权威的保障规划。';
      leftPanel.appendChild(note);
    }

    // 2. Right form header, field labels, icons & password toggle
    if (rightPanel && !rightPanel.querySelector('.ws-login-form-header')) {
      var hdr = document.createElement('div');
      hdr.className = 'ws-login-form-header';
      var h3 = document.createElement('h3');
      h3.textContent = '账号登录';
      var sub = document.createElement('p');
      sub.textContent = '请输入您的顾问工号与密码以进入工作台';
      hdr.appendChild(h3);
      hdr.appendChild(sub);
      rightPanel.insertBefore(hdr, rightPanel.firstChild);

      // Hide non-credential rows (including AIA's 45px spacer & captcha row) and verification controls
      Array.prototype.slice.call(rightPanel.children).forEach(function (child) {
        if (child.tagName === 'P') {
          var hasMainControl = (userInput && child.contains(userInput)) ||
            (passInput && child.contains(passInput)) ||
            (compSelect && child.contains(compSelect));
          if (!hasMainControl) {
            child.classList.add('ws-hidden');
          }
        }
      });
      rightPanel.querySelectorAll('#verificationCode, #login_vercode, .login_vercode').forEach(function (el) {
        el.classList.add('ws-hidden');
        if (el.style) el.style.display = 'none';
      });

      var fields = [
        { el: userInput, label: '用户代码', icon: 'user', rightPad: false },
        { el: passInput, label: '登录密码', icon: 'lock', rightPad: true },
        { el: compSelect, label: '所属分公司', icon: 'building', rightPad: true }
      ];

      fields.forEach(function (f) {
        if (!f.el) return;
        var pWrap = f.el.closest('p');
        if (!pWrap || pWrap.classList.contains('ws-login-input-row')) return;

        pWrap.classList.add('ws-login-input-row');
        if (f.rightPad) pWrap.classList.add('ws-login-has-right');

        var lbl = document.createElement('label');
        lbl.className = 'ws-login-field-label';
        if (f.el.id) lbl.setAttribute('for', f.el.id);
        lbl.textContent = f.label;
        pWrap.parentNode.insertBefore(lbl, pWrap);

        var iconWrap = document.createElement('span');
        iconWrap.className = 'ws-login-field-icon';
        iconWrap.appendChild(makeSvgIcon(f.icon));
        pWrap.insertBefore(iconWrap, pWrap.firstChild);
      });

      // Add password visibility toggle
      var passWrap = passInput && passInput.closest('p');
      if (passWrap && !passWrap.querySelector('.ws-pass-toggle')) {
        var toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'ws-pass-toggle';
        toggleBtn.setAttribute('aria-label', '切换密码可见性');
        toggleBtn.appendChild(makeSvgIcon('eye-off'));
        toggleBtn.addEventListener('click', function () {
          var show = passInput.type === 'password';
          passInput.type = show ? 'text' : 'password';
          toggleBtn.innerHTML = '';
          toggleBtn.appendChild(makeSvgIcon(show ? 'eye' : 'eye-off'));
        });
        passWrap.appendChild(toggleBtn);
      }
    }

    // 3. Relocate AIA's ICP footer div (margin: 55% auto) outside .login_cont
    if (cont && container) {
      var children = Array.prototype.slice.call(cont.children);
      children.forEach(function (ch) {
        if (ch.tagName === 'DIV' &&
            !ch.classList.contains('login_cont_left') &&
            !ch.classList.contains('login_cont_right') &&
            !ch.classList.contains('login_cont_box')) {
          ch.classList.add('ws-login-footer');
          cont.insertAdjacentElement('afterend', ch);
        }
      });
    }
  }

  function init() {
    if (typeof document === 'undefined') return;
    var userInput = document.getElementById('userNumberId');
    var passInput = document.getElementById('userPasswordId');
    var compSelect = document.getElementById('userCompanyId');
    var loginBtn = document.querySelector('.login_btn');
    if (!userInput || !passInput || !compSelect) return;

    enhanceStitchLayout(userInput, passInput, compSelect);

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

    if (!userInput.dataset.wsLoginBound) {
      userInput.dataset.wsLoginBound = '1';

      var persistCurrentPrefs = function () {
        var cb = document.getElementById('wsRememberLoginCb');
        var shouldRemember = cb ? cb.checked : true;
        if (shouldRemember) {
          savePrefs({
            remember: true,
            company: compSelect.value || '',
            username: userInput.value ? userInput.value.trim() : ''
          });
        }
      };

      compSelect.addEventListener('change', persistCurrentPrefs);
      if (loginBtn) {
        loginBtn.addEventListener('click', persistCurrentPrefs, true);
      }

      var handleEnter = function (e) {
        if (e.key === 'Enter' && loginBtn) {
          e.preventDefault();
          persistCurrentPrefs();
          loginBtn.click();
        }
      };

      userInput.addEventListener('keydown', handleEnter);
      passInput.addEventListener('keydown', handleEnter);
      compSelect.addEventListener('keydown', handleEnter);
    }

    if (Settings && prefs.company && prefs.remember && !document.body.dataset.wsBranchToast) {
      document.body.dataset.wsBranchToast = '1';
      var selectedOpt = compSelect.options[compSelect.selectedIndex];
      if (selectedOpt && selectedOpt.value) {
        Settings.showToast('已自动选定分公司：' + selectedOpt.textContent.trim(), 'info');
      }
    }
  }

  var api = {
    init: init,
    _enhanceStitchLayout: enhanceStitchLayout
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.LoginEnhancer = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
