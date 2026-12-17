(function (root) {
  'use strict';

  var CATALOG_CACHE_KEY = 'ws_aia_catalog_cache_v1';
  var CATALOG_TTL_MS = 24 * 60 * 60 * 1000;

  var RELATION_MAP = {
    self: { key: 'self', code: '20', name: '本人', step1Index: 0 },
    spouse: { key: 'spouse', code: '21', name: '配偶', step1Index: 1 },
    parent: { key: 'parent', code: '23', name: '父母', step1Index: 2 },
    child: { key: 'child', code: '25', name: '子女', step1Index: 3 },
    other: { key: 'other', code: '24', name: '其他', step1Index: 4 }
  };

  var OCCUPATION_PRESETS = {
    adult_office: {
      type: 'adult_office',
      code: 'AA1',
      name: '企业内勤人员(不从事危险工作)',
      label: '成年默认 (AA1)'
    },
    child: {
      type: 'child',
      code: 'RE3',
      name: '儿童',
      label: '儿童 (RE3)'
    },
    student: {
      type: 'student',
      code: 'NA1',
      name: '学生',
      label: '学生 (NA1)'
    },
    retired: {
      type: 'retired',
      code: 'RE4',
      name: '退休人员',
      label: '退休 (RE4)'
    }
  };

  function safeParse(raw, fallback) {
    if (!raw || typeof raw !== 'string') return fallback;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function getOriginPrefix() {
    if (typeof window !== 'undefined' && window.location && window.location.pathname && window.location.pathname.indexOf('/NewSIS/') !== -1) {
      return '/NewSIS/';
    }
    return '/NewSIS/';
  }

  function resolveRelationMeta(relation) {
    var r = String(relation || 'self').trim();
    return RELATION_MAP[r] || RELATION_MAP.self;
  }

  function resolveOccupation(age, hintText, explicitType) {
    if (explicitType && OCCUPATION_PRESETS[explicitType]) {
      return Object.assign({}, OCCUPATION_PRESETS[explicitType]);
    }
    var numAge = Number(age);
    var text = String(hintText || '').trim();
    if (Number.isFinite(numAge) && numAge <= 6) {
      return Object.assign({}, OCCUPATION_PRESETS.child);
    }
    if (/儿童|幼儿|婴儿|宝宝|学龄前/.test(text)) {
      return Object.assign({}, OCCUPATION_PRESETS.child);
    }
    if ((Number.isFinite(numAge) && numAge >= 7 && numAge <= 17) || /学生|小学|中学|初中|高中|大学|研究生/.test(text)) {
      return Object.assign({}, OCCUPATION_PRESETS.student);
    }
    if ((Number.isFinite(numAge) && numAge >= 60) || /退休|离休/.test(text)) {
      return Object.assign({}, OCCUPATION_PRESETS.retired);
    }
    return Object.assign({}, OCCUPATION_PRESETS.adult_office);
  }

  function getLoginContext() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      var token = localStorage.getItem('ACCESS_TOKEN') || '';
      if (!token) return null;
      var loginParam = safeParse(localStorage.getItem('loginParamData'), {}) || {};
      var saveRec = safeParse(localStorage.getItem('saveRecommendationData'), {}) || {};
      return {
        token: token,
        loginParam: loginParam,
        loginApp: safeParse(localStorage.getItem('loginApp'), '') || '',
        isIP: safeParse(localStorage.getItem('isIP'), '') || '',
        version: safeParse(localStorage.getItem('version'), '') || '',
        oktaFlag: safeParse(localStorage.getItem('oktaFlag'), '') || '',
        accountCode: loginParam.accountCode || '',
        companyCode: loginParam.companyCode || '',
        channel: loginParam.channel || saveRec.channel || 'A',
        subChnl: loginParam.subChnl || '',
        bankCode: loginParam.bankCode || '',
        applyDate: saveRec.applyDate || formatDate(new Date())
      };
    } catch (e) {
      return null;
    }
  }

  function formatDate(d) {
    var dt = d instanceof Date ? d : new Date();
    var y = dt.getFullYear();
    var m = String(dt.getMonth() + 1).padStart(2, '0');
    var day = String(dt.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function buildBirthdayFromAge(age) {
    var now = new Date();
    var numAge = Math.max(0, Math.min(105, Math.round(Number(age) || 0)));
    var y = now.getFullYear() - numAge;
    return y + '-01-01';
  }

  function callAiaRest(method, payload, fetchImpl) {
    var fetchFn = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) {
      return Promise.reject(new Error('当前环境不支持网络请求'));
    }
    var ctx = getLoginContext();
    if (!ctx) {
      return Promise.reject(new Error('未检测到 AIA 登录态，请先登录系统'));
    }
    var body = Object.assign({}, payload || {}, {
      sessionToken: ctx.token,
      source: 'newsis',
      loginApp: ctx.loginApp,
      subChnl: (payload && payload.subChnl) || ctx.subChnl || '',
      isIP: ctx.isIP,
      version: ctx.version,
      accountCode: (payload && payload.accountCode) || ctx.accountCode,
      companyCode: (payload && payload.companyCode) || ctx.companyCode,
      channel: (payload && payload.channel) || ctx.channel,
      appDate: (payload && payload.appDate) || ctx.applyDate,
      oktaFlag: ctx.oktaFlag,
      bizFlow: Date.now()
    });

    return fetchFn(getOriginPrefix() + String(method || '').replace(/^\/+/, ''), {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'token': ctx.token,
        'osType': ''
      },
      body: JSON.stringify(body)
    }).then(function (res) {
      if (!res || !res.ok) {
        throw new Error('AIA 接口请求失败: HTTP ' + (res ? res.status : 'unknown'));
      }
      return res.json();
    });
  }

  function readCachedCatalog() {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return null;
      var parsed = safeParse(localStorage.getItem(CATALOG_CACHE_KEY), null);
      if (!parsed || typeof parsed !== 'object') return null;
      return parsed;
    } catch (e) {
      return null;
    }
  }

  function writeCachedCatalog(catalog) {
    try {
      if (typeof localStorage === 'undefined' || !localStorage) return;
      localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(catalog));
    } catch (e) {}
  }

  /**
   * 仅调用只读目录接口扫描当前在售产品并缓存，绝不调用 saveProposal 创建任何建议书。
   */
  function scanAndCacheCatalog(options) {
    var opts = options || {};
    var force = Boolean(opts.force);
    var fetchImpl = opts.fetchImpl;
    var existing = readCachedCatalog();
    if (!force && existing && existing.updatedAt && Date.now() - Number(existing.updatedAt) < CATALOG_TTL_MS && Array.isArray(existing.products) && existing.products.length > 0) {
      return Promise.resolve(existing);
    }

    var ctx = getLoginContext();
    if (!ctx) {
      return Promise.resolve(existing || { updatedAt: 0, categories: [], products: [], riderSnapshots: {} });
    }

    return callAiaRest('rest/TrainCateGory/directTrainCategory', {
      bankCode: ctx.bankCode || '',
      maxAge: '105',
      minAge: '0'
    }, fetchImpl).then(function (catRes) {
      var categories = Array.isArray(catRes && catRes.categoryList) ? catRes.categoryList : [];
      if (categories.length === 0) {
        return existing || { updatedAt: Date.now(), categories: [], products: [], riderSnapshots: (existing && existing.riderSnapshots) || {} };
      }
      return Promise.all(categories.map(function (cat) {
        return callAiaRest('rest/trainSelectGroup/getTSGroup', {
          bankCode: ctx.bankCode || '',
          maxAge: '105',
          minAge: '0',
          categoryCode: cat.code,
          categoryType: cat.type || 'C'
        }, fetchImpl).then(function (grpRes) {
          var pkgs = Array.isArray(grpRes && grpRes.packageList) ? grpRes.packageList : [];
          return pkgs.map(function (p) {
            return {
              categoryCode: cat.code,
              categoryName: cat.name,
              code: p.code || '',
              name: p.name || '',
              type: p.type || '',
              hasAttribute: Boolean(p.hasAttribute)
            };
          });
        }).catch(function () { return []; });
      })).then(function (nested) {
        var flat = [];
        var seen = {};
        nested.forEach(function (arr) {
          arr.forEach(function (item) {
            var key = item.code || item.name;
            if (!key || seen[key]) return;
            seen[key] = true;
            flat.push(item);
          });
        });
        var nextCatalog = {
          updatedAt: Date.now(),
          categories: categories,
          products: flat,
          riderSnapshots: (existing && existing.riderSnapshots) || {}
        };
        writeCachedCatalog(nextCatalog);
        return nextCatalog;
      });
    }).catch(function () {
      return existing || { updatedAt: 0, categories: [], products: [], riderSnapshots: {} };
    });
  }

  function recordRiderSnapshot(productCode, snapshot) {
    if (!productCode || !snapshot) return;
    var existing = readCachedCatalog() || { updatedAt: Date.now(), categories: [], products: [], riderSnapshots: {} };
    existing.riderSnapshots = existing.riderSnapshots || {};
    existing.riderSnapshots[String(productCode).trim()] = Object.assign(
      { updatedAt: Date.now() },
      snapshot
    );
    writeCachedCatalog(existing);
  }

  function normalizeTextToken(s) {
    return String(s || '').toLowerCase().replace(/[\s\-_()（）【】\[\]\/·：:]/g, '');
  }

  function matchAttributeValue(attr, targetText) {
    var list = Array.isArray(attr && attr.optionalAttributeValueList) ? attr.optionalAttributeValueList : [];
    if (list.length === 0) return null;
    var normTarget = normalizeTextToken(targetText);
    if (normTarget) {
      for (var i = 0; i < list.length; i++) {
        var vName = normalizeTextToken(list[i].attributeValueName);
        if (vName === normTarget || vName.indexOf(normTarget) !== -1 || normTarget.indexOf(vName) !== -1) {
          return list[i];
        }
      }
      var numMatch = /\d+/.exec(normTarget);
      if (numMatch) {
        for (var j = 0; j < list.length; j++) {
          if (normalizeTextToken(list[j].attributeValueName).indexOf(numMatch[0]) !== -1) {
            return list[j];
          }
        }
      }
    }
    for (var k = 0; k < list.length; k++) {
      if (list[k].isChecked) return list[k];
    }
    return list[0];
  }

  function buildCustomerRecords(customer) {
    var c = customer || {};
    var rel = resolveRelationMeta(c.relation);
    var app = c.applicant || {};
    var ins = c.insured || {};

    var appOcc = resolveOccupation(app.age, app.occupationName || app.occupationKeyword, app.occupationType);
    var insOcc = rel.key === 'self'
      ? appOcc
      : resolveOccupation(ins.age, ins.occupationName || ins.occupationKeyword, ins.occupationType);

    var appAge = Math.max(18, Number(app.age || 32));
    var insAge = rel.key === 'self' ? appAge : Math.max(0, Number(ins.age || 0));

    var tbr = {
      customerID: 0,
      customerType: '1',
      name: String(app.name || '客户').trim() || '客户',
      age: String(appAge),
      gender: app.gender === 'F' ? 'F' : 'M',
      occupation: app.occupationCode || appOcc.code,
      birthday: buildBirthdayFromAge(appAge),
      idType: '',
      idNumber: '',
      residenceNumber: '',
      customerSaleplusId: '',
      phone: '',
      id: '',
      customerGroup: '0',
      customerGroupName: '',
      oneId: '',
      appType: ''
    };

    var bbr = {
      customerID: 1,
      customerType: '2',
      name: rel.key === 'self' ? tbr.name : (String(ins.name || '被保人').trim() || '被保人'),
      age: String(insAge),
      gender: rel.key === 'self' ? tbr.gender : (ins.gender === 'F' ? 'F' : 'M'),
      occupation: rel.key === 'self' ? tbr.occupation : (ins.occupationCode || insOcc.code),
      birthday: buildBirthdayFromAge(insAge),
      relation: rel.code,
      isship: ins.hasSocialSecurity === false ? 'N' : 'Y',
      idType: '',
      idNumber: '',
      residenceNumber: '',
      customerSaleplusId: '',
      phone: '',
      id: '',
      customerGroup: '0',
      customerGroupName: '',
      oneId: '',
      appType: ''
    };

    return { tbr: tbr, bbr: bbr, relationMeta: rel, appOcc: appOcc, insOcc: insOcc };
  }

  /**
   * 跳过 Step1~4 页面，直接调用 AIA REST 接口序列生成建议书并跳转演示页面。
   */
  function generateProposalDirectly(planConfig, options) {
    var opts = options || {};
    var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : function () {};
    var fetchImpl = opts.fetchImpl;
    var ctx = getLoginContext();
    if (!ctx) {
      return Promise.reject(new Error('未检测到 AIA 登录态，请先登录后重试'));
    }

    var items = Array.isArray(planConfig && planConfig.items)
      ? planConfig.items.filter(function (x) { return x && x.enabled !== false; })
      : [];
    if (items.length === 0) {
      return Promise.reject(new Error('请至少选择 1 款有效产品'));
    }

    var primaryItem = items[0];
    var custBuilt = buildCustomerRecords(planConfig.customer);
    var customerList = [custBuilt.tbr, custBuilt.bbr];

    onProgress(1, '正在创建投被保人档案...');

    var proposalId = '';
    var groupId = '';
    var saveRecData = null;

    // Step 1: 保存客户创建建议书草稿
    return callAiaRest('rest/proposal/saveProposal', {
      bankCode: ctx.bankCode || '',
      goodStart: '',
      proposalList: [{
        customerList: customerList,
        stepNum: '1',
        remark: (custBuilt.bbr.name || '客户') + '_' + (primaryItem.productName || 'AI配单'),
        applyDate: ctx.applyDate,
        benefitType: '',
        groupId: '',
        fillerB: '',
        holderReadOnly: '',
        insuredReadOnly: '',
        matureDate: '',
        dummyCode: '',
        activityType: '',
        mainPolicyNum: '',
        actid: '',
        historicalCoverage: ''
      }]
    }, fetchImpl).then(function (step1Res) {
      var resProp = (step1Res && step1Res.proposalList && step1Res.proposalList[0]) || step1Res || {};
      proposalId = String(resProp.proposalId || step1Res.proposalId || '');
      groupId = String(resProp.groupId || step1Res.groupId || '');
      if (!proposalId) {
        throw new Error((step1Res && step1Res.message) || '创建建议书草稿未返回 proposalId');
      }

      saveRecData = Object.assign({}, resProp, {
        proposalId: proposalId,
        groupId: groupId,
        customerList: customerList,
        bbrOccupationName: custBuilt.insOcc.name,
        bbrRelationShipName: custBuilt.relationMeta.name,
        occupationName: custBuilt.appOcc.name,
        channel: ctx.channel,
        source: 'newsis',
        applyDate: ctx.applyDate,
        recommendationNum: 1,
        optionalRiderListSave: primaryItem.productCode || ''
      });

      onProgress(2, '正在匹配主险属性与附加险...');

      // Step 2: 查询产品明细与属性/附加险
      return callAiaRest('rest/product/queryProductDetail', {
        proposalId: proposalId,
        productCode: primaryItem.productCode || '',
        groupCode: primaryItem.productCode || '',
        operationType: 'A',
        filler: '',
        actid: '',
        type: 'P',
        dummyCode: '',
        activityType: '',
        mainPolicyNum: '',
        customerList: customerList
      }, fetchImpl);
    }).then(function (detailRes) {
      var prodInfoList = Array.isArray(detailRes && detailRes.productCodeInfoList) ? detailRes.productCodeInfoList : [];
      var mainInfo = prodInfoList[0] || {};
      var attrList = Array.isArray(mainInfo.optionalAttributeList) ? mainInfo.optionalAttributeList : [];
      var selectedAttrList = attrList.map(function (attr) {
        var nameLower = String(attr.attributeName || '');
        var targetHint = '';
        if (/交费|缴费/.test(nameLower)) targetHint = primaryItem.paymentPeriod;
        else if (/保障|保险期间/.test(nameLower)) targetHint = primaryItem.coveragePeriod;
        else if (/计划|方案|地区/.test(nameLower)) targetHint = primaryItem.planTier;
        else if (/领取.*年龄|起领/.test(nameLower) && primaryItem.payoutAge) targetHint = String(primaryItem.payoutAge);
        var picked = matchAttributeValue(attr, targetHint);
        return {
          attributeCode: attr.attributeCode,
          attributeName: attr.attributeName,
          attributeCodeOrder: attr.order || 0,
          attributeValueCode: picked ? picked.attributeValueCode : '',
          attributeValueName: picked ? picked.attributeValueName : '',
          attributeValueCodeOrder: picked ? (picked.order || 0) : 0
        };
      });

      // 匹配用户勾选的附加险
      var wantedRiders = Array.isArray(primaryItem.riders) ? primaryItem.riders : [];
      var optProds = Array.isArray(mainInfo.optProductList)
        ? mainInfo.optProductList
        : (Array.isArray(detailRes && detailRes.optionalProductCodeInfoList) ? detailRes.optionalProductCodeInfoList : []);

      var selectList = [{
        productCode: mainInfo.productCode || primaryItem.productCode || '',
        planCode: mainInfo.planCode || '',
        customerID: 1,
        selectedAttributeList: selectedAttrList
      }];

      wantedRiders.forEach(function (rw) {
        var rCode = typeof rw === 'object' && rw ? String(rw.code || '') : '';
        var rName = typeof rw === 'object' && rw ? String(rw.name || '') : String(rw || '');
        var matchedOpt = optProds.find(function (op) {
          var opCode = String(op.productCode || op.planCode || '');
          var opName = String(op.productName || op.planName || '');
          if (rCode && opCode && opCode.toLowerCase() === rCode.toLowerCase()) return true;
          if (rName && opName && normalizeTextToken(opName).indexOf(normalizeTextToken(rName)) !== -1) return true;
          return false;
        });
        if (matchedOpt) {
          selectList.push({
            productCode: matchedOpt.productCode || matchedOpt.planCode,
            planCode: matchedOpt.planCode || matchedOpt.productCode,
            customerID: 1,
            selectedAttributeList: []
          });
        }
      });

      if (attrList.length > 0 || selectList.length > 0) {
        return callAiaRest('rest/product/queryProducts', {
          proposalId: proposalId,
          productCodeSelectList: selectList,
          customerList: customerList
        }, fetchImpl).then(function (qpRes) {
          var selectedInfos = Array.isArray(qpRes && qpRes.selectedProductCodeInfoList) ? qpRes.selectedProductCodeInfoList : [];
          if (selectedInfos.length > 0) {
            saveRecData.selectRisksArr = selectedInfos;
          }
          return selectedInfos;
        });
      }
      return [];
    }).then(function () {
      onProgress(3, '正在试算保费与利益演示...');

      // Step 3: 查询险种输入控制位并计算保费
      return callAiaRest('rest/riderInfo/querySelectedRider', {
        proposalId: proposalId,
        customerList: customerList
      }, fetchImpl).then(function (riderRes) {
        var amounts = Array.isArray(riderRes && (riderRes.planAmounts || riderRes.returnAmounts))
          ? (riderRes.planAmounts || riderRes.returnAmounts)
          : [];
        var calcList = amounts.map(function (el, idx) {
          var sn = el.sn || String(idx + 1).padStart(2, '0');
          var isMain = sn === '01' || el.isMainPlan === 'Y' || idx === 0;
          var itemEntry = {
            sn: sn,
            planCode: el.planCode || '',
            packageCode: el.packageCode || primaryItem.productCode || '',
            customerNum: el.customerNum || 1,
            payMode: 'A'
          };
          if (isMain) {
            if (primaryItem.amountMode === 'premium' || el.preniumEnable === 'Y') {
              itemEntry.modePremium = String(primaryItem.amountValue || primaryItem.estimatedAnnualPremium || 10000);
            } else if (primaryItem.amountMode === 'unit' || el.unitEnable === 'Y') {
              itemEntry.unit = String(primaryItem.amountValue || 1);
            } else if (el.coverageEnable !== 'N') {
              itemEntry.coverage = String(primaryItem.amountValue || 500000);
            }
          } else {
            var rdCfg = (Array.isArray(primaryItem.riders) ? primaryItem.riders : []).find(function (r) {
              return typeof r === 'object' && r && (r.code === el.planCode || r.code === el.productCode);
            });
            if (rdCfg && Number(rdCfg.amountValue || rdCfg.defaultAmount) > 0) {
              var rdAmt = String(rdCfg.amountValue || rdCfg.defaultAmount);
              if (el.preniumEnable === 'Y') itemEntry.modePremium = rdAmt;
              else if (el.coverageEnable === 'Y') itemEntry.coverage = rdAmt;
            }
          }
          return itemEntry;
        });

        return callAiaRest('rest/premium/premiumCalculate', {
          proposalId: proposalId,
          payMode: 'A',
          goodStart: '',
          filler: '',
          actid: '',
          dummyCode: '',
          activityType: '',
          mainPolicyNum: '',
          customerList: customerList,
          premiumCalculateList: calcList
        }, fetchImpl);
      });
    }).then(function (premRes) {
      if (premRes && premRes.pendFlag && String(premRes.pendFlag) === 'Y' && premRes.pendMsg) {
        throw new Error('试算触发核保提示：' + premRes.pendMsg);
      }
      var calcPlanList = Array.isArray(premRes && premRes.planList) ? premRes.planList : [];

      return callAiaRest('rest/calculate/calculateBenefit', {
        proposalId: proposalId,
        payMode: 'A',
        benefitPreview: 'Y',
        planList: calcPlanList,
        customerList: customerList
      }, fetchImpl).then(function (benRes) {
        saveRecData.calculateBenefitA = Object.assign({ proposalId: proposalId }, benRes || {});
        onProgress(4, '正在生成建议书...');

        return callAiaRest('rest/proposal/saveProposal', {
          source: 'newsis',
          goodStart: '',
          isSatff: '',
          proposalList: [{
            proposalId: proposalId,
            groupId: groupId,
            payMode: 'A',
            stepNum: 4,
            customerList: customerList,
            planList: calcPlanList,
            remark: saveRecData.remark || '',
            applyDate: ctx.applyDate,
            dummyCode: '',
            activityType: '',
            mainPolicyNum: '',
            actid: '',
            svg: 'true'
          }]
        }, fetchImpl).then(function (finalRes) {
          saveRecData.resultList = (finalRes && finalRes.resultList) || [];
          saveRecData.planList = calcPlanList;
          try {
            if (typeof localStorage !== 'undefined' && localStorage) {
              localStorage.setItem('saveRecommendationData', JSON.stringify(saveRecData));
              localStorage.removeItem('saveRecommendationDataList');
              localStorage.removeItem('directData');
            }
          } catch (e) {}

          var targetUrl = '/NewSIS/SIS/web/profitDemo/recommendation-new-multiple.html';
          return {
            ok: true,
            proposalId: proposalId,
            groupId: groupId,
            allCost: premRes && premRes.allCost ? premRes.allCost : null,
            redirectUrl: targetUrl
          };
        });
      });
    });
  }

  var api = {
    CATALOG_CACHE_KEY: CATALOG_CACHE_KEY,
    RELATION_MAP: RELATION_MAP,
    OCCUPATION_PRESETS: OCCUPATION_PRESETS,
    resolveRelationMeta: resolveRelationMeta,
    resolveOccupation: resolveOccupation,
    readCachedCatalog: readCachedCatalog,
    scanAndCacheCatalog: scanAndCacheCatalog,
    recordRiderSnapshot: recordRiderSnapshot,
    buildCustomerRecords: buildCustomerRecords,
    generateProposalDirectly: generateProposalDirectly
  };

  if (typeof root !== 'undefined') {
    root.WonderSIS = root.WonderSIS || {};
    root.WonderSIS.AiaDirectProposal = api;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
