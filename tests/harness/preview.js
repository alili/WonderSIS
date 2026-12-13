(function () {
  'use strict';

  var mount = document.getElementById('previewMount');
  var switcher = document.getElementById('previewSwitcher');
  var WS = window.WonderSIS;
  window.__wsPoiUrl = '../../src/poi/index.html?embed=1';

  function buildFixtureBTableHtml() {
    var rows = [];
    for (var y = 1; y <= 75; y++) {
      var age = 29 + y;
      var annPrem = y <= 3 ? 300000 : 0;
      var cumPrem = Math.min(3, y) * 300000;
      var dCV, gCV;
      if (y === 1) { dCV = 64341; gCV = 61200; }
      else if (y === 2) { dCV = 172179; gCV = 160000; }
      else if (y === 3) { dCV = 331482; gCV = 310000; }
      else if (y === 4) { dCV = 353572; gCV = 330000; }
      else if (y === 5) { dCV = 650366; gCV = 607500; }
      else if (y === 6) { dCV = 947378; gCV = 890000; }
      else if (y === 7) { dCV = 975228; gCV = 905000; }
      else if (y === 75) { dCV = 7135567; gCV = 2943600; }
      else {
        var t = (y - 7) / (75 - 7);
        dCV = Math.round(975228 * Math.pow(7135567 / 975228, t));
        gCV = Math.round(905000 * Math.pow(2943600 / 905000, t));
      }
      var dDeath = Math.max(dCV, Math.round(cumPrem * 1.6));
      var gDeath = Math.max(gCV, Math.round(cumPrem * 1.6));
      rows.push(
        '<tr py="' + y + '" attage="' + age + '"><td>' + y + '</td><td>' + age + '</td><td>' +
        annPrem.toLocaleString('en-US', { minimumFractionDigits: 2 }) + '</td><td>' +
        cumPrem.toLocaleString('en-US', { minimumFractionDigits: 2 }) + '</td><td>' +
        dDeath.toLocaleString('en-US') + '</td><td>' + dCV.toLocaleString('en-US') + '</td><td>10,000</td><td>40,000</td><td>' +
        Math.max(0, dCV - gCV).toLocaleString('en-US') + '</td><td>' + gDeath.toLocaleString('en-US') + '</td><td>' +
        gCV.toLocaleString('en-US') + '</td><td>' + gDeath.toLocaleString('en-US') + '</td><td>' +
        gCV.toLocaleString('en-US') + '</td><td>0</td><td>0</td><td>0</td><td>' +
        gDeath.toLocaleString('en-US') + '</td><td>' + gCV.toLocaleString('en-US') + '</td></tr>'
      );
    }

    return '<table style="width: 299%;"><thead>' +
      '<tr><th rowspan="2">保单年度</th><th rowspan="2">被保险人年龄</th><th rowspan="2">当年度保险费</th><th rowspan="2">累计保险费</th><th colspan="7">红利利益演示</th><th colspan="7">保证利益演示</th></tr>' +
      '<tr><th>总身故保险金</th><th>总退保金（总现金价值）</th><th>当年度增额红利</th><th>累计增额红利</th><th>累计增额红利的现金价值</th><th>保证利益_身故保险金</th><th>保证利益_退保金（现金价值）</th><th>总身故保险金</th><th>总退保金（总现金价值）</th><th>当年度增额红利</th><th>累计增额红利</th><th>累计增额红利的现金价值</th><th>保证利益_身故保险金</th><th>保证利益_退保金（现金价值）</th></tr>' +
      '</thead><tbody class="myRedActive" style="width: 100%">' + rows.join('') + '</tbody></table>';
  }

  function buildFixtureATableHtml() {
    var rows = [];
    var cumDiv = 0;
    var cumGuar = 0;
    for (var y = 1; y <= 36; y++) {
      var age = 51 + y;
      var annPrem = y === 1 ? '1,510,731.50' : '0.00';
      var cumPrem = '1,510,731.50';
      if (y === 1) {
        rows.push('<tr py="1" attage="52"><td>1</td><td>52</td><td>1,510,731.50</td><td>1,510,731.50</td><td>66</td><td>66</td><td>16,991</td><td>1,043,681</td><td>1,528,860</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,043,681</td><td>0</td><td>0</td><td>1,026,690</td><td>1,510,732</td><td>0</td><td>0</td><td>0</td><td>0</td><td>1,026,690</td></tr>');
      } else if (y === 9) {
        cumDiv = 208005; cumGuar = 192000;
        rows.push('<tr py="9" attage="60"><td>9</td><td>60</td><td>0.00</td><td>1,510,731.50</td><td>73</td><td>625</td><td>162,210</td><td>1,590,120</td><td>1,590,121</td><td>46,217</td><td>26,410</td><td>72,626</td><td>208,005</td><td>1,798,125</td><td>0</td><td>0</td><td>1,427,910</td><td>1,427,910</td><td>42,000</td><td>24,000</td><td>66,000</td><td>192,000</td><td>1,619,910</td></tr>');
      } else if (y === 36) {
        rows.push('<tr py="36" attage="87"><td>36</td><td>87</td><td>0.00</td><td>1,510,731.50</td><td>101</td><td>2,961</td><td>2,961</td><td>8,461</td><td>8,461</td><td>69,224</td><td>39,557</td><td>108,781</td><td>2,545,025</td><td>2,545,025</td><td>0</td><td>0</td><td>5,500</td><td>5,500</td><td>45,500</td><td>26,000</td><td>71,500</td><td>1,979,500</td><td>1,979,500</td></tr>');
      } else {
        var dAnn = y >= 7 ? Math.round(67687 + (y - 7) * 1417) : 0;
        var gAnn = y >= 7 ? (y < 9 ? 63000 : 66185) : 0;
        cumDiv += dAnn; cumGuar += gAnn;
        var dCv = y < 9 ? 1100000 + y * 65000 : Math.max(8461, Math.round(1590120 - (y - 9) * 58000));
        var gCv = y < 9 ? 1050000 + y * 55000 : Math.max(5500, Math.round(1427910 - (y - 9) * 52000));
        rows.push('<tr py="' + y + '" attage="' + age + '"><td>' + y + '</td><td>' + age + '</td><td>' + annPrem + '</td><td>' + cumPrem + '</td><td>70</td><td>' + (y * 68) + '</td><td>' + (y * 12000) + '</td><td>' + dCv.toLocaleString('en-US') + '</td><td>' + dCv.toLocaleString('en-US') + '</td><td>' + Math.round(dAnn * 0.64).toLocaleString('en-US') + '</td><td>' + Math.round(dAnn * 0.36).toLocaleString('en-US') + '</td><td>' + dAnn.toLocaleString('en-US') + '</td><td>' + cumDiv.toLocaleString('en-US') + '</td><td>' + (dCv + cumDiv).toLocaleString('en-US') + '</td><td>0</td><td>0</td><td>' + gCv.toLocaleString('en-US') + '</td><td>' + gCv.toLocaleString('en-US') + '</td><td>' + Math.round(gAnn * 0.64).toLocaleString('en-US') + '</td><td>' + Math.round(gAnn * 0.36).toLocaleString('en-US') + '</td><td>' + gAnn.toLocaleString('en-US') + '</td><td>' + cumGuar.toLocaleString('en-US') + '</td><td>' + (gCv + cumGuar).toLocaleString('en-US') + '</td></tr>');
      }
    }

    return '<table style="width: 299%;"><thead>' +
      '<tr><th rowspan="3">保单年度</th><th rowspan="3">被保险人年龄</th><th rowspan="3">当年度保险费</th><th rowspan="3">累计保险费</th><th colspan="10">红利利益演示</th><th colspan="9">保证利益演示</th></tr>' +
      '<tr><th rowspan="2">当年度增额红利</th><th rowspan="2">累计增额红利</th><th rowspan="2">累计增额红利的现金价值</th><th rowspan="2">总退保给付（总现金价值）</th><th rowspan="2">总身故给付</th><th colspan="2">年金/满期金</th><th rowspan="2">当年度总年金/满期金给付</th><th rowspan="2">累计总年金/满期金给付</th><th rowspan="2">生存总利益</th><th rowspan="2">当年度增额红利</th><th rowspan="2">累计增额红利</th><th rowspan="2">退保金（现金价值）</th><th rowspan="2">身故保险金</th><th colspan="2">年金/满期金</th><th rowspan="2">当年度年金/满期金</th><th rowspan="2">累计年金/满期金</th><th rowspan="2">生存总利益</th></tr>' +
      '<tr><th>当年度总生存年金/满期金给付</th><th>当年度总享老年金/满期金给付</th><th>当年度生存年金/满期金</th><th>当年度享老年金/满期金</th></tr>' +
      '</thead><tbody class="myRedActive" style="width: 100%">' + rows.join('') + '</tbody></table>';
  }

  function buildSidebar(withSteps, activeStep) {
    var left = '<div class="left_bar_lef divleft headUl"><ul class="left-header">' +
      '<li class="logoArea"><strong style="color:#C8102E;font-size:15px;">AIA</strong></li>' +
      '<li class="creatNewSis left-header bg_orange"><p>新建建议书</p></li>' +
      '<li class="remittanceExpress left-header"><p>产品直通车</p></li>' +
      '<li class="myNewSis left-header"><p>我的建议书</p></li>' +
      '<li class="myCustomer1 left-header"><p>我的客户</p></li>' +
      '</ul><a id="cancelAction" href="#">注销</a></div>';
    if (withSteps) {
      var cur = activeStep || 1;
      var arrowSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round"><path d="M10 3L5 8l5 5"/></svg>'
      );
      var steps = ['客户信息', '产品选择', '利益演示', '建议书'];
      var itemsHtml = steps.map(function (label, idx) {
        var stepNum = idx + 1;
        var isCur = stepNum === cur;
        var divAttr = isCur ? ' class="bor_red"' : '';
        var spanAttr = isCur ? ' class="font-bla"' : '';
        var trailing = idx < steps.length - 1 ? '<p></p>' : '';
        return '<li><div' + divAttr + '><span' + spanAttr + '>' + stepNum + '</span><h6>' + label + '</h6></div>' + trailing + '</li>';
      }).join('');
      left += '<div class="left_bar_rig divleft"><p class="pad40"><img src="' + arrowSvg + '" width="15" class="toubao_arr_left cursor"></p><ul>' +
        itemsHtml + '</ul></div>';
    }
    return '<div class="left_bar" style="width: 16%;">' + left + '</div>';
  }

  function renderProposalScene(which) {
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = '';
    document.body.style.width = '100%';
    document.body.style.height = '100%';
    document.body.style.position = 'fixed';
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.wsPage = 'proposal-view';

    var metaTitle = which === 'proposal-a'
      ? '友邦传世鑫选年金保险（分红型）'
      : '友邦传世盈佳珍藏版终身寿险（分红型）';
    var insured = which === 'proposal-a'
      ? { name: '王测试', gender: '男', age: '52岁' }
      : { name: '李先生', gender: '男', age: '30岁' };
    try {
      sessionStorage.setItem('ws_meta_' + (window.location.search || window.location.pathname || 'default'), JSON.stringify({
        title: metaTitle,
        insured: insured
      }));
    } catch (e) {}

    var tableHtml = which === 'proposal-a' ? buildFixtureATableHtml() : buildFixtureBTableHtml();
    var activeTabStyle = 'border-bottom: 2px solid rgb(217, 74, 118); background: rgb(178, 179, 180); color: rgb(255, 255, 255);';
    mount.innerHTML = buildSidebar(false).replace('style="width: 16%;"', 'style="width: 8%;"') +
      '<div class="tableSwitch_big allContain" style="left: 10%; z-index: 144; padding-top: 0px; width: 88%;"><div class="tableSwitch"><ul class="cle">' +
      '<li id="wsTabCover">首页</li><li>客户信息</li><li id="newBzlybzjezyId">保障利益摘要</li>' +
      '<li id="bzlytitId" style="' + activeTabStyle + '">保障利益表</li>' +
      '<li class="jkyx-title">友邦友享</li><li id="briefIntroduction">公司简介</li><li>保险条款</li>' +
      '</ul></div></div>' +
      '<div id="newContain" class="contain widthContain allContain" style="width: 88%; z-index: 13; padding-top: 0px; margin-left: 115.188px;">' +
      '<div id="wsCoverTab" class="font_cen content" style="display: none; position: relative; margin-bottom: 10px; background: #fff; padding-top: 32px;">' +
      '<div id="first_re_pad" style="padding: 36px 40px; text-align: left;">' +
      '<div id="jysfmId" style="background: #FFFDFC; border: 1px solid #E6E4E0; border-radius: 16px; padding: 36px; margin-bottom: 20px;">' +
      '<div style="font-size: 12px; font-weight: 700; color: #C8102E; letter-spacing: 0.08em;">AIA CHINA · PERSONAL WEALTH PROPOSAL</div>' +
      '<h2 style="margin: 10px 0 8px; font-size: 26px; color: #141821;">' + metaTitle + '</h2>' +
      '<p style="color: #525866; font-size: 14px; margin: 0;">被保险人：' + insured.name + '（' + insured.gender + ' · ' + insured.age + '）</p>' +
      '</div>' +
      '<div class="riskPrompt" style="font-size: 12px; color: #6B7280; background: #FAF9F7; padding: 14px 18px; border-radius: 10px; border: 1px solid #EEECE8;">' +
      '重要提示：分红利益演示基于精算假设，红利分配是不确定的，实际给付以保单合同条款为准。' +
      '</div></div></div>' +
      '<div id="bzlybgId" class="content" style="display: block; background-color: rgb(255, 255, 255);">' +
      '<div id="lyysTableId" class="newPage2"><div class="in-content">' +
      '<div class="newTitle title martop15">保险利益演示表</div>' +
      '<div class="mylycx_0"><div class="mytable">' + tableHtml + '</div></div>' +
      '</div></div></div>' +
      '<div class="print_div">' +
      '<a href="#qr" style="color:#fff;padding:6px 12px;text-decoration:none;">生成二维码</a>' +
      '<a href="#print" style="color:#fff;padding:6px 12px;text-decoration:none;">打印</a>' +
      '<a href="#save" style="color:#fff;padding:6px 12px;text-decoration:none;">保存为模板</a>' +
      '<a href="#edit" style="color:#fff;padding:6px 12px;text-decoration:none;">修改</a>' +
      '<a href="#back" style="color:#fff;padding:6px 12px;text-decoration:none;">返回</a>' +
      '</div></div>';

    var tabCover = document.getElementById('wsTabCover');
    var tabBenefit = document.getElementById('bzlytitId');
    var panelCover = document.getElementById('wsCoverTab');
    var panelBenefit = document.getElementById('bzlybgId');
    if (tabCover && tabBenefit && panelCover && panelBenefit) {
      tabCover.addEventListener('click', function () {
        tabCover.setAttribute('style', activeTabStyle);
        tabBenefit.setAttribute('style', '');
        panelCover.style.display = 'block';
        panelBenefit.style.display = 'none';
      });
      tabBenefit.addEventListener('click', function () {
        tabBenefit.setAttribute('style', activeTabStyle);
        tabCover.setAttribute('style', '');
        panelBenefit.style.display = 'block';
        panelCover.style.display = 'none';
      });
    }

    if (WS.CreationEnhancer && typeof WS.CreationEnhancer.enhanceLeftRail === 'function') {
      WS.CreationEnhancer.enhanceLeftRail();
    }
    if (WS.PolicyReviewEnhancer) {
      WS.PolicyReviewEnhancer.init('proposal-view');
    }

    WS.Settings.loadSettings().then(function (s) {
      WS.BenefitTableEnhancer.init(s);
    });
  }

  function renderLoginScene() {
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = '';
    document.body.style.position = '';
    document.body.style.width = '';
    document.body.style.height = '100%';
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.wsPage = 'login';
    mount.innerHTML = '<div class="login_head"><img src="../../icons/icon48.png" alt="AIA"></div>' +
      '<div class="login_container"><div class="login_cont" style="height:320px;">' +
      '<div class="login_cont_left"><p>欢迎来到</p><p class="en_word">SIS</p><p>全面建议书系统</p></div>' +
      '<div class="login_cont_right">' +
      '<p><input autocomplete="off" id="userNumberId" type="text" placeholder="用户代码"></p>' +
      '<p><input autocomplete="off" id="userPasswordId" type="password" placeholder="请输入密码"></p>' +
      '<p><select id="userCompanyId" class="rowNone"><option value="">请选择分公司</option><option value="1186">北京</option><option value="0986">上海</option><option value="1086">深圳</option></select><img alt="" src="../../icons/icon16.png"></p>' +
      '<p style="height: 45px;"><button id="login_vercode" type="button" class="login_vercode" style="display: none;"></button><input autocomplete="" id="verificationCode" type="text" placeholder="请输入验证码" style="display: none;"></p>' +
      '</div>' +
      '<div class="login_cont_box"><div class="login_btn cursor">登录</div><div class="staffLogin cursor">NT账号登录</div></div>' +
      '<div style="width:500px;margin:55% auto;padding:20px 0;text-align: center;">' +
      '<a href="#icp">沪ICP备16047549号-2</a> · <a href="#beian">沪公网安备 31010902003089号</a>' +
      '</div>' +
      '</div></div>';
    WS.LoginEnhancer.init();
  }

  function homeBadgeSvg(bg, path) {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<circle cx="32" cy="32" r="30" fill="' + bg + '"/>' +
      '<path d="' + path + '" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function renderHomeScene() {
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = 'logo_bg';
    document.body.style.position = '';
    document.body.style.width = '';
    document.body.style.height = '';
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.wsPage = 'home';

    var logoSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 28"><text x="46" y="21" text-anchor="middle" fill="#ffffff" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="20">AIA</text></svg>'
    );
    var icon1 = homeBadgeSvg('#C8102E', 'M22 20h14l6 6v18H22z M36 20v6h6 M26 32h12 M26 38h8');
    var icon2 = homeBadgeSvg('#0B5CAB', 'M22 20h20v18H22z M26 42h12 M26 26h12 M28 38l-3 4 M36 38l3 4');
    var icon3 = homeBadgeSvg('#EA7B0C', 'M20 24h10l3 3h11v17H20z M27 34h10');
    var icon4 = homeBadgeSvg('#7C195C', 'M30 28a6 6 0 1 0 0 .01z M21 44c1.5-5 5-7 9-7s7.5 2 9 7 M39 29l6 6');

    mount.innerHTML =
      '<div class="logo_head"><img src="' + logoSvg + '" alt="AIA" width="6%"></div>' +
      '<div class="landing_page"><div class="landing_page_cont">' +
      '<ul class="cle" style="width: 800px;">' +
      '<li class="fl font_cen" style="width: 24.7%; margin-right: 20px;">' +
      '<img src="' + icon1 + '" alt="" width="40%">' +
      '<h6 class="font_cen">新建建议书</h6>' +
      '<p class="pad20_40" style="height: 34px;">本月新建数量:<span class="createRe">665</span></p>' +
      '</li>' +
      '<li class="fl font_cen deletBus" style="width: 24.7%; margin-right: 20px;">' +
      '<img src="' + icon2 + '" alt="" width="40%">' +
      '<h6 class="font_cen">产品直通车</h6>' +
      '<p class="pad20_40" style="height: 34px;">最热门产品:<span class="productMo">传世盈佳</span></p>' +
      '</li>' +
      '<li class="fl font_cen" style="width: 24.7%; margin-right: 20px;">' +
      '<img src="' + icon3 + '" alt="" width="40%">' +
      '<h6 class="font_cen">我的建议书</h6>' +
      '<p class="pad20_40" style="height: 34px;">进行中建议书数量:<span class="myRe">1966</span></p>' +
      '</li>' +
      '<li class="fl font_cen" style="width: 24.7%; margin-right: 0px;">' +
      '<img src="' + icon4 + '" alt="" width="40%">' +
      '<h6 class="font_cen">我的客户</h6>' +
      '<p class="pad20_40" style="height: 34px;">本月新增客户数量:<span class="myCu">165</span></p>' +
      '</li>' +
      '</ul></div></div>';
    if (WS.PolicyReviewEnhancer) {
      WS.PolicyReviewEnhancer.init('home');
    }
  }

  function renderCustomerScene() {
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = '';
    document.body.style.width = '100%';
    document.body.style.height = '100%';
    document.body.style.position = 'fixed';
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.wsPage = 'step-customer';

    var arrowDown = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="#6B7280" stroke-width="1.8" stroke-linecap="round"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>'
    );
    var closeSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 14 14" fill="none" stroke="#9CA3AF" stroke-width="1.8" stroke-linecap="round"><path d="M3 3l8 8M11 3l-8 8"/></svg>'
    );
    var tipSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18"><circle cx="9" cy="9" r="8" fill="#6B7280"/><text x="9" y="13" text-anchor="middle" fill="#fff" font-size="11" font-weight="700" font-family="Arial">i</text></svg>'
    );

    mount.innerHTML = buildSidebar(true, 1) +
      '<div class="contain2 allContain" style="position: fixed; margin-left: 230.391px;"><div class="main_contain main_contain_big">' +
      '<div class="man_news marbot10"><h4 class="marbot10">投保人信息</h4>' +
      '<table class="td_pad20_0 pad0_20 toubao_man bor_bot"><tbody>' +
      '<tr>' +
      '<td width="12%">姓名<span class="color_red">*</span></td>' +
      '<td width="40%" style="position:relative"><input id="userNameId" maxlength="25" type="text" class="wid60_per" placeholder="请输入姓名"></td>' +
      '<td width="12%">生日<span class="color_red">*</span></td>' +
      '<td width="40%"><input id="test1" class="layui-input wid48_per mbsc-comp" readonly type="text" placeholder="yyyy-mm-dd" style="pointer-events: auto;"><input id="userAgeId" type="tel" class="marlef10 marrig6 wid37_per" maxlength="3" placeholder="请输入年龄">周岁</td>' +
      '</tr>' +
      '<tr>' +
      '<td width="12%">性别<span class="color_red">*</span></td>' +
      '<td id="userSexId"><input type="radio" name="3" id="t_m"><label class="mar0_10" for="t_m">男</label><input type="radio" name="3" id="t_f"><label class="mar0_10" for="t_f">女</label></td>' +
      '<td width="6%"><div style="display: block;" class="jobTd">职业<span class="color_red">*</span></div></td>' +
      '<td><div style="display: block;" class="jobTdInput"><div class="job-closed tbrJobClosed"><a href="#"><img src="' + closeSvg + '" alt=""></a></div><input id="jobId1" type="text" class="job_alert1 wid57_per" placeholder="填写职业名称"><input id="jobId" readonly type="text" class="job_alert btn_bg_gray wid30_per" placeholder="职业代码"><span style="position:relative;display:inline-block;"><img src="' + tipSvg + '" width="18" class="tip"></span></div></td>' +
      '</tr></tbody></table>' +
      '<table class="td_pad20_0 pad0_20 toubao_man bor_bot"><tbody><tr>' +
      '<td style="width: 12%;">客群</td>' +
      '<td style="width: 40%;"><div class="customer_group_content"><p class="customer_group_content_text">请选择客群</p><img src="' + arrowDown + '" alt="" width="12"></div><div class="customer_group_del">客群画像概览</div></td>' +
      '<td style="width: 12%;" class="customer_act_class">活动</td>' +
      '<td style="width: 40%;"><div class="customer_act_content customer_act_class"><p class="customer_act_content_text">普通规则</p><img src="' + arrowDown + '" alt="" width="12"></div><span class="write_more" style="float: right;"><img src="' + arrowDown + '" alt="" width="16">填写更多</span></td>' +
      '</tr></tbody></table></div>' +
      '<div class="man_news marbot10"><h4 class="marbot10">被保人信息</h4>' +
      '<table class="td_pad20_0 pad0_20 toubao_man1 bor_bot"><tbody>' +
      '<tr><td width="12%">被保人与<br/>投保人关系<span class="color_red">*</span></td><td id="customerRelationId" colspan="3">' +
      '<input id="relatin_b_0" type="radio" datacname="本人" class="marlef10" name="4"><label for="relatin_b_0" class="mar0_10">本人</label>' +
      '<input id="relatin_b_1" type="radio" datacname="父母" class="marlef10" name="4"><label for="relatin_b_1" class="mar0_10">父母</label>' +
      '<input id="relatin_b_2" type="radio" datacname="配偶" class="marlef10" name="4"><label for="relatin_b_2" class="mar0_10">配偶</label>' +
      '<input id="relatin_b_3" type="radio" datacname="子女" class="marlef10" name="4"><label for="relatin_b_3" class="mar0_10">子女</label>' +
      '<input id="relatin_b_4" type="radio" datacname="其他" class="marlef10" name="4"><label for="relatin_b_4" class="mar0_10">其他</label>' +
      '<span id="customerRelationIdTip" style="color: #c20430">*请先选择与投保人关系</span>' +
      '</td></tr>' +
      '<tr class="tr1"><td width="12%">姓名<span class="color_red">*</span></td><td width="40%" style="position:relative"><input id="bbrNameId" maxlength="25" type="text" class="wid60_per" placeholder="请输入姓名"></td><td width="12%">生日<span class="color_red">*</span></td><td width="40%"><input id="test2" class="layui-input wid48_per mbsc-comp" type="text" readonly placeholder="yyyy-mm-dd" style="pointer-events: auto;"><input id="bbrAgeId" type="tel" class="wid37_per marlef10 marrig6" maxlength="3" placeholder="请输入年龄">周岁</td></tr>' +
      '<tr><td width="6%">性别<span class="color_red">*</span></td><td id="bbruserSexId"><input type="radio" name="1" id="b_m"><label class="mar0_10" for="b_m">男</label><input type="radio" name="1" id="b_f"><label class="mar0_10" for="b_f">女</label></td>' +
      '<td width="6%"><div class="jobTd" style="display: block;">职业<span class="color_red">*</span></div></td>' +
      '<td><div class="jobTdInput" style="display: block; z-index: 2;"><div class="job-closed bbrJobClosed"><a href="#"><img src="' + closeSvg + '" alt=""></a></div><input id="bbrjobId1" type="text" class="job_alert1 wid57_per" placeholder="填写职业名称"><input id="bbrjobId" readonly type="text" class="job_alert btn_bg_gray wid30_per" placeholder="职业代码"><span style="position:relative;display:inline-block;"><img src="' + tipSvg + '" width="18" class="tip"></span></div></td></tr>' +
      '</tbody></table>' +
      '<p class="font_rig padrig30 mar10_0 padbot20"><span class="write_more1"><img src="' + arrowDown + '" alt="" width="16">填写更多</span></p></div>' +
      '<div class="man_news marbot30"><h4 class="marbot20">说明</h4>' +
      '<div id="boolBank" class="pad0_20" style="width: 45%;float: left"><p class="padbot20 padlef20">说明<span class="color_red">*</span><input id="bbrRemarkId" type="text" checked="checked" class="marlef10 wid70_per marlef38" placeholder="填写备注说明,方便以后查找" maxlength="200"></p></div>' +
      '<div class="pad0_20" style="width: 40%;float: left"><p style="position: relative;">申请日期<span class="color_red">*</span><input id="test3" class="layui-input marlef10 wid65_per marlef38 mbsc-comp" readonly type="text" value="2027-01-01"></p></div>' +
      '</div>' +
      '<p class="font_rig"><a class="display_inline next_tap next_tap_bg">下一步</a></p>' +
      '</div></div>';

    // Simulate AIA createRecommendationIndex.js relation radio sync & disabled state
    var relRadios = document.querySelectorAll('#customerRelationId input[name="4"]');
    var insuredIds = ['bbrNameId', 'test2', 'bbrAgeId', 'b_m', 'b_f', 'bbrjobId1', 'bbrjobId'];
    relRadios.forEach(function (r) {
      r.addEventListener('change', function () {
        var tip = document.getElementById('customerRelationIdTip');
        if (tip) tip.style.display = 'none';
        var isSelf = r.id === 'relatin_b_0';
        insuredIds.forEach(function (fid) {
          var f = document.getElementById(fid);
          if (f) f.disabled = isSelf;
        });
        if (isSelf) {
          document.getElementById('bbrNameId').value = document.getElementById('userNameId').value || '';
          document.getElementById('test2').value = document.getElementById('test1').value || '';
          document.getElementById('test2').style.pointerEvents = 'none';
          document.getElementById('bbrAgeId').value = document.getElementById('userAgeId').value || '';
          document.getElementById('b_m').checked = document.getElementById('t_m').checked;
          document.getElementById('b_f').checked = document.getElementById('t_f').checked;
          document.getElementById('bbrjobId1').value = document.getElementById('jobId1').value || '';
          document.getElementById('bbrjobId').value = document.getElementById('jobId').value || '';
        } else {
          document.getElementById('bbrNameId').value = '';
          document.getElementById('test2').value = '';
          document.getElementById('test2').style.pointerEvents = 'auto';
          document.getElementById('bbrAgeId').value = '';
          document.getElementById('b_m').checked = false;
          document.getElementById('b_f').checked = false;
          document.getElementById('bbrjobId1').value = '';
          document.getElementById('bbrjobId').value = '';
        }
      });
    });

    function attachOccupationGuard(nameId, codeId) {
      var nameEl = document.getElementById(nameId);
      var codeEl = document.getElementById(codeId);
      if (!nameEl || !codeEl) return;
      nameEl.addEventListener('input', function () {
        setTimeout(function () {
          codeEl.value = '';
        }, 0);
      });
      nameEl.addEventListener('blur', function () {
        if (!codeEl.value && nameEl.value) {
          nameEl.value = '';
          codeEl.value = '';
        }
      });
    }
    attachOccupationGuard('jobId1', 'jobId');
    attachOccupationGuard('bbrjobId1', 'bbrjobId');

    WS.CreationEnhancer.init('step-customer');
  }

  function renderProductScene() {
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = '';
    document.body.style.position = '';
    document.body.style.width = '';
    document.body.style.height = '';
    document.body.style.overflow = '';
    document.documentElement.dataset.wsPage = 'step-product';

    var chevronSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="#6B7280" stroke-width="1.8" stroke-linecap="round"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>'
    );
    var catIconSvg = function (d) {
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" fill="none" stroke="#d31145" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'
      );
    };
    var catData = {
      CATEG_0007: {
        items: [
          { code: 'G_PPB', type: 'G', name: '个人养老金产品组', height: 106, subs: ['优享未来（2025）A款', '优享年年（2025）A款', '友邦利享年年2026年金保险（分红型）'] }
        ],
        spacers: 2
      },
      CATEG_0008: {
        items: [
          { code: 'DMSD', type: 'NP', name: '友邦安康系列特定疾病保险', height: 111 },
          { code: 'G_A65TLB', type: 'G', name: '百倍安欣（精英版）', height: 111, subs: ['友邦百倍安欣（精英版）定期寿险'] },
          { code: 'G_RPICB2', type: 'G', name: '全佑惠选2024', height: 111, subs: ['友邦全佑惠选（2024）重大疾病保险'] },
          { code: 'G_PHCIB', type: 'G', name: '如意悠享（B款）重大疾病', height: 111, subs: ['友邦如意悠享（B款）重疾'] },
          { code: 'G_PLTCB', type: 'G', name: '康逸长期护理', height: 111, subs: ['友邦康逸（B款）长期护理保险'] },
          { code: 'G_PSIOB', type: 'G', name: '友如意星悦版', height: 111, subs: ['友邦友如意星悦版重大疾病保险'] },
          { code: 'G_PSIOB1', type: 'G', name: '友如意安心版', height: 111, subs: ['友邦友如意安心版重大疾病保险'] },
          { code: 'G_QAUWT', type: 'G', name: '欣悦两全', height: 111, subs: ['友邦欣悦两全保险'] }
        ],
        spacers: 1
      },
      CATEG_0009: {
        items: [
          { code: 'R88DF', type: 'NP', name: '友邦盛世稳赢年金保险', height: 111 },
          { code: 'DIYANB', type: 'NP', name: '友邦传世鑫选年金保险（分红型）', height: 111 },
          { code: 'WLABD', type: 'NP', name: '友邦传世颐年年金保险', height: 111 },
          { code: 'G_RHYBN', type: 'G', name: '稳赢人生2026年金', height: 111, subs: ['友邦稳赢人生2026年金保险-独立版'] },
          { code: 'G_ISWLF6', type: 'G', name: '传世盈佳（荣耀版）终身寿', height: 111, subs: ['友邦传世盈佳（荣耀版）终身寿险'] },
          { code: 'G_ISWLS6', type: 'G', name: '传世盈佳珍藏版终身寿险（分红型）', height: 111, subs: ['友邦传世盈佳珍藏版终身寿险（分红型）'] }
        ],
        spacers: 0
      },
      CATEG_0010: {
        items: [
          { code: 'DIYHEM', type: 'NP', name: '友邦传世无忧（2026）高端医疗保险', height: 138 },
          { code: 'G_GMEDM', type: 'G', name: '康惠一家', height: 138, legacyInfo: ['GKH(康惠一家)'] },
          { code: 'G_GMEDG', type: 'G', name: '康惠医疗2025', height: 138, legacyInfo: ['KHG(康惠医疗2025)'] },
          { code: 'G_CANRND', type: 'G', name: '防癌医疗系列', height: 138, legacyInfo: ['CA(友邦防癌医疗)'] }
        ],
        spacers: 2
      }
    };

    mount.innerHTML = buildSidebar(true, 2) +
      '<div class="contain2 allContain" style="padding-top: 0px;">' +
      '<div class="product_contain"><div class="product_show" style="position:relative">' +
      '<ul class="product_sub_tags tags kq_nav new_ul">' +
      '<li data-categorycode="CATEG_0007" class="active"><a><span style="line-height:18px;margin-right:10px">TAX</span>税优</a></li>' +
      '<li data-categorycode="CATEG_0008"><a><span style="background:url(\'' + catIconSvg('<path d="M9 2l6 2.5v4.5c0 3.7-2.6 6.2-6 7-3.4-.8-6-3.3-6-7V4.5L9 2z"/>') + '\') no-repeat center; background-size: cover"></span>保障</a></li>' +
      '<li data-categorycode="CATEG_0009"><a><span style="background:url(\'' + catIconSvg('<circle cx="9" cy="9" r="6"/><path d="M9 5v8M6.5 7.5h5"/>') + '\') no-repeat center; background-size: cover"></span>财富</a></li>' +
      '<li data-categorycode="CATEG_0010"><a><span style="background:url(\'' + catIconSvg('<rect x="3" y="4" width="12" height="10" rx="2"/><path d="M9 6.5v5M6.5 9h5"/>') + '\') no-repeat center; background-size: cover"></span>医疗意外</a></li>' +
      '</ul>' +
      '<div style="padding-top: 20px"><ul class="product_lists product_lists1"></ul></div>' +
      '<div class="font_rig"><a class="display_inline next_tap next_tap_bg proposaLastStep" style="background: #636363;" href="#">上一步</a></div>' +
      '</div></div></div>';

    var listsEl = mount.querySelector('ul.product_lists');
    var catMapByCode = {};

    function renderCategory(code) {
      var cfg = catData[code] || catData.CATEG_0007;
      catMapByCode = {};
      var html = cfg.items.map(function (it) {
        catMapByCode[it.code] = it;
        return '<li data-code="' + it.code + '" data-type="' + it.type + '" style="height: ' + it.height + 'px;">' +
          '<div class="product_txt">' + it.name + '</div>' +
          '<div class="borrr"></div>' +
          '<img src="' + chevronSvg + '" alt="">' +
          '</li>';
      }).join('');
      for (var s = 0; s < (cfg.spacers || 0); s++) {
        var spH = cfg.items[0] ? cfg.items[0].height : 106;
        html += '<li style="background: 0px center transparent; pointer-events: none; height: ' + spH + 'px;"></li>';
      }
      listsEl.innerHTML = html;

      listsEl.querySelectorAll('li[data-code][data-type="G"]').forEach(function (li) {
        li.addEventListener('click', function () {
          var existing = listsEl.querySelector('.product_sub_list');
          var wasActive = li.classList.contains('active');
          if (existing) existing.remove();
          listsEl.querySelectorAll('li').forEach(function (item) {
            item.classList.remove('active');
            item.classList.remove('bg_gray');
          });
          if (wasActive) return;

          var allLis = Array.prototype.slice.call(listsEl.querySelectorAll(':scope > li'));
          var idx = allLis.indexOf(li);
          li.classList.add('active');
          allLis.forEach(function (item) {
            if (item !== li) item.classList.add('bg_gray');
          });

          var itemCfg = catMapByCode[li.getAttribute('data-code')];
          if (!itemCfg) return;
          var subDiv = document.createElement('div');
          subDiv.className = 'product_sub_list product_sub_list_tab';
          if (itemCfg.legacyInfo) {
            subDiv.innerHTML = itemCfg.legacyInfo.map(function (lbl) {
              return '<div class="info"><p class="color_qing" style="margin-bottom: 12px;">自由组合<i class="color_lowred icon icon-wallet"></i></p>' +
                '<a style="display: table-cell;vertical-align: middle;width:1%" class="text_alert">' + lbl + '</a></div>';
            }).join('');
          } else {
            subDiv.innerHTML = '<div style="font-size: 22px;color: #d72857;font-weight: 700;padding: 30px 25px 15px;">主险产品</div>' +
              (itemCfg.subs || []).map(function (subName) {
                return '<div class="product-item-info product-item-info-free">' +
                  '<img class="product-item-bg" src="" alt="">' +
                  '<div class="title-left-free"><div class="wrap">' + subName + '</div></div></div>';
              }).join('');
          }

          var rowEndIdx = Math.min(allLis.length - 1, Math.floor(idx / 3) * 3 + 2);
          var anchor = allLis[rowEndIdx];
          if (anchor && anchor.nextSibling) {
            listsEl.insertBefore(subDiv, anchor.nextSibling);
          } else {
            listsEl.appendChild(subDiv);
          }
        });
      });
    }

    mount.querySelectorAll('ul.product_sub_tags > li').forEach(function (tabLi) {
      tabLi.addEventListener('click', function () {
        mount.querySelectorAll('ul.product_sub_tags > li').forEach(function (t) { t.classList.remove('active'); });
        tabLi.classList.add('active');
        renderCategory(tabLi.getAttribute('data-categorycode'));
      });
    });

    renderCategory('CATEG_0007');
    WS.CreationEnhancer.init('step-product');
  }

  function renderRidersScene(mode) {
    var sceneMode = mode === 'simple' ? 'simple' : 'gz';
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = '';
    document.body.style.width = '100%';
    document.body.style.height = '100%';
    document.body.style.position = 'fixed';
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.wsPage = 'step-riders';

    var arrowDown = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="#6B7280" stroke-width="1.8" stroke-linecap="round"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>'
    );

    function makeDropdownLi(liClass, labelText, options, opts) {
      var o = opts || {};
      var lisHtml = (o.withDummy ? '<li style="display:none"></li>' : '') +
        options.map(function (txt) {
          return '<li data-opt-val="' + txt + '">' + txt + '</li>';
        }).join('');
      return '<li class="' + liClass + '">' +
        '<p class="select_condition">' + labelText + '</p>' +
        '<div class="select_div">' +
        '<input class="test1Tip ' + (o.inputCls || 'test2') + '" readonly value="' + (o.initial || '') + '"' + (o.disabled ? ' disabled' : '') + '>' +
        '<div class="mytest1Box" style="display:none;"><ul class="mytest1">' + lisHtml + '</ul></div>' +
        '<img src="' + arrowDown + '" alt="">' +
        '</div></li>';
    }

    var payOpts = ['交至54周岁', '交至57周岁', '交至59周岁', '交至62周岁', '交至64周岁', '6年交', '8年交', '10年交', '12年交', '15年交', '18年交', '20年交'];
    var drawOpts = [];
    var termOpts = [];
    for (var age = 55; age <= 75; age++) {
      drawOpts.push(age + '周岁');
      termOpts.push('至' + (age + 20) + '周岁');
    }

    var payCodeMap = {
      '交至54周岁': 'A55',
      '交至57周岁': 'A58',
      '交至59周岁': 'A60',
      '交至62周岁': 'A63',
      '交至64周岁': 'A65',
      '6年交': 'D06',
      '8年交': 'D08',
      '10年交': 'D10',
      '12年交': 'D12',
      '15年交': 'D15',
      '18年交': 'D18',
      '20年交': 'D20'
    };
    var attrCombinations = [];
    payOpts.forEach(function (payLabel) {
      var ageEndMatch = /^交至(\d+)周岁$/.exec(payLabel);
      var endAge = ageEndMatch ? parseInt(ageEndMatch[1], 10) : null;
      drawOpts.forEach(function (drawLabel) {
        var drawAge = parseInt(drawLabel, 10);
        if (endAge !== null && drawAge <= endAge) return;
        if (payLabel === '交至54周岁' && drawAge > 70) return;
        var termLabel = '至' + (drawAge + 20) + '周岁';
        attrCombinations.push({
          planCode: 'QPA' + (drawAge + 20) + 'A' + payCodeMap[payLabel],
          attributeArray: [
            { name: '交费期间', value: payLabel },
            { name: '年金开始领取日', value: drawLabel },
            { name: '保险期间', value: termLabel }
          ]
        });
      });
    });

    var simpleHtml = '<div class="select_contain martop20" id="wsSingleAttrCard">' +
      '<ul class="select_lists" id="select_condition_lists">' +
      makeDropdownLi('fl', '交费期间', payOpts, { withDummy: true, inputCls: 'test1' }) +
      makeDropdownLi('fl', '年金开始领取日', drawOpts, { withDummy: true, inputCls: 'test1' }) +
      makeDropdownLi('fl', '保险期间', termOpts, { withDummy: true, inputCls: 'test1' }) +
      '</ul>' +
      '<div class="prev_next_btn"><a class="lastStep" href="#prev">上一步</a><a href="#next">下一步</a></div>' +
      '</div>';

    var gzHtml = '<div class="select_contain" id="wsGzContainer">' +
      '<div class="mainBox select_contain"><div id="DIYANB" class="fujiaItem_0"><div class="bgBox">' +
      '<div class="tipsTitle">主险配置 · 友邦传世鑫选年金保险（分红型）</div>' +
      '<ul class="select_lists mainItem_0 DIYANB">' +
      makeDropdownLi('select_condition_newLi_0', '交费期间', ['趸交', '3年交', '6年交', '10年交', '15年交', '20年交']) +
      makeDropdownLi('select_condition_newLi_1', '保险期间', ['至88周岁', '至105周岁']) +
      makeDropdownLi('select_condition_newLi_2', '年金领取方式', ['年领', '月领']) +
      makeDropdownLi('select_condition_newLi_3', '年金开始领取日', ['第10个保单周年日', '第15个保单周年日', '第20个保单周年日', '40周岁']) +
      '</ul>' +
      '<div class="input_box select_condition_newP_B_0">' +
      '<input class="test1Tip test2 testBF" type="text" placeholder="请输入保额"><span>元</span>' +
      '</div></div></div></div>' +
      '<div class="fujiaTips">可添加附加险（可多选）</div>' +
      '<div class="fujiaContain"><div class="fujiaBox select_contain">' +
      '<div id="ULAP" class="fujiaItem_0">' +
      '<p style="width:13px; margin-right:10px"></p>' +
      '<div class="bgBox"><div class="tipsTitle"><div class="titleText">友邦增利宝（2025）终身寿险（万能型）（组合版）</div></div>' +
      '<ul class="select_lists">' +
      makeDropdownLi('select_condition_newLi_0', '交费期间', ['3年交'], { initial: '3年交', disabled: true }) +
      makeDropdownLi('select_condition_newLi_1', '保险期间', ['终身'], { initial: '终身', disabled: true }) +
      '</ul></div></div>' +
      '<div id="Y23LHR" class="fujiaItem_1">' +
      '<div class="checkBoxBox"><input type="checkbox" checked></div>' +
      '<div class="bgBox"><div class="tipsTitle"><div class="titleText">友邦附加添益(2023)医疗保险住院费用补偿金</div></div>' +
      '<ul class="select_lists">' +
      makeDropdownLi('select_condition_newLi_0', '投保身份', ['以公费医疗或基本医疗保险身份投保', '以非公费医疗且非基本医疗保险身份投保'], { initial: '以公费医疗或基本医疗保险身份投保' }) +
      makeDropdownLi('select_condition_newLi_1', '交费期间', ['1年交'], { initial: '1年交' }) +
      makeDropdownLi('select_condition_newLi_2', '保险期间', ['1年'], { initial: '1年' }) +
      '</ul></div></div>' +
      '<div id="PRWP" class="fujiaItem_2">' +
      '<div class="checkBoxBox"><input type="checkbox"></div>' +
      '<div class="bgBox"><div class="tipsTitle"><div class="titleText">友邦附加豁免保费定期寿险</div></div>' +
      '<ul class="select_lists">' +
      makeDropdownLi('select_condition_newLi_0', '交费期间', ['与主险相同', '10年交', '20年交']) +
      makeDropdownLi('select_condition_newLi_1', '保险期间', ['至主险交费期满', '20年']) +
      '</ul></div></div>' +
      '</div></div>' +
      '<div class="prev_next_btn"><a class="lastStep" href="#prev">上一步</a><a href="#next">下一步</a></div>' +
      '</div>';

    mount.innerHTML = buildSidebar(true, 2) +
      '<div class="contain2 allContain">' +
      (sceneMode === 'simple' ? simpleHtml : gzHtml) +
      '</div>';

    function runAttrMatrixFilter() {
      var listRoot = document.getElementById('select_condition_lists');
      if (!listRoot) return;
      var inputs = Array.prototype.slice.call(listRoot.querySelectorAll('input.test1'));
      inputs.forEach(function (inp) {
        var name = inp.parentElement.previousElementSibling.textContent.trim();
        var others = [];
        inputs.forEach(function (otherInp) {
          if (otherInp === inp) return;
          var otherVal = (otherInp.value || '').trim();
          if (otherVal !== '') {
            others.push({
              name: otherInp.parentElement.previousElementSibling.textContent.trim(),
              value: otherVal
            });
          }
        });
        var matched = attrCombinations.filter(function (combo) {
          return others.every(function (cond) {
            return combo.attributeArray.some(function (a) {
              return a.name === cond.name && a.value === cond.value;
            });
          });
        });
        var validValues = [];
        matched.forEach(function (combo) {
          combo.attributeArray.forEach(function (a) {
            if (a.name === name && validValues.indexOf(a.value) === -1) {
              validValues.push(a.value);
            }
          });
        });
        var ul = inp.parentElement.querySelector('ul.mytest1');
        if (ul) {
          ul.innerHTML = '<li style="display:none"></li>' + validValues.map(function (v) {
            return '<li data-opt-val="' + v + '">' + v + '</li>';
          }).join('');
          wireDropdownContainer(ul.parentElement);
        }
      });

      listRoot.parentElement.querySelectorAll('[rel="result"]').forEach(function (n) { n.remove(); });
      var filled = inputs.filter(function (inp) { return (inp.value || '').trim() !== ''; });
      if (filled.length === inputs.length && inputs.length > 0) {
        var matchedCombos = attrCombinations.filter(function (combo) {
          return inputs.every(function (inp) {
            var k = inp.parentElement.previousElementSibling.textContent.trim();
            var v = inp.value.trim();
            return combo.attributeArray.some(function (a) { return a.name === k && a.value === v; });
          });
        });
        if (matchedCombos.length > 0) {
          var div = document.createElement('div');
          div.setAttribute('rel', 'result');
          div.className = 'btnn_gray btn_seleRed marlef38';
          div.innerHTML = '<img src="" alt="" width="16" hidden><p class="icon_select"></p>' + matchedCombos[0].planCode;
          listRoot.insertAdjacentElement('afterend', div);
        }
      }
    }

    // Simulate AIA chooseLi() + checkAttr() + cascading refreshInner() handlers
    function wireDropdownContainer(rootScope) {
      rootScope.querySelectorAll('.mytest1 > li[data-opt-val]').forEach(function (li) {
        if (li.dataset.wsMockBound) return;
        li.dataset.wsMockBound = '1';
        li.addEventListener('click', function () {
          var box = li.closest('.mytest1Box');
          var selDiv = li.closest('.select_div');
          var inp = selDiv && selDiv.querySelector('input.test1Tip');
          if (!inp || inp.disabled) return;
          var val = li.getAttribute('data-opt-val') || '';
          inp.value = val;
          if (box) box.style.display = 'none';
          inp.dispatchEvent(new Event('input', { bubbles: true }));

          // additionalRisks_gz.html cascading refreshInner simulation on 交费期间 change
          var rowLi = selDiv.closest('.select_condition_newLi_0');
          if (rowLi && rowLi.closest('.mainItem_0')) {
            setTimeout(function () {
              var targetRow = document.querySelector('#DIYANB .mainItem_0 .select_condition_newLi_3');
              if (!targetRow) return;
              var nextOpts = val === '趸交'
                ? ['第5个保单周年日', '第10个保单周年日', '第15个保单周年日', '40周岁']
                : ['第10个保单周年日', '第15个保单周年日', '第20个保单周年日', '40周岁'];
              targetRow.outerHTML = makeDropdownLi('select_condition_newLi_3', '年金开始领取日', nextOpts);
              var updatedRow = document.querySelector('#DIYANB .mainItem_0 .select_condition_newLi_3');
              if (updatedRow) wireDropdownContainer(updatedRow);
            }, 30);
          }
        });
      });
    }

    var listRoot = document.getElementById('select_condition_lists');
    if (listRoot) {
      listRoot.querySelectorAll('input.test1').forEach(function (inp) {
        inp.addEventListener('input', runAttrMatrixFilter);
      });
    }
    wireDropdownContainer(document.querySelector('.contain2'));

    WS.CreationEnhancer.init('step-riders');
  }

  function renderPremiumScene() {
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = '';
    document.body.style.width = '100%';
    document.body.style.height = '100%';
    document.body.style.position = 'fixed';
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.wsPage = 'step-premium';

    var userAvatarSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" fill="none" stroke="#6B7280" stroke-width="2">' +
      '<circle cx="20" cy="14" r="6"/><path d="M9 33c1.5-6 6-9 11-9s9.5 3 11 9"/></svg>'
    );
    var arrowIconSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="#6B7280" stroke-width="1.8" stroke-linecap="round"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>'
    );

    mount.innerHTML = buildSidebar(true, 2) +
      '<div id="cpic_ui_mask1" class="cpic_ui_mask" style="display:none"></div>' +
      '<div class="contain2 allContain shortContain">' +
      '  <div class="panel person_premium martop20">' +
      '    <p class="title">计算保费</p>' +
      '    <div class="profitShowIndex-ul">' +
      '      <dl>' +
      '        <dt style="width:10%"><img src="' + userAvatarSvg + '" width="60" alt=""></dt>' +
      '        <dd style="width:15%" id="userName"><p>姓名</p><span>德福</span></dd>' +
      '        <dd id="userGender"><p>性别</p><span>男</span></dd>' +
      '        <dd id="userAge"><p>年龄</p><span>35</span></dd>' +
      '        <dd id="userOccupation"><p>职业</p><span>企业内勤人员(不从事危险工作)</span></dd>' +
      '        <dd style="border-right:0;" id="userGuanXi"><p>与投保人关系</p><span>本人</span></dd>' +
      '      </dl>' +
      '      <ul class="select_info paymentMethod">' +
      '        <li><span>缴费方式：</span></li>' +
      '        <li name="listPayMode"><input id="legacy_p_a" type="radio" checked disabled name="legacyPay"><label for="legacy_p_a">年缴</label></li>' +
      '        <li name="listPayMode"><input id="legacy_p_h" type="radio" disabled name="legacyPay"><label for="legacy_p_h">半年缴</label></li>' +
      '        <li name="listPayMode"><input id="legacy_p_q" type="radio" disabled name="legacyPay"><label for="legacy_p_q">季缴</label></li>' +
      '        <li name="listPayMode"><input id="legacy_p_m" type="radio" disabled name="legacyPay"><label for="legacy_p_m">月缴</label></li>' +
      '      </ul>' +
      '    </div>' +
      '  </div>' +
      '  <div id="multipleJsbf">' +
      '    <div class="panel product_table" id="jisuanbaofei_0">' +
      '      <div class="jsbfTitleBox">' +
      '        <div class="jsbfTitle"><span class="planName">&gt;利享年年2026年金保险（分红型）</span></div>' +
      '        <div class="textTips">' +
      '          <span class="toggleMain toggleMainBot"><span>收起</span><img src="' + arrowIconSvg + '" alt=""></span>' +
      '          <span class="toggleMain toggleMainRig"><span>展开</span><img src="' + arrowIconSvg + '" alt=""></span>' +
      '        </div>' +
      '      </div>' +
      '      <div>' +
      '        <ul id="multiplePayMethod_0" class="select_info">' +
      '          <li><span>缴费方式：</span></li>' +
      '          <li name="listPayMode_0"><input id="p_m_a_0" type="radio" checked name="0"><label for="p_m_a_0">年缴</label></li>' +
      '          <li name="listPayMode_0"><input id="p_m_h_0" type="radio" name="0"><label for="p_m_h_0">半年缴</label></li>' +
      '          <li name="listPayMode_0"><input id="p_m_q_0" type="radio" disabled name="0"><label for="p_m_q_0">季缴</label></li>' +
      '          <div class="prev_next_btn martop0 wid_auto fr marrig20"></div>' +
      '        </ul>' +
      '      </div>' +
      '      <div id="allProductInfoDiv_0">' +
      '        <div id="listdie_0">' +
      '          <div class="title-use"></div>' +
      '          <table>' +
      '            <thead>' +
      '              <tr><th>产品代码</th><th>产品名称</th><th>份数</th><th>保额</th><th id="baofeimodel0" class="payStyle">保费(年缴)</th></tr>' +
      '            </thead>' +
      '            <tbody>' +
      '              <tr>' +
      '                <td id="mainRisksCode_0" rel="mainRisksCode" class="mainPlanCode">QPA90AD20</td>' +
      '                <td id="mainRisksName_0" rel="mainRisksName">主险:&gt;利享年年2026年金保险（分红型）</td>' +
      '                <td id="mainRisksunitEnable_0" rel="mainRisksunitEnable"></td>' +
      '                <td id="mainRiskscoverageEnable_0" rel="mainRiskscoverageEnable"><div style="display:flex"><p style="flex:1" id="inputCoverage01">20,138.40</p><font style="margin-left:10px">元</font></div></td>' +
      '                <td id="mainRiskspreniumEnable_0" rel="mainRiskspreniumEnable"><span class="addSpan delSpan">-</span><input type="text" id="baofeiId" value="12,000.00"><font class="unit">元</font><span class="addSpan plusSpan">+</span></td>' +
      '              </tr>' +
      '            </tbody>' +
      '          </table>' +
      '          <div class="product_table_addx"><dl id="addachedRisks_0"></dl></div>' +
      '        </div>' +
      '      </div>' +
      '      <div class="count_sum cle tran_btn_tmp">' +
      '        <div class="addFujia"><a class="fl tran_btn" onclick="addRisksAction(0)">+修改产品计划</a><span></span></div>' +
      '        <div class="resultBox">' +
      '          <div class="result"><p><span class="shouqiBao">首年首期保费总计(年缴):</span></p></div>' +
      '          <span class="shouqiBaofei" id="shouqiBaofei"><span>12,000.00</span>元</span>' +
      '          <a onclick="stepOneEventMoney(0)">计算保费</a>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="addMoreMainBox">' +
      '    <div class="addMoreMain">' +
      '      <span class="addMoreMainIcon">+</span>' +
      '      <div><p class="text">添加更多主险方案</p><p class="tips">(最多可增加<span class="hasNum">4</span>个主险方案)</p></div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="panel product_table">' +
      '    <table><tbody><tr>' +
      '      <td style="width: 70%;"><span class="shouqiBao"></span><div></div></td>' +
      '      <td id="echartsDivId" class="isHidden" style="text-align: right; width: 20%;">保额雷达</td>' +
      '      <td class="isHidden" style="text-align: right"><div id="echartsShowDivId" onclick="echartsShow(1)"><a>展开</a><img src="' + arrowIconSvg + '" alt=""></div></td>' +
      '    </tr></tbody></table>' +
      '  </div>' +
      '  <div id="echartsPanelMock" class="panel" style="display:none; padding: 14px 16px;">' +
      '    <div style="font-size:12.5px;color:#525866;">免体检额 / 历史保额累计 / 当前保额累计（单位：万元）</div>' +
      '  </div>' +
      '  <div class="prev_next_btn prev_next_btn1 myAButtonClass" style="margin-top: 20px">' +
      '    <a href="javascript:;" class="set_btn marlef50">预览设置</a>' +
      '    <a href="#prev" class="lastStep">上一步</a>' +
      '    <a href="javascript:;" onclick="stepOneEventNext()" class="marrig20">下一步</a>' +
      '  </div>' +
      '</div>';

    function formatNum(num) {
      return Number(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function parseNum(str) {
      var n = parseFloat(String(str || '').replace(/,/g, ''));
      return Number.isFinite(n) && n > 0 ? n : 12000;
    }

    window.addRisksAction = function () {};
    window.stepOneEventNext = function () {};
    window.stepOneEventMoney = function () {
      var inp = document.getElementById('baofeiId');
      var val = parseNum(inp && inp.value);
      if (inp) inp.value = formatNum(val);
      var cov = document.getElementById('inputCoverage01');
      if (cov) cov.textContent = formatNum(val * 1.6782);
      var totalSpan = document.querySelector('#shouqiBaofei > span');
      if (totalSpan) totalSpan.textContent = formatNum(val);
    };
    window.echartsShow = function () {
      var box = document.getElementById('echartsPanelMock');
      var label = document.querySelector('#echartsShowDivId a');
      if (!box || !label) return;
      var hidden = box.style.display === 'none';
      box.style.display = hidden ? 'block' : 'none';
      label.textContent = hidden ? '收起' : '展开';
    };

    var botToggle = mount.querySelector('.toggleMainBot');
    var rigToggle = mount.querySelector('.toggleMainRig');
    var infoDiv = document.getElementById('allProductInfoDiv_0');
    if (botToggle && rigToggle && infoDiv) {
      botToggle.addEventListener('click', function () {
        infoDiv.style.display = 'none';
        botToggle.style.display = 'none';
        rigToggle.style.display = 'inline-flex';
      });
      rigToggle.addEventListener('click', function () {
        infoDiv.style.display = '';
        rigToggle.style.display = 'none';
        botToggle.style.display = 'inline-flex';
      });
    }

    mount.querySelectorAll('.addSpan').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var inp = document.getElementById('baofeiId');
        if (!inp) return;
        var delta = btn.classList.contains('delSpan') ? -1000 : 1000;
        var next = Math.max(1000, parseNum(inp.value) + delta);
        inp.value = formatNum(next);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });

    WS.CreationEnhancer.init('step-premium');
  }

  function renderAddRisksScene() {
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = '';
    document.body.style.width = '100%';
    document.body.style.height = '100%';
    document.body.style.position = 'absolute';
    document.body.style.overflow = 'hidden';
    document.documentElement.dataset.wsPage = 'step-riders';

    var selectedList = [
      { code: 'GKH', name: '康惠一家医疗保险组合', locked: true },
      { code: '20MIBN05R', name: '友邦附加智选康惠医疗保险（无社保）', locked: false }
    ];
    var selectableList = [
      { code: '20MIBS05R', name: '友邦附加智选康惠医疗保险（有社保）' },
      { code: 'Y23LHR', name: '友邦附加添益(2023)医疗保险住院费用补偿金' },
      { code: 'PRWP', name: '友邦附加豁免保费定期寿险' },
      { code: 'ADDR', name: '友邦附加意外伤害保险' },
      { code: 'CI20R', name: '友邦附加重大疾病保险' },
      { code: 'HOSPR', name: '友邦附加住院津贴医疗保险' }
    ];

    var checkSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22"><circle cx="11" cy="11" r="10" fill="#de3c65"/><path d="M6.5 11.2l3 3 6-6.2" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    );

    mount.innerHTML = buildSidebar(true, 2) +
      '<div class="contain2 allContain">' +
      '  <div class="select_contain">' +
      '    <div class="selected_product marbot20">' +
      '      <p>已选产品</p>' +
      '      <div class="product_box">' +
      '        <div class="cle" id="mainRisks">' +
      '          <div class="product_name fl marbot20" packagecode="PKG_GKH" style="border: 1px solid #de3c65; background: #fff;">' +
      '            <img src="' + checkSvg + '" alt="" width="22" style="display: block;">' +
      '            <span class="display_block">GKH</span>康惠一家医疗保险组合' +
      '          </div>' +
      '        </div>' +
      '        <div class="clear"></div>' +
      '      </div>' +
      '    </div>' +
      '    <div class="selected_product">' +
      '      <p>选择附加险</p>' +
      '      <div class="product_box cle" id="fujiaxuan"></div>' +
      '      <div class="product_box cle">' +
      '        <button class="text_alert fr" style="display:block;margin:0 auto;width:150px;height:45px;border:none;cursor:pointer;background-color:#616262;color:#FFFFFF;">选择附加险</button>' +
      '      </div>' +
      '      <div class="clear"></div>' +
      '    </div>' +
      '    <div class="prev_next_btn">' +
      '      <a href="#prev" class="lastStep">上一步</a>' +
      '      <a href="#next">下一步</a>' +
      '    </div>' +
      '  </div>' +
      '</div>' +
      '<div class="select_add" style="display: none;">' +
      '  <p class="title">选择附加险</p>' +
      '  <div class="select_left">' +
      '    <p class="select_left_title">已选险种</p>' +
      '    <ul class="red" id="selectedRed"></ul>' +
      '  </div>' +
      '  <div class="select_right">' +
      '    <div class="select_tags"><ul class="tags"><li class="active"><a href="javascript:;">全部</a></li></ul></div>' +
      '    <div class="addx_lists"><div class="selected_addx"><ul class="red" id="selectRed"><div class="clear"></div></ul></div></div>' +
      '  </div>' +
      '</div>';

    function renderLists() {
      var fujiaxuan = document.getElementById('fujiaxuan');
      var selectedRed = document.getElementById('selectedRed');
      var selectRed = document.getElementById('selectRed');
      if (!fujiaxuan || !selectedRed || !selectRed) return;

      fujiaxuan.innerHTML = selectedList
        .filter(function (item) { return !item.locked; })
        .map(function (item) {
          return '<div class="product_name fl marbot20 marlef38"><span>' + item.code + '</span>' + item.name + '</div>';
        })
        .join('') + '<div class="clear"></div>';

      selectedRed.innerHTML = selectedList.map(function (item, idx) {
        if (item.locked) {
          return '<li><div class="red-active"></div><span>' + item.code + '</span><p>' + item.name + '</p></li>';
        }
        return '<li><div class="red-active"></div><span>' + item.code + '</span><p>' + item.name + '</p>' +
          '<input type="checkbox" checked id="check-3-' + idx + '" style="display: none;">' +
          '<label data-remove-idx="' + idx + '" for="check-3-' + idx + '"></label></li>';
      }).join('');

      selectRed.innerHTML = selectableList.map(function (item, idx) {
        return '<li><i>' + item.code + '</i><span>' + item.name + '</span>' +
          '<input type="checkbox" id="check-1-' + idx + '" style="display: none;">' +
          '<label data-add-idx="' + idx + '" for="check-1-' + idx + '"></label></li>';
      }).join('');

      selectedRed.querySelectorAll('label[data-remove-idx]').forEach(function (lbl) {
        lbl.addEventListener('click', function () {
          var idx = parseInt(lbl.getAttribute('data-remove-idx'), 10);
          var removed = selectedList.splice(idx, 1)[0];
          if (removed) selectableList.unshift({ code: removed.code, name: removed.name });
          renderLists();
        });
      });

      selectRed.querySelectorAll('label[data-add-idx]').forEach(function (lbl) {
        lbl.addEventListener('click', function () {
          var idx = parseInt(lbl.getAttribute('data-add-idx'), 10);
          var added = selectableList.splice(idx, 1)[0];
          if (added) selectedList.push({ code: added.code, name: added.name, locked: false });
          renderLists();
        });
      });
    }

    renderLists();
    WS.CreationEnhancer.init('step-riders');
  }

  function clearPreviewBodyExtras() {
    document.querySelectorAll('[data-ws-preview-extra="1"]').forEach(function (el) {
      el.remove();
    });
    if (WS.PolicyReviewEnhancer) {
      WS.PolicyReviewEnhancer.destroy();
    }
  }

  function renderMyProposalsScene() {
    WS.BenefitTableEnhancer.destroyAllSuites();
    clearPreviewBodyExtras();
    document.body.className = '';
    document.body.style.position = '';
    document.body.style.width = '';
    document.body.style.height = '820px';
    document.body.style.overflow = '';
    document.documentElement.dataset.wsPage = 'my-proposals';

    var avatarMale = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="#F2F1EE"/><circle cx="24" cy="18" r="8" fill="#9CA3AF"/><path d="M10 42c2-8 8-12 14-12s12 4 14 12" fill="#9CA3AF"/></svg>'
    );
    var arrowDownSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="#C8102E" stroke-width="2" stroke-linecap="round"><path d="M2.5 4.5L6 8l3.5-3.5"/></svg>'
    );
    var arrowRightSvg = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" fill="none" stroke="#C8102E" stroke-width="2" stroke-linecap="round"><path d="M4.5 2.5L8 6l-3.5 3.5"/></svg>'
    );

    var cancelLink = document.createElement('a');
    cancelLink.href = '#';
    cancelLink.id = 'cancelAction';
    cancelLink.className = 'btn_bg_gray go_btn';
    cancelLink.textContent = '注销';
    cancelLink.setAttribute('data-ws-preview-extra', '1');
    document.body.insertBefore(cancelLink, document.body.firstChild);

    mount.innerHTML =
      '<div class="left_bar">' +
      '  <div class="left_bar_lef divleft headUl">' +
      '    <ul class="left-header">' +
      '      <li class="logoArea"><strong style="color:#C8102E;font-size:15px;">AIA</strong></li>' +
      '      <li class="creatNewSis left-header"><p>新建建议书</p></li>' +
      '      <li class="remittanceExpress left-header"><p>产品直通车</p></li>' +
      '      <li class="myNewSis left-header bg_orange"><h6 class="left_title color_fff">我的建议书</h6></li>' +
      '      <li class="myCustomer1 left-header"><p>我的客户</p></li>' +
      '      <li class="commentSet left-header"><p>通用设置</p></li>' +
      '    </ul>' +
      '  </div>' +
      '</div>' +
      '<div class="contain allContain shortContain">' +
      '  <ul class="my_idea cle marbot20">' +
      '    <li class="fl"><h6>投保人</h6><input type="text" placeholder="张三" class="myRecommendationSearch_tinsured"><span class="my_idea_del">x</span></li>' +
      '    <li class="fl"><h6>被保人</h6><input type="text" placeholder="输入姓名" class="myRecommendationSearch_binsured"><span class="my_idea_del">x</span></li>' +
      '    <li class="fl"><h6>时间</h6>' +
      '      <input readonly type="text" class="layui-input wid36_per marlef10 marlef38 myRecommendationSearch_test3 my_idea_del_1" id="test3" placeholder="开始时间">' +
      '      <span class="my_idea_del_1" style="cursor: pointer">x</span>&nbsp;-' +
      '      <input readonly type="text" class="layui-input wid36_per marlef10 marlef38 myRecommendationSearch_test4 my_idea_del_2" id="test4" placeholder="结束时间">' +
      '      <span class="my_idea_del_2" style="cursor: pointer">x</span>' +
      '    </li>' +
      '    <li class="fl"><h6>说明</h6><input type="text" placeholder="输入关键词" class="myRecommendationSearch_explain"><span class="my_idea_del">x</span></li>' +
      '    <li class="fl"><h6>产品名称</h6><input type="text" placeholder="输入产品名称" class="myRecommendationSearch_planName"><span class="my_idea_del">x</span></li>' +
      '    <li class="fl myRecommendationSearch"><h4 class="bg_orange my_idea_serect" style="cursor: pointer">搜索</h4></li>' +
      '  </ul>' +
      '  <ul class="cle my_idea_repla">' +
      '    <li class="fl tbodyIng_box heiAu" style="background: rgb(255, 255, 255);"><span style="border-bottom: 2px solid rgb(194, 4, 49);">进行中</span></li>' +
      '    <li class="fl bor2_rig_gray tbodyEd_box heiAu"><span style="border-bottom: none;">已完成</span></li>' +
      '    <li class="fl bor2_rig_gray tbodyHot_box heiAu"><span style="border-bottom: none;">人气模板</span></li>' +
      '    <li class="fl tbodyMine_box heiAu"><span style="border-bottom: none;">我的模板</span></li>' +
      '  </ul>' +
      '  <div class="my_idea_table" style="padding: 0 10px;">' +
      '    <table class="bor_bot td_pad20_0 bg_white my_idea_td10">' +
      '      <thead><tr><th class="font_lef">序号</th><th class="font_lef">建议书名称</th><th class="font_lef">保额（元）</th><th class="font_lef">投保人</th><th class="font_lef">被保人</th><th class="font_lef">是否开门红</th><th class="font_lef">生成时间</th><th class="font_lef"></th></tr></thead>' +
      '      <tbody class="tbodyIng tbodyIng_jietr2">' +
      '        <tr>' +
      '          <td style="position:relative;"><span style="display: inline-block;vertical-align:middle">880142</span></td>' +
      '          <td style="position:relative;"><div class="mypronameClass"><div class="fullTitle"></div>友邦传世盈佳（分红型）终身寿险<p style="margin: 0; line-height: 16px; padding: 0;">含增额红利演示</p></div><p id="remarkCon" style="cursor:pointer;">高净值财富传承方案</p></td>' +
      '          <td>1,500,000.00</td><td class="mypronameClass2">王先生</td><td class="mypronameClass2">王先生</td><td>是</td><td>2026-12-11</td>' +
      '          <td style="white-space: nowrap;"><button class="bg_black bg_black1" id="880142" status="2">继续</button><button class="bg_black2">删除</button></td>' +
      '        </tr>' +
      '        <tr>' +
      '          <td style="position:relative;"><span class="groupIcon" style="display: inline-block;left: 0;position: relative;vertical-align:middle"></span><span style="display: inline-block;vertical-align:middle">880139</span></td>' +
      '          <td style="position:relative;"><div class="mypronameClass"><div class="fullTitle"></div>康惠一家医疗保险组合</div><p id="remarkCon" style="cursor:pointer;"></p></td>' +
      '          <td>500,000.00</td><td class="mypronameClass2">李女士</td><td class="mypronameClass2">李宝宝</td><td></td><td>2026-12-10</td>' +
      '          <td style="white-space: nowrap;"><button class="bg_black bg_black1" id="880139" status="3">继续</button><button class="bg_black2">删除</button></td>' +
      '        </tr>' +
      '      </tbody>' +
      '    </table>' +
      '    <table class="bor_bot td_pad20_0 bg_white my_idea_td10" style="display: none;">' +
      '      <tbody class="tbodyEd tbodyIng_jietr3">' +
      '        <tr class="completed_tr">' +
      '          <td>' +
      '            <div class="flx bor_b">' +
      '              <input type="checkbox" data-id="991201">' +
      '              <span class="groupIcon" data-id="991201"></span>' +
      '              <span>生成时间：2026-12-09 14:22</span>' +
      '              <span class="icon_del"></span>' +
      '              <span>点击量：18</span>' +
      '            </div>' +
      '            <div class="policy_box">' +
      '              <img src="' + avatarMale + '" alt="">' +
      '              <div class="policy_info">' +
      '                <p style="line-height:16px"><span>序号：991201</span><span class="plan_name" style="width: 202px; overflow:hidden;text-overflow: ellipsis;white-space: nowrap;">家庭重疾与养老双保障计划</span><span class="icon_goodStart">开门红</span></p>' +
      '                <p style="line-height:16px"><span>投保人：张先生</span><span>被保人：张先生</span><span>首年总保费：86,420.00元</span></p>' +
      '              </div>' +
      '            </div>' +
      '            <div class="inner_table">' +
      '              <ul>' +
      '                <li class="t_header"><span>险种</span><span>保额(元)</span><span>保费(元)</span><span>缴费期间</span><span>保障期间</span></li>' +
      '                <li><div class="lisBox" style="display: flex; width: 100%"><span>友邦传世鑫选（分红型）年金保险<p style="margin: 0; line-height: 16px; padding: 0;">含长寿年金规划</p></span><span>800,000.00</span><span>80,000.00</span><span>10年</span><span>终身</span><span></span></div></li>' +
      '                <li><div class="lisBox" style="display: flex; width: 100%"><span>友邦附加智选康惠医疗保险</span><span>4,000,000.00</span><span>1,820.00</span><span>1年</span><span>1年</span><span></span></div></li>' +
      '                <li><div class="lisBox" style="display: flex; width: 100%"><span>友邦附加豁免保费定期寿险</span><span>详见条款</span><span>2,100.00</span><span>9年</span><span>9年</span><span></span></div></li>' +
      '                <li><div class="lisBox" style="display: flex; width: 100%"><span>友邦附加意外伤害保险</span><span>500,000.00</span><span>1,500.00</span><span>20年</span><span>20年</span><span></span></div></li>' +
      '                <li style="display:none"><div class="lisBox" style="display: flex; width: 100%"><span>友邦附加住院津贴医疗保险</span><span>100.00 /份</span><span>1,000.00</span><span>10年</span><span>20年</span><span></span></div></li>' +
      '              </ul>' +
      '            </div>' +
      '            <div class="fold_box" style="display:flex"><span id="previewFoldToggle">展开显示详情</span><img src="' + arrowDownSvg + '" alt=""></div>' +
      '            <div class="btn_box"><button class="bg_black bg_black1" id="991201" status="4">查看</button><button class="bg_black1">另存为</button></div>' +
      '          </td>' +
      '        </tr>' +
      '        <tr class="completed_tr">' +
      '          <td>' +
      '            <div class="flx bor_b">' +
      '              <input type="checkbox" data-id="991188" style="display: none;">' +
      '              <span class="groupIcon" data-id="991188" style="display: inline-block;"></span>' +
      '              <span>生成时间：2026-12-08 10:05</span>' +
      '              <span class="icon_del"></span>' +
      '              <span>点击量：5</span>' +
      '            </div>' +
      '            <div class="policy_box">' +
      '              <img src="' + avatarMale + '" alt="">' +
      '              <div class="policy_info">' +
      '                <p style="line-height:16px"><span>序号：991188</span><span class="plan_name" style="width: 202px; overflow:hidden;text-overflow: ellipsis;white-space: nowrap;">多主险全家保障组合</span></p>' +
      '                <p style="line-height:16px"><span>投保人：陈女士</span><span>被保人：陈宝宝</span><span>首年总保费：34,500.00元</span></p>' +
      '              </div>' +
      '            </div>' +
      '            <div class="inner_table">' +
      '              <ul>' +
      '                <li class="t_header"><span>险种</span><span>保额(元)</span><span>保费(元)</span><span>缴费期间</span><span>保障期间</span><span class="lastSpan"></span></li>' +
      '                <li><div class="lisBox" style="display: flex; width: 100%"><span>友邦友如意星悦版重大疾病保险</span><span>500,000.00</span><span>14,500.00</span><span>18年</span><span>终身</span>' +
      '                  <span class="toggleOthersRig lastSpan"><img style="width: 15px;display:inline-block !important" src="' + arrowRightSvg + '" alt=""><span>展开</span></span>' +
      '                  <span class="toggleOthersBot lastSpan" style="display:none"><img style="transform: rotateZ(90deg);width:15px;display:inline-block !important" src="' + arrowRightSvg + '" alt=""><span>收起</span></span>' +
      '                </div></li>' +
      '              </ul>' +
      '            </div>' +
      '            <div class="fold_box" style="display:none"><span>展开显示详情</span><img src="' + arrowDownSvg + '" alt=""></div>' +
      '            <div class="btn_box"><button class="bg_black bg_black1" id="991188" status="4">查看</button><button class="bg_black1">另存为</button></div>' +
      '          </td>' +
      '        </tr>' +
      '      </tbody>' +
      '    </table>' +
      '    <table class="bor_bot td_pad20_0 bg_white my_idea_td10" style="display: none;">' +
      '      <thead><tr><th class="font_lef">序号</th><th class="font_lef">建议书名称</th><th class="font_lef" style="text-align:center">点击量</th><th class="font_lef">生成时间</th><th></th></tr></thead>' +
      '      <tbody class="tbodyHot">' +
      '        <tr><td>30112</td><td>友邦传世盈佳经典高额养老方案</td><td style="text-align:center">1284</td><td>2026-12-01</td><td><button class="bg_black" id="30112" status="4">查看</button></td></tr>' +
      '      </tbody>' +
      '    </table>' +
      '    <table class="bor_bot td_pad20_0 bg_white my_idea_td10" style="display: none;">' +
      '      <thead><tr><th class="font_lef">序号</th><th class="font_lef">建议书名称</th><th class="font_lef">保额（元）</th><th class="font_lef">投保人</th><th class="font_lef">被保人</th><th class="font_lef">生成时间</th><th class="font_lef"></th></tr></thead>' +
      '      <tbody class="tbodyMine"><tr class="trrr"></tr>' +
      '        <tr><td>50910</td><td><div class="mypronameClass">传世鑫选养老模板</div><p id="remarkCon">45岁高净值客户</p></td><td>1,000,000.00</td><td>模板客户</td><td>模板客户</td><td>2026-11-28</td><td style="white-space: nowrap;"><button class="bg_black bg_black1" id="50910" status="4">查看</button><button class="bg_black2">删除</button></td></tr>' +
      '      </tbody>' +
      '    </table>' +
      '  </div>' +
      '  <div class="font_rig padtop20" style="margin-bottom:0"><div id="biuuu_city"><div class="laypage_main laypageskin_default"><span class="laypage_curr">1</span><a href="javascript:;">2</a><a href="javascript:;">3</a><a href="javascript:;" class="laypage_next">下一页</a></div></div></div>' +
      '  <div class="padtop15 cle pin_desk" hidden style="margin-bottom:20px"><button class="fr mergerProposal">合并建议书</button></div>' +
      '  <div class="padtop15 cle pin_desk1" style="margin-bottom:20px"><a class="bg_black fr" href="#create">新建建议书</a></div>' +
      '</div>';

    // Simulate stray "null" text node from AIA tbodyHot render
    var tableWrap = mount.querySelector('.my_idea_table');
    if (tableWrap) {
      tableWrap.insertBefore(document.createTextNode('null'), tableWrap.firstChild);
    }

    var tabs = mount.querySelectorAll('.my_idea_repla > li');
    var tables = mount.querySelectorAll('.my_idea_table > table');
    var pinDesk = mount.querySelector('.pin_desk');
    var pinDesk1 = mount.querySelector('.pin_desk1');
    tabs.forEach(function (tab, idx) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t, j) {
          t.style.background = j === idx ? '#fff' : '#D5D5D5';
          var sp = t.querySelector('span');
          if (sp) sp.style.borderBottom = j === idx ? '2px solid #C20431' : 'none';
        });
        tables.forEach(function (tbl, j) {
          tbl.style.display = j === idx ? 'table' : 'none';
        });
        if (pinDesk) pinDesk.style.display = idx === 1 ? 'block' : 'none';
        if (pinDesk1) pinDesk1.style.display = idx === 0 ? 'block' : 'none';
      });
    });

    mount.querySelectorAll('.my_idea_del, .my_idea_del_1, .my_idea_del_2').forEach(function (del) {
      del.addEventListener('click', function () {
        var parent = del.parentElement;
        if (!parent) return;
        if (del.classList.contains('my_idea_del_1')) {
          var s = parent.querySelector('#test3');
          if (s) s.value = '';
        } else if (del.classList.contains('my_idea_del_2')) {
          var e = parent.querySelector('#test4');
          if (e) e.value = '';
        } else {
          var inp = parent.querySelector('input');
          if (inp) inp.value = '';
        }
      });
    });

    var foldToggle = mount.querySelector('#previewFoldToggle');
    if (foldToggle) {
      foldToggle.addEventListener('click', function () {
        var extraRow = foldToggle.closest('td').querySelector('.inner_table ul li:last-child');
        if (!extraRow) return;
        var hidden = extraRow.style.display === 'none';
        extraRow.style.display = hidden ? '' : 'none';
        foldToggle.textContent = hidden ? '收起详情' : '展开显示详情';
      });
    }

    var rigToggle = mount.querySelector('.toggleOthersRig');
    var botToggle = mount.querySelector('.toggleOthersBot');
    if (rigToggle && botToggle) {
      rigToggle.addEventListener('click', function () {
        rigToggle.style.display = 'none';
        botToggle.style.display = '';
        var li = rigToggle.closest('li');
        if (li && !li.querySelector('.trFlexBoxMainFJ')) {
          var sub = document.createElement('div');
          sub.className = 'trFlexBoxMainFJ';
          sub.innerHTML = '<span>友邦附加智选康惠医疗保险</span><span>4,000,000.00</span><span>1,820.00</span><span>1年</span><span>1年</span><span class="lastSpan"></span>';
          li.appendChild(sub);
        }
      });
      botToggle.addEventListener('click', function () {
        botToggle.style.display = 'none';
        rigToggle.style.display = '';
        var li = botToggle.closest('li');
        if (li) {
          var sub = li.querySelector('.trFlexBoxMainFJ');
          if (sub) sub.remove();
        }
      });
    }

    var searchTrigger = mount.querySelector('.myRecommendationSearch');
    if (searchTrigger) {
      searchTrigger.addEventListener('click', function () {
        var terms = [
          '.myRecommendationSearch_tinsured',
          '.myRecommendationSearch_binsured',
          '.myRecommendationSearch_explain',
          '.myRecommendationSearch_planName'
        ].map(function (sel) {
          var el = mount.querySelector(sel);
          return el ? String(el.value || '').trim().toLowerCase() : '';
        }).filter(Boolean);

        tables.forEach(function (tbl) {
          tbl.querySelectorAll('tbody > tr').forEach(function (tr) {
            if (!tr.querySelector('td')) return;
            var txt = String(tr.textContent || '').toLowerCase();
            var matched = terms.every(function (term) { return txt.indexOf(term) !== -1; });
            tr.style.display = matched ? '' : 'none';
          });
        });
      });
    }

    if (tableWrap) {
      tableWrap.addEventListener('click', function (e) {
        var target = e && e.target;
        if (!target || !target.closest) return;
        var delEl = target.closest('.icon_del, button.bg_black2');
        if (!delEl) return;
        var isDel = delEl.classList.contains('icon_del') || String(delEl.textContent || '').trim() === '删除';
        if (!isDel) return;
        var tr = delEl.closest('tr');
        if (tr && tr.parentNode) tr.parentNode.removeChild(tr);
      });
    }

    WS.CreationEnhancer.init('my-proposals');
    if (WS.PolicyReviewEnhancer) {
      WS.PolicyReviewEnhancer.init('my-proposals');
    }
  }

  function renderPolicyReviewScene() {
    renderMyProposalsScene();
    if (WS.PolicyReviewEnhancer) {
      WS.PolicyReviewEnhancer.open();
    }
  }

  switcher.querySelectorAll('button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      clearPreviewBodyExtras();
      switcher.querySelectorAll('button').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var scene = btn.dataset.scene;
      if (scene === 'proposal-a' || scene === 'proposal-b') renderProposalScene(scene);
      else if (scene === 'login') renderLoginScene();
      else if (scene === 'home') renderHomeScene();
      else if (scene === 'my-proposals') renderMyProposalsScene();
      else if (scene === 'customer') renderCustomerScene();
      else if (scene === 'product') renderProductScene();
      else if (scene === 'riders-simple') renderRidersScene('simple');
      else if (scene === 'riders-gz') renderRidersScene('gz');
      else if (scene === 'riders-add') renderAddRisksScene();
      else if (scene === 'premium') renderPremiumScene();
      else if (scene === 'policy-review') renderPolicyReviewScene();
    });
  });

  renderProposalScene('proposal-b');
})();
