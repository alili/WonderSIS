(function () {
  'use strict';

  var mount = document.getElementById('previewMount');
  var switcher = document.getElementById('previewSwitcher');
  var WS = window.WonderSIS;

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

  function buildSidebar(withSteps) {
    var left = '<div class="left_bar_lef divleft headUl"><ul class="left-header">' +
      '<li class="logoArea"><strong style="color:#C8102E;font-size:15px;">AIA</strong></li>' +
      '<li class="creatNewSis left-header bg_orange"><p>新建建议书</p></li>' +
      '<li class="remittanceExpress left-header"><p>产品直通车</p></li>' +
      '<li class="myNewSis left-header"><p>我的建议书</p></li>' +
      '<li class="myCustomer1 left-header"><p>我的客户</p></li>' +
      '</ul><a id="cancelAction" href="#">注销</a></div>';
    if (withSteps) {
      left += '<div class="left_bar_rig divleft"><ul>' +
        '<li><div class="bor_red"><span class="font_bla">1</span></div><h6>1 客户信息</h6></li>' +
        '<li><div><span>2</span></div><h6>2 产品选择</h6></li>' +
        '<li><div><span>3</span></div><h6>3 利益演示</h6></li>' +
        '<li><div><span>4</span></div><h6>4 建议书</h6></li>' +
        '</ul></div>';
    }
    return '<div class="left_bar" style="width: 8%;">' + left + '</div>';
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
    mount.innerHTML = buildSidebar(false) +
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
      '<p style="height: 45px;"></p>' +
      '<p><input autocomplete="off" id="userPasswordId" type="password" placeholder="请输入密码"></p>' +
      '<p><select id="userCompanyId" class="rowNone"><option value="">请选择分公司</option><option value="1186">北京</option><option value="0986">上海</option><option value="1086">深圳</option></select><img alt="" src="../../icons/icon16.png"></p>' +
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
  }

  function renderCustomerScene() {
    WS.BenefitTableEnhancer.destroyAllSuites();
    document.body.className = '';
    document.body.style.position = '';
    document.body.style.width = '';
    document.body.style.height = '';
    document.body.style.overflow = '';
    document.documentElement.dataset.wsPage = 'step-customer';
    mount.innerHTML = buildSidebar(true) +
      '<div class="contain2 allContain"><div class="main_contain main_contain_big">' +
      '<div class="man_news marbot10"><h4>投保人信息</h4>' +
      '<table style="width:100%;padding:14px;border-spacing:8px;">' +
      '<tr>' +
      '<td style="white-space:nowrap;">姓名 <input id="userNameId" type="text" placeholder="请输入姓名"></td>' +
      '<td style="white-space:nowrap;">生日 <input id="test1" type="text" placeholder="yyyy-mm-dd"></td>' +
      '<td style="white-space:nowrap;">年龄 <input id="userAgeId" type="tel" placeholder="年龄" style="width:72px;"></td>' +
      '</tr><tr>' +
      '<td style="white-space:nowrap;">性别 <label><input type="radio" name="tg" id="t_m">男</label> <label><input type="radio" name="tg" id="t_f">女</label></td>' +
      '<td colspan="2">职业 <input id="jobId1" type="text" placeholder="职业名称"> <input id="jobId" type="text" placeholder="代码" style="width:72px;"></td>' +
      '</tr></table></div>' +
      '<div class="man_news marbot10"><h4>被保人信息</h4>' +
      '<table style="width:100%;padding:14px;border-spacing:8px;">' +
      '<tr><td colspan="3" style="white-space:nowrap;">被保险人与投保人关系 <label><input type="radio" name="rel" id="relatin_b_0" checked>本人</label> <label><input type="radio" name="rel" id="relatin_b_3">子女</label></td></tr>' +
      '<tr>' +
      '<td style="white-space:nowrap;">姓名 <input id="bbrNameId" type="text" placeholder="被保人姓名"></td>' +
      '<td style="white-space:nowrap;">生日 <input id="test2" type="text" placeholder="yyyy-mm-dd"></td>' +
      '<td style="white-space:nowrap;">年龄 <input id="bbrAgeId" type="tel" placeholder="年龄" style="width:72px;"></td>' +
      '</tr><tr>' +
      '<td style="white-space:nowrap;">性别 <label><input type="radio" name="bg" id="b_m">男</label> <label><input type="radio" name="bg" id="b_f">女</label></td>' +
      '<td colspan="2">职业 <input id="bbrjobId1" type="text" placeholder="职业名称"> <input id="bbrjobId" type="text" placeholder="代码" style="width:72px;"></td>' +
      '</tr></table></div>' +
      '<div class="man_news marbot30"><h4>说明</h4><div style="padding:14px;">备注 <input id="bbrRemarkId" type="text" style="width:320px;" placeholder="填写备注说明"></div></div>' +
      '<div class="display_inline next_tap next_tap_bg" style="padding:10px 28px;display:inline-block;">下一步</div>' +
      '</div></div>';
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
    mount.innerHTML = buildSidebar(true) +
      '<div class="contain2 allContain"><div class="product_contain"><div class="product_show">' +
      '<ul class="product_sub_tags tags kq_nav new_ul">' +
      '<li data-categorycode="CATEG_0009" class="active"><a>财富</a></li>' +
      '<li data-categorycode="CATEG_0008"><a>保障</a></li>' +
      '<li data-categorycode="CATEG_0010"><a>医疗意外</a></li>' +
      '<li data-categorycode="CATEG_0007"><a>TAX 税优</a></li>' +
      '</ul>' +
      '<ul class="product_lists product_lists1">' +
      '<li data-code="G_ISWLS6" data-type="G"><div class="product_txt">友邦传世盈佳珍藏版终身寿险（分红型）</div></li>' +
      '<li data-code="DIYANB" data-type="G"><div class="product_txt">友邦传世鑫选年金保险（分红型）</div></li>' +
      '<li data-code="WLABD" data-type="G"><div class="product_txt">友邦传世颐年年金保险</div></li>' +
      '<li data-code="G_TDHLTCP" data-type="G"><div class="product_txt">优享长伴（2025）终身护理保险</div></li>' +
      '<li data-code="G_PPB" data-type="G"><div class="product_txt">个人养老金产品组</div></li>' +
      '</ul></div></div></div>';
    WS.CreationEnhancer.init('step-product');
  }

  switcher.querySelectorAll('button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      switcher.querySelectorAll('button').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      var scene = btn.dataset.scene;
      if (scene === 'proposal-a' || scene === 'proposal-b') renderProposalScene(scene);
      else if (scene === 'login') renderLoginScene();
      else if (scene === 'home') renderHomeScene();
      else if (scene === 'customer') renderCustomerScene();
      else if (scene === 'product') renderProductScene();
    });
  });

  renderProposalScene('proposal-b');
})();
