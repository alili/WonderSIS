(function () {
  'use strict';

  var DEFAULT_SKILL_MD = [
    '---',
    'name: policy-analyzer',
    'description: 保单检视与保障缺口分析 Skill。支持六维雷达图健康度评分（保险额度/配置顺序/全家保障/精简无冗余/精准传承/制度红利）、法定继承人传承核验、家庭保额倾斜及结构化产品补充配置引导。',
    '---',
    '',
    '# Policy Analyzer Skill (保单检视分析器)',
    '',
    '本 Skill 规范了对中国银保信及保险公司官方《专属保单检视报告》提取数据的多维度分析、健康度雷达评分与产品补充引导流程。',
    '',
    '## 核心分析与六维雷达图评分体系',
    '',
    '1. **保险额度 (Coverage Adequacy)**：重疾（30-50万+）、百万医疗（100-400万）、定寿身故（50-100万+）、综合意外保额是否充足达标。',
    '2. **配置均衡 (Configuration Balance & Leverage)**：核验「先人身保障、后财富储蓄」原则与年缴保费杠杆匹配度。',
    '3. **全家保障 (Family Coverage)**：家庭多成员覆盖广度，坚持「先大人后小孩、家庭经济支柱优先倾斜」。',
    '4. **精简无冗余 (No Redundancy)**：检查同质小额医疗险、多份短期低额意外险是否存在无效重复交费。',
    '5. **精准传承 (Designated Beneficiary)**：核验身故受益人是否明确指定第一/第二顺位及份额比例。',
    '6. **制度红利 (Tax & Benefits)**：税优健康险与个人养老金每年最高 12,000 元/人税前抵扣额度的利用程度。'
  ].join('\n');

  if (typeof window !== 'undefined') {
    window.__POI_DEFAULT_SKILL_MD = DEFAULT_SKILL_MD;
  }
})();
