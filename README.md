# WonderSIS — 友邦 NewSIS 计划书增强浏览器插件

**WonderSIS** 是一款零外部依赖的 Chrome / Edge（Manifest V3）浏览器扩展，基于 **Google Stitch** 设计的「私人银行级财富工作台」视觉体系（详见 [DESIGN.md](./DESIGN.md)），专为改造友邦中国 NewSIS 系统（`https://m.aia.com.cn/NewSIS/*`）而打造，带来现代化的视觉体验、流畅的计划书创建流程，以及强大的**保障利益表下载（Excel / CSV / PNG）**、**精算级 IRR / 折合单利计算**与**多维交互式图表分析**。

---

## 核心功能亮点

### 1. 现代化界面重塑（Google Stitch 设计体系 · 无 FOUC 闪烁）
- **温润高级的视觉规范**：采用 Google Stitch 生成的 `WonderSIS Private Wealth Workspace` 配色与层级（暖珠白画布 `#F7F6F4`、纯白卡片 `#FFFFFF` 配合 `#E6E4E0` 细边框、深邃曜石蓝黑左侧导航栏 `#141821`、友邦传承深红 `#C8102E` 与香槟琥珀/翡翠绿语义色）。
- **登录页重塑与自动重登**：双栏精致卡片布局与几何线条装饰，支持本地 AES-GCM 加密保存账号密码、自动选定分公司、回车登录，并在会话超时返回登录页时安全自动重新登录（带防循环、验证码与失败熔断保护）。
- **统一导航与卡片工作台**：曜石左侧导航栏 + 清晰的 4 步进度指引；修复首页、我的建议书与表单控件的视觉层次与对比度（包括修复「计算保费」按钮暗蓝配红底几乎不可读的对比度问题）。
- **固定表头与首两列**：彻底解决 `width: 234%` 导致的横向滚动迷失问题，`保单年度`、`被保险人年龄` 及多级复合表头始终固定可见。

### 2. 流畅的计划书创建体验
- **客户信息快捷预设**：内置典型客户模板（`30岁男・本人・AA1内勤`、`0岁男宝・给子女` 等），支持「保存当前为模板」与「一键生成备注」。
- **职业弹框实时搜索**：在三栏级联职业选择器顶部注入关键词/代码实时过滤框及常用职业快捷入口（`AA1`、`AA2`、`儿童`、`学生`、`退休`）。
- **产品搜索与收藏**：在选品页支持按产品名称与代码（如 `传世盈佳`、`G_ISWLS6`、`WLABD`）实时筛选，并支持「★ 收藏」常用产品。
- **保额快捷按钮**：在主/附险页面保额输入框旁提供 `10万 / 30万 / 50万 / 100万 / 300万` 一键填入并自动触发原系统校验。

### 3. 保障利益表：下载、IRR / 单利测算与图表分析
- **全能表格解析引擎**：兼容友邦 2 级表头（如传世盈佳 18 列，自动剔除重复的 `保证利益_*` 干扰列）、3 级嵌套表头（如传世鑫选年金 23 列，精准识别合计年金并避免满期重复计入）及传统单场景表格。
- **精准 IRR & 折合单利计算**：
  - 使用区间扫描 + Newton-Raphson + 二分法兜底的高稳健 IRR 求解器。
  - 实时展示任意保单年度 / 年龄节点的 **保证 IRR**、**红利 IRR**、**折合单利**、**回报倍数** 与 **回本年度/年龄**。
  - 支持 **红利实现率模拟滑块（0%–120%）**，以及 **年初交费 / 年末交费**、**年金现金流口径** 与 **列映射手动修正**。
- **4 大交互式高清图表（Retina Canvas）**：
  1. `利益成长曲线`（累计保费 vs 保证总利益 vs 红利总利益 vs 模拟实现率 + 自动标出回本点）
  2. `IRR & 单利曲线`（复利 IRR 与折合单利双线走势 + 2.5%/3.0% 参考线）
  3. `现金流分析`（保费支出 vs 年金领取/现价净增值柱线组合图）
  4. `关键节点对比`（关键里程碑柱状图 + 回报倍数与 IRR 标签）
- **一键导出**：
  - **Excel (`.xlsx`)**：纯前端生成的标准 OOXML 双工作表工作簿（Sheet 1 完整利益表保留多级合并表头、冻结窗格与追加的 IRR/单利列；Sheet 2 关键指标与里程碑摘要表）。
  - **CSV (`.csv`)**：带 UTF-8 BOM，Excel 打开中文零乱码。
  - **高清图表 PNG**：带标题、图例与免责标注，可直接发给客户。
  - **复制客户摘要**：生成结构化微信沟通文案。

---

## 安装指南（Chrome / Edge）

1. 将项目下载到本地电脑（任选一种方式）：
   - **方式 A（Git 克隆）**：在本地终端执行：
     ```bash
     git clone https://github.com/alili/WonderSIS.git
     ```
   - **方式 B（直接下载压缩包）**：访问 [https://github.com/alili/WonderSIS](https://github.com/alili/WonderSIS)，点击 **Code → Download ZIP** 并解压到本地文件夹（注意选择包含 `manifest.json` 的内层目录）。
2. 打开 Chrome 地址栏输入 `chrome://extensions/`（Edge 输入 `edge://extensions/`）。
3. 打开右上角的 **开发者模式（Developer mode）**。
4. 点击 **加载已解压的扩展程序（Load unpacked）**。
5. 选择本地解压或克隆后的 `WonderSIS` 目录（需包含 `manifest.json`）。
6. 访问 `https://m.aia.com.cn/NewSIS/SIS/web/login/login.html`，插件将自动生效；点击浏览器右上角 WonderSIS 图标可随时开关各功能模块。

---

## IRR 与折合单利测算口径说明

1. **现金流时点（默认：年初交费，行业标准）**：
   - 第 $y$ 保单年度交纳的保费计入 $t = y - 1$ 期现金流出（$-P_y$）。
   - 第 $y$ 保单年度领取的年金 / 生存金计入 $t = y$ 期现金流入（$+A_y$）。
   - 测算截止至第 $Y$ 保单年度末时，末期退保现金价值（为避免与已逐年计入的累计领取年金重复计算，采用 `生存总利益 - 累计领取年金`，无年金列时取退保现金价值）计入 $t = Y$ 期现金流入。
   - 可在「口径设置」中切换为「年末交费」或「终值一次性口径」。
2. **折合单利（Equivalent Simple Annualized Rate）**：
   $$\text{折合单利} = \frac{\text{总利益} - \text{累计保费}}{\sum_{i} P_i \times \text{资金占用年数}_i}$$
   按每笔保费的实际占用年数加权计算，客观衡量长期资金等效单利回报。

---

## 项目结构

```text
WonderSIS/
├── DESIGN.md                             # Google Stitch 设计系统与视觉规范
├── manifest.json                         # MV3 扩展清单
├── icons/                                # 16/32/48/128 PNG 图标
├── popup/                                # 扩展设置弹窗 (HTML/CSS/JS)
├── scripts/
│   └── generate-icons.py                 # 图标生成脚本
├── src/
│   ├── charts/chart-engine.js            # 零依赖 Retina Canvas 交互图表引擎
│   ├── content/
│   │   ├── early-init.js                 # document_start 路由与主题防闪烁注入
│   │   └── main.js                       # 主入口与实时配置监听
│   ├── core/
│   │   ├── settings.js                   # 配置存储与通用格式化工具
│   │   ├── table-parser.js               # 多级表头扁平化与列语义识别
│   │   ├── finance.js                    # IRR / 折合单利 / 回本分析引擎
│   │   └── exporter.js                   # 纯前端 XLSX / CSV / 摘要导出器
│   ├── features/
│   │   ├── login-enhancer.js             # 登录页增强
│   │   ├── creation-enhancer.js          # 计划书创建全流程加速器
│   │   └── benefit-table-enhancer.js     # 保障利益表增强套件
│   └── styles/
│       ├── wondersis-theme.css           # 现代化全局视觉重塑样式
│       └── wondersis-components.css      # 注入组件与图表样式
└── tests/
    ├── fixtures/aia-tables.js            # 真实 AIA 表格结构测试夹具
    ├── finance.test.js                   # 解析器与精算引擎单元测试
    ├── exporter.test.js                  # CSV 与 OOXML XLSX 结构校验测试
    └── harness/                          # 本地可视化预览工作台 (preview.html)
```

---

## 运行本地测试与预览

```bash
# 1. JS 语法检查
for f in popup/*.js src/*/*.js tests/*.js tests/fixtures/*.js tests/harness/*.js; do node --check "$f" || exit 1; done

# 2. 运行精算引擎、表格解析与 XLSX 导出自动化测试
node --test tests/finance.test.js tests/exporter.test.js
```
