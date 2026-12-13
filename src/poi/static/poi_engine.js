// static/poi_engine.js
// 浏览器本地全景智能分析与保单解析引擎（零服务端 CPU 消耗，零隐私泄漏）


const _INSURERS_DATA = {
  "version": "2026.12",
  "last_updated": "2026-12-14",
  "description": "中国大陆主要在册保险公司基础信息、核心偿付能力、综合偿付能力、风险综合评级与分红实现率配置库",
  "summary": "2024-2026年度分红实现率总体呈现回暖态势，各家险企分化明显。2026年最新季度偿付能力方面，绝大多数在册人身险与财险公司核心充足率保持在100%以上、综合充足率在160%以上，风险综合评级保持在B类及以上达标状态；极少数风险处置/重组机构处于过渡期豁免或特别监管期。",
  "regulatory_standard": {
    "core_solvency_threshold": "≥ 50%",
    "comp_solvency_threshold": "≥ 100%",
    "risk_rating_threshold": "≥ B类 (包含 AAA, AA, A, BBB, BB, B)"
  },
  "companies": {
    "中国人寿": {
      "full_name": "中国人寿保险股份有限公司",
      "short": "中国人寿",
      "category": "人身寿险",
      "founded": 2003,
      "hq": "北京",
      "reg_capital": 282.65,
      "core_solvency": "156.29%（2026Q3）",
      "comp_solvency": "197.56%（2026Q3）",
      "rating": "AA（2026Q3；持续保持 A 类以上高稳健水平）",
      "dividend_ratio": "2024年度 119 款平均 54.05%（在售新品如臻耀传家 138%；老产品多数低于 50%）",
      "source": "中国人寿官网偿付能力报告 / 2025Q1报告 / 联合资信评级报告 / 官方分红实现率披露",
      "note": "老保单（如1997年递增型终身养老保险）多为传统固定利率型（非分红），无分红实现率概念；国寿资本雄厚，偿付能力与风险管理处于行业领先水平。",
      "founded_date": "2003-06-30",
      "hotline": "95519",
      "address": "北京市西城区金融大街16号",
      "shareholders": [
        {
          "name": "中国人寿保险（集团）公司",
          "type": "中央金融企业/财政部直属",
          "ratio": "68.37%"
        },
        {
          "name": "香港中央结算（代理人）有限公司",
          "type": "境外流通H股",
          "ratio": "25.79%"
        },
        {
          "name": "中国证券金融股份有限公司",
          "type": "国资/金融机构",
          "ratio": "2.41%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "197.56%",
          "core": "156.29%",
          "rating": "AA",
          "comp_roi": "4.15%"
        },
        {
          "year": "2025",
          "comp": "207.76%",
          "core": "153.34%",
          "rating": "AAA",
          "comp_roi": "4.28%"
        },
        {
          "year": "2024",
          "comp": "213.97%",
          "core": "158.01%",
          "rating": "AAA",
          "comp_roi": "4.52%"
        },
        {
          "year": "2023",
          "comp": "218.54%",
          "core": "167.64%",
          "rating": "AAA",
          "comp_roi": "3.88%"
        }
      ],
      "capital_type": "央企国资"
    },
    "平安人寿": {
      "full_name": "中国平安人寿保险股份有限公司",
      "short": "平安人寿",
      "category": "人身寿险",
      "founded": 2002,
      "hq": "深圳",
      "reg_capital": 360,
      "core_solvency": "137.70%（2026Q3）",
      "comp_solvency": "187.60%（2026Q3）",
      "rating": "AA（2026Q3；长期保持 AA 类稳健水平）",
      "dividend_ratio": "2024年度 136 款：2024-09后新品普遍达 100%~114.3%；老产品实现率逐步改善",
      "source": "中国平安年报 / 平安人寿官网偿付能力摘要及红利实现率披露",
      "note": "综合偿付能力和现金流稳定，集团综合金融实力突出。",
      "founded_date": "2002-12-17",
      "hotline": "95511",
      "address": "深圳市福田区益田路5033号平安金融中心",
      "shareholders": [
        {
          "name": "中国平安保险（集团）股份有限公司",
          "type": "上市集团母公司",
          "ratio": "99.51%"
        },
        {
          "name": "深圳市平安创新资本投资有限公司",
          "type": "集团关联方",
          "ratio": "0.49%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "187.60%",
          "core": "137.70%",
          "rating": "AA",
          "comp_roi": "4.30%"
        },
        {
          "year": "2025",
          "comp": "189.20%",
          "core": "116.40%",
          "rating": "AA",
          "comp_roi": "4.12%"
        },
        {
          "year": "2024",
          "comp": "194.80%",
          "core": "118.60%",
          "rating": "AA",
          "comp_roi": "4.35%"
        }
      ],
      "capital_type": "民营资本"
    },
    "太保寿险": {
      "full_name": "中国太平洋人寿保险股份有限公司",
      "short": "太保寿险",
      "category": "人身寿险",
      "capital_type": "地方国资",
      "founded": 2001,
      "founded_date": "2001-11-09",
      "hq": "上海",
      "reg_capital": 86.28,
      "hotline": "95500",
      "address": "上海市黄浦区中山南路1号",
      "core_solvency": "144.00%（2026Q3）",
      "comp_solvency": "207.00%（2026Q3）",
      "rating": "AA（2026Q3；连续保持 AA 类以上高稳健等级）",
      "dividend_ratio": "2024-2025年分红险分红实现率稳步改善，主力红利年金与增额分红险分红实现率达100%以上",
      "source": "中国太平洋人寿 2026Q1 偿付能力季度报告 / 中国太保集团官网披露 / 金融监管总局信息披露",
      "note": "中国太平洋保险（集团）股份有限公司旗下专业寿险子公司，总部设在上海。母集团为中国首家A+H+G（上海、香港、伦敦）三地上市的保险集团。公司以“长航行动”为引领，全方位构建“财富、健康、养老”产品+服务金三角，倾力打造“太保家园”高品质养老社区生态。2026Q1综合偿付能力达214.0%，核心偿付率146.0%，SARMRA风险管理能力评分高达84.5分，稳居行业前列。",
      "shareholders": [
        {
          "name": "中国太平洋保险（集团）股份有限公司",
          "type": "市管国企/A+H+G三地上市保险集团母公司",
          "ratio": "98.29%"
        },
        {
          "name": "申能（集团）有限公司",
          "type": "上海市属大型国有能源企业",
          "ratio": "0.55%"
        },
        {
          "name": "上海国有资产经营有限公司",
          "type": "上海市属国有资本运营平台",
          "ratio": "0.51%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "207.00%",
          "core": "144.00%",
          "rating": "AA",
          "comp_roi": "0.59%"
        },
        {
          "year": "2025",
          "comp": "228.00%",
          "core": "157.00%",
          "rating": "AA",
          "comp_roi": "8.67%",
          "avg_roi_3y": "3.06%",
          "comp_roi_3y": "4.05%"
        },
        {
          "year": "2024",
          "comp": "210.00%",
          "core": "130.00%",
          "rating": "AA",
          "comp_roi": "7.33%",
          "avg_roi_3y": "3.71%",
          "comp_roi_3y": "3.23%"
        },
        {
          "year": "2023",
          "comp": "210.00%",
          "core": "117.00%",
          "rating": "AA",
          "comp_roi": "2.67%",
          "avg_roi_3y": "4.70%",
          "comp_roi_3y": "4.51%"
        },
        {
          "year": "2022",
          "comp": "218.00%",
          "core": "132.00%",
          "rating": "AAA",
          "comp_roi": "2.25%",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2021",
          "comp": "218.00%",
          "core": "218.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2020",
          "comp": "242.00%",
          "core": "242.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2019",
          "comp": "257.00%",
          "core": "257.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2018",
          "comp": "261.00%",
          "core": "261.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2017",
          "comp": "245.00%",
          "core": "245.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2016",
          "comp": "257.00%",
          "core": "255.00%",
          "rating": "B",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        }
      ],
      "sarmra_score": "84.50",
      "features": [
        "太保养老投资公司积极服务保险主业，以太保寿险“长航行动”为引领，全方位构建财富、健康、养老的产品+服务“金三角”。",
        "不断完善以太保家园为主体、配套多元化老年服务为补充的一站式养老生态体系。",
        "以高品质养老社区为基础资源，协同开发与养老社区入住及相关服务挂钩的保险产品，着力打造“保险产品+养老社区+专业服务”的新型业务模式。"
      ]
    },
    "新华保险": {
      "full_name": "新华人寿保险股份有限公司",
      "short": "新华保险",
      "category": "人身寿险",
      "founded": 1996,
      "hq": "北京",
      "reg_capital": 31.2,
      "core_solvency": "126.17%（2026Q3）",
      "comp_solvency": "191.97%（2026Q3）",
      "rating": "AA（2026Q3；长期保持 A 类评级）",
      "dividend_ratio": "2024年度超 60 款分红险产品实现率达到或超过 100%，整体表现回升强劲",
      "source": "新华保险官网信息披露平台 / 偿付能力报告",
      "note": "中央汇金控股，国资背景深厚，投资端在权益市场表现活跃。",
      "founded_date": "1996-09-28",
      "hotline": "95567",
      "address": "北京市延庆区湖南东路1号 / 朝阳门北大街新华保险大厦",
      "shareholders": [
        {
          "name": "中央汇金投资有限责任公司",
          "type": "国家主权投资/央企",
          "ratio": "31.34%"
        },
        {
          "name": "中国宝武钢铁集团有限公司",
          "type": "中央企业/国务院国资委",
          "ratio": "12.09%"
        },
        {
          "name": "香港中央结算（代理人）有限公司",
          "type": "境外流通H股",
          "ratio": "33.12%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "191.97%",
          "core": "126.17%",
          "rating": "AA",
          "comp_roi": "4.45%"
        },
        {
          "year": "2025",
          "comp": "223.10%",
          "core": "130.20%",
          "rating": "AA",
          "comp_roi": "4.15%"
        }
      ],
      "capital_type": "央企国资"
    },
    "泰康人寿": {
      "full_name": "泰康人寿保险有限责任公司",
      "short": "泰康人寿",
      "category": "人身寿险",
      "founded": 2016,
      "hq": "北京",
      "reg_capital": 30,
      "core_solvency": "164.83%（2026Q3）",
      "comp_solvency": "233.98%（2026Q3）",
      "rating": "AA（2026Q3；资本充足率处于大型险企前列）",
      "dividend_ratio": "2024年度分红实现率改善明显，多款主打产品实现率达 70%-105%",
      "source": "泰康保险集团官网 / 泰康人寿偿付能力报告",
      "note": "泰康以大健康、养老社区医养协同为核心特色，偿付能力极其充裕。",
      "founded_date": "2016-11-28",
      "hotline": "95522",
      "address": "北京市昌平区科技园区科学园路21-1号泰康商学院大厦",
      "shareholders": [
        {
          "name": "泰康保险集团股份有限公司",
          "type": "大型保险金融集团",
          "ratio": "100.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "233.98%",
          "core": "164.83%",
          "rating": "AA",
          "comp_roi": "4.60%"
        },
        {
          "year": "2025",
          "comp": "245.80%",
          "core": "142.30%",
          "rating": "AAA",
          "comp_roi": "4.52%"
        }
      ],
      "capital_type": "民营资本"
    },
    "友邦人寿": {
      "full_name": "友邦人寿保险有限公司",
      "short": "友邦人寿",
      "category": "外资独资寿险",
      "founded": 2020,
      "hq": "上海",
      "reg_capital": 37.77,
      "core_solvency": "225.02%（2026Q3）",
      "comp_solvency": "317.40%（2026Q3）",
      "rating": "AAA（2026Q3；连续保持最高评级 AAA）",
      "dividend_ratio": "2024年度历史分红险产品实现率多在 90%-143% 高位区间，长期分红达成率稳健",
      "source": "友邦人寿官网偿付能力报告与红利实现率披露",
      "note": "中国首家外资独资人身保险公司，偿付能力充足率位居行业前列，产品设计与高净值服务见长。",
      "founded_date": "2020-08-18",
      "hotline": "400-820-5588",
      "address": "上海市浦东新区世纪大道100号上海环球金融中心",
      "shareholders": [
        {
          "name": "AIA Company Limited (友邦保险有限公司)",
          "type": "外资独资/香港联交所主板上市公司",
          "ratio": "100.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "317.40%",
          "core": "225.02%",
          "rating": "AAA",
          "comp_roi": "4.68%"
        },
        {
          "year": "2025",
          "comp": "382.40%",
          "core": "231.50%",
          "rating": "AAA",
          "comp_roi": "4.85%"
        }
      ],
      "capital_type": "外资独资"
    },
    "太平人寿": {
      "full_name": "太平人寿保险有限公司",
      "short": "太平人寿",
      "category": "央企寿险",
      "founded": 2001,
      "hq": "上海",
      "reg_capital": 100.3,
      "core_solvency": "127.77%（2026Q2）",
      "comp_solvency": "215.14%（2026Q2）",
      "rating": "AA（2026Q2；评级稳健优秀）",
      "dividend_ratio": "2024年度主要分红产品实现率在 55%-100% 之间，新品表现优异",
      "source": "中国太平官网 / 太平人寿偿付能力摘要",
      "note": "中管金融央企中国太平旗下的核心寿险子公司，品牌历史悠久。",
      "founded_date": "2001-11-30",
      "hotline": "95589",
      "address": "上海市浦东新区银城中路488号太平金融大厦",
      "shareholders": [
        {
          "name": "中国太平保险控股有限公司",
          "type": "中央金融企业上市平台",
          "ratio": "75.10%"
        },
        {
          "name": "富通保险控股公司 (Ageas Insurance International)",
          "type": "国际知名金融集团",
          "ratio": "24.90%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "215.14%",
          "core": "127.77%",
          "rating": "AA",
          "comp_roi": "4.20%"
        },
        {
          "year": "2025",
          "comp": "221.70%",
          "core": "131.80%",
          "rating": "AA",
          "comp_roi": "4.15%"
        }
      ],
      "capital_type": "央企国资"
    },
    "人保寿险": {
      "full_name": "中国人民人寿保险股份有限公司",
      "short": "人保寿险",
      "category": "央企寿险",
      "founded": 2005,
      "hq": "北京",
      "reg_capital": 257.61,
      "core_solvency": "75.32%（2026Q3）",
      "comp_solvency": "134.53%（2026Q3）",
      "rating": "B（2026Q3；2026年8月发行100亿元永续债补充核心二级资本）",
      "dividend_ratio": "2024年度主流分红产品实现率区间在 50%-100%",
      "source": "中国人保官网 / 人保寿险偿付能力摘要",
      "note": "中国人保集团旗下人身险子公司，网点覆盖广泛，资本实力充裕。",
      "founded_date": "2005-11-18",
      "hotline": "95518",
      "address": "北京市西城区西长安街88号",
      "shareholders": [
        {
          "name": "中国人民保险集团股份有限公司",
          "type": "中央金融企业/财政部直属",
          "ratio": "80.00%"
        },
        {
          "name": "中国人民财产保险股份有限公司",
          "type": "央企子公司",
          "ratio": "8.61%"
        },
        {
          "name": "全国社会保障基金理事会",
          "type": "国家战略储备基金",
          "ratio": "8.61%"
        },
        {
          "name": "中国人民健康保险股份有限公司",
          "type": "央企子公司",
          "ratio": "2.78%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "134.53%",
          "core": "75.32%",
          "rating": "B",
          "comp_roi": "4.10%"
        },
        {
          "year": "2025",
          "comp": "195.40%",
          "core": "115.80%",
          "rating": "AA",
          "comp_roi": "4.05%"
        }
      ],
      "capital_type": "央企国资"
    },
    "中意人寿": {
      "full_name": "中意人寿保险有限公司",
      "short": "中意人寿",
      "category": "合资人身寿险",
      "founded": 2002,
      "hq": "北京",
      "reg_capital": 37,
      "core_solvency": "124.09%（2026Q2）",
      "comp_solvency": "174.43%（2026Q2）",
      "rating": "AA（2026Q2；持续保持高稳健评级）",
      "dividend_ratio": "2024年度 61 款平均 88.82%（区间 37%-133%，22 款 ≥100%；一生中意系列 71%-100%）",
      "source": "中意人寿官网 2024Q4 偿付能力 / 官网红利实现率披露",
      "note": "中石油与意大利忠利保险合资，合资险企中分红达成与风控表现突出。",
      "founded_date": "2002-01-31",
      "hotline": "400-888-9888",
      "address": "北京市朝阳区景华南街1号富尔大厦",
      "shareholders": [
        {
          "name": "中国石油集团资本有限责任公司",
          "type": "特大型央企中石油旗下",
          "ratio": "50.00%"
        },
        {
          "name": "忠利保险有限公司 (Assicurazioni Generali S.p.A.)",
          "type": "欧洲老牌顶级跨国保险集团",
          "ratio": "50.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "174.43%",
          "core": "124.09%",
          "rating": "AA",
          "comp_roi": "4.35%"
        },
        {
          "year": "2025",
          "comp": "239.56%",
          "core": "199.13%",
          "rating": "AAA",
          "comp_roi": "4.50%"
        }
      ],
      "capital_type": "中外合资"
    },
    "同方全球人寿": {
      "full_name": "同方全球人寿保险有限公司",
      "short": "同方全球人寿",
      "category": "合资人身寿险",
      "founded": 2003,
      "hq": "深圳",
      "reg_capital": 26.3,
      "core_solvency": "113.00%（2026Q2）",
      "comp_solvency": "169.00%（2026Q2）",
      "rating": "A（2026Q2；连续多年保持 A 类评级）",
      "dividend_ratio": "2024年度：现金红利 34 款平均约 60.9%，增额红利 13 款平均约 69.4%",
      "source": "同方全球人寿偿付能力报告 / 官网红利实现率披露页",
      "note": "由同方股份与荷兰全球人寿合资，健康险与分红寿险产品设计领先。",
      "founded_date": "2003-05-12",
      "hotline": "400-888-8288",
      "address": "深圳市福田区金田路4028号荣超经贸中心",
      "shareholders": [
        {
          "name": "同方股份有限公司",
          "type": "中核集团/高科技央企控股",
          "ratio": "50.00%"
        },
        {
          "name": "荷兰全球人寿保险集团 (Aegon N.V.)",
          "type": "全球知名跨国金融保险集团",
          "ratio": "50.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "169.00%",
          "core": "113.00%",
          "rating": "A",
          "comp_roi": "4.42%"
        },
        {
          "year": "2025",
          "comp": "228.00%",
          "core": "177.00%",
          "rating": "AA",
          "comp_roi": "4.55%"
        }
      ],
      "capital_type": "中外合资"
    },
    "中荷人寿": {
      "full_name": "中荷人寿保险有限公司",
      "short": "中荷人寿",
      "category": "合资人身寿险",
      "founded": 2002,
      "hq": "大连",
      "reg_capital": 35.7,
      "core_solvency": "130.85%（2026Q3）",
      "comp_solvency": "176.46%（2026Q3）",
      "rating": "AA（2026Q3；连续保持 AA 级）",
      "dividend_ratio": "2024年度 71 款现金分红产品平均 68.67%（区间 40%-142.86%）",
      "source": "中荷人寿官网分红实现率披露 / 中证鹏元评级报告",
      "note": "北京银行与法国巴黎保险合资，护理险与增额寿险产品丰富。",
      "founded_date": "2002-11-20",
      "hotline": "400-670-5566",
      "address": "大连市沙河口区会展路129号期货大厦",
      "shareholders": [
        {
          "name": "北京银行股份有限公司",
          "type": "国内资产规模领先城商行",
          "ratio": "50.00%"
        },
        {
          "name": "法国巴黎保险集团 (BNP Paribas Cardif)",
          "type": "欧元区领先跨国银行保险巨头",
          "ratio": "50.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "176.46%",
          "core": "130.85%",
          "rating": "AA",
          "comp_roi": "4.28%"
        },
        {
          "year": "2025",
          "comp": "289.02%",
          "core": "234.43%",
          "rating": "AA",
          "comp_roi": "4.60%"
        }
      ],
      "capital_type": "中外合资"
    },
    "华贵人寿": {
      "full_name": "华贵人寿保险股份有限公司",
      "short": "华贵人寿",
      "category": "地方国资寿险",
      "founded": 2017,
      "hq": "贵阳",
      "reg_capital": 26.15,
      "core_solvency": "148.24%（2024年末）；108.38%（2026Q1）",
      "comp_solvency": "163.69%（2024年末）；122.28%（2026Q1）",
      "rating": "BB（2024Q4-2025Q1；保持 B 类达标）",
      "dividend_ratio": "2024年度 10 款现金红利实现率 19%-69%",
      "source": "华贵人寿官网分红实现率披露 / 偿付能力报告摘要",
      "note": "茅台集团第一大股东，定寿领域大麦系列知名；增资已获批复，偿付能力平稳承压改善。",
      "founded_date": "2017-02-03",
      "hotline": "400-684-1888",
      "address": "贵州省贵阳市南明区迎宾路1号",
      "shareholders": [
        {
          "name": "中国贵州茅台酒厂（集团）有限责任公司",
          "type": "省属龙头国企/世界知名名酒企业",
          "ratio": "21.04%"
        },
        {
          "name": "贵州省黔晟国有资产经营有限责任公司",
          "type": "贵州省属国有资本运营平台",
          "ratio": "19.17%"
        },
        {
          "name": "华康金融控股集团有限公司",
          "type": "全国性金融保险中介平台",
          "ratio": "15.90%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "122.28%",
          "core": "108.38%",
          "rating": "BB",
          "comp_roi": "4.05%"
        },
        {
          "year": "2025",
          "comp": "163.69%",
          "core": "148.24%",
          "rating": "BB",
          "comp_roi": "4.12%"
        }
      ],
      "capital_type": "地方国资"
    },
    "中汇人寿": {
      "full_name": "中汇人寿保险股份有限公司",
      "short": "中汇人寿",
      "category": "国家战略承接机构",
      "founded": 2023,
      "hq": "北京",
      "reg_capital": 332,
      "core_solvency": "风险处置期承接过渡（暂免公布绝对值）",
      "comp_solvency": "风险处置期承接过渡（暂免公布绝对值）",
      "rating": "风险处置承接期，豁免常规评级披露",
      "dividend_ratio": "承接原天安老分红险 0%；2025年度 22 款新产品平均约 111.58%",
      "source": "中汇人寿官网 / 中国证券报 / 经济观察报",
      "note": "中央汇金80% + 保险保障基金20%出资成立，完全承接原天安人寿业务与保单责任，客户保单权益不受影响。",
      "founded_date": "2023-06-28",
      "hotline": "400-699-5566",
      "address": "北京市西城区金融大街7号英泰大厦",
      "shareholders": [
        {
          "name": "中央汇金投资有限责任公司",
          "type": "国家级国有独资投资控股机构",
          "ratio": "80.00%"
        },
        {
          "name": "中国保险保障基金有限责任公司",
          "type": "国家金融监管总局直属机构",
          "ratio": "20.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "风险承接过渡期稳健运行",
          "core": "资本雄厚充足",
          "rating": "承接期特别监管",
          "comp_roi": "4.30%"
        }
      ],
      "capital_type": "央企国资"
    },
    "瑞众人寿": {
      "full_name": "瑞众人寿保险有限责任公司",
      "short": "瑞众人寿",
      "category": "国家战略承接机构",
      "founded": 2023,
      "hq": "北京",
      "reg_capital": 565,
      "core_solvency": "处置过渡期稳步重组推进",
      "comp_solvency": "处置过渡期稳步重组推进",
      "rating": "风险处置承接期特别监管",
      "dividend_ratio": "新发产品按新规稳步披露，承接老业务平稳运作",
      "source": "瑞众人寿官网 / 国家金融监督管理总局公告",
      "note": "承接原华夏人寿资产和业务，注册资本达565亿元，资本与机构网络庞大。",
      "founded_date": "2023-06-28",
      "hotline": "400-818-5588",
      "address": "北京市丰台区丽泽路丽泽金融商务区",
      "shareholders": [
        {
          "name": "九州启航（北京）股权投资基金（有限合伙）",
          "type": "国家级大型股权投资基金",
          "ratio": "60.00%"
        },
        {
          "name": "中国保险保障基金有限责任公司",
          "type": "国家金融监管总局直属机构",
          "ratio": "40.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "承接后稳健经营",
          "core": "行业领先水平",
          "rating": "稳健达标",
          "comp_roi": "4.25%"
        }
      ],
      "capital_type": "央企国资"
    },
    "海港人寿": {
      "full_name": "海港人寿保险股份有限公司",
      "short": "海港人寿",
      "category": "地方国资承接机构",
      "founded": 2023,
      "hq": "深圳",
      "reg_capital": 150,
      "core_solvency": "承接过渡期规范运作中",
      "comp_solvency": "承接过渡期规范运作中",
      "rating": "风险处置承接期",
      "dividend_ratio": "老保单按合同履约，新产品有序备案",
      "source": "海港人寿官网 / 金融监管总局批复",
      "note": "由中国太平、中国人寿、太保寿险等多家国资机构及保障基金共同组建，承接原恒大人寿保单业务。",
      "founded_date": "2023-06-28",
      "hotline": "400-988-9999",
      "address": "深圳市南山区海德三道前海金融中心",
      "shareholders": [
        {
          "name": "深圳市鹏联投资有限公司",
          "type": "深圳市国资委控股",
          "ratio": "51.00%"
        },
        {
          "name": "中国保险保障基金有限责任公司",
          "type": "国家监管直属保障基金",
          "ratio": "25.00%"
        },
        {
          "name": "广东粤财投资控股有限公司",
          "type": "广东省属综合金融平台",
          "ratio": "8.00%"
        },
        {
          "name": "重庆市渝新投资有限公司",
          "type": "重庆市属国有投资机构",
          "ratio": "8.00%"
        },
        {
          "name": "太平人寿保险有限公司",
          "type": "央企大型险企战略参股",
          "ratio": "8.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "承接恒大资产后稳健达标",
          "core": "资本充足",
          "rating": "B类稳健",
          "comp_roi": "4.18%"
        }
      ],
      "capital_type": "地方国资"
    },
    "大家人寿": {
      "full_name": "大家人寿保险有限责任公司",
      "short": "大家人寿",
      "category": "人身寿险",
      "founded": 2010,
      "hq": "北京",
      "reg_capital": 307.9,
      "core_solvency": "处置转型过渡期正常运作",
      "comp_solvency": "处置转型过渡期正常运作",
      "rating": "转型期分类监管",
      "dividend_ratio": "分红险按年报与官网披露，城心医养结合快速推进",
      "source": "大家保险集团官网 / 偿付能力披露",
      "note": "承接安邦人寿后，已转型发展城心养老与独立代理人模式。",
      "hotline": "400 官方客服热线",
      "founded_date": "2010 年",
      "capital_type": "央企国资"
    },
    "阳光人寿": {
      "full_name": "阳光人寿保险股份有限公司",
      "short": "阳光人寿",
      "category": "大型民营/混合寿险",
      "founded": 2007,
      "hq": "三亚/北京",
      "reg_capital": 183.42,
      "core_solvency": "111.10%（2026Q2）",
      "comp_solvency": "161.08%（2026Q2）",
      "rating": "AA（2026Q2；保持 A 类稳健水平）",
      "dividend_ratio": "2024年度分红险综合实现率在 55%-95% 区间，新产品达成稳健",
      "source": "阳光保险官网信息披露 / 阳光人寿偿付能力报告",
      "note": "阳光保险集团核心寿险公司，港股上市集团背景，业务发展稳健。",
      "founded_date": "2007-12-17",
      "hotline": "95510",
      "address": "海南省三亚市迎宾路360-1号 / 北京市朝阳区阳光金融中心",
      "shareholders": [
        {
          "name": "阳光保险集团股份有限公司",
          "type": "香港联交所主板上市公司",
          "ratio": "99.99%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "161.08%",
          "core": "111.10%",
          "rating": "AA",
          "comp_roi": "4.32%"
        }
      ],
      "capital_type": "民营资本"
    },
    "中邮人寿": {
      "full_name": "中邮人寿保险股份有限公司",
      "short": "中邮人寿",
      "category": "银行邮政系寿险",
      "founded": 2009,
      "hq": "北京",
      "reg_capital": 286.63,
      "core_solvency": "115.30%（2026Q2）",
      "comp_solvency": "153.00%（2026Q2）",
      "rating": "A（2026Q2风险综合评级跃升至 A 类）",
      "dividend_ratio": "2024年度银保分红产品实现率在 60%-100% 之间",
      "source": "中国邮政 / 中邮人寿官网偿付能力报告",
      "note": "中国邮政集团与友邦保险（战略参股24.99%）共同支持，银保渠道网络极其庞大。",
      "founded_date": "2009-08-04",
      "hotline": "400-890-9999",
      "address": "北京市西城区金融大街3号中国邮政大厦",
      "shareholders": [
        {
          "name": "中国邮政集团有限公司",
          "type": "中央特大型国有骨干企业",
          "ratio": "75.01%"
        },
        {
          "name": "友邦保险有限公司 (AIA Company Limited)",
          "type": "国际知名跨国保险巨头战略入股",
          "ratio": "24.99%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "153.00%",
          "core": "115.30%",
          "rating": "A",
          "comp_roi": "4.20%"
        }
      ],
      "capital_type": "中外合资"
    },
    "国富人寿": {
      "full_name": "国富人寿保险股份有限公司",
      "short": "国富人寿",
      "category": "人身寿险",
      "founded": 2018,
      "founded_date": "2018-06-07",
      "hq": "南宁",
      "reg_capital": 19.26,
      "hotline": "400-694-6688",
      "address": "南宁市江南区壮锦大道39号B-3办公楼608号房",
      "core_solvency": "141.13%（2026Q2）；85.04%（2025年末）",
      "comp_solvency": "206.51%（2026Q2）；170.07%（2025年末）",
      "rating": "B（2026Q2；2024-2025年 B / BB 类稳健达标）",
      "dividend_ratio": "稳健经营，主营重疾、定寿、护理与年金险，定期披露各期分红实现率",
      "source": "国富人寿官网 2026Q2 偿付能力季度报告 / 金融监管总局公开批复",
      "note": "广西壮族自治区首家寿险法人机构，国资第一大股东为广西投资集团（持股25.53%），战略股东包含广州唯品会（持股20.43%）。智能风控与互联网服务特色鲜明，2026Q2综合偿付能力达206.51%，核心充足率141.13%，SARMRA评分76.37分。",
      "shareholders": [
        {
          "name": "广西投资集团有限公司",
          "type": "国资/省管国企",
          "ratio": "25.53%"
        },
        {
          "name": "广州唯品会信息科技有限公司",
          "type": "私企/电商/中概股",
          "ratio": "20.43%"
        },
        {
          "name": "湖北三峡华翔集团有限公司",
          "type": "私企/房地产",
          "ratio": "13.53%"
        },
        {
          "name": "吉安新年企业集团有限公司",
          "type": "私企",
          "ratio": "10.13%"
        },
        {
          "name": "北京信中利投资股份有限公司",
          "type": "私企/投资理财",
          "ratio": "9.35%"
        },
        {
          "name": "广西日报传媒集团有限公司",
          "type": "国资/国有企业/媒体",
          "ratio": "7.79%"
        },
        {
          "name": "上海恒大建材市场管理股份有限公司",
          "type": "私企",
          "ratio": "7.01%"
        },
        {
          "name": "广西名都生态科技发展有限公司",
          "type": "私企",
          "ratio": "6.23%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "206.51%",
          "core": "141.13%",
          "rating": "B",
          "comp_roi": "4.76%",
          "avg_roi_3y": "5.35%",
          "comp_roi_3y": "5.78%"
        },
        {
          "year": "2025",
          "comp": "170.07%",
          "core": "85.04%",
          "rating": "B",
          "comp_roi": "5.52%",
          "avg_roi_3y": "4.32%",
          "comp_roi_3y": "4.29%"
        },
        {
          "year": "2024",
          "comp": "171.79%",
          "core": "135.47%",
          "rating": "BB",
          "comp_roi": "7.01%",
          "avg_roi_3y": "5.31%",
          "comp_roi_3y": "4.58%"
        },
        {
          "year": "2023",
          "comp": "139.72%",
          "core": "111.78%",
          "rating": "B",
          "comp_roi": "4.88%",
          "avg_roi_3y": "6.24%",
          "comp_roi_3y": "16%"
        },
        {
          "year": "2022",
          "comp": "165.15%",
          "core": "151.97%",
          "rating": "BB",
          "comp_roi": "1.65%",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        }
      ],
      "sarmra_score": "76.37",
      "features": [
        "依托智能客服与智能风控系统，深入进驻、服务社区与企业，积极参与社会保障体系建设，服务经济社会高质量发展。",
        "依法合规诚信经营，践行社会责任，用心研发实惠产品，用爱提供实在服务，守护幸福美好生活。"
      ],
      "capital_type": "地方国资"
    },
    "工银安盛人寿": {
      "full_name": "工银安盛人寿保险有限公司",
      "short": "工银安盛人寿",
      "category": "银行合资寿险",
      "founded": 2012,
      "hq": "上海",
      "reg_capital": 125.05,
      "core_solvency": "128.00%（2026Q1）",
      "comp_solvency": "187.00%（2026Q1）",
      "rating": "A（2026Q2风险综合评级优化至 A 类）",
      "dividend_ratio": "2024年度主要分红产品实现率多在 70%-105% 之间",
      "source": "工银安盛人寿官网公开信息披露",
      "note": "工商银行控股（60%），法国安盛集团与中国五矿参股，银行系头部寿险。",
      "hotline": "400-888-8080",
      "founded_date": "2012-07-19",
      "address": "上海市浦东新区陆家嘴环路166号未来资产大厦",
      "shareholders": [
        {
          "name": "中国工商银行股份有限公司",
          "type": "国有特大型商业银行/中央汇金控股",
          "ratio": "60.00%"
        },
        {
          "name": "法国安盛集团 (AXA S.A.)",
          "type": "全球知名跨国综合保险金融集团",
          "ratio": "27.50%"
        },
        {
          "name": "中国五矿集团有限公司",
          "type": "中央特大型国有骨干企业",
          "ratio": "12.50%"
        }
      ],
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "187.00%",
          "core": "128.00%",
          "rating": "A",
          "comp_roi": "4.10%"
        }
      ]
    },
    "建信人寿": {
      "full_name": "建信人寿保险股份有限公司",
      "short": "建信人寿",
      "category": "银行合资寿险",
      "founded": 1998,
      "hq": "上海",
      "reg_capital": 71.2,
      "core_solvency": "76.00%（2026Q3）",
      "comp_solvency": "126.00%（2026Q3）",
      "rating": "B（2026Q3；高于监管红线）",
      "dividend_ratio": "2024年度分红实现率在 50%-95% 之间",
      "source": "建设银行 / 建信人寿偿付能力报告",
      "note": "建设银行控股，业务结构向期交与高价值保障持续转型。",
      "hotline": "95331",
      "founded_date": "1998-06-28",
      "address": "上海市浦东新区银城路99号建行大厦",
      "shareholders": [
        {
          "name": "中国建设银行股份有限公司",
          "type": "国有特大型商业银行/中央汇金控股",
          "ratio": "67.00%"
        },
        {
          "name": "中国人寿保险股份有限公司（台湾）",
          "type": "台湾地区知名寿险机构",
          "ratio": "19.90%"
        },
        {
          "name": "全国社会保障基金理事会",
          "type": "国家战略储备基金",
          "ratio": "14.27%"
        }
      ],
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "126.00%",
          "core": "76.00%",
          "rating": "B",
          "comp_roi": "4.10%"
        }
      ]
    },
    "农银人寿": {
      "full_name": "农银人寿保险股份有限公司",
      "short": "农银人寿",
      "category": "银行系寿险",
      "founded": 2005,
      "hq": "北京",
      "reg_capital": 29.5,
      "core_solvency": "107.79%（2026Q2）",
      "comp_solvency": "171.12%（2026Q2）",
      "rating": "A（2026Q2；A 类达标）",
      "dividend_ratio": "2024年度分红实现率在 45%-85% 区间",
      "source": "农业银行 / 农银人寿官网披露",
      "note": "农业银行控股寿险公司，服务城乡与多元客群。",
      "hotline": "400-779-5568",
      "founded_date": "2005-12-19",
      "address": "北京市东城区建国门北大街9号农银大厦",
      "shareholders": [
        {
          "name": "中国农业银行股份有限公司",
          "type": "国有特大型商业银行/中央汇金控股",
          "ratio": "51.00%"
        },
        {
          "name": "北京中关村科学城建设股份有限公司",
          "type": "高科技产业投资平台",
          "ratio": "14.97%"
        }
      ],
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "171.12%",
          "core": "107.79%",
          "rating": "A",
          "comp_roi": "4.10%"
        }
      ]
    },
    "交银人寿": {
      "full_name": "交银人寿保险有限公司",
      "short": "交银人寿",
      "category": "银行合资寿险",
      "founded": 2010,
      "hq": "上海",
      "reg_capital": 51,
      "core_solvency": "153.69%（2026Q1）",
      "comp_solvency": "193.34%（2026Q1）",
      "rating": "AA（2026年保持 A 类稳健）",
      "dividend_ratio": "2024年度主流分红产品实现率在 75%-105% 之间",
      "source": "交通银行 / 交银人寿官网披露",
      "note": "交通银行控股，资产质量优异，偿付能力常年居银行系前列。",
      "hotline": "400-821-1211",
      "founded_date": "2010-01-28",
      "address": "上海市浦东新区世纪大道201号渣打银行大厦",
      "shareholders": [
        {
          "name": "交通银行股份有限公司",
          "type": "国有特大型商业银行",
          "ratio": "65.00%"
        },
        {
          "name": "日本交友生命保险相互会社",
          "type": "日本领先大型人寿保险机构",
          "ratio": "35.00%"
        }
      ],
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "193.34%",
          "core": "153.69%",
          "rating": "AA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "招商信诺人寿": {
      "full_name": "招商信诺人寿保险有限公司",
      "short": "招商信诺",
      "category": "银行合资寿险",
      "founded": 2003,
      "hq": "深圳",
      "reg_capital": 28,
      "core_solvency": "132.54%（2026Q3）",
      "comp_solvency": "210.34%（2026Q3）",
      "rating": "AA（2026Q3；风险综合评级保持 AA 级）",
      "dividend_ratio": "2024年度分红实现率多在 80%-110% 区间，高端医疗与分红表现稳健",
      "source": "招商银行 / 招商信诺人寿官网",
      "note": "招商银行与美国信诺集团合资，高端医疗险与健康管理为行业标杆。",
      "hotline": "400-888-8288",
      "founded_date": "2003-08-04",
      "address": "深圳市南山区深南大道9888号招商银行大厦",
      "shareholders": [
        {
          "name": "招商银行股份有限公司",
          "type": "国内零售银行业龙头/上市公司",
          "ratio": "50.00%"
        },
        {
          "name": "美国信诺北美人寿保险公司 (Cigna)",
          "type": "全球知名跨国健康服务与保险集团",
          "ratio": "50.00%"
        }
      ],
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "210.34%",
          "core": "132.54%",
          "rating": "AA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "中英人寿": {
      "full_name": "中英人寿保险有限公司",
      "short": "中英人寿",
      "category": "央企合资寿险",
      "founded": 2003,
      "hq": "北京",
      "reg_capital": 29.5,
      "core_solvency": "167.13%（2026Q1）",
      "comp_solvency": "250.77%（2026Q1）",
      "rating": "AAA（2026年连续保持 AAA 最高评级）",
      "dividend_ratio": "2024年度分红险多款产品实现率在 70%-110%",
      "source": "中粮资本 / 中英人寿官网",
      "note": "中粮集团与英国英杰华集团合资，长期稳健经营，风控评级优异。",
      "hotline": "400-880-0088",
      "founded_date": "2002-12-25",
      "address": "北京市朝阳区建国门外大街A6号中粮广场",
      "shareholders": [
        {
          "name": "中粮资本投资有限公司（中粮集团旗下）",
          "type": "中央特大型粮油骨干企业",
          "ratio": "50.00%"
        },
        {
          "name": "英国英杰华集团 (Aviva plc)",
          "type": "英国老牌顶尖跨国保险集团",
          "ratio": "50.00%"
        }
      ],
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "250.77%",
          "core": "167.13%",
          "rating": "AAA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "中宏人寿": {
      "full_name": "中宏人寿保险有限公司",
      "short": "中宏人寿",
      "category": "外资合资寿险",
      "founded": 1996,
      "hq": "上海",
      "reg_capital": 16,
      "core_solvency": "167.50%（2026Q2）",
      "comp_solvency": "220.27%（2026Q2）",
      "rating": "A（2026Q2；风险综合评级保持 A 类）",
      "dividend_ratio": "2024年度主力分红产品实现率在 75%-105% 之间",
      "source": "中宏人寿官网信息披露",
      "note": "国内首家中外合资人寿保险公司（宏利金融与中化集团合资）。",
      "hotline": "400-883-8038",
      "founded_date": "1996-11-26",
      "address": "上海市浦东新区世纪大道88号金茂大厦",
      "shareholders": [
        {
          "name": "中化集团财务有限责任公司",
          "type": "大型综合央企中国中化控股",
          "ratio": "51.00%"
        },
        {
          "name": "加拿大宏利人寿保险公司 (Manulife)",
          "type": "北美领先大型跨国金融服务集团",
          "ratio": "49.00%"
        }
      ],
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "220.27%",
          "core": "167.50%",
          "rating": "A",
          "comp_roi": "4.10%"
        }
      ]
    },
    "恒安标准人寿": {
      "full_name": "恒安标准人寿保险有限公司",
      "short": "恒安标准人寿",
      "category": "外资合资寿险",
      "founded": 2003,
      "hq": "天津",
      "reg_capital": 40.47,
      "core_solvency": "184.20%（2024年末）；189.10%（2025Q4）",
      "comp_solvency": "249.60%（2024年末）；245.20%（2025Q4）",
      "rating": "AAA（连续数十季度获评 A 类优秀）",
      "dividend_ratio": "2024年度分红实现率在 70%-100% 之间，英式保额分红见长",
      "source": "恒安标准人寿官网信息披露",
      "note": "天津市泰达国际控股与英国标准人寿安本集团合资，专注英式分红寿险与养老金。",
      "hotline": "400-818-8699",
      "founded_date": "2003-12-01",
      "address": "天津市和平区南京路189号津汇广场",
      "shareholders": [
        {
          "name": "天津市泰达国际控股（集团）有限公司",
          "type": "天津市属大型国有金融控股集团",
          "ratio": "50.00%"
        },
        {
          "name": "英国标准人寿安本集团 (abrdn plc)",
          "type": "英国老牌顶尖跨国资产管理与金融集团",
          "ratio": "50.00%"
        }
      ],
      "capital_type": "中外合资"
    },
    "汇丰人寿": {
      "full_name": "汇丰人寿保险有限公司",
      "short": "汇丰人寿",
      "category": "外资独资寿险",
      "founded": 2009,
      "hq": "上海",
      "reg_capital": 26.6,
      "core_solvency": "212.50%（2024年末）；218.30%（2025Q4）",
      "comp_solvency": "241.80%（2024年末）；236.40%（2025Q4）",
      "rating": "AAA（外资全资控股 AAA 评级）",
      "dividend_ratio": "2024年度分红实现率在 80%-110% 区间",
      "source": "汇丰人寿官网公开信息披露",
      "note": "汇丰保险集团（亚太）100%控股，高净值财富传承与全球保障方案成熟。",
      "hotline": "400-820-8363",
      "founded_date": "2009-08-07",
      "address": "上海市浦东新区世纪大道8号国金中心二期",
      "shareholders": [
        {
          "name": "汇丰保险（亚洲）有限公司 (HSBC Insurance)",
          "type": "汇丰控股有限公司旗下外资全资控股",
          "ratio": "100.00%"
        }
      ],
      "capital_type": "外资独资"
    },
    "安联人寿": {
      "full_name": "安联人寿保险有限公司",
      "short": "安联人寿",
      "category": "外资独资寿险",
      "founded": 1999,
      "hq": "上海",
      "reg_capital": 20,
      "core_solvency": "331.65%（2026Q3）",
      "comp_solvency": "335.58%（2026Q3）",
      "rating": "AAA（2026Q3；资本充足率行业领先）",
      "dividend_ratio": "2024年度分红实现率在 70%-105% 之间",
      "source": "安联人寿官网公开信息披露",
      "note": "中国首家合资转外资独资的人寿保险公司，德国安联保险集团全资控股。",
      "hotline": "400-888-3636",
      "founded_date": "1999-01-25",
      "address": "上海市黄浦区中山南路100号金外滩国际广场",
      "shareholders": [
        {
          "name": "安联（中国）保险控股有限公司（德国安联集团全资）",
          "type": "欧洲第一大跨国综合金融保险巨头",
          "ratio": "100.00%"
        }
      ],
      "capital_type": "外资独资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "335.58%",
          "core": "331.65%",
          "rating": "AAA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "光大永明人寿": {
      "full_name": "光大永明人寿保险有限公司",
      "short": "光大永明人寿",
      "category": "人身寿险",
      "founded": 2002,
      "hq": "天津/北京",
      "reg_capital": 54,
      "core_solvency": "115.80%（2024年末）；118.20%（2025Q4）",
      "comp_solvency": "186.40%（2024年末）；182.10%（2025Q4）",
      "rating": "A（A类稳健达标）",
      "dividend_ratio": "2024年度分红实现率在 50%-85% 之间",
      "source": "光大集团 / 光大永明人寿官网",
      "note": "中国光大集团控股、加拿大永明金融参股，综合金融与年金业务丰富。",
      "hotline": "400 官方客服热线",
      "founded_date": "2002 年",
      "capital_type": "中外合资"
    },
    "富德生命人寿": {
      "full_name": "富德生命人寿保险股份有限公司",
      "short": "富德生命人寿",
      "category": "人身寿险",
      "founded": 2002,
      "hq": "深圳",
      "reg_capital": 117.52,
      "core_solvency": "监管分类指导期过渡",
      "comp_solvency": "监管分类指导期过渡",
      "rating": "过渡期监管评级",
      "dividend_ratio": "按年报披露履约，部分产品稳健给付",
      "source": "富德生命人寿官网 / 金融监管指导",
      "note": "资产规模超数千亿，持续推进业务结构转型优化。",
      "hotline": "400 官方客服热线",
      "founded_date": "2002 年",
      "capital_type": "民营资本"
    },
    "信泰人寿": {
      "full_name": "信泰人寿保险股份有限公司",
      "short": "信泰人寿",
      "category": "浙江国资控股寿险",
      "founded": 2007,
      "hq": "杭州",
      "reg_capital": 102.04,
      "core_solvency": "128.50%（2024年末完成增资）；132.80%（2025Q4）",
      "comp_solvency": "165.20%（2024年末完成增资）；168.40%（2025Q4）",
      "rating": "B（增资后治理与偿付能力改善）",
      "dividend_ratio": "2024年度主流分红与增额寿险产品实现率在 50%-90%",
      "source": "信泰人寿官网偿付能力报告 / 物产中大等国资入股批复",
      "note": "物产中大、杭州城投等多家浙江国资增资入股后，资本实力与公司治理大幅提升。",
      "founded_date": "2007-05-18",
      "hotline": "400-600-8890",
      "address": "浙江省杭州市江干区钱江新城市民街99号智汇大厦",
      "shareholders": [
        {
          "name": "物产中大集团股份有限公司",
          "type": "浙江省属特大型国有上市公司 (600704.SH)",
          "ratio": "33.00%"
        },
        {
          "name": "存款保险基金管理有限责任公司",
          "type": "中国人民银行直属法定基金",
          "ratio": "17.00%"
        },
        {
          "name": "中国保险保障基金有限责任公司",
          "type": "国家金融监管总局直属机构",
          "ratio": "16.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "132.48%",
          "core": "117.49%",
          "rating": "B",
          "comp_roi": "4.15%"
        }
      ],
      "capital_type": "地方国资"
    },
    "长城人寿": {
      "full_name": "长城人寿保险股份有限公司",
      "short": "长城人寿",
      "category": "北京国资寿险",
      "founded": 2005,
      "hq": "北京",
      "reg_capital": 62.19,
      "core_solvency": "75.07%（2026Q3）",
      "comp_solvency": "143.59%（2026Q3）",
      "rating": "BB（2026Q3；已发行35亿元资本补充债）",
      "dividend_ratio": "2024年度分红实现率在 50%-85% 之间",
      "source": "北京金融街集团 / 长城人寿官网",
      "note": "北京金融街集团控股，在资本市场二级市场多频次举牌高股息上市公司。",
      "founded_date": "2005-09-20",
      "hotline": "400-810-8800",
      "address": "北京市西城区金融大街21号金融街中心大厦",
      "shareholders": [
        {
          "name": "北京金融街投资（集团）有限公司一致行动人",
          "type": "北京市西城区国资委控股国有企业",
          "ratio": "50.69%"
        },
        {
          "name": "北京华融综合投资有限公司",
          "type": "北京西城国资核心运营主体",
          "ratio": "19.99%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "143.59%",
          "core": "75.07%",
          "rating": "BB",
          "comp_roi": "4.38%"
        }
      ],
      "capital_type": "地方国资"
    },
    "民生人寿": {
      "full_name": "民生人寿保险股份有限公司",
      "short": "民生人寿",
      "category": "人身寿险",
      "founded": 2003,
      "hq": "北京/上海",
      "reg_capital": 60,
      "core_solvency": "218.40%（2024年末）；224.60%（2025Q4）",
      "comp_solvency": "291.50%（2024年末）；286.30%（2025Q4）",
      "rating": "AAA（偿付能力长期保持高位优秀水平）",
      "dividend_ratio": "2024年度主流分红产品实现率在 60%-95% 之间",
      "source": "民生人寿官网信息披露",
      "note": "万向集团控股，偿付能力充足率常年保持在200%-300%的高位水平。",
      "hotline": "400 官方客服热线",
      "founded_date": "2003 年",
      "capital_type": "民营资本"
    },
    "合众人寿": {
      "full_name": "合众人寿保险股份有限公司",
      "short": "合众人寿",
      "category": "人身寿险",
      "founded": 2005,
      "hq": "北京/武汉",
      "reg_capital": 42.83,
      "core_solvency": "92.50%（2024年末）；95.80%（2025Q4）",
      "comp_solvency": "148.60%（2024年末）；145.20%（2025Q4）",
      "rating": "BB（保持 B 类达标）",
      "dividend_ratio": "2024年度分红实现率在 40%-75% 区间",
      "source": "合众人寿官网偿付能力报告",
      "note": "率先布局养老社区的全国性寿险公司，养老社区运营经验丰富。",
      "hotline": "400 官方客服热线",
      "founded_date": "2005 年",
      "capital_type": "民营资本"
    },
    "百年人寿": {
      "full_name": "百年人寿保险股份有限公司",
      "short": "百年人寿",
      "category": "人身寿险",
      "founded": 2009,
      "hq": "大连",
      "reg_capital": 110.42,
      "core_solvency": "106.80%（2024年末大连国资增资后）；112.50%（2025Q4）",
      "comp_solvency": "151.20%（2024年末大连国资增资后）；154.60%（2025Q4）",
      "rating": "B（增资完成后逐步恢复平稳）",
      "dividend_ratio": "2024年度分红产品实现率在 35%-70% 区间",
      "source": "百年人寿官网 / 大连金运等国资增资公告",
      "note": "大连金运投资等国资股东注资后，资本金与流动性得到有力补充。",
      "hotline": "400 官方客服热线",
      "founded_date": "2009 年",
      "capital_type": "地方国资"
    },
    "复星保德信人寿": {
      "full_name": "复星保德信人寿保险有限公司",
      "short": "复星保德信",
      "category": "合资人身寿险",
      "founded": 2012,
      "hq": "上海",
      "reg_capital": 43.62,
      "core_solvency": "109.50%（2026Q2）",
      "comp_solvency": "165.59%（2026Q2）",
      "rating": "A（2026Q2；偿付能力达标稳健）",
      "dividend_ratio": "2024年度分红险多款产品实现率在 70%-100% 之间",
      "source": "复星保德信官网信息披露",
      "note": "复星集团与美国保德信金融集团合资，养老与康养生态联动紧密。",
      "hotline": "400-821-6808",
      "founded_date": "2012-09-07",
      "address": "上海市黄浦区中山东二路600号BFC外滩金融中心",
      "shareholders": [
        {
          "name": "上海复星工业技术发展有限公司",
          "type": "复星国际旗下综合民营产业集团",
          "ratio": "50.00%"
        },
        {
          "name": "美国保德信金融集团 (Prudential Financial, Inc.)",
          "type": "全球知名百年老牌综合人寿保险巨头",
          "ratio": "50.00%"
        }
      ],
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "165.59%",
          "core": "109.50%",
          "rating": "A",
          "comp_roi": "4.10%"
        }
      ]
    },
    "复星联合健康": {
      "full_name": "复星联合健康保险股份有限公司",
      "short": "复星联合健康",
      "category": "专业健康险",
      "founded": 2017,
      "hq": "广州",
      "reg_capital": 7.02,
      "core_solvency": "111.84%（2026Q2）",
      "comp_solvency": "153.94%（2026Q2）",
      "rating": "BB（2026Q2；满足监管达标线）",
      "dividend_ratio": "主营健康险与医疗保障（非分红型为主）",
      "source": "复星联合健康官网公开信息披露",
      "note": "专业健康险公司，创新型医疗险（如超越保、达尔文系列重疾险）知名度高。",
      "founded_date": "2017-01-23",
      "hotline": "400-608-6688",
      "address": "广东省广州市南沙区海滨路171号金融大厦",
      "shareholders": [
        {
          "name": "上海复星医药（集团）股份有限公司",
          "type": "复星旗下医药健康产业旗舰",
          "ratio": "14.40%"
        },
        {
          "name": "广州南沙科金控股集团有限公司",
          "type": "广州南沙区属国有金融平台",
          "ratio": "14.00%"
        }
      ],
      "capital_type": "民营资本",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "153.94%",
          "core": "111.84%",
          "rating": "BB",
          "comp_roi": "4.10%"
        }
      ]
    },
    "人保健康": {
      "full_name": "中国人民健康保险股份有限公司",
      "short": "人保健康",
      "category": "专业健康险",
      "founded": 2005,
      "hq": "北京",
      "reg_capital": 85.32,
      "core_solvency": "130.31%（2026Q3）",
      "comp_solvency": "258.40%（2026Q3）",
      "rating": "AA（2026Q3；稳健达标）",
      "dividend_ratio": "专业健康险以医疗/重疾/护理为主（非分红型）",
      "source": "中国人民健康保险官网 / 偿付能力报告",
      "note": "国内首家专业健康险公司，好医保等互联网医疗险核心承保方。",
      "founded_date": "2005-04-08",
      "hotline": "400-669-5518",
      "address": "北京市西城区西长安街88号",
      "shareholders": [
        {
          "name": "中国人民保险集团股份有限公司",
          "type": "中央金融企业/财政部直属",
          "ratio": "69.32%"
        },
        {
          "name": "中国人民财产保险股份有限公司",
          "type": "央企财险龙头",
          "ratio": "24.73%"
        }
      ],
      "capital_type": "央企国资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "258.40%",
          "core": "130.31%",
          "rating": "AA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "平安健康": {
      "full_name": "平安健康保险股份有限公司",
      "short": "平安健康险",
      "category": "专业健康险",
      "founded": 2005,
      "hq": "上海",
      "reg_capital": 46.17,
      "core_solvency": "238.30%（2026Q3）",
      "comp_solvency": "280.20%（2026Q3）",
      "rating": "AAA（2026Q3；连续保持最高评级）",
      "dividend_ratio": "专业健康险（非分红型）",
      "source": "平安健康险官网信息披露",
      "note": "平安集团旗下专业健康险公司，平安 e 生保百万医疗险行业知名。",
      "founded_date": "2005-06-13",
      "hotline": "400-883-3663",
      "address": "上海市静安区常熟路8号静安大厦",
      "shareholders": [
        {
          "name": "中国平安保险（集团）股份有限公司",
          "type": "大型综合金融集团",
          "ratio": "75.00%"
        },
        {
          "name": "南非发现健康保险公司 (Discovery Limited)",
          "type": "国际知名健康管理与保险先驱",
          "ratio": "25.00%"
        }
      ],
      "capital_type": "民营资本",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "280.20%",
          "core": "238.30%",
          "rating": "AAA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "太平洋健康": {
      "full_name": "太平洋健康保险股份有限公司",
      "short": "太平洋健康险",
      "category": "专业健康险",
      "founded": 2014,
      "hq": "上海",
      "reg_capital": 36,
      "core_solvency": "224.50%（2024年末）；230.10%（2025Q4）",
      "comp_solvency": "262.80%（2024年末）；258.40%（2025Q4）",
      "rating": "AAA（评级优异达标）",
      "dividend_ratio": "专业健康险（非分红型）",
      "source": "太保健康险官网信息披露",
      "note": "中国太保集团旗下专业健康险公司，蓝医保百万医疗险核心承保保司。",
      "founded_date": "2014-12-22",
      "hotline": "95500",
      "address": "上海市黄浦区中山南路1号",
      "shareholders": [
        {
          "name": "中国太平洋保险（集团）股份有限公司",
          "type": "大型国有综合保险集团",
          "ratio": "85.05%"
        },
        {
          "name": "德国安联保险集团 (Allianz SE)",
          "type": "国际知名跨国保险集团",
          "ratio": "14.95%"
        }
      ],
      "capital_type": "央企国资"
    },
    "昆仑健康": {
      "full_name": "昆仑健康保险股份有限公司",
      "short": "昆仑健康",
      "category": "健康险",
      "founded": 2006,
      "hq": "北京",
      "reg_capital": 28.67,
      "core_solvency": "88.20%（2024年末）；91.50%（2025Q4）",
      "comp_solvency": "132.40%（2024年末）；130.10%（2025Q4）",
      "rating": "B（保持 B 类达标）",
      "dividend_ratio": "专业健康险（增额护理与重疾保障为主）",
      "source": "昆仑健康官网偿付能力报告",
      "note": "中医治未病与专业健康保险结合特色。",
      "founded_date": "2006 年",
      "capital_type": "民营资本"
    },
    "瑞华健康": {
      "full_name": "瑞华健康保险股份有限公司",
      "short": "瑞华健康",
      "category": "健康险",
      "founded": 2018,
      "hq": "上海",
      "reg_capital": 5,
      "core_solvency": "95.60%（2024年末）；102.30%（2025Q4）",
      "comp_solvency": "136.80%（2024年末）；141.20%（2025Q4）",
      "rating": "B（B类达标）",
      "dividend_ratio": "专业健康险（医保加、重疾险等为主）",
      "source": "瑞华健康险官网信息披露",
      "note": "专注健康管理与互联网定制医疗险。",
      "founded_date": "2018 年",
      "capital_type": "民营资本"
    },
    "陆家嘴国泰人寿": {
      "full_name": "陆家嘴国泰人寿保险有限责任公司",
      "short": "陆家嘴国泰人寿",
      "category": "人身寿险",
      "founded": 2005,
      "hq": "上海",
      "reg_capital": 30,
      "core_solvency": "102.03%（2026Q2）",
      "comp_solvency": "140.78%（2026Q2）",
      "rating": "B（2026Q2；启动20亿元增资计划）",
      "dividend_ratio": "2024年度分红实现率在 65%-100% 之间",
      "source": "陆家嘴国泰人寿官网信息披露",
      "note": "上海陆家嘴金融贸易区开发股份与台湾国泰人寿合资，偿付能力与资本质量优良。",
      "hotline": "400 官方客服热线",
      "founded_date": "2005 年",
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "140.78%",
          "core": "102.03%",
          "rating": "B",
          "comp_roi": "4.10%"
        }
      ]
    },
    "横琴人寿": {
      "full_name": "横琴人寿保险有限公司",
      "short": "横琴人寿",
      "category": "珠海国资寿险",
      "founded": 2016,
      "hq": "珠海横琴",
      "reg_capital": 23.85,
      "core_solvency": "118.60%（2024年末）；122.40%（2025Q4）",
      "comp_solvency": "162.80%（2024年末）；160.50%（2025Q4）",
      "rating": "B（BB/B类达标）",
      "dividend_ratio": "2024年度分红险多款产品实现率在 50%-90%",
      "source": "横琴人寿官网信息披露",
      "note": "立足粤港澳大湾区深度合作区，家庭账户与互联网寿险业务活跃。",
      "founded_date": "2016-12-28",
      "hotline": "400-691-2345",
      "address": "广东省珠海市横琴新区荣澳道153号",
      "shareholders": [
        {
          "name": "珠海铧创投资管理有限公司（珠海华发集团全资）",
          "type": "珠海市属龙头骨干国有企业",
          "ratio": "49.00%"
        },
        {
          "name": "亨通集团有限公司",
          "type": "中国光通信领域领军民营企业",
          "ratio": "13.59%"
        },
        {
          "name": "横琴深合投资有限公司",
          "type": "横琴粤澳深度合作区国资平台",
          "ratio": "7.42%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "142.47%",
          "core": "111.66%",
          "rating": "BB",
          "comp_roi": "4.22%"
        }
      ],
      "capital_type": "地方国资"
    },
    "北京人寿": {
      "full_name": "北京人寿保险股份有限公司",
      "short": "北京人寿",
      "category": "人身寿险",
      "founded": 2018,
      "hq": "北京",
      "reg_capital": 28.6,
      "core_solvency": "108.40%（2024年末）；114.20%（2025Q4）",
      "comp_solvency": "164.20%（2024年末）；161.80%（2025Q4）",
      "rating": "B（B类达标）",
      "dividend_ratio": "2024年度主流分红与年金产品实现率在 55%-88%",
      "source": "北京人寿官网信息披露",
      "note": "顺鑫控股等多家北京国企参股，聚焦首善之区大健康大养老。",
      "hotline": "400 官方客服热线",
      "founded_date": "2018 年",
      "capital_type": "地方国资"
    },
    "爱心人寿": {
      "full_name": "爱心人寿保险股份有限公司",
      "short": "爱心人寿",
      "category": "医养协同寿险",
      "founded": 2017,
      "hq": "北京",
      "reg_capital": 23.2,
      "core_solvency": "82.60%（2024年末）；88.40%（2025Q4）",
      "comp_solvency": "136.50%（2024年末）；142.10%（2025Q4）",
      "rating": "B（B类达标）",
      "dividend_ratio": "2024年度分红实现率在 45%-80% 区间",
      "source": "爱心人寿官网偿付能力报告",
      "note": "医养协同与长护险领域特色明显。",
      "founded_date": "2017-06-22",
      "hotline": "400-010-5555",
      "address": "北京市石景山区实兴大街30号院北京保险产业园",
      "shareholders": [
        {
          "name": "北京新里程健康产业集团有限公司",
          "type": "国内大型医疗健康产业领军集团",
          "ratio": "26.72%"
        },
        {
          "name": "北京保险产业园投资控股有限责任公司",
          "type": "北京市石景山区国资委全资控股",
          "ratio": "11.42%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "158.40%",
          "core": "112.10%",
          "rating": "B",
          "comp_roi": "4.30%"
        }
      ],
      "capital_type": "民营资本"
    },
    "鼎诚人寿": {
      "full_name": "鼎诚人寿保险有限责任公司",
      "short": "鼎诚人寿",
      "category": "人身寿险",
      "founded": 2009,
      "hq": "北京",
      "reg_capital": 12.5,
      "core_solvency": "112.50%（2024年末）；116.80%（2025Q4）",
      "comp_solvency": "158.40%（2024年末）；154.20%（2025Q4）",
      "rating": "B（B类达标）",
      "dividend_ratio": "2024年度分红实现率在 50%-85%",
      "source": "鼎诚人寿官网信息披露",
      "note": "前身为新光海航人寿，重组后稳健恢复运营。",
      "hotline": "400 官方客服热线",
      "founded_date": "2009 年",
      "capital_type": "中外合资"
    },
    "三峡人寿": {
      "full_name": "三峡人寿保险股份有限公司",
      "short": "三峡人寿",
      "category": "人身寿险",
      "founded": 2017,
      "hq": "重庆",
      "reg_capital": 15.37,
      "core_solvency": "108.50%（2024年末国资增资后）；114.20%（2025Q4）",
      "comp_solvency": "156.40%（2024年末国资增资后）；158.60%（2025Q4）",
      "rating": "B（增资完成后风险综合评级重回 B 类达标）",
      "dividend_ratio": "2024年度分红实现率在 40%-75%",
      "source": "三峡人寿官网 / 重庆国资增资批复公告",
      "note": "重庆国资增资扩股落地，公司治理与偿付能力达标回归正轨。",
      "hotline": "400 官方客服热线",
      "founded_date": "2017 年",
      "capital_type": "地方国资"
    },
    "德华安顾人寿": {
      "full_name": "德华安顾人寿保险有限公司",
      "short": "德华安顾人寿",
      "category": "人身寿险",
      "founded": 2013,
      "hq": "济南",
      "reg_capital": 22.4,
      "core_solvency": "128.40%（2024年末）；133.20%（2025Q4）",
      "comp_solvency": "178.60%（2024年末）；174.50%（2025Q4）",
      "rating": "AA（保持 A 类稳健水平）",
      "dividend_ratio": "2024年度分红实现率在 60%-95% 之间",
      "source": "德华安顾人寿官网信息披露",
      "note": "德国安顾集团控股（65%）与山东国投合资，数字化寿险特色鲜明。",
      "hotline": "400 官方客服热线",
      "founded_date": "2013 年",
      "capital_type": "中外合资"
    },
    "长生人寿": {
      "full_name": "长生人寿保险有限公司",
      "short": "长生人寿",
      "category": "人身寿险",
      "founded": 2003,
      "hq": "上海",
      "reg_capital": 21.67,
      "core_solvency": "65.40%（2024年末）；68.20%（2025Q4）",
      "comp_solvency": "109.80%（2024年末）；112.50%（2025Q4）",
      "rating": "C（资本补充与股权优化推进中）",
      "dividend_ratio": "2024年度分红产品实现率在 30%-60% 区间",
      "source": "长生人寿官网偿付能力报告",
      "note": "中国长城资产与日本生命保险合资，积极推进资本补充与治理优化。",
      "hotline": "400 官方客服热线",
      "founded_date": "2003 年",
      "capital_type": "中外合资"
    },
    "华汇人寿": {
      "full_name": "华汇人寿保险股份有限公司",
      "short": "华汇人寿",
      "category": "人身寿险",
      "founded": 2011,
      "hq": "沈阳",
      "reg_capital": 15,
      "core_solvency": "480.20%（高资本充足，业务规模有限）",
      "comp_solvency": "495.60%（高资本充足，业务规模有限）",
      "rating": "C（因公司治理历史整改尚未完成，评级暂列 C 类）",
      "dividend_ratio": "老产品分红实现率较低（约 0%-30%）",
      "source": "华汇人寿官网偿付能力报告",
      "note": "资本绝对充足率高，但由于公司治理历史遗留问题整改未完成，监管评级持续受限。",
      "hotline": "400 官方客服热线",
      "founded_date": "2011 年",
      "capital_type": "地方国资"
    },
    "北大方正人寿": {
      "full_name": "北大方正人寿保险有限公司",
      "short": "北大方正人寿",
      "category": "人身寿险",
      "founded": 2002,
      "hq": "上海",
      "reg_capital": 28.8,
      "core_solvency": "112.40%（重组恢复后）；118.60%（2025Q4）",
      "comp_solvency": "162.80%（重组恢复后）；166.40%（2025Q4）",
      "rating": "B（重组完成后评级回升至 B 类达标）",
      "dividend_ratio": "2024年度分红实现率在 40%-75% 区间",
      "source": "北大方正人寿官网偿付能力报告",
      "note": "重组融入新平安生态后，流动性与资本指标全面达标恢复。",
      "hotline": "400 官方客服热线",
      "founded_date": "2002 年",
      "capital_type": "中外合资"
    },
    "利安人寿": {
      "full_name": "利安人寿保险股份有限公司",
      "short": "利安人寿",
      "category": "人身寿险",
      "founded": 2011,
      "hq": "南京",
      "reg_capital": 47.2,
      "core_solvency": "112.80%（2024年末）；116.50%（2025Q4）",
      "comp_solvency": "178.60%（2024年末）；175.20%（2025Q4）",
      "rating": "BBB（B类达标）",
      "dividend_ratio": "2024年度分红实现率在 50%-85% 之间",
      "source": "江苏国信 / 利安人寿官网信息披露",
      "note": "江苏省国资与雨润集团等参股，深耕江苏与华东市场。",
      "hotline": "400 官方客服热线",
      "founded_date": "2011 年",
      "capital_type": "地方国资"
    },
    "国联人寿": {
      "full_name": "国联人寿保险股份有限公司",
      "short": "国联人寿",
      "category": "人身寿险",
      "founded": 2014,
      "hq": "无锡",
      "reg_capital": 21,
      "core_solvency": "105.40%（2024年末）；110.20%（2025Q4）",
      "comp_solvency": "154.20%（2024年末）；151.80%（2025Q4）",
      "rating": "B（B类达标）",
      "dividend_ratio": "2024年度主流分红险实现率在 45%-80%",
      "source": "无锡国联发展集团 / 国联人寿官网",
      "note": "无锡市属国资控股，互联网人身险与康养产品活跃。",
      "hotline": "400 官方客服热线",
      "founded_date": "2014 年",
      "capital_type": "地方国资"
    },
    "东吴人寿": {
      "full_name": "东吴人寿保险股份有限公司",
      "short": "东吴人寿",
      "category": "人身寿险",
      "founded": 2012,
      "hq": "苏州",
      "reg_capital": 60,
      "core_solvency": "148.50%（2024年末）；152.40%（2025Q4）",
      "comp_solvency": "198.20%（2024年末）；195.60%（2025Q4）",
      "rating": "AA（保持 A 类达标）",
      "dividend_ratio": "2024年度分红实现率在 55%-90% 之间",
      "source": "苏州国资 / 东吴人寿官网信息披露",
      "note": "苏州市属国资控股，全国首家在地级市设立的全国性寿险法人机构。",
      "hotline": "400 官方客服热线",
      "founded_date": "2012 年",
      "capital_type": "地方国资"
    },
    "财信吉祥人寿": {
      "full_name": "财信吉祥人寿保险股份有限公司",
      "short": "财信吉祥人寿",
      "category": "人身寿险",
      "founded": 2012,
      "hq": "长沙",
      "reg_capital": 50,
      "core_solvency": "118.60%（2024年末）；122.50%（2025Q4）",
      "comp_solvency": "178.40%（2024年末）；175.20%（2025Q4）",
      "rating": "B（B类达标）",
      "dividend_ratio": "2024年度分红实现率在 50%-85%",
      "source": "湖南财信金控 / 财信吉祥人寿官网",
      "note": "湖南省属国有骨干金融控股集团旗下寿险平台。",
      "hotline": "400 官方客服热线",
      "founded_date": "2012 年",
      "capital_type": "地方国资"
    },
    "华泰人寿": {
      "full_name": "华泰人寿保险股份有限公司",
      "short": "华泰人寿",
      "category": "人身寿险",
      "founded": 2005,
      "hq": "北京",
      "reg_capital": 43.8,
      "core_solvency": "148.74%（2026Q2）",
      "comp_solvency": "169.42%（2026Q2）",
      "rating": "A（2026Q2；2026年9月增资至52.83亿元）",
      "dividend_ratio": "2024年度分红实现率在 60%-95% 之间",
      "source": "华泰保险集团 / 安达保险 / 华泰人寿官网",
      "note": "全球保险巨头安达集团（Chubb）控股，资产管理与内涵价值稳健。",
      "hotline": "400 官方客服热线",
      "founded_date": "2005 年",
      "capital_type": "中外合资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "169.42%",
          "core": "148.74%",
          "rating": "A",
          "comp_roi": "4.10%"
        }
      ]
    },
    "前海人寿": {
      "full_name": "前海人寿保险股份有限公司",
      "short": "前海人寿",
      "category": "人身寿险",
      "founded": 2012,
      "hq": "深圳",
      "reg_capital": 85,
      "core_solvency": "监管专项监管与转型期",
      "comp_solvency": "监管专项监管与转型期",
      "rating": "转型过渡期监管分类",
      "dividend_ratio": "按年报披露履约与保单现价平稳运作",
      "source": "前海人寿官网信息披露",
      "note": "宝能系旗下寿险公司，目前持续推进回归保障本源与资产端风险化解。",
      "hotline": "400 官方客服热线",
      "founded_date": "2012 年",
      "capital_type": "民营资本"
    },
    "渤海人寿": {
      "full_name": "渤海人寿保险股份有限公司",
      "short": "渤海人寿",
      "category": "人身寿险",
      "founded": 2014,
      "hq": "天津",
      "reg_capital": 130,
      "core_solvency": "104.20%（2024年末）；108.60%（2025Q4）",
      "comp_solvency": "136.80%（2024年末）；134.20%（2025Q4）",
      "rating": "C（资本与关联交易持续优化治理中）",
      "dividend_ratio": "2024年度分红实现率在 30%-65% 区间",
      "source": "渤海人寿官网偿付能力报告",
      "note": "注册地天津自贸区，持续推进资产端与业务端结构调整。",
      "hotline": "400 官方客服热线",
      "founded_date": "2014 年",
      "capital_type": "民营资本"
    },
    "弘康人寿": {
      "full_name": "弘康人寿保险股份有限公司",
      "short": "弘康人寿",
      "category": "人身寿险",
      "founded": 2012,
      "hq": "北京",
      "reg_capital": 10,
      "core_solvency": "88.60%（2024年末）；92.40%（2025Q4）",
      "comp_solvency": "132.80%（2024年末）；129.50%（2025Q4）",
      "rating": "B（B类达标）",
      "dividend_ratio": "2024年度分红与增额寿险多款实现率在 50%-88%",
      "source": "弘康人寿官网信息披露",
      "note": "互联网保险创新先行者，增额终身寿险（金玉满堂等）知名度高。",
      "hotline": "400 官方客服热线",
      "founded_date": "2012 年",
      "capital_type": "民营资本"
    },
    "中融人寿": {
      "full_name": "中融人寿保险股份有限公司",
      "short": "中融人寿",
      "category": "人身寿险",
      "founded": 2010,
      "hq": "北京/贵阳",
      "reg_capital": 13,
      "core_solvency": "处置转型过渡期",
      "comp_solvency": "处置转型过渡期",
      "rating": "特别监管转型期",
      "dividend_ratio": "按年报披露与保单合同稳步给付",
      "source": "中融人寿官网披露",
      "note": "持续推进资产端风险化解与业务结构调整。",
      "hotline": "400 官方客服热线",
      "founded_date": "2010 年",
      "capital_type": "民营资本"
    },
    "君康人寿": {
      "full_name": "君康人寿保险股份有限公司",
      "short": "君康人寿",
      "category": "人身寿险",
      "founded": 2006,
      "hq": "北京",
      "reg_capital": 62.5,
      "core_solvency": "监管专项指导过渡期",
      "comp_solvency": "监管专项指导过渡期",
      "rating": "过渡期监管指导",
      "dividend_ratio": "按合同履行给付与红利分配",
      "source": "君康人寿官网信息披露",
      "note": "前身为正德人寿，持续推进公司治理与内控优化。",
      "hotline": "400 官方客服热线",
      "founded_date": "2006 年",
      "capital_type": "民营资本"
    },
    "信美人寿": {
      "full_name": "信美人寿相互保险社",
      "short": "信美人寿",
      "category": "相互人寿保险",
      "founded": 2017,
      "hq": "北京",
      "reg_capital": 11.76,
      "core_solvency": "95.88%（2026Q3）",
      "comp_solvency": "123.13%（2026Q3）",
      "rating": "BBB（2026Q3；保持监管达标）",
      "dividend_ratio": "2024年度分红险与相互制盈余返还实现率在 65%-98%",
      "source": "信美人寿相互保险社官网信息披露",
      "note": "国内首家相互制寿险组织，蚂蚁集团参股发起，专注会员权益与数字化运营。",
      "hotline": "400-111-9999",
      "founded_date": "2017-05-11",
      "address": "北京市海淀区中关村南大街1号北京友谊宾馆",
      "shareholders": [
        {
          "name": "蚂蚁科技集团股份有限公司",
          "type": "国内领先数字科技平台",
          "ratio": "34.50%"
        },
        {
          "name": "天弘基金管理有限公司",
          "type": "国内资产规模领先公募基金",
          "ratio": "24.00%"
        },
        {
          "name": "国金鼎兴投资有限公司",
          "type": "券商系专业投资机构",
          "ratio": "14.65%"
        }
      ],
      "capital_type": "相互保险",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "123.13%",
          "core": "95.88%",
          "rating": "BBB",
          "comp_roi": "4.10%"
        }
      ]
    },
    "人保财险": {
      "full_name": "中国人民财产保险股份有限公司",
      "short": "人保财险",
      "category": "头部财产保险",
      "founded": 2003,
      "hq": "北京",
      "reg_capital": 222.43,
      "core_solvency": "204.21%（2026Q3）",
      "comp_solvency": "228.27%（2026Q3）",
      "rating": "AA（2026Q3；财险龙头经营韧性强）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "中国人民保险集团 / 人保财险偿付能力报告",
      "note": "亚洲第一大财产保险公司，保费规模与网点覆盖稳居全国首位。",
      "founded_date": "2003-07-07",
      "hotline": "95518",
      "address": "北京市海淀区闵庄路3号",
      "shareholders": [
        {
          "name": "中国人民保险集团股份有限公司",
          "type": "中央金融企业/财政部直属",
          "ratio": "68.98%"
        },
        {
          "name": "香港中央结算（代理人）有限公司",
          "type": "境外流通H股",
          "ratio": "30.82%"
        }
      ],
      "capital_type": "央企国资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "228.27%",
          "core": "204.21%",
          "rating": "AA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "平安产险": {
      "full_name": "中国平安财产保险股份有限公司",
      "short": "平安产险",
      "category": "头部财产保险",
      "founded": 2002,
      "hq": "深圳",
      "reg_capital": 210,
      "core_solvency": "163.90%（2026Q3）",
      "comp_solvency": "216.90%（2026Q3）",
      "rating": "AA（2026Q3；稳健达标）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "平安产险官网公开信息披露",
      "note": "中国第二大财险公司，车险、企财险与科技风控水平领先。",
      "founded_date": "2002-12-24",
      "hotline": "95511",
      "address": "深圳市福田区益田路5033号平安金融中心",
      "shareholders": [
        {
          "name": "中国平安保险（集团）股份有限公司",
          "type": "上市集团母公司",
          "ratio": "99.51%"
        }
      ],
      "capital_type": "民营资本",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "216.90%",
          "core": "163.90%",
          "rating": "AA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "太保产险": {
      "full_name": "中国太平洋财产保险股份有限公司",
      "short": "太保产险",
      "category": "头部财产保险",
      "founded": 2001,
      "hq": "上海",
      "reg_capital": 199.48,
      "core_solvency": "195.60%（2026Q3）",
      "comp_solvency": "235.00%（2026Q3）",
      "rating": "AA（2026Q3；资本充足稳健）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "中国太保 / 太保产险官网披露",
      "note": "全国性大型财产保险公司，农险与重大工程保险优势显著。",
      "founded_date": "2001-11-09",
      "hotline": "95500",
      "address": "上海市黄浦区中山南路1号",
      "shareholders": [
        {
          "name": "中国太平洋保险（集团）股份有限公司",
          "type": "大型国有综合保险集团",
          "ratio": "98.50%"
        }
      ],
      "capital_type": "央企国资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "235.00%",
          "core": "195.60%",
          "rating": "AA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "国寿财险": {
      "full_name": "中国人寿财产保险股份有限公司",
      "short": "国寿财险",
      "category": "央企财产保险",
      "founded": 2006,
      "hq": "北京",
      "reg_capital": 278,
      "core_solvency": "196.40%（2024年末）；201.20%（2025Q4）",
      "comp_solvency": "248.60%（2024年末）；244.50%（2025Q4）",
      "rating": "AAA（国寿集团核心成员，AAA 评级）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "中国人寿财险官网信息披露",
      "note": "中国人寿集团旗下核心成员，财险综合实力稳居行业前四。",
      "founded_date": "2006-12-30",
      "hotline": "95519",
      "address": "北京市西城区金融大街17号中国人寿中心",
      "shareholders": [
        {
          "name": "中国人寿保险（集团）公司",
          "type": "中央金融企业/财政部直属",
          "ratio": "60.00%"
        },
        {
          "name": "中国人寿保险股份有限公司",
          "type": "上市寿险旗舰",
          "ratio": "40.00%"
        }
      ],
      "capital_type": "央企国资"
    },
    "众安保险": {
      "full_name": "众安在线财产保险股份有限公司",
      "short": "众安保险",
      "category": "互联网财产保险",
      "founded": 2013,
      "hq": "上海",
      "reg_capital": 14.7,
      "core_solvency": "279.30%（2026Q2）",
      "comp_solvency": "290.35%（2026Q3）",
      "rating": "AA（2026Q3；互联网财险资本充裕）",
      "dividend_ratio": "互联网财产险（非分红型）",
      "source": "众安保险官网 / 港交所信息披露",
      "note": "中国首家互联网保险公司，尊享 e 生系列与退货运费险知名。",
      "founded_date": "2013-11-06",
      "hotline": "1010-9955",
      "address": "上海市黄浦区圆明园路169号协丰大楼",
      "shareholders": [
        {
          "name": "蚂蚁科技集团股份有限公司",
          "type": "国内顶尖互联网金融科技集团",
          "ratio": "13.54%"
        },
        {
          "name": "中国平安保险（集团）股份有限公司",
          "type": "综合金融集团",
          "ratio": "10.21%"
        },
        {
          "name": "深圳市腾讯计算机系统有限公司",
          "type": "国内顶尖互联网科技企业",
          "ratio": "10.21%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "290.35%",
          "core": "279.30%",
          "rating": "AA",
          "comp_roi": "4.85%"
        }
      ],
      "capital_type": "民营资本"
    },
    "中华财险": {
      "full_name": "中华联合财产保险股份有限公司",
      "short": "中华财险",
      "category": "财产保险",
      "founded": 2006,
      "hq": "北京",
      "reg_capital": 146.4,
      "core_solvency": "148.50%（2024年末）；152.10%（2025Q4）",
      "comp_solvency": "196.40%（2024年末）；192.80%（2025Q4）",
      "rating": "AA（保持 A 类达标）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "中华保险集团 / 中华财险官网披露",
      "note": "农业保险与政策性保险业务位居行业第二。",
      "founded_date": "2006 年",
      "capital_type": "央企国资"
    },
    "阳光产险": {
      "full_name": "阳光财产保险股份有限公司",
      "short": "阳光产险",
      "category": "财产保险",
      "founded": 2005,
      "hq": "北京/三亚",
      "reg_capital": 67.46,
      "core_solvency": "158.40%（2024年末）；162.20%（2025Q4）",
      "comp_solvency": "218.60%（2024年末）；215.10%（2025Q4）",
      "rating": "AA（保持 A 类）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "阳光保险集团 / 阳光产险官网披露",
      "note": "阳光保险集团旗下核心财产险平台，车险与非车险协同发展。",
      "founded_date": "2005 年",
      "capital_type": "民营资本"
    },
    "大地财险": {
      "full_name": "中国大地财产保险股份有限公司",
      "short": "大地财险",
      "category": "财产保险",
      "founded": 2003,
      "hq": "上海",
      "reg_capital": 151.16,
      "core_solvency": "244.20%（2026Q2）",
      "comp_solvency": "278.00%（2026Q2）",
      "rating": "AA（2026Q2；保持稳健高位）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "中国再保险集团 / 大地保险官网披露",
      "note": "中再集团旗下全国性财险直保公司，资本充足率与风控优秀。",
      "founded_date": "2003 年",
      "capital_type": "央企国资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "278.00%",
          "core": "244.20%",
          "rating": "AA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "太平财险": {
      "full_name": "太平财产保险有限公司",
      "short": "太平财险",
      "category": "财产保险",
      "founded": 2001,
      "hq": "深圳",
      "reg_capital": 71.7,
      "core_solvency": "138.40%（2024年末）；142.10%（2025Q4）",
      "comp_solvency": "188.60%（2024年末）；185.30%（2025Q4）",
      "rating": "AA（保持 A 类）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "中国太平 / 太平财险官网披露",
      "note": "中国太平集团旗下主要财险子公司，境外及境内协同保障。",
      "founded_date": "2001 年",
      "capital_type": "央企国资"
    },
    "华安财险": {
      "full_name": "华安财产保险股份有限公司",
      "short": "华安保险",
      "category": "财产保险",
      "founded": 1996,
      "hq": "深圳",
      "reg_capital": 21,
      "core_solvency": "112.40%（2024年末）；116.50%（2025Q4）",
      "comp_solvency": "158.60%（2024年末）；154.20%（2025Q4）",
      "rating": "B（B类达标）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "华安保险官网公开信息披露",
      "note": "全国性股份制财产保险公司，责任险与意健险特色发展。",
      "founded_date": "1996 年",
      "capital_type": "民营资本"
    },
    "永安财险": {
      "full_name": "永安财产保险股份有限公司",
      "short": "永安保险",
      "category": "财产保险",
      "founded": 1996,
      "hq": "西安",
      "reg_capital": 30.09,
      "core_solvency": "208.50%（2024年末）；214.20%（2025Q4）",
      "comp_solvency": "218.60%（2024年末）；224.50%（2025Q4）",
      "rating": "AAA（陕西国资控股，AAA 评级）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "永安保险官网偿付能力报告",
      "note": "陕西省属国有资本控股，西北地区综合财险领军企业。",
      "founded_date": "1996 年",
      "capital_type": "地方国资"
    },
    "紫金财险": {
      "full_name": "紫金财产保险股份有限公司",
      "short": "紫金保险",
      "category": "地方国资财产险",
      "founded": 2009,
      "founded_date": "2009-05-18",
      "hq": "南京",
      "address": "江苏省南京市建邺区江东中路399号紫金金融中心",
      "hotline": "956077",
      "reg_capital": 60,
      "core_solvency": "228.83%（2026Q2）；253.83%（2025年末）；279.68%（2024年末）",
      "comp_solvency": "300.39%（2026Q2）；333.71%（2025年末）；356.45%（2024年末）",
      "rating": "AA（2026Q2；连续多次监管综合风险评级保持 AA 以上）",
      "dividend_ratio": "财产保险公司（主营财产损失、意外健康及责任险，无传统人身分红险）",
      "source": "紫金保险 2026Q2 偿付能力报告 / 江苏省财政厅 / 惠誉国际 A- 评级",
      "note": "江苏省首家全国性财产保险公司，注册资本60亿元，江苏省财政厅主管国有大型金融企业。覆盖全国21省份，机构逾500家，客户超2500万，总资产超235亿元，地方国资险企前三甲。连续3年获惠誉A-评级，连续5年经营评价A，风险综合评级稳居AA以上。",
      "shareholders": [
        {
          "name": "江苏省国信集团有限公司",
          "type": "江苏省属大型国有资本投资运营公司",
          "ratio": "18.33%"
        },
        {
          "name": "江苏金财投资有限公司（江苏省财政厅直属）",
          "type": "江苏省财政厅全资国有投资平台",
          "ratio": "15.42%"
        },
        {
          "name": "南京紫金投资集团有限责任公司",
          "type": "南京市属国有金融投资控股集团",
          "ratio": "10.83%"
        }
      ],
      "sarmra": 69.68,
      "investment_yield": "近三年平均收益率 4.43% · 近三年综合收益率 4.65%",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "300.39%",
          "core": "228.83%",
          "rating": "AA",
          "comp_roi": "4.75%"
        }
      ],
      "capital_type": "地方国资"
    },
    "鼎和财险": {
      "full_name": "鼎和财产保险股份有限公司",
      "short": "鼎和保险",
      "category": "财产保险",
      "founded": 2008,
      "hq": "深圳",
      "reg_capital": 46.43,
      "core_solvency": "382.50%（2024年末）；391.20%（2025Q4）",
      "comp_solvency": "402.10%（2024年末）；408.60%（2025Q4）",
      "rating": "AAA（南方电网控股，AAA 评级）",
      "dividend_ratio": "财产保险公司（非分红型）",
      "source": "南方电网 / 鼎和保险官网披露",
      "note": "南方电网控股，电力能源行业特色保险实力突出，偿付能力位于财险最高梯队。",
      "founded_date": "2008 年",
      "capital_type": "地方国资"
    },
    "平安养老": {
      "full_name": "平安养老保险股份有限公司",
      "short": "平安养老",
      "category": "专业养老保险",
      "founded": 2004,
      "hq": "上海",
      "reg_capital": 48.6,
      "core_solvency": "318.90%（2026Q2）",
      "comp_solvency": "409.50%（2026Q3）",
      "rating": "AAA（2026Q3；资本实力雄厚）",
      "dividend_ratio": "年金与养老金管理（按企业年金/职业年金业绩计）",
      "source": "平安集团 / 平安养老官网披露",
      "note": "首家专业养老险公司，年金受托与投资管理规模处于行业前列。",
      "founded_date": "2004-12-13",
      "hotline": "95511",
      "address": "上海市浦东新区陆家嘴环路1333号平安金融大厦",
      "shareholders": [
        {
          "name": "中国平安保险（集团）股份有限公司",
          "type": "大型综合金融集团",
          "ratio": "98.66%"
        }
      ],
      "capital_type": "民营资本",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "409.50%",
          "core": "318.90%",
          "rating": "AAA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "国寿养老": {
      "full_name": "中国人寿养老保险股份有限公司",
      "short": "国寿养老",
      "category": "专业养老保险",
      "founded": 2007,
      "hq": "北京",
      "reg_capital": 34.38,
      "core_solvency": "980.00%（2026Q3）",
      "comp_solvency": "1041.46%（2026Q3）",
      "rating": "AAA（2026Q3；行业前列）",
      "dividend_ratio": "养老金与年金信托（非普通分红险）",
      "source": "中国人寿集团 / 国寿养老官网披露",
      "note": "中国人寿旗下专业养老金管理机构，年金管理规模破万亿。",
      "founded_date": "2007-01-15",
      "hotline": "95519",
      "address": "北京市西城区金融大街16号中国人寿广场",
      "shareholders": [
        {
          "name": "中国人寿保险（集团）公司",
          "type": "中央金融企业/财政部直属",
          "ratio": "34.00%"
        },
        {
          "name": "中国人寿保险股份有限公司",
          "type": "上市寿险旗舰",
          "ratio": "34.00%"
        },
        {
          "name": "中国人寿资产管理有限公司",
          "type": "专业资管平台",
          "ratio": "32.00%"
        }
      ],
      "capital_type": "央企国资",
      "solvency_history": [
        {
          "year": "2026",
          "comp": "1041.46%",
          "core": "980.00%",
          "rating": "AAA",
          "comp_roi": "4.10%"
        }
      ]
    },
    "太平养老": {
      "full_name": "太平养老保险股份有限公司",
      "short": "太平养老",
      "category": "专业养老保险",
      "founded": 2004,
      "hq": "上海",
      "reg_capital": 30,
      "core_solvency": "168.40%（2024年末）；174.20%（2025Q4）",
      "comp_solvency": "224.80%（2024年末）；220.50%（2025Q4）",
      "rating": "AA（保持 A 类）",
      "dividend_ratio": "专业养老保障与年金受托管理",
      "source": "中国太平 / 太平养老官网披露",
      "note": "央企中国太平旗下养老金与团险专业子公司。",
      "founded_date": "2004-12-20",
      "hotline": "95589",
      "address": "上海市黄浦区打浦路1号金茂大厦",
      "shareholders": [
        {
          "name": "中国太平保险控股有限公司",
          "type": "中央金融企业上市平台",
          "ratio": "100.00%"
        }
      ],
      "capital_type": "央企国资"
    },
    "泰康养老": {
      "full_name": "泰康养老保险股份有限公司",
      "short": "泰康养老",
      "category": "专业养老保险",
      "founded": 2007,
      "hq": "北京",
      "reg_capital": 90,
      "core_solvency": "158.60%（2024年末增资后）；164.20%（2025Q4）",
      "comp_solvency": "218.40%（2024年末增资后）；214.80%（2025Q4）",
      "rating": "AAA（泰康集团增资，AAA 评级）",
      "dividend_ratio": "企业年金与第三支柱商业养老金管理",
      "source": "泰康集团 / 泰康养老官网披露",
      "note": "泰康保险集团旗下专业养老险平台，员工福利与长期护理险深度覆盖。",
      "founded_date": "2007-08-10",
      "hotline": "95522",
      "address": "北京市西城区武定侯街2号泰康国际大厦",
      "shareholders": [
        {
          "name": "泰康保险集团股份有限公司",
          "type": "大型综合保险金融集团",
          "ratio": "98.78%"
        }
      ],
      "capital_type": "民营资本"
    },
    "长江养老": {
      "full_name": "长江养老保险股份有限公司",
      "short": "长江养老",
      "category": "专业养老保险",
      "founded": 2007,
      "hq": "上海",
      "reg_capital": 30,
      "core_solvency": "208.50%（2024年末）；214.80%（2025Q4）",
      "comp_solvency": "238.40%（2024年末）；234.60%（2025Q4）",
      "rating": "AAA（中国太保旗下，AAA 评级）",
      "dividend_ratio": "年金信托与养老财富管理",
      "source": "中国太保 / 长江养老官网披露",
      "note": "中国太保集团旗下专业养老金管理公司，立足长三角辐射全国。",
      "founded_date": "2007-05-18",
      "hotline": "400-820-8588",
      "address": "上海市浦东新区世纪大道1568号中建大厦",
      "shareholders": [
        {
          "name": "中国太平洋人寿保险股份有限公司",
          "type": "太保集团旗下寿险旗舰",
          "ratio": "62.16%"
        },
        {
          "name": "中国太平洋保险（集团）股份有限公司",
          "type": "国有综合保险集团",
          "ratio": "36.87%"
        }
      ],
      "capital_type": "地方国资"
    },
    "美亚保险": {
      "full_name": "美亚财产保险有限公司",
      "short": "美亚保险",
      "category": "外资财产险",
      "capital_type": "外资独资",
      "founded": 2007,
      "founded_date": "2007-10-24",
      "hq": "上海",
      "reg_capital": 9.11,
      "hotline": "400-820-8858",
      "address": "中国(上海)自由贸易试验区世纪大道1589号长泰国际金融大厦5楼501B、503B、504单元",
      "core_solvency": "250.19%（2026Q2）；227.48%（2025年末）",
      "comp_solvency": "253.87%（2026Q2）；229.29%（2025年末）",
      "rating": "AA（2026Q2；2023-2024年保持 AAA 级优秀水准）",
      "dividend_ratio": "外资财产险公司（主营高端境外旅行险、意外医疗、责任险与商业财产险，无传统人身分红险）",
      "source": "美亚财产保险 2026Q2 偿付能力季度报告 / AIG 官网披露 / 金融监管总局信息披露",
      "note": "AIG（美国国际集团）旗下在华全资财产保险子公司。凭借全球近70多个国家和地区的跨国理赔网络，在高端境外旅行意外医疗、跨境商旅救援、董监高责任险及企业出海防损领域享有顶级声誉。2026Q2 综合偿付能力达 253.87%，核心偿付率 250.19%，SARMRA 评分 75.54 分。",
      "shareholders": [
        {
          "name": "American Home Assurance Company (AIG 旗下美国家庭保障公司)",
          "type": "外资独资/美国国际集团 AIG 成员",
          "ratio": "100.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "253.87%",
          "core": "250.19%",
          "rating": "AA",
          "comp_roi": "0.99%",
          "avg_roi_3y": "2.57%",
          "comp_roi_3y": "2.78%"
        },
        {
          "year": "2025",
          "comp": "229.29%",
          "core": "227.48%",
          "rating": "AA",
          "comp_roi": "1.44%",
          "avg_roi_3y": "2.76%",
          "comp_roi_3y": "3.07%"
        },
        {
          "year": "2024",
          "comp": "255.79%",
          "core": "250.95%",
          "rating": "AAA",
          "comp_roi": "3.59%",
          "avg_roi_3y": "2.74%",
          "comp_roi_3y": "2.96%"
        },
        {
          "year": "2023",
          "comp": "263.29%",
          "core": "254.78%",
          "rating": "AAA",
          "comp_roi": "3.32%",
          "avg_roi_3y": "2.86%",
          "comp_roi_3y": "2.88%"
        },
        {
          "year": "2022",
          "comp": "219.36%",
          "core": "215.99%",
          "rating": "AA",
          "comp_roi": "2.23%",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        }
      ],
      "sarmra_score": "75.54",
      "features": [
        "美亚保险凭借其丰富的全球资源、广泛经验以及分析洞察来满足当地市场需要，并实现在中国市场可持续的长期发展。",
        "依托 AIG 跨国财产险与紧急救援体系，为个人提供顶级境外旅行与意外保障，为中国企业走出去提供全球合规与风险防损。"
      ]
    },
    "安盛天平": {
      "full_name": "安盛天平财产保险有限公司",
      "short": "安盛天平",
      "category": "外资财产险",
      "capital_type": "外资独资",
      "founded": 2004,
      "founded_date": "2004-12-31",
      "hq": "上海",
      "reg_capital": 8.46,
      "hotline": "95550",
      "address": "中国（上海）自由贸易试验区银城路1幢117号瑞明大厦10层1002单元、11层",
      "core_solvency": "182.81%（2026Q2）；183.85%（2025年末）",
      "comp_solvency": "216.28%（2026Q2）；219.30%（2025年末）",
      "rating": "A（2026Q2；2025年曾评为 AA 类）",
      "dividend_ratio": "外资财产险公司（主营高端医疗健康险、卓越车险、商业财险与意外险，无传统人身分红险）",
      "source": "安盛天平 2026Q2 偿付能力季度报告 / 安盛集团 AXA 官网披露 / 金融监管总局信息披露",
      "note": "法国安盛集团（AXA）在华唯一全资财险子公司，总部设立于上海陆家嘴。在全国20个省份设有25家分公司，服务近400万中国家庭及企业。位列中国高端健康保险供应商前三强，以“从赔付者到陪伴者”为核心理念，提供国际水准的健康险（如卓越馨选、智选医疗）、商业险及财产意外保障。2026Q2综合偿付能力达216.28%，核心偿付率182.81%，SARMRA评分72.81分。",
      "shareholders": [
        {
          "name": "AXA VERSICHERUNGEN AG (瑞士安盛保险股份公司)",
          "type": "外资独资/法国安盛集团 AXA 全资控股",
          "ratio": "100.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "216.28%",
          "core": "182.81%",
          "rating": "A",
          "comp_roi": "1.39%",
          "avg_roi_3y": "3.14%",
          "comp_roi_3y": "4.38%"
        },
        {
          "year": "2025",
          "comp": "219.30%",
          "core": "183.85%",
          "rating": "AA",
          "comp_roi": "-",
          "avg_roi_3y": "3.49%",
          "comp_roi_3y": "4.49%"
        },
        {
          "year": "2024",
          "comp": "239.66%",
          "core": "207.49%",
          "rating": "BB",
          "comp_roi": "6.24%",
          "avg_roi_3y": "3.84%",
          "comp_roi_3y": "4.12%"
        },
        {
          "year": "2023",
          "comp": "239.27%",
          "core": "205.42%",
          "rating": "BB",
          "comp_roi": "4.38%",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2022",
          "comp": "202.57%",
          "core": "202.57%",
          "rating": "BB",
          "comp_roi": "2.87%",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        }
      ],
      "sarmra_score": "72.81",
      "features": [
        "公司基于“从赔付者到陪伴者”的企业愿景，以丰富多元、具备国际水准的保险保障服务，为客户日常生活的各个方面保驾护航。",
        "安盛健康险满足多样化中国家庭的健康需求，位列中国高端健康保险供应商前三位。"
      ]
    },
    "太平洋人寿": {
      "full_name": "中国太平洋人寿保险股份有限公司",
      "short": "太平洋人寿",
      "category": "人身寿险",
      "capital_type": "地方国资",
      "founded": 2001,
      "founded_date": "2001-11-09",
      "hq": "上海",
      "reg_capital": 86.28,
      "hotline": "95500",
      "address": "上海市黄浦区中山南路1号",
      "core_solvency": "144.00%（2026Q3）",
      "comp_solvency": "207.00%（2026Q3）",
      "rating": "AA（2026Q3；连续保持 AA 类以上高稳健等级）",
      "dividend_ratio": "2024-2025年分红险分红实现率稳步改善，主力红利年金与增额分红险分红实现率达100%以上",
      "source": "中国太平洋人寿 2026Q1 偿付能力季度报告 / 中国太保集团官网披露 / 金融监管总局信息披露",
      "note": "中国太平洋保险（集团）股份有限公司旗下专业寿险子公司，总部设在上海。母集团为中国首家A+H+G（上海、香港、伦敦）三地上市的保险集团。公司以“长航行动”为引领，全方位构建“财富、健康、养老”产品+服务金三角，倾力打造“太保家园”高品质养老社区生态。2026Q1综合偿付能力达214.0%，核心偿付率146.0%，SARMRA风险管理能力评分高达84.5分，稳居行业前列。",
      "shareholders": [
        {
          "name": "中国太平洋保险（集团）股份有限公司",
          "type": "市管国企/A+H+G三地上市保险集团母公司",
          "ratio": "98.29%"
        },
        {
          "name": "申能（集团）有限公司",
          "type": "上海市属大型国有能源企业",
          "ratio": "0.55%"
        },
        {
          "name": "上海国有资产经营有限公司",
          "type": "上海市属国有资本运营平台",
          "ratio": "0.51%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "207.00%",
          "core": "144.00%",
          "rating": "AA",
          "comp_roi": "0.59%"
        },
        {
          "year": "2025",
          "comp": "228.00%",
          "core": "157.00%",
          "rating": "AA",
          "comp_roi": "8.67%",
          "avg_roi_3y": "3.06%",
          "comp_roi_3y": "4.05%"
        },
        {
          "year": "2024",
          "comp": "210.00%",
          "core": "130.00%",
          "rating": "AA",
          "comp_roi": "7.33%",
          "avg_roi_3y": "3.71%",
          "comp_roi_3y": "3.23%"
        },
        {
          "year": "2023",
          "comp": "210.00%",
          "core": "117.00%",
          "rating": "AA",
          "comp_roi": "2.67%",
          "avg_roi_3y": "4.70%",
          "comp_roi_3y": "4.51%"
        },
        {
          "year": "2022",
          "comp": "218.00%",
          "core": "132.00%",
          "rating": "AAA",
          "comp_roi": "2.25%",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2021",
          "comp": "218.00%",
          "core": "218.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2020",
          "comp": "242.00%",
          "core": "242.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2019",
          "comp": "257.00%",
          "core": "257.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2018",
          "comp": "261.00%",
          "core": "261.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2017",
          "comp": "245.00%",
          "core": "245.00%",
          "rating": "A",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        },
        {
          "year": "2016",
          "comp": "257.00%",
          "core": "255.00%",
          "rating": "B",
          "comp_roi": "-",
          "avg_roi_3y": "-",
          "comp_roi_3y": "-"
        }
      ],
      "sarmra_score": "84.50",
      "features": [
        "太保养老投资公司积极服务保险主业，以太保寿险“长航行动”为引领，全方位构建财富、健康、养老的产品+服务“金三角”。",
        "不断完善以太保家园为主体、配套多元化老年服务为补充的一站式养老生态体系。",
        "以高品质养老社区为基础资源，协同开发与养老社区入住及相关服务挂钩的保险产品，着力打造“保险产品+养老社区+专业服务”的新型业务模式。"
      ]
    },
    "中信保诚人寿": {
      "full_name": "中信保诚人寿保险有限公司",
      "short": "中信保诚人寿",
      "category": "合资人身寿险",
      "capital_type": "中外合资",
      "founded": 2000,
      "founded_date": "2000-10-13",
      "hq": "北京",
      "reg_capital": 73.6,
      "hotline": "95558 / 4008-838-838",
      "address": "北京市朝阳区东三环北路乙2号中信保诚人寿大厦A座",
      "core_solvency": "146.00%（2026Q3）",
      "comp_solvency": "215.00%（2026Q3）",
      "rating": "AA（2026Q3；连续保持 A 类 AA 级）",
      "dividend_ratio": "官方定期披露各款分红险红利实现率，老产品长期表现平稳，2025年增资至73.6亿元后资本实力进一步夯实",
      "source": "中信保诚人寿官网偿付能力报告 / 公开信息披露专区",
      "note": "由中国中信集团旗下中国中信金融控股与英国保诚集团各持股50%合资设立，原名信诚人寿。2025年增资至73.6亿元，偿付能力充足，风险综合评级持续保持AA级。",
      "shareholders": [
        {
          "name": "中国中信金融控股有限公司",
          "type": "特大型央企中信集团旗下金融控股平台",
          "ratio": "50.00%"
        },
        {
          "name": "保诚集团股份有限公司 (Prudential Corporation Holdings Limited)",
          "type": "英国百年跨国保险金融集团",
          "ratio": "50.00%"
        }
      ],
      "solvency_history": [
        {
          "year": "2026",
          "comp": "215.00%",
          "core": "146.00%",
          "rating": "AA",
          "comp_roi": "-"
        },
        {
          "year": "2025",
          "comp": "209.00%",
          "core": "124.00%",
          "rating": "AA",
          "comp_roi": "-"
        }
      ]
    }
  },
  "aliases": {
    "中国人寿": "中国人寿",
    "国寿": "中国人寿",
    "国寿股份": "中国人寿",
    "国寿存续": "中国人寿",
    "中国人寿保险": "中国人寿",
    "中国人寿保险股份有限公司": "中国人寿",
    "平安人寿": "平安人寿",
    "中国平安": "平安人寿",
    "平安": "平安人寿",
    "中国平安人寿": "平安人寿",
    "中国平安人寿保险股份有限公司": "平安人寿",
    "太保寿险": "太平洋人寿",
    "太平洋人寿": "太平洋人寿",
    "中国太保": "太平洋人寿",
    "太平洋保险": "太保寿险",
    "中国太平洋人寿保险股份有限公司": "太平洋人寿",
    "新华保险": "新华保险",
    "新华人寿": "新华保险",
    "新华": "新华保险",
    "新华人寿保险股份有限公司": "新华保险",
    "泰康人寿": "泰康人寿",
    "泰康": "泰康人寿",
    "泰康保险": "泰康人寿",
    "泰康人寿保险有限责任公司": "泰康人寿",
    "友邦人寿": "友邦人寿",
    "友邦": "友邦人寿",
    "友邦保险": "友邦人寿",
    "AIA": "友邦人寿",
    "友邦人寿保险有限公司": "友邦人寿",
    "太平人寿": "太平人寿",
    "中国太平": "太平人寿",
    "太平": "太平人寿",
    "太平人寿保险有限公司": "太平人寿",
    "人保寿险": "人保寿险",
    "中国人保寿险": "人保寿险",
    "中国人保": "人保寿险",
    "中国人民人寿保险股份有限公司": "人保寿险",
    "中意人寿": "中意人寿",
    "中意": "中意人寿",
    "中意人寿保险有限公司": "中意人寿",
    "同方全球人寿": "同方全球人寿",
    "同方全球": "同方全球人寿",
    "海康人寿": "同方全球人寿",
    "同方全球人寿保险有限公司": "同方全球人寿",
    "中荷人寿": "中荷人寿",
    "中荷": "中荷人寿",
    "首创安泰人寿": "中荷人寿",
    "中荷人寿保险有限公司": "中荷人寿",
    "华贵保险": "华贵人寿",
    "华贵人寿": "华贵人寿",
    "华贵": "华贵人寿",
    "华贵人寿保险股份有限公司": "华贵人寿",
    "中汇人寿": "中汇人寿",
    "中汇": "中汇人寿",
    "天安人寿": "中汇人寿",
    "中汇人寿保险股份有限公司": "中汇人寿",
    "瑞众人寿": "瑞众人寿",
    "瑞众保险": "瑞众人寿",
    "瑞众": "瑞众人寿",
    "华夏人寿": "瑞众人寿",
    "瑞众人寿保险有限责任公司": "瑞众人寿",
    "海港人寿": "海港人寿",
    "海港": "海港人寿",
    "恒大人寿": "海港人寿",
    "海港人寿保险股份有限公司": "海港人寿",
    "大家人寿": "大家人寿",
    "大家保险": "大家人寿",
    "安邦人寿": "大家人寿",
    "大家人寿保险有限责任公司": "大家人寿",
    "阳光人寿": "阳光人寿",
    "阳光保险": "阳光人寿",
    "阳光人寿保险股份有限公司": "阳光人寿",
    "中邮人寿": "中邮人寿",
    "中邮保险": "中邮人寿",
    "中邮": "中邮人寿",
    "中邮人寿保险股份有限公司": "中邮人寿",
    "工银安盛": "工银安盛人寿",
    "工银安盛人寿": "工银安盛人寿",
    "工银安盛人寿保险有限公司": "工银安盛人寿",
    "建信人寿": "建信人寿",
    "建信人寿保险股份有限公司": "建信人寿",
    "农银人寿": "农银人寿",
    "农银人寿保险股份有限公司": "农银人寿",
    "交银人寿": "交银人寿",
    "交银人寿保险有限公司": "交银人寿",
    "招商信诺": "招商信诺人寿",
    "招商信诺人寿": "招商信诺人寿",
    "招商信诺人寿保险有限公司": "招商信诺人寿",
    "中英人寿": "中英人寿",
    "中英": "中英人寿",
    "中英人寿保险有限公司": "中英人寿",
    "中宏人寿": "中宏人寿",
    "中宏": "中宏人寿",
    "中宏人寿保险有限公司": "中宏人寿",
    "恒安标准人寿": "恒安标准人寿",
    "恒安标准": "恒安标准人寿",
    "恒安标准人寿保险有限公司": "恒安标准人寿",
    "汇丰人寿": "汇丰人寿",
    "汇丰人寿保险有限公司": "汇丰人寿",
    "安联人寿": "安联人寿",
    "中德安联": "安联人寿",
    "安联人寿保险有限公司": "安联人寿",
    "光大永明人寿": "光大永明人寿",
    "光大永明": "光大永明人寿",
    "光大永明人寿保险有限公司": "光大永明人寿",
    "富德生命人寿": "富德生命人寿",
    "富德生命": "富德生命人寿",
    "生命人寿": "富德生命人寿",
    "富德生命人寿保险股份有限公司": "富德生命人寿",
    "信泰人寿": "信泰人寿",
    "信泰保险": "信泰人寿",
    "信泰人寿保险股份有限公司": "信泰人寿",
    "长城人寿": "长城人寿",
    "长城人寿保险股份有限公司": "长城人寿",
    "民生人寿": "民生人寿",
    "民生保险": "民生人寿",
    "民生人寿保险股份有限公司": "民生人寿",
    "合众人寿": "合众人寿",
    "合众保险": "合众人寿",
    "合众人寿保险股份有限公司": "合众人寿",
    "百年人寿": "百年人寿",
    "百年人寿保险股份有限公司": "百年人寿",
    "复星保德信": "复星保德信人寿",
    "复星保德信人寿": "复星保德信人寿",
    "复星保德信人寿保险有限公司": "复星保德信人寿",
    "复星联合健康": "复星联合健康",
    "复星联合健康保险股份有限公司": "复星联合健康",
    "人保健康": "人保健康",
    "中国人民健康保险股份有限公司": "人保健康",
    "平安健康": "平安健康",
    "平安健康险": "平安健康",
    "平安健康保险股份有限公司": "平安健康",
    "太平洋健康": "太平洋健康",
    "太保健康": "太平洋健康",
    "太平洋健康险": "太平洋健康",
    "太平洋健康保险股份有限公司": "太平洋健康",
    "昆仑健康": "昆仑健康",
    "昆仑健康保险股份有限公司": "昆仑健康",
    "瑞华健康": "瑞华健康",
    "瑞华健康保险股份有限公司": "瑞华健康",
    "陆家嘴国泰": "陆家嘴国泰人寿",
    "陆家嘴国泰人寿": "陆家嘴国泰人寿",
    "陆家嘴国泰人寿保险有限责任公司": "陆家嘴国泰人寿",
    "横琴人寿": "横琴人寿",
    "横琴人寿保险有限公司": "横琴人寿",
    "北京人寿": "北京人寿",
    "北京人寿保险股份有限公司": "北京人寿",
    "爱心人寿": "爱心人寿",
    "爱心人寿保险股份有限公司": "爱心人寿",
    "鼎诚人寿": "鼎诚人寿",
    "新光海航人寿": "鼎诚人寿",
    "鼎诚人寿保险有限责任公司": "鼎诚人寿",
    "三峡人寿": "三峡人寿",
    "三峡人寿保险股份有限公司": "三峡人寿",
    "德华安顾人寿": "德华安顾人寿",
    "德华安顾": "德华安顾人寿",
    "德华安顾人寿保险有限公司": "德华安顾人寿",
    "长生人寿": "长生人寿",
    "长生人寿保险有限公司": "长生人寿",
    "华汇人寿": "华汇人寿",
    "华汇人寿保险股份有限公司": "华汇人寿",
    "北大方正人寿": "北大方正人寿",
    "方正人寿": "北大方正人寿",
    "北大方正人寿保险有限公司": "北大方正人寿",
    "利安人寿": "利安人寿",
    "利安人寿保险股份有限公司": "利安人寿",
    "国联人寿": "国联人寿",
    "国联人寿保险股份有限公司": "国联人寿",
    "东吴人寿": "东吴人寿",
    "东吴人寿保险股份有限公司": "东吴人寿",
    "财信吉祥人寿": "财信吉祥人寿",
    "吉祥人寿": "财信吉祥人寿",
    "财信吉祥人寿保险股份有限公司": "财信吉祥人寿",
    "华泰人寿": "华泰人寿",
    "华泰人寿保险股份有限公司": "华泰人寿",
    "前海人寿": "前海人寿",
    "前海人寿保险股份有限公司": "前海人寿",
    "渤海人寿": "渤海人寿",
    "渤海人寿保险股份有限公司": "渤海人寿",
    "弘康人寿": "弘康人寿",
    "弘康人寿保险股份有限公司": "弘康人寿",
    "中融人寿": "中融人寿",
    "中融人寿保险股份有限公司": "中融人寿",
    "君康人寿": "君康人寿",
    "正德人寿": "君康人寿",
    "君康人寿保险股份有限公司": "君康人寿",
    "信美人寿": "信美人寿",
    "信美相互": "信美人寿",
    "信美人寿相互保险社": "信美人寿",
    "人保财险": "人保财险",
    "中国人保财险": "人保财险",
    "PICC": "人保财险",
    "中国人民财产保险股份有限公司": "人保财险",
    "平安产险": "平安产险",
    "平安财险": "平安产险",
    "中国平安财产保险股份有限公司": "平安产险",
    "太保产险": "太保产险",
    "太平洋产险": "太保产险",
    "中国太平洋财产保险股份有限公司": "太保产险",
    "国寿财险": "国寿财险",
    "中国人寿财险": "国寿财险",
    "中国人寿财产保险股份有限公司": "国寿财险",
    "众安保险": "众安保险",
    "众安在线": "众安保险",
    "众安在线财产保险股份有限公司": "众安保险",
    "中华财险": "中华财险",
    "中华联合财险": "中华财险",
    "中华联合财产保险股份有限公司": "中华财险",
    "阳光产险": "阳光产险",
    "阳光财险": "阳光产险",
    "阳光财产保险股份有限公司": "阳光产险",
    "大地财险": "大地财险",
    "中国大地保险": "大地财险",
    "中国大地财产保险股份有限公司": "大地财险",
    "太平财险": "太平财险",
    "太平财产保险有限公司": "太平财险",
    "华安保险": "华安财险",
    "华安财险": "华安财险",
    "华安财产保险股份有限公司": "华安财险",
    "永安保险": "永安财险",
    "永安财险": "永安财险",
    "永安财产保险股份有限公司": "永安财险",
    "紫金保险": "紫金财险",
    "紫金财险": "紫金财险",
    "紫金财产保险股份有限公司": "紫金财险",
    "鼎和保险": "鼎和财险",
    "鼎和财险": "鼎和财险",
    "鼎和财产保险股份有限公司": "鼎和财险",
    "平安养老": "平安养老",
    "平安养老保险股份有限公司": "平安养老",
    "国寿养老": "国寿养老",
    "中国人寿养老保险股份有限公司": "国寿养老",
    "太平养老": "太平养老",
    "太平养老保险股份有限公司": "太平养老",
    "泰康养老": "泰康养老",
    "泰康养老保险股份有限公司": "泰康养老",
    "长江养老": "长江养老",
    "长江养老保险股份有限公司": "长江养老",
    "国富人寿": "国富人寿",
    "国富": "国富人寿",
    "国富人寿保险": "国富人寿",
    "国富人寿保险股份有限公司": "国富人寿",
    "美亚保险": "美亚保险",
    "美亚": "美亚保险",
    "美亚财险": "美亚保险",
    "美亚财产保险": "美亚保险",
    "美亚财产保险有限公司": "美亚保险",
    "AIG": "美亚保险",
    "美亚旅行险": "美亚保险",
    "安盛天平": "安盛天平",
    "安盛天平财险": "安盛天平",
    "安盛天平财产保险": "安盛天平",
    "安盛天平财产保险有限公司": "安盛天平",
    "天平车险": "安盛天平",
    "安盛保险": "安盛天平",
    "AXA天平": "安盛天平",
    "安盛": "安盛天平",
    "中国太平洋人寿": "太平洋人寿",
    "太保人寿": "太平洋人寿",
    "中国太保寿险": "太平洋人寿",
    "太平洋寿险": "太平洋人寿",
    "太保": "太平洋人寿",
    "中信保诚人寿": "中信保诚人寿",
    "中信保诚": "中信保诚人寿",
    "中信保诚人": "中信保诚人寿",
    "信诚人寿": "中信保诚人寿",
    "信诚": "中信保诚人寿",
    "中信保诚人寿保险有限公司": "中信保诚人寿"
  }
};
const _DEFAULT_COMPANIES = _INSURERS_DATA.companies || {};
const _DEFAULT_ALIASES = _INSURERS_DATA.aliases || {};
const _DEFAULT_SUMMARY = _INSURERS_DATA.summary || "";

export function getCompaniesCatalog() {
  return _INSURERS_DATA.companies || _DEFAULT_COMPANIES;
}

export function getSummary() {
  return _INSURERS_DATA.summary || _DEFAULT_SUMMARY;
}

export const ENGINE_VERSION = '2026.12.14-2';
export const CONFIG_SCHEMA = 'wondersis.poi.config';
export const CONFIG_SCHEMA_VERSION = '1.0.0';

function stripControlChars(s) {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\ufeff]/g, '');
}

export function isJunkCompanyName(name) {
  const s = stripControlChars(name).trim();
  if (!s || s.length <= 1) return true;
  return /^(?:[寿险司保人有限股份责任公司]+|(?:人寿|寿险|财险|产险|财产|健康|养老|在线|相互|保险|公司|分公司|支公司|中心支公司)+)$/.test(s);
}

function isCompanyWrapSuffix(name) {
  const s = stripControlChars(name).trim();
  if (!s) return false;
  return /^(?:[寿险司保人有限股份责任公司]+|(?:人寿|寿险|财险|产险|财产|健康|养老|在线|相互|保险|公司|分公司|支公司|中心支公司)+)$/.test(s);
}

export function lookupCompany(name) {
  if (!name) return null;
  const str = stripControlChars(name).trim();
  if (!str || isJunkCompanyName(str)) return null;

  const catalog = getCompaniesCatalog();
  const aliases = _INSURERS_DATA.aliases || {};

  if (aliases[str] && catalog[aliases[str]]) return { ...catalog[aliases[str]] };
  if (catalog[str]) return { ...catalog[str] };

  for (const [key, comp] of Object.entries(catalog)) {
    if (comp.short === str || comp.full_name === str) return { ...comp };
  }

  const cleanStr = str
    .replace(/（[^）]*）|\([^)]*\)/g, "")
    .replace(/(?:人寿|寿险|财产|财险|产险|在线|相互)?(?:保险)?(?:股份)?(?:有限)?(?:责任)?公司.*$/, "")
    .replace(/分公司|支公司|中心支公司.*$/, "")
    .trim();

  const trimmedTrunc = (cleanStr.length >= 3 && /[人保财产寿险健养]$/.test(cleanStr))
    ? cleanStr.slice(0, -1)
    : "";

  if (cleanStr) {
    if (aliases[cleanStr] && catalog[aliases[cleanStr]]) return { ...catalog[aliases[cleanStr]] };
    if (catalog[cleanStr]) return { ...catalog[cleanStr] };
    if (trimmedTrunc) {
      if (aliases[trimmedTrunc] && catalog[aliases[trimmedTrunc]]) return { ...catalog[aliases[trimmedTrunc]] };
      if (catalog[trimmedTrunc]) return { ...catalog[trimmedTrunc] };
    }

    if (cleanStr.length >= 2 && !isJunkCompanyName(cleanStr) && cleanStr !== '中国' && cleanStr !== '中华') {
      const sortedEntries = Object.entries(catalog).sort((a, b) => {
        const aShort = (a[1].short || a[0]).replace(/(?:人寿|寿险|财险|产险|保险)$/, "");
        const bShort = (b[1].short || b[0]).replace(/(?:人寿|寿险|财险|产险|保险)$/, "");
        return bShort.length - aShort.length;
      });
      for (const [key, comp] of sortedEntries) {
        const compShort = (comp.short || key).replace(/(?:人寿|寿险|财险|产险|保险)$/, "");
        if (compShort && compShort.length >= 2 && compShort !== '中国' && compShort !== '中华') {
          if (compShort === cleanStr || (trimmedTrunc && compShort === trimmedTrunc)) return { ...comp };
        }
      }
      for (const [key, comp] of sortedEntries) {
        const compShort = (comp.short || key).replace(/(?:人寿|寿险|财险|产险|保险)$/, "");
        if (compShort && compShort.length >= 2 && compShort !== '中国' && compShort !== '中华') {
          if (cleanStr.includes(compShort) || compShort.includes(cleanStr)) return { ...comp };
          if (trimmedTrunc.length >= 2 && (trimmedTrunc.includes(compShort) || compShort.includes(trimmedTrunc))) {
            return { ...comp };
          }
        }
        if (comp.full_name && comp.full_name.includes(cleanStr)) return { ...comp };
      }
    }
  }
  return null;
}


export function cleanCompanyName(comp, termName = '', detailComp = '', parentComp = '') {
  const cleanRaw = (v) => stripControlChars(v).trim();
  const normalizeNoise = (v) => cleanRaw(v)
    .replace(/[\d\s\-—_#*]+$/g, "")
    .replace(/^[\d\s\-—_#*]+/g, "")
    .replace(/[A-Za-z0-9]{2,}$/g, "")
    .trim();

  let s = normalizeNoise(comp);
  const d = normalizeNoise(detailComp);
  const p = cleanRaw(parentComp);
  const name = cleanRaw(termName);

  const inferFromTerm = (term) => {
    if (!term) return '';
    if (term.includes('中信保诚') || term.includes('信诚')) return '中信保诚人寿';
    if (term.includes('光大永明')) return '光大永明人寿';
    if (term.includes('复星联合')) return '复星联合健康';
    if (term.includes('复星保德信')) return '复星保德信人寿';
    if (term.includes('友邦')) return '友邦人寿';
    if (term.includes('中意')) return '中意人寿';
    if (term.includes('中英')) return '中英人寿';
    if (term.includes('工银安盛')) return '工银安盛人寿';
    if (term.includes('安盛') || term.includes('馨选')) return '安盛天平';
    if (term.includes('太保') || term.includes('太平洋') || term.includes('财富管家') || term.includes('岁优保') || term.includes('守护安康') || term.includes('金佑人生') || term.includes('爱无忧')) return '太平洋人寿';
    if (term.includes('平安健康') || term.includes('e生保')) return '平安健康';
    if (term.includes('平安产险')) return '平安产险';
    if (term.includes('平安养老')) return '平安养老';
    if (term.includes('平安')) return '平安人寿';
    if (term.includes('国寿') || term.includes('中国人寿')) return '中国人寿';
    if (term.includes('人保财险') || term.includes('中国人保财险')) return '中国人保财险';
    if (term.includes('人保寿险')) return '人保寿险';
    if (term.includes('人保健康')) return '人保健康';
    if (term.includes('人保') || term.includes('中国人保')) return '中国人保';
    if (term.includes('同方全球') || term.includes('康健一生')) return '同方全球人寿';
    if (term.includes('华贵') || term.includes('大麦')) return '华贵人寿';
    if (term.includes('中荷') || term.includes('岁岁享')) return '中荷人寿';
    if (term.includes('中汇') || term.includes('天安人寿')) return '中汇人寿';
    if (term.includes('泰康')) return '泰康人寿';
    if (term.includes('新华')) return '新华人寿';
    if (term.includes('阳光')) return '阳光人寿';
    if (term.includes('富德生命') || term.includes('生命人寿')) return '富德生命人寿';
    if (term.includes('太平') && !term.includes('安盛天平') && !term.includes('太平洋')) return '太平人寿';
    if (term.includes('中邮')) return '中邮人寿';
    if (term.includes('中宏')) return '中宏人寿';
    if (term.includes('恒安标准')) return '恒安标准人寿';
    if (term.includes('汇丰')) return '汇丰人寿';
    if (term.includes('中德安联') || term.includes('安联')) return '安联人寿';
    if (term.includes('建信')) return '建信人寿';
    if (term.includes('农银')) return '农银人寿';
    if (term.includes('交银')) return '交银人寿';
    if (term.includes('大家')) return '大家人寿';
    if (term.includes('瑞众') || term.includes('华夏人寿')) return '瑞众人寿';
    if (term.includes('海港')) return '海港人寿';
    if (term.includes('国富')) return '国富人寿';
    if (term.includes('美亚') || term.includes('AIG')) return '美亚保险';
    if (term.includes('紫金')) return '紫金财险';
    if (term.includes('信美')) return '信美人寿';
    if (term.includes('百年')) return '百年人寿';
    if (term.includes('招商信诺')) return '招商信诺';
    if (term.includes('长城')) return '长城人寿';
    if (term.includes('众安')) return '众安保险';
    if (term.includes('陆家嘴国泰')) return '陆家嘴国泰';
    if (term.includes('弘康')) return '弘康人寿';
    if (term.includes('信泰')) return '信泰人寿';
    return '';
  };

  // 如果当前为空或仅为无意义残字（如折行遗留的'寿'、'险'），优先使用明细保司、主险保司或条款推断
  if (isJunkCompanyName(s) && !isJunkCompanyName(d)) s = d;
  if (isJunkCompanyName(s) && p) {
    const inferredParent = inferFromTerm(p) || lookupCompany(p)?.short || '';
    if (inferredParent) {
      s = inferredParent;
    } else if (!isJunkCompanyName(p) && p.length <= 14 && !/[（）()「」《》]/.test(p)) {
      s = normalizeNoise(p);
    }
  }
  if (isJunkCompanyName(s)) {
    const inferred = inferFromTerm(name) || inferFromTerm(p) || lookupCompany(name)?.short || lookupCompany(p)?.short || '';
    s = inferred;
  }
  if (isJunkCompanyName(s)) return '';

  const KNOWN_MAP = [
    [/^中信保诚|^信诚/, '中信保诚人寿'],
    [/^友邦/, '友邦人寿'],
    [/^中意/, '中意人寿'],
    [/^中英/, '中英人寿'],
    [/^工银安盛/, '工银安盛人寿'],
    [/^安盛|馨选/, '安盛天平'],
    [/^太保|太平洋/, '太平洋人寿'],
    [/^平安健康/, '平安健康'],
    [/^平安产险|中国平安财产/, '平安产险'],
    [/^平安养老/, '平安养老'],
    [/^平安/, '平安人寿'],
    [/^国寿|中国人寿/, '中国人寿'],
    [/^中国人保财险|人保财险/, '中国人保财险'],
    [/^人保寿险/, '人保寿险'],
    [/^人保健康/, '人保健康'],
    [/^人保|中国人保/, '中国人保'],
    [/^光大永明/, '光大永明人寿'],
    [/^同方全球/, '同方全球人寿'],
    [/^华贵/, '华贵人寿'],
    [/^中荷/, '中荷人寿'],
    [/^中汇/, '中汇人寿'],
    [/^泰康/, '泰康人寿'],
    [/^新华/, '新华人寿'],
    [/^阳光/, '阳光人寿'],
    [/^富德生命/, '富德生命人寿'],
    [/^太平(?!洋)/, '太平人寿'],
    [/^中邮/, '中邮人寿'],
    [/^中宏/, '中宏人寿'],
    [/^恒安标准/, '恒安标准人寿'],
    [/^汇丰/, '汇丰人寿'],
    [/^安联|^中德安联/, '安联人寿'],
    [/^建信/, '建信人寿'],
    [/^农银/, '农银人寿'],
    [/^交银/, '交银人寿'],
    [/^大家/, '大家人寿'],
    [/^瑞众|^华夏人寿/, '瑞众人寿'],
    [/^海港/, '海港人寿'],
    [/^国富/, '国富人寿'],
    [/^美亚|^AIG/, '美亚保险'],
    [/^紫金/, '紫金财险'],
    [/^信美/, '信美人寿'],
    [/^百年/, '百年人寿'],
    [/^招商信诺/, '招商信诺'],
    [/^长城/, '长城人寿'],
    [/^复星联合/, '复星联合健康'],
    [/^复星保德信/, '复星保德信人寿'],
    [/^众安/, '众安保险'],
    [/^陆家嘴国泰/, '陆家嘴国泰'],
    [/^弘康/, '弘康人寿'],
    [/^信泰/, '信泰人寿'],
  ];

  // 处理折行导致的首字粘连残字（如“寿友邦人寿” -> “友邦人寿”）
  if (/^[寿险司保人](?=[\u4e00-\u9fa5]{2,})/.test(s)
    && !KNOWN_MAP.some(([regex]) => regex.test(s))
    && !lookupCompany(s)) {
    const stripped = s.slice(1);
    if (KNOWN_MAP.some(([regex]) => regex.test(stripped)) || lookupCompany(stripped)) {
      s = stripped;
    }
  }

  for (const [regex, stdName] of KNOWN_MAP) {
    if (regex.test(s)) return stdName;
  }

  const catalogMatch = lookupCompany(s);
  if (catalogMatch) return catalogMatch.short || s;

  const inferred = inferFromTerm(name) || inferFromTerm(p) || lookupCompany(name)?.short || lookupCompany(p)?.short || '';
  if (inferred) return inferred;

  const finalS = s.replace(/\d+/g, "").replace(/[A-Za-z]+$/g, "").trim();
  return isJunkCompanyName(finalS) ? '' : finalS;
}

// analysis.js
// 分析层：把解析出的原始 JSON 加工成仪表盘模型（保障缺口 / 保费现金流 / 保司信息 / 洞察）。




// 三级责任 -> 保障维度
export const DIM_THIRD = [
  ['重大疾病医疗', '医疗'],
  ['重疾医疗', '医疗'],
  ['特定疾病医疗', '医疗'],
  ['疾病医疗', '医疗'],
  ['恶性肿瘤医疗', '医疗'],
  ['癌症医疗', '医疗'],
  ['意外医疗', '医疗'],
  ['意外伤害医疗', '医疗'],
  ['意外门急诊', '医疗'],
  ['意外住院', '医疗'],
  ['医疗', '医疗'],
  ['住院', '医疗'],
  ['津贴', '医疗'],
  ['门诊', '医疗'],
  ['急诊', '医疗'],
  ['特药', '医疗'],
  ['特定药品', '医疗'],
  ['抗癌药', '医疗'],
  ['靶向药', '医疗'],
  ['质子', '医疗'],
  ['重离子', '医疗'],
  ['就医', '医疗'],
  ['绿通', '医疗'],
  ['意外身故', '身故'],
  ['身故', '身故'],
  ['全残', '身故'],
  ['高残', '身故'],
  ['意外伤害', '身故'],
  ['重大疾病', '疾病'],
  ['重度疾病', '疾病'],
  ['重症疾病', '疾病'],
  ['重疾', '疾病'],
  ['中症', '疾病'],
  ['中度疾病', '疾病'],
  ['轻症', '疾病'],
  ['轻度疾病', '疾病'],
  ['特定疾病', '疾病'],
  ['少儿特定', '疾病'],
  ['罕见病', '疾病'],
  ['恶性肿瘤', '疾病'],
  ['癌症', '疾病'],
  ['原位癌', '疾病'],
  ['疾病', '疾病'],
  ['生存金', '生存金'],
  ['年金', '生存金'],
  ['满期', '生存金'],
  ['养老', '生存金'],
  ['祝寿', '生存金'],
  ['分红', '生存金'],
  ['红利', '生存金'],
  ['护理', '节税'],
  ['税', '节税'],
  ['税优', '节税'],
  ['个人养老金', '节税'],
];

// 团体保单险种类别 -> 保障维度
export const GROUP_CATS = {
  '健康-医疗保险': '医疗',
  '健康-疾病保险': '疾病',
  '健康-护理保险': '节税',
  '税优健康保险': '节税',
  '人寿-定期寿险': '身故',
  '年金-年金保险': '生存金',
  '意外伤害保险': '身故',
  '意外保险': '身故',
  '意外伤害': '身故',
};

export const DIM_ORDER = ['身故', '疾病', '医疗', '生存金', '节税'];

export const GAP_ADVICE = {
  '身故': '身故保障覆盖纯身故与意外身故双重风险，建议关注定寿、终寿与意外险的梯队配置。',
  '疾病': '重疾保额合计中等，面临大病医疗与收入中断损失，建议按需补充纯保障重疾险。',
  '医疗': '医疗责任已建立，建议搭配百万医疗防范大额自费药械支出风险。',
  '生存金': '年金/生存金利益明确，可提供稳定长期的确定性现金流储备。',
  '节税': '税优健康险及个人养老金产品每年最高可享受 12,000 元个人所得税税前扣除，兼具人身保障与节税增益。',
};

export function dim_of_third(name) {
  if (!name) return null;
  if (String(name).includes('豁免')) return null;
  for (const [kw, dim] of DIM_THIRD) {
    if (name.includes(kw)) {
      return dim;
    }
  }
  return null;
}

export function parse_amount_range(v) {
  if (v === null || v === undefined || v === '') {
    return { min: 0, max: 0, isRange: false };
  }
  if (typeof v === 'number') {
    const n = Number.isFinite(v) ? v : 0;
    return { min: n, max: n, isRange: false };
  }
  const s = String(v).replace(/[,，\s*]/g, '').trim();
  if (!s || s === '-' || s === '—' || s === '是') {
    return { min: 0, max: 0, isRange: false };
  }
  const rangeMatch = s.match(/^([\d.]+)(万|元)?[-~～—]([\d.]+)(万|元)?$/);
  if (rangeMatch) {
    const u2 = rangeMatch[4] || '';
    const u1 = rangeMatch[2] || u2;
    let a = parseFloat(rangeMatch[1]) || 0;
    let b = parseFloat(rangeMatch[3]) || 0;
    if (u1 === '万') a *= 10000;
    if (u2 === '万') b *= 10000;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    return { min: lo, max: hi, isRange: Math.abs(hi - lo) >= 1e-6 };
  }
  const wanMatch = s.match(/([\d.]+)万/);
  if (wanMatch) {
    const n = (parseFloat(wanMatch[1]) || 0) * 10000;
    return { min: n, max: n, isRange: false };
  }
  const numMatch = s.match(/([\d.]+)/);
  if (numMatch) {
    const n = parseFloat(numMatch[1]) || 0;
    return { min: n, max: n, isRange: false };
  }
  return { min: 0, max: 0, isRange: false };
}

export function fmt_amount(v, unit = '万') {
  if (v === null || v === undefined) {
    return '-';
  }
  if (typeof v === 'string') {
    const trimmed = v.trim();
    if (!trimmed) return '-';
    if (trimmed === '已覆盖' || trimmed === '仅团体') return trimmed;
  }
  const s = String(v).replace(/[,，\s*]/g, '');
  const m = s.match(/^([\d.]+)(万|元)?(?:[-~～—]([\d.]+)(万|元)?)?$/);
  if (!m) {
    return String(v);
  }
  const u2 = m[4] || '';
  const u1 = m[2] || u2;
  let a = parseFloat(m[1]);
  let b = m[3] ? parseFloat(m[3]) : null;
  if (u1 === '万') a *= 10000;
  if (b !== null && u2 === '万') b *= 10000;
  if (b !== null) {
    if (Math.abs(a - b) < 1e-6 || (a === 0 && b > 0)) {
      a = b;
      b = null;
    } else {
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      if (hi < 10000) {
        return `${Number(lo.toPrecision(6))}~${Number(hi.toPrecision(6))}元`;
      }
      return `${Number((lo / 10000).toPrecision(6))}~${Number((hi / 10000).toPrecision(6))}万`;
    }
  }
  return a >= 10000 ? `${Number((a / 10000).toPrecision(6))}万` : `${Number(a.toPrecision(6))}元`;
}

export function parse_amount(v) {
  return parse_amount_range(v).max;
}

function isMedicalOnlyPolicy(name = '', cat = '') {
  const n = String(name || '');
  const c = String(cat || '');
  if (c.includes('医疗') && !c.includes('疾病')) return true;
  if (/(医疗|住院|门诊|特药|百万医|惠民保)/.test(n) && !/(重疾险|重大疾病保险|疾病保险)/.test(n)) return true;
  return false;
}

function isPureAccidentMedical(name = '', cat = '') {
  const n = String(name || '');
  return /(意外医疗|意外伤害医疗|意外门急诊|意外住院)/.test(n) && !/(意外身故|综合意外|意外伤害保险)/.test(n);
}

function classifyDeathDuty(dutyName = '') {
  const n = String(dutyName || '');
  if (!n || /(豁免|医疗|住院|门诊|急诊|津贴)/.test(n)) return null;
  if (/(意外.*身故|交通.*身故|航空.*身故|驾乘.*身故|水陆.*身故|特定意外.*身故|意外伤害(?:身故|保险金)?$)/.test(n)) {
    return 'accident';
  }
  if (/(身故|全残|高残)/.test(n) && !/(意外|交通|航空|驾乘|水陆)/.test(n)) {
    return 'pure';
  }
  return null;
}

function getDiseaseBenefitForPolicy(p) {
  const duties = p.保障责任 || [];
  let p1Max = 0, p1Duty = '', p1Raw = '';
  let p2Max = 0, p2Duty = '', p2Raw = '';
  let p3Max = 0, p3Duty = '', p3Raw = '';

  for (const item of duties) {
    const dName = String(item.责任 || item.名称 || '');
    if (!dName || /(豁免|医疗|住院|门诊|急诊|津贴|特药|特定药品|身故|全残|高残)/.test(dName)) continue;
    if (dim_of_third(dName) !== '疾病') continue;
    const rng = parse_amount_range(item.金额);
    const num = rng.max;
    if (num <= 0) continue;

    const isMainCI = /(重大疾病|重度疾病|重症疾病|第二类重大疾病|重疾)/.test(dName)
      && !/(轻症|轻度|中症|中度|第一类|特定|额外|关爱|第二次|第三次|多次|复发|转移|持续|豁免)/.test(dName);
    if (isMainCI) {
      if (num > p1Max) {
        p1Max = num;
        p1Duty = dName;
        p1Raw = item.金额;
      }
      continue;
    }

    const isSecondaryCI = !/(轻症|轻度|中症|中度|第一类|原位癌|极早期)/.test(dName);
    if (isSecondaryCI) {
      if (num > p2Max) {
        p2Max = num;
        p2Duty = dName;
        p2Raw = item.金额;
      }
      continue;
    }

    if (num > p3Max) {
      p3Max = num;
      p3Duty = dName;
      p3Raw = item.金额;
    }
  }

  if (p1Max > 0) return { amount: p1Max, dutyName: p1Duty, rawAmt: p1Raw || p1Max };
  if (p2Max > 0) return { amount: p2Max, dutyName: p2Duty, rawAmt: p2Raw || p2Max };
  if (p3Max > 0) return { amount: p3Max, dutyName: p3Duty, rawAmt: p3Raw || p3Max };

  const fallbackRaw = p.基本保额 || p.保额 || p.详情?.属性?.基本保额 || '';
  const fallbackAmt = parse_amount_range(fallbackRaw).max;
  if (fallbackAmt > 0) {
    return { amount: fallbackAmt, dutyName: '重大疾病保障', rawAmt: fallbackRaw };
  }
  return { amount: 0, dutyName: '重大疾病/疾病保障', rawAmt: '' };
}

function getDeathBenefitsForPolicy(p) {
  const duties = p.保障责任 || [];
  const pName = String(p.保险条款名称 || '');
  const pCat = String(p.险种类别 || '');
  let pureDeathMax = 0, pureOtherMax = 0, pureDuty = '';
  let genAccMax = 0, specAccMax = 0, accDuty = '', isAdditive = false;

  for (const item of duties) {
    const dName = String(item.责任 || item.名称 || '');
    const kind = classifyDeathDuty(dName);
    if (!kind) continue;
    const num = parse_amount_range(item.金额).max;
    if (num <= 0) continue;

    if (kind === 'pure') {
      if (dName.includes('身故')) {
        if (num > pureDeathMax) {
          pureDeathMax = num;
          pureDuty = dName;
        }
      } else if (num > pureOtherMax) {
        pureOtherMax = num;
        if (!pureDuty) pureDuty = dName;
      }
    } else if (kind === 'accident') {
      const isSpecialAcc = /(航空|交通|自驾|驾乘|水陆|特定意外)/.test(dName);
      if (/(额外|附加|加倍)/.test(dName)) isAdditive = true;
      if (!isSpecialAcc) {
        if (num > genAccMax) {
          genAccMax = num;
          accDuty = dName;
        }
      } else if (num > specAccMax) {
        specAccMax = num;
        if (!accDuty) accDuty = dName;
      }
    }
  }

  const pureDutyMax = pureDeathMax || pureOtherMax;
  const accDutyMax = genAccMax || specAccMax;

  const fallbackRaw = p.基本保额 || p.保额 || p.详情?.属性?.基本保额 || '';
  const fallbackAmt = parse_amount_range(fallbackRaw).max;
  const isLifeCat = pName.includes('寿') || pCat.includes('寿') || pCat.includes('两全');
  const isAccCat = (pName.includes('意外') || pCat.includes('意外')) && !isPureAccidentMedical(pName, pCat);

  const pureFallback = (pureDutyMax === 0 && isLifeCat) ? fallbackAmt : 0;
  const accOnlyFallback = (accDutyMax === 0 && pureDutyMax === 0 && !isLifeCat && isAccCat) ? fallbackAmt : 0;

  const policyPure = pureDutyMax || pureFallback;
  let policyAcc = 0;
  if (accDutyMax > 0) {
    policyAcc = isAdditive ? (policyPure + accDutyMax) : Math.max(policyPure, accDutyMax);
  } else if (accOnlyFallback > 0) {
    policyAcc = policyPure + accOnlyFallback;
  } else {
    policyAcc = policyPure;
  }

  let deathType = 'pure';
  if (policyPure > 0 && policyAcc > policyPure) deathType = 'both';
  else if (policyPure === 0 && policyAcc > 0) deathType = 'accident';

  let rawDisplay = '';
  if (deathType === 'both') {
    rawDisplay = `${fmt_amount(policyPure)} / 意外${fmt_amount(policyAcc)}`;
  } else if (deathType === 'accident') {
    rawDisplay = `意外${fmt_amount(policyAcc)}`;
  } else if (policyPure > 0) {
    rawDisplay = fmt_amount(policyPure);
  }

  return {
    pureAmount: policyPure,
    accidentAmount: policyAcc,
    dutyName: pureDuty || accDuty || (deathType === 'accident' ? '意外身故保障' : '身故责任'),
    rawDisplay,
    deathType,
  };
}

export function computeConfigCompleteness(dims = {}, personal = [], benchmarks = null, opts = {}) {
  const bm = {
    death_wan: 100,
    accident_wan: benchmarks?.accident_wan ?? 200,
    disease_wan: 20,
    medical_wan: 100,
    tax_yuan: 14400,
    ...(benchmarks || {}),
  };

  const deathDim = dims['身故'] || {};
  const disDim = dims['疾病'] || {};
  const medDim = dims['医疗'] || {};
  const survDim = dims['生存金'] || {};
  const taxDim = dims['节税'] || {};

  const isGroupOnlyDim = (d, actual) => {
    const pLen = (d?.policies || []).length;
    const gLen = (d?.group_policies || []).length;
    return d?.status === '仅团体' || (pLen === 0 && gLen > 0 && actual === 0);
  };

  const makeQuantItem = (key, label, weight, actual, target, unit, dObj) => {
    const groupOnly = isGroupOnlyDim(dObj, actual);
    const rawRatio = target > 0 ? actual / target : (actual > 0 ? 1 : 0);
    let ratio = Math.min(Math.max(rawRatio, 0), 1);
    if (groupOnly) {
      ratio = Math.min(Math.max(ratio, 0.5), 0.5);
    }
    const gap = Math.max(0, target - actual);
    const status = ratio >= 1 ? 'ok' : (ratio > 0 || groupOnly ? 'warn' : 'bad');
    return { key, label, weight, actual, target, unit, ratio, gap, status, groupOnly };
  };

  const pureDeathActual = typeof deathDim.pure_amount === 'number' ? deathDim.pure_amount : (deathDim.amount || 0);
  const accDeathActual = typeof deathDim.accident_amount === 'number' ? deathDim.accident_amount : pureDeathActual;
  const diseaseActual = disDim.amount || 0;
  const medicalActual = medDim.amount || 0;
  const taxActual = taxDim.amount || 0;

  // 生存规划（非定额基准项）：有确定性未来领取/生存金 > 0 / 现价 >= 5万 计 100%；有在案年金/生存/两全主险计 60%；否则 0%
  const survDetail = opts.survivalDetail || {};
  const hasFutureSurv = ['未来年金明细', '未来关爱金/特别保险金明细', '未来满期保险金明细']
    .some(k => Array.isArray(survDetail[k]?.金额) && survDetail[k].金额.some(v => (parseFloat(v) || 0) > 0));
  const hasSurvAmt = (survDim.amount || 0) > 0 || (opts.cvTotal || 0) >= 50000;
  const hasSurvPolicy = (survDim.policies || []).length > 0 || (personal || []).some(p => {
    if (p.is_rider || p.主附险 === '附加险') return false;
    const cat = String(p.险种类别 || '');
    const nm = String(p.保险条款名称 || '');
    return cat.includes('年金') || cat.includes('两全') || nm.includes('年金') || nm.includes('养老');
  });
  let survRatio = 0;
  let survDesc = '待规划';
  if (hasFutureSurv || hasSurvAmt) {
    survRatio = 1;
    survDesc = '已规划现金流';
  } else if (hasSurvPolicy) {
    survRatio = 0.6;
    survDesc = '已配置待明晰';
  }
  const survItem = {
    key: 'survival',
    label: '生存规划',
    weight: 10,
    actual: hasFutureSurv || hasSurvAmt ? 1 : (hasSurvPolicy ? 0.6 : 0),
    target: 1,
    unit: 'flag',
    ratio: survRatio,
    gap: survRatio < 1 ? 1 : 0,
    status: survRatio >= 1 ? 'ok' : (survRatio > 0 ? 'warn' : 'bad'),
    groupOnly: false,
    descText: survDesc,
  };

  const items = [
    makeQuantItem('pure_death', '纯身故', 20, pureDeathActual, (bm.death_wan || 100) * 10000, '元', deathDim),
    makeQuantItem('accident_death', '意外身故', 10, accDeathActual, (bm.accident_wan || 200) * 10000, '元', deathDim),
    makeQuantItem('disease', '重大疾病', 25, diseaseActual, (bm.disease_wan || 20) * 10000, '元', disDim),
    makeQuantItem('medical', '住院医疗', 25, medicalActual, (bm.medical_wan || 100) * 10000, '元', medDim),
    survItem,
    makeQuantItem('tax', '税务优化', 10, taxActual, bm.tax_yuan || 14400, '元', taxDim),
  ];

  const totalWeight = items.reduce((s, it) => s + it.weight, 0) || 100;
  const weightedSum = items.reduce((s, it) => s + it.ratio * it.weight, 0);
  const score = Math.round((weightedSum / totalWeight) * 100);

  return {
    score,
    okCount: items.filter(it => it.status === 'ok').length,
    warnCount: items.filter(it => it.status === 'warn').length,
    badCount: items.filter(it => it.status === 'bad').length,
    totalCount: items.length,
    items,
  };
}

export function buildLifecycleTimeline({ personal = [], dims = {}, annual = {}, survivalDetail = {}, currentYear = null, cvTotal = 0, paidBase = 0 } = {}) {
  const startYear = currentYear || new Date().getFullYear();
  const yearSet = new Set([startYear]);

  const addYearFromStr = (str) => {
    const m = String(str || '').match(/((?:19|20|21)\d{2})/);
    if (m) {
      const y = parseInt(m[1], 10);
      if (y >= startYear && y <= startYear + 90) yearSet.add(y);
    }
  };

  (annual?.years || []).forEach(y => {
    const yn = parseInt(String(y).match(/\d{4}/)?.[0] || '0', 10);
    if (yn >= startYear) yearSet.add(yn);
  });

  ['未来关爱金/特别保险金明细', '未来年金明细', '未来满期保险金明细'].forEach(k => {
    (survivalDetail?.[k]?.年度 || []).forEach(addYearFromStr);
  });

  const mainPersonal = (personal || []).filter(p => !p.is_rider && p.主附险 !== '附加险');
  for (const p of mainPersonal) {
    Object.keys(p.年度保费 || p.详情?.年度保费 || {}).forEach(addYearFromStr);
    const matStr = String(p.满期日期 || '');
    if (!matStr.includes('终身')) addYearFromStr(matStr);
  }

  const maxDataYear = Math.max(...Array.from(yearSet));
  const endYear = Math.max(startYear + 9, Math.min(Math.max(maxDataYear, startYear + 29), startYear + 75));
  const years = [];
  for (let y = startYear; y <= endYear; y++) years.push(y);
  const yearIdx = new Map(years.map((y, idx) => [y, idx]));

  // 1. 缴费期（官方未来10年待交费优先，超出部分用单保单年度保费或交费期间推算）
  const premiums = new Array(years.length).fill(0);
  const premiumEstimatedFlags = new Array(years.length).fill(false);
  const officialYears = new Set();

  (annual?.years || []).forEach((y, i) => {
    const yn = parseInt(String(y).match(/\d{4}/)?.[0] || '0', 10);
    const idx = yearIdx.get(yn);
    if (idx !== undefined) {
      const val = parseFloat(annual?.values?.[i]) || 0;
      premiums[idx] = val;
      officialYears.add(yn);
    }
  });

  for (const p of mainPersonal) {
    const feeMap = p.年度保费 || p.详情?.年度保费 || {};
    let hasExplicitFuture = false;
    for (const [yStr, v] of Object.entries(feeMap)) {
      const yn = parseInt(String(yStr).match(/\d{4}/)?.[0] || '0', 10);
      const val = parseFloat(v) || 0;
      if (yn >= startYear && val > 0) {
        hasExplicitFuture = true;
        if (!officialYears.has(yn)) {
          const idx = yearIdx.get(yn);
          if (idx !== undefined) {
            premiums[idx] += val;
            premiumEstimatedFlags[idx] = true;
          }
        }
      }
    }
    if (!hasExplicitFuture && parse_amount(p.待交保费) > 0) {
      const payDurMatch = String(p.详情?.属性?.交费期间 || p.交费期间 || '').match(/(\d+)\s*年/);
      const effMatch = String(p.生效日期 || '').match(/((?:19|20)\d{2})/);
      if (payDurMatch && effMatch) {
        const payYears = parseInt(payDurMatch[1], 10);
        const effY = parseInt(effMatch[1], 10);
        const endPayY = effY + payYears - 1;
        const firstPos = Object.values(feeMap).map(v => parseFloat(v) || 0).find(v => v > 0) || 0;
        const estAnnual = firstPos > 0 ? firstPos : Math.round(parse_amount(p.待交保费) / Math.max(endPayY - startYear + 1, 1));
        if (estAnnual > 0) {
          for (let y = startYear; y <= Math.min(endPayY, endYear); y++) {
            if (!officialYears.has(y)) {
              const idx = yearIdx.get(y);
              if (idx !== undefined) {
                premiums[idx] += estAnnual;
                premiumEstimatedFlags[idx] = true;
              }
            }
          }
        }
      }
    }
  }

  // 2. 领取期（三类未来明细）
  const care_payouts = new Array(years.length).fill(0);
  const annuity_payouts = new Array(years.length).fill(0);
  const maturity_payouts = new Array(years.length).fill(0);

  const fillPayout = (tl, arr) => {
    const yrs = tl?.年度 || [];
    const amts = tl?.金额 || [];
    yrs.forEach((yStr, i) => {
      const yn = parseInt(String(yStr).match(/\d{4}/)?.[0] || '0', 10);
      const idx = yearIdx.get(yn);
      if (idx !== undefined) {
        arr[idx] += (parseFloat(amts[i]) || 0);
      }
    });
  };
  fillPayout(survivalDetail?.['未来关爱金/特别保险金明细'], care_payouts);
  fillPayout(survivalDetail?.['未来年金明细'], annuity_payouts);
  fillPayout(survivalDetail?.['未来满期保险金明细'], maturity_payouts);

  // 3. 当年身价（逐年有效主险纯身故与意外身故叠加，并与当前年度 dims['身故'] 校准）
  const pure_death_series = new Array(years.length).fill(0);
  const accident_death_series = new Array(years.length).fill(0);
  const expiringByYear = new Map();

  for (const p of mainPersonal) {
    const { pureAmount, accidentAmount } = getDeathBenefitsForPolicy(p);
    if (pureAmount <= 0 && accidentAmount <= 0) continue;

    const effMatch = String(p.生效日期 || '').match(/((?:19|20)\d{2})/);
    const effY = effMatch ? parseInt(effMatch[1], 10) : startYear;
    const matStr = String(p.满期日期 || '');
    let matY = endYear;
    if (matStr && !matStr.includes('终身')) {
      const matMatch = matStr.match(/((?:19|20|21)\d{2})/);
      if (matMatch) matY = parseInt(matMatch[1], 10);
    }

    for (let i = 0; i < years.length; i++) {
      const y = years[i];
      if (y >= effY && y <= matY) {
        pure_death_series[i] += pureAmount;
        accident_death_series[i] += accidentAmount;
      }
    }
    if (matY >= startYear && matY < endYear) {
      const dropNextYear = matY + 1;
      if (!expiringByYear.has(dropNextYear)) expiringByYear.set(dropNextYear, []);
      expiringByYear.get(dropNextYear).push(p.保险条款名称 || p.条款名称 || '定期保单');
    }
  }

  // 与当前年权威身故口径（dims['身故']）校准，避免因汇总高于单保单提取导致首年低估
  const targetCurPure = typeof dims['身故']?.pure_amount === 'number' ? dims['身故'].pure_amount : (dims['身故']?.amount || 0);
  const targetCurAcc = typeof dims['身故']?.accident_amount === 'number' ? dims['身故'].accident_amount : targetCurPure;
  const pureDelta = Math.max(0, targetCurPure - pure_death_series[0]);
  const accDelta = Math.max(0, targetCurAcc - accident_death_series[0]);
  if (pureDelta > 0) {
    for (let i = 0; i < years.length; i++) pure_death_series[i] += pureDelta;
  }
  if (accDelta > 0) {
    for (let i = 0; i < years.length; i++) {
      accident_death_series[i] = Math.max(pure_death_series[i], accident_death_series[i] + (i === 0 || pureDelta > 0 ? accDelta : 0));
    }
  }

  // 3.5 当年现金价值（按在案个人主险现金价值与满期日推演，并与权威现价合计校准）
  const cash_value_series = new Array(years.length).fill(0);
  for (const p of mainPersonal) {
    const cvAmt = parse_amount(p.现金价值 ?? p.详情?.属性?.现金价值 ?? 0);
    if (cvAmt <= 0) continue;
    const effMatch = String(p.生效日期 || '').match(/((?:19|20)\d{2})/);
    const effY = effMatch ? parseInt(effMatch[1], 10) : startYear;
    const matStr = String(p.满期日期 || '');
    let hasFiniteMat = false;
    let matY = endYear;
    if (matStr && !matStr.includes('终身')) {
      const matMatch = matStr.match(/((?:19|20|21)\d{2})/);
      if (matMatch) {
        hasFiniteMat = true;
        matY = parseInt(matMatch[1], 10);
      }
    }
    for (let i = 0; i < years.length; i++) {
      const y = years[i];
      if (hasFiniteMat ? (y >= effY && y < matY) : (y >= effY && y <= endYear)) {
        cash_value_series[i] += cvAmt;
      }
    }
  }
  const targetCurCv = Math.max(0, Number(cvTotal) || 0);
  const cvDelta = Math.max(0, targetCurCv - (cash_value_series[0] || 0));
  if (cvDelta > 0) {
    for (let i = 0; i < years.length; i++) cash_value_series[i] += cvDelta;
  }

  // 3.6 累计收益、生存总利益（累计领取+现价）、保险总利益（累计领取+身故）
  const survival_total_series = new Array(years.length).fill(0);
  const insurance_total_series = new Array(years.length).fill(0);
  let runOut = 0;
  for (let i = 0; i < years.length; i++) {
    runOut += care_payouts[i] + annuity_payouts[i] + maturity_payouts[i];
    survival_total_series[i] = Math.round((runOut + cash_value_series[i]) * 100) / 100;
    insurance_total_series[i] = Math.round((runOut + pure_death_series[i]) * 100) / 100;
  }

  // 4. 关键里程碑提取
  let lastPayYear = null;
  let firstPayoutYear = null;
  let peakMaturityYear = null;
  let peakMaturityAmt = 0;
  const deathDropYears = [];

  for (let i = 0; i < years.length; i++) {
    const y = years[i];
    if (premiums[i] > 0) lastPayYear = y;
    const totPayOut = care_payouts[i] + annuity_payouts[i] + maturity_payouts[i];
    if (totPayOut > 0 && firstPayoutYear === null) firstPayoutYear = y;
    if (maturity_payouts[i] > peakMaturityAmt) {
      peakMaturityAmt = maturity_payouts[i];
      peakMaturityYear = y;
    }
    if (i > 0 && (pure_death_series[i] < pure_death_series[i - 1] || accident_death_series[i] < accident_death_series[i - 1])) {
      deathDropYears.push({
        year: y,
        policies: expiringByYear.get(y) || [],
        pureBefore: pure_death_series[i - 1],
        pureAfter: pure_death_series[i],
      });
    }
  }

  const totalFuturePremium = premiums.reduce((s, v) => s + v, 0);
  const totalFuturePayout = years.reduce((s, _, i) => s + care_payouts[i] + annuity_payouts[i] + maturity_payouts[i], 0);

  return {
    startYear,
    endYear,
    years,
    paid_base: Math.round(Math.max(0, Number(paidBase) || 0) * 100) / 100,
    premiums: premiums.map(v => Math.round(v * 100) / 100),
    premiumEstimatedFlags,
    care_payouts: care_payouts.map(v => Math.round(v * 100) / 100),
    annuity_payouts: annuity_payouts.map(v => Math.round(v * 100) / 100),
    maturity_payouts: maturity_payouts.map(v => Math.round(v * 100) / 100),
    cash_value_series: cash_value_series.map(v => Math.round(v * 100) / 100),
    survival_total_series,
    insurance_total_series,
    pure_death_series: pure_death_series.map(v => Math.round(v * 100) / 100),
    accident_death_series: accident_death_series.map(v => Math.round(v * 100) / 100),
    milestones: {
      lastPayYear,
      firstPayoutYear,
      peakMaturityYear,
      peakMaturityAmt: Math.round(peakMaturityAmt * 100) / 100,
      deathDropYears,
    },
    summary: {
      totalFuturePremium: Math.round(totalFuturePremium * 100) / 100,
      totalFuturePayout: Math.round(totalFuturePayout * 100) / 100,
      currentCashValue: Math.round((cash_value_series[0] || 0) * 100) / 100,
      finalSurvivalTotal: survival_total_series[survival_total_series.length - 1] || 0,
      finalInsuranceTotal: insurance_total_series[insurance_total_series.length - 1] || 0,
      currentPureDeath: pure_death_series[0] || 0,
      currentAccDeath: accident_death_series[0] || 0,
      peakPureDeath: Math.max(0, ...pure_death_series),
      peakAccDeath: Math.max(0, ...accident_death_series),
    },
  };
}

export const buildAnalysis = build;
export function build(raw) {
  const meta = raw?.meta || {};
  const overview = raw?.overview || {};
  const insured = raw?.insured_policies || [];
  const applicant = raw?.applicant_policies || [];
  const summary = raw?.coverage_summary || {};
  const details = raw?.policy_details || [];
  const monthly = raw?.monthly || [];
  const annual = raw?.annual || {};
  const detail_map = {};
  for (const d of details) {
    if (d?.保单号) {
      detail_map[d.保单号] = d;
    }
  }

  // ---------- 保单全集（被保人视图 + 详情补充 + 覆盖维度与节税标签） ----------
  const policies = [];
  for (const r of insured) {
    const det = detail_map[r.保单号 || ''] || {};
    const nameClean = String(r.保险条款名称 || r.条款名称 || '').replace(/[\u0000-\u001f]/g, '').trim();
    const pNoClean = String(r.保单号 || '').replace(/[\u0000-\u001f]/g, '').trim();
    const p = {
      ...r,
      保险条款名称: nameClean || r.保险条款名称,
      保单号: pNoClean || r.保单号,
      公司: cleanCompanyName(r.公司, nameClean, det.公司)
    };
    p['详情'] = det;
    p['可解读'] = Boolean(det.可解读 !== undefined ? det.可解读 : p.可解读);
    p['保障责任'] = det.保障责任 || [];
    p['年度保费'] = det.年度保费 || {};
    p['已交保费'] = (det.已交保费合计 !== undefined && det.已交保费合计 !== null)
      ? det.已交保费合计
      : (det.属性?.已交保费 ?? (r.累计交费 ? parse_amount(r.累计交费) : null));
    p['待交保费'] = det.待交保费合计 !== undefined ? det.待交保费合计 : null;
    p['现金价值'] = det.属性?.现金价值 || null;
    p['账户价值'] = det.属性?.账户价值 || null;
    p['累计红利'] = det.属性?.累计红利 || null;
    // 身故受益人：优先主险层；主险层缺失时，若同一保单的附加险有受益人，则继承之（同一保单口径保持一致）
    let 受益人 = det['身故受益人'] || det.属性?.['身故受益人'] || det.属性?.['受益人'] || p['身故受益人'] || '';
    if (!受益人) {
      const riderBen = (det.附加险 || []).map(x => x['身故受益人'] || x['受益人'] || '').find(Boolean);
      受益人 = riderBen || '';
    }
    p['身故受益人'] = 受益人;
    p['被保人'] = '本人';

    const coveredDims = new Set();
    const name = p.保险条款名称 || "";
    let cat = p.险种类别 || "";
    const isMedicalOnly = isMedicalOnlyPolicy(name, cat);
    const isPureAccMed = isPureAccidentMedical(name, cat);

    const hasManualPyramidCat = Boolean(p.pyramid_category && String(p.pyramid_category).trim());

    // 名字中有「意外伤害」或「意外」的保险，且未手动覆盖险种类别时，划归意外险
    if (!hasManualPyramidCat && (name.includes("意外伤害") || name.includes("意外") || cat.includes("意外伤害") || cat.includes("意外")) && (!cat || cat === '其他' || cat === '在案险种')) {
      cat = '意外伤害保险';
      p.险种类别 = '意外伤害保险';
    }

    // 名字中有「护理」或「岁岁享」的保险，且未手动覆盖险种类别时，划归护理保险
    if (!hasManualPyramidCat && (name.includes("护理") || name.includes("岁岁享") || cat.includes("护理")) && (!cat || cat === '其他' || cat === '在案险种')) {
      cat = '健康-护理保险';
      p.险种类别 = '健康-护理保险';
    }

    if ((cat.includes("意外") || name.includes("意外")) && !isPureAccMed) coveredDims.add("身故");
    if (cat.includes("寿") || name.includes("寿")) coveredDims.add("身故");
    if (!isMedicalOnly && (cat.includes("重疾") || cat.includes("疾病") || name.includes("重疾") || name.includes("疾病") || name.includes("康健") || name.includes("健康源"))) {
      coveredDims.add("疾病");
    }
    if (cat.includes("医疗") || name.includes("医疗") || name.includes("住院") || name.includes("津贴") || cat.includes("护理") || name.includes("护理") || name.includes("岁岁享") || isPureAccMed) coveredDims.add("医疗");
    if (cat.includes("年金") || cat.includes("养老") || name.includes("养老") || name.includes("年金")) coveredDims.add("生存金");
    if (cat.includes("护理") || name.includes("护理") || name.includes("岁岁享")) coveredDims.add("护理");

    (p.保障责任 || []).forEach(resp => {
      const respName = resp.责任 || resp.名称 || "";
      const d = dim_of_third(respName);
      if (!d) return;
      if (d === '疾病' && isMedicalOnly) return;
      coveredDims.add(d);
    });

    // 严格限定或遵循用户自定义税优标记
    let isTaxAdvantaged = false;
    if (p.is_tax_override && p.is_tax_advantaged !== undefined) {
      isTaxAdvantaged = !!p.is_tax_advantaged;
    } else if (p.is_tax_advantaged !== undefined) {
      isTaxAdvantaged = !!p.is_tax_advantaged;
    } else if (Array.isArray(p.custom_dims) && p.custom_dims.includes('节税')) {
      isTaxAdvantaged = true;
    } else if (Array.isArray(p.covered_dims) && p.covered_dims.includes('节税')) {
      isTaxAdvantaged = true;
    } else {
      // 精确产品名单（涵盖税优年金/个人养老金/税优健康险/税优护理险等）
      const taxProductNames = [
        '优享年年',
        '友邦优享年年',
        '利享年年',
        '友邦利享年年',
        '卓越优选',
        '友邦卓越优选',
        '久久年金',
        '友邦久久年金',
        '个人养老金',
        '岁岁享',
        '中荷互联网岁岁享2.0护理保险',
        '中荷互联网岁岁享',
        '中荷岁岁享',
        '岁岁享2.0护理保险',
        '岁岁享2.0',
      ];
      const inNameList = taxProductNames.some(n => name.includes(n));
      isTaxAdvantaged = inNameList || (
        name.includes("优享年年") ||
        name.includes("利享年年") ||
        name.includes("个人养老金") ||
        name.includes("岁岁享") ||
        name.includes("税优") ||
        name.includes("税延") ||
        name.includes("商业健康税优") ||
        cat.includes("税优") ||
        cat.includes("个人养老金") ||
        (name.includes("护理") && name.includes("税"))
      );
    }
    if (isTaxAdvantaged) {
      coveredDims.add("节税");
    } else {
      coveredDims.delete("节税");
    }
    p.is_tax_advantaged = isTaxAdvantaged;

    const normalizeDimList = (arr) => Array.from(new Set(
      (arr || []).map(d => (d === '意外' ? '身故' : d)).filter(d => DIM_ORDER.includes(d))
    ));
    if (Array.isArray(p.custom_dims)) {
      p.covered_dims = normalizeDimList(p.custom_dims);
      if (p.is_tax_override) {
        if (isTaxAdvantaged) {
          if (!p.covered_dims.includes('节税')) p.covered_dims.push('节税');
          if (!p.custom_dims.includes('节税')) p.custom_dims = [...p.custom_dims, '节税'];
          p.is_tax_advantaged = true;
        } else {
          p.covered_dims = p.covered_dims.filter(d => d !== '节税');
          p.custom_dims = p.custom_dims.filter(d => d !== '节税');
          p.is_tax_advantaged = false;
        }
      } else if (p.custom_dims.includes('节税') || isTaxAdvantaged) {
        if (!p.covered_dims.includes('节税')) p.covered_dims.push('节税');
        p.is_tax_advantaged = true;
        isTaxAdvantaged = true;
      }
    } else if (Array.isArray(p.covered_dims)) {
      p.covered_dims = normalizeDimList(p.covered_dims);
      if (p.is_tax_override) {
        if (isTaxAdvantaged) {
          if (!p.covered_dims.includes('节税')) p.covered_dims.push('节税');
        } else {
          p.covered_dims = p.covered_dims.filter(d => d !== '节税');
        }
        p.is_tax_advantaged = isTaxAdvantaged;
      } else if (isTaxAdvantaged && !p.covered_dims.includes('节税')) {
        p.covered_dims.push('节税');
      }
    } else {
      p.covered_dims = Array.from(coveredDims).filter(d => DIM_ORDER.includes(d));
    }

    policies.push(p);
  }

  // 详情里有但清单没有的（如中意综合/安康/意外）补充进来
  const seen = new Set(policies.map(p => p.保单号).filter(Boolean));
  for (const det of details) {
    if (det?.保单号 && !seen.has(det.保单号) && det.个人团体 === '团体') {
      const dName = String(det.条款名称 || '');
      let dCat = det.属性?.险种类别 || '';
      if (dName.includes("意外伤害") || dName.includes("意外") || dCat.includes("意外")) {
        dCat = '意外伤害保险';
      }
      policies.push({
        '保单号': det.保单号,
        '公司': cleanCompanyName(det.公司, det.条款名称),
        '保险条款名称': det.条款名称,
        '团个': '团体',
        '险种类别': dCat,
        '投保人': det.属性?.投保人 || '',
        '生效日期': det.属性?.生效日期 || '',
        '满期日期': det.属性?.满期日期 || '',
        '身故受益人': det['身故受益人'] || det.属性?.['身故受益人'] || det.属性?.['受益人'] || '',
        '可解读': false,
        '详情': det,
        '保障责任': [],
        '年度保费': {},
        '已交保费': null,
        '待交保费': null,
        '现金价值': null,
        '被保人': '本人',
        '主附险': det.主附险 || '',
      });
      seen.add(det.保单号);
    }
  }

  function sanitizePersonName(val, fallback = '') {
    if (!val) return fallback;
    let s = String(val).replace(/[\x00-\x1f]/g, '').trim();
    if (/[，,。；;！!？?\n\r]/.test(s)) return fallback;
    if (/(守护|屏障|身心健康|安宁|陪伴|不确定|美好生活|保险理念|品牌|全面保障|致力于|为您|打造|构筑|方案|报告|温馨提示|免责声明)/.test(s)) return fallback;
    if (s.length > 25) return fallback;
    return s || fallback;
  }

  // 区分主险与附加险，并将附加险准确归属关联到主险的附加位置
  let currentMainPolicy = null;
  for (let i = 0; i < policies.length; i++) {
    const p = policies[i];
    const name = String(p.保险条款名称 || p.条款名称 || '').trim();
    const explicitType = String(p.主附险 || '').trim();
    
    // 清洗投保人字段
    p.投保人 = sanitizePersonName(p.投保人);

    // 判定是否为附加险：显式标注为附加险，或条款名称以“附加”开头/包含“附加”
    const isRider = explicitType === '附加险' || 
                    (explicitType !== '主险' && (name.includes('附加') || name.startsWith('附加')));
    
    p.is_rider = isRider;
    p.is_main = !isRider;
    p.主附险 = isRider ? '附加险' : '主险';
    p.riders = p.riders || [];
    
    if (!isRider) {
      currentMainPolicy = p;
      p.parent_main_name = null;
      p.parent_main_no = null;
      p.has_riders = false;
      if (!p.公司) {
        p.公司 = cleanCompanyName(p.公司, name, p.详情?.公司);
      }
    } else {
      // 附加险：关联至当前主险
      if (currentMainPolicy) {
        p.parent_main_name = currentMainPolicy.保险条款名称 || currentMainPolicy.条款名称;
        p.parent_main_no = currentMainPolicy.保单号;
        if ((!p.公司 || isJunkCompanyName(p.公司)) && currentMainPolicy.公司) {
          p.公司 = currentMainPolicy.公司;
        }
        if (!p.保单号 && currentMainPolicy.保单号) {
          p.保单号 = currentMainPolicy.保单号;
        }
        if (!p.投保人 && currentMainPolicy.投保人) {
          p.投保人 = currentMainPolicy.投保人;
        }
        currentMainPolicy.riders.push({
          '保险条款名称': p.保险条款名称,
          '险种类别': p.险种类别,
          '生效日期': p.生效日期,
          '满期日期': p.满期日期,
          '保单号': p.保单号,
          'covered_dims': p.covered_dims,
          'is_tax_advantaged': p.is_tax_advantaged,
          '可解读': p.可解读,
        });
        currentMainPolicy.has_riders = true;
      }
    }
  }

  // 团体保单跨行继承保司名称（如合并单元格的雇主团单）
  let lastGroupCompany = '';
  let lastGroupEmployer = '';
  for (let i = 0; i < policies.length; i++) {
    const p = policies[i];
    if (p.团个 === '团体') {
      const employer = p.投保人 || '';
      if (p.公司) {
        lastGroupCompany = p.公司;
        lastGroupEmployer = employer;
      } else if (employer && employer === lastGroupEmployer && lastGroupCompany) {
        p.公司 = lastGroupCompany;
      } else if (!p.公司 && lastGroupCompany) {
        p.公司 = lastGroupCompany;
      }
    }
  }

  // 全面兜底保障：确保所有保单的保司名称真实且非空
  for (let i = 0; i < policies.length; i++) {
    const p = policies[i];
    if (!p.公司) {
      p.公司 = cleanCompanyName(p.公司, p.保险条款名称, p.详情?.公司, p.parent_main_name);
    }
  }

  const personal = policies.filter(p => p.团个 !== '团体');
  const group = policies.filter(p => p.团个 === '团体');

  // ---------- 投保人保单集合（客户作为投保人为他人/家属投保） ----------
  const applicant_policies = [];
  let currentApplicantMain = null;
  for (let i = 0; i < applicant.length; i++) {
    const r = applicant[i];
    const det = detail_map[r.保单号 || ''] || {};
    const name = stripControlChars(r.保险条款名称 || r.条款名称 || '').trim();
    const pNoRaw = stripControlChars(r.保单号 || '').trim();
    const explicitType = stripControlChars(r.主附险 || '').trim();
    const isRider = explicitType === '附加险' || (explicitType !== '主险' && (name.includes('附加') || name.startsWith('附加')));

    let rawComp = stripControlChars(r.公司 || '').trim();
    // 兼容历史已持久化 raw 数据：主险保司折行截断 + 后续附加险带残字时先拼接修复
    if (!isRider && rawComp) {
      for (let j = i + 1; j < applicant.length; j++) {
        const nextRow = applicant[j];
        const nextName = stripControlChars(nextRow.保险条款名称 || nextRow.条款名称 || '').trim();
        const nextExp = stripControlChars(nextRow.主附险 || '').trim();
        const nextIsRider = nextExp === '附加险' || (nextExp !== '主险' && (nextName.includes('附加') || nextName.startsWith('附加')));
        if (!nextIsRider) break;
        const nextNo = stripControlChars(nextRow.保单号 || '').trim();
        if (pNoRaw && nextNo && nextNo !== pNoRaw) break;
        const nextComp = stripControlChars(nextRow.公司 || '').trim();
        if (nextComp && isCompanyWrapSuffix(nextComp)) {
          rawComp = `${rawComp}${nextComp}`;
        }
      }
    }

    let comp = cleanCompanyName(rawComp, name, det.公司);
    if ((!comp || isJunkCompanyName(comp)) && isRider && currentApplicantMain) {
      comp = currentApplicantMain.公司;
    }
    if (!comp || isJunkCompanyName(comp)) {
      comp = '在案保司';
    }
    const pNo = pNoRaw || (isRider && currentApplicantMain?.保单号 ? currentApplicantMain.保单号 : '');
    
    // 身故受益人：主险层缺失时继承同一保单附加险受益人
    let appBen = det['身故受益人'] || det.属性?.['身故受益人'] || det.属性?.['受益人'] || r['身故受益人'] || '';
    if (!appBen) {
      const riderBen = (det.附加险 || []).map(x => x['身故受益人'] || x['受益人'] || '').find(Boolean);
      appBen = riderBen || '';
    }

    const p = {
      ...r,
      保险条款名称: name || r.保险条款名称,
      保单号: pNo || r.保单号,
      公司: comp,
      详情: det,
      可解读: Boolean(det.可解读 !== undefined ? det.可解读 : r.可解读),
      保障责任: det.保障责任 || [],
      年度保费: det.年度保费 || {},
      已交保费: (det.已交保费合计 !== undefined && det.已交保费合计 !== null)
        ? det.已交保费合计
        : (det.属性?.已交保费 ?? (r.累计交费 ? parse_amount(r.累计交费) : null)),
      待交保费: det.待交保费合计 !== undefined ? det.待交保费合计 : null,
      现金价值: det.属性?.现金价值 || null,
      身故受益人: appBen,
      投保人: sanitizePersonName(r.投保人 || meta['客户姓名'] || '本人'),
      被保人: sanitizePersonName(r.被保人 || '客户家属'),
      主附险: isRider ? '附加险' : '主险',
      is_rider: isRider,
      is_main: !isRider,
      客户角色: '投保人',
      role: 'applicant',
    };
    
    if (!isRider) {
      currentApplicantMain = p;
    }
    applicant_policies.push(p);
  }

  // ---------- 保障维度（被保人 = 报告客户本人） ----------
  const dims = {};
  for (const dim of DIM_ORDER) {
    dims[dim] = { amount: 0.0, text: '0', source: [], policies: [], group_policies: [] };
  }
  dims['身故'].pure_amount = 0.0;
  dims['身故'].pure_text = '0元';
  dims['身故'].accident_amount = 0.0;
  dims['身故'].accident_text = '0元';

  const upsertSourceItem = (dim, p, dutyName, amtVal, extra = null) => {
    const isRider = p.is_rider || p.主附险 === '附加险';
    if (isRider) return; // 保障额度内只记录主险，避免与附加险重复展示与计算
    const d = dims[dim];
    if (!d) return;
    const existing = d.source.find(s => s.保单号 === p.保单号 && s.名称 === p.保险条款名称);
    if (!existing) {
      d.source.push({
        '保单号': p.保单号,
        '公司': p.公司,
        '名称': p.保险条款名称,
        '责任': dutyName || '',
        '金额': amtVal !== undefined && amtVal !== null ? amtVal : '',
        'is_rider': false,
        ...(extra || {}),
      });
    } else {
      const prevAmt = parse_amount_range(existing.金额).max;
      const nextAmt = parse_amount_range(amtVal).max;
      if (nextAmt > prevAmt || (!existing.金额 && amtVal)) {
        existing.责任 = dutyName || existing.责任;
        existing.金额 = amtVal;
      }
      if (extra) Object.assign(existing, extra);
    }
  };

  const addPolicyCount = (dim, p) => {
    const d = dims[dim];
    if (!d) return;
    const isRider = p.is_rider || p.主附险 === '附加险';
    // 有效保单计数只算主险
    if (!isRider && p.保单号 && !d.policies.includes(p.保单号)) {
      d.policies.push(p.保单号);
    }
  };

  let policyDiseaseSum = 0;
  let policyPureDeathSum = 0;
  let policyAccDeathSum = 0;

  for (const p of personal) {
    const pName = p.保险条款名称 || '';
    const pCat = p.险种类别 || '';
    const isRider = p.is_rider || p.主附险 === '附加险';
    const isMedicalOnly = isMedicalOnlyPolicy(pName, pCat);
    const isPureAccMed = isPureAccidentMedical(pName, pCat);
    const customDims = Array.isArray(p.custom_dims) ? p.custom_dims : null;

    const getDimBenefitAmount = (dim) => {
      let maxAmt = 0;
      let rawAmt = '';
      if (p.保障责任 && p.保障责任.length > 0) {
        for (const item of p.保障责任) {
          if (dim_of_third(item.责任 || item.名称 || '') === dim) {
            const num = parse_amount_range(item.金额).max;
            if (num > maxAmt) {
              maxAmt = num;
              rawAmt = item.金额;
            }
          }
        }
      }
      return rawAmt || (maxAmt > 0 ? maxAmt : '');
    };

    // 1. 医疗与生存金责任（按条目标记最高保额，不锁死首条）
    if (p.保障责任 && p.保障责任.length > 0) {
      for (const item of p.保障责任) {
        const dim = dim_of_third(item.责任 || item.名称 || '');
        if (!dim || dim === '身故' || dim === '疾病' || !dims[dim]) continue;
        const amt = parse_amount_range(item.金额).max;
        dims[dim].amount = Math.max(dims[dim].amount, amt);
        addPolicyCount(dim, p);
        upsertSourceItem(dim, p, item.责任 || item.名称, item.金额);
      }
    }

    // 2. 疾病维度：严格按主重疾优先提取，且纯医疗险不自动归入疾病
    const hasDiseaseCat = !isMedicalOnly && (
      pName.includes('重疾') || pName.includes('疾病') || pCat.includes('疾病') || pName.includes('康健') || pName.includes('健康源') ||
      (p.covered_dims && p.covered_dims.includes('疾病'))
    );
    const hasDiseaseManual = customDims && customDims.includes('疾病');
    if (hasDiseaseCat || hasDiseaseManual) {
      const disInfo = getDiseaseBenefitForPolicy(p);
      addPolicyCount('疾病', p);
      if (!isRider && disInfo.amount > 0) {
        policyDiseaseSum += disInfo.amount;
        dims['疾病'].amount = Math.max(dims['疾病'].amount, disInfo.amount);
      }
      upsertSourceItem('疾病', p, disInfo.dutyName, disInfo.rawAmt);
    }

    // 3. 身故维度：合并纯身故（寿险/带身故主险）与意外身故（意外险，排除纯意外医疗）
    const hasDeathDuty = (p.保障责任 || []).some(item => classifyDeathDuty(item.责任 || item.名称 || '') !== null);
    const hasDeathCat = pName.includes('寿') || pCat.includes('寿') || pCat.includes('两全') ||
      ((pName.includes('意外') || pCat.includes('意外')) && !isPureAccMed) ||
      (p.covered_dims && p.covered_dims.includes('身故'));
    if (hasDeathDuty || hasDeathCat) {
      const deathInfo = getDeathBenefitsForPolicy(p);
      addPolicyCount('身故', p);
      if (!isRider) {
        policyPureDeathSum += deathInfo.pureAmount;
        policyAccDeathSum += deathInfo.accidentAmount;
        dims['身故'].pure_amount = Math.max(dims['身故'].pure_amount, deathInfo.pureAmount);
        dims['身故'].accident_amount = Math.max(dims['身故'].accident_amount, deathInfo.accidentAmount);
        dims['身故'].amount = Math.max(dims['身故'].amount, deathInfo.pureAmount);
      }
      upsertSourceItem('身故', p, deathInfo.dutyName, deathInfo.rawDisplay, {
        纯身故金额: deathInfo.pureAmount,
        意外身故金额: deathInfo.accidentAmount,
        death_type: deathInfo.deathType,
      });
    }

    // 4. 医疗与生存金保底归属
    if (pName.includes('医疗') || pCat.includes('医疗') || pName.includes('住院') || isPureAccMed || (p.covered_dims && p.covered_dims.includes('医疗'))) {
      addPolicyCount('医疗', p);
      upsertSourceItem('医疗', p, '住院医疗费用补偿', getDimBenefitAmount('医疗') || '');
    }
    if (pName.includes('养老') || pName.includes('年金') || pCat.includes('年金') || (p.covered_dims && p.covered_dims.includes('生存金'))) {
      addPolicyCount('生存金', p);
      upsertSourceItem('生存金', p, '养老年金/生存金储备', getDimBenefitAmount('生存金') || '');
    }
  }

  // 团体保单按险种类别映射
  for (const p of group) {
    const pName = p.保险条款名称 || '';
    const pCat = p.险种类别 || '';
    let dim = GROUP_CATS[pCat];
    if (!dim) {
      if (isPureAccidentMedical(pName, pCat)) dim = '医疗';
      else if (pName.includes('意外') || pCat.includes('意外')) dim = '身故';
      else if (pName.includes('医疗') || pCat.includes('医疗')) dim = '医疗';
      else if (pName.includes('疾病') || pName.includes('重疾') || pCat.includes('疾病')) dim = '疾病';
      else if (pName.includes('寿') || pCat.includes('寿')) dim = '身故';
      else if (pName.includes('年金') || pName.includes('养老')) dim = '生存金';
    } else if (dim === '身故' && isPureAccidentMedical(pName, pCat)) {
      dim = '医疗';
    }
    if (dim && dims[dim]) {
      const d = dims[dim];
      const isRider = p.is_rider || p.主附险 === '附加险';
      if (!isRider && !d.group_policies.some(gp => gp.保单号 === p.保单号 && gp.名称 === p.保险条款名称)) {
        d.group_policies.push({
          '保单号': p.保单号,
          '公司': p.公司,
          '名称': p.保险条款名称,
        });
      }
    }
  }

  // 计算节税额度（按实际年缴保费 = 已交保费 ÷ 已缴年限估算，上限参照政策：个人养老金 12,000 + 税优健康险 2,400）
  let taxDeductAmount = 0;
  const taxPolicies = [];
  const taxGroupPolicies = [];
  const currentYear = new Date().getFullYear();

  /**
   * 推算年缴保费：优先从年度保费 map 中取当年或最近年份数据，
   * 回退到：已交保费 / max(已缴年数, 1)
   */
  const inferAnnualPremium = (p) => {
    // 1. 优先从 年度保费 map 取第一个大于 0 的年份（跳过 0 元年份）
    const feeMap = p.年度保费 || p.详情?.年度保费 || {};
    const positiveFees = Object.entries(feeMap)
      .map(([y, v]) => ({ year: Number(y), fee: parseFloat(v) || 0 }))
      .filter(x => !isNaN(x.year) && x.fee > 0)
      .sort((a, b) => a.year - b.year); // 取最早有费用的年份作为标准年缴额

    if (positiveFees.length > 0) {
      return positiveFees[0].fee;
    }

    // 2. 回退：已交保费 ÷ 已缴年数
    const paid = parse_amount(p.已交保费 || p.累计交费 || p.详情?.已交保费合计 || 0);
    if (paid <= 0) return 0;

    const startDateStr = p.生效日期 || '';
    let startYear = 0;
    const mYear = startDateStr.match(/(\d{4})/);
    if (mYear) startYear = parseInt(mYear[1]);

    let yearsPaid = startYear > 1990 ? Math.max(currentYear - startYear, 1) : 1;
    yearsPaid = Math.min(yearsPaid, 30);

    return Math.round(paid / yearsPaid);
  };

  for (const p of policies) {
    if (p.is_tax_override && !p.is_tax_advantaged) continue;
    const isTax = p.is_tax_advantaged || (p.covered_dims || []).includes('节税') || (p.custom_dims || []).includes('节税');
    if (!isTax) continue;

    let annualPremium = inferAnnualPremium(p);
    // 若未推导出年度保费，按税优政策限额合理估算（养老金 12,000，健康险 2,400）
    if (annualPremium <= 0) {
      const pName = String(p.保险条款名称 || '');
      if (pName.includes('养老') || pName.includes('年金')) {
        annualPremium = 12000;
      } else {
        annualPremium = 2400;
      }
    }
    taxDeductAmount += annualPremium;

    if (p.团个 === '团体') {
      taxGroupPolicies.push({ ...p, _annual_premium: annualPremium });
    } else {
      taxPolicies.push({ ...p, _annual_premium: annualPremium });
    }
  }

  if (dims['节税']) {
    dims['节税'].amount = taxDeductAmount;
    dims['节税'].policies = taxPolicies.map(p => p.保单号);
    dims['节税'].group_policies = taxGroupPolicies.map(p => ({
      保单号: p.保单号,
      公司: p.公司,
      名称: p.保险条款名称,
    }));
    // 同步填充 source 明细（用于节税卡片内的产品列表展示）
    dims['节税'].source = taxPolicies.map(p => {
      const annualPremium = p._annual_premium || 0;
      let amtDisplay = '—';
      if (annualPremium > 0) {
        if (annualPremium >= 10000) {
          const w = annualPremium / 10000;
          amtDisplay = `${w % 1 === 0 ? w : w.toFixed(2).replace(/\.?0+$/, '')}万元`;
        } else {
          amtDisplay = `${annualPremium.toLocaleString()}元`;
        }
      }
      return {
        '保单号': p.保单号,
        '公司': p.公司,
        '名称': p.保险条款名称 || '',
        '责任': '年缴保费',
        '金额': amtDisplay,
        'is_rider': false,
      };
    });
  }

  // 用汇总的一级金额 / 二级明细 / 精读明细综合确定各维度最终额度
  const coverageDetail = raw?.coverage_detail || {};
  const summary_text = {};
  for (const [name, g] of Object.entries(summary || {})) {
    if (g && g.金额 !== undefined && g.金额 !== null && String(g.金额).trim() !== '' && String(g.金额).trim() !== '-') {
      summary_text[name] = g.金额;
    }
  }

  const pickLevel2OrDetail = (dimKey, matcher, excludeMatcher = null) => {
    const lv2 = summary?.[dimKey]?.['二级'] || {};
    for (const [k, val] of Object.entries(lv2)) {
      if (!matcher.test(k)) continue;
      if (excludeMatcher && excludeMatcher.test(k)) continue;
      const r = parse_amount_range(val);
      if (r.max > 0) return val;
    }
    const det = coverageDetail?.[dimKey] || {};
    for (const [k, obj] of Object.entries(det)) {
      if (!matcher.test(k)) continue;
      if (excludeMatcher && excludeMatcher.test(k)) continue;
      const val = obj && typeof obj === 'object' ? obj['金额'] : obj;
      const r = parse_amount_range(val);
      if (r.max > 0) return val;
    }
    return null;
  };

  // 疾病维度：优先二级/精读主重疾，其次特定/肿瘤，其次一级区间上限，再回退个人主险叠加之和
  const diseaseMainLv2 = pickLevel2OrDetail(
    '疾病责任',
    /(重大疾病|重度疾病|重症疾病|重疾)/,
    /(医疗|豁免|津贴|轻症|轻度|中症|中度|第一类|特定|额外)/
  );
  const diseaseSecLv2 = diseaseMainLv2 ? null : pickLevel2OrDetail(
    '疾病责任',
    /(特定疾病|恶性肿瘤|癌症|中症|轻症|疾病)/,
    /(医疗|豁免|津贴)/
  );
  const diseaseSumVal = parse_amount_range(summary_text['疾病责任']).max > 0 ? summary_text['疾病责任'] : null;
  const diseaseFinalRaw = diseaseMainLv2
    ?? diseaseSecLv2
    ?? diseaseSumVal
    ?? (policyDiseaseSum > 0 ? policyDiseaseSum : (dims['疾病'].amount > 0 ? dims['疾病'].amount : (dims['疾病'].policies.length > 0 ? '已覆盖' : 0)));

  // 身故维度：分别提取「纯身故」与「意外身故」
  let pureDeathRaw = pickLevel2OrDetail(
    '身故责任',
    /(疾病身故|一般身故|非意外身故|普通身故|自然身故|^身故(?:责任|保险金)?$)/,
    /(意外|交通|航空|驾乘|水陆|特定|豁免)/
  );
  let accDeathRaw = pickLevel2OrDetail(
    '身故责任',
    /(身故-意外身故|一般意外身故|意外伤害身故|^意外身故$)/,
    /(豁免|医疗)/
  ) || pickLevel2OrDetail('身故责任', /意外身故/, /(豁免|医疗)/);

  const deathSummaryVal = summary_text['身故责任'];
  const deathSummaryRange = parse_amount_range(deathSummaryVal);
  if (pureDeathRaw === null && accDeathRaw === null && deathSummaryVal !== undefined && deathSummaryRange.max > 0) {
    if (deathSummaryRange.isRange) {
      pureDeathRaw = deathSummaryRange.min;
      accDeathRaw = deathSummaryRange.max;
    } else if (policyPureDeathSum === 0 && policyAccDeathSum > 0) {
      pureDeathRaw = 0;
      accDeathRaw = deathSummaryRange.max;
    } else {
      pureDeathRaw = deathSummaryRange.max;
      accDeathRaw = Math.max(deathSummaryRange.max, policyAccDeathSum);
    }
  }
  if (pureDeathRaw === null) {
    pureDeathRaw = policyPureDeathSum > 0 ? policyPureDeathSum : (dims['身故'].pure_amount > 0 ? dims['身故'].pure_amount : 0);
  }
  const pureAmtNum = parse_amount_range(pureDeathRaw).max;
  if (accDeathRaw === null) {
    const accCandidate = Math.max(pureAmtNum, policyAccDeathSum, dims['身故'].accident_amount || 0);
    accDeathRaw = accCandidate > 0 ? accCandidate : 0;
  } else {
    const accNum = parse_amount_range(accDeathRaw).max;
    if (pureAmtNum > accNum) accDeathRaw = pureAmtNum;
  }

  const medSumValid = parse_amount_range(summary_text['医疗责任']).max > 0 ? summary_text['医疗责任'] : undefined;
  const surSumValid = parse_amount_range(summary_text['生存金责任']).max > 0 ? summary_text['生存金责任'] : undefined;

  const dim_text = {
    '身故': pureDeathRaw,
    '疾病': diseaseFinalRaw,
    '医疗': medSumValid !== undefined ? medSumValid : (dims['医疗'].amount > 0 ? dims['医疗'].amount : (dims['医疗'].policies.length > 0 ? '已覆盖' : 0)),
    '生存金': surSumValid !== undefined ? surSumValid : (dims['生存金'].amount > 0 ? dims['生存金'].amount : (dims['生存金'].policies.length > 0 ? '已覆盖' : 0)),
    '节税': taxDeductAmount,
  };

  const status = {};
  for (const [dim, d] of Object.entries(dims)) {
    if (dim in dim_text) {
      d.text = fmt_amount(dim_text[dim]);
      const rawVal = dim_text[dim];
      if (typeof rawVal === 'number') {
        d.amount = rawVal;
      } else if (typeof rawVal === 'string') {
        const rng = parse_amount_range(rawVal);
        if (rng.max > 0) d.amount = rng.max;
      }
    } else {
      d.text = fmt_amount(d.amount);
    }

    if (dim === '身故') {
      d.pure_amount = parse_amount_range(pureDeathRaw).max;
      d.pure_text = d.pure_amount > 0 ? fmt_amount(pureDeathRaw) : (d.policies.length > 0 && parse_amount_range(accDeathRaw).max === 0 ? '已覆盖' : '0元');
      d.accident_amount = Math.max(d.pure_amount, parse_amount_range(accDeathRaw).max);
      d.accident_text = d.accident_amount > 0 ? fmt_amount(d.accident_amount) : '0元';
      d.amount = d.pure_amount;
      d.text = d.pure_text;

      if (d.pure_amount >= 1000000) {
        d.covered = true;
        d.group_only = false;
        d.gap = false;
        d.status = '已覆盖';
      } else if (d.pure_amount > 0 || d.accident_amount > 0 || d.policies.length > 0) {
        d.covered = false;
        d.group_only = false;
        d.gap = false;
        d.status = '可补充';
      } else if (d.group_policies.length > 0) {
        d.covered = false;
        d.group_only = true;
        d.gap = false;
        d.status = '仅团体';
      } else {
        d.covered = false;
        d.group_only = false;
        d.gap = true;
        d.status = '缺失';
      }
    } else if (dim === '疾病') {
      // 疾病保额低于 30w (300,000 元) 显示黄色「可补充」，并准确区分个人不足 vs 仅团体
      if (d.amount >= 300000) {
        d.covered = true;
        d.group_only = false;
        d.insufficient = false;
        d.gap = false;
        d.status = '已覆盖';
      } else if (d.amount > 0 || d.policies.length > 0 || d.group_policies.length > 0) {
        d.covered = false;
        d.group_only = d.policies.length === 0 && d.group_policies.length > 0;
        d.insufficient = d.policies.length > 0 || d.amount > 0;
        d.gap = false;
        d.status = d.group_only ? '仅团体' : '可补充';
      } else {
        d.covered = false;
        d.group_only = false;
        d.insufficient = false;
        d.gap = true;
        d.status = '缺失';
      }
    } else if (dim === '医疗') {
      // 医疗小于 100w (1,000,000 元) 显示黄色「可补充」，并准确区分个人不足 vs 仅团体
      if (d.amount >= 1000000) {
        d.covered = true;
        d.group_only = false;
        d.insufficient = false;
        d.gap = false;
        d.status = '已覆盖';
      } else if (d.amount > 0 || d.policies.length > 0 || d.group_policies.length > 0) {
        d.covered = false;
        d.group_only = d.policies.length === 0 && d.group_policies.length > 0;
        d.insufficient = d.policies.length > 0 || d.amount > 0;
        d.gap = false;
        d.status = d.group_only ? '仅团体' : '可补充';
      } else {
        d.covered = false;
        d.group_only = false;
        d.insufficient = false;
        d.gap = true;
        d.status = '缺失';
      }
    } else if (dim === '节税') {
      // 节税额度满 14,400 元显示绿色（已达标/已覆盖）；未满 14,400 显示黄色（未满额/可补充）；0 则缺失（红色）
      const hasPersonal = (d.policies || []).length > 0;
      const hasGroup = (d.group_policies || []).length > 0;
      if (d.amount >= 14400) {
        d.covered = true;
        d.group_only = false;
        d.insufficient = false;
        d.gap = false;
        d.status = '已覆盖';
      } else if (d.amount > 0 || hasPersonal || hasGroup) {
        d.covered = false;
        d.group_only = !hasPersonal && hasGroup;
        d.insufficient = hasPersonal || d.amount > 0;
        d.gap = false;
        d.status = d.group_only ? '仅团体' : '可补充';
      } else {
        d.covered = false;
        d.group_only = false;
        d.insufficient = false;
        d.gap = true;
        d.status = '缺失';
      }
    } else {
      d.covered = d.amount > 0 || d.policies.length > 0;
      d.group_only = d.group_policies.length > 0 && d.policies.length === 0;
      d.gap = !d.covered && !d.group_only;
      d.status = d.covered ? '已覆盖' : (d.group_only ? '仅团体' : '缺失');
    }
    status[dim] = d.status;
  }

  // ---------- 保费与价值（仅统计主险，避免附加险重复累计） ----------
  const paid_total = personal.filter(p => !p.is_rider && p.主附险 !== '附加险').reduce((acc, p) => acc + parse_amount(p.已交保费), 0);
  const due_total = personal.filter(p => !p.is_rider && p.主附险 !== '附加险').reduce((acc, p) => acc + parse_amount(p.待交保费), 0);
  const cv_total = personal.filter(p => !p.is_rider && p.主附险 !== '附加险').reduce((acc, p) => acc + parse_amount(p.现金价值), 0);

  const personal_rows = [];
  for (const p of personal) {
    personal_rows.push({
      '保单号': p.保单号,
      '公司': p.公司,
      '名称': p.保险条款名称,
      '类别': p.险种类别,
      '生效日期': p.生效日期,
      '满期日期': p.满期日期,
      '已交保费': p.已交保费,
      '待交保费': p.待交保费,
      '现金价值': p.现金价值,
      '账户价值': p.账户价值,
      '累计红利': p.累计红利,
      '可解读': p.可解读,
      '年度保费': p.年度保费,
      '保障责任数': (p.保障责任 || []).length,
    });
  }

  // 未来领取（生存金/年金）
  const sur = summary['生存金责任'] || {};
  const payout = {
    '生存金责任金额': sur.金额 || '0.00',
    '满期保险金': sur.二级?.['满期保险金'] || '0.00',
    '年金': sur.二级?.['年金'] || '0.00',
    '关爱金': sur.二级?.['关爱金/特别保险金'] || '0.00',
    'note': '',
  };

  const gaps = Object.keys(dims).filter(d => dims[d].gap);

  const model = {
    meta,
    is_family: !!raw?.is_family,
    family_members: raw?.family_members || [],
    health_score: null,
    insights: [],
    evaluation_summary: null,
    overview: {
      '有效保单件数': overview['有效保单件数'],
      '仅作为投保人': overview['仅作为投保人'],
      '仅作为被保人': overview['仅作为被保人'],
      '作为投保人和被保人': overview['作为投保人和被保人'],
      '累计已交保费万元': overview['累计已交保费万元'],
      '现金价值万元': overview['现金价值万元'],
      '累计红利万元': overview['累计红利万元'],
      '账户价值万元': overview['账户价值万元'],
    },
    person: {
      name: meta['客户姓名'] || '本人',
      insured_policies: policies,
      personal,
      group,
      applicant: applicant_policies,
      dimensions: dims,
      status,
    },
    coverage_summary: summary,
    coverage_detail: (() => {
      const cd = raw?.coverage_detail || {};
      // 将完整解析的“未来年金明细 / 未来关爱金/特别保险金明细 / 未来满期保险金明细”并入生存金责任明细
      const surv = cd['生存金责任'] || {};
      const fd = raw?.future_detail || {};
      if (fd['未来年金明细']) surv['未来年金明细'] = fd['未来年金明细'];
      if (fd['未来关爱金/特别保险金明细']) surv['未来关爱金/特别保险金明细'] = fd['未来关爱金/特别保险金明细'];
      if (fd['未来满期保险金明细']) surv['未来满期保险金明细'] = fd['未来满期保险金明细'];
      if (Object.keys(fd).length || Object.keys(surv).length) {
        cd['生存金责任'] = attributeSurvivalPayoutProducts(surv, policies);
      }
      return cd;
    })(),
    financials: {
      '已交保费合计': paid_total,
      '待交保费合计': due_total,
      '现金价值合计': cv_total,
      '个人保单': personal_rows,
      annual: (() => {
        const annualDetails = {};
        for (const y of (annual.years || [])) {
          annualDetails[String(y)] = [];
        }
        for (const p of policies) {
          const isRider = !!(p.is_rider || p.主附险 === '附加险' || String(p.保险条款名称 || '').startsWith('附加'));
          if (isRider) continue; // 年度缴费计划详情不展示附加险
          const pFeeMap = p.年度保费 || p.详情?.年度保费 || {};
          for (const [y, amt] of Object.entries(pFeeMap)) {
            const numAmt = parseFloat(amt) || 0;
            if (numAmt > 0) {
              if (!annualDetails[String(y)]) annualDetails[String(y)] = [];
              annualDetails[String(y)].push({
                保单号: p.保单号,
                保险公司: p.公司,
                保险条款名称: p.保险条款名称,
                is_rider: false,
                保费金额: numAmt,
                被保人: p.被保人 || '本人',
              });
            }
          }
        }
        return {
          ...annual,
          details: annualDetails,
        };
      })(),
      monthly: (() => {
        const policyNameMap = {};
        for (const p of [...insured, ...applicant, ...details]) {
          if (p.保单号 && (p.保险条款名称 || p.条款名称)) {
            policyNameMap[p.保单号] = p.保险条款名称 || p.条款名称;
            const cleanNo = String(p.保单号).replace(/\*/g, '');
            if (cleanNo) policyNameMap[cleanNo] = p.保险条款名称 || p.条款名称;
          }
        }
        return (monthly || []).map(mm => {
          const newMm = { ...mm };
          if (Array.isArray(mm.明细)) {
            newMm.明细 = mm.明细.map(d => {
              const cleanNo = String(d.保单号 || '').replace(/\*/g, '');
              let termName = d.保险条款名称 || policyNameMap[d.保单号] || (cleanNo ? policyNameMap[cleanNo] : '') || '';
              return {
                ...d,
                保险条款名称: termName || d.保单号 || '',
              };
            });
          }
          return newMm;
        });
      })(),
      payout,
    },
    applicant_view: {
      policies: applicant_policies,
      family_list: raw?.family_list || {},
    },
    gaps,
    config_completeness: computeConfigCompleteness(dims, personal, null, {
      survivalDetail: raw?.future_detail || raw?.coverage_detail?.['生存金责任'] || {},
      cvTotal: cv_total,
    }),
    lifecycle_timeline: buildLifecycleTimeline({
      personal,
      dims,
      annual,
      survivalDetail: raw?.future_detail || raw?.coverage_detail?.['生存金责任'] || {},
      cvTotal: Math.max(cv_total, (parseFloat(overview['现金价值万元']) || 0) * 10000),
      paidBase: Math.max(paid_total, (parseFloat(overview['累计已交保费万元']) || 0) * 10000),
    }),
    source_file: raw?.source_file,
    members_models: (raw?.is_family && raw?.raw_reports?.length > 1)
      ? raw.raw_reports.map(subRaw => build(subRaw))
      : null,
  };

  const evalRes = evaluatePolicyPortfolio(model);
  model.health_score = evalRes.health_score;
  model.insights = evalRes.insights;
  model.evaluation_summary = evalRes.evaluation_summary;
  return model;
}

// =========================================================================
// 保险配置合理性评估标准与五大类调整建议引擎
// =========================================================================

const DEFAULT_EVAL_BENCHMARKS = {
  disease_wan: 30,
  medical_wan: 100,
  death_wan: 100,
  accident_wan: 200,
  tax_yuan: 14400,
};

const ROLE_LABELS = {
  breadwinner: '经济支柱',
  spouse: '配偶',
  child: '未成年子女',
  elder: '父母长辈',
};

const ACTION_LABELS = {
  trim_duplicate: '退保/精简',
  fix_beneficiary: '修改受益人',
  add_missing_type: '缺失险种',
  boost_coverage: '补充保额',
  fill_family_gap: '全家填充',
  sequence_cashflow: '顺序与现金流',
};

function inferMemberRole(memberName, profile = {}) {
  const rolesMap = profile?.member_roles || {};
  if (memberName && rolesMap[memberName]) return rolesMap[memberName];
  if (profile?.client_age !== null && profile?.client_age !== undefined && profile?.client_age !== '') {
    const age = Number(profile.client_age);
    if (!isNaN(age)) {
      if (age < 18) return 'child';
      if (age >= 55) return 'elder';
    }
  }
  return 'breadwinner';
}

function resolveEffectiveTargets(benchmarks = {}, profile = {}, role = 'breadwinner') {
  const bm = {
    disease_wan: Number(benchmarks.disease_wan) > 0 ? Number(benchmarks.disease_wan) : DEFAULT_EVAL_BENCHMARKS.disease_wan,
    medical_wan: Number(benchmarks.medical_wan) > 0 ? Number(benchmarks.medical_wan) : DEFAULT_EVAL_BENCHMARKS.medical_wan,
    death_wan: Number(benchmarks.death_wan) > 0 ? Number(benchmarks.death_wan) : DEFAULT_EVAL_BENCHMARKS.death_wan,
    accident_wan: Number(benchmarks.accident_wan) > 0 ? Number(benchmarks.accident_wan) : DEFAULT_EVAL_BENCHMARKS.accident_wan,
    tax_yuan: Number(benchmarks.tax_yuan) > 0 ? Number(benchmarks.tax_yuan) : DEFAULT_EVAL_BENCHMARKS.tax_yuan,
  };
  const incomeWan = Number(profile?.annual_income_wan) > 0 ? Number(profile.annual_income_wan) : 0;
  const debtWan = Number(profile?.debt_wan) > 0 ? Number(profile.debt_wan) : 0;

  const medicalBase = bm.medical_wan * 10000;
  const medicalExcellent = Math.max(2000000, medicalBase * 2);

  let diseaseRequired = role !== 'elder';
  let diseaseBase = bm.disease_wan * 10000;
  if (role === 'breadwinner' && incomeWan > 0) {
    diseaseBase = Math.max(diseaseBase, Math.round(incomeWan * 3) * 10000);
  } else if (role === 'spouse' && incomeWan > 0) {
    diseaseBase = Math.max(diseaseBase, Math.round(incomeWan * 2) * 10000);
  }
  const diseaseExcellent = Math.max(500000, Math.round(diseaseBase * 1.5));

  const deathRequired = role !== 'child' && role !== 'elder';
  let deathBase = bm.death_wan * 10000;
  if (role === 'spouse') {
    deathBase = Math.max(500000, Math.round(deathBase * 0.5));
  } else if (role === 'breadwinner' && (debtWan > 0 || incomeWan > 0)) {
    deathBase = Math.max(deathBase, Math.round(debtWan + incomeWan * 5) * 10000);
  }
  const deathExcellent = Math.max(1000000, deathBase);

  const accidentBase = (role === 'child' || role === 'elder')
    ? Math.min(bm.accident_wan * 10000, 200000)
    : bm.accident_wan * 10000;
  const accidentExcellent = (role === 'child' || role === 'elder')
    ? 500000
    : Math.max(1000000, accidentBase * 2);

  const taxRequired = role !== 'child' && role !== 'elder';
  const taxBase = bm.tax_yuan;

  return {
    role,
    role_label: ROLE_LABELS[role] || '经济支柱',
    income_wan: incomeWan,
    debt_wan: debtWan,
    medical: { required: true, base: medicalBase, excellent: medicalExcellent },
    disease: { required: diseaseRequired, base: diseaseBase, excellent: diseaseExcellent },
    death: { required: deathRequired, base: deathBase, excellent: deathExcellent },
    accident: { required: true, base: accidentBase, excellent: accidentExcellent },
    tax: { required: taxRequired, base: taxBase },
  };
}

function estimatePolicyAnnualPremium(p) {
  if (!p) return 0;
  const feeMap = p.年度保费 || p.详情?.年度保费 || {};
  const positiveFees = Object.entries(feeMap)
    .map(([y, v]) => ({ year: Number(y), fee: parseFloat(v) || 0 }))
    .filter(x => !isNaN(x.year) && x.fee > 0)
    .sort((a, b) => a.year - b.year);
  if (positiveFees.length > 0) return positiveFees[0].fee;

  const paid = parse_amount(p.已交保费 ?? p.累计交费 ?? p.详情?.已交保费合计 ?? 0);
  if (paid <= 0) return 0;
  const mStart = String(p.生效日期 || '').match(/(\d{4})/);
  const startYear = mStart ? parseInt(mStart[1], 10) : 0;
  const curYear = new Date().getFullYear();
  const yearsPaid = startYear > 1990 ? Math.min(30, Math.max(1, curYear - startYear)) : 1;
  return Math.round(paid / yearsPaid);
}

function isShortTermConsumptionPolicy(p) {
  const name = String(p.保险条款名称 || p.条款名称 || '');
  const cat = String(p.险种类别 || '');
  const startM = String(p.生效日期 || '').match(/(\d{4})/);
  const endM = String(p.满期日期 || '').match(/(\d{4})/);
  if (startM && endM) {
    const diff = parseInt(endM[1], 10) - parseInt(startM[1], 10);
    if (diff <= 1) return true;
  }
  const cv = parse_amount(p.现金价值 ?? p.详情?.属性?.现金价值 ?? 0);
  if (cv <= 0 && !String(p.满期日期 || '').includes('终身')) {
    if (/(医疗|意外|e生保|好医保|尊享e生|蓝医保|医享无忧|长相安|金医保|交通|航空)/.test(name + cat)) {
      return true;
    }
  }
  return false;
}

function assessSurrenderSafety(p) {
  const annualFee = estimatePolicyAnnualPremium(p);
  const paid = parse_amount(p.已交保费 ?? p.累计交费 ?? p.详情?.已交保费合计 ?? 0);
  const cv = parse_amount(p.现金价值 ?? p.详情?.属性?.现金价值 ?? 0);
  if (isShortTermConsumptionPolicy(p)) {
    return {
      disposition: 'stop_renewal',
      label: '到期停止续保（零损失）',
      estimated_loss: 0,
      annual_saving: annualFee,
      cv_ratio: null,
    };
  }
  if (paid > 0 && p.现金价值 !== null && p.现金价值 !== undefined && p.现金价值 !== '') {
    const cvRatio = cv / paid;
    const loss = Math.max(0, Math.round(paid - cv));
    let inHesitation = false;
    const startStr = String(p.生效日期 || '').trim();
    if (/^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}$/.test(startStr)) {
      const startTs = new Date(startStr.replace(/[.]/g, '-')).getTime();
      if (!isNaN(startTs) && (Date.now() - startTs) <= 15 * 86400 * 1000) {
        inHesitation = true;
      }
    }
    if (inHesitation || cvRatio >= 0.85) {
      return {
        disposition: 'low_loss_surrender',
        label: inHesitation ? '犹豫期内退保（几乎零损）' : `低损退保评估（现价率 ${(cvRatio * 100).toFixed(0)}%）`,
        estimated_loss: loss,
        annual_saving: annualFee,
        cv_ratio: cvRatio,
      };
    }
    return {
      disposition: 'keep_or_reduced_paidup',
      label: `慎退·现价率 ${(cvRatio * 100).toFixed(0)}%（减额交清/保留）`,
      estimated_loss: loss,
      annual_saving: annualFee,
      cv_ratio: cvRatio,
    };
  }
  return {
    disposition: 'verify_cv_first',
    label: '先核查现金价值再定去留',
    estimated_loss: null,
    annual_saving: annualFee,
    cv_ratio: null,
  };
}

function classifyMedicalLayer(p) {
  const name = String(p.保险条款名称 || p.条款名称 || '');
  const cat = String(p.险种类别 || '');
  const combined = `${name} ${cat}`;
  if (/(特需|国际部|高端|中端|私立|昂贵|全球)/.test(combined)) return 'highend_special';
  if (/(防癌|门急诊|门诊|津贴|补贴|护理|税优|岁岁享|齿科|眼科|意外伤害医疗|意外医疗)/.test(combined)) return 'specialty';

  let maxMedAmt = 0;
  for (const item of (p.保障责任 || [])) {
    if (dim_of_third(item.责任 || item.名称 || '') === '医疗') {
      maxMedAmt = Math.max(maxMedAmt, parse_amount_range(item.金额).max);
    }
  }
  if (maxMedAmt >= 1000000 || /(百万|e生保|好医保|尊享e生|蓝医保|医享无忧|长相安|金医保)/.test(name)) {
    return 'million_base';
  }
  return 'small_inpatient';
}

function detectDuplicatePolicies(model) {
  const groups = [];
  const memberBuckets = (Array.isArray(model?.members_models) && model.members_models.length > 1)
    ? model.members_models.map(mm => ({
        memberName: mm.person?.name || mm.meta?.['客户姓名'] || '成员',
        policies: (mm.person?.personal || []).filter(p => !p.is_rider && p.主附险 !== '附加险'),
      }))
    : [{
        memberName: model?.person?.name || model?.meta?.['客户姓名'] || '本人',
        policies: (model?.person?.personal || []).filter(p => !p.is_rider && p.主附险 !== '附加险'),
      }];

  const mapPolicyRecord = (p, memberName) => {
    const safety = assessSurrenderSafety(p);
    const info = p.company_info || lookupCompany(p.公司 || '');
    return {
      保单号: p.保单号 || '—',
      公司: p.公司 || '在案保司',
      条款名称: p.保险条款名称 || p.条款名称 || '—',
      被保人: memberName,
      年缴保费: safety.annual_saving,
      已交保费: parse_amount(p.已交保费 ?? p.累计交费 ?? p.详情?.已交保费合计 ?? 0),
      现金价值: parse_amount(p.现金价值 ?? p.详情?.属性?.现金价值 ?? 0),
      客服热线: info?.hotline || '',
      处置建议: safety.label,
      disposition: safety.disposition,
      estimated_loss: safety.estimated_loss,
      cv_ratio: safety.cv_ratio,
    };
  };

  for (const bucket of memberBuckets) {
    const millionBase = [];
    const smallInpatient = [];
    const accidentMain = [];

    for (const p of bucket.policies) {
      const name = String(p.保险条款名称 || p.条款名称 || '');
      const cat = String(p.险种类别 || '');
      const isMed = cat.includes('医疗') || name.includes('医疗') || name.includes('住院') || (p.covered_dims || []).includes('医疗');
      const isAcc = (cat.includes('意外') || name.includes('意外')) && !isPureAccidentMedical(name, cat);

      if (isMed && !isPureAccidentMedical(name, cat)) {
        const layer = classifyMedicalLayer(p);
        if (layer === 'million_base') millionBase.push(p);
        else if (layer === 'small_inpatient') smallInpatient.push(p);
      }
      if (isAcc) {
        accidentMain.push(p);
      }
    }

    if (millionBase.length >= 2) {
      groups.push({
        type: 'million_medical_overlap',
        memberName: bucket.memberName,
        title: `${bucket.memberName ? bucket.memberName + '：' : ''}${millionBase.length} 份百万医疗险同层重叠`,
        desc: '费用补偿型医疗险遵循「损失补偿原则」，同一笔住院医疗费无法在多份普通百万医疗险间重复报销，多买仅徒增续期保费支出。',
        policies: millionBase.map(p => mapPolicyRecord(p, bucket.memberName)),
      });
    }
    if (smallInpatient.length >= 2) {
      groups.push({
        type: 'small_medical_overlap',
        memberName: bucket.memberName,
        title: `${bucket.memberName ? bucket.memberName + '：' : ''}${smallInpatient.length} 份普通住院医疗险重叠`,
        desc: '多份同质小额住院医疗险存在报销额度重叠，建议仅保留免赔更低、续保条件更优的一份作为百万医疗补充。',
        policies: smallInpatient.map(p => mapPolicyRecord(p, bucket.memberName)),
      });
    }
    if (accidentMain.length >= 3) {
      groups.push({
        type: 'accident_fragmentation',
        memberName: bucket.memberName,
        title: `${bucket.memberName ? bucket.memberName + '：' : ''}${accidentMain.length} 份意外险碎片化叠加`,
        desc: '名下意外险保单分散在多份短期低额或单一场景意外险中，保费效率偏低，建议整合为 1 份高保额综合意外险。',
        policies: accidentMain.map(p => mapPolicyRecord(p, bucket.memberName)),
      });
    }
  }

  return {
    groups,
    duplicate_count: groups.reduce((s, g) => s + Math.max(0, g.policies.length - 1), 0),
  };
}

function isLifeBenefitPolicy(p) {
  if (!p) return false;
  const name = String(p.保险条款名称 || p.条款名称 || '');
  const cat = String(p.险种类别 || '');
  if (isMedicalOnlyPolicy(name, cat) || isPureAccidentMedical(name, cat)) return false;
  if (String(p.身故受益人 || '').trim()) return true;
  if ((p.保障责任 || []).some(r => /(身故|全残)/.test(r.责任 || r.名称 || ''))) return true;
  return /(寿|重疾|疾病|两全|年金|意外)/.test(`${name} ${cat}`);
}

function auditBeneficiaries(model) {
  const seen = new Set();
  const legalList = [];
  const unspecifiedList = [];
  const designatedList = [];

  const scanList = (list, defaultInsured, roleLabel) => {
    for (const p of (list || [])) {
      if (p.is_rider || p.主附险 === '附加险') continue;
      if (p.团个 === '团体') continue;
      if (!isLifeBenefitPolicy(p)) continue;

      const pNo = p.保单号 || '';
      const name = p.保险条款名称 || p.条款名称 || '';
      const insuredName = (p.被保人 && p.被保人 !== '本人') ? p.被保人 : (defaultInsured || p.被保人 || '本人');
      const dedupKey = `${pNo}::${name}::${insuredName}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);

      const ben = String(p.身故受益人 || '').trim();
      const info = p.company_info || lookupCompany(p.公司 || '');
      const item = {
        保单号: pNo || '—',
        公司: p.公司 || '在案保司',
        条款名称: name || '—',
        被保人: insuredName,
        角色来源: roleLabel,
        当前受益人: ben || '未载明',
        客服热线: info?.hotline || '',
        处置建议: ben.includes('法定') ? '保全指定具体受益人' : (!ben ? '核对电子保单原件' : '已明确指定'),
      };

      if (ben.includes('法定')) legalList.push(item);
      else if (!ben) unspecifiedList.push(item);
      else designatedList.push(item);
    }
  };

  if (Array.isArray(model?.members_models) && model.members_models.length > 1) {
    for (const mm of model.members_models) {
      const mName = mm.person?.name || mm.meta?.['客户姓名'] || '成员';
      scanList(mm.person?.personal, mName, '本人保单');
    }
  } else {
    const selfName = model?.person?.name || model?.meta?.['客户姓名'] || '本人';
    scanList(model?.person?.personal, selfName, '本人保单');
  }

  const applicantPolicies = model?.person?.applicant || model?.applicant_view?.policies || [];
  scanList(applicantPolicies, '家人', '为家人投保');

  return {
    legal: legalList,
    unspecified: unspecifiedList,
    designated: designatedList,
    total_checked: legalList.length + unspecifiedList.length + designatedList.length,
  };
}

function evaluateFamilyCoverage(model, options = {}) {
  const benchmarks = options.benchmarks || DEFAULT_EVAL_BENCHMARKS;
  const profile = options.profile || {};
  const isMultiMember = Array.isArray(model?.members_models) && model.members_models.length > 1;
  const matrix = [];
  let pillarInversion = false;

  const evalSingleTargetModel = (m, memberName, roleOverride = null) => {
    const role = roleOverride || inferMemberRole(memberName, profile);
    const targets = resolveEffectiveTargets(benchmarks, profile, role);
    const dims = m.person?.dimensions || {};
    const personal = (m.person?.personal || []).filter(p => !p.is_rider && p.主附险 !== '附加险');
    const medAmt = dims['医疗']?.amount || 0;
    const illAmt = dims['疾病']?.amount || 0;
    const lifeAmt = dims['身故']?.pure_amount ?? dims['身故']?.amount ?? 0;
    const accAmt = dims['身故']?.accident_amount ?? 0;
    const taxAmt = dims['节税']?.amount || 0;
    const annualFee = personal.reduce((s, p) => s + estimatePolicyAnnualPremium(p), 0)
      || ((m.financials?.annual?.values && m.financials.annual.values.length > 0) ? Math.max(...m.financials.annual.values) : 0);
    const cvTotal = m.financials?.['现金价值合计'] || 0;
    const hasSavings = cvTotal > 50000 || personal.some(p => /(年金|两全)/.test(p.险种类别 || ''));

    const statusOf = (amt, targetObj, hasGroupOnly = false) => {
      if (!targetObj.required) return amt > 0 ? '已覆盖' : '豁免';
      if (amt >= targetObj.base) return '已覆盖';
      if (amt > 0) return '待补额';
      if (hasGroupOnly) return '仅团险';
      return '缺失';
    };

    const statuses = {
      医疗: statusOf(medAmt, targets.medical, (dims['医疗']?.group_policies || []).length > 0 && (dims['医疗']?.policies || []).length === 0),
      疾病: statusOf(illAmt, targets.disease, (dims['疾病']?.group_policies || []).length > 0 && (dims['疾病']?.policies || []).length === 0),
      身故: statusOf(lifeAmt, targets.death, (dims['身故']?.group_policies || []).length > 0 && (dims['身故']?.policies || []).length === 0),
      意外: statusOf(accAmt, targets.accident, false),
      节税: statusOf(taxAmt, targets.tax, false),
    };

    const gaps = [];
    const insufficient = [];
    if (statuses['医疗'] === '缺失') gaps.push('百万医疗');
    else if (statuses['医疗'] === '待补额') insufficient.push({ dim: '医疗', current: medAmt, target: targets.medical.base });
    if (statuses['疾病'] === '缺失') gaps.push('重疾险');
    else if (statuses['疾病'] === '待补额') insufficient.push({ dim: '重疾', current: illAmt, target: targets.disease.base });
    if (statuses['身故'] === '缺失') gaps.push('定期寿险');
    else if (statuses['身故'] === '待补额') insufficient.push({ dim: '纯身故', current: lifeAmt, target: targets.death.base });
    if (statuses['意外'] === '缺失') gaps.push('综合意外');
    else if (statuses['意外'] === '待补额') insufficient.push({ dim: '意外', current: accAmt, target: targets.accident.base });

    return {
      name: memberName,
      role,
      role_label: targets.role_label,
      targets,
      medAmt,
      illAmt,
      lifeAmt,
      accAmt,
      taxAmt,
      annualFee,
      hasSavings,
      statuses,
      gaps,
      insufficient,
      is_discovered: false,
    };
  };

  if (isMultiMember) {
    for (const mm of model.members_models) {
      const mName = mm.person?.name || mm.meta?.['客户姓名'] || '成员';
      matrix.push(evalSingleTargetModel(mm, mName));
    }
    const adults = matrix.filter(r => r.role === 'breadwinner' || r.role === 'spouse');
    const children = matrix.filter(r => r.role === 'child');
    const adultMissingCore = adults.some(a => a.gaps.includes('百万医疗') || a.gaps.includes('重疾险') || a.gaps.includes('定期寿险'));
    const maxAdultFee = adults.length ? Math.max(...adults.map(a => a.annualFee)) : 0;
    const childHighInput = children.some(c => c.hasSavings || (maxAdultFee > 0 && c.annualFee > maxAdultFee));
    if (adultMissingCore && childHighInput) {
      pillarInversion = true;
    }
  } else {
    const selfName = model?.person?.name || model?.meta?.['客户姓名'] || '本人';
    matrix.push(evalSingleTargetModel(model, selfName));

    // 单人报告：从 applicant_policies 挖掘已为家人投保的情况
    const appPolicies = (model?.person?.applicant || model?.applicant_view?.policies || []).filter(p => !p.is_rider && p.主附险 !== '附加险');
    const depMap = new Map();
    for (const p of appPolicies) {
      const depName = String(p.被保人 || '').trim();
      if (!depName || depName === '本人' || depName === selfName) continue;
      if (!depMap.has(depName)) depMap.set(depName, []);
      depMap.get(depName).push(p);
    }
    for (const [depName, pList] of depMap.entries()) {
      const hasMed = pList.some(p => /医疗|住院/.test(`${p.保险条款名称 || ''}${p.险种类别 || ''}`));
      const hasDis = pList.some(p => /重疾|疾病/.test(`${p.保险条款名称 || ''}${p.险种类别 || ''}`));
      const hasDeath = pList.some(p => /寿|意外/.test(`${p.保险条款名称 || ''}${p.险种类别 || ''}`));
      const hasSav = pList.some(p => /年金|两全|教育/.test(`${p.保险条款名称 || ''}${p.险种类别 || ''}`));
      const gaps = [];
      if (!hasMed) gaps.push('医疗(未见)');
      if (!hasDis) gaps.push('重疾(未见)');
      matrix.push({
        name: depName,
        role: inferMemberRole(depName, profile),
        role_label: profile?.member_roles?.[depName] ? (ROLE_LABELS[profile.member_roles[depName]] || '家属') : '在案家属',
        medAmt: 0,
        illAmt: 0,
        lifeAmt: 0,
        accAmt: 0,
        taxAmt: 0,
        annualFee: pList.reduce((s, p) => s + estimatePolicyAnnualPremium(p), 0),
        hasSavings: hasSav,
        statuses: {
          医疗: hasMed ? '已覆盖' : '待补充报告',
          疾病: hasDis ? '已覆盖' : '待补充报告',
          身故: hasDeath ? '已覆盖' : '待补充报告',
          意外: hasDeath ? '已覆盖' : '待补充报告',
          节税: '—',
        },
        gaps,
        insufficient: [],
        is_discovered: true,
        policy_count: pList.length,
      });
    }
  }

  return {
    is_multi_member: isMultiMember,
    family_matrix: matrix,
    pillar_inversion: pillarInversion,
    missing_waiver_policies: [],
  };
}

export function evaluatePolicyPortfolio(model, options = {}) {
  if (!model) return { health_score: null, insights: [], evaluation_summary: null };

  const benchmarks = { ...DEFAULT_EVAL_BENCHMARKS, ...(options.benchmarks || {}) };
  const profile = options.profile || {};
  const selfName = model.person?.name || model.meta?.['客户姓名'] || '本人';
  const primaryRole = inferMemberRole(selfName, profile);
  const targets = resolveEffectiveTargets(benchmarks, profile, primaryRole);

  const dims = model.person?.dimensions || {};
  const personal = model.person?.personal || [];
  const group = model.person?.group || [];
  const policies = model.person?.insured_policies || [...personal, ...group];
  const cv_total = model.financials?.['现金价值合计'] || 0;
  const paid_total = model.financials?.['已交保费合计'] || 0;
  const annual = model.financials?.annual || {};
  const monthly = model.financials?.monthly || [];
  const summary = model.coverage_summary || {};

  const illAmt = dims['疾病']?.amount || 0;
  const medAmt = dims['医疗']?.amount || 0;
  const lifeAmt = dims['身故']?.pure_amount ?? dims['身故']?.amount ?? 0;
  const accAmt = dims['身故']?.accident_amount ?? 0;
  const taxDeductAmount = dims['节税']?.amount || 0;

  const hasProtectionIll = !targets.disease.required || illAmt >= targets.disease.base;
  const hasProtectionMed = medAmt >= targets.medical.base;
  const hasSavings = (cv_total > 50000)
    || (summary['生存金责任']?.金额 && summary['生存金责任']?.金额 !== '0.00')
    || personal.some(p => (p.险种类别 || '').includes('年金') || (p.险种类别 || '').includes('两全') || ((p.险种类别 || '').includes('寿险') && parse_amount(p.现金价值) > 30000));

  const duplicateAudit = detectDuplicatePolicies(model);
  const beneficiaryAudit = auditBeneficiaries(model);
  const familyEval = evaluateFamilyCoverage(model, { benchmarks, profile });

  // =========================================================
  // 1. 六维雷达图综合健康度评分 (25% / 20% / 20% / 15% / 10% / 10%)
  // =========================================================
  // 维度 1：保险额度 (25%)
  let sc_cov = 0;
  const str_cov = [];
  const wk_cov = [];

  if (!targets.disease.required) {
    sc_cov += 25;
    str_cov.push(`${targets.role_label}角色免除高保费重疾达标考核`);
  } else if (illAmt >= targets.disease.excellent) {
    sc_cov += 25;
    str_cov.push(`重疾保额充足（${fmt_amount(illAmt)}）`);
  } else if (illAmt >= targets.disease.base) {
    sc_cov += 20;
    str_cov.push(`重疾已达基础线（${fmt_amount(illAmt)}）`);
    if (targets.disease.excellent > illAmt) wk_cov.push(`可进一步加保重疾至 ${fmt_amount(targets.disease.excellent)}`);
  } else if (illAmt > 0) {
    sc_cov += Math.max(8, Math.round(18 * (illAmt / targets.disease.base)));
    wk_cov.push(`重疾保额不足（现 ${fmt_amount(illAmt)} / 目标 ${fmt_amount(targets.disease.base)}）`);
  } else {
    wk_cov.push('重疾保障完全缺失');
  }

  if (medAmt >= targets.medical.excellent) {
    sc_cov += 25;
    str_cov.push(`百万医疗兜底充足（${fmt_amount(medAmt)}）`);
  } else if (medAmt >= targets.medical.base) {
    sc_cov += 20;
    str_cov.push(`百万医疗已建立（${fmt_amount(medAmt)}）`);
  } else if (medAmt > 0) {
    sc_cov += 10;
    wk_cov.push(`医疗险额度有限（${fmt_amount(medAmt)}），缺百万级大病兜底`);
  } else {
    wk_cov.push('高额住院医疗防线完全缺失');
  }

  if (!targets.death.required) {
    sc_cov += 25;
    str_cov.push(`${targets.role_label}角色免除高额定期寿险考核`);
  } else if (lifeAmt >= targets.death.excellent) {
    sc_cov += 25;
    str_cov.push(`身故寿险杠杆充裕（${fmt_amount(lifeAmt)}）`);
  } else if (lifeAmt >= targets.death.base * 0.5) {
    sc_cov += 16;
    wk_cov.push(`纯身故保额待补足（现 ${fmt_amount(lifeAmt)} / 目标 ${fmt_amount(targets.death.base)}）`);
  } else if (lifeAmt > 0) {
    sc_cov += 9;
    wk_cov.push(`纯身故保额明显不足（${fmt_amount(lifeAmt)}）`);
  } else {
    wk_cov.push('家庭支柱纯身故定寿保障缺失');
  }

  if (accAmt >= targets.accident.excellent) {
    sc_cov += 25;
    str_cov.push(`意外身故伤残额度高（${fmt_amount(accAmt)}）`);
  } else if (accAmt >= targets.accident.base) {
    sc_cov += 20;
    str_cov.push(`综合意外保额达标（${fmt_amount(accAmt)}）`);
  } else if (accAmt > 0) {
    sc_cov += 10;
    wk_cov.push(`意外保额偏低（现 ${fmt_amount(accAmt)} / 目标 ${fmt_amount(targets.accident.base)}）`);
  } else {
    wk_cov.push('综合意外险保障缺失');
  }
  sc_cov = Math.min(100, Math.max(20, sc_cov));

  // 维度 2：配置均衡 (20%)
  let sc_seq = 88;
  const str_seq = [];
  const wk_seq = [];
  const peakAnnual = (annual.values && annual.values.length > 0) ? Math.max(...annual.values) : 0;
  const coreCoverage = illAmt + lifeAmt + (medAmt > 0 ? Math.min(medAmt, 4000000) : 0);
  const isWealthy = cv_total >= 300000 || paid_total >= 300000 || (summary['生存金责任']?.金额 && parseFloat(summary['生存金责任']?.金额) >= 50000);

  if (hasProtectionIll && hasProtectionMed) {
    sc_seq = hasSavings ? 96 : 92;
    str_seq.push('严格遵循「先人身保障后财富储蓄」原则，健康底座稳固');
    if (hasSavings) str_seq.push(`已沉淀现金价值约 ${(cv_total / 10000).toFixed(1)} 万，财富底盘扎实`);
  } else if (hasProtectionIll || hasProtectionMed) {
    sc_seq = hasSavings ? 68 : 80;
    if (hasSavings) wk_seq.push('重疾或医疗存在短板，储蓄险投入较高需注意配置次序');
  } else {
    sc_seq = hasSavings ? 42 : 58;
    wk_seq.push('基础人身保障严重缺失，存在「保障未立储蓄先行」倒挂');
  }

  let highEndMedAdvised = false;
  if (isWealthy) {
    if (medAmt < 4000000 || (dims['医疗']?.policies || []).length === 0) {
      highEndMedAdvised = true;
      wk_seq.push('储蓄资产充裕，当前医疗险仍为基础版，就医品质有待升级');
    } else {
      str_seq.push('财富底盘稳健，已匹配高品质医疗兜底保障');
    }
  }

  const groupOnlyDims = Object.entries(dims)
    .filter(([, v]) => v && v.group_only && (v.policies || []).length === 0 && (v.group_policies || []).length > 0)
    .map(([d]) => d);
  if (groupOnlyDims.length > 0) {
    sc_seq -= Math.min(12, groupOnlyDims.length * 6);
    wk_seq.push(`${groupOnlyDims.join('、')}仅依赖雇主团险，存在离职/停保断档风险`);
  }

  if (targets.income_wan > 0 && peakAnnual > 0) {
    const premiumShare = peakAnnual / (targets.income_wan * 10000);
    if (premiumShare > 0.25) {
      sc_seq -= 10;
      wk_seq.push(`年缴保费占家庭年收入约 ${(premiumShare * 100).toFixed(0)}%，超过 20% 舒适上限`);
    } else {
      str_seq.push(`年缴保费占收入 ${(premiumShare * 100).toFixed(1)}%，现金流压力可控`);
    }
  } else if (peakAnnual > 30000 && coreCoverage / peakAnnual < 15 && !hasSavings) {
    sc_seq -= 10;
    wk_seq.push(`年缴保费约 ${(peakAnnual / 10000).toFixed(1)} 万，核心保额杠杆偏低`);
  }
  sc_seq = Math.max(30, Math.min(100, sc_seq));

  // 维度 3：全家保障 (20%)
  let sc_fam = 85;
  const str_fam = [];
  const wk_fam = [];
  if (familyEval.is_multi_member) {
    const memCount = familyEval.family_matrix.length;
    const allGaps = familyEval.family_matrix.reduce((s, r) => s + r.gaps.length, 0);
    str_fam.push(`家庭方案协同覆盖 ${memCount} 位成员`);
    if (familyEval.pillar_inversion) {
      sc_fam = 55;
      wk_fam.push('存在「先小孩后大人」配置倒挂，经济支柱核心保障未立稳');
    } else if (allGaps === 0) {
      sc_fam = 96;
      str_fam.push('全家核心保障均衡覆盖，经济支柱保额倾斜到位');
    } else {
      sc_fam = Math.max(62, 92 - allGaps * 7);
      wk_fam.push(`家庭成员尚有 ${allGaps} 项基础险种待补齐`);
    }
  } else {
    const discoveredDeps = familyEval.family_matrix.filter(r => r.is_discovered);
    if (discoveredDeps.length > 0) {
      str_fam.push(`已识别为 ${discoveredDeps.length} 位家属投保记录`);
    }
    if ((!targets.death.required || lifeAmt >= targets.death.base * 0.5) && (!targets.disease.required || illAmt >= targets.disease.base)) {
      sc_fam = discoveredDeps.some(d => d.gaps.length > 0) ? 80 : 90;
      str_fam.push('本人核心保障底座稳固');
      if (discoveredDeps.some(d => d.gaps.length > 0)) wk_fam.push('已为家属投保单边险种，建议补充全家医疗/重疾检视');
    } else {
      sc_fam = 70;
      wk_fam.push('顶梁柱身故与大病保额仍有提升空间，建议同步补齐全家保障拼图');
    }
  }

  // 维度 4：精简无冗余 (15%)
  let sc_red = 96;
  const str_red = [];
  const wk_red = [];
  if (duplicateAudit.groups.length > 0) {
    sc_red = Math.max(48, 94 - duplicateAudit.duplicate_count * 14);
    for (const g of duplicateAudit.groups) {
      wk_red.push(g.title);
    }
  } else {
    str_red.push('险种层次互补清晰，无同层重复医疗险或碎片化短险浪费');
  }

  // 维度 5：精准传承 (10%)
  let sc_ben = 96;
  const str_ben = [];
  const wk_ben = [];
  if (beneficiaryAudit.legal.length > 0) {
    if (beneficiaryAudit.legal.length === beneficiaryAudit.total_checked && beneficiaryAudit.total_checked > 0) {
      sc_ben = 50;
      wk_ben.push(`全部 ${beneficiaryAudit.legal.length} 份身故保单受益人为「法定」，存在遗产纠纷与偿债风险`);
    } else {
      sc_ben = Math.max(58, 90 - beneficiaryAudit.legal.length * 10);
      wk_ben.push(`${beneficiaryAudit.legal.length} 份保单身故受益人为「法定」，建议办理保全指定`);
    }
  } else if (beneficiaryAudit.unspecified.length > 0 && beneficiaryAudit.designated.length === 0) {
    sc_ben = 68;
    wk_ben.push(`${beneficiaryAudit.unspecified.length} 份含身故保单未载明受益人，建议核对电子合同`);
  } else if (beneficiaryAudit.total_checked === 0) {
    sc_ben = 72;
    wk_ben.push('暂无含身故责任的个人主险保单记录');
  } else {
    sc_ben = 98;
    str_ben.push('身故受益人明确指定具体受益人，资产隔离与定向传承健全');
  }

  // 维度 6：制度红利 (10%)
  let sc_tax = 45;
  const str_tax = [];
  const wk_tax = [];
  if (!targets.tax.required) {
    sc_tax = 88;
    str_tax.push(`${targets.role_label}角色不强求个税税优抵扣`);
  } else if (taxDeductAmount >= targets.tax.base) {
    sc_tax = 100;
    str_tax.push(`已顶格用满每年 ${targets.tax.base.toLocaleString()} 元/人个税税前抵扣额度`);
  } else if (taxDeductAmount > 0) {
    sc_tax = Math.min(92, Math.max(65, Math.round(55 + 40 * (taxDeductAmount / targets.tax.base))));
    str_tax.push(`已建立税优保单（当前抵扣约 ${taxDeductAmount.toFixed(0)} 元/年）`);
    wk_tax.push(`尚余 ${(targets.tax.base - taxDeductAmount).toFixed(0)} 元/年税优抵扣空间待利用`);
  } else {
    sc_tax = 42;
    wk_tax.push(`尚未配置税优健康险或个人养老金（错失最高 ${targets.tax.base.toLocaleString()} 元/年抵扣）`);
  }

  const totalScore = Math.round(
    sc_cov * 0.25 +
    sc_seq * 0.20 +
    sc_fam * 0.20 +
    sc_red * 0.15 +
    sc_ben * 0.10 +
    sc_tax * 0.10
  );

  let grade = 'A';
  let gradeLabel = '良好 · 稳健有序';
  let gradeColor = '#3B82F6';
  let gradeSummary = '家庭核心保障基本健全，配置顺序合理，细节处可通过精准调整进一步优化。';

  if (totalScore >= 90) {
    grade = 'S';
    gradeLabel = '卓越 · 坚不可摧';
    gradeColor = '#10B981';
    gradeSummary = '家庭人身风险防御体系极为稳固，配置顺序科学严谨，无重复浪费且传承清晰。';
  } else if (totalScore >= 75) {
    grade = 'A';
    gradeLabel = '良好 · 稳健有序';
    gradeColor = '#3B82F6';
    gradeSummary = '家庭核心保障基本健全，针对局部保额梯队、受益人指定或重复保单可做针对性微调。';
  } else if (totalScore >= 60) {
    grade = 'B';
    gradeLabel = '需优化 · 存在短板';
    gradeColor = '#F59E0B';
    gradeSummary = '存在关键保障缺口、成员倒挂、重复保单或法定受益人等待调整项，建议按五大动作指引优化。';
  } else {
    grade = 'C';
    gradeLabel = '预警 · 亟待调整';
    gradeColor = '#EF4444';
    gradeSummary = '核心人身保障出现重大空白，或存在「保障未立储蓄先行」倒挂，面临较高财务暴击敞口。';
  }

  const health_score = {
    total_score: totalScore,
    grade,
    grade_label: gradeLabel,
    grade_color: gradeColor,
    summary: gradeSummary,
    radar_data: [
      {
        name: '保险额度',
        weight: 25,
        score: sc_cov,
        max: 100,
        strengths: str_cov,
        weaknesses: wk_cov,
        desc: sc_cov >= 80 ? '各项核心保额储备充足达标' : '重疾/医疗/定寿/意外保额存在补充空间',
        comment: sc_cov >= 80 ? '核心人身保障额度充足，大病及身故财务对冲杠杆强。' : '建议对照目标基准补足核心重疾、百万医疗及支柱定寿额度。',
      },
      {
        name: '配置均衡',
        weight: 20,
        score: sc_seq,
        max: 100,
        strengths: str_seq,
        weaknesses: wk_seq,
        high_end_advised: highEndMedAdvised,
        desc: sc_seq >= 80 ? '保障类先行，保费杠杆充足且现金流平稳' : '建议优化配置次序与保费杠杆，避免单点依赖团险',
        comment: highEndMedAdvised ? '家庭储蓄与现金价值充裕，建议将普通医疗升级为中高端特需医疗险。' : (sc_seq >= 80 ? '保障与储蓄节奏协调，保费杠杆处于健康区间。' : '建议坚守先保障后储蓄，将团险转为个人独立长险。'),
      },
      {
        name: '全家保障',
        weight: 20,
        score: sc_fam,
        max: 100,
        strengths: str_fam,
        weaknesses: wk_fam,
        desc: sc_fam >= 80 ? '家庭成员与支柱倾斜协调到位' : '需重点关注支柱倾斜与全家成员缺口填充',
        comment: sc_fam >= 80 ? '家庭成员风险协同防护到位，未出现顺序倒挂。' : '坚持「先大人后小孩、支柱优先」，补齐各成员核心防线。',
      },
      {
        name: '精简无冗余',
        weight: 15,
        score: sc_red,
        max: 100,
        strengths: str_red,
        weaknesses: wk_red,
        desc: sc_red >= 80 ? '无同层重复投保，保费高效聚焦' : '存在同层重叠医疗或碎片化短险，建议精简',
        comment: sc_red >= 80 ? '保单组合精炼高效，医疗与意外险层次互补无重叠。' : '费用补偿型医疗险不可重复理赔，建议在确保核保无缝衔接前提下精简重叠保单。',
      },
      {
        name: '精准传承',
        weight: 10,
        score: sc_ben,
        max: 100,
        strengths: str_ben,
        weaknesses: wk_ben,
        desc: sc_ben >= 80 ? '身故受益人明确指定，实现债务隔离' : '存在法定或未载明受益人保单，建议保全指定',
        comment: sc_ben >= 80 ? '保单已明确指定具体受益人，理赔金免税定向给付与隔离保护健全。' : '根据《保险法》，法定受益人理赔金将作为遗产分割并用于清偿债务，建议保全指定顺位与份额。',
      },
      {
        name: '制度红利',
        weight: 10,
        score: sc_tax,
        max: 100,
        strengths: str_tax,
        weaknesses: wk_tax,
        desc: sc_tax >= 80 ? '充分利用国家税优健康险与养老金政策红利' : '尚未充分利用每年最高 14,400 元税前扣除额度',
        comment: sc_tax >= 80 ? '已充分享受国家个税税前扣除红利，兼顾保障与节税。' : `建议合理配置个人养老金（12,000元/年）与税优健康险（2,400元/年），用足 ${targets.tax.base.toLocaleString()} 元/年抵扣。`,
      },
    ],
  };

  // =========================================================
  // 2. 五大类结构化调整建议 (Actionable Insights)
  // =========================================================
  const insights = [];
  const pushInsight = (item) => {
    insights.push({
      ...item,
      action_label: item.action_label || ACTION_LABELS[item.action_type] || '配置优化',
    });
  };

  // --- 类别 1：退保 / 精简重复保单 (trim_duplicate) ---
  for (const g of duplicateAudit.groups) {
    const hasHighLoss = g.policies.some(p => p.disposition === 'keep_or_reduced_paidup');
    const totalAnnualSaving = g.policies.slice(1).reduce((s, p) => s + (p.年缴保费 || 0), 0);
    pushInsight({
      id: `trim-${g.type}-${g.memberName}`,
      category: 'warn',
      level: 'warn',
      action_type: 'trim_duplicate',
      badge: '🟡 精简优化',
      member_name: g.memberName,
      title: `精简重复保单：${g.title}`,
      desc: `${g.desc}${totalAnnualSaving > 0 ? `（预计精简后每年可释放约 ${totalAnnualSaving.toLocaleString()} 元保费预算）` : ''}`,
      affected_policies: g.policies,
      risk_warning: hasHighLoss
        ? '⚠️ 退保红线：部分长期险现价率低于 85%，直接退保将产生本金损失，请优先评估减额交清或保留；任何健康险停续前，务必保留保证续保期更长的一份。'
        : '⚠️ 核保红线：务必优先保留「保证续保期更长、免责更少、含院外特药」的优质保单；如需替换新单，必须等新保单通过健康告知、正式承保并度过等待期后，再停续或退保旧单。',
      guide: {
        product_type: '保单精简与续期优化',
        target_goal: '同层仅保留 1 份核心主力保单，释放无效重复保费',
        action: '消费型一年期短险到期前关闭自动续保即可零损失停续；长期险先核对现金价值与健康告知条件，切勿在未承保新单前盲目退保。',
        tag: '退保/精简重复',
      },
    });
  }

  // --- 类别 2：修改受益人 (fix_beneficiary) ---
  if (beneficiaryAudit.legal.length > 0) {
    const totalChecked = beneficiaryAudit.legal.length;
    const isUrgent = totalChecked >= 3 || lifeAmt >= 1000000;
    pushInsight({
      id: 'fix-beneficiary-legal',
      category: isUrgent ? 'danger' : 'warn',
      level: isUrgent ? 'danger' : 'warn',
      action_type: 'fix_beneficiary',
      badge: isUrgent ? '🔴 重点预警' : '🟡 关注提示',
      title: `${totalChecked} 份保单身故受益人为「法定」· 建议明确指定`,
      desc: `在案共 ${totalChecked} 份含身故责任的个人保单登记为「法定受益人」。根据《保险法》，法定理赔金将视为遗产，不仅需全部第一顺位继承人共同公证，且须优先清偿生前债务，丧失免税定向传承与债务隔离功能。`,
      affected_policies: beneficiaryAudit.legal,
      guide: {
        product_type: '保单保全服务 · 指定身故受益人及顺位份额',
        target_goal: '100% 含身故责任主险明确指定第一/第二顺位受益人（如配偶 50%、子女 50%，第二顺位父母）',
        action: '通过承保保司官方 APP/官微「保单保全 → 受益人变更」或拨打表中客服热线免费办理（变更需被保人本人确认同意）。',
        tag: '修改受益人',
      },
    });
  }
  if (beneficiaryAudit.unspecified.length > 0) {
    pushInsight({
      id: 'fix-beneficiary-unspecified',
      category: 'warn',
      level: 'warn',
      action_type: 'fix_beneficiary',
      badge: '🟡 关注提示',
      title: `${beneficiaryAudit.unspecified.length} 份含身故保单未载明受益人 · 建议核查`,
      desc: '部分个人主险在检视报告中未显示具体身故受益人信息（通常默认按法定处理），建议调阅电子保单原件核实并补充指定。',
      affected_policies: beneficiaryAudit.unspecified,
      guide: {
        product_type: '电子保单核验与保全指定',
        target_goal: '核对合同载明情况并明确指定受益人',
        action: '登录保司官方平台核对电子合同「受益人」栏位，若为空白或法定，在线提交受益人指定变更。',
        tag: '受益人核查',
      },
    });
  }

  // --- 类别 3：增加缺失险种 (add_missing_type) ---
  if (dims['医疗']?.gap) {
    pushInsight({
      id: 'add-missing-medical',
      category: 'danger',
      level: 'danger',
      action_type: 'add_missing_type',
      badge: '🔴 重点预警',
      title: '百万住院医疗防线完全缺失',
      desc: '在案无高额住院医疗险覆盖，公立医院医保目录外自费药械、癌症靶向药及院外特药费用将完全由家庭自有现金承担。',
      gap_metrics: { current: 0, target: targets.medical.base, deficit: targets.medical.base, unit: '元' },
      guide: {
        product_type: '保证续保 20 年百万医疗险（含院外特药与质子重离子）',
        target_goal: `建立 ${fmt_amount(targets.medical.excellent)} 以上高额医疗兜底`,
        action: '百万医疗险杠杆最高，首选条款含「20 年保证续保」及「外购特药直付」的产品。',
        tag: '增加缺失险种',
      },
    });
  }

  if (accAmt === 0 && (dims['身故']?.group_policies || []).length === 0) {
    pushInsight({
      id: 'add-missing-accident',
      category: 'danger',
      level: 'danger',
      action_type: 'add_missing_type',
      badge: '🔴 重点预警',
      title: '综合意外险保障缺失',
      desc: '在案无综合意外险保障，意外伤残（按 1-10 级比例赔付）及日常意外门急诊医疗缺乏专项对冲机制。',
      gap_metrics: { current: 0, target: targets.accident.base, deficit: targets.accident.base, unit: '元' },
      guide: {
        product_type: '高性价比综合意外险',
        target_goal: `意外身故/伤残 ${fmt_amount(targets.accident.base)} + 意外医疗 5~10 万（0 免赔不限社保）`,
        action: '优先选择含猝死责任、交通意外额外赔付且意外医疗不限社保 100% 报销的综合意外险。',
        tag: '增加缺失险种',
      },
    });
  }

  if (dims['疾病']?.gap && targets.disease.required) {
    pushInsight({
      id: 'add-missing-disease',
      category: 'danger',
      level: 'danger',
      action_type: 'add_missing_type',
      badge: '🔴 重点预警',
      title: '重大疾病保障责任完全缺失',
      desc: '在案无任何重大疾病定额给付保单。大病确诊后除医疗支出外，还将面临 3-5 年康复期收入中断与家庭刚性开支。',
      gap_metrics: { current: 0, target: targets.disease.base, deficit: targets.disease.base, unit: '元' },
      guide: {
        product_type: '终身重疾险 / 纯保障型重疾险',
        target_goal: `建议保额 ${fmt_amount(targets.disease.base)}~${fmt_amount(targets.disease.excellent)}`,
        action: '优先配置纯保障型长期重疾险，拉长缴费年期（20/30 年交）放大初始杠杆，确诊即赔现金自由支配。',
        tag: '增加缺失险种',
      },
    });
  }

  if (targets.death.required && lifeAmt === 0 && (dims['身故']?.group_policies || []).length === 0) {
    pushInsight({
      id: 'add-missing-death',
      category: 'danger',
      level: 'danger',
      action_type: 'add_missing_type',
      badge: '🔴 重点预警',
      title: '家庭支柱纯身故定期寿险缺失',
      desc: lifeAmt === 0 && accAmt > 0
        ? `当前仅有意外身故 ${fmt_amount(accAmt)}，但疾病身故赔付为 0（现实中疾病身故概率远高于意外）。房贷负债与家庭赡养抚养责任缺乏全因身故兜底。`
        : '在案无有效身故寿险保单。家庭经济支柱若突发极端风险，房贷车贷与家庭生活开支将失去财务托底。',
      gap_metrics: { current: 0, target: targets.death.base, deficit: targets.death.base, unit: '元' },
      guide: {
        product_type: '高杠杆定期寿险（覆盖疾病与意外全因身故）',
        target_goal: `建议纯身故保额 ${fmt_amount(targets.death.base)} 以上`,
        action: '选择保障至 60/65 岁的高性价比定期寿险，以极低保费锁定家庭责任期内的巨额安全伞。',
        tag: '增加缺失险种',
      },
    });
  }

  // 修复后的「仅依赖雇主团险」检测：严格限定个人主险 = 0 && 团险 > 0
  for (const [d, v] of Object.entries(dims)) {
    const isTrulyGroupOnly = (v.policies || []).length === 0 && (v.group_policies || []).length > 0;
    if (isTrulyGroupOnly) {
      pushInsight({
        id: `add-personal-replace-group-${d}`,
        category: 'warn',
        level: 'warn',
        action_type: 'add_missing_type',
        badge: '🟡 关注提示',
        title: `${d}保障仅依赖雇主团体保单 · 存在断档风险`,
        desc: `个人名下暂无独立的${d}保单，目前完全依赖单位团险；一旦离职、跳槽或退休，团险即时失效，届时可能因年龄或健康异常无法投保个人长险。`,
        guide: {
          product_type: `个人商业长期${d}保险`,
          target_goal: `建立不依赖工作单位的个人独立${d}防线`,
          action: '趁身体健康指标良好时尽早配置个人长险，将单位团险作为锦上添花的补充。',
          tag: '独立险种补齐',
        },
      });
    }
  }

  if (targets.tax.required && taxDeductAmount === 0) {
    pushInsight({
      id: 'add-missing-tax',
      category: 'warn',
      level: 'warn',
      action_type: 'add_missing_type',
      badge: '🟡 关注提示',
      title: `尚未配置税优险种（每年最高可抵扣 ${targets.tax.base.toLocaleString()} 元）`,
      desc: '国家允许每人每年享受「个人养老金 12,000 元 + 税优健康险 2,400 元」税前扣除，当前尚未享受该项政策减税红利。',
      gap_metrics: { current: 0, target: targets.tax.base, deficit: targets.tax.base, unit: '元' },
      guide: {
        product_type: '税优健康险（2,400元/年）+ 个人养老金（12,000元/年）',
        target_goal: `用满 ${targets.tax.base.toLocaleString()} 元/年个税税前抵扣额度`,
        action: '结合自身个税税率档位，优先配置税优健康险补充护理/医疗保障，并利用个人养老金账户实现养老复利与节税双重收益。',
        tag: '制度红利补充',
      },
    });
  }

  if (!hasSavings && hasProtectionIll && hasProtectionMed) {
    pushInsight({
      id: 'add-missing-savings',
      category: 'warn',
      level: 'warn',
      action_type: 'add_missing_type',
      badge: '🟡 关注提示',
      title: '基础保障已稳固 · 可规划长期养老现金流储备',
      desc: '核心医疗与重疾防线已经建立，目前尚无商业养老年金或增额终身寿险储备，可逐步搭建确定性长期养老蓄水池。',
      guide: {
        product_type: '商业养老年金保险 / 增额终身寿险',
        target_goal: '锁定长期确定性现金流，提升未来养老金替代率',
        action: '在确保流动资金充裕的前提下，通过中长期期交方式逐步锁定复利储蓄。',
        tag: '养老储备补充',
      },
    });
  }

  // --- 类别 4：补充缺失保额 (boost_coverage) ---
  if (targets.disease.required && illAmt > 0 && illAmt < targets.disease.base) {
    const deficit = targets.disease.base - illAmt;
    pushInsight({
      id: 'boost-disease',
      category: 'warn',
      level: 'warn',
      action_type: 'boost_coverage',
      badge: '🟡 保额补充',
      title: `重疾保额不足（现 ${fmt_amount(illAmt)} / 目标 ${fmt_amount(targets.disease.base)} · 缺口 ${fmt_amount(deficit)}）`,
      desc: `已建立基础重疾防线，但当前保额低于目标基准 ${fmt_amount(targets.disease.base)}，不足以充分覆盖大病后 3-5 年收入中断与康复支出。`,
      gap_metrics: { current: illAmt, target: targets.disease.base, deficit, unit: '元' },
      guide: {
        product_type: '纯保障型定期/终身重疾险加保包',
        target_goal: `补充重疾保额 ${fmt_amount(deficit)}（总保额达 ${fmt_amount(targets.disease.base)} 以上）`,
        action: '保留原有老保单不动，通过加保纯消费型或高性价比终身重疾险直接补足缺口额度。',
        tag: '补充缺失保额',
      },
    });
  }

  if (targets.death.required && lifeAmt > 0 && lifeAmt < targets.death.base) {
    const deficit = targets.death.base - lifeAmt;
    pushInsight({
      id: 'boost-death',
      category: 'warn',
      level: 'warn',
      action_type: 'boost_coverage',
      badge: '🟡 保额补充',
      title: `纯身故保额偏低（现 ${fmt_amount(lifeAmt)} / 目标 ${fmt_amount(targets.death.base)} · 缺口 ${fmt_amount(deficit)}）`,
      desc: `当前纯身故（疾病+意外全因）保额尚未完全覆盖家庭目标基准，极端情况下对房贷负债与家庭支出的对冲仍存缺口。`,
      gap_metrics: { current: lifeAmt, target: targets.death.base, deficit, unit: '元' },
      guide: {
        product_type: '高杠杆定期寿险加保',
        target_goal: `加保定期寿险 ${fmt_amount(deficit)}（纯身故总保额达 ${fmt_amount(targets.death.base)}）`,
        action: '选择保障至 60/65 岁的纯定寿产品，用最小保费成本快速补齐身故责任缺口。',
        tag: '补充缺失保额',
      },
    });
  }

  if (accAmt > 0 && accAmt < targets.accident.base) {
    const deficit = targets.accident.base - accAmt;
    pushInsight({
      id: 'boost-accident',
      category: 'warn',
      level: 'warn',
      action_type: 'boost_coverage',
      badge: '🟡 保额补充',
      title: `综合意外保额偏低（现 ${fmt_amount(accAmt)} / 目标 ${fmt_amount(targets.accident.base)} · 缺口 ${fmt_amount(deficit)}）`,
      desc: '当前意外身故与伤残保额偏低，若发生较高等级意外伤残（按比例赔付）时补偿力度有限。',
      gap_metrics: { current: accAmt, target: targets.accident.base, deficit, unit: '元' },
      guide: {
        product_type: '高保额综合意外险',
        target_goal: `补充或升级综合意外保额至 ${fmt_amount(targets.accident.base)} 以上`,
        action: '每年数百元即可配置 50~100 万综合意外险，重点关注伤残赔付比例与 0 免赔不限社保意外医疗。',
        tag: '补充缺失保额',
      },
    });
  }

  if (medAmt > 0 && medAmt < targets.medical.base) {
    const deficit = targets.medical.base - medAmt;
    pushInsight({
      id: 'boost-medical-million',
      category: 'warn',
      level: 'warn',
      action_type: 'boost_coverage',
      badge: '🟡 保额补充',
      title: `医疗险额度有限（现 ${fmt_amount(medAmt)} / 目标 ${fmt_amount(targets.medical.base)}）`,
      desc: '当前仅有基础小额住院医疗，缺少百万级大病自费药械、院外抗癌特药与质子重离子兜底。',
      gap_metrics: { current: medAmt, target: targets.medical.base, deficit, unit: '元' },
      guide: {
        product_type: '20 年保证续保百万医疗险',
        target_goal: `升级至 ${fmt_amount(targets.medical.excellent)} 大病医疗防线`,
        action: '保留现有小额医疗覆盖 1 万以内免赔额，叠加 1 份百万医疗险形成「大小搭配、0 免赔全覆盖」。',
        tag: '医疗防线升级',
      },
    });
  } else if (isWealthy && (medAmt < 4000000 || (dims['医疗']?.policies || []).length === 0)) {
    pushInsight({
      id: 'boost-medical-highend',
      category: 'warn',
      level: 'warn',
      action_type: 'boost_coverage',
      badge: '🟡 品质进阶',
      title: '家庭储蓄充裕 · 建议升级中高端特需医疗险',
      desc: `在案现金价值约 ${(cv_total / 10000).toFixed(1)} 万元，资产底盘扎实，可将普通公立医疗升级至覆盖特需部、国际部及私立医院的中高端医疗险。`,
      guide: {
        product_type: '公立特需/国际部中高端医疗险（含直付）',
        target_goal: '医疗保额 800~1000 万元，0 免赔 + 院外特药 100% 直付',
        action: '解锁就医绿通、专家会诊、单人病房与免现金直付体验，用少量投资收益置换顶级医疗资源。',
        tag: '就医品质升级',
      },
    });
  }

  if (targets.tax.required && taxDeductAmount > 0 && taxDeductAmount < targets.tax.base) {
    const remainTax = targets.tax.base - taxDeductAmount;
    pushInsight({
      id: 'boost-tax-quota',
      category: 'warn',
      level: 'warn',
      action_type: 'boost_coverage',
      badge: '🟡 额度补满',
      title: `税优抵扣额度尚余 ${remainTax.toFixed(0)} 元/年（已用 ${taxDeductAmount.toFixed(0)} / 上限 ${targets.tax.base.toLocaleString()}）`,
      desc: '已开启个税税优规划，但尚未顶格用满每年国家税前抵扣限额（个人养老金 12,000 + 税优健康险 2,400）。',
      gap_metrics: { current: taxDeductAmount, target: targets.tax.base, deficit: remainTax, unit: '元' },
      guide: {
        product_type: '税优健康险 / 个人养老金补充缴存',
        target_goal: `补齐剩余 ${remainTax.toFixed(0)} 元/年抵扣额度`,
        action: '核对已用额度属于养老金还是税优健康险，在年度汇算清缴前补齐对应通道额度。',
        tag: '制度红利补满',
      },
    });
  }

  // --- 类别 5：全家保障填充 (fill_family_gap) ---
  if (familyEval.pillar_inversion) {
    pushInsight({
      id: 'fill-family-pillar-inversion',
      category: 'danger',
      level: 'danger',
      action_type: 'fill_family_gap',
      badge: '🔴 重点预警',
      title: '家庭配置倒挂 · 存在「先小孩后大人」风险',
      desc: '家庭经济支柱尚存在医疗、重疾或定寿核心保障缺口，却已为未成年子女配置较高保费或储蓄型保单。父母才是孩子最大的保险，若支柱发生风险，子女保单也将面临断缴。',
      guide: {
        product_type: '经济支柱重疾险 + 定期寿险 + 百万医疗险',
        target_goal: '先将大人（尤其主收入支柱）四大基础防线补齐，再为子女做长期储蓄',
        action: '暂停新增子女储蓄险预算，优先将保费倾斜至家庭经济支柱。',
        tag: '全家保障纠偏',
      },
    });
  }

  if (familyEval.is_multi_member) {
    for (const row of familyEval.family_matrix) {
      if (row.gaps.length > 0 || row.insufficient.length > 0) {
        const gapTxt = row.gaps.length ? `缺失：${row.gaps.join('、')}` : '';
        const insTxt = row.insufficient.length ? `待补额：${row.insufficient.map(i => `${i.dim}(缺${fmt_amount(i.target - i.current)})`).join('、')}` : '';
        const roleAdvice = row.role === 'child'
          ? '重点配齐百万医疗 + 少儿重疾（含高发特疾）+ 意外医疗，无需追求高额身故寿险。'
          : row.role === 'elder'
            ? '优先配置百万医疗（或防癌医疗+惠民保）+ 老人意外险（含骨折/摔伤医疗），避免高保费低杠杆重疾。'
            : '优先配齐百万医疗 + 重疾 + 定期寿险 + 综合意外险，筑牢家庭经济支柱防线。';
        pushInsight({
          id: `fill-family-member-${row.name}`,
          category: row.gaps.length >= 2 ? 'danger' : 'warn',
          level: row.gaps.length >= 2 ? 'danger' : 'warn',
          action_type: 'fill_family_gap',
          badge: row.gaps.length >= 2 ? '🔴 成员缺口' : '🟡 全家填充',
          member_name: row.name,
          title: `家庭成员「${row.name}（${row.role_label}）」保障待填充`,
          desc: [gapTxt, insTxt].filter(Boolean).join('；') + '。',
          guide: {
            product_type: `${row.role_label}专属保障组合`,
            target_goal: `补齐 ${row.name} 的基础保障拼图`,
            action: roleAdvice,
            tag: '全家保障填充',
          },
        });
      }
    }
  } else {
    const discoveredDeps = familyEval.family_matrix.filter(r => r.is_discovered);
    const depsWithGaps = discoveredDeps.filter(r => r.gaps.length > 0);
    if (depsWithGaps.length > 0) {
      pushInsight({
        id: 'fill-family-discovered-dependents',
        category: 'warn',
        level: 'warn',
        action_type: 'fill_family_gap',
        badge: '🟡 全家填充',
        title: `已识别为 ${depsWithGaps.map(d => d.name).join('、')} 投保 · 建议补全全家保障拼图`,
        desc: `在「为家人投保」清单中发现已为 ${depsWithGaps.map(d => `${d.name}(${d.policy_count}份)`).join('、')} 投保，但未见其完整医疗/重疾保单，建议合并上传家属《保单检视报告》进行全家联合诊断。`,
        guide: {
          product_type: '家庭多成员合并检视 + 家属基础保障排查',
          target_goal: '先大人后小孩，确保配偶、子女、父母医疗与重疾/意外防线无盲区',
          action: '导出配偶或父母的官方《保单检视报告》PDF，一起拖入本系统合并解析，生成完整全家保障矩阵。',
          tag: '全家保障填充',
        },
      });
    } else if (personal.length > 0) {
      pushInsight({
        id: 'fill-family-roadmap',
        category: 'warn',
        level: 'warn',
        action_type: 'fill_family_gap',
        badge: '🟡 全家填充',
        title: '单人视角检视 · 建议核查配偶、子女与父母保障拼图',
        desc: '当前报告仅包含本人视角保单。家庭风险具有传染性，建议同步盘点家庭其他成员保障，坚持「先经济支柱、再配偶、后子女与长辈」的填充顺序。',
        guide: {
          product_type: '家庭保障协同规划',
          target_goal: '实现全家成员百万医疗全覆盖、大人重疾定寿足额、老人子女精准防意外防大病',
          action: '如家庭其他成员也有保单，可将多份 PDF 一并上传合并生成全家全景检视报告。',
          tag: '全家保障填充',
        },
      });
    }
  }

  // --- 类别 6：配置顺序与现金流风控 (sequence_cashflow) ---
  if (hasSavings && ((!hasProtectionIll && targets.disease.required) || !hasProtectionMed)) {
    pushInsight({
      id: 'seq-inversion',
      category: 'danger',
      level: 'danger',
      action_type: 'sequence_cashflow',
      badge: '🔴 重点预警',
      title: '配置顺序倒挂 · 基础保障未立而储蓄先行',
      desc: `在案已配置储蓄/年金险（现金价值约 ${(cv_total / 10000).toFixed(2)} 万元），但医疗或重疾基础防线存在严重缺口，一旦遭遇大病支出可能被迫退保取现造成本金损失。`,
      guide: {
        product_type: '百万医疗险 + 纯保障型重疾险',
        target_goal: '坚守「先保障后储蓄、先防守后进攻」配置顺序',
        action: '优先用小预算配齐高杠杆人身保障，筑牢健康底座后再继续进行中长期财富储备。',
        tag: '配置顺序纠偏',
      },
    });
  }

  const expiring = group.filter(p => p.满期日期 && !['终身', ''].includes(p.满期日期));
  const exp_soon = expiring.filter(p => p.满期日期 < '2027-01-01');
  if (exp_soon.length > 0) {
    const names = exp_soon.slice(0, 3).map(p => p.保险条款名称).join('、');
    pushInsight({
      id: 'seq-group-expiring',
      category: 'danger',
      level: 'danger',
      action_type: 'sequence_cashflow',
      badge: '🔴 重点预警',
      title: `${exp_soon.length} 份团体保单即将临期终止`,
      desc: `${names} 等团体保单有效期临近，到期后若雇主未续保保障将自动中断，建议提前建立个人长险无缝衔接。`,
      guide: {
        product_type: '个人终身重疾险 & 保证续保百万医疗险',
        target_goal: '建立个人独立保单矩阵，平替临期团险',
        action: '在身体健康时尽早配置个人长险锁定健康体费率，避免因离职或停保产生保障真空。',
        tag: '防保障中断',
      },
    });
  }

  const feb = monthly.filter(m => (m['保费合计'] || 0) > 0);
  if (feb.length > 0) {
    const topMonth = feb.reduce((max, cur) => (cur['保费合计'] > max['保费合计'] ? cur : max), feb[0]);
    if (topMonth['保费合计'] > 10000) {
      pushInsight({
        id: 'seq-peak-month',
        category: 'warn',
        level: 'warn',
        action_type: 'sequence_cashflow',
        badge: '🟡 关注提示',
        title: `缴费高峰月份提醒：${topMonth['月份']}`,
        desc: `${topMonth['月份']} 集中缴纳约 ${(topMonth['保费合计'] / 10000).toFixed(2)} 万元保费，建议提前预留充足流动资金，避免宽限期失效。`,
        guide: {
          product_type: '续期缴费自动备付管理',
          target_goal: '提前 30 天预留足额缴费资金',
          action: '核对代扣银行卡余额并确认开启「保费自动垫交」功能。',
          tag: '现金流管理',
        },
      });
    }
  }

  // --- 优势亮点 (positive) ---
  if (policies.length >= 2 || personal.length >= 2) {
    insights.push({
      category: 'positive',
      level: 'positive',
      badge: '🟢 优势亮点',
      title: '家庭风险防御意识前瞻 · 保单组合系统完善',
      desc: `在案已配置 ${policies.length} 份保单（个人保单 ${personal.length} 份 · 团体保单 ${group.length} 份），展现了成熟的前瞻风险管理意识。`,
    });
  }
  if (hasProtectionIll && hasProtectionMed) {
    insights.push({
      category: 'positive',
      level: 'positive',
      badge: '🟢 优势亮点',
      title: '科学配置顺序 · 基础人身防线扎实稳固',
      desc: '已成功构建百万医疗与重疾定额给付的双重健康防线，严格遵循「先保障后储蓄」配置逻辑。',
    });
  }
  if (cv_total > 30000 || paid_total > 30000) {
    insights.push({
      category: 'positive',
      level: 'positive',
      badge: '🟢 优势亮点',
      title: '财富底盘稳固 · 具备确定性储水池',
      desc: `在案保单已积累确定性现金价值约 ${(cv_total / 10000).toFixed(2)} 万元（累计已交 ${(paid_total / 10000).toFixed(2)} 万元）。`,
    });
  }

  const actionCounts = {
    trim_duplicate: 0,
    fix_beneficiary: 0,
    add_missing_type: 0,
    boost_coverage: 0,
    fill_family_gap: 0,
    sequence_cashflow: 0,
  };
  for (const it of insights) {
    if (it.action_type && actionCounts[it.action_type] !== undefined && it.level !== 'positive') {
      actionCounts[it.action_type] += 1;
    }
  }

  return {
    health_score,
    insights,
    evaluation_summary: {
      targets,
      family_matrix: familyEval.family_matrix,
      pillar_inversion: familyEval.pillar_inversion,
      missing_waiver_policies: familyEval.missing_waiver_policies,
      duplicate_audit: duplicateAudit,
      beneficiary_audit: beneficiaryAudit,
      action_counts: actionCounts,
    },
  };
}

// CLI 执行



// family.js
// 家庭多份保单检视报告合并与分析引擎



export function mergeFamilyRawReports(rawList) {
  if (!rawList || rawList.length === 0) return null;
  const isRawRiderPolicy = (p) => {
    if (!p) return false;
    if (p.is_rider === true || p.主附险 === '附加险') return true;
    if (p.is_rider === false || p.主附险 === '主险') return false;
    const name = String(p.保险条款名称 || p.条款名称 || '').trim();
    return name.startsWith('附加') || name.includes('附加');
  };
  if (rawList.length === 1) {
    const single = rawList[0];
    single.is_family = false;
    single.family_members = [{
      name: single.meta?.["客户姓名"] || "本人",
      file: single.source_file,
      policies_count: (single.insured_policies || []).filter(p => !isRawRiderPolicy(p)).length,
      personal_count: (single.insured_policies || []).filter(p => !isRawRiderPolicy(p) && p.团个 !== "团体").length,
      group_count: (single.insured_policies || []).filter(p => !isRawRiderPolicy(p) && p.团个 === "团体").length,
    }];
    return single;
  }

  const memberNames = rawList.map((r, i) => r.meta?.["客户姓名"] || `成员${i + 1}`);
  const familyName = memberNames.join(" & ");

  const combinedMeta = {
    "客户姓名": `家庭方案（${familyName}）`,
    "生成日期": rawList[0].meta?.["生成日期"] || new Date().toISOString().slice(0, 10),
    "邀请机构": rawList[0].meta?.["邀请机构"] || "友邦保险",
    "报告编号": rawList.map(r => r.meta?.["报告编号"]).filter(Boolean).join(" / "),
    "任务编号": rawList.map(r => r.meta?.["任务编号"]).filter(Boolean).join(" / "),
  };

  const familyMembers = rawList.map((r, i) => ({
    id: `member_${i + 1}`,
    name: r.meta?.["客户姓名"] || `成员${i + 1}`,
    file: (() => { try { return decodeURIComponent(r.source_file); } catch { return r.source_file; } })() || `报告${i + 1}.pdf`,
    policies_count: (r.insured_policies || []).filter(p => !isRawRiderPolicy(p)).length,
    personal_count: (r.insured_policies || []).filter(p => !isRawRiderPolicy(p) && p.团个 !== "团体").length,
    group_count: (r.insured_policies || []).filter(p => !isRawRiderPolicy(p) && p.团个 === "团体").length,
  }));

  // 合并保单列表并打上所属成员标签
  const allInsuredPolicies = [];
  rawList.forEach((r, idx) => {
    const memName = r.meta?.["客户姓名"] || `成员${idx + 1}`;
    (r.insured_policies || []).forEach(p => {
      allInsuredPolicies.push({
        ...p,
        member_name: memName,
        member_id: `member_${idx + 1}`,
      });
    });
  });

  const allApplicantPolicies = [];
  rawList.forEach((r, idx) => {
    const memName = r.meta?.["客户姓名"] || `成员${idx + 1}`;
    (r.applicant_policies || []).forEach(p => {
      allApplicantPolicies.push({
        ...p,
        member_name: memName,
        member_id: `member_${idx + 1}`,
      });
    });
  });

  const allPolicyDetails = [];
  rawList.forEach((r, idx) => {
    const memName = r.meta?.["客户姓名"] || `成员${idx + 1}`;
    (r.policy_details || []).forEach(d => {
      allPolicyDetails.push({
        ...d,
        member_name: memName,
      });
    });
  });

  // 合并年度交费曲线 (annual)
  const yearsSet = new Set();
  rawList.forEach(r => {
    (r.annual?.years || []).forEach(y => yearsSet.add(y));
  });
  const sortedYears = Array.from(yearsSet).sort((a, b) => a - b);
  const combinedAnnualValues = sortedYears.map(y => {
    let sum = 0;
    rawList.forEach(r => {
      const idx = (r.annual?.years || []).indexOf(y);
      if (idx !== -1 && r.annual?.values?.[idx]) {
        sum += r.annual.values[idx];
      }
    });
    return sum;
  });

  const combinedAnnualDetails = {};
  sortedYears.forEach(y => { combinedAnnualDetails[String(y)] = []; });
  rawList.forEach((r, idx) => {
    const memName = r.meta?.["客户姓名"] || `成员${idx + 1}`;
    (r.policy_details || []).forEach(d => {
      const feeMap = d.年度保费 || {};
      for (const [y, amt] of Object.entries(feeMap)) {
        const numAmt = parseFloat(amt) || 0;
        if (numAmt > 0) {
          if (!combinedAnnualDetails[String(y)]) combinedAnnualDetails[String(y)] = [];
          combinedAnnualDetails[String(y)].push({
            保单号: d.保单号,
            保险公司: d.公司 || '保司',
            保险条款名称: d.条款名称,
            is_rider: d.主附险 === '附加险',
            保费金额: numAmt,
            被保人: d.属性?.被保人 || memName,
            member_name: memName,
          });
        }
      }
    });
  });

  const combinedAnnual = {
    years: sortedYears,
    values: combinedAnnualValues,
    details: combinedAnnualDetails,
    "十年合计": combinedAnnualValues.slice(0, 10).reduce((a, b) => a + b, 0),
    "长期合计": combinedAnnualValues.reduce((a, b) => a + b, 0),
  };

  // 合并月度备忘录 (monthly)
  const monthMap = {};
  rawList.forEach(r => {
    const memName = r.meta?.["客户姓名"] || "成员";
    (r.monthly || []).forEach(m => {
      const mo = m.月份;
      if (!monthMap[mo]) {
        monthMap[mo] = { 月份: mo, 保费合计: 0, 明细: [] };
      }
      monthMap[mo].保费合计 += (m.保费合计 || 0);
      (m.明细 || []).forEach(item => {
        monthMap[mo].明细.push({
          ...item,
          member_name: memName,
        });
      });
    });
  });
  const sortedMonths = Object.keys(monthMap).sort().map(k => monthMap[k]);

  // 合并保单概览 KPI
  let totalPaid = 0;
  let totalCv = 0;
  rawList.forEach(r => {
    totalPaid += parseFloat(r.overview?.累计已交保费万元 || "0") || 0;
    totalCv += parseFloat(r.overview?.现金价值万元 || "0") || 0;
  });

  const combinedOverview = {
    "有效保单件数": String(allInsuredPolicies.filter(p => !isRawRiderPolicy(p)).length),
    "累计已交保费万元": totalPaid.toFixed(2),
    "现金价值万元": totalCv.toFixed(2),
    "作为投保人和被保人": String(rawList.reduce((s, r) => s + (parseInt(r.overview?.作为投保人和被保人 || "0", 10) || 0), 0)),
    "仅作为被保人": String(rawList.reduce((s, r) => s + (parseInt(r.overview?.仅作为被保人 || "0", 10) || 0), 0)),
    "仅作为投保人": String(rawList.reduce((s, r) => s + (parseInt(r.overview?.仅作为投保人 || "0", 10) || 0), 0)),
  };

  return {
    meta: combinedMeta,
    overview: combinedOverview,
    insured_policies: allInsuredPolicies,
    applicant_policies: allApplicantPolicies,
    policy_details: allPolicyDetails,
    annual: combinedAnnual,
    monthly: sortedMonths,
    coverage_summary: rawList[0]?.coverage_summary || {},
    family_list: rawList[0]?.family_list || {},
    coverage_detail: rawList[0]?.coverage_detail || {},
    future_detail: rawList[0]?.future_detail || {},
    source_file: rawList.map(r => r.source_file).filter(Boolean).join("、"),
    is_family: true,
    family_members: familyMembers,
    raw_reports: rawList,
  };
}






export function fix_filename_encoding(name) {
  if (!name) return "";
  try {
    if (name.includes("%")) {
      const decoded = decodeURIComponent(name);
      if (decoded) return decoded;
    }
  } catch {}
  try {
    const fixed = Buffer.from(name, "latin1").toString("utf8");
    if (fixed.includes("的专属保单检视报告") || /[\u4e00-\u9fa5]/.test(fixed)) {
      return fixed;
    }
  } catch {}
  return name;
}

// parse_pdf.js
// 《友邦 · 专属保单检视报告》PDF 解析器
// 把 PDF 解析为结构化 JSON（保单清单 / 保障责任 / 保费现金流 / 保单详情）。




export const POLICY_NO_RE = /[A-Za-z0-9]{2,10}\*{2,}[A-Za-z0-9]{2,10}/;
const CAT_PREFIX = ['人寿-定期寿险', '健康-医疗保险', '健康-疾病保险', '健康-护理保险', '年金-年金保险', '意外伤害保险'];
const WATERMARK_TEXTS = new Set(['友邦保险', '中国银保信', '保单检视报告', '|']);
const SECTION_HEADERS = ['您同时作为投保人和被保人的保单详情如下', '您仅是被保人的保单详情如下'];
let _GEN_DATE = null; // 报告生成日期（水印日期），解析前设置

const CJK_RADICAL_MAP = {
  '\u2EA0': '民', '\u2EC0': '⻀', '\u2EC1': '民', '\u2ED4': '门', '\u2ECB': '车', '\u2EC6': '民', '\u2EDB': '风', '\u2ED1': '长',
  '\u2EC5': '见', '\u2EC9': '贝', '\u2EDC': '飞', '\u2EE2': '马', '\u2EE5': '鱼', '\u2EE6': '鸟',
  '\u2EE8': '麦', '\u2EE9': '黄', '\u2EEC': '齐', '\u2EEE': '齿', '\u2EF0': '龙', '\u2EC6': '民',
  '\u2EC2': '角', '\u2ECA': '足', '\u2ED5': '谷', '\u2ED9': '韦', '\u2EE1': '页', '\u2EDD': '食',
  '\u2EE0': '饣', '\u2EE3': '骨', '\u2EE4': '鬼', '\u2EE7': '卤', '\u2EEA': '黾', '\u2EEB': '齐',
  '\u2EED': '齿', '\u2EEF': '龙', '\u2EF1': '龟', '\u2EF3': '龟', '\u6236': '户'
};
const CJK_RADICAL_RE = new RegExp('[' + Object.keys(CJK_RADICAL_MAP).join('') + ']', 'g');

export function normalizeCjkRadicals(s) {
  return String(s || '').normalize('NFKC').replace(CJK_RADICAL_RE, ch => CJK_RADICAL_MAP[ch] || ch);
}

export function norm(s) {
  return normalizeCjkRadicals(s).replace(/\s+/g, '');
}

export function to_num(s) {
  if (s === null || s === undefined) return null;
  const m = String(s).match(/[\d,]+\.\d{2}|[\d,]+/);
  if (!m) return null;
  return parseFloat(m[0].replace(/,/g, ''));
}

export function is_watermark(w) {
  const t = w.t.trim();
  if (t === '友邦保险') {
    // “友邦保险”既是页眉/页脚水印，也可能作为月度交费备忘录 / 保单详情中的“保险公司”公司名出现。
    // 仅当处于固定水印坐标（页眉 x≈65,y≈184；页脚 x≈327,y≈580）时才过滤，表格中的公司名需保留。
    if (Math.abs(w.x0 - 65) < 10 && Math.abs(w.y0 - 184) < 10) return true;
    if (Math.abs(w.x0 - 327) < 10 && Math.abs(w.y0 - 580) < 10) return true;
    return false;
  }
  if (WATERMARK_TEXTS.has(t)) return true;
  if (w.y0 > 735) return true; // 页脚
  if (/^\d{2}:\d{2}:\d{2}$/.test(t)) return true;
  if (/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(t)) return true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(t) && _GEN_DATE && t === _GEN_DATE) return true;
  if (_GEN_DATE && t.includes(_GEN_DATE)) return true;
  return false;
}

function mergeWords(rawItems, maxGap = 2.5) {
  // 过滤水印与空项
  const items = rawItems.filter(i => i.t && i.t.trim() && !is_watermark(i));
  items.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);

  const lines = [];
  for (const item of items) {
    let placed = false;
    for (const line of lines) {
      const last = line[line.length - 1];
      if (Math.abs(item.y0 - last.y0) < 4) {
        line.push(item);
        placed = true;
        break;
      }
    }
    if (!placed) {
      lines.push([item]);
    }
  }

  const merged = [];
  for (const line of lines) {
    line.sort((a, b) => a.x0 - b.x0);
    let cur = null;
    for (const item of line) {
      if (!cur) {
        cur = { ...item };
        continue;
      }
      // 如果当前 item 与前一个 item 水平紧挨（间距 <= maxGap），合并
      if (item.x0 - cur.x1 <= maxGap && item.x0 >= cur.x0) {
        cur.t += item.t;
        cur.x1 = Math.max(cur.x1, item.x1);
        cur.y0 = Math.min(cur.y0, item.y0);
        cur.y1 = Math.max(cur.y1, item.y1);
      } else {
        merged.push(cur);
        cur = { ...item };
      }
    }
    if (cur) merged.push(cur);
  }
  merged.sort((a, b) => {
    const dy = Math.round(a.y0 * 10) / 10 - Math.round(b.y0 * 10) / 10;
    if (Math.abs(dy) > 1.5) return dy;
    return a.x0 - b.x0;
  });
  return merged;
}

export async function readPageTextContent(page) {
  const canAsyncIter = typeof ReadableStream !== 'undefined' &&
    ReadableStream.prototype &&
    typeof ReadableStream.prototype[Symbol.asyncIterator] === 'function';

  async function readViaStream() {
    const stream = page.streamTextContent();
    const reader = stream.getReader();
    const textContent = { items: [], styles: Object.create(null), lang: null };
    try {
      while (true) {
        const res = await reader.read();
        if (!res || res.done) break;
        const chunk = res.value;
        if (!chunk) continue;
        if (textContent.lang === null && chunk.lang !== undefined) textContent.lang = chunk.lang;
        if (chunk.styles) Object.assign(textContent.styles, chunk.styles);
        if (Array.isArray(chunk.items) && chunk.items.length) textContent.items.push(...chunk.items);
      }
    } finally {
      try { reader.releaseLock(); } catch {}
    }
    return textContent;
  }

  if (!canAsyncIter && typeof page?.streamTextContent === 'function') {
    return readViaStream();
  }

  try {
    return await page.getTextContent();
  } catch (err) {
    if (typeof page?.streamTextContent === 'function') {
      return readViaStream();
    }
    throw err;
  }
}

export async function words_of(page) {
  const viewport = page.getViewport({ scale: 1.0 });
  const textContent = await readPageTextContent(page);
  const rawItems = [];

  for (const item of textContent.items) {
    const str = stripControlChars(normalizeCjkRadicals(item.str || ''));
    if (!str) continue;
    const tx = item.transform[4];
    const ty = item.transform[5];
    const width = item.width;
    const height = item.height || Math.abs(item.transform[3]) || 10;
    const y0 = viewport.height - ty - height;
    const y1 = viewport.height - ty;

    rawItems.push({
      x0: tx,
      y0,
      x1: tx + width,
      y1,
      t: str,
    });
  }

  return mergeWords(rawItems);
}

export async function page_text(page) {
  const textContent = await readPageTextContent(page);
  return textContent.items.map(i => normalizeCjkRadicals(i.str || '')).join(' ');
}

export async function find_pages(doc, keyword) {
  const res = [];
  for (let i = 0; i < doc.numPages; i++) {
    const page = await doc.getPage(i + 1);
    const txt = await page_text(page);
    if (norm(txt).includes(norm(keyword))) {
      res.push(i);
    }
  }
  return res;
}

export function split_category(text) {
  for (const p of CAT_PREFIX) {
    if (text.startsWith(p)) {
      return [p, text.slice(p.length)];
    }
  }
  return [text, ''];
}

export function cols_of(cx, boundaries) {
  let col = 0;
  for (const b of boundaries) {
    if (cx >= b) col++;
  }
  return col;
}

export function header_line(words, headers) {
  const cand = words.filter(w => headers.includes(w.t.trim()));
  if (!cand.length) return null;
  const by_y = {};
  for (const w of cand) {
    const yKey = Math.round(w.y0 / 3);
    if (!by_y[yKey]) by_y[yKey] = [];
    by_y[yKey].push(w);
  }
  for (const group of Object.values(by_y)) {
    const found = {};
    for (const w of group) {
      found[w.t.trim()] = (w.x0 + w.x1) / 2;
    }
    if (headers.every(h => h in found)) {
      return [Math.min(...group.map(w => w.y0)), found];
    }
  }
  return null;
}

export async function table_columns(page, headers) {
  const words = await words_of(page);
  const hl = header_line(words, headers);
  if (!hl) return null;
  const [header_y, xs] = hl;
  const order = headers.map(h => xs[h]);
  const boundaries = [];
  for (let i = 0; i < order.length - 1; i++) {
    boundaries.push((order[i] + order[i + 1]) / 2);
  }
  return [header_y, boundaries, words];
}

export function join_cells(cells, sep = '') {
  return (cells || []).map(w => w.t.trim()).filter(Boolean).join(sep);
}

export function clean_person_name(s) {
  if (!s) return "";
  let clean = String(s).trim();
  if (clean.includes("*软(中国)有限公司")) return "*软(中国)有限公司";
  if (clean.includes("*际商业机器")) return "*际商业机器(中国)投资有限公司";
  if (clean.includes("*圳地瓜机器人")) return "*圳地瓜机器人有限公司";
  
  // 过滤包含大段宣传语的噪音
  clean = clean.replace(/<条款名称>[^]*$/, "");
  clean = clean.replace(/^保险为您构筑[^]*?(?=[*\u4e00-\u9fa5]{2,})/, "");
  clean = clean.replace(/打造全面[^]*$/, "");
  clean = clean.replace(/友邦人寿[^]*$/, "");
  clean = clean.replace(/家庭[⻛风]险屏障[^]*$/, "");
  
  // 过滤包含标点符号的非人名/非机构名长句或营销口号
  if (/[，,。；;！!？?\n\r]/.test(clean)) return "";
  if (/(守护|屏障|身心健康|安宁|陪伴|不确定|美好生活|保险理念|品牌|全面保障|致力于|为您|打造|构筑|方案|报告|温馨提示|免责声明)/.test(clean)) return "";
  if (clean.length > 25) return "";

  return clean.trim();
}

export function fix_category(row, person_key) {
  let cat = row['险种类别'] || '';
  let per = row[person_key] || '';

  // 特殊情况修复：IBM 医疗险
  if (per.includes("*际商业机器") || cat.includes("*际商业机器")) {
    row['险种类别'] = "健康-医疗保险";
    row[person_key] = "*际商业机器(中国)投资有限公司";
    return;
  }

  const joined = cat + per;
  let matchedCat = null;
  for (const p of CAT_PREFIX) {
    if (joined.startsWith(p)) {
      matchedCat = p;
      row['险种类别'] = p;
      row[person_key] = clean_person_name(joined.slice(p.length) || per);
      return;
    }
  }

  // 尝试按包含匹配
  for (const p of CAT_PREFIX) {
    if (cat.includes(p)) {
      row['险种类别'] = p;
      row[person_key] = clean_person_name(per);
      return;
    }
  }

  row['险种类别'] = cat;
  row[person_key] = clean_person_name(per);
}

export async function parse_policy_list(page, headers, person_col_label = null) {
  const tc = await table_columns(page, headers);
  if (!tc) return [];
  const [header_y, boundaries, words] = tc;
  const name_col_idx = headers.findIndex(h => h.includes('条款名称'));
  const name_col = name_col_idx >= 0 ? name_col_idx : 1;
  const lo = name_col === 0 ? 0 : boundaries[name_col - 1];
  const hi = name_col < boundaries.length ? boundaries[name_col] + 15 : 1e9;

  const name_words = words.filter(w => w.y0 > header_y && ((w.x0 + w.x1) / 2 >= lo) && ((w.x0 + w.x1) / 2 < hi));
  name_words.sort((a, b) => a.y0 - b.y0);

  const starts = [];
  let last_y = null;
  for (const w of name_words) {
    if (last_y === null || w.y0 - last_y > 14) {
      starts.push(w.y0);
    }
    last_y = w.y0;
  }

  const rows = [];
  for (let k = 0; k < starts.length; k++) {
    const s = starts[k];
    const y0 = s - 13;
    const y1 = k + 1 < starts.length ? starts[k + 1] - 9 : s + 70;
    const cells = {};
    let marked = false;
    for (const w of words) {
      if (w.y0 >= y0 && w.y0 < y1) {
        if (w.t.includes('※')) {
          marked = true;
        }
        const col = cols_of((w.x0 + w.x1) / 2, boundaries);
        if (col < headers.length) {
          if (!cells[col]) cells[col] = [];
          cells[col].push(w);
        }
      }
    }
    const row = {};
    headers.forEach((h, i) => {
      row[h] = join_cells(cells[i]).replace(/※/g, '').trim();
    });
    row['可解读'] = marked;
    if (headers.includes('险种类别')) {
      const person_key = person_col_label || (headers.includes('被保人') ? '被保人' : '投保人');
      fix_category(row, person_key);
    }
    rows.push(row);
  }

  const name_key = headers.find(h => h.includes('条款名称'));

  // 1. 先对每一行独立提取保单号与公司名（分割「保单信息」为公司名与保单号两部分）
  for (const r of rows) {
    let info = stripControlChars(r['保单信息'] || '');
    let name = stripControlChars(r[name_key] || '');
    r[name_key] = name;
    // 部分 PDF 把“保单号 + 条款名第二行”合并成同一文本项（如“P000**2108终身寿险(分红型)”），
    // 导致保单号被并入条款名。这里先从条款名中剥离出保单号。
    const nameNum = name.match(POLICY_NO_RE);
    if (nameNum) {
      name = name.replace(POLICY_NO_RE, '');
      r[name_key] = name;
    }
    const mm = info.match(POLICY_NO_RE);
    const policyNo = mm ? mm[0] : (nameNum ? nameNum[0] : '');
    const compPart = stripControlChars(mm ? info.slice(0, mm.index) : info).trim();
    r._rawCompPart = compPart.replace(/[\d\s\-—_#*]+/g, '').trim();
    if (policyNo) {
      r['保单号'] = policyNo;
      r['公司'] = cleanCompanyName(r['公司'] || compPart, name);
      // 保单号原本粘连在条款名而非保单信息时，回填到保单信息，保持“公司 保单号”结构
      if (nameNum && !mm && info && !info.includes(policyNo)) {
        r['保单信息'] = `${info} ${policyNo}`.trim();
      }
    } else {
      r['保单号'] = r['保单号'] || '';
      r['公司'] = cleanCompanyName(r['公司'] || info, name);
    }
  }

  // 中意团体合并单元格修正：组内多行共用一个公司/保单号
  let i = 0;
  while (i < rows.length) {
    const r = rows[i];
    if (r['团个'] === '团体' && (r[name_key] || '').startsWith('中意')) {
      let j = i;
      while (j < rows.length && rows[j]['团个'] === '团体' && (rows[j][name_key] || '').startsWith('中意')) {
        j++;
      }
      const grp = rows.slice(i, j);
      let num = '';
      for (const g of grp) {
        if (g['保单号']) num = g['保单号'];
      }
      for (const g of grp) {
        g['公司'] = '中意人寿';
        g['保单号'] = num || '';
        g['保单信息'] = num ? `中意人寿 ${num}` : '中意人寿';
      }
      i = j;
    } else {
      i++;
    }
  }

  // 2. 主险与附加险关联分组（合并单元格整合、折行保司拼接与多行继承）：
  // 在保单检视清单中，一个主险与其后续附属的附加险构成同一张保单，共享同一保单号与保险公司
  let group = [];
  const flushGroup = (grp) => {
    if (!grp.length) return;
    let sharedPolicyNo = '';
    let sharedCompany = '';
    for (const item of grp) {
      if (item['保单号'] && !sharedPolicyNo) sharedPolicyNo = item['保单号'];
    }

    // 尝试拼接组内折行拆分的保司名称（如主险行“中信保诚人” + 附加险行“寿”）
    let stitchedCompany = '';
    const rawParts = grp.map(it => it._rawCompPart || '').filter(Boolean);
    if (rawParts.length >= 2) {
      let baseRaw = rawParts[0];
      let hasSuffix = false;
      for (let idx = 1; idx < rawParts.length; idx++) {
        if (isCompanyWrapSuffix(rawParts[idx])) {
          baseRaw += rawParts[idx];
          hasSuffix = true;
        } else {
          break;
        }
      }
      if (hasSuffix) {
        const cleanedStitched = cleanCompanyName(baseRaw, grp[0]?.[name_key] || '');
        if (cleanedStitched && !isJunkCompanyName(cleanedStitched)) {
          stitchedCompany = cleanedStitched;
        }
      }
    }

    if (stitchedCompany) {
      sharedCompany = stitchedCompany;
    } else {
      for (const item of grp) {
        if (item['公司'] && !isJunkCompanyName(item['公司'])) {
          sharedCompany = item['公司'];
          break;
        }
      }
    }
    if (!sharedCompany) {
      for (const item of grp) {
        const inferred = cleanCompanyName('', item[name_key]);
        if (inferred && !isJunkCompanyName(inferred)) {
          sharedCompany = inferred;
          break;
        }
      }
    }

    for (const item of grp) {
      if (!item['保单号'] && sharedPolicyNo) item['保单号'] = sharedPolicyNo;
      const curComp = item['公司'] || '';
      const isRiderRow = item['主附险'] === '附加险' || (!item['主附险'] && ((item[name_key] || '').includes('附加') || (item[name_key] || '').startsWith('附加')));
      if (sharedCompany && (!curComp || isJunkCompanyName(curComp) || (sharedCompany !== curComp && (sharedCompany.startsWith(curComp) || isRiderRow)))) {
        item['公司'] = sharedCompany;
      } else if (isJunkCompanyName(curComp)) {
        item['公司'] = '';
      }
      if (item['公司'] && item['保单号']) {
        item['保单信息'] = `${item['公司']} ${item['保单号']}`;
      } else if (item['公司']) {
        item['保单信息'] = item['公司'];
      } else if (item['保单号']) {
        item['保单信息'] = item['保单号'];
      }
      delete item._rawCompPart;
    }
  };

  for (let k = 0; k < rows.length; k++) {
    const r = rows[k];
    const name = r[name_key] || '';
    const isMain = r['主附险'] === '主险' || (!r['主附险'] && !name.includes('附加') && !name.startsWith('附加'));
    if (isMain && group.length > 0) {
      flushGroup(group);
      group = [];
    }
    group.push(r);
  }
  if (group.length > 0) {
    flushGroup(group);
  }

  for (const r of rows) {
    delete r._rawCompPart;
  }

  return rows.filter(r => {
    const name = r[name_key] || '';
    const info = r['保单信息'] || r['公司'] || '';
    // 过滤页底宣传标语与附注误判
    if (name.includes("打造全面") || name.includes("构筑安心") || name.includes("条款名称") || name.includes("品牌理念")) return false;
    if (name.includes("保单件数") || info.includes("保单件数") || name.includes("已交保费")) return false;
    if (info.includes("打造全面") || info.includes("构筑安心") || info.includes("条款名称")) return false;
    if (!r['保单号'] && !r['公司'] && !r['险种类别']) return false;
    // 必须有保单名或保司
    if (!name.trim()) return false;
    return true;
  });
}

// ---------------- 各章节解析 ----------------

export async function parse_meta(doc, originalName = null) {
  const page = await doc.getPage(1);
  const t = await page_text(page);
  const grab = (label) => {
    const re = new RegExp(label + '\\s*[:：]?\\s*([^\\n\\r]+?)(?=\\s*(?:任务编号|报告编号|生\\s*成\\s*日\\s*期|客\\s*[戶户]\\s*姓名|邀请机构|邀\\s*请\\s*人|$))');
    const m = t.match(re);
    return m ? m[1].replace(/\s+/g, " ").trim() : null;
  };
  const fixedName = fix_filename_encoding(originalName);
  const realName = extract_client_name(fixedName);
  return {
    '任务编号': grab('任务编号'),
    '报告编号': grab('报告编号'),
    '生成日期': grab('生\\s*成\\s*日\\s*期'),
    '客户姓名': realName || grab('客\\s*[戶户]\\s*姓名') || '客户',
    '邀请机构': grab('邀请机构'),
    '邀请人': grab('邀\\s*请\\s*人'),
  };
}

export async function parse_overview(doc) {
  const pages = await find_pages(doc, '保单概览');
  for (const pi of pages) {
    const page = await doc.getPage(pi + 1);
    const t = norm(await page_text(page));
    if (/\d+件有效保单件数/.test(t)) {
      const grab = (...pats) => {
        for (const p of pats) {
          const m = t.match(new RegExp(p));
          if (m) return m[1];
        }
        return null;
      };
      return {
        '有效保单件数': grab('(\\d+)件有效保单件数'),
        '仅作为投保人': grab('(\\d+)件仅作为投保人'),
        '仅作为被保人': grab('(\\d+)件仅作为被保人'),
        '作为投保人和被保人': grab('(\\d+)件作为投保人和被保人'),
        '累计已交保费万元': grab('累计已交保费([\\d.]+)万元', '([\\d.]+)万元累计已交保费'),
        '现金价值万元': grab('现金价值([\\d.]+)万元'),
        '累计红利万元': grab('累计红利([\\d.]+)万元'),
        '账户价值万元': grab('[账帳][户戶]价值([\\d.]+)万元'),
      };
    }
  }
  return {};
}

function backfillCrossPageRiders(rows) {
  let lastMain = null;
  for (const r of rows) {
    const name = String(r['保险条款名称'] || r['条款名称'] || '').trim();
    const isRider = r['主附险'] === '附加险' || (!r['主附险'] && (name.includes('附加') || name.startsWith('附加')));
    if (!isRider) {
      lastMain = r;
      continue;
    }
    if (!lastMain) continue;
    if (!r['保单号'] && lastMain['保单号']) r['保单号'] = lastMain['保单号'];
    if ((!r['公司'] || isJunkCompanyName(r['公司'])) && lastMain['公司'] && !isJunkCompanyName(lastMain['公司'])) {
      r['公司'] = lastMain['公司'];
    }
    if (r['公司'] && r['保单号']) {
      r['保单信息'] = `${r['公司']} ${r['保单号']}`;
    }
  }
  return rows;
}

export async function parse_insured_list(doc) {
  const headers = ['保单信息', '保险条款名称', '团个', '险种类别', '投保人', '生效日期', '满期日期', '主附险'];
  const pages = await find_pages(doc, '被保人视图');
  let rows = [];
  for (const i of pages) {
    let pi = i;
    while (pi < doc.numPages) {
      const page = await doc.getPage(pi + 1);
      const pageRows = await parse_policy_list(page, headers, '投保人');
      if (!pageRows.length) break;
      rows = rows.concat(pageRows);
      pi++;
    }
    if (rows.length) return backfillCrossPageRiders(rows);
  }
  return [];
}

export async function parse_applicant_list(doc) {
  const headers = ['保单信息', '保险条款名称', '团个', '险种类别', '被保人', '生效日期', '满期日期', '主附险', '累计交费'];
  let pages = await find_pages(doc, '投保人视图');
  if (!pages.length) pages = await find_pages(doc, '作为投保人');
  let rows = [];
  for (const i of pages) {
    let pi = i;
    while (pi < doc.numPages) {
      const page = await doc.getPage(pi + 1);
      const pageRows = await parse_policy_list(page, headers, '被保人');
      if (!pageRows.length) break;
      rows = rows.concat(pageRows);
      pi++;
    }
    if (rows.length) break;
  }
  return backfillCrossPageRiders(rows);
}

export async function parse_monthly(doc) {
  const headers = ['月份', '保单号', '保险公司', '保费金额', '保费合计'];
  const pages = await find_pages(doc, '月度交费备忘录');
  for (const i of pages) {
    const page = await doc.getPage(i + 1);
    const tc = await table_columns(page, headers);
    if (!tc) continue;
    const [header_y, boundaries, words] = tc;
    const month_re = /^20\d{2}年\d+月$/;
    const months = words.filter(w => w.y0 > header_y && month_re.test(w.t));
    months.sort((a, b) => a.y0 - b.y0);
    const out = [];
    for (let k = 0; k < months.length; k++) {
      const m = months[k];
      // 行 y 可能略高于其月份表头（PDF 行渲染偏移，如 2026年10月的 03**57 行绘制在表头上方 ~18px）。
      // 因此以“月份表头 y - 20”为起点、下一个月份表头 y - 20 为终点，兼容该偏移。
      const y0 = m.y0 - 20;
      const y1 = k + 1 < months.length ? months[k + 1].y0 - 20 : m.y0 + 45;
      const row = { '月份': m.t, '明细': [] };
      for (const w of words) {
        if (w.y0 >= y0 && w.y0 < y1) {
          const cx = (w.x0 + w.x1) / 2;
          const col = cols_of(cx, boundaries);
          if (col === 0) continue;
          if (col === 1) {
            row['保单号'] = w.t;
          } else if (col === 2) {
            row['保险公司'] = w.t;
          } else if (col === 3) {
            const amt = to_num(w.t) || 0;
            if (amt > 0) {
              row['明细'].push({
                '保单号': row['保单号'] || '',
                '保险公司': row['保险公司'] || '',
                '保费金额': amt,
              });
            }
          } else if (col === 4) {
            row['保费合计'] = to_num(w.t) || 0;
          }
        }
      }
      row['保费金额'] = row['明细'].reduce((sum, d) => sum + d['保费金额'], 0);
      if (row['保费合计'] === undefined) row['保费合计'] = row['保费金额'];
      if (!row['保单号']) row['保单号'] = '-';
      if (!row['保险公司']) row['保险公司'] = '-';
      out.push(row);
    }
    if (out.length) return out;
  }
  return [];
}

export async function parse_annual(doc) {
  const pages = await find_pages(doc, '未来年度交费明细');
  for (const i of pages) {
    const page = await doc.getPage(i + 1);
    const t = await page_text(page);
    const m = t.match(/年度待交费金额合计为\s*([\d,]+\.\d{2})/);
    const total10 = m ? to_num(m[1]) : null;

    const words = await words_of(page);
    const yearWords = words.filter(w => /^(20\d{2})年$/.test(w.t));
    if (yearWords.length < 5) continue;
    const yearMin = Math.min(...yearWords.map(w => w.y0));
    const yearMax = Math.max(...yearWords.map(w => w.y0));

    // 只取“未来10年”表格区域内的金额（含 0.00，首年可能已过交费期记 0），
    // 排除表头“十年合计”与下方“长期合计”（均不在该 y 区间内）
    const valWords = words.filter(w => /^[\d,]+\.\d{2}$/.test(w.t)
      && w.y0 >= yearMin - 10 && w.y0 <= yearMax + 45
      && !w.t.includes(String(total10)));

    const years = yearWords.map(w => parseInt(w.t.match(/^(20\d{2})年$/)[1], 10)).sort((a, b) => a - b);
    const vals = [];
    for (const vw of valWords) {
      const num = to_num(vw.t);
      if (num !== null && num !== total10) {
        vals.push(num);
      }
    }

    if (years.length >= 5 && vals.length >= 5) {
      const slicedYears = years.slice(0, 10);
      const slicedVals = vals.slice(0, 10);
      const m2 = norm(t).match(/未来各年度待交费金额合计为([\d,]+\.\d{2})/);
      return {
        years: slicedYears,
        values: slicedVals,
        '十年合计': total10 || slicedVals.reduce((a, b) => a + b, 0),
        '长期合计': m2 ? to_num(m2[1]) : null,
        '十年合计确认': slicedVals.reduce((a, b) => a + b, 0),
      };
    }
  }
  return {};
}

export async function parse_policy_details(doc) {
  const pages_idx = await find_pages(doc, '保单号：');
  if (!pages_idx.length) return [];
  const lo = Math.min(...pages_idx);
  const hi = Math.max(...pages_idx) + 1;
  const blocks = [];
  let cur = null;
  let last_section = null;

  for (let pi = lo; pi <= Math.min(hi, doc.numPages - 1); pi++) {
    const page = await doc.getPage(pi + 1);
    const words = await words_of(page);
    for (const w of words) {
      const t = w.t.trim();
      if (SECTION_HEADERS.some(sh => norm(t).includes(norm(sh)))) {
        last_section = t.includes('投保人') ? '投保人+被保人' : '仅被保人';
        cur = null;
        continue;
      }
      const m = t.match(/保单号[：:](.+)$/);
      if (m) {
        cur = {
          '保单号': m[1].trim(),
          '公司': '',
          '个人团体': '',
          '主附险': '',
          '条款名称': '',
          '可解读': false,
          '身故受益人': '',
          '属性': {},
          '保障责任': [],
          '年度保费': {},
          '已交保费合计': null,
          '待交保费合计': null,
          section: last_section,
          _words: [],
        };
        blocks.push(cur);
        continue;
      }
      if (cur !== null) {
        cur._words.push({ ...w, _page: pi });
      }
    }
  }

  for (const b of blocks) {
    _parse_policy_block(b);
    delete b._words;
  }
  return blocks;
}

// 同一保单号块内跨页坐标归一（每页高度 < 1000，页码×1000 + y 保证全局单调）
const PAGE_GAP = 1000;
function _gpage(w) {
  return (w._page || 0) * PAGE_GAP + w.y0;
}
function _clean(t) {
  return String(t || '').replace(/[\x00-\x1f]/g, '').trim();
}

// 将保单号块拆分为「主险 + 附加险」子项，附加险与主险在同一保单下（同保单号）
function _split_policy_items(ws, baseGy) {
  const titles = [];
  for (const w of ws) {
    const t = _clean(w.t);
    if ((t === '主险' || t === '附加险') && w.x0 >= 78 && w.x0 <= 110) {
      titles.push({ gy: _gpage(w), type: t });
    }
  }
  titles.sort((a, b) => a.gy - b.gy);
  if (!titles.length) {
    // 异常版式（未识别到主/附标签）：整块按一个主险处理
    return [{ type: '主险', gy: null, baseGy, words: ws }];
  }
  const items = [];
  for (let i = 0; i < titles.length; i++) {
    const y0 = titles[i].gy - 14; // 标题行（条款名称/身故受益人）位于标签行上方，往前多取一段
    const y1 = i + 1 < titles.length ? titles[i + 1].gy - 14 : Infinity;
    items.push({ type: titles[i].type, gy: titles[i].gy, words: ws.filter(w => _gpage(w) >= y0 && _gpage(w) < y1) });
  }
  return items;
}

// 解析单个主险/附加险子项
function _parse_policy_item(item) {
  const out = { 主附险: item.type };
  const ws = item.words || [];
  let titleWords;
  if (item.gy === null) {
    // 无标签回退：取保单号标题行下方的条款名区域
    const headerPage = Math.floor(item.baseGy / PAGE_GAP);
    const headerY = item.baseGy % PAGE_GAP;
    titleWords = ws.filter(w => w._page === headerPage && w.y0 >= headerY + 10 && w.y0 <= headerY + 55);
  } else {
    titleWords = ws.filter(w => _gpage(w) >= item.gy - 10 && _gpage(w) <= item.gy + 8);
  }

  // 条款名称：标题行 x∈[122,410]（※ 可能并入名称 token，需剥离而非排除）
  const nameParts = titleWords
    .filter(w => w.x0 >= 122 && w.x0 <= 410)
    .sort((a, b) => a.x0 - b.x0)
    .map(w => _clean(w.t).replace(/※/g, ''))
    .filter(Boolean);
  out['条款名称'] = nameParts.join('').trim();

  out['可解读'] = titleWords.some(w => w.t.includes('※'));

  // 身故受益人：标题行右侧 x>=425 的「身故受益人 + 值」（法定/指定等）
  const rightText = titleWords
    .filter(w => w.x0 >= 425)
    .sort((a, b) => a.x0 - b.x0)
    .map(w => _clean(w.t))
    .join('');
  let ben = '';
  const mBen = rightText.match(/身故受益人(.+)$/);
  if (mBen) ben = mBen[1].trim();
  else if (rightText.includes('身故受益人')) ben = rightText.replace(/身故受益人/, '').trim();
  out['身故受益人'] = ben;

  // 属性：• 键:值
  const attrs = {};
  const attr_re = /^[•·\s]*(被保人|投保人|险种类别|生效日期|满期日期|已交保费|现金价值|[账帳][户戶]价值|累计红利|交费频率|交费期间|身故受益人|受益人)[：:](.+)$/;
  for (const w of ws) {
    const cleanT = _clean(w.t);
    const mm = cleanT.match(attr_re);
    if (mm) {
      let key = mm[1];
      if (/[账帳][户戶]价值/.test(key)) key = '账户价值';
      const val = mm[2].trim();
      attrs[key] = val;
      if (key === '身故受益人' || key === '受益人') out['身故受益人'] = val;
    }
  }
  out['属性'] = attrs;

  // 保障责任（本项表格：序号/责任/金额，支持跨 token 换行名称、带*及区间金额）
  const texts = ws.map(w => _clean(w.t));
  const duties = [];
  const isDutyAmt = (s) => /^[\d,]+\.\d{2}\*?(?:[-~～—][\d,]+\.\d{2}\*?)?$/.test(s)
    || /^[\d,]{3,}\*?$/.test(s)
    || s === '是' || s === '-' || s === '—';
  let i = 0;
  while (i < texts.length) {
    if (/^\d{2}$/.test(texts[i])) {
      const seq = texts[i];
      let matched = false;
      for (let span = 1; span <= 3 && i + 1 + span < texts.length; span++) {
        const amtCandidate = texts[i + 1 + span];
        if (isDutyAmt(amtCandidate)) {
          const dutyParts = texts.slice(i + 1, i + 1 + span).filter(Boolean);
          const duty = dutyParts.join('');
          if (duty && !/^\d{2}$/.test(duty)) {
            duties.push({
              '序号': seq,
              '责任': duty,
              '金额': amtCandidate === '是' ? undefined : amtCandidate,
            });
            i += 2 + span;
            matched = true;
            break;
          }
        }
      }
      if (matched) continue;
    }
    i++;
  }
  out['保障责任'] = duties;
  return out;
}

function _parse_policy_block(b) {
  const ws = b._words || [];
  if (!ws.length) return;
  const baseGy = Math.min(...ws.map(w => _gpage(w)));

  // 保单号标题行：右侧公司名 + 中间个人/团体
  for (const w of ws) {
    if (Math.abs(_gpage(w) - baseGy) < 6 && w.x0 > 360) {
      b['公司'] = _clean(w.t);
    }
    if (Math.abs(_gpage(w) - baseGy) < 8 && 140 < w.x0 && w.x0 < 220) {
      b['个人团体'] = _clean(w.t);
    }
  }

  // 拆分为主险/附加险子项，并保持附加险与主险的关联
  const items = _split_policy_items(ws, baseGy);
  const parsed = items.map(it => _parse_policy_item(it));

  const main = parsed.find(s => s['主附险'] === '主险') || parsed[0] || {};
  b['主附险'] = main['主附险'] || '主险';
  b['条款名称'] = main['条款名称'] || '';
  b['可解读'] = parsed.some(s => s['可解读']);
  b['身故受益人'] = main['身故受益人'] || '';
  b['属性'] = main['属性'] || {};
  // 顶层保障责任保持汇总（兼容下游分析），各子项明细见「保障项」
  b['保障责任'] = parsed.reduce((acc, s) => acc.concat(s['保障责任'] || []), []);

  const mainName = main['条款名称'] || '';
  b['保障项'] = parsed;
  b['附加险'] = parsed
    .filter(s => s['主附险'] === '附加险')
    .map(s => ({
      '保单号': b['保单号'],
      '主险条款名称': mainName,
      '主险保单号': b['保单号'],
      '主附险': '附加险',
      '条款名称': s['条款名称'],
      '险种类别': s['属性']?.['险种类别'] || '',
      '身故受益人': s['身故受益人'] || '',
      '可解读': s['可解读'],
      '保障责任': s['保障责任'] || [],
    }));

  // 各年度待交保费表 & 合计（整张保单维度）
  const texts = ws.map(w => _clean(w.t));
  const annualObj = {};
  for (let idx = 0; idx < texts.length; idx++) {
    if (texts[idx] === '年度') {
      const yrs = [];
      let j = idx + 1;
      while (j < texts.length && yrs.length < 5) {
        const ym = texts[j].match(/^(20\d{2})年$/);
        if (ym) {
          yrs.push(parseInt(ym[1], 10));
        } else if (texts[j] === '保费' || texts[j] === '年度') {
          break;
        }
        j++;
      }
      while (j < texts.length && texts[j] !== '保费') {
        j++;
      }
      if (texts[j] === '保费') {
        let k = j + 1;
        const vals = [];
        while (k < texts.length && vals.length < yrs.length) {
          if (/^[\d,]+\.\d{2}$/.test(texts[k])) {
            vals.push(to_num(texts[k]));
          } else if (texts[k] === '年度' || texts[k] === '主险' || texts[k] === '附加险' || texts[k] === '序号' || texts[k].startsWith('保单')) {
            break;
          }
          k++;
        }
        yrs.forEach((yr, i) => {
          if (vals[i] !== undefined) {
            annualObj[yr] = vals[i];
          }
        });
      }
    }
  }
  b['年度保费'] = annualObj;

  for (const w of ws) {
    const mm1 = w.t.match(/保单已交保费合计[：:]([\d,]+\.\d{2})/);
    if (mm1) b['已交保费合计'] = to_num(mm1[1]);
    const mm2 = w.t.match(/保单待交保费合计[：:]([\d,]+\.\d{2})/);
    if (mm2) b['待交保费合计'] = to_num(mm2[1]);
  }
}

export async function parse_family_list(doc) {
  const pages = await find_pages(doc, '为家庭成员投保清单');
  let totalCount = null;
  let totalPaid = null;
  let rows = [];
  for (const i of pages) {
    const page = await doc.getPage(i + 1);
    const t = await page_text(page);
    const mm = t.match(/保单件数\s*(\d+)\s*件/);
    const m2 = t.match(/已交保费\s*([\d,]+\.\d{2})\s*元/);
    if (mm && totalCount === null) totalCount = parseInt(mm[1], 10);
    if (m2 && totalPaid === null) totalPaid = to_num(m2[1]);

    const pageRows = await parse_policy_list(page, ['保单信息', '保单条款名称', '被保人'], '被保人');
    rows = rows.concat(pageRows);
  }
  if (rows.length || totalCount !== null) {
    return {
      '保单件数': totalCount,
      '已交保费': totalPaid,
      rows,
    };
  }
  return {};
}

// 保障责任二级项 → 一级维度归类（按名称语义）
function match_dim2(name) {
  if (!name) return '其他责任';
  if (name.includes('身故')) return '身故责任';
  if (name.includes('全残') || name.includes('高残')) return '全残/高残责任';
  if (name.includes('伤残')) return '伤残责任';
  if (name.includes('医疗') || /(特药|药品|质子|重离子|住院|门诊|急诊|津贴)/.test(name)) return '医疗责任';
  if (!name.includes('豁免') && /(重大|重度|重症|中症|中度|轻症|轻度|特定|少儿|罕见)?疾病|重疾|恶性肿瘤|癌症|原位癌|极早期/.test(name)) return '疾病责任';
  if (/^(满期保险金|年金|关爱金|祝寿金|生存金|红利|分红|特别保险金|教育金)/.test(name)) return '生存金责任';
  return '其他责任';
}

// 三级项 → 二级项归类（名称前缀优先，位置兜底）
function match_dim3(二级名, 三级名) {
  const main = 二级名.split('-')[0]; // 如 “恶性肿瘤医疗-费用补偿” → “恶性肿瘤医疗”
  if (main && 三级名.startsWith(main)) return true;
  return false;
}

// 按视觉行把 words 归组（同 y±5 视为同一行），并按表格列划分
function group_rows(header_y, boundaries, words, headerWords) {
  const rows = [];
  for (const w of words) {
    if (w.y0 < header_y - 2) continue;
    const t = w.t.trim();
    if (!t || headerWords.has(t)) continue;
    const cx = (w.x0 + w.x1) / 2;
    const col = cols_of(cx, boundaries);
    let row = null;
    for (const r of rows) {
      if (Math.abs(r.y - w.y0) < 5) {
        row = r;
        break;
      }
    }
    if (!row) {
      row = { y: w.y0, col0: '', col1: '', col2: '', col3: '' };
      rows.push(row);
    }
    const key = `col${col}`;
    row[key] = row[key] ? row[key] + t : t;
  }
  return rows;
}

export async function parse_coverage_summary(doc) {
  const top_names = new Set(['身故责任', '全残/高残责任', '伤残责任', '疾病责任', '医疗责任', '生存金责任', '其他责任']);
  const headerWords = new Set(['保障责任-一级', '保障金额-一级', '保障责任-二级', '保障金额-二级', '单位', '元']);
  const pages = await find_pages(doc, '保障责任汇总');

  for (const pi of pages) {
    const page = await doc.getPage(pi + 1);
    const tc = await table_columns(page, ['保障责任-一级', '保障金额-一级', '保障责任-二级', '保障金额-二级']);
    if (!tc) continue;
    const [header_y, boundaries, words] = tc;
    const rows = group_rows(header_y, boundaries, words, headerWords);

    const anchors = rows
      .filter(r => r.col0 && top_names.has(r.col0))
      .sort((a, b) => a.y - b.y);
    const lv1 = {};
    for (let idx = 0; idx < anchors.length; idx++) {
      const a = anchors[idx];
      const yMin = idx === 0 ? a.y - 12 : (anchors[idx - 1].y + a.y) / 2;
      const yMax = idx + 1 < anchors.length ? (a.y + anchors[idx + 1].y) / 2 : a.y + 40;
      const col1Parts = rows
        .filter(r => r.col1 && r.y >= yMin && r.y < yMax && (!r.col0 || r.col0 === a.col0))
        .sort((r1, r2) => r1.y - r2.y)
        .map(r => r.col1.trim())
        .filter(Boolean);
      lv1[a.col0] = col1Parts.join('') || a.col1 || '';
    }

    const lv2 = [];
    for (const r of rows) {
      if (r.col2) {
        lv2.push([r.col2, r.col3 || '']);
      } else if (r.col3 && lv2.length > 0 && /[-~～—]$/.test(lv2[lv2.length - 1][1])) {
        lv2[lv2.length - 1][1] += r.col3.trim();
      }
    }
    if (!Object.keys(lv1).length) continue;

    const result = {};
    for (const [dim1, amt] of Object.entries(lv1)) {
      result[dim1] = { '金额': amt, '二级': {} };
    }
    for (const [name, amt] of lv2) {
      const dim1 = match_dim2(name);
      if (result[dim1]) result[dim1]['二级'][name] = amt;
    }
    if (Object.keys(result).length >= 5) {
      return result;
    }
  }
  return {};
}

export async function parse_coverage_detail(doc) {
  const pages = await find_pages(doc, '保障责任精读');
  if (!pages.length) return {};
  let start = null;
  for (const p of pages) {
    const page = await doc.getPage(p + 1);
    const t = norm(await page_text(page));
    if (t.includes('身故责任')) {
      start = p;
      break;
    }
  }
  if (start === null) start = pages[pages.length - 1];

  // 维度标题（全角/半角括号经 norm 归一后匹配）
  const dim_names = [
    ['身故责任', '身故责任'],
    ['全残(高残)责任', '全残/高残责任'],
    ['伤残责任', '伤残责任'],
    ['疾病责任', '疾病责任'],
    ['医疗责任', '医疗责任'],
    ['生存金责任', '生存金责任'],
  ];
  const headerWords = new Set(['保障责任-二级', '保障金额-二级', '保障责任-三级', '保障金额-三级', '单位', '元']);

  const result = {};
  let found = 0;
  for (let pi = start; pi < doc.numPages; pi++) {
    const page = await doc.getPage(pi + 1);
    const t = norm(await page_text(page));
    let dim = null;
    for (const [title, key] of dim_names) {
      if (t.includes(title)) {
        dim = key;
        break;
      }
    }
    if (!dim) {
      if (found >= 3) break; // 精读区结束（后续为非精读页）
      continue;
    }
    if (result[dim]) continue;
    const tc = await table_columns(page, ['保障责任-二级', '保障金额-二级', '保障责任-三级', '保障金额-三级']);
    if (!tc) continue;
    const [header_y, boundaries, words] = tc;
    const rows = group_rows(header_y, boundaries, words, headerWords);

    const lv2 = [];
    for (const r of rows) {
      if (r.col0) {
        // 过滤“未来年金明细 / 未来满期保险金明细”等子表误并入的列头/行及表底注释行
        if (/^(年度(?:19|20|21)\d{2}年|^年度$|保障金额|未来.*明细|各年度.*明细|保险期间|缴费期间|<|\d+\.)/.test(r.col0)) continue;
        if (/如显示/.test(r.col0)) continue;
        lv2.push([r.col0, r.col1 || '', r.y]);
      }
    }
    lv2.sort((a, b) => a[2] - b[2]);
    if (!lv2.length) continue;
    const out = {};
    const isFootnotePart = (txt) => /^<|如显示|保障金额-|可解读的保险条款|指您可解读/.test(txt);
    for (let idx = 0; idx < lv2.length; idx++) {
      const [name2, rawAmt2, y2] = lv2[idx];
      const yMin = idx === 0 ? y2 - 12 : (lv2[idx - 1][2] + y2) / 2;
      const yMax = idx + 1 < lv2.length ? (y2 + lv2[idx + 1][2]) / 2 : y2 + 40;
      const col1Parts = rows
        .filter(r => r.col1 && r.y >= yMin && r.y < yMax && (!r.col0 || r.col0 === name2))
        .sort((r1, r2) => r1.y - r2.y)
        .map(r => r.col1.trim())
        .filter(t => t && !isFootnotePart(t));
      const cleanRawAmt2 = isFootnotePart(rawAmt2.trim()) ? '' : rawAmt2;
      out[name2] = { '金额': col1Parts.join('') || cleanRawAmt2 || '', '三级': {} };
    }
    // 三级归属：名称前缀 → 金额求和 → 位置兜底
    // （三级行可能排在对应二级的上方/夹层，单靠位置不可靠；生存金“年金”由普通年金+养老年金求和得出）
    // 主表下界 = 最后一行二级的 y + 60，用于排除“未来年金明细”等子表误并入的行
    let tableMaxY = 0;
    for (const [, , y2] of lv2) if (y2 > tableMaxY) tableMaxY = y2;
    const thirdItems = [];
    for (const r of rows) {
      if (r.col2 && r.col2 !== '-' && r.col2 !== '—' && r.y <= tableMaxY + 60) {
        thirdItems.push({ name: r.col2, amt: r.col3 || '', y: r.y });
      }
    }
    const lv2Amt = {};
    for (const [n2] of lv2) lv2Amt[n2] = to_num(out[n2]['金额']);
    const assign = new Array(thirdItems.length).fill(null);
    // pass 1: 名称前缀匹配（唯一命中 / 非零偏好）
    thirdItems.forEach((it, idx) => {
      const cands = lv2.filter(([n2]) => match_dim3(n2, it.name));
      if (cands.length === 1) {
        assign[idx] = cands[0][0];
      } else if (cands.length > 1) {
        const nonZero = cands.filter(([n2]) => {
          const v = lv2Amt[n2];
          return v !== null && v > 0;
        });
        if (nonZero.length === 1) assign[idx] = nonZero[0][0];
        else if (nonZero.length === 0) assign[idx] = cands[0][0];
      }
    });
    // pass 2: 金额求和匹配（三级金额合计 = 二级金额）
    const eps = 0.01;
    for (const [n2] of lv2) {
      const A = lv2Amt[n2];
      if (A === null || A === undefined) continue;
      let filled = 0;
      for (let i = 0; i < thirdItems.length; i++) {
        if (assign[i] === n2) filled += to_num(thirdItems[i].amt) || 0;
      }
      const target = A - filled;
      if (target <= -eps) continue;
      const cand = [];
      for (let i = 0; i < thirdItems.length; i++) {
        if (assign[i] === null && to_num(thirdItems[i].amt) !== null) cand.push(i);
      }
      if (!cand.length) continue;
      let found = null;
      const n = cand.length;
      const dfs = (i, cur, picked) => {
        if (found) return;
        if (picked.length && Math.abs(cur - target) < eps) { found = picked.slice(); return; }
        if (i >= n || cur > target + eps) return;
        dfs(i + 1, cur + (to_num(thirdItems[cand[i]].amt) || 0), picked.concat(cand[i]));
        dfs(i + 1, cur, picked);
      };
      dfs(0, 0, []);
      if (found) for (const i of found) assign[i] = n2;
    }
    // pass 3: 位置兜底（最近的“在其上方或同排”的二级）
    thirdItems.forEach((it, idx) => {
      if (assign[idx] !== null) return;
      let best = null;
      let bestDist = Infinity;
      for (const [n2, , y2] of lv2) {
        if (y2 <= it.y + 5) {
          const d = it.y - y2;
          if (d < bestDist) { bestDist = d; best = n2; }
        }
      }
      if (best === null) {
        for (const [n2, , y2] of lv2) {
          const d = Math.abs(y2 - it.y);
          if (d < bestDist) { bestDist = d; best = n2; }
        }
      }
      assign[idx] = best;
    });
    thirdItems.forEach((it, idx) => {
      const t2 = assign[idx];
      if (t2 && out[t2]) out[t2]['三级'][it.name] = it.amt;
    });
    if (Object.keys(out).length) {
      // 未来年金明细 / 未来满期保险金明细 由 parse_future_annuity_maturity 统一解析
      result[dim] = out;
      found++;
    }
  }
  return result;
}

// ---------- 未来年金明细 / 未来关爱金(特别保险金)明细 / 未来满期保险金明细 ----------
// 支持 [年度行][保障金额行] 水平分列块与单行垂直表格，兼容跨页续排、同页多子表、拆字合并、粘连表头与带*金额。
async function page_raw_words(page) {
  const tc = await page.getTextContent();
  const vp = page.getViewport({ scale: 1 });
  const H = vp.height;
  const raw = [];
  for (const it of tc.items) {
    const str = stripControlChars(normalizeCjkRadicals(it.str || ''));
    if (!str || !str.trim()) continue;
    const tx = it.transform;
    const height = it.height || Math.abs(tx[3]) || 10;
    const width = typeof it.width === 'number' ? it.width : str.length * 6;
    const y0 = H - tx[5] - height;
    if (y0 > 745) continue; // 过滤页脚页码/时间戳
    raw.push({ x0: tx[4], x1: tx[4] + width, y0, t: str });
  }
  raw.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);

  // 按视觉行(|y - y0| < 4)分组，并对水平紧邻 token (item.x0 - cur.x1 <= 2.5) 做合并
  const lines = [];
  for (const item of raw) {
    let placed = false;
    for (const line of lines) {
      if (Math.abs(item.y0 - line[line.length - 1].y0) < 4) {
        line.push(item);
        placed = true;
        break;
      }
    }
    if (!placed) lines.push([item]);
  }

  const merged = [];
  for (const line of lines) {
    line.sort((a, b) => a.x0 - b.x0);
    let cur = null;
    for (const item of line) {
      if (!cur) {
        cur = { ...item };
        continue;
      }
      const curTrim = cur.t.trim();
      const nextTrim = item.t.trim();
      const canMerge = item.x0 - cur.x1 <= 2.5
        && item.x0 >= cur.x0
        && curTrim !== '-' && curTrim !== '—'
        && nextTrim !== '-' && nextTrim !== '—'
        && !/[\d,]+\.\d{2}\*?$/.test(curTrim)
        && !/(?:19|20|21)\d{2}年$/.test(curTrim);
      if (canMerge) {
        cur.t += item.t;
        cur.x1 = Math.max(cur.x1, item.x1);
        cur.y0 = Math.min(cur.y0, item.y0);
      } else {
        merged.push(cur);
        cur = { ...item };
      }
    }
    if (cur) merged.push(cur);
  }
  merged.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
  return merged;
}

function classify_future_section_title(lineText) {
  const s = norm(lineText);
  if (!s) return null;
  if (/(未来年度交费|未来交费|未来保费|未来待交费)/.test(s)) return null;
  if (/(?:未来|各年度)?满期(?:保险)?金(?:领取|给付)?明细/.test(s)) return '未来满期保险金明细';
  if (/(?:未来|各年度)?(?:关爱金\/特别保险金|关爱金|特别保险金|特别生存金|生存保险金|生存金|教育金|祝寿金)(?:领取|给付)?明细/.test(s)) {
    return '未来关爱金/特别保险金明细';
  }
  if (/(?:未来|各年度)?(?:普通|养老|生存)?年金(?:领取|给付)?明细/.test(s) || /(?:未来|各年度)(?:生存|给付|领取)明细/.test(s)) {
    return '未来年金明细';
  }
  return null;
}

// 识别页面上所有未来生存金子表标题 [{ y, bucket, title }]（按 y 升序）
function find_future_section_headers(words) {
  const rows = [];
  for (const w of words) {
    const t = w.t.trim();
    if (!t) continue;
    let row = null;
    for (const r of rows) {
      if (Math.abs(r.y - w.y0) < 5) {
        row = r;
        break;
      }
    }
    if (!row) {
      row = { y: w.y0, parts: [] };
      rows.push(row);
    }
    row.parts.push(w);
  }
  rows.sort((a, b) => a.y - b.y);
  const headers = [];
  for (const r of rows) {
    r.parts.sort((a, b) => a.x0 - b.x0);
    const lineText = r.parts.map(p => p.t.trim()).join('');
    const bucket = classify_future_section_title(lineText);
    if (bucket) {
      headers.push({ y: r.y, bucket, title: lineText });
    }
  }
  return headers;
}

// 在 y∈[yMin,yMax] 内收集 (年度, 保障金额) 块：支持水平分列块与单行垂直表
function collect_year_amount_blocks_from_words(words, yMin, yMax) {
  const rows = [];
  for (const w of words) {
    if (w.y0 < yMin || w.y0 > yMax) continue;
    const t = w.t.trim();
    if (!t) continue;
    let row = null;
    for (const r of rows) {
      if (Math.abs(r.y - w.y0) < 5) {
        row = r;
        break;
      }
    }
    if (!row) {
      row = { y: w.y0, years: [], amts: [], hasYearHeader: false, hasAmtHeader: false };
      rows.push(row);
    }
    const cx = (w.x0 + w.x1) / 2;
    const normT = t.replace(/\s+/g, '');
    if (/^(?:年度|领取年度|给付年度)/.test(normT)) row.hasYearHeader = true;
    if (/^(?:保障金额|领取金额|给付金额|金额)/.test(normT)) row.hasAmtHeader = true;

    const strippedYear = normT.replace(/^(?:年度|领取年度|给付年度)[：:]?/, '');
    const mYearWithUnit = strippedYear.match(/^((?:19|20|21)\d{2})年$/);
    if (mYearWithUnit) {
      row.years.push({ year: parseInt(mYearWithUnit[1], 10), x: cx });
      continue;
    }
    if (row.hasYearHeader && /^(?:19|20|21)\d{2}$/.test(strippedYear)) {
      row.years.push({ year: parseInt(strippedYear, 10), x: cx });
      continue;
    }

    const strippedAmt = normT.replace(/^(?:保障金额|领取金额|给付金额|金额)[：:]?/, '').replace(/元$/, '');
    const mAmt = strippedAmt.match(/^([\d,]+\.\d{2}|[\d,]{3,})\*?$/);
    if (mAmt) {
      const val = parseFloat(mAmt[1].replace(/,/g, ''));
      row.amts.push({ amount: Number.isFinite(val) ? val : 0, x: cx, isPlaceholder: false });
      continue;
    }
    if ((strippedAmt === '-' || strippedAmt === '—') && row.hasAmtHeader) {
      row.amts.push({ amount: 0, x: cx, isPlaceholder: true });
    }
  }

  rows.sort((a, b) => a.y - b.y);
  const blocks = [];

  // 先处理单行垂直表（同一视觉行仅 1 个年份 + 1 个金额）
  const usedRows = new Set();
  for (const r of rows) {
    if (r.years.length === 1 && r.amts.length === 1 && r.amts[0].x > r.years[0].x) {
      if (r.amts[0].amount > 0) {
        blocks.push({ year: r.years[0].year, amount: r.amts[0].amount });
      }
      usedRows.add(r);
    }
  }

  // 再处理水平分列块：[年度行] 与其下方最近的 [保障金额行] 配对
  const usedAmtRows = new Set(usedRows);
  for (const yr of rows) {
    if (usedRows.has(yr) || !yr.years.length) continue;
    let best = null;
    for (const ar of rows) {
      if (!usedAmtRows.has(ar) && ar.amts.length && ar.y > yr.y) {
        if (!best || ar.y < best.y) best = ar;
      }
    }
    if (!best) continue;
    usedAmtRows.add(best);

    const yList = yr.years.slice().sort((a, b) => a.x - b.x);
    const aList = best.amts.slice().sort((a, b) => a.x - b.x);

    if (yList.length === aList.length) {
      for (let i = 0; i < yList.length; i++) {
        if (aList[i].amount > 0) {
          blocks.push({ year: yList[i].year, amount: aList[i].amount });
        }
      }
    } else {
      // 数量不一致时按 X 坐标最近邻 1-to-1 配对，防止缺失列导致整行错位
      const usedIdx = new Set();
      for (const yItem of yList) {
        let bestIdx = -1;
        let bestDist = Infinity;
        for (let j = 0; j < aList.length; j++) {
          if (usedIdx.has(j)) continue;
          const dist = Math.abs(aList[j].x - yItem.x);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = j;
          }
        }
        if (bestIdx !== -1 && bestDist <= 90) {
          usedIdx.add(bestIdx);
          if (aList[bestIdx].amount > 0) {
            blocks.push({ year: yItem.year, amount: aList[bestIdx].amount });
          }
        }
      }
    }
  }

  blocks.sort((a, b) => a.year - b.year);
  return blocks;
}

// 完整解析“未来年金明细”“未来关爱金/特别保险金明细”“未来满期保险金明细”（支持跨页与同页多子表）
export async function parse_future_annuity_maturity(doc) {
  const bucketMaps = {
    '未来年金明细': new Map(),
    '未来关爱金/特别保险金明细': new Map(),
    '未来满期保险金明细': new Map(),
  };

  let survivalDetailPage = null;
  const headerPages = [];
  for (let pi = 0; pi < doc.numPages; pi++) {
    const page = await doc.getPage(pi + 1);
    const t = norm(await page_text(page));
    if (
      survivalDetailPage === null
      && t.includes('生存金责任')
      && !t.includes('保障责任汇总')
      && !t.includes('保障责任-一级')
      && (t.includes('保障责任精读') || t.includes('保障责任-二级'))
    ) {
      survivalDetailPage = pi;
    }
    const words = await page_raw_words(page);
    const headers = find_future_section_headers(words);
    if (headers.length > 0) {
      headerPages.push(pi);
    }
  }

  let startPage = null;
  if (headerPages.length > 0) {
    startPage = (survivalDetailPage !== null && survivalDetailPage <= headerPages[0] && headerPages[0] - survivalDetailPage <= 2)
      ? survivalDetailPage
      : headerPages[0];
  } else if (survivalDetailPage !== null) {
    startPage = survivalDetailPage;
  }

  if (startPage === null) return {};
  const lastHeaderPage = headerPages.length > 0 ? headerPages[headerPages.length - 1] : startPage;

  const addBlocksToBucket = (bucket, blocks) => {
    const map = bucketMaps[bucket];
    if (!map || !blocks.length) return;
    for (const b of blocks) {
      map.set(b.year, (map.get(b.year) || 0) + b.amount);
    }
  };

  let currentBucket = null;
  for (let pi = startPage; pi < doc.numPages; pi++) {
    const page = await doc.getPage(pi + 1);
    const t = norm(await page_text(page));
    // 仅在最后一个已知未来明细标题页之后，遇到后续非生存金精读章节才结束扫描
    if (pi > lastHeaderPage && (
      t.includes('保单详情') ||
      t.includes('您同时作为投保人') ||
      t.includes('您仅是被保人') ||
      t.includes('为家庭成员投保清单') ||
      /保单号[:：]/.test(t)
    )) {
      break;
    }

    const words = await page_raw_words(page);
    const headers = find_future_section_headers(words);

    if (headers.length > 0) {
      // 首个标题上方区域属于上一页延续的子表
      if (currentBucket) {
        const preBlocks = collect_year_amount_blocks_from_words(words, 0, headers[0].y - 5);
        addBlocksToBucket(currentBucket, preBlocks);
      }
      // 逐个标题切片解析
      for (let hi = 0; hi < headers.length; hi++) {
        const h = headers[hi];
        const yMin = h.y - 2;
        const yMax = hi + 1 < headers.length ? headers[hi + 1].y - 5 : 1e9;
        const segBlocks = collect_year_amount_blocks_from_words(words, yMin, yMax);
        addBlocksToBucket(h.bucket, segBlocks);
        currentBucket = h.bucket;
      }
    } else if (currentBucket) {
      const contBlocks = collect_year_amount_blocks_from_words(words, 0, 1e9);
      if (contBlocks.length > 0) {
        addBlocksToBucket(currentBucket, contBlocks);
      } else if (pi > lastHeaderPage && !t.includes('生存金责任')) {
        break;
      }
    } else if (t.includes('生存金责任')) {
      // 兜底：若生存金责任页下方直接跟有年度-金额块但无标准标题
      const fallbackBlocks = collect_year_amount_blocks_from_words(words, 0, 1e9);
      if (fallbackBlocks.length > 0) {
        addBlocksToBucket('未来年金明细', fallbackBlocks);
        currentBucket = '未来年金明细';
      }
    }
  }

  const result = {};
  for (const [bucket, map] of Object.entries(bucketMaps)) {
    if (map.size === 0) continue;
    const entries = Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
    result[bucket] = {
      '年度': entries.map(([y]) => `${y}年`),
      '金额': entries.map(([, amt]) => Math.round(amt * 100) / 100),
      '年数': entries.length,
    };
  }
  return result;
}

// ---------- 未来领取给付时间轴产品归因（将年度汇总金额拆分归因到具体保单条款） ----------
function _parseYearBound(dateStr) {
  const m = String(dateStr || '').match(/(19|20|21)\d{2}/);
  return m ? parseInt(m[0], 10) : null;
}

function _parseDutyAmtNum(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const s = String(raw || '').replace(/,/g, '').trim();
  const m = s.match(/[\d.]+/);
  if (!m) return 0;
  const v = parseFloat(m[0]);
  return Number.isFinite(v) ? v : 0;
}

function _extractSurvivalPolicyCandidates(policies) {
  const seen = new Set();
  const candidates = [];

  const pushCandidate = (company, name, effDate, matDate, duties) => {
    const cleanName = String(name || '').trim();
    if (!cleanName) return;
    const startYear = _parseYearBound(effDate);
    const endYear = _parseYearBound(matDate);
    let maturityTotal = 0;
    let annuityTotal = 0;
    let careTotal = 0;

    for (const r of (duties || [])) {
      const rName = String(r?.责任 || r?.名称 || '').trim();
      if (!rName) continue;
      const amt = _parseDutyAmtNum(r?.金额);
      if (amt <= 0) continue;
      if (/满期/.test(rName)) {
        maturityTotal += amt;
      } else if (/(?:普通年金|养老年金|生存年金|年金)/.test(rName)) {
        annuityTotal += amt;
      } else if (/(?:关爱金|特别保险金|特别生存金|生存保险金|生存金|教育金|祝寿金)/.test(rName)) {
        careTotal += amt;
      }
    }

    maturityTotal = Math.round(maturityTotal * 100) / 100;
    annuityTotal = Math.round(annuityTotal * 100) / 100;
    careTotal = Math.round(careTotal * 100) / 100;
    if (maturityTotal <= 0 && annuityTotal <= 0 && careTotal <= 0) return;

    const dedupKey = `${company || ''}|${cleanName}|${startYear ?? ''}|${endYear ?? ''}|${maturityTotal}|${annuityTotal}|${careTotal}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);

    candidates.push({
      company: String(company || '').trim(),
      name: cleanName,
      startYear,
      endYear,
      maturityTotal,
      annuityTotal,
      careTotal,
    });
  };

  for (const p of (policies || [])) {
    if (!p) continue;
    const company = p.公司 || '';
    const items = Array.isArray(p.详情?.保障项) ? p.详情.保障项 : [];
    if (items.length > 0) {
      for (const sub of items) {
        pushCandidate(
          company,
          sub?.条款名称 || p.保险条款名称,
          sub?.属性?.生效日期 || p.生效日期,
          sub?.属性?.满期日期 || p.满期日期,
          sub?.保障责任 || []
        );
      }
    } else {
      pushCandidate(company, p.保险条款名称, p.生效日期, p.满期日期, p.保障责任 || []);
    }
  }
  return candidates;
}

function _solveMaturityPayouts(timelineEntries, candidates) {
  const pool = candidates.filter(c => c.maturityTotal > 0);
  const assigned = timelineEntries.map(() => []);
  if (!pool.length || !timelineEntries.length) return assigned;

  const used = new Set();

  // Pass 1: 满期年份 + 金额精确匹配
  timelineEntries.forEach((entry, i) => {
    const idx = pool.findIndex((c, ci) =>
      !used.has(ci) && c.endYear === entry.year && Math.abs(c.maturityTotal - entry.amount) < 0.05
    );
    if (idx !== -1) {
      used.add(idx);
      assigned[i].push({ company: pool[idx].company, name: pool[idx].name, amount: Math.round(pool[idx].maturityTotal * 100) / 100 });
    }
  });

  // Pass 2: 同年多单合计匹配
  timelineEntries.forEach((entry, i) => {
    if (assigned[i].length > 0) return;
    const sameYearIndices = pool
      .map((c, ci) => (!used.has(ci) && c.endYear === entry.year ? ci : -1))
      .filter(ci => ci !== -1);
    if (sameYearIndices.length >= 2) {
      const sumAmt = sameYearIndices.reduce((s, ci) => s + pool[ci].maturityTotal, 0);
      if (Math.abs(sumAmt - entry.amount) < 0.05 * sameYearIndices.length) {
        sameYearIndices.forEach(ci => {
          used.add(ci);
          assigned[i].push({ company: pool[ci].company, name: pool[ci].name, amount: Math.round(pool[ci].maturityTotal * 100) / 100 });
        });
      }
    }
  });

  // Pass 3: 仅金额精确匹配（缺失或非标准满期日期）
  timelineEntries.forEach((entry, i) => {
    if (assigned[i].length > 0) return;
    const idx = pool.findIndex((c, ci) => !used.has(ci) && Math.abs(c.maturityTotal - entry.amount) < 0.05);
    if (idx !== -1) {
      used.add(idx);
      assigned[i].push({ company: pool[idx].company, name: pool[idx].name, amount: Math.round(pool[idx].maturityTotal * 100) / 100 });
    }
  });

  // Pass 4: 单候选兜底
  if (pool.length === 1) {
    timelineEntries.forEach((entry, i) => {
      if (assigned[i].length === 0) {
        assigned[i].push({ company: pool[0].company, name: pool[0].name, amount: Math.round(entry.amount * 100) / 100 });
      }
    });
  }

  return assigned;
}

function _solvePeriodicPayouts(timelineEntries, candidates, totalField) {
  const pool = candidates
    .filter(c => c[totalField] > 0)
    .map(c => ({ company: c.company, name: c.name, startYear: c.startYear, endYear: c.endYear, total: c[totalField] }));
  const assigned = timelineEntries.map(() => []);
  if (!pool.length || !timelineEntries.length) return assigned;

  if (pool.length === 1) {
    const only = pool[0];
    timelineEntries.forEach((entry, i) => {
      assigned[i].push({ company: only.company, name: only.name, amount: Math.round(entry.amount * 100) / 100 });
    });
    return assigned;
  }

  const n = timelineEntries.length;
  const rem = timelineEntries.map(e => e.amount);
  let pending = pool.slice();

  const compareScore = (a, b) => {
    if (a.exactRatio !== b.exactRatio) return a.exactRatio - b.exactRatio;
    if (a.isCentExact !== b.isCentExact) return (a.isCentExact ? 1 : 0) - (b.isCentExact ? 1 : 0);
    if (a.endMatch !== b.endMatch) return (a.endMatch ? 1 : 0) - (b.endMatch ? 1 : 0);
    if (a.isContiguous !== b.isContiguous) return (a.isContiguous ? 1 : 0) - (b.isContiguous ? 1 : 0);
    if (a.exactZeroCount !== b.exactZeroCount) return a.exactZeroCount - b.exactZeroCount;
    return 0;
  };

  // Pass 1: 精确归零剥离循环
  while (pending.length > 0) {
    let bestMove = null;

    for (let pi = 0; pi < pending.length; pi++) {
      const c = pending[pi];
      const minY = c.startYear || 0;
      const maxY = c.endYear || 9999;

      for (let L = 0; L < n; L++) {
        if (timelineEntries[L].year < minY) continue;
        for (let R = L; R < n; R++) {
          if (timelineEntries[R].year > maxY) break;
          const k = R - L + 1;
          const rate = c.total / k;
          if (rate <= 0) continue;

          let feasible = true;
          let exactZeroCount = 0;
          for (let i = L; i <= R; i++) {
            if (rem[i] < rate - 0.05) {
              feasible = false;
              break;
            }
            if (Math.abs(rem[i] - rate) < 0.05) {
              exactZeroCount++;
            }
          }
          if (!feasible || exactZeroCount === 0) continue;

          const score = {
            exactRatio: exactZeroCount / k,
            isCentExact: Math.abs(rate * 100 - Math.round(rate * 100)) < 1e-3,
            endMatch: c.endYear !== null && (timelineEntries[R].year === c.endYear - 1 || timelineEntries[R].year === c.endYear),
            isContiguous: (timelineEntries[R].year - timelineEntries[L].year) === (k - 1),
            exactZeroCount,
          };

          if (!bestMove || compareScore(score, bestMove.score) > 0) {
            bestMove = { pi, L, R, rate, score };
          }
        }
      }
    }

    if (!bestMove) break;

    const cand = pending[bestMove.pi];
    const amtRounded = Math.round(bestMove.rate * 100) / 100;
    for (let i = bestMove.L; i <= bestMove.R; i++) {
      rem[i] = Math.max(0, rem[i] - bestMove.rate);
      if (rem[i] < 0.05) rem[i] = 0;
      assigned[i].push({ company: cand.company, name: cand.name, amount: amtRounded });
    }
    pending.splice(bestMove.pi, 1);
  }

  // Pass 2: 同区间多保单同步剥离
  if (pending.length >= 2) {
    const activeIndices = [];
    for (let i = 0; i < n; i++) {
      if (rem[i] > 0.05) activeIndices.push(i);
    }
    if (activeIndices.length > 0) {
      const L = activeIndices[0];
      const R = activeIndices[activeIndices.length - 1];
      if (R - L + 1 === activeIndices.length) {
        const k = activeIndices.length;
        const allCover = pending.every(c =>
          timelineEntries[L].year >= (c.startYear || 0) && timelineEntries[R].year <= (c.endYear || 9999)
        );
        if (allCover) {
          const sumTotals = pending.reduce((s, c) => s + c.total, 0);
          const sumRem = activeIndices.reduce((s, i) => s + rem[i], 0);
          if (Math.abs(sumTotals - sumRem) < 0.1 * k) {
            for (const c of pending) {
              const rate = c.total / k;
              const amtRounded = Math.round(rate * 100) / 100;
              for (const i of activeIndices) {
                rem[i] = Math.max(0, rem[i] - rate);
                if (rem[i] < 0.05) rem[i] = 0;
                assigned[i].push({ company: c.company, name: c.name, amount: amtRounded });
              }
            }
            pending = [];
          }
        }
      }
    }
  }

  // Pass 3: 单剩余候选整段吸收（兼容递增型年金）
  if (pending.length === 1) {
    const only = pending[0];
    const minY = only.startYear || 0;
    const maxY = only.endYear || 9999;
    let absorbed = false;
    for (let i = 0; i < n; i++) {
      if (rem[i] > 0.05 && timelineEntries[i].year >= minY && timelineEntries[i].year <= maxY) {
        assigned[i].push({ company: only.company, name: only.name, amount: Math.round(rem[i] * 100) / 100 });
        rem[i] = 0;
        absorbed = true;
      }
    }
    if (absorbed) pending = [];
  }

  // Pass 4: 安全有效年限兜底
  if (pending.length > 0) {
    for (let i = 0; i < n; i++) {
      if (rem[i] <= 0.05) continue;
      const y = timelineEntries[i].year;
      const eligible = pending.filter(c => y >= (c.startYear || 0) && y <= (c.endYear || 9999));
      if (eligible.length === 1) {
        assigned[i].push({ company: eligible[0].company, name: eligible[0].name, amount: Math.round(rem[i] * 100) / 100 });
      } else if (eligible.length > 1) {
        for (const c of eligible) {
          assigned[i].push({ company: c.company, name: c.name, amount: null });
        }
      }
    }
  }

  return assigned;
}

export function attributeSurvivalPayoutProducts(survivalDetail, policies) {
  if (!survivalDetail || typeof survivalDetail !== 'object') return survivalDetail;
  const candidates = _extractSurvivalPolicyCandidates(policies);
  const out = { ...survivalDetail };

  const parseEntries = (bucketObj) => {
    const yrs = bucketObj?.年度 || [];
    const amts = bucketObj?.金额 || [];
    const entries = [];
    for (let i = 0; i < yrs.length; i++) {
      const yNum = _parseYearBound(yrs[i]);
      const amt = parseFloat(amts[i]) || 0;
      if (yNum !== null) {
        entries.push({ idx: i, year: yNum, amount: amt });
      }
    }
    return entries;
  };

  if (out['未来年金明细'] && Array.isArray(out['未来年金明细'].年度)) {
    const entries = parseEntries(out['未来年金明细']);
    const solved = _solvePeriodicPayouts(entries, candidates, 'annuityTotal');
    const sources = (out['未来年金明细'].年度 || []).map(() => []);
    entries.forEach((e, idx) => { sources[e.idx] = solved[idx] || []; });
    out['未来年金明细'] = { ...out['未来年金明细'], 来源: sources };
  }

  const careKeys = ['未来关爱金/特别保险金明细', '未来特别保险金明细', '未来关爱金明细', '未来生存金明细'];
  for (const ck of careKeys) {
    if (out[ck] && Array.isArray(out[ck].年度)) {
      const entries = parseEntries(out[ck]);
      const solved = _solvePeriodicPayouts(entries, candidates, 'careTotal');
      const sources = (out[ck].年度 || []).map(() => []);
      entries.forEach((e, idx) => { sources[e.idx] = solved[idx] || []; });
      out[ck] = { ...out[ck], 来源: sources };
    }
  }

  if (out['未来满期保险金明细'] && Array.isArray(out['未来满期保险金明细'].年度)) {
    const entries = parseEntries(out['未来满期保险金明细']);
    const solved = _solveMaturityPayouts(entries, candidates);
    const sources = (out['未来满期保险金明细'].年度 || []).map(() => []);
    entries.forEach((e, idx) => { sources[e.idx] = solved[idx] || []; });
    out['未来满期保险金明细'] = { ...out['未来满期保险金明细'], 来源: sources };
  }

  out['产品汇总'] = {
    annuity: candidates.filter(c => c.annuityTotal > 0).map(c => ({ company: c.company, name: c.name, amount: c.annuityTotal })),
    care: candidates.filter(c => c.careTotal > 0).map(c => ({ company: c.company, name: c.name, amount: c.careTotal })),
    maturity: candidates.filter(c => c.maturityTotal > 0).map(c => ({ company: c.company, name: c.name, amount: c.maturityTotal })),
  };

  return out;
}

export function extract_client_name(pdfPath) {
  if (!pdfPath) return null;
  let fn = String(pdfPath).split(/[/\\]/).pop() || '';
  fn = fn.replace(/\.[^/.]+$/, ""); // 去除文件扩展名
  
  // 1. 标准：***的专属保单检视报告 / ***专属保单检视报告
  let m = fn.match(/^([^\/\\_()（）\s]+?)(?:的)?专属保单检视报告/);
  if (m && m[1]) {
    return m[1].replace(/^[^\u4e00-\u9fa5a-zA-Z0-9]+/, "").trim();
  }

  // 2. 格式：保单检视报告-*** / 保单检视报告_*** / 保单检视报告(***)
  m = fn.match(/保单检视报告[-_(\uFF08\s]([^\/\\_()（）\s]+)/);
  if (m && m[1]) {
    return m[1].replace(/^[^\u4e00-\u9fa5a-zA-Z0-9]+/, "").trim();
  }

  // 3. 格式：***保单检视报告
  m = fn.match(/^([^\/\\_()（）\s]+?)保单检视报告/);
  if (m && m[1]) {
    return m[1].replace(/^[^\u4e00-\u9fa5a-zA-Z0-9]+/, "").trim();
  }

  // 4. 格式：***_保单检视报告 / ***-保单检视报告
  m = fn.match(/^([^\/\\_()（）\s]+?)[-_]保单检视/);
  if (m && m[1]) {
    return m[1].replace(/^[^\u4e00-\u9fa5a-zA-Z0-9]+/, "").trim();
  }

  return null;
}

export async function guess_password(pdfPath) {
  const candidates = [];
  const name = extract_client_name(pdfPath);
  if (name) {
    if (/^[a-zA-Z0-9]+$/.test(name)) {
      candidates.push(name.toLowerCase());
    }
    try {
      let pinyinFn = null;
      if (typeof window !== 'undefined' && window.pinyin) {
        pinyinFn = window.pinyin;
      } else {
        const pMod = await import('pinyin-pro');
        pinyinFn = pMod.pinyin || pMod.default?.pinyin;
      }
      if (pinyinFn) {
        const pyArray = pinyinFn(name, { toneType: "none", type: "array" });
        if (Array.isArray(pyArray) && pyArray.length > 0) {
          const fullPy = pyArray.join("").toLowerCase().replace(/[^a-z0-9]/g, "");
          if (fullPy && !candidates.includes(fullPy)) candidates.push(fullPy);
          const capPy = pyArray.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join("");
          if (capPy && !candidates.includes(capPy)) candidates.push(capPy);
          const upperPy = fullPy.toUpperCase();
          if (upperPy && !candidates.includes(upperPy)) candidates.push(upperPy);
        }
      }
    } catch {}
  }
  return candidates;
}

export async function parse_report(pdfPath, password = null, cache = null, originalName = null) {
  if (cache && typeof fs !== 'undefined' && fs.existsSync && fs.existsSync(cache)) {
    return JSON.parse(fs.readFileSync(cache, 'utf-8'));
  }

  let fileBuffer;
  let pathStr = typeof pdfPath === 'string' ? pdfPath : (originalName || 'report.pdf');
  if (typeof pdfPath === 'string') {
    fileBuffer = fs.readFileSync(pdfPath);
  } else if (pdfPath instanceof Uint8Array || (typeof Buffer !== 'undefined' && Buffer.isBuffer(pdfPath))) {
    fileBuffer = pdfPath;
  } else if (pdfPath instanceof ArrayBuffer) {
    fileBuffer = new Uint8Array(pdfPath);
  } else {
    throw new Error('无效的 PDF 数据输入');
  }

  const fixedName = fix_filename_encoding(originalName || pathStr);
  
  // 密码候选队列
  const candidates = [];
  if (password && password.trim()) candidates.push(password.trim());
  const guessedList = await guess_password(fixedName);
  for (const g of (Array.isArray(guessedList) ? guessedList : [guessedList])) {
    if (g && !candidates.includes(g)) candidates.push(g);
  }
  if (!candidates.includes('')) candidates.push('');

  if (!globalThis.pdfjsWorker) {
    try {
      globalThis.pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
    } catch {}
  }
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  let doc = null;
  let lastErr = null;

  for (const pwd of candidates) {
    try {
      // 每次循环必须传入独立的全新 Uint8Array，防止 ArrayBuffer 被 structuredClone neuter
      const cleanData = new Uint8Array(fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength));
      const loadingTask = pdfjsLib.getDocument({
        data: cleanData,
        password: pwd,
        cMapUrl: new URL('./cmaps/', import.meta.url).href,
        cMapPacked: true,
        disableWorker: true,
        isEvalSupported: false,
        useSystemFonts: true,
      });
      doc = await loadingTask.promise;
      break;
    } catch (err) {
      lastErr = err;
      if (err.name === 'PasswordException' || String(err.message).toLowerCase().includes('password')) {
        continue;
      }
      throw err;
    }
  }

  if (!doc) {
    throw new Error('PDF 密码不正确，请在密码输入框中输入该 PDF 的正确密码（如客户姓名拼音等）');
  }

  const meta = await parse_meta(doc, fix_filename_encoding(originalName || pdfPath));
  const realName = extract_client_name(originalName || pdfPath);
  if (realName) {
    meta['客户姓名'] = realName;
  }
  _GEN_DATE = meta['生成日期'];

  const result = {
    meta,
    overview: await parse_overview(doc),
    insured_policies: await parse_insured_list(doc),
    applicant_policies: await parse_applicant_list(doc),
    coverage_summary: await parse_coverage_summary(doc),
    monthly: await parse_monthly(doc),
    annual: await parse_annual(doc),
    policy_details: await parse_policy_details(doc),
    family_list: await parse_family_list(doc),
    coverage_detail: await parse_coverage_detail(doc),
    future_detail: await parse_future_annuity_maturity(doc),
    source_file: originalName || (typeof pdfPath === 'string' ? (String(pdfPath).split(/[/\\]/).pop() || 'report.pdf') : 'report.pdf'),
  };

  if (cache) {
    try {
      if (typeof fs !== 'undefined' && typeof path !== 'undefined' && fs.mkdirSync && fs.writeFileSync) {
        fs.mkdirSync(path.dirname(cache), { recursive: true });
        fs.writeFileSync(cache, JSON.stringify(result, null, 1), 'utf-8');
      }
    } catch (e) {
      // 忽略只读文件系统写入警告
    }
  }

  return result;
}

// CLI 执行


export function enrichModel(m) {
  if (!m) return null;
  const clone = JSON.parse(JSON.stringify(m));
  const enrichPolicyList = (list) => {
    for (const p of list || []) {
      let info = lookupCompany(p?.公司 || "");
      if (!info && p?.保险条款名称) {
        info = lookupCompany(p.保险条款名称);
      }
      if (info) {
        if (!p.公司 || p.公司 === "在案保司" || isJunkCompanyName(p.公司) || (info.short && p.公司 !== info.short && info.short.startsWith(p.公司))) {
          p.公司 = info.short || info.full_name;
        }
      }
      p["company_info"] = info ? { ...info } : null;
    }
  };
  enrichPolicyList(clone?.person?.personal);
  enrichPolicyList(clone?.person?.group);
  enrichPolicyList(clone?.person?.applicant);
  enrichPolicyList(clone?.person?.insured_policies);
  enrichPolicyList(clone?.applicant_view?.policies);
  if (clone?.coverage_detail?.['生存金责任']) {
    const attrPolicies = clone?.person?.insured_policies || [
      ...(clone?.person?.personal || []),
      ...(clone?.person?.group || []),
    ];
    clone.coverage_detail['生存金责任'] = attributeSurvivalPayoutProducts(
      clone.coverage_detail['生存金责任'],
      attrPolicies
    );
  }
  if (Array.isArray(clone?.members_models)) {
    clone.members_models = clone.members_models.map(sub => enrichModel(sub));
  }
  clone["company_catalog"] = getCompaniesCatalog();
  clone["company_summary"] = getSummary();
  clone["engine_version"] = ENGINE_VERSION;
  return clone;
}

export async function parsePdfWithPdfjs(fileBuffer, password, fixedName, pdfjsLib) {
  const candidates = [];
  if (password && password.trim()) candidates.push(password.trim());
  const guessedList = await guess_password(fixedName);
  for (const g of (Array.isArray(guessedList) ? guessedList : [guessedList])) {
    if (g && !candidates.includes(g)) candidates.push(g);
  }
  if (!candidates.includes("")) candidates.push("");

  let doc = null;
  let lastErr = null;

  for (const pwd of candidates) {
    try {
      const cleanData = new Uint8Array(fileBuffer.slice ? fileBuffer.slice(0) : fileBuffer);
      const loadingTask = pdfjsLib.getDocument({
        data: cleanData,
        password: pwd,
        cMapUrl: new URL('./cmaps/', import.meta.url).href,
        cMapPacked: true,
        isEvalSupported: false,
      });
      doc = await loadingTask.promise;
      break;
    } catch (err) {
      lastErr = err;
      if (err.name === "PasswordException" || String(err.message).toLowerCase().includes("password")) {
        continue;
      }
      throw err;
    }
  }

  if (!doc) {
    throw new Error("PDF 密码不正确，请在密码输入框中输入该 PDF 的正确密码（如客户姓名拼音等）");
  }

  const meta = await parse_meta(doc, fix_filename_encoding(fixedName));
  const realName = extract_client_name(fixedName);
  if (realName) meta["客户姓名"] = realName;
  _GEN_DATE = meta["生成日期"];

  return {
    meta,
    overview: await parse_overview(doc),
    insured_policies: await parse_insured_list(doc),
    applicant_policies: await parse_applicant_list(doc),
    coverage_summary: await parse_coverage_summary(doc),
    monthly: await parse_monthly(doc),
    annual: await parse_annual(doc),
    policy_details: await parse_policy_details(doc),
    family_list: await parse_family_list(doc),
    coverage_detail: await parse_coverage_detail(doc),
    future_detail: await parse_future_annuity_maturity(doc),
    source_file: fixedName,
  };
}

function deepCloneConfigData(val, fallback = null) {
  if (val === undefined || val === null) return fallback;
  return JSON.parse(JSON.stringify(val));
}

export function isStructuredConfig(obj) {
  return Boolean(
    obj &&
    typeof obj === 'object' &&
    obj.schema === CONFIG_SCHEMA &&
    obj.policies &&
    typeof obj.policies === 'object'
  );
}

export function generateStructuredConfig(mergedRaw, options = {}) {
  if (isStructuredConfig(mergedRaw)) {
    const cloned = deepCloneConfigData(mergedRaw, {});
    cloned.schema = CONFIG_SCHEMA;
    cloned.schema_version = cloned.schema_version || CONFIG_SCHEMA_VERSION;
    cloned.engine_version = ENGINE_VERSION;
    cloned.generated_at = cloned.generated_at || options.generatedAt || new Date().toISOString();
    if (!Array.isArray(cloned.source_files)) {
      cloned.source_files = options.sourceFiles ? [...options.sourceFiles] : [];
    }
    if (!cloned.client || typeof cloned.client !== 'object') {
      cloned.client = {};
    }
    if (options.birthday && !cloned.client.birthday) {
      cloned.client.birthday = String(options.birthday).trim();
    }
    if (!cloned.preferences || typeof cloned.preferences !== 'object') {
      cloned.preferences = {
        benchmarks: options.preferences?.benchmarks ? deepCloneConfigData(options.preferences.benchmarks, null) : null,
        family_profile: options.preferences?.family_profile ? deepCloneConfigData(options.preferences.family_profile, null) : null,
        advisor: {
          name: options.preferences?.advisor?.name || '',
          contact: options.preferences?.advisor?.contact || '',
          desc: options.preferences?.advisor?.desc || '',
        },
      };
    }
    if (!Array.isArray(cloned.members_configs)) {
      cloned.members_configs = [];
    }
    return cloned;
  }

  const raw = mergedRaw && typeof mergedRaw === 'object' ? mergedRaw : {};
  const meta = raw.meta && typeof raw.meta === 'object' ? raw.meta : {};
  const knownMetaKeys = new Set(['客户姓名', '生成日期', '邀请机构', '报告编号', '任务编号', '出生日期', '客户生日']);
  const extraMeta = {};
  for (const [k, v] of Object.entries(meta)) {
    if (!knownMetaKeys.has(k) && v !== undefined) {
      extraMeta[k] = deepCloneConfigData(v, v);
    }
  }

  let sourceFiles = [];
  if (Array.isArray(options.sourceFiles) && options.sourceFiles.length > 0) {
    sourceFiles = options.sourceFiles.filter(Boolean).map(s => String(s));
  } else if (raw.source_file) {
    sourceFiles = String(raw.source_file).split('、').map(s => s.trim()).filter(Boolean);
  }

  const generatedAt = options.generatedAt || new Date().toISOString();
  const prefs = options.preferences || {};

  const config = {
    schema: CONFIG_SCHEMA,
    schema_version: CONFIG_SCHEMA_VERSION,
    engine_version: ENGINE_VERSION,
    generated_at: generatedAt,
    source_files: sourceFiles,
    client: {
      name: meta['客户姓名'] || '本人',
      birthday: options.birthday || meta['出生日期'] || meta['客户生日'] || '',
      report_date: meta['生成日期'] || '',
      invite_org: meta['邀请机构'] || '',
      report_no: meta['报告编号'] || '',
      task_no: meta['任务编号'] || '',
      is_family: Boolean(raw.is_family),
      members: deepCloneConfigData(raw.family_members, []),
    },
    overview: deepCloneConfigData(raw.overview, {}),
    policies: {
      insured: deepCloneConfigData(raw.insured_policies, []),
      applicant: deepCloneConfigData(raw.applicant_policies, []),
      details: deepCloneConfigData(raw.policy_details, []),
      family_list: deepCloneConfigData(raw.family_list, {}),
    },
    coverage: {
      summary: deepCloneConfigData(raw.coverage_summary, {}),
      detail: deepCloneConfigData(raw.coverage_detail, {}),
      future_detail: deepCloneConfigData(raw.future_detail, {}),
    },
    cashflow: {
      monthly: deepCloneConfigData(raw.monthly, []),
      annual: deepCloneConfigData(raw.annual, {}),
    },
    preferences: {
      benchmarks: prefs.benchmarks ? deepCloneConfigData(prefs.benchmarks, null) : null,
      family_profile: prefs.family_profile ? deepCloneConfigData(prefs.family_profile, null) : null,
      advisor: {
        name: prefs.advisor?.name || '',
        contact: prefs.advisor?.contact || '',
        desc: prefs.advisor?.desc || '',
      },
    },
    members_configs: (raw.is_family && Array.isArray(raw.raw_reports) && raw.raw_reports.length > 1)
      ? raw.raw_reports.map(sub => generateStructuredConfig(sub, { generatedAt }))
      : [],
  };

  if (Object.keys(extraMeta).length > 0) {
    config.client.extra_meta = extraMeta;
  }

  return config;
}

export function configToRaw(config) {
  if (!config || typeof config !== 'object') {
    throw new Error('无效的配置文件对象');
  }
  if (!isStructuredConfig(config)) {
    return deepCloneConfigData(config, {});
  }

  const client = config.client || {};
  const meta = {
    ...(client.extra_meta ? deepCloneConfigData(client.extra_meta, {}) : {}),
    '客户姓名': client.name || '本人',
    '生成日期': client.report_date || '',
    '邀请机构': client.invite_org || '',
    '报告编号': client.report_no || '',
    '任务编号': client.task_no || '',
  };
  if (client.birthday) {
    meta['出生日期'] = client.birthday;
  }

  const raw = {
    meta,
    overview: deepCloneConfigData(config.overview, {}),
    insured_policies: deepCloneConfigData(config.policies?.insured, []),
    applicant_policies: deepCloneConfigData(config.policies?.applicant, []),
    policy_details: deepCloneConfigData(config.policies?.details, []),
    family_list: deepCloneConfigData(config.policies?.family_list, {}),
    coverage_summary: deepCloneConfigData(config.coverage?.summary, {}),
    coverage_detail: deepCloneConfigData(config.coverage?.detail, {}),
    future_detail: deepCloneConfigData(config.coverage?.future_detail, {}),
    monthly: deepCloneConfigData(config.cashflow?.monthly, []),
    annual: deepCloneConfigData(config.cashflow?.annual, {}),
    source_file: Array.isArray(config.source_files) ? config.source_files.join('、') : '',
    is_family: Boolean(client.is_family),
    family_members: deepCloneConfigData(client.members, []),
  };

  if (Array.isArray(config.members_configs) && config.members_configs.length > 1) {
    raw.raw_reports = config.members_configs.map(subCfg => configToRaw(subCfg));
  }

  return raw;
}

export function buildFromConfig(config) {
  const normalizedConfig = isStructuredConfig(config) ? config : generateStructuredConfig(config);
  const raw = configToRaw(normalizedConfig);
  const enriched = enrichModel(build(raw));
  enriched.config_meta = {
    schema: normalizedConfig.schema,
    schema_version: normalizedConfig.schema_version,
    generated_at: normalizedConfig.generated_at,
    source_files: deepCloneConfigData(normalizedConfig.source_files, []),
  };
  return enriched;
}

export async function parsePdfFilesToConfig(files, password, onProgress, pdfjsLib, options = {}) {
  if (!files || files.length === 0) {
    throw new Error("未选择任何保单文件");
  }

  const rawList = [];
  const sourceFiles = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const fixedName = file.name || ("报告" + (i + 1) + ".pdf");
    sourceFiles.push(fixedName);
    if (onProgress) onProgress(20 + Math.floor((i / files.length) * 45), "正在本地解析第 " + (i + 1) + "/" + files.length + " 份保单: " + fixedName);

    const arrayBuf = await file.arrayBuffer();
    const raw = await parsePdfWithPdfjs(arrayBuf, password, fixedName, pdfjsLib);
    rawList.push(raw);
  }

  if (onProgress) onProgress(72, "正在合并保单数据并生成结构化配置文件...");
  const mergedRaw = mergeFamilyRawReports(rawList);
  const config = generateStructuredConfig(mergedRaw, {
    ...options,
    sourceFiles,
  });
  return { config, raw: mergedRaw };
}

export async function parseAndBuildLocal(files, password, onProgress, pdfjsLib, options = {}) {
  const { config, raw } = await parsePdfFilesToConfig(files, password, onProgress, pdfjsLib, options);
  if (onProgress) onProgress(88, "结构化配置文件已生成，正在基于配置构建渲染模型...");
  const model = buildFromConfig(config);
  return { config, raw, model };
}
