const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CreationEnhancer = require('../src/features/creation-enhancer.js');
const LoginEnhancer = require('../src/features/login-enhancer.js');

const ROOT = path.resolve(__dirname, '..');

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    contains: (c) => set.has(c),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) {
          set.delete(c);
          return false;
        }
        set.add(c);
        return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return Boolean(force);
    }
  };
}

function createMockElement(tagName, opts = {}) {
  const el = {
    tagName: String(tagName || 'DIV').toUpperCase(),
    id: opts.id || '',
    type: opts.type || '',
    value: opts.value || '',
    checked: Boolean(opts.checked),
    disabled: Boolean(opts.disabled),
    innerHTML: opts.innerHTML || '',
    textContent: opts.textContent || '',
    style: Object.assign({}, opts.style || {}),
    dataset: Object.assign({}, opts.dataset || {}),
    attributes: Object.assign({}, opts.attributes || {}),
    children: [],
    parentNode: null,
    parentElement: null,
    listeners: new Map(),
    classList: createClassList(opts.classes || [])
  };

  Object.defineProperty(el, 'className', {
    get: () => '',
    set: (val) => {
      String(val || '')
        .split(/\s+/)
        .filter(Boolean)
        .forEach((c) => el.classList.add(c));
    }
  });

  Object.defineProperty(el, 'firstChild', {
    get: () => el.children[0] || null
  });

  el.setAttribute = (k, v) => {
    if (k === 'id') el.id = v;
    else el.attributes[k] = String(v);
  };
  el.getAttribute = (k) => (k === 'id' ? el.id : (el.attributes[k] ?? null));
  el.appendChild = (child) => {
    if (typeof child === 'string') return child;
    child.parentNode = el;
    child.parentElement = el;
    el.children.push(child);
    return child;
  };
  el.insertBefore = (newNode, refNode) => {
    newNode.parentNode = el;
    newNode.parentElement = el;
    const idx = refNode ? el.children.indexOf(refNode) : -1;
    if (idx === -1) el.children.push(newNode);
    else el.children.splice(idx, 0, newNode);
    return newNode;
  };
  el.insertAdjacentElement = (pos, newNode) => {
    if (pos === 'afterend' && el.parentNode) {
      const idx = el.parentNode.children.indexOf(el);
      newNode.parentNode = el.parentNode;
      newNode.parentElement = el.parentNode;
      el.parentNode.children.splice(idx + 1, 0, newNode);
    }
    return newNode;
  };
  el.contains = (target) => {
    let cur = target;
    while (cur) {
      if (cur === el) return true;
      cur = cur.parentNode;
    }
    return false;
  };
  el.closest = (selector) => {
    const tagTarget = selector.toUpperCase();
    let cur = el;
    while (cur) {
      if (cur.tagName === tagTarget) return cur;
      cur = cur.parentNode;
    }
    return null;
  };
  el.addEventListener = (type, fn) => {
    if (!el.listeners.has(type)) el.listeners.set(type, []);
    el.listeners.get(type).push(fn);
  };
  el.dispatchEvent = (evt) => {
    const handlers = el.listeners.get(evt.type) || [];
    handlers.forEach((fn) => fn.call(el, evt));
  };
  el.click = () => {
    if (el.type === 'radio') el.checked = true;
    el.dispatchEvent({ type: 'click', target: el });
    el.dispatchEvent({ type: 'change', target: el });
  };
  el.querySelectorAll = (selector) => {
    const tokens = String(selector)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const out = [];
    const walk = (node) => {
      for (const child of node.children || []) {
        const matches = tokens.some((tok) => {
          if (tok.startsWith('#')) return child.id === tok.slice(1);
          if (tok.startsWith('.')) return child.classList.contains(tok.slice(1));
          return child.tagName === tok.toUpperCase();
        });
        if (matches) out.push(child);
        walk(child);
      }
    };
    walk(el);
    return out;
  };
  el.querySelector = (selector) => el.querySelectorAll(selector)[0] || null;
  return el;
}

test('CreationEnhancer.BUILTIN_PRESETS include valid official AIA occupation names and codes', () => {
  const presets = CreationEnhancer.BUILTIN_PRESETS;
  assert.ok(presets.length >= 6);

  const adultOffice = presets.filter((p) => p.relation === 0);
  assert.equal(adultOffice.length, 4);
  for (const p of adultOffice) {
    assert.equal(p.tJobName, '企业内勤人员(不从事危险工作)');
    assert.equal(p.tJobCode, 'AA1');
    assert.equal(p.label.includes('本人'), false, 'adult preset label must omit 本人');
  }

  assert.equal(presets.some((p) => p.id === 'builtin_m45' || p.label.includes('45岁男')), false, '45岁男 preset must be removed');
  const m60 = presets.find((p) => p.id === 'builtin_m60');
  const f60 = presets.find((p) => p.id === 'builtin_f60');
  assert.ok(m60 && m60.label === '60岁男' && m60.tAge === 60 && m60.tGender === 'M', 'must include 60岁男 preset');
  assert.ok(f60 && f60.label === '60岁女' && f60.tAge === 60 && f60.tGender === 'F', 'must include 60岁女 preset');

  const childMale = presets.find((p) => p.id === 'builtin_child0');
  const childFemale = presets.find((p) => p.id === 'builtin_child0_f');
  assert.ok(childMale && childMale.label === '0岁男宝', 'must include 0岁男宝 preset without 给子女');
  assert.ok(childFemale, 'must include 0岁女宝 preset');
  assert.equal(childFemale.label, '0岁女宝');
  assert.equal(childFemale.bAge, 0);
  assert.equal(childFemale.bGender, 'F');
  assert.equal(childFemale.bJobName, '儿童');
  assert.equal(childFemale.bJobCode, 'RE3');

  const secondPreset = presets[1];
  assert.equal(secondPreset.id, 'builtin_f30');
  assert.equal(secondPreset.label, '30岁女');
  assert.equal(secondPreset.tAge, 30);
  assert.equal(secondPreset.tGender, 'F');
  assert.equal(secondPreset.relation, 0);

  const childPreset = presets.find((p) => p.id === 'builtin_child0');
  assert.ok(childPreset);
  assert.equal(childPreset.tJobName, '企业内勤人员(不从事危险工作)');
  assert.equal(childPreset.tJobCode, 'AA1');
  assert.equal(childPreset.bJobName, '儿童');
  assert.equal(childPreset.bJobCode, 'RE3');
});

test('CreationEnhancer._applyCustomerPreset fills occupation fields cleanly without triggering AIA input/blur wipers', async () => {
  const origDocument = global.document;
  const origEvent = global.Event;
  try {
    const byId = new Map();
    const byClass = {
      '.careerName': [createMockElement('div', { classes: ['careerName'], style: { display: 'block' }, innerHTML: '<p>old</p>' })],
      '.careerName1': [createMockElement('div', { classes: ['careerName1'], style: { display: 'block' }, innerHTML: '<p>old</p>' })]
    };

    const makeIdEl = (id, tag = 'input', opts = {}) => {
      const el = createMockElement(tag, Object.assign({ id }, opts));
      byId.set(id, el);
      return el;
    };

    const userName = makeIdEl('userNameId');
    makeIdEl('test1');
    const userAge = makeIdEl('userAgeId');
    const tM = makeIdEl('t_m', 'input', { type: 'radio' });
    const tF = makeIdEl('t_f', 'input', { type: 'radio' });
    const jobId1 = makeIdEl('jobId1', 'input', { classes: ['borr_red'] });
    const jobId = makeIdEl('jobId', 'input', { classes: ['borr_red'] });

    const rel0 = makeIdEl('relatin_b_0', 'input', { type: 'radio', checked: true });
    const rel3 = makeIdEl('relatin_b_3', 'input', { type: 'radio' });

    const bbrName = makeIdEl('bbrNameId');
    makeIdEl('test2');
    makeIdEl('bbrAgeId');
    makeIdEl('b_m', 'input', { type: 'radio' });
    makeIdEl('b_f', 'input', { type: 'radio' });
    const bbrjobId1 = makeIdEl('bbrjobId1', 'input', { classes: ['borr_red'] });
    const bbrjobId = makeIdEl('bbrjobId', 'input', { classes: ['borr_red'] });
    const remark = makeIdEl('bbrRemarkId');

    tM.addEventListener('change', () => {
      tF.checked = false;
      tM.checked = true;
    });
    tF.addEventListener('change', () => {
      tM.checked = false;
      tF.checked = true;
    });

    // Replicate AIA createRecommendationIndex.js exact occupation wipers & 本人 sync
    function bindAiaJobWipers(nameEl, codeEl) {
      nameEl.addEventListener('input', () => {
        setTimeout(() => {
          codeEl.value = '';
        }, 0);
      });
      nameEl.addEventListener('blur', () => {
        if (codeEl.value === '' && nameEl.value) {
          nameEl.value = '';
          codeEl.value = '';
        }
      });
    }
    bindAiaJobWipers(jobId1, jobId);
    bindAiaJobWipers(bbrjobId1, bbrjobId);

    rel0.addEventListener('change', () => {
      rel3.checked = false;
      rel0.checked = true;
      bbrName.value = userName.value;
      bbrjobId.value = jobId.value;
      bbrjobId1.value = jobId1.value;
    });
    rel3.addEventListener('change', () => {
      rel0.checked = false;
      rel3.checked = true;
      bbrjobId.value = '';
      bbrjobId1.value = '';
    });

    global.Event = function MockEvent(type) {
      return { type };
    };
    global.document = {
      getElementById: (id) => byId.get(id) || null,
      querySelector: () => null,
      querySelectorAll: (sel) => byClass[sel] || []
    };

    // 1. Apply adult 本人 preset EVEN WHEN relatin_b_0 was already checked
    const m30 = CreationEnhancer.BUILTIN_PRESETS.find((p) => p.id === 'builtin_m30');
    CreationEnhancer._applyCustomerPreset(m30);
    await new Promise((r) => setTimeout(r, 120));

    assert.equal(jobId1.value, '企业内勤人员(不从事危险工作)');
    assert.equal(jobId.value, 'AA1');
    assert.equal(bbrjobId1.value, '企业内勤人员(不从事危险工作)');
    assert.equal(bbrjobId.value, 'AA1');
    assert.equal(jobId1.classList.contains('borr_red'), false);
    assert.equal(jobId.classList.contains('borr_red'), false);
    assert.equal(byClass['.careerName'][0].style.display, 'none');

    // 2. Apply child preset (关系 = 子女) -> policyholder AA1, insured RE3, 0-year-old birthday is 1 month ago
    const child0 = CreationEnhancer.BUILTIN_PRESETS.find((p) => p.id === 'builtin_child0');
    CreationEnhancer._applyCustomerPreset(child0);
    await new Promise((r) => setTimeout(r, 120));

    const now = new Date();
    const expectedPrev = new Date(now.getFullYear(), now.getMonth() - 1, Math.min(now.getDate(), 28));
    const expectedDob0 = expectedPrev.getFullYear() + '-' +
      String(expectedPrev.getMonth() + 1).padStart(2, '0') + '-' +
      String(expectedPrev.getDate()).padStart(2, '0');
    assert.equal(byId.get('test2').value, expectedDob0, '0岁生日必须填写到 1 个月前');

    assert.equal(jobId1.value, '企业内勤人员(不从事危险工作)');
    assert.equal(jobId.value, 'AA1');
    assert.equal(bbrjobId1.value, '儿童');
    assert.equal(bbrjobId.value, 'RE3');
    assert.equal(bbrjobId1.classList.contains('borr_red'), false);
    assert.equal(bbrjobId.classList.contains('borr_red'), false);
    assert.equal(byClass['.careerName1'][0].style.display, 'none');

    // 3. Apply second preset (30岁女) after child preset -> insured DOB & age must stay in sync with 30
    const f30 = CreationEnhancer.BUILTIN_PRESETS[1];
    CreationEnhancer._applyCustomerPreset(f30);
    await new Promise((r) => setTimeout(r, 120));

    const expected30 = new Date(now.getFullYear() - 30, now.getMonth(), now.getDate() - 7);
    const expectedDob30 = expected30.getFullYear() + '-' +
      String(expected30.getMonth() + 1).padStart(2, '0') + '-' +
      String(expected30.getDate()).padStart(2, '0');
    assert.equal(userName.value, '李女士');
    assert.equal(userAge.value, '30');
    assert.equal(byId.get('test1').value, expectedDob30);
    assert.equal(byId.get('bbrNameId').value, '李女士');
    assert.equal(byId.get('bbrAgeId').value, '30', 'insured age must sync back to 30 after child preset');
    assert.equal(byId.get('test2').value, expectedDob30, 'insured DOB must sync back to 30-year DOB after child preset');
    assert.equal(tF.checked, true);
    assert.equal(tM.checked, false);
    assert.equal(remark.value, '李女士_30岁计划书');
    assert.equal(jobId1.value, '企业内勤人员(不从事危险工作)');
    assert.equal(jobId.value, 'AA1');
    assert.equal(bbrjobId1.value, '企业内勤人员(不从事危险工作)');
    assert.equal(bbrjobId.value, 'AA1');

    // 4. Apply 60岁男 preset -> age 60, male, insured DOB & age match
    const m60 = CreationEnhancer.BUILTIN_PRESETS.find((p) => p.id === 'builtin_m60');
    CreationEnhancer._applyCustomerPreset(m60);
    await new Promise((r) => setTimeout(r, 120));
    const expected60 = new Date(now.getFullYear() - 60, now.getMonth(), now.getDate() - 7);
    const expectedDob60 = expected60.getFullYear() + '-' +
      String(expected60.getMonth() + 1).padStart(2, '0') + '-' +
      String(expected60.getDate()).padStart(2, '0');
    assert.equal(userAge.value, '60');
    assert.equal(byId.get('bbrAgeId').value, '60');
    assert.equal(byId.get('test1').value, expectedDob60);
    assert.equal(byId.get('test2').value, expectedDob60);
  } finally {
    global.document = origDocument;
    global.Event = origEvent;
  }
});

test('wondersis-theme.css keeps customer relation label single-line by hiding forced <br> and preview matches live DOM', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  const brRuleMatch = css.match(/tr:has\(>\s*td#customerRelationId\)\s*>\s*td:first-child\s+br[\s\S]*?\{([\s\S]*?)\}/);
  assert.ok(brRuleMatch, 'must target <br> inside customer relation label cell');
  assert.ok(brRuleMatch[1].includes('display: none !important;'), 'must hide forced <br> with display: none !important');

  const previewJs = fs.readFileSync(path.join(ROOT, 'tests/harness/preview.js'), 'utf8');
  assert.ok(previewJs.includes('被保人与<br/>投保人关系'), 'preview harness must mirror live AIA <br/> markup');
});

test('LoginEnhancer._enhanceStitchLayout and wondersis-theme.css hide captcha row & #verificationCode input', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(
    !css.includes('.login_cont_right p input:not([type="checkbox"])'),
    'must not force display:block on arbitrary .login_cont_right inputs'
  );
  assert.ok(css.includes('#verificationCode'));
  assert.ok(css.includes('#login_vercode'));

  const origDocument = global.document;
  try {
    const loginCont = createMockElement('div', { classes: ['login_cont'] });
    const leftPanel = createMockElement('div', { classes: ['login_cont_left'] });
    leftPanel.appendChild(createMockElement('p', { textContent: '欢迎来到' }));

    const rightPanel = createMockElement('div', { classes: ['login_cont_right'] });
    const pUser = createMockElement('p');
    const userInput = createMockElement('input', { id: 'userNumberId', type: 'text' });
    pUser.appendChild(userInput);

    const pPass = createMockElement('p');
    const passInput = createMockElement('input', { id: 'userPasswordId', type: 'password' });
    pPass.appendChild(passInput);

    const pComp = createMockElement('p');
    const compSelect = createMockElement('select', { id: 'userCompanyId' });
    pComp.appendChild(compSelect);

    const pCaptcha = createMockElement('p', { style: { height: '45px' } });
    const verBtn = createMockElement('button', { id: 'login_vercode', classes: ['login_vercode'] });
    const verInput = createMockElement('input', { id: 'verificationCode', type: 'text' });
    pCaptcha.appendChild(verBtn);
    pCaptcha.appendChild(verInput);

    rightPanel.appendChild(pUser);
    rightPanel.appendChild(pPass);
    rightPanel.appendChild(pComp);
    rightPanel.appendChild(pCaptcha);

    loginCont.appendChild(leftPanel);
    loginCont.appendChild(rightPanel);

    global.document = {
      createElement: (tag) => createMockElement(tag),
      createElementNS: (_ns, tag) => createMockElement(tag),
      querySelector: (sel) => {
        if (sel === '.login_cont') return loginCont;
        if (sel === '.login_cont_left') return leftPanel;
        if (sel === '.login_cont_right') return rightPanel;
        return null;
      }
    };

    LoginEnhancer._enhanceStitchLayout(userInput, passInput, compSelect);

    assert.equal(pUser.classList.contains('ws-hidden'), false);
    assert.equal(pPass.classList.contains('ws-hidden'), false);
    assert.equal(pComp.classList.contains('ws-hidden'), false);
    assert.equal(pCaptcha.classList.contains('ws-hidden'), true);
    assert.equal(verInput.classList.contains('ws-hidden'), true);
    assert.equal(verBtn.classList.contains('ws-hidden'), true);
    assert.equal(verInput.style.display, 'none');
    assert.equal(verBtn.style.display, 'none');
  } finally {
    global.document = origDocument;
  }
});

test('CreationEnhancer auto-fills adult/child quick proposal client info on step-customer and advances when age is known', async () => {
  const origDocument = global.document;
  const origEvent = global.Event;
  const origLS = global.localStorage;

  const lsMap = new Map();
  global.localStorage = {
    getItem: (k) => (lsMap.has(k) ? lsMap.get(k) : null),
    setItem: (k, v) => lsMap.set(k, String(v)),
    removeItem: (k) => lsMap.delete(k)
  };
  global.Event = class FakeEvent {
    constructor(type, opts = {}) {
      this.type = type;
      this.bubbles = Boolean(opts.bubbles);
    }
  };

  function buildCustomerFormDom() {
    const byId = {};
    const byClass = { '.careerName': [createMockElement('div')], '.careerName1': [createMockElement('div')] };
    const mkInput = (id) => {
      const el = createMockElement('input', { id });
      byId[id] = el;
      return el;
    };
    const userName = mkInput('userNameId');
    const userBirth = mkInput('test1');
    const userAge = mkInput('userAgeId');
    const jobId1 = mkInput('jobId1');
    const jobId = mkInput('jobId');
    const bbrName = mkInput('bbrNameId');
    const bbrBirth = mkInput('test2');
    const bbrAge = mkInput('bbrAgeId');
    const bbrjobId1 = mkInput('bbrjobId1');
    const bbrjobId = mkInput('bbrjobId');
    const remark = mkInput('bbrRemarkId');
    const tM = mkInput('t_m');
    const tF = mkInput('t_f');
    const bM = mkInput('b_m');
    const bF = mkInput('b_f');
    const rel0 = mkInput('relatin_b_0');
    const rel3 = mkInput('relatin_b_3');
    rel0.click = () => { rel0.checked = true; rel3.checked = false; };
    rel3.click = () => { rel3.checked = true; rel0.checked = false; };
    tM.click = () => { tM.checked = true; tF.checked = false; };
    tF.click = () => { tF.checked = true; tM.checked = false; };
    bM.click = () => { bM.checked = true; bF.checked = false; };
    bF.click = () => { bF.checked = true; bM.checked = false; };

    let nextClickCount = 0;
    const nextBtn = createMockElement('a', { classes: ['next_tap'] });
    nextBtn.click = () => { nextClickCount += 1; };

    const mainContain = createMockElement('div', { classes: ['main_contain'] });
    const body = createMockElement('body');
    body.removeChild = (child) => {
      const idx = body.children.indexOf(child);
      if (idx >= 0) body.children.splice(idx, 1);
      if (child) child.parentNode = null;
      return child;
    };
    body.appendChild(mainContain);

    global.document = {
      body,
      createElement: (t) => createMockElement(t),
      createTextNode: (t) => createMockElement('#text', { textContent: t }),
      getElementById: (id) => byId[id] || null,
      querySelector: (sel) => {
        if (sel === '.main_contain') return mainContain;
        if (sel === '.next_tap') return nextBtn;
        return null;
      },
      querySelectorAll: (sel) => byClass[sel] || []
    };

    return {
      userName, userBirth, userAge, jobId1, jobId,
      bbrName, bbrBirth, bbrAge, bbrjobId1, bbrjobId,
      remark, tF, bM, rel0, rel3,
      getNextClickCount: () => nextClickCount
    };
  }

  try {
    // 1. Adult client (35岁女) -> auto-fill self + AA1 + auto-click .next_tap
    const dom1 = buildCustomerFormDom();
    lsMap.set('ws_poi_quick_proposal', JSON.stringify({
      type: 'ws_poi_quick_proposal',
      timestamp: Date.now(),
      planLabel: '重疾保障',
      client: { name: '林女士', age: 35, birthday: '1991-06-18', gender: 'F' }
    }));
    CreationEnhancer._applyQuickProposalOnCustomer(CreationEnhancer._readPoiQuickProposal());
    await new Promise((r) => setTimeout(r, 260));

    assert.equal(lsMap.has('ws_poi_quick_proposal'), false, 'payload must be consumed on customer step');
    assert.equal(dom1.userName.value, '林女士');
    assert.equal(dom1.userAge.value, '35');
    assert.equal(dom1.userBirth.value, '1991-06-18');
    assert.equal(dom1.tF.checked, true);
    assert.equal(dom1.jobId.value, 'AA1');
    assert.equal(dom1.rel0.checked, true);
    assert.equal(dom1.getNextClickCount(), 1, 'must auto-advance to product config when age is known');

    // 2. Client with age (5岁男) -> still defaults to relation 0 (本人) + job AA1 + auto-advance
    const dom2 = buildCustomerFormDom();
    CreationEnhancer._applyQuickProposalOnCustomer({
      type: 'ws_poi_quick_proposal',
      timestamp: Date.now(),
      planLabel: '教育金/年金',
      client: { name: '小宝', age: 5, birthday: '', gender: 'M' }
    });
    await new Promise((r) => setTimeout(r, 260));

    assert.equal(dom2.rel0.checked, true);
    assert.equal(dom2.userName.value, '小宝');
    assert.equal(dom2.userAge.value, '5');
    assert.equal(dom2.jobId.value, 'AA1');
    assert.equal(dom2.getNextClickCount(), 1);

    // 3. Name only without age -> fill name & default job, do NOT auto-submit
    const dom3 = buildCustomerFormDom();
    CreationEnhancer._applyQuickProposalOnCustomer({
      type: 'ws_poi_quick_proposal',
      timestamp: Date.now(),
      planLabel: '重疾保障',
      client: { name: '赵先生', age: null, birthday: '', gender: 'M' }
    });
    await new Promise((r) => setTimeout(r, 260));

    assert.equal(dom3.userName.value, '赵先生');
    assert.equal(dom3.jobId.value, 'AA1');
    assert.equal(dom3.getNextClickCount(), 0, 'must wait for manual age input when age is missing');
  } finally {
    global.document = origDocument;
    global.Event = origEvent;
    global.localStorage = origLS;
  }
});

test('wondersis-theme.css elevates applicant card and activity dropdown above insured card to prevent clipping', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(css.includes('.man_news.ws-card-applicant') && css.includes('z-index: 30 !important;'));
  assert.ok(css.includes('.man_news.ws-card-insured') && css.includes('z-index: 20 !important;'));
  assert.ok(css.includes('.customer_act_content') && css.includes('overflow: visible !important;') && css.includes('z-index: 120 !important;'));
});

test('CreationEnhancer replaces Mobiscroll with calendar view DOB picker while supporting manual input', async () => {
  assert.deepEqual(CreationEnhancer._parseFlexibleBirthDate('19920608'), {
    year: 1992,
    month: 6,
    day: 8,
    iso: '1992-06-08'
  });
  assert.deepEqual(CreationEnhancer._parseFlexibleBirthDate('1995/3/9'), {
    year: 1995,
    month: 3,
    day: 9,
    iso: '1995-03-09'
  });
  assert.equal(CreationEnhancer._parseFlexibleBirthDate('2099-01-01'), null, 'future date must be rejected');
  assert.equal(CreationEnhancer._parseFlexibleBirthDate('1995-02-30'), null, 'invalid calendar day must be rejected');

  const origDocument = global.document;
  const origEvent = global.Event;
  try {
    global.Event = class MockEvent {
      constructor(type, opts = {}) {
        this.type = type;
        this.bubbles = Boolean(opts.bubbles);
      }
    };
    const body = createMockElement('body');
    body.removeChild = (child) => {
      const idx = body.children.indexOf(child);
      if (idx >= 0) body.children.splice(idx, 1);
      if (child) child.parentNode = null;
      return child;
    };
    const dobInput = createMockElement('input', { id: 'test1', attrs: { readonly: 'readonly' } });
    dobInput.readOnly = true;
    const ageInput = createMockElement('input', { id: 'userAgeId' });
    const td = createMockElement('td');
    td.appendChild(dobInput);
    td.appendChild(ageInput);
    body.appendChild(td);

    global.document = {
      body,
      createElement: (tag) => createMockElement(tag),
      createTextNode: (txt) => ({ nodeType: 3, nodeValue: String(txt || '') }),
      getElementById: (id) => {
        if (id === 'test1') return dobInput;
        if (id === 'userAgeId') return ageInput;
        if (id === 'wsDobCalendarPopover') return body.children.find((c) => c.id === 'wsDobCalendarPopover') || null;
        return null;
      },
      addEventListener: () => {}
    };

    CreationEnhancer._initDobCalendarPickers();
    assert.equal(dobInput.readOnly, false, 'readonly must be removed so user can type directly');
    assert.equal(dobInput.getAttribute('readonly'), null);

    // Manual input triggers age sync and blur formats YYYY-MM-DD
    dobInput.value = '19920608';
    dobInput.dispatchEvent({ type: 'input' });
    assert.ok(Number(ageInput.value) >= 30, 'age must update from typed birthday');
    dobInput.dispatchEvent({ type: 'blur' });
    assert.equal(dobInput.value, '1992-06-08', 'blur must normalize typed birthday to YYYY-MM-DD');

    // Opening calendar mounts #wsDobCalendarPopover with days & matrix year/month switchers (no <select>)
    CreationEnhancer._openDobCalendarFor(dobInput, ageInput);
    const pop = global.document.getElementById('wsDobCalendarPopover');
    assert.ok(pop, 'calendar popover must mount');
    assert.equal(pop.querySelectorAll('select').length, 0, 'calendar must not use native <select> dropdowns');
    assert.ok(pop.querySelectorAll('.ws-cal-day').length >= 28, 'calendar must render day grid');
    const headBtns = pop.querySelectorAll('.ws-cal-head-btn');
    assert.equal(headBtns.length, 2, 'calendar must render year and month matrix toggle buttons');

    // Click year header button -> renders 3x4 year matrix -> click a year -> renders 3x4 month matrix -> click a month -> back to day grid
    headBtns[0].click();
    const yearBtns = pop.querySelectorAll('.ws-cal-year-btn');
    assert.ok(yearBtns.length >= 1 && yearBtns.length <= 12, 'year matrix must render up to 12 year buttons');
    yearBtns[0].click();
    const monthBtns = pop.querySelectorAll('.ws-cal-month-btn');
    assert.equal(monthBtns.length, 12, 'month matrix must render 12 month buttons');
    monthBtns[0].click();
    const dayBtns = pop.querySelectorAll('.ws-cal-day');
    assert.ok(dayBtns.length >= 28, 'selecting month must return to day grid');

    // Simulate AIA native listener that clears dobInput whenever ageInput changes
    ageInput.addEventListener('change', () => { dobInput.value = ''; });
    const clickableDay = dayBtns.find((b) => !b.classList.contains('is-empty') && !b.classList.contains('is-disabled'));
    assert.ok(clickableDay, 'must have clickable day button');
    clickableDay.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.match(dobInput.value, /^\d{4}-\d{2}-\d{2}$/, 'clicking a calendar day must populate dobInput even if age listener clears it');
    assert.equal(global.document.getElementById('wsDobCalendarPopover'), null);
  } finally {
    global.document = origDocument;
    global.Event = origEvent;
  }
});

test('wondersis-theme.css hides native customer dropdowns and renders inline suggest div instead', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
  assert.ok(css.includes('.userCustomerListCss') && css.includes('.bbrCustomerListCss') && css.includes('display: none !important;'));
  assert.ok(css.includes('.ws-customer-suggest-div') && css.includes('.ws-customer-suggest-chip'));
});

test('CreationEnhancer._setupInlineCustomerSuggestions mirrors native suggestions into inline div and forwards clicks', async () => {
  const origDocument = global.document;
  const origMutationObserver = global.MutationObserver;

  function makeEl(tag, cls) {
    const listeners = {};
    return {
      tagName: String(tag || 'div').toUpperCase(),
      id: '',
      _className: cls || '',
      get className() { return this._className; },
      set className(v) {
        this._className = String(v || '');
        const set = new Set(this._className.split(/\s+/).filter(Boolean));
        this.classList = makeMockClassList(set);
      },
      classList: makeMockClassList(new Set(String(cls || '').split(/\s+/).filter(Boolean))),
      children: [],
      dataset: {},
      style: {},
      _attrs: {},
      _text: '',
      get textContent() {
        return this.children.length ? this.children.map(c => c.textContent).join(' ') : this._text;
      },
      set textContent(v) { this._text = String(v || ''); },
      set innerHTML(_) { this.children = []; this._text = ''; },
      setAttribute(k, v) { this._attrs[k] = v; if (k === 'id') this.id = v; },
      getAttribute(k) { return this._attrs[k] || ''; },
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
      addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
      click() { (listeners.click || []).forEach(fn => fn({ preventDefault() {}, stopPropagation() {} })); },
      closest(sel) { return sel === 'td' ? td : null; },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      querySelectorAll(sel) {
        const res = [];
        const tags = sel.split(',').map(s => s.trim().toUpperCase());
        const walk = (n) => {
          for (const ch of n.children || []) {
            if (tags.includes(ch.tagName)) res.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return res;
      }
    };
  }

  function makeMockClassList(set) {
    return {
      add: (...a) => a.forEach(x => set.add(x)),
      remove: (...a) => a.forEach(x => set.delete(x)),
      contains: x => set.has(x)
    };
  }

  const td = makeEl('td', '');
  const userInput = makeEl('input', '');
  userInput.id = 'userNameId';
  td.appendChild(userInput);

  const nativeList = makeEl('div', 'userCustomerListCss');
  const ul = makeEl('ul', '');
  let clickedName = '';
  const li1 = makeEl('li', '');
  li1.textContent = '张三 1990-01-01';
  li1.addEventListener('click', () => { clickedName = '张三'; });
  const li2 = makeEl('li', '');
  const spName = makeEl('span', '');
  spName.textContent = '李四';
  const spDob = makeEl('span', '');
  spDob.textContent = '1988-05-12';
  li2.appendChild(spName);
  li2.appendChild(spDob);
  li2.textContent = '李四 1988-05-12';
  li2.addEventListener('click', () => { clickedName = '李四'; });
  ul.appendChild(li1);
  ul.appendChild(li2);
  nativeList.appendChild(ul);
  td.appendChild(nativeList);

  let boxEl = null;
  global.MutationObserver = class { observe() {} disconnect() {} };
  global.document = {
    createElement: (tag) => makeEl(tag, ''),
    getElementById: (id) => {
      if (id === 'userNameId') return userInput;
      if (id === 'wsUserCustomerSuggestDiv') return boxEl || td.children.find(c => c.id === 'wsUserCustomerSuggestDiv') || null;
      return null;
    },
    querySelector: (sel) => (sel === '.userCustomerListCss' ? nativeList : null),
    querySelectorAll: () => []
  };

  try {
    CreationEnhancer._setupInlineCustomerSuggestions();
    boxEl = td.children.find(c => c.id === 'wsUserCustomerSuggestDiv');
    assert.ok(boxEl, 'must create inline wsUserCustomerSuggestDiv inside host td');
    assert.equal(boxEl.classList.contains('ws-hidden'), false, 'must be visible when suggestions exist');
    assert.equal(boxEl.children.length, 3, 'must render label + 2 suggestion chip buttons without splitting inner spans');
    assert.equal(boxEl.children[1].textContent, '张三 1990-01-01');
    assert.equal(boxEl.children[2].textContent, '李四 1988-05-12');
    boxEl.children[2].click();
    assert.equal(clickedName, '李四', 'clicking chip button must trigger native list item click');

    const css = fs.readFileSync(path.join(ROOT, 'src/styles/wondersis-theme.css'), 'utf8');
    assert.ok(css.includes('.ws-customer-suggest-div') && css.includes('flex-wrap: wrap !important;'), 'suggest container must wrap chips cleanly');
    assert.ok(css.includes('.ws-customer-suggest-chip') && css.includes('white-space: normal !important;'), 'suggest chips must allow wrapping long customer text');
    assert.ok(css.includes('.ws-customer-suggest-label') && css.includes('flex: 1 0 100% !important;'), 'suggest label must sit on its own row above wrapped chips');

    // Also verify nested single-wrapper div structure (.userCustomerListCss > div.inner > div*2) unwraps into 2 separate chips
    nativeList.innerHTML = '';
    nativeList.children.length = 0;
    const innerWrap = makeEl('div', 'inner-wrap');
    const rowA = makeEl('div', '');
    rowA.textContent = '王五 1991-03-04';
    const rowB = makeEl('div', '');
    rowB.textContent = '赵六 1985-08-19';
    innerWrap.appendChild(rowA);
    innerWrap.appendChild(rowB);
    nativeList.appendChild(innerWrap);
    CreationEnhancer._setupInlineCustomerSuggestions();
    assert.equal(boxEl.children.length, 3, 'single wrapper div must unwrap into 2 separate customer chips');
    assert.equal(boxEl.children[1].textContent, '王五 1991-03-04');
    assert.equal(boxEl.children[2].textContent, '赵六 1985-08-19');
  } finally {
    global.document = origDocument;
    global.MutationObserver = origMutationObserver;
  }
});
