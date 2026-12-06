# WonderSIS Design System (`DESIGN.md`)

> **Generated & Refined via Google Stitch MCP**
> - **Stitch Project**: `WonderSIS — AIA NewSIS Wealth Studio` (`projects/3906145671198399853`)
> - **Stitch Design System Asset**: `WonderSIS Private Wealth Workspace` (`assets/ba1399be8a09497a9441274f32ac53d3`)
> - **Studio Link**: https://stitch.withgoogle.com/projects/3906145671198399853

---

## 1. Brand & Aesthetic Direction

**WonderSIS Private Wealth Workspace** transforms AIA China's legacy NewSIS system into a luxury private-banking and actuarial wealth-management workspace.

- **Editorial Warmth**: Warm pearl alabaster canvas (`#F7F6F4`) replaces sterile gray/white backgrounds, reducing visual fatigue while evoking fine financial stationery.
- **Architectural Discipline**: Pure white surfaces (`#FFFFFF`), crisp `1px solid #E6E4E0` hairline dividers, whisper-quiet shadows (`0 1px 3px rgba(20, 24, 33, 0.04)`), and tabular numeric alignment (`tabular-nums`) give complex actuarial illustrations calm clarity.
- **Anchored Obsidian Navigation**: Deep warm obsidian (`#141821`) grounds the persistent left navigation rail, keeping workspace chrome distinct from analytical content.

---

## 2. Design Tokens

| Token | Value | Role |
|---|---|---|
| `--ws-bg` | `#F7F6F4` | Warm pearl alabaster page canvas |
| `--ws-surface` | `#FFFFFF` | Elevated cards, inputs, table surfaces |
| `--ws-surface-subtle` | `#FAF9F7` | Control strips, table footers, secondary sections |
| `--ws-surface-tray` | `#F2F1EE` | Segmented pill trays & multi-row table headers |
| `--ws-rail` | `#141821` | Deep warm obsidian navigation rail |
| `--ws-rail-hover` | `#1F2533` | Obsidian rail hover state |
| `--ws-editorial-dark` | `#1E2330` | Analytics suite header banner |
| `--ws-text` | `#141821` | Primary obsidian ink |
| `--ws-text-secondary` | `#525866` | Secondary slate labels & muted copy |
| `--ws-muted` | `#6B7280` | Captions, placeholders, axis ticks |
| `--ws-border` | `#E6E4E0` | Primary 1px hairline border |
| `--ws-border-subtle` | `#EEECE8` | Inner table cell hairlines |
| `--ws-crimson` | `#C8102E` | Primary AIA heritage crimson CTA & dividend accent |
| `--ws-crimson-dark` | `#9E001F` | Crimson hover / pressed state |
| `--ws-crimson-soft` | `#FFF5F6` | Subtle crimson tint (hover rows, IRR columns) |
| `--ws-crimson-border` | `#F3C4CC` | Soft crimson accent border |
| `--ws-amber` | `#D97706` | Guaranteed benefits & milestone callouts |
| `--ws-amber-soft` | `rgba(217, 119, 6, 0.12)` | Amber badge tint |
| `--ws-emerald` | `#059669` | Breakeven indicators & positive yield highlights |
| `--ws-emerald-soft` | `#DCFCE7` | Breakeven table row highlight fill |
| `--ws-teal` | `#0284C7` | Simulated dividend realization curve |

### Typography & Numerals
- **Font Stack**: `Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif` (zero external CDN requests for MV3 offline reliability).
- **Numeric Discipline**: `font-variant-numeric: tabular-nums` enforced across all KPI figures, range sliders, tooltips, and actuarial table cells.
- **Scale**:
  - `kpi-lg`: `24px–26px`, weight `700`, tracking `-0.02em`
  - `headline-sm`: `16px–18px`, weight `700`, tracking `-0.01em`
  - `body-sm`: `12.5px–13px`, weight `400–500`
  - `label-sm`: `11px–11.5px`, weight `600`, tracking `0.02em`

### Radii & Elevation
- **Inputs / Pills / Badges**: `6px`–`8px` (pill toggles `9999px`)
- **Cards / Tables / Analytics Panels**: `12px`–`14px`
- **Split Auth Card / Modals**: `16px`
- **Card Shadow**: `0 1px 3px rgba(20, 24, 33, 0.04), 0 1px 2px rgba(20, 24, 33, 0.03)`
- **Elevated Shadow**: `0 12px 28px -8px rgba(20, 24, 33, 0.12), 0 2px 6px rgba(20, 24, 33, 0.04)`

---

## 3. Component Grammar Across Screens

1. **Login (`screen2_login`)**:
   - Warm alabaster full-height canvas with understated top brand bar and clean copyright footer.
   - Centered 2-column split card (`max-width: 880px`): left `#C8102E -> #9E001F` editorial panel with subtle geometric line accents; right airy white form with compact `15px` checkbox, primary crimson `登录`, and secondary white-bordered `NT账号登录`.
2. **Navigation Rail & 4-Step Stepper (`screen1_analytics`, `screen3_creation`)**:
   - Obsidian `#141821` rail with `3px` crimson left accent bar on active route; adjacent `#FFFFFF` stepper column (`border-right: 1px solid #E6E4E0`) displaying numbered step circles.
3. **Product Selection (`screen3_creation`)**:
   - Unified `产品快筛` toolbar card with search input, `仅看收藏` toggle, and count pill; rounded category filter pills; spacious white product cards (`padding-right: 40px` separating titles from the top-right star icon).
4. **Actuarial Analytics Suite & Precision Table (`screen1_analytics`)**:
   - Segmented pill top tab tray (`#F2F1EE` container, crimson active pill).
   - Obsidian `#1E2330` analytics header bar with outline-glass export buttons (`Excel`, `CSV`, `PNG`, `复制摘要`) + primary crimson `口径设置`.
   - Divided 5-column KPI strip (`1px solid #E6E4E0` vertical hairlines, emerald breakeven pill, crimson dividend IRR, amber guaranteed IRR).
   - Dual interactive slider strip (`目标检视年龄 / 年度` + `红利实现率模拟`) with crisp crimson slider thumbs.
   - Elevated 4-tab Chart Studio with smooth dual-area growth curves and non-overlapping reference markers.
   - Precision actuarial table with sticky multi-row `#F2F1EE` header, sticky first 2 columns, emerald breakeven row (`#DCFCE7`), and soft crimson IRR/单利 columns (`#FFF7F8`).
