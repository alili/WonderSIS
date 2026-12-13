'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PRIVACY_TEXT = '本系统不上传任何客户隐私信息到服务器，所有计算均在本地 iPad 完成';

test('Privacy notice banner is prominently present across POI, Popup, AccountCenter, BenefitTable, and iPadOS Settings', () => {
  const poiHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const popupHtml = fs.readFileSync(path.join(ROOT, 'popup/popup.html'), 'utf8');
  const acJs = fs.readFileSync(path.join(ROOT, 'src/features/account-center.js'), 'utf8');
  const bteJs = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  const swiftSettings = fs.readFileSync(path.join(ROOT, 'ios-app/WonderSISApp/SettingsSheet.swift'), 'utf8');

  assert.ok(poiHtml.includes(PRIVACY_TEXT), 'POI index.html must display privacy notice');
  assert.ok(popupHtml.includes(PRIVACY_TEXT), 'popup.html must display privacy notice');
  assert.ok(acJs.includes(PRIVACY_TEXT), 'account-center.js must display privacy notice');
  assert.ok(bteJs.includes(PRIVACY_TEXT), 'benefit-table-enhancer.js must display privacy notice');
  assert.ok(swiftSettings.includes(PRIVACY_TEXT), 'iPadOS SettingsSheet.swift must display privacy notice');
});

test('POI footer includes editable independent advisor Title field and crossorigin images', () => {
  const poiHtml = fs.readFileSync(path.join(ROOT, 'src/poi/index.html'), 'utf8');
  const poiApp = fs.readFileSync(path.join(ROOT, 'src/poi/static/app.js'), 'utf8');

  assert.ok(poiHtml.includes('id="footer-agent-title"'));
  assert.ok(poiHtml.includes('id="btn-poi-account"'));
  assert.ok(poiHtml.includes('crossorigin="anonymous"'));
  assert.ok(poiApp.includes('poi_agent_title'));
  assert.ok(poiApp.includes('consumePoiCredit'));
});

test('BenefitTableEnhancer locks advanced analytics when cloud snapshot trial is expired and no active subscription', () => {
  const bteSrc = fs.readFileSync(path.join(ROOT, 'src/features/benefit-table-enhancer.js'), 'utf8');
  assert.ok(bteSrc.includes('getProposalProGateState'));
  assert.ok(bteSrc.includes('createLockedSuiteForTable'));
  assert.ok(bteSrc.includes('ws-pro-lock-card'));
  assert.ok(bteSrc.includes('立即开通基础订阅'));
});
