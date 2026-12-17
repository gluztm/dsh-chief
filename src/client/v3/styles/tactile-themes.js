/**
 * src/client/v3/styles/tactile-themes.js — 五套主题 × 黑白模式全量按钮/边框视觉统一与微交互系统
 *
 * 覆盖范围：
 *   1. 主面板/侧边栏 (.dnb-panel.cui-v3-host[data-cui-theme="class|slate|linen|glass|prism"])
 *   2. DSH 原生设置页 (.cui-host-settings[data-cui-theme="class|slate|linen|glass|prism"])
 *   3. 兼容社区皮肤 (tide) 与自定义 DIY (custom)，保留其 --cui-* 动态主题色板
 *   4. 全部亮色选择器行均严格以 `html[data-ds-theme-source="light"] ` 开头以供 expandLightThemeSelectors 展开
 */
import { CUI_THEMES, CUI_CLASS_DARK, CUI_CLASS_LIGHT } from '../themes.js'

const CUI_TAC_SLATE = CUI_THEMES['slate']
const CUI_TAC_LINEN = CUI_THEMES['linen']
const CUI_TAC_GLASS = CUI_THEMES['glass']
const CUI_TAC_PRISM = CUI_THEMES['prism']
const CUI_TAC_CLASS = CUI_THEMES['class']

function cuiTacLightRules(selectors, body) {
  return selectors
    .map(sel => `  html[data-ds-theme-source="light"] ${sel} {\n${body}\n  }`)
    .join('\n')
}

export const CSS_CUI_TACTILE_THEMES = `
  /* ============================================================================
   * 1. DSH 原生设置页 (.cui-host-settings) 五套主题基础令牌桥接（Dark & Light）
   * ============================================================================ */
  .cui-host-settings {
    --cui-font-sans: ${CUI_TAC_SLATE.fontSans};
    --cui-font-title: ${CUI_TAC_SLATE.fontTitle};
    --cui-font-mono: ${CUI_TAC_SLATE.fontMono};
    --cui-radius: ${CUI_TAC_SLATE.radius};
    --cui-card-radius: ${CUI_TAC_SLATE.cardRadius};
    --cui-btn-radius: ${CUI_TAC_SLATE.btnRadius};
    --cui-panel: ${CUI_TAC_SLATE.dark.panel};
    --cui-card: ${CUI_TAC_SLATE.dark.card};
    --cui-card-hover: ${CUI_TAC_SLATE.dark.cardHover};
    --cui-well: ${CUI_TAC_SLATE.dark.well};
    --cui-well-shadow: ${CUI_TAC_SLATE.dark.wellShadow};
    --cui-bevel: ${CUI_TAC_SLATE.dark.bevel};
    --cui-border: ${CUI_TAC_SLATE.dark.border};
    --cui-border-strong: ${CUI_TAC_SLATE.dark.borderStrong};
    --cui-text: ${CUI_TAC_SLATE.dark.text};
    --cui-text-2: ${CUI_TAC_SLATE.dark.muted};
    --cui-muted: ${CUI_TAC_SLATE.dark.muted};
    --cui-faint: ${CUI_TAC_SLATE.dark.faint};
    --cui-accent: ${CUI_TAC_SLATE.dark.accent};
    --cui-accent-hi: ${CUI_TAC_SLATE.dark.accentHi};
    --cui-accent-soft: ${CUI_TAC_SLATE.dark.accentSoft};
    --cui-accent-border: ${CUI_TAC_SLATE.dark.accentBorder};
    --cui-green: ${CUI_TAC_SLATE.dark.green};
    --cui-green-soft: ${CUI_TAC_SLATE.dark.greenSoft};
    --cui-red: ${CUI_TAC_SLATE.dark.red};
    --cui-coral: ${CUI_TAC_SLATE.dark.red};
    --cui-red-soft: ${CUI_TAC_SLATE.dark.redSoft};
    --cui-amber: ${CUI_TAC_SLATE.dark.amber};
    --cui-magenta: ${CUI_TAC_SLATE.dark.magenta};
    font-family: var(--cui-font-sans);
    color: var(--cui-text);
  }
  html[data-ds-theme-source="light"] .cui-host-settings {
    --cui-panel: ${CUI_TAC_SLATE.light.panel};
    --cui-card: ${CUI_TAC_SLATE.light.card};
    --cui-card-hover: ${CUI_TAC_SLATE.light.cardHover};
    --cui-well: ${CUI_TAC_SLATE.light.well};
    --cui-well-shadow: ${CUI_TAC_SLATE.light.wellShadow};
    --cui-bevel: ${CUI_TAC_SLATE.light.bevel};
    --cui-border: ${CUI_TAC_SLATE.light.border};
    --cui-border-strong: ${CUI_TAC_SLATE.light.borderStrong};
    --cui-text: ${CUI_TAC_SLATE.light.text};
    --cui-text-2: ${CUI_TAC_SLATE.light.muted};
    --cui-muted: ${CUI_TAC_SLATE.light.muted};
    --cui-faint: ${CUI_TAC_SLATE.light.faint};
    --cui-accent: ${CUI_TAC_SLATE.light.accent};
    --cui-accent-hi: ${CUI_TAC_SLATE.light.accentHi};
    --cui-accent-soft: ${CUI_TAC_SLATE.light.accentSoft};
    --cui-accent-border: ${CUI_TAC_SLATE.light.accentBorder};
    --cui-green: ${CUI_TAC_SLATE.light.green};
    --cui-green-soft: ${CUI_TAC_SLATE.light.greenSoft};
    --cui-red: ${CUI_TAC_SLATE.light.red};
    --cui-coral: ${CUI_TAC_SLATE.light.red};
    --cui-red-soft: ${CUI_TAC_SLATE.light.redSoft};
    --cui-amber: ${CUI_TAC_SLATE.light.amber};
    --cui-magenta: ${CUI_TAC_SLATE.light.magenta};
    color: var(--cui-text);
  }

  .cui-host-settings[data-cui-theme="class"] {
    --cui-font-sans: ${CUI_TAC_CLASS.fontSans};
    --cui-font-title: ${CUI_TAC_CLASS.fontTitle};
    --cui-radius: ${CUI_TAC_CLASS.radius};
    --cui-card-radius: ${CUI_TAC_CLASS.cardRadius};
    --cui-btn-radius: ${CUI_TAC_CLASS.btnRadius};
    --cui-panel: ${CUI_CLASS_DARK.panel};
    --cui-card: ${CUI_CLASS_DARK.card};
    --cui-card-hover: ${CUI_CLASS_DARK.cardHover};
    --cui-well: ${CUI_CLASS_DARK.well};
    --cui-well-shadow: ${CUI_CLASS_DARK.wellShadow};
    --cui-bevel: ${CUI_CLASS_DARK.bevel};
    --cui-border: ${CUI_CLASS_DARK.border};
    --cui-border-strong: ${CUI_CLASS_DARK.borderStrong};
    --cui-text: ${CUI_CLASS_DARK.text};
    --cui-text-2: ${CUI_CLASS_DARK.muted};
    --cui-muted: ${CUI_CLASS_DARK.muted};
    --cui-faint: ${CUI_CLASS_DARK.faint};
    --cui-accent: ${CUI_CLASS_DARK.accent};
    --cui-accent-hi: ${CUI_CLASS_DARK.accentHi};
    --cui-accent-soft: ${CUI_CLASS_DARK.accentSoft};
    --cui-accent-border: ${CUI_CLASS_DARK.accentBorder};
    --cui-green: ${CUI_CLASS_DARK.green};
    --cui-red: ${CUI_CLASS_DARK.red};
    --cui-coral: ${CUI_CLASS_DARK.red};
  }
  html[data-ds-theme-source="light"] .cui-host-settings[data-cui-theme="class"] {
    --cui-panel: ${CUI_CLASS_LIGHT.panel};
    --cui-card: ${CUI_CLASS_LIGHT.card};
    --cui-card-hover: ${CUI_CLASS_LIGHT.cardHover};
    --cui-well: ${CUI_CLASS_LIGHT.well};
    --cui-well-shadow: ${CUI_CLASS_LIGHT.wellShadow};
    --cui-bevel: ${CUI_CLASS_LIGHT.bevel};
    --cui-border: ${CUI_CLASS_LIGHT.border};
    --cui-border-strong: ${CUI_CLASS_LIGHT.borderStrong};
    --cui-text: ${CUI_CLASS_LIGHT.text};
    --cui-text-2: ${CUI_CLASS_LIGHT.muted};
    --cui-muted: ${CUI_CLASS_LIGHT.muted};
    --cui-faint: ${CUI_CLASS_LIGHT.faint};
    --cui-accent: ${CUI_CLASS_LIGHT.accent};
    --cui-accent-hi: ${CUI_CLASS_LIGHT.accentHi};
    --cui-accent-soft: ${CUI_CLASS_LIGHT.accentSoft};
    --cui-accent-border: ${CUI_CLASS_LIGHT.accentBorder};
    --cui-green: ${CUI_CLASS_LIGHT.green};
    --cui-red: ${CUI_CLASS_LIGHT.red};
    --cui-coral: ${CUI_CLASS_LIGHT.red};
  }

  .cui-host-settings[data-cui-theme="linen"] {
    --cui-font-sans: ${CUI_TAC_LINEN.fontSans};
    --cui-font-title: ${CUI_TAC_LINEN.fontTitle};
    --cui-radius: ${CUI_TAC_LINEN.radius};
    --cui-card-radius: ${CUI_TAC_LINEN.cardRadius};
    --cui-btn-radius: ${CUI_TAC_LINEN.btnRadius};
    --cui-panel: ${CUI_TAC_LINEN.dark.panel};
    --cui-card: ${CUI_TAC_LINEN.dark.card};
    --cui-card-hover: ${CUI_TAC_LINEN.dark.cardHover};
    --cui-well: ${CUI_TAC_LINEN.dark.well};
    --cui-well-shadow: none;
    --cui-bevel: none;
    --cui-border: ${CUI_TAC_LINEN.dark.border};
    --cui-border-strong: ${CUI_TAC_LINEN.dark.borderStrong};
    --cui-text: ${CUI_TAC_LINEN.dark.text};
    --cui-text-2: ${CUI_TAC_LINEN.dark.muted};
    --cui-muted: ${CUI_TAC_LINEN.dark.muted};
    --cui-faint: ${CUI_TAC_LINEN.dark.faint};
    --cui-accent: ${CUI_TAC_LINEN.dark.accent};
    --cui-accent-hi: ${CUI_TAC_LINEN.dark.accentHi};
    --cui-accent-soft: ${CUI_TAC_LINEN.dark.accentSoft};
    --cui-accent-border: ${CUI_TAC_LINEN.dark.accentBorder};
    --cui-green: ${CUI_TAC_LINEN.dark.green};
    --cui-red: ${CUI_TAC_LINEN.dark.red};
    --cui-coral: ${CUI_TAC_LINEN.dark.red};
    --cui-ed-shadow: 0 18px 48px -28px rgba(0, 0, 0, 0.72), 0 8px 18px -12px rgba(0, 0, 0, 0.45), 0 0 0 0.5px rgba(222, 220, 209, 0.16);
    --cui-ed-shadow-hover: 0 22px 56px -26px rgba(0, 0, 0, 0.80), 0 10px 22px -12px rgba(0, 0, 0, 0.52), 0 0 0 0.5px rgba(222, 220, 209, 0.28);
  }
  html[data-ds-theme-source="light"] .cui-host-settings[data-cui-theme="linen"] {
    --cui-panel: ${CUI_TAC_LINEN.light.panel};
    --cui-card: ${CUI_TAC_LINEN.light.card};
    --cui-card-hover: ${CUI_TAC_LINEN.light.cardHover};
    --cui-well: ${CUI_TAC_LINEN.light.well};
    --cui-border: ${CUI_TAC_LINEN.light.border};
    --cui-border-strong: ${CUI_TAC_LINEN.light.borderStrong};
    --cui-text: ${CUI_TAC_LINEN.light.text};
    --cui-text-2: ${CUI_TAC_LINEN.light.muted};
    --cui-muted: ${CUI_TAC_LINEN.light.muted};
    --cui-faint: ${CUI_TAC_LINEN.light.faint};
    --cui-accent: ${CUI_TAC_LINEN.light.accent};
    --cui-accent-hi: ${CUI_TAC_LINEN.light.accentHi};
    --cui-accent-soft: ${CUI_TAC_LINEN.light.accentSoft};
    --cui-accent-border: ${CUI_TAC_LINEN.light.accentBorder};
    --cui-green: ${CUI_TAC_LINEN.light.green};
    --cui-red: ${CUI_TAC_LINEN.light.red};
    --cui-coral: ${CUI_TAC_LINEN.light.red};
    --cui-ed-shadow: 0 12px 32px -16px rgba(74, 44, 24, 0.14), 0 4px 12px -6px rgba(74, 44, 24, 0.08), 0 0 0 0.5px rgba(92, 60, 40, 0.14);
    --cui-ed-shadow-hover: 0 16px 38px -14px rgba(74, 44, 24, 0.18), 0 6px 16px -6px rgba(74, 44, 24, 0.12), 0 0 0 0.5px rgba(201, 100, 66, 0.34);
  }

  .cui-host-settings[data-cui-theme="glass"] {
    --cui-font-sans: ${CUI_TAC_GLASS.fontSans};
    --cui-font-title: ${CUI_TAC_GLASS.fontTitle};
    --cui-radius: ${CUI_TAC_GLASS.radius};
    --cui-card-radius: ${CUI_TAC_GLASS.cardRadius};
    --cui-btn-radius: ${CUI_TAC_GLASS.btnRadius};
    --cui-panel: ${CUI_TAC_GLASS.dark.panel};
    --cui-card: ${CUI_TAC_GLASS.dark.card};
    --cui-card-hover: ${CUI_TAC_GLASS.dark.cardHover};
    --cui-well: ${CUI_TAC_GLASS.dark.well};
    --cui-well-shadow: none;
    --cui-bevel: ${CUI_TAC_GLASS.dark.bevel};
    --cui-border: ${CUI_TAC_GLASS.dark.border};
    --cui-border-strong: ${CUI_TAC_GLASS.dark.borderStrong};
    --cui-text: ${CUI_TAC_GLASS.dark.text};
    --cui-text-2: ${CUI_TAC_GLASS.dark.muted};
    --cui-muted: ${CUI_TAC_GLASS.dark.muted};
    --cui-faint: ${CUI_TAC_GLASS.dark.faint};
    --cui-accent: ${CUI_TAC_GLASS.dark.accent};
    --cui-accent-hi: ${CUI_TAC_GLASS.dark.accentHi};
    --cui-accent-soft: ${CUI_TAC_GLASS.dark.accentSoft};
    --cui-accent-border: ${CUI_TAC_GLASS.dark.accentBorder};
    --cui-green: ${CUI_TAC_GLASS.dark.green};
    --cui-red: ${CUI_TAC_GLASS.dark.red};
    --cui-coral: ${CUI_TAC_GLASS.dark.red};
    --cui-mica-card: rgb(18 25 38 / min(.66, calc(var(--dsh-skin-bubble-alpha, .52) * .72)));
    --cui-mica-card-raised: rgb(23 32 48 / min(.74, calc(var(--dsh-skin-bubble-alpha, .52) * .84)));
    --cui-mica-rim: rgba(206, 226, 248, 0.22);
    --cui-mica-rim-soft: rgba(206, 226, 248, 0.14);
    --cui-mica-edge: inset 0 1px 0 rgba(255, 255, 255, 0.16), inset 0 -1px 0 rgba(255, 255, 255, 0.03);
    --cui-mica-drop: 0 2px 6px rgba(2, 8, 18, 0.28), 0 12px 28px rgba(2, 8, 18, 0.36);
    --cui-mica-hover: rgba(168, 208, 238, 0.09);
    --cui-mica-active: rgba(86, 180, 211, 0.16);
  }
  html[data-ds-theme-source="light"] .cui-host-settings[data-cui-theme="glass"] {
    --cui-panel: ${CUI_TAC_GLASS.light.panel};
    --cui-card: ${CUI_TAC_GLASS.light.card};
    --cui-card-hover: ${CUI_TAC_GLASS.light.cardHover};
    --cui-well: ${CUI_TAC_GLASS.light.well};
    --cui-bevel: ${CUI_TAC_GLASS.light.bevel};
    --cui-border: ${CUI_TAC_GLASS.light.border};
    --cui-border-strong: ${CUI_TAC_GLASS.light.borderStrong};
    --cui-text: ${CUI_TAC_GLASS.light.text};
    --cui-text-2: ${CUI_TAC_GLASS.light.muted};
    --cui-muted: ${CUI_TAC_GLASS.light.muted};
    --cui-faint: ${CUI_TAC_GLASS.light.faint};
    --cui-accent: ${CUI_TAC_GLASS.light.accent};
    --cui-accent-hi: ${CUI_TAC_GLASS.light.accentHi};
    --cui-accent-soft: ${CUI_TAC_GLASS.light.accentSoft};
    --cui-accent-border: ${CUI_TAC_GLASS.light.accentBorder};
    --cui-green: ${CUI_TAC_GLASS.light.green};
    --cui-red: ${CUI_TAC_GLASS.light.red};
    --cui-coral: ${CUI_TAC_GLASS.light.red};
    --cui-mica-card: rgba(250, 252, 255, 0.82);
    --cui-mica-card-raised: rgba(255, 255, 255, 0.90);
    --cui-mica-rim: rgba(34, 52, 78, 0.18);
    --cui-mica-rim-soft: rgba(34, 52, 78, 0.12);
    --cui-mica-edge: inset 0 1px 0 rgba(255, 255, 255, 0.94), inset 0 -1px 0 rgba(34, 52, 78, 0.04);
    --cui-mica-drop: 0 2px 6px rgba(24, 38, 62, 0.06), 0 10px 24px rgba(24, 38, 62, 0.09);
    --cui-mica-hover: rgba(46, 111, 142, 0.08);
    --cui-mica-active: rgba(46, 111, 142, 0.13);
  }

  .cui-host-settings[data-cui-theme="prism"] {
    --cui-font-sans: ${CUI_TAC_PRISM.fontSans};
    --cui-font-title: ${CUI_TAC_PRISM.fontTitle};
    --cui-radius: ${CUI_TAC_PRISM.radius};
    --cui-card-radius: ${CUI_TAC_PRISM.cardRadius};
    --cui-btn-radius: ${CUI_TAC_PRISM.btnRadius};
    --cui-prism-grad: linear-gradient(135deg, #3D9BFF 0%, #A06BFF 38%, #FF5FA2 72%, #FFC24B 100%);
    --cui-prism-conic: conic-gradient(from 0deg, #3D9BFF, #A06BFF, #FF5FA2, #FFC24B, #3D9BFF);
    --cui-prism-btn-grad: linear-gradient(135deg, #3D9BFF 0%, #7C6BFF 55%, #B07CFF 100%);
    --cui-prism-rim-accent: #B07CFF;
    --cui-prism-card-accent: #3D9BFF;
    --cui-panel: ${CUI_TAC_PRISM.dark.panel};
    --cui-card: ${CUI_TAC_PRISM.dark.card};
    --cui-card-hover: ${CUI_TAC_PRISM.dark.cardHover};
    --cui-well: ${CUI_TAC_PRISM.dark.well};
    --cui-well-shadow: ${CUI_TAC_PRISM.dark.wellShadow};
    --cui-bevel: ${CUI_TAC_PRISM.dark.bevel};
    --cui-border: ${CUI_TAC_PRISM.dark.border};
    --cui-border-strong: ${CUI_TAC_PRISM.dark.borderStrong};
    --cui-text: ${CUI_TAC_PRISM.dark.text};
    --cui-text-2: ${CUI_TAC_PRISM.dark.muted};
    --cui-muted: ${CUI_TAC_PRISM.dark.muted};
    --cui-faint: ${CUI_TAC_PRISM.dark.faint};
    --cui-accent: ${CUI_TAC_PRISM.dark.accent};
    --cui-accent-hi: ${CUI_TAC_PRISM.dark.accentHi};
    --cui-accent-soft: ${CUI_TAC_PRISM.dark.accentSoft};
    --cui-accent-border: ${CUI_TAC_PRISM.dark.accentBorder};
    --cui-green: ${CUI_TAC_PRISM.dark.green};
    --cui-red: ${CUI_TAC_PRISM.dark.red};
    --cui-coral: ${CUI_TAC_PRISM.dark.red};
    --cui-magenta: ${CUI_TAC_PRISM.dark.magenta};
  }
  html[data-ds-theme-source="light"] .cui-host-settings[data-cui-theme="prism"] {
    --cui-prism-grad: linear-gradient(135deg, #4C8DF6 0%, #9B72CB 38%, #D96570 72%, #F2B84B 100%);
    --cui-prism-conic: conic-gradient(from 0deg, #4C8DF6, #9B72CB, #D96570, #F2B84B, #4C8DF6);
    --cui-prism-btn-grad: linear-gradient(135deg, #4C8DF6 0%, #7B6FD6 60%, #9B72CB 100%);
    --cui-prism-rim-accent: #6B4CC7;
    --cui-prism-card-accent: #4B79D6;
    --cui-panel: ${CUI_TAC_PRISM.light.panel};
    --cui-card: ${CUI_TAC_PRISM.light.card};
    --cui-card-hover: ${CUI_TAC_PRISM.light.cardHover};
    --cui-well: ${CUI_TAC_PRISM.light.well};
    --cui-well-shadow: ${CUI_TAC_PRISM.light.wellShadow};
    --cui-bevel: ${CUI_TAC_PRISM.light.bevel};
    --cui-border: ${CUI_TAC_PRISM.light.border};
    --cui-border-strong: ${CUI_TAC_PRISM.light.borderStrong};
    --cui-text: ${CUI_TAC_PRISM.light.text};
    --cui-text-2: ${CUI_TAC_PRISM.light.muted};
    --cui-muted: ${CUI_TAC_PRISM.light.muted};
    --cui-faint: ${CUI_TAC_PRISM.light.faint};
    --cui-accent: ${CUI_TAC_PRISM.light.accent};
    --cui-accent-hi: ${CUI_TAC_PRISM.light.accentHi};
    --cui-accent-soft: ${CUI_TAC_PRISM.light.accentSoft};
    --cui-accent-border: ${CUI_TAC_PRISM.light.accentBorder};
    --cui-green: ${CUI_TAC_PRISM.light.green};
    --cui-red: ${CUI_TAC_PRISM.light.red};
    --cui-coral: ${CUI_TAC_PRISM.light.red};
    --cui-magenta: ${CUI_TAC_PRISM.light.magenta};
  }

  .cui-host-settings[data-dnb-skin="tide"] {
    --cui-panel: #0B1420;
    --cui-card: #122033;
    --cui-card-hover: #182A42;
    --cui-well: #0E1826;
    --cui-border: rgba(122, 170, 240, 0.22);
    --cui-border-strong: rgba(122, 170, 240, 0.36);
    --cui-text: #EAF2FC;
    --cui-text-2: rgba(218, 232, 248, 0.78);
    --cui-muted: rgba(218, 232, 248, 0.78);
    --cui-accent: #5C98F0;
    --cui-accent-hi: #7AAAF0;
    --cui-accent-soft: rgba(122, 170, 240, 0.16);
    --cui-accent-border: rgba(122, 170, 240, 0.44);
  }
  html[data-ds-theme-source="light"] .cui-host-settings[data-dnb-skin="tide"] {
    --cui-panel: #EDF4FC;
    --cui-card: #F7FBFF;
    --cui-card-hover: #E6F0FA;
    --cui-well: #E2ECF7;
    --cui-border: rgba(48, 102, 184, 0.18);
    --cui-border-strong: rgba(48, 102, 184, 0.32);
    --cui-text: #0F1E36;
    --cui-text-2: #41587A;
    --cui-muted: #41587A;
    --cui-accent: #2D6FD8;
    --cui-accent-hi: #1D58B8;
    --cui-accent-soft: rgba(45, 111, 216, 0.12);
    --cui-accent-border: rgba(45, 111, 216, 0.36);
  }

  /* ============================================================================
   * 2. 五套主题 × 黑白模式 语义触感令牌 (--cui-t-*)
   *    同时覆盖主面板 (.dnb-panel.cui-v3-host) 与原生设置页 (.cui-host-settings)
   * ============================================================================ */

  /* --- 2.1 经典纯粹 ('class'): 零纹理纯色、锐利平边框、无多余光晕 --- */
  .dnb-panel.cui-v3-host[data-cui-theme="class"],
  .cui-host-settings[data-cui-theme="class"] {
    --cui-t-radius-card: 8px;
    --cui-t-radius-btn: 7px;
    --cui-t-radius-chip: 7px;
    --cui-t-card-bg: #262830;
    --cui-t-card-border: rgba(255, 255, 255, 0.11);
    --cui-t-card-border-hover: rgba(255, 255, 255, 0.24);
    --cui-t-card-shadow: none;
    --cui-t-card-shadow-hover: none;
    --cui-t-card-backdrop: none;
    --cui-t-well-bg: #17181D;
    --cui-t-well-border: rgba(255, 255, 255, 0.09);
    --cui-t-well-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.30);
    --cui-t-btn-bg: #262830;
    --cui-t-btn-bg-hover: #31343F;
    --cui-t-btn-border: rgba(255, 255, 255, 0.14);
    --cui-t-btn-border-hover: rgba(255, 255, 255, 0.28);
    --cui-t-btn-fg: #ECEEF2;
    --cui-t-btn-shadow: none;
    --cui-t-btn-shadow-hover: none;
    --cui-t-pri-bg: #3B82F6;
    --cui-t-pri-bg-hover: #2563EB;
    --cui-t-pri-border: #3B82F6;
    --cui-t-pri-fg: #FFFFFF;
    --cui-t-pri-shadow: none;
    --cui-t-pri-shadow-hover: 0 2px 8px rgba(59, 130, 246, 0.34);
    --cui-t-accent: #3B82F6;
    --cui-t-accent-fg: #DBEAFE;
    --cui-t-active-bg: rgba(59, 130, 246, 0.17);
    --cui-t-active-border: rgba(96, 165, 250, 0.55);
    --cui-t-active-shadow: none;
    --cui-t-chk-bg: #3B82F6;
    --cui-t-chk-border: #3B82F6;
    --cui-t-chk-fg: #FFFFFF;
    --cui-t-hover-y: 0px;
    --cui-t-focus-ring: 0 0 0 2px rgba(59, 130, 246, 0.50);
    --cui-t-sheen: none;
    --cui-t-drop-bg-hover: rgba(59, 130, 246, 0.10);
    --cui-t-success-bg: rgba(34, 197, 94, 0.14);
    --cui-t-success-border: rgba(34, 197, 94, 0.36);
    --cui-t-success-fg: #86EFAC;
    --cui-t-danger-bg: rgba(239, 68, 68, 0.16);
    --cui-t-danger-border: rgba(239, 68, 68, 0.44);
    --cui-t-danger-fg: #FCA5A5;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host[data-cui-theme="class"]',
  '.cui-host-settings[data-cui-theme="class"]',
], `    --cui-t-card-bg: #FFFFFF;
    --cui-t-card-border: rgba(15, 23, 42, 0.12);
    --cui-t-card-border-hover: rgba(15, 23, 42, 0.26);
    --cui-t-card-shadow: none;
    --cui-t-card-shadow-hover: none;
    --cui-t-well-bg: #EDF1F7;
    --cui-t-well-border: rgba(15, 23, 42, 0.10);
    --cui-t-well-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.05);
    --cui-t-btn-bg: #FFFFFF;
    --cui-t-btn-bg-hover: #F1F5F9;
    --cui-t-btn-border: rgba(15, 23, 42, 0.14);
    --cui-t-btn-border-hover: rgba(15, 23, 42, 0.28);
    --cui-t-btn-fg: #1E2430;
    --cui-t-pri-bg: #2563EB;
    --cui-t-pri-bg-hover: #1D4ED8;
    --cui-t-pri-border: #1D4ED8;
    --cui-t-pri-fg: #FFFFFF;
    --cui-t-pri-shadow: none;
    --cui-t-pri-shadow-hover: 0 3px 10px rgba(37, 99, 235, 0.28);
    --cui-t-accent: #2563EB;
    --cui-t-accent-fg: #1D4ED8;
    --cui-t-active-bg: rgba(37, 99, 235, 0.10);
    --cui-t-active-border: rgba(37, 99, 235, 0.46);
    --cui-t-chk-bg: #2563EB;
    --cui-t-chk-border: #2563EB;
    --cui-t-chk-fg: #FFFFFF;
    --cui-t-focus-ring: 0 0 0 2px rgba(37, 99, 235, 0.42);
    --cui-t-drop-bg-hover: rgba(37, 99, 235, 0.08);
    --cui-t-success-bg: rgba(22, 163, 74, 0.10);
    --cui-t-success-border: rgba(22, 163, 74, 0.34);
    --cui-t-success-fg: #166534;
    --cui-t-danger-bg: rgba(220, 38, 38, 0.10);
    --cui-t-danger-border: rgba(220, 38, 38, 0.36);
    --cui-t-danger-fg: #B91C1C;`)}

  /* --- 2.2 精密蓝图 ('slate'): 工程蓝图、机械压痕与顶缘高光 --- */
  .dnb-panel.cui-v3-host[data-cui-theme="slate"],
  .cui-host-settings[data-cui-theme="slate"],
  .cui-host-settings:not([data-cui-theme]) {
    --cui-t-radius-card: 7px;
    --cui-t-radius-btn: 6px;
    --cui-t-radius-chip: 6px;
    --cui-t-card-bg: #171C26;
    --cui-t-card-border: #252E3F;
    --cui-t-card-border-hover: #3E557B;
    --cui-t-card-shadow: inset 0 1px 0 rgba(190, 218, 255, 0.07), 0 2px 8px rgba(0, 0, 0, 0.26);
    --cui-t-card-shadow-hover: inset 0 1px 0 rgba(190, 218, 255, 0.11), 0 4px 14px rgba(0, 0, 0, 0.34);
    --cui-t-card-backdrop: none;
    --cui-t-well-bg: #0B0E14;
    --cui-t-well-border: #222B3B;
    --cui-t-well-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.55);
    --cui-t-btn-bg: #171C26;
    --cui-t-btn-bg-hover: #1F2737;
    --cui-t-btn-border: #2B364B;
    --cui-t-btn-border-hover: #458EFF;
    --cui-t-btn-fg: #ECF1F8;
    --cui-t-btn-shadow: inset 0 1px 0 rgba(190, 218, 255, 0.07);
    --cui-t-btn-shadow-hover: inset 0 1px 0 rgba(190, 218, 255, 0.13), 0 2px 10px rgba(47, 124, 246, 0.18);
    --cui-t-pri-bg: linear-gradient(180deg, #458EFF 0%, #2F7CF6 100%);
    --cui-t-pri-bg-hover: linear-gradient(180deg, #5A9CFF 0%, #3B84F8 100%);
    --cui-t-pri-border: #458EFF;
    --cui-t-pri-fg: #FFFFFF;
    --cui-t-pri-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 2px 10px rgba(47, 124, 246, 0.34);
    --cui-t-pri-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.32), 0 5px 16px rgba(47, 124, 246, 0.48);
    --cui-t-accent: #2F7CF6;
    --cui-t-accent-fg: #DCEAFF;
    --cui-t-active-bg: rgba(47, 124, 246, 0.18);
    --cui-t-active-border: rgba(69, 142, 255, 0.58);
    --cui-t-active-shadow: inset 0 1px 0 rgba(190, 218, 255, 0.14);
    --cui-t-chk-bg: #2F7CF6;
    --cui-t-chk-border: #458EFF;
    --cui-t-chk-fg: #FFFFFF;
    --cui-t-hover-y: -1px;
    --cui-t-focus-ring: 0 0 0 2px rgba(69, 142, 255, 0.52);
    --cui-t-sheen: linear-gradient(110deg, transparent 22%, rgba(255, 255, 255, 0.22) 50%, transparent 78%);
    --cui-t-drop-bg-hover: rgba(47, 124, 246, 0.11);
    --cui-t-success-bg: rgba(59, 200, 104, 0.15);
    --cui-t-success-border: rgba(59, 200, 104, 0.40);
    --cui-t-success-fg: #7CE8A0;
    --cui-t-danger-bg: rgba(242, 92, 84, 0.16);
    --cui-t-danger-border: rgba(242, 92, 84, 0.45);
    --cui-t-danger-fg: #FCA5A5;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host[data-cui-theme="slate"]',
  '.cui-host-settings[data-cui-theme="slate"]',
  '.cui-host-settings:not([data-cui-theme])',
], `    --cui-t-card-bg: #EAF2FD;
    --cui-t-card-border: #C2D5F0;
    --cui-t-card-border-hover: #7DA7E2;
    --cui-t-card-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.78), 0 1px 4px rgba(18, 30, 51, 0.06);
    --cui-t-card-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.88), 0 3px 10px rgba(30, 99, 230, 0.10);
    --cui-t-well-bg: #DCE8F9;
    --cui-t-well-border: #B8CEEE;
    --cui-t-well-shadow: inset 0 1px 2px rgba(18, 30, 51, 0.08);
    --cui-t-btn-bg: #F3F8FE;
    --cui-t-btn-bg-hover: #E2EDFC;
    --cui-t-btn-border: #B8CEEE;
    --cui-t-btn-border-hover: #4E86E4;
    --cui-t-btn-fg: #121E33;
    --cui-t-btn-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85);
    --cui-t-btn-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 2px 8px rgba(30, 99, 230, 0.12);
    --cui-t-pri-bg: linear-gradient(180deg, #357AF5 0%, #1E63E6 100%);
    --cui-t-pri-bg-hover: linear-gradient(180deg, #2A70EE 0%, #1754CC 100%);
    --cui-t-pri-border: #1A56C9;
    --cui-t-pri-fg: #FFFFFF;
    --cui-t-pri-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 2px 8px rgba(30, 99, 230, 0.25);
    --cui-t-pri-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.34), 0 4px 14px rgba(30, 99, 230, 0.36);
    --cui-t-accent: #1E63E6;
    --cui-t-accent-fg: #1448AD;
    --cui-t-active-bg: rgba(30, 99, 230, 0.12);
    --cui-t-active-border: rgba(30, 99, 230, 0.48);
    --cui-t-active-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.70);
    --cui-t-chk-bg: #1E63E6;
    --cui-t-chk-border: #1E63E6;
    --cui-t-chk-fg: #FFFFFF;
    --cui-t-focus-ring: 0 0 0 2px rgba(30, 99, 230, 0.42);
    --cui-t-drop-bg-hover: rgba(30, 99, 230, 0.08);
    --cui-t-success-bg: rgba(21, 141, 68, 0.11);
    --cui-t-success-border: rgba(21, 141, 68, 0.34);
    --cui-t-success-fg: #14532D;
    --cui-t-danger-bg: rgba(206, 42, 42, 0.10);
    --cui-t-danger-border: rgba(206, 42, 42, 0.36);
    --cui-t-danger-fg: #A81C1C;`)}

  /* --- 2.3 温润纸感 ('linen'): 羊皮暖纸、全胶囊圆角与陶土主色 --- */
  .dnb-panel.cui-v3-host[data-cui-theme="linen"],
  .cui-host-settings[data-cui-theme="linen"] {
    --cui-t-radius-card: 12px;
    --cui-t-radius-btn: 999px;
    --cui-t-radius-chip: 999px;
    --cui-t-card-bg: #30302E;
    --cui-t-card-border: rgba(222, 220, 209, 0.15);
    --cui-t-card-border-hover: rgba(217, 119, 87, 0.44);
    --cui-t-card-shadow: 0 4px 16px -8px rgba(0, 0, 0, 0.50);
    --cui-t-card-shadow-hover: 0 8px 22px -8px rgba(0, 0, 0, 0.58);
    --cui-t-card-backdrop: none;
    --cui-t-well-bg: #22211F;
    --cui-t-well-border: rgba(222, 220, 209, 0.13);
    --cui-t-well-shadow: none;
    --cui-t-btn-bg: #30302E;
    --cui-t-btn-bg-hover: #3B3A36;
    --cui-t-btn-border: rgba(222, 220, 209, 0.18);
    --cui-t-btn-border-hover: rgba(217, 119, 87, 0.48);
    --cui-t-btn-fg: #FAF9F5;
    --cui-t-btn-shadow: none;
    --cui-t-btn-shadow-hover: 0 2px 10px rgba(217, 119, 87, 0.16);
    --cui-t-pri-bg: #C96442;
    --cui-t-pri-bg-hover: #D67150;
    --cui-t-pri-border: #DE8162;
    --cui-t-pri-fg: #FAF9F5;
    --cui-t-pri-shadow: 0 2px 10px rgba(201, 100, 66, 0.28);
    --cui-t-pri-shadow-hover: 0 5px 16px rgba(201, 100, 66, 0.40);
    --cui-t-accent: #D97757;
    --cui-t-accent-fg: #FBEAE3;
    --cui-t-active-bg: rgba(217, 119, 87, 0.18);
    --cui-t-active-border: rgba(217, 119, 87, 0.54);
    --cui-t-active-shadow: none;
    --cui-t-chk-bg: #C96442;
    --cui-t-chk-border: #DE8162;
    --cui-t-chk-fg: #FAF9F5;
    --cui-t-hover-y: -1px;
    --cui-t-focus-ring: 0 0 0 2px rgba(217, 119, 87, 0.52);
    --cui-t-sheen: linear-gradient(110deg, transparent 25%, rgba(250, 249, 245, 0.18) 50%, transparent 75%);
    --cui-t-drop-bg-hover: rgba(217, 119, 87, 0.11);
    --cui-t-success-bg: rgba(140, 168, 126, 0.16);
    --cui-t-success-border: rgba(140, 168, 126, 0.42);
    --cui-t-success-fg: #C5DFB7;
    --cui-t-danger-bg: rgba(244, 169, 169, 0.16);
    --cui-t-danger-border: rgba(244, 169, 169, 0.42);
    --cui-t-danger-fg: #FAC4C4;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host[data-cui-theme="linen"]',
  '.cui-host-settings[data-cui-theme="linen"]',
], `    --cui-t-card-bg: #FAF4EC;
    --cui-t-card-border: rgba(92, 60, 40, 0.15);
    --cui-t-card-border-hover: rgba(201, 100, 66, 0.42);
    --cui-t-card-shadow: 0 2px 10px -4px rgba(74, 44, 24, 0.09);
    --cui-t-card-shadow-hover: 0 6px 18px -6px rgba(74, 44, 24, 0.14);
    --cui-t-well-bg: #EFE5D7;
    --cui-t-well-border: rgba(92, 60, 40, 0.13);
    --cui-t-well-shadow: none;
    --cui-t-btn-bg: #FAF4EC;
    --cui-t-btn-bg-hover: #F1E6D7;
    --cui-t-btn-border: rgba(92, 60, 40, 0.18);
    --cui-t-btn-border-hover: rgba(201, 100, 66, 0.46);
    --cui-t-btn-fg: #141413;
    --cui-t-btn-shadow: none;
    --cui-t-btn-shadow-hover: 0 2px 8px rgba(179, 85, 53, 0.12);
    --cui-t-pri-bg: #C96442;
    --cui-t-pri-bg-hover: #B35535;
    --cui-t-pri-border: #B35535;
    --cui-t-pri-fg: #FAF9F5;
    --cui-t-pri-shadow: 0 2px 10px rgba(179, 85, 53, 0.22);
    --cui-t-pri-shadow-hover: 0 5px 16px rgba(179, 85, 53, 0.34);
    --cui-t-accent: #C96442;
    --cui-t-accent-fg: #9A3F22;
    --cui-t-active-bg: rgba(201, 100, 66, 0.13);
    --cui-t-active-border: rgba(201, 100, 66, 0.46);
    --cui-t-chk-bg: #C96442;
    --cui-t-chk-border: #C96442;
    --cui-t-chk-fg: #FAF9F5;
    --cui-t-focus-ring: 0 0 0 2px rgba(201, 100, 66, 0.44);
    --cui-t-drop-bg-hover: rgba(201, 100, 66, 0.08);
    --cui-t-success-bg: rgba(45, 102, 54, 0.11);
    --cui-t-success-border: rgba(45, 102, 54, 0.34);
    --cui-t-success-fg: #1F4E27;
    --cui-t-danger-bg: rgba(154, 43, 43, 0.10);
    --cui-t-danger-border: rgba(154, 43, 43, 0.35);
    --cui-t-danger-fg: #8B2020;`)}

  /* --- 2.4 晨雾琉璃 ('glass'): 悬浮云母毛玻璃、镜面高光棱边与黑白墨色主按钮 --- */
  .dnb-panel.cui-v3-host[data-cui-theme="glass"],
  .cui-host-settings[data-cui-theme="glass"] {
    --cui-t-radius-card: 12px;
    --cui-t-radius-btn: 9px;
    --cui-t-radius-chip: 10px;
    --cui-t-card-bg: rgba(22, 31, 46, 0.74);
    --cui-t-card-border: rgba(206, 226, 248, 0.18);
    --cui-t-card-border-hover: rgba(124, 204, 230, 0.44);
    --cui-t-card-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.15), 0 6px 20px rgba(2, 8, 18, 0.30);
    --cui-t-card-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 8px 24px rgba(2, 8, 18, 0.38);
    --cui-t-card-backdrop: none;
    --cui-t-well-bg: rgba(14, 20, 32, 0.62);
    --cui-t-well-border: rgba(206, 226, 248, 0.14);
    --cui-t-well-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
    --cui-t-btn-bg: rgba(24, 34, 52, 0.74);
    --cui-t-btn-bg-hover: rgba(86, 180, 211, 0.17);
    --cui-t-btn-border: rgba(206, 226, 248, 0.21);
    --cui-t-btn-border-hover: rgba(124, 204, 230, 0.50);
    --cui-t-btn-fg: #F1F5FA;
    --cui-t-btn-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
    --cui-t-btn-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 3px 12px rgba(86, 180, 211, 0.20);
    --cui-t-pri-bg: #F1F5FA;
    --cui-t-pri-bg-hover: #FFFFFF;
    --cui-t-pri-border: rgba(255, 255, 255, 0.88);
    --cui-t-pri-fg: #0D121B;
    --cui-t-pri-shadow: inset 0 1px 0 #FFFFFF, 0 2px 12px rgba(241, 245, 250, 0.18);
    --cui-t-pri-shadow-hover: inset 0 1px 0 #FFFFFF, 0 5px 18px rgba(124, 204, 230, 0.30);
    --cui-t-accent: #56B4D3;
    --cui-t-accent-fg: #E6F8FE;
    --cui-t-active-bg: rgba(86, 180, 211, 0.18);
    --cui-t-active-border: rgba(124, 204, 230, 0.54);
    --cui-t-active-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
    --cui-t-chk-bg: #56B4D3;
    --cui-t-chk-border: #7CCCE6;
    --cui-t-chk-fg: #08141E;
    --cui-t-hover-y: -1.5px;
    --cui-t-focus-ring: 0 0 0 2px rgba(124, 204, 230, 0.52);
    --cui-t-sheen: linear-gradient(110deg, transparent 22%, rgba(86, 180, 211, 0.24) 50%, transparent 78%);
    --cui-t-drop-bg-hover: rgba(86, 180, 211, 0.13);
    --cui-t-success-bg: rgba(34, 197, 94, 0.15);
    --cui-t-success-border: rgba(34, 197, 94, 0.38);
    --cui-t-success-fg: #86EFAC;
    --cui-t-danger-bg: rgba(239, 68, 68, 0.15);
    --cui-t-danger-border: rgba(239, 68, 68, 0.42);
    --cui-t-danger-fg: #FCA5A5;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host[data-cui-theme="glass"]',
  '.cui-host-settings[data-cui-theme="glass"]',
], `    --cui-t-card-bg: rgba(250, 252, 255, 0.84);
    --cui-t-card-border: rgba(34, 52, 78, 0.14);
    --cui-t-card-border-hover: rgba(46, 111, 142, 0.42);
    --cui-t-card-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 4px 16px rgba(24, 38, 62, 0.08);
    --cui-t-card-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 6px 20px rgba(24, 38, 62, 0.12);
    --cui-t-well-bg: rgba(227, 235, 244, 0.74);
    --cui-t-well-border: rgba(34, 52, 78, 0.13);
    --cui-t-well-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
    --cui-t-btn-bg: rgba(255, 255, 255, 0.84);
    --cui-t-btn-bg-hover: rgba(46, 111, 142, 0.11);
    --cui-t-btn-border: rgba(34, 52, 78, 0.16);
    --cui-t-btn-border-hover: rgba(46, 111, 142, 0.46);
    --cui-t-btn-fg: #172334;
    --cui-t-btn-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.94);
    --cui-t-btn-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.98), 0 3px 10px rgba(46, 111, 142, 0.14);
    --cui-t-pri-bg: #1D3548;
    --cui-t-pri-bg-hover: #26465F;
    --cui-t-pri-border: #172B3B;
    --cui-t-pri-fg: #F7FAFC;
    --cui-t-pri-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 3px 12px rgba(29, 53, 72, 0.22);
    --cui-t-pri-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 5px 16px rgba(29, 53, 72, 0.34);
    --cui-t-accent: #2E6F8E;
    --cui-t-accent-fg: #164258;
    --cui-t-active-bg: rgba(46, 111, 142, 0.13);
    --cui-t-active-border: rgba(46, 111, 142, 0.48);
    --cui-t-active-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.82);
    --cui-t-chk-bg: #2E6F8E;
    --cui-t-chk-border: #2E6F8E;
    --cui-t-chk-fg: #F7FAFC;
    --cui-t-focus-ring: 0 0 0 2px rgba(46, 111, 142, 0.42);
    --cui-t-sheen: linear-gradient(110deg, transparent 22%, rgba(255, 255, 255, 0.24) 50%, transparent 78%);
    --cui-t-drop-bg-hover: rgba(46, 111, 142, 0.09);
    --cui-t-success-bg: rgba(22, 163, 74, 0.11);
    --cui-t-success-border: rgba(22, 163, 74, 0.34);
    --cui-t-success-fg: #14532D;
    --cui-t-danger-bg: rgba(207, 58, 58, 0.10);
    --cui-t-danger-border: rgba(207, 58, 58, 0.36);
    --cui-t-danger-fg: #A82020;`)}

  /* --- 2.5 星夜幻想 ('prism'): 锐利蚀刻便当、四色棱镜高光线与蓝紫光谱主按钮 --- */
  .dnb-panel.cui-v3-host[data-cui-theme="prism"],
  .cui-host-settings[data-cui-theme="prism"] {
    --cui-t-radius-card: 6px;
    --cui-t-radius-btn: 5px;
    --cui-t-radius-chip: 5px;
    --cui-t-card-bg: #151519;
    --cui-t-card-border: rgba(255, 255, 255, 0.12);
    --cui-t-card-border-hover: rgba(176, 124, 255, 0.48);
    --cui-t-card-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.09), 0 6px 18px -6px rgba(0, 0, 0, 0.48);
    --cui-t-card-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 8px 22px -6px rgba(0, 0, 0, 0.56);
    --cui-t-card-backdrop: none;
    --cui-t-well-bg: #0B0B0F;
    --cui-t-well-border: rgba(255, 255, 255, 0.10);
    --cui-t-well-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
    --cui-t-btn-bg: #18181E;
    --cui-t-btn-bg-hover: #23212E;
    --cui-t-btn-border: rgba(255, 255, 255, 0.14);
    --cui-t-btn-border-hover: rgba(176, 124, 255, 0.54);
    --cui-t-btn-fg: #F2F2F5;
    --cui-t-btn-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    --cui-t-btn-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.13), 0 0 12px rgba(176, 124, 255, 0.20);
    --cui-t-pri-bg: var(--cui-prism-btn-grad, linear-gradient(135deg, #3D9BFF 0%, #7C6BFF 55%, #B07CFF 100%));
    --cui-t-pri-bg-hover: linear-gradient(135deg, #52A8FF 0%, #8B7AFF 55%, #BC8EFF 100%);
    --cui-t-pri-border: rgba(176, 124, 255, 0.58);
    --cui-t-pri-fg: #FFFFFF;
    --cui-t-pri-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.26), 0 2px 12px rgba(61, 155, 255, 0.26), 0 0 14px rgba(176, 124, 255, 0.22);
    --cui-t-pri-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.34), 0 5px 18px rgba(124, 107, 255, 0.38), 0 0 20px rgba(176, 124, 255, 0.34);
    --cui-t-accent: #B07CFF;
    --cui-t-accent-fg: #EFEAFF;
    --cui-t-active-bg: rgba(124, 107, 255, 0.18);
    --cui-t-active-border: rgba(176, 124, 255, 0.58);
    --cui-t-active-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
    --cui-t-chk-bg: linear-gradient(135deg, #3D9BFF 0%, #B07CFF 100%);
    --cui-t-chk-border: #B07CFF;
    --cui-t-chk-fg: #FFFFFF;
    --cui-t-hover-y: -1px;
    --cui-t-focus-ring: 0 0 0 2px rgba(176, 124, 255, 0.54);
    --cui-t-sheen: linear-gradient(110deg, transparent 20%, rgba(255, 255, 255, 0.28) 50%, transparent 80%);
    --cui-t-drop-bg-hover: rgba(124, 107, 255, 0.12);
    --cui-t-success-bg: rgba(62, 223, 166, 0.14);
    --cui-t-success-border: rgba(62, 223, 166, 0.38);
    --cui-t-success-fg: #7CF2C6;
    --cui-t-danger-bg: rgba(255, 107, 139, 0.16);
    --cui-t-danger-border: rgba(255, 107, 139, 0.44);
    --cui-t-danger-fg: #FFA8BC;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host[data-cui-theme="prism"]',
  '.cui-host-settings[data-cui-theme="prism"]',
], `    --cui-t-card-bg: #F2ECFC;
    --cui-t-card-border: rgba(74, 48, 122, 0.17);
    --cui-t-card-border-hover: rgba(107, 76, 199, 0.48);
    --cui-t-card-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.88), 0 2px 8px rgba(48, 32, 86, 0.07);
    --cui-t-card-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 4px 14px rgba(107, 76, 199, 0.12);
    --cui-t-well-bg: #E5DCF5;
    --cui-t-well-border: rgba(74, 48, 122, 0.15);
    --cui-t-well-shadow: inset 0 1px 2px rgba(48, 32, 86, 0.06);
    --cui-t-btn-bg: #F7F3FE;
    --cui-t-btn-bg-hover: #ECE4FA;
    --cui-t-btn-border: rgba(74, 48, 122, 0.19);
    --cui-t-btn-border-hover: rgba(107, 76, 199, 0.50);
    --cui-t-btn-fg: #1D162C;
    --cui-t-btn-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.88);
    --cui-t-btn-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 2px 10px rgba(107, 76, 199, 0.15);
    --cui-t-pri-bg: var(--cui-prism-btn-grad, linear-gradient(135deg, #4C8DF6 0%, #7B6FD6 60%, #9B72CB 100%));
    --cui-t-pri-bg-hover: linear-gradient(135deg, #3D7FE8 0%, #6D5FCC 60%, #8C60BF 100%);
    --cui-t-pri-border: rgba(107, 76, 199, 0.48);
    --cui-t-pri-fg: #FFFFFF;
    --cui-t-pri-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.26), 0 2px 10px rgba(107, 76, 199, 0.26);
    --cui-t-pri-shadow-hover: inset 0 1px 0 rgba(255, 255, 255, 0.32), 0 5px 16px rgba(107, 76, 199, 0.38);
    --cui-t-accent: #6B4CC7;
    --cui-t-accent-fg: #4A2FA0;
    --cui-t-active-bg: rgba(107, 76, 199, 0.12);
    --cui-t-active-border: rgba(107, 76, 199, 0.48);
    --cui-t-active-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.78);
    --cui-t-chk-bg: linear-gradient(135deg, #4C8DF6 0%, #8B5CF6 100%);
    --cui-t-chk-border: #6B4CC7;
    --cui-t-chk-fg: #FFFFFF;
    --cui-t-focus-ring: 0 0 0 2px rgba(107, 76, 199, 0.44);
    --cui-t-drop-bg-hover: rgba(107, 76, 199, 0.09);
    --cui-t-success-bg: rgba(46, 132, 102, 0.11);
    --cui-t-success-border: rgba(46, 132, 102, 0.34);
    --cui-t-success-fg: #1E5C46;
    --cui-t-danger-bg: rgba(194, 70, 91, 0.11);
    --cui-t-danger-border: rgba(194, 70, 91, 0.36);
    --cui-t-danger-fg: #991B34;`)}

  /* --- 2.6 自定义 DIY ('custom') & 社区 ('tide') 动态色板继承保护 --- */
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"],
  .dnb-panel.cui-v3-host[data-dnb-skin="tide"],
  .cui-host-settings[data-dnb-skin="custom"],
  .cui-host-settings[data-dnb-skin="tide"] {
    --cui-t-card-bg: var(--cui-card);
    --cui-t-card-border: var(--cui-border);
    --cui-t-card-border-hover: var(--cui-accent-border);
    --cui-t-well-bg: var(--cui-well);
    --cui-t-well-border: var(--cui-border);
    --cui-t-btn-bg: var(--cui-card);
    --cui-t-btn-bg-hover: var(--cui-card-hover);
    --cui-t-btn-border: var(--cui-border-strong);
    --cui-t-btn-border-hover: var(--cui-accent-border);
    --cui-t-btn-fg: var(--cui-text);
    --cui-t-pri-bg: var(--cui-accent);
    --cui-t-pri-bg-hover: var(--cui-accent-hi);
    --cui-t-pri-border: var(--cui-accent);
    --cui-t-pri-fg: #FFFFFF;
    --cui-t-accent: var(--cui-accent);
    --cui-t-accent-fg: var(--cui-accent-hi);
    --cui-t-active-bg: var(--cui-accent-soft);
    --cui-t-active-border: var(--cui-accent-border);
    --cui-t-chk-bg: var(--cui-accent);
    --cui-t-chk-border: var(--cui-accent);
    --cui-t-chk-fg: #FFFFFF;
    --cui-t-focus-ring: 0 0 0 2px var(--cui-accent-border);
    --cui-t-drop-bg-hover: var(--cui-accent-soft);
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host[data-dnb-skin="custom"]',
  '.dnb-panel.cui-v3-host[data-dnb-skin="tide"]',
  '.cui-host-settings[data-dnb-skin="custom"]',
  '.cui-host-settings[data-dnb-skin="tide"]',
], '    --cui-t-accent-fg: var(--cui-accent);')}

  /* ============================================================================
   * 3. 迁移与备份渐进式披露组件 (.cui-port-*) 五套主题与微交互精装
   * ============================================================================ */
  .cui-port-toast {
    border-radius: var(--cui-t-radius-chip, 8px);
    background: var(--cui-t-success-bg, color-mix(in srgb, var(--cui-green, #22c55e) 13%, var(--cui-card)));
    border: 1px solid var(--cui-t-success-border, color-mix(in srgb, var(--cui-green, #22c55e) 36%, transparent));
    color: var(--cui-t-success-fg, var(--cui-text));
    animation: cui-tactile-toast-in 190ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  .cui-port-toast[data-tone="error"] {
    background: var(--cui-t-danger-bg, color-mix(in srgb, var(--cui-red, #ef4444) 13%, var(--cui-card)));
    border-color: var(--cui-t-danger-border, color-mix(in srgb, var(--cui-red, #ef4444) 40%, transparent));
    color: var(--cui-t-danger-fg, var(--cui-red, #ef4444));
  }
  .cui-port-toast-close {
    border-radius: var(--cui-t-radius-btn, 6px);
    transition: background 140ms ease, color 140ms ease, transform 90ms ease;
  }
  .cui-port-toast-close:hover {
    background: color-mix(in srgb, currentColor 14%, transparent);
    color: inherit;
  }
  .cui-port-toast-close:active {
    transform: scale(0.92);
  }
  .cui-port-toast-close:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }

  .cui-port-card {
    position: relative;
    border-radius: var(--cui-t-radius-card, var(--cui-card-radius, 10px));
    border: 1px solid var(--cui-t-card-border, var(--cui-border));
    background: var(--cui-t-card-bg, var(--cui-card));
    box-shadow: var(--cui-t-card-shadow, none);
    backdrop-filter: var(--cui-t-card-backdrop, none);
    -webkit-backdrop-filter: var(--cui-t-card-backdrop, none);
    transition: border-color 160ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1), background 160ms ease;
  }
  html[data-ds-theme-source="light"] .cui-port-card {
    background: var(--cui-t-card-bg, var(--cui-card));
    border-color: var(--cui-t-card-border, var(--cui-border));
    box-shadow: var(--cui-t-card-shadow, none);
  }
  .cui-port-card:hover {
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong));
    box-shadow: var(--cui-t-card-shadow-hover, var(--cui-t-card-shadow, none));
  }
  /* Slate 左侧蓝图标识边 */
  [data-cui-theme="slate"] .cui-port-card {
    border-left: 2px solid var(--cui-accent);
  }
  /* Prism 展开卡片顶部四色折光细边 */
  [data-cui-theme="prism"] .cui-port-card[data-open="1"]::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad, linear-gradient(135deg, #3D9BFF, #A06BFF, #FF5FA2, #FFC24B));
    opacity: 0.82;
    pointer-events: none;
    z-index: 2;
  }

  .cui-port-card-head {
    transition: background 150ms ease;
  }
  .cui-port-card-head:hover {
    background: color-mix(in srgb, var(--cui-t-accent, var(--cui-accent)) 6%, transparent);
  }
  .cui-port-card-head:active {
    background: color-mix(in srgb, var(--cui-t-accent, var(--cui-accent)) 10%, transparent);
  }
  .cui-port-chevron {
    transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms ease;
  }
  [data-open="1"] > .cui-port-chevron,
  [data-open="1"] .cui-port-card-chevron {
    color: var(--cui-t-accent, var(--cui-accent));
  }

  .cui-port-domain-grid {
    border-top: 1px solid var(--cui-t-well-border, var(--cui-border));
  }
  .cui-port-domain-cell {
    border-radius: calc(var(--cui-t-radius-card, 8px) - 2px);
    background: var(--cui-t-well-bg, var(--cui-well));
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    box-shadow: var(--cui-t-well-shadow, none);
    transition: border-color 150ms ease, background 150ms ease;
  }
  .cui-port-domain-cell:hover {
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong));
  }

  /* 次级/幽灵操作按钮 */
  .cui-port-ghost-btn {
    border-radius: var(--cui-t-radius-btn, 6px);
    border: 1px solid transparent;
    color: var(--cui-muted, var(--dnb-text-3));
    transition: background 150ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms ease, border-color 150ms ease, transform 90ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .cui-port-ghost-btn:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border, var(--cui-border));
    color: var(--cui-t-btn-fg, var(--cui-text));
  }
  .cui-port-ghost-btn:active:not(:disabled) {
    transform: scale(0.955);
  }
  .cui-port-ghost-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .cui-port-ghost-btn[data-active="1"],
  .cui-port-ghost-btn[data-open="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
  }
  .cui-port-refresh-ico {
    transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .cui-port-ghost-btn:hover:not(:disabled) .cui-port-refresh-ico {
    transform: rotate(32deg);
  }
  .cui-port-ghost-btn:active:not(:disabled) .cui-port-refresh-ico {
    transform: rotate(90deg);
  }

  /* 3 项可选范围胶囊复选框 */
  .cui-port-scope-chip {
    border-radius: var(--cui-t-radius-chip, 8px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
    color: var(--cui-muted, var(--dnb-text-2));
    transition: border-color 160ms cubic-bezier(0.22, 1, 0.36, 1), background 160ms ease, color 150ms ease, box-shadow 160ms ease, transform 120ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .cui-port-scope-chip:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    color: var(--cui-t-btn-fg, var(--cui-text));
    transform: translateY(var(--cui-t-hover-y, -1px));
    box-shadow: var(--cui-t-btn-shadow-hover, none);
  }
  .cui-port-scope-chip:active {
    transform: scale(0.97);
  }
  .cui-port-scope-chip[data-checked="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    box-shadow: var(--cui-t-active-shadow, none);
    color: var(--cui-t-accent-fg, var(--cui-text));
    font-weight: 600;
  }
  html[data-ds-theme-source="light"] .cui-port-scope-chip[data-checked="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent));
  }
  .cui-port-scope-chip:has(input:focus-visible) {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .cui-port-chk {
    border-radius: min(4px, var(--cui-t-radius-btn, 4px));
    border: 1.5px solid var(--cui-t-btn-border-hover, var(--cui-muted));
    background: transparent;
    color: var(--cui-t-chk-fg, #FFFFFF);
    transition: background 150ms ease, border-color 150ms ease, transform 160ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  [data-cui-theme="linen"] .cui-port-chk {
    border-radius: 999px;
  }
  .cui-port-scope-chip[data-checked="1"] .cui-port-chk {
    background: var(--cui-t-chk-bg, var(--cui-accent));
    border-color: var(--cui-t-chk-border, var(--cui-accent));
    color: var(--cui-t-chk-fg, #FFFFFF);
  }
  .cui-port-scope-chip[data-checked="1"] .cui-port-chk svg {
    animation: cui-tactile-pop 210ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  /* 核心主按钮 (.cui-port-primary-btn)：五套主题材质 + 悬停抬升 + 折光扫光 + 按压回弹 */
  .cui-port-primary-btn {
    position: relative;
    overflow: hidden;
    border-radius: var(--cui-t-radius-btn, var(--cui-btn-radius, 7px));
    border: 1px solid var(--cui-t-pri-border, var(--cui-accent));
    background: var(--cui-t-pri-bg, var(--cui-accent));
    color: var(--cui-t-pri-fg, #FFFFFF);
    box-shadow: var(--cui-t-pri-shadow, none);
    transition: background 160ms ease, border-color 160ms ease, box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 110ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease;
  }
  .cui-port-primary-btn-inline {
    width: auto;
    padding: 6px 15px;
  }
  .cui-port-primary-btn::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--cui-t-sheen, none);
    transform: translateX(-115%);
    transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
    pointer-events: none;
  }
  .cui-port-primary-btn:hover:not(:disabled) {
    background: var(--cui-t-pri-bg-hover, var(--cui-accent-hi));
    box-shadow: var(--cui-t-pri-shadow-hover, var(--cui-t-pri-shadow, none));
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .cui-port-primary-btn:hover:not(:disabled)::after {
    transform: translateX(115%);
  }
  .cui-port-primary-btn:active:not(:disabled) {
    transform: translateY(0.5px) scale(0.985);
    box-shadow: var(--cui-t-pri-shadow, none);
  }
  .cui-port-primary-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-pri-shadow, none), var(--cui-t-focus-ring);
  }

  /* 辅助排障链接按钮 */
  .cui-port-aux-link {
    border: 1px solid transparent;
    border-radius: var(--cui-t-radius-btn, 6px);
    padding: 3px 7px;
    transition: background 140ms ease, border-color 140ms ease, color 140ms ease, transform 90ms ease;
  }
  .cui-port-aux-link:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border, var(--cui-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
  }
  .cui-port-aux-link:active:not(:disabled) {
    transform: scale(0.96);
  }
  .cui-port-aux-link:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }

  /* 拖拽导入区 (.cui-port-dropzone) 与图标微动效 */
  .cui-port-dropzone {
    border-radius: var(--cui-t-radius-card, 10px);
    border: 1.5px dashed var(--cui-t-btn-border, var(--cui-border-strong));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
    transition: border-color 160ms cubic-bezier(0.22, 1, 0.36, 1), background 160ms ease, box-shadow 180ms ease, transform 140ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .cui-port-drop-icon,
  .cui-port-file-icon {
    color: var(--cui-t-accent, var(--cui-accent));
    transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms ease;
    flex-shrink: 0;
  }
  .cui-port-dropzone:hover,
  .cui-port-dropzone[data-drag="1"] {
    border-color: var(--cui-t-accent, var(--cui-accent));
    background: var(--cui-t-drop-bg-hover, var(--cui-accent-soft));
    box-shadow: inset 0 0 0 1px var(--cui-t-active-border, var(--cui-accent-border));
  }
  .cui-port-dropzone:hover .cui-port-drop-icon,
  .cui-port-dropzone[data-drag="1"] .cui-port-drop-icon {
    transform: translateY(-2.5px) scale(1.08);
  }
  .cui-port-dropzone:has(input:focus-visible) {
    box-shadow: var(--cui-t-focus-ring);
  }

  .cui-port-file-bar {
    border-radius: var(--cui-t-radius-chip, 8px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
    transition: border-color 150ms ease;
  }
  .cui-port-file-bar:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-border-strong));
  }

  /* 策略分段选择器 (.cui-port-seg) */
  .cui-port-seg {
    border-radius: var(--cui-t-radius-chip, 8px);
    background: var(--cui-t-well-bg, var(--cui-well));
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    box-shadow: var(--cui-t-well-shadow, none);
  }
  .cui-port-seg-btn {
    border-radius: calc(var(--cui-t-radius-chip, 8px) - 2px);
    border: 1px solid transparent;
    transition: background 150ms ease, color 150ms ease, border-color 150ms ease, box-shadow 150ms ease, transform 90ms ease;
  }
  [data-cui-theme="linen"] .cui-port-seg-btn {
    border-radius: 999px;
  }
  .cui-port-seg-btn:hover:not([data-active="1"]) {
    color: var(--cui-t-btn-fg, var(--cui-text));
    background: color-mix(in srgb, var(--cui-t-accent, var(--cui-accent)) 8%, transparent);
  }
  .cui-port-seg-btn:active {
    transform: scale(0.96);
  }
  .cui-port-seg-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .cui-port-seg-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
    box-shadow: var(--cui-t-active-shadow, none);
  }
  html[data-ds-theme-source="light"] .cui-port-seg-btn[data-active="1"] {
    background: var(--cui-t-card-bg, #FFFFFF);
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent));
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.10);
  }
  .cui-port-seg-btn[data-danger="1"][data-active="1"] {
    background: var(--cui-t-danger-bg, rgba(239, 68, 68, 0.18));
    border-color: var(--cui-t-danger-border, rgba(239, 68, 68, 0.46));
    color: var(--cui-t-danger-fg, #FCA5A5);
  }
  html[data-ds-theme-source="light"] .cui-port-seg-btn[data-danger="1"][data-active="1"] {
    background: var(--cui-t-danger-bg, rgba(220, 38, 38, 0.12));
    border-color: var(--cui-t-danger-border, rgba(220, 38, 38, 0.40));
    color: var(--cui-t-danger-fg, #B91C1C);
  }

  /* 差异预览盒 / 说明盒 / 快照预展 / 安全确认框 / 回滚点条目 */
  .cui-port-preview-box {
    border-radius: var(--cui-t-radius-card, 9px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
  }
  .cui-port-help-box {
    font-size: 11px;
    line-height: 1.5;
    color: var(--cui-muted, var(--dnb-text-3));
    padding: 7px 9px;
    border-radius: calc(var(--cui-t-radius-card, 9px) - 2px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
  }
  .cui-port-snapshot-pre {
    margin: 0;
    padding: 8px 10px;
    border-radius: calc(var(--cui-t-radius-card, 9px) - 1px);
    font-size: 10.5px;
    line-height: 1.45;
    max-height: 180px;
    overflow: auto;
    background: var(--cui-t-well-bg, var(--cui-well));
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    color: var(--cui-text, inherit);
    white-space: pre-wrap;
  }
  .cui-port-sec-confirm {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    padding: 7px 9px;
    border-radius: calc(var(--cui-t-radius-card, 9px) - 1px);
    background: var(--cui-t-danger-bg, rgba(239, 68, 68, 0.12));
    border: 1px solid var(--cui-t-danger-border, rgba(239, 68, 68, 0.38));
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-port-sec-confirm:hover {
    border-color: var(--cui-t-danger-fg, #EF4444);
  }
  .cui-port-rb-foot {
    border-top: 1px solid var(--cui-t-well-border, var(--cui-border));
  }
  .cui-port-rb-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 5px 8px;
    border-radius: var(--cui-t-radius-chip, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    font-size: 10.5px;
    transition: border-color 150ms ease, background 150ms ease;
  }
  .cui-port-rb-row:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-border-strong));
  }

  /* ============================================================================
   * 4. DSH 原生设置页 (.cui-host-settings / .cui-ns-*) 五套主题与交互统一
   * ============================================================================ */
  .cui-host-settings .cui-ns-head h2 {
    font-family: var(--cui-font-title, var(--cui-font-sans));
    color: var(--cui-text);
  }
  .cui-host-settings .cui-ns-head p,
  .cui-host-settings .cui-ns-sec-head p,
  .cui-host-settings .cui-ns-hint,
  .cui-host-settings .cui-ns-opt-body > span:last-child {
    color: var(--cui-muted);
  }
  html[data-ds-theme-source="light"] .cui-host-settings .cui-ns-head h2 {
    color: var(--cui-text);
  }
  html[data-ds-theme-source="light"] .cui-host-settings .cui-ns-head p {
    color: var(--cui-muted);
  }
  html[data-ds-theme-source="light"] .cui-host-settings .cui-ns-sec-head p {
    color: var(--cui-muted);
  }
  html[data-ds-theme-source="light"] .cui-host-settings .cui-ns-hint {
    color: var(--cui-muted);
  }

  .cui-host-settings .cui-ns-sticky-nav {
    border-radius: var(--cui-t-radius-card, 10px);
    border: 1px solid var(--cui-t-card-border, var(--cui-border));
    background: color-mix(in srgb, var(--cui-t-card-bg, var(--cui-card)) 92%, transparent);
    box-shadow: var(--cui-t-card-shadow, none);
    color: var(--cui-text);
  }
  html[data-ds-theme-source="light"] .cui-host-settings .cui-ns-sticky-nav {
    background: color-mix(in srgb, var(--cui-t-card-bg, var(--cui-card)) 94%, transparent);
    border-color: var(--cui-t-card-border, var(--cui-border));
    color: var(--cui-text);
  }
  .cui-host-settings .cui-ns-sticky-nav a {
    border-radius: var(--cui-t-radius-chip, 999px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, transparent);
    color: var(--cui-muted);
    transition: background 150ms ease, color 150ms ease, border-color 150ms ease, transform 100ms ease;
  }
  .cui-host-settings .cui-ns-sticky-nav a:hover {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .cui-host-settings .cui-ns-sticky-nav a:active {
    transform: scale(0.96);
  }

  .cui-host-settings .cui-ns-section,
  .cui-host-settings .cui-ns-details {
    position: relative;
    overflow: hidden;
    border-radius: var(--cui-t-radius-card, 12px);
    border: 1px solid var(--cui-t-card-border, var(--cui-border));
    background: var(--cui-t-card-bg, var(--cui-card));
    box-shadow: var(--cui-t-card-shadow, none);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    color: var(--cui-text);
    transition: border-color 160ms ease, box-shadow 180ms ease;
  }
${cuiTacLightRules([
  '.cui-host-settings .cui-ns-section',
  '.cui-host-settings .cui-ns-details',
], `    background: var(--cui-t-card-bg, var(--cui-card));
    border-color: var(--cui-t-card-border, var(--cui-border));
    box-shadow: var(--cui-t-card-shadow, none);
    color: var(--cui-text);`)}
  .cui-host-settings .cui-ns-section:hover,
  .cui-host-settings .cui-ns-details:hover {
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong));
  }
  .cui-host-settings[data-cui-theme="slate"] .cui-ns-section,
  .cui-host-settings[data-cui-theme="slate"] .cui-ns-details {
    border-left: 2px solid var(--cui-accent);
  }
  .cui-host-settings[data-cui-theme="prism"] .cui-ns-section::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad, linear-gradient(135deg, #3D9BFF, #A06BFF, #FF5FA2, #FFC24B));
    opacity: 0.72;
    pointer-events: none;
  }
  .cui-host-settings .cui-ns-row {
    border-top-color: var(--cui-t-well-border, var(--cui-border));
  }

  .cui-host-settings .cui-ns-option {
    border-radius: var(--cui-t-radius-card, 10px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, transparent);
    transition: border-color 160ms cubic-bezier(0.22, 1, 0.36, 1), background 160ms ease, box-shadow 160ms ease, transform 110ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .cui-host-settings .cui-ns-option:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .cui-host-settings .cui-ns-option:active {
    transform: scale(0.985);
  }
  .cui-host-settings .cui-ns-option:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .cui-host-settings .cui-ns-option[data-active="1"] {
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    box-shadow: var(--cui-t-active-shadow, none);
  }
  .cui-host-settings .cui-ns-radio {
    border-color: var(--cui-t-btn-border-hover, var(--cui-muted));
    transition: border-color 150ms ease;
  }
  .cui-host-settings .cui-ns-option[data-active="1"] .cui-ns-radio {
    border-color: var(--cui-t-accent, var(--cui-accent));
  }
  .cui-host-settings .cui-ns-option[data-active="1"] .cui-ns-radio::after {
    background: var(--cui-t-accent, var(--cui-accent));
    animation: cui-tactile-pop 200ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }

  .cui-host-settings .cui-ns-chip {
    border-radius: var(--cui-t-radius-chip, 999px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, transparent);
    color: var(--cui-t-btn-fg, inherit);
    box-shadow: var(--cui-t-btn-shadow, none);
    transition: background 150ms ease, border-color 150ms ease, color 150ms ease, box-shadow 160ms ease, transform 100ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .cui-host-settings .cui-ns-chip:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    box-shadow: var(--cui-t-btn-shadow-hover, none);
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .cui-host-settings .cui-ns-chip:active:not(:disabled) {
    transform: scale(0.96);
  }
  .cui-host-settings .cui-ns-chip:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .cui-host-settings .cui-ns-chip[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
    box-shadow: var(--cui-t-active-shadow, none);
    font-weight: 600;
  }

  .cui-host-settings .cui-ns-input {
    border-radius: var(--cui-t-radius-btn, 8px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
    color: var(--cui-text);
    transition: border-color 150ms ease, box-shadow 150ms ease;
  }
  html[data-ds-theme-source="light"] .cui-host-settings .cui-ns-input {
    background: var(--cui-t-well-bg, var(--cui-well));
    border-color: var(--cui-t-btn-border, var(--cui-border));
    color: var(--cui-text);
  }
  .cui-host-settings .cui-ns-input:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-border-strong));
  }
  .cui-host-settings .cui-ns-input:focus {
    border-color: var(--cui-t-accent, var(--cui-accent));
    box-shadow: var(--cui-t-focus-ring);
  }
  .cui-host-settings .cui-ns-stat-cell {
    border-radius: calc(var(--cui-t-radius-card, 8px) - 2px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
  }
  .cui-host-settings .cui-ns-note {
    background: var(--cui-t-success-bg);
    border-color: var(--cui-t-success-border);
    color: var(--cui-t-success-fg);
    animation: cui-tactile-toast-in 190ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }
  html[data-ds-theme-source="light"] .cui-host-settings .cui-ns-note {
    background: var(--cui-t-success-bg);
    border-color: var(--cui-t-success-border);
    color: var(--cui-t-success-fg);
  }

  /* ============================================================================
   * 5. 主面板全量按钮、分页器、折叠卡与输入框触感统一 (.dnb-panel.cui-v3-host)
   * ============================================================================ */

  /* 5.1 标准按钮 (.cui-btn) 与主按钮 (.dnb-primary-btn) */
  .dnb-panel.cui-v3-host .cui-btn {
    border-radius: var(--cui-t-radius-btn, var(--cui-btn-radius, 6px));
    border-color: var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-t-btn-fg, var(--cui-text));
    box-shadow: var(--cui-t-btn-shadow, none);
    transition: background 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease, color 150ms ease, box-shadow 160ms ease, transform 100ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .dnb-panel.cui-v3-host .cui-btn:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-border-strong));
    box-shadow: var(--cui-t-btn-shadow-hover, none);
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .dnb-panel.cui-v3-host .cui-btn:active:not(:disabled) {
    transform: scale(0.965);
  }
  .dnb-panel.cui-v3-host .cui-btn:focus-visible,
  .dnb-panel.cui-v3-host .dnb-primary-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .dnb-panel.cui-v3-host .cui-btn[data-tone="primary"],
  .dnb-panel.cui-v3-host .dnb-primary-btn {
    position: relative;
    overflow: hidden;
    border-radius: var(--cui-t-radius-btn, var(--cui-btn-radius, 6px)) !important;
    border: 1px solid var(--cui-t-pri-border, var(--cui-accent)) !important;
    background: var(--cui-t-pri-bg, var(--cui-accent)) !important;
    color: var(--cui-t-pri-fg, #FFFFFF) !important;
    box-shadow: var(--cui-t-pri-shadow, none) !important;
    transition: background 160ms ease, border-color 160ms ease, box-shadow 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 110ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease;
  }
  .dnb-panel.cui-v3-host .cui-btn[data-tone="primary"]:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-primary-btn:hover:not(:disabled) {
    background: var(--cui-t-pri-bg-hover, var(--cui-accent-hi)) !important;
    box-shadow: var(--cui-t-pri-shadow-hover, var(--cui-t-pri-shadow, none)) !important;
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .dnb-panel.cui-v3-host .cui-btn[data-tone="primary"]:active:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-primary-btn:active:not(:disabled) {
    transform: translateY(0.5px) scale(0.975);
  }

  /* 5.2 胶囊按钮 (.dnb-pill) 与迷你按钮 (.dnb-mini-btn) */
  .dnb-panel.cui-v3-host .dnb-pill,
  .dnb-panel.cui-v3-host .dnb-mini-btn {
    border-radius: var(--cui-t-radius-chip, var(--cui-btn-radius, 6px)) !important;
    border: 1px solid var(--cui-t-btn-border, var(--cui-border)) !important;
    background: var(--cui-t-btn-bg, var(--cui-card)) !important;
    color: var(--cui-t-btn-fg, var(--cui-text)) !important;
    box-shadow: var(--cui-t-btn-shadow, none);
    transition: background 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease, color 150ms ease, box-shadow 160ms ease, transform 100ms cubic-bezier(0.22, 1, 0.36, 1);
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .dnb-pill',
  '.dnb-panel.cui-v3-host .dnb-mini-btn',
], `    background: var(--cui-t-btn-bg, var(--cui-card)) !important;
    border-color: var(--cui-t-btn-border, var(--cui-border)) !important;
    color: var(--cui-t-btn-fg, var(--cui-text)) !important;`)}
  .dnb-panel.cui-v3-host .dnb-pill:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-mini-btn:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover)) !important;
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border)) !important;
    box-shadow: var(--cui-t-btn-shadow-hover, none);
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .dnb-pill:hover:not(:disabled)',
  '.dnb-panel.cui-v3-host .dnb-mini-btn:hover:not(:disabled)',
], `    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover)) !important;
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border)) !important;`)}
  .dnb-panel.cui-v3-host .dnb-pill:active:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-mini-btn:active:not(:disabled) {
    transform: scale(0.96);
  }
  .dnb-panel.cui-v3-host .dnb-pill:focus-visible,
  .dnb-panel.cui-v3-host .dnb-mini-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .dnb-panel.cui-v3-host .dnb-pill[data-active="1"],
  .dnb-panel.cui-v3-host .dnb-pill-accent,
  .dnb-panel.cui-v3-host .dnb-mini-btn[data-tone="accent"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft)) !important;
    border-color: var(--cui-t-active-border, var(--cui-accent-border)) !important;
    color: var(--cui-t-accent-fg, var(--cui-accent-hi)) !important;
    box-shadow: var(--cui-t-active-shadow, none);
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .dnb-pill[data-active="1"]',
  '.dnb-panel.cui-v3-host .dnb-pill-accent',
  '.dnb-panel.cui-v3-host .dnb-mini-btn[data-tone="accent"]',
], `    background: var(--cui-t-active-bg, var(--cui-accent-soft)) !important;
    border-color: var(--cui-t-active-border, var(--cui-accent-border)) !important;
    color: var(--cui-t-accent-fg, var(--cui-accent)) !important;`)}
  .dnb-panel.cui-v3-host .dnb-pill-danger,
  .dnb-panel.cui-v3-host .dnb-mini-btn[data-tone="danger"] {
    border-color: var(--cui-t-danger-border, rgba(239, 68, 68, 0.36)) !important;
    color: var(--cui-t-danger-fg, #EF4444) !important;
  }
  .dnb-panel.cui-v3-host .dnb-pill-danger:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-mini-btn[data-tone="danger"]:hover:not(:disabled) {
    background: var(--cui-t-danger-bg, rgba(239, 68, 68, 0.14)) !important;
    border-color: var(--cui-t-danger-fg, #EF4444) !important;
  }

  /* 5.3 分段导航器 (.dnb-seg / .cui-settings-seg) 与筛选芯片 (.cui-chip) */
  .dnb-panel.cui-v3-host .dnb-seg:not(.cui-ed-seg):not(.cui-cdx-seg):not(.cui-prm-seg):not(.cui-cls-seg) {
    border-radius: var(--cui-t-radius-card, 8px) !important;
    background: var(--cui-t-well-bg, var(--cui-well)) !important;
    border: 1px solid var(--cui-t-well-border, var(--cui-border)) !important;
    box-shadow: var(--cui-t-well-shadow, none);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-seg.cui-settings-seg {
    border-radius: 999px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-seg.cui-settings-seg .dnb-seg-btn {
    border-radius: 999px !important;
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn {
    border-radius: var(--cui-t-radius-chip, 6px) !important;
    border: 1px solid transparent;
    transition: background 150ms ease, color 150ms ease, border-color 150ms ease, box-shadow 150ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn:hover:not([data-active="1"]) {
    background: color-mix(in srgb, var(--cui-t-accent, var(--cui-accent)) 9%, transparent) !important;
    color: var(--cui-text) !important;
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn:active {
    transform: scale(0.96);
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-card)) !important;
    border-color: var(--cui-t-active-border, var(--cui-accent-border)) !important;
    color: var(--cui-t-accent-fg, var(--cui-text)) !important;
    box-shadow: var(--cui-t-active-shadow, none) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-seg-btn[data-active="1"] {
    background: var(--cui-t-card-bg, #FFFFFF) !important;
    border-color: var(--cui-t-active-border, var(--cui-accent-border)) !important;
    color: var(--cui-t-accent-fg, var(--cui-accent)) !important;
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.10) !important;
  }

  .dnb-panel.cui-v3-host .cui-chip,
  .dnb-panel.cui-v3-host .cui-sq-btn,
  .dnb-panel.cui-v3-host .cui-telemetry-btn,
  .dnb-panel.cui-v3-host .cui-mode-opt,
  .dnb-panel.cui-v3-host .cui-usage-cell,
  .dnb-panel.cui-v3-host .cui-usage-advisor-row {
    transition: background 150ms cubic-bezier(0.22, 1, 0.36, 1), border-color 150ms ease, color 150ms ease, box-shadow 160ms ease, transform 100ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .dnb-panel.cui-v3-host .cui-chip:hover,
  .dnb-panel.cui-v3-host .cui-sq-btn:hover,
  .dnb-panel.cui-v3-host .cui-mode-opt:hover,
  .dnb-panel.cui-v3-host .cui-usage-cell:hover,
  .dnb-panel.cui-v3-host .cui-usage-advisor-row:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
  }
  .dnb-panel.cui-v3-host .cui-chip:active,
  .dnb-panel.cui-v3-host .cui-sq-btn:active,
  .dnb-panel.cui-v3-host .cui-telemetry-btn:active,
  .dnb-panel.cui-v3-host .cui-mode-opt:active,
  .dnb-panel.cui-v3-host .cui-usage-cell:active,
  .dnb-panel.cui-v3-host .cui-usage-advisor-row:active {
    transform: scale(0.965);
  }
  .dnb-panel.cui-v3-host .cui-chip:focus-visible,
  .dnb-panel.cui-v3-host .cui-sq-btn:focus-visible,
  .dnb-panel.cui-v3-host .cui-telemetry-btn:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }

  /* 5.4 折叠卡片 (.dnb-acc-card) 边框微交互（严格保护 linen 去框书卷发丝风） */
  .dnb-panel.cui-v3-host:not([data-cui-theme="linen"]) .dnb-acc-card {
    transition: border-color 160ms ease, box-shadow 180ms ease;
  }
  .dnb-panel.cui-v3-host:not([data-cui-theme="linen"]) .dnb-acc-card:hover {
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong)) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card {
    transition: border-color 160ms ease;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card:hover {
    border-top-color: var(--cui-t-card-border-hover) !important;
    border-bottom-color: var(--cui-t-card-border-hover) !important;
  }
  .dnb-panel.cui-v3-host .dnb-acc-head {
    transition: background 150ms ease;
  }
  .dnb-panel.cui-v3-host .dnb-acc-head:hover {
    background: color-mix(in srgb, var(--cui-t-accent, var(--cui-accent)) 5%, transparent) !important;
  }

  /* 5.5 表单输入框边框与主题焦点环 */
  .dnb-panel.cui-v3-host .dnb-input,
  .dnb-panel.cui-v3-host .dnb-textarea,
  .dnb-panel.cui-v3-host .dnb-select,
  .dnb-panel.cui-v3-host .cui-well-input,
  .dnb-panel.cui-v3-host .cui-well-select,
  .dnb-panel.cui-v3-host .cui-well-textarea {
    transition: border-color 150ms ease, box-shadow 160ms ease, background 150ms ease;
  }
  .dnb-panel.cui-v3-host .dnb-input:hover,
  .dnb-panel.cui-v3-host .dnb-textarea:hover,
  .dnb-panel.cui-v3-host .dnb-select:hover,
  .dnb-panel.cui-v3-host .cui-well-input:hover,
  .dnb-panel.cui-v3-host .cui-well-select:hover,
  .dnb-panel.cui-v3-host .cui-well-textarea:hover {
    border-color: var(--cui-t-btn-border-hover, var(--cui-border-strong)) !important;
  }
  .dnb-panel.cui-v3-host .dnb-input:focus-visible,
  .dnb-panel.cui-v3-host .dnb-textarea:focus-visible,
  .dnb-panel.cui-v3-host .dnb-select:focus-visible,
  .dnb-panel.cui-v3-host .cui-well-input:focus-visible,
  .dnb-panel.cui-v3-host .cui-well-select:focus-visible,
  .dnb-panel.cui-v3-host .cui-well-textarea:focus-visible {
    outline: none;
    border-color: var(--cui-t-accent, var(--cui-accent)) !important;
    box-shadow: var(--cui-t-focus-ring) !important;
  }

  /* 5.6 生产力组件（阻塞队列、引用纠偏胶囊、命令面板、空态徽标、微控件）五套主题统一 */
  .dnb-panel.cui-v3-host .cui-blocker-bar {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 6px 9px;
    margin-bottom: 6px;
    border-radius: var(--cui-t-radius-card, 10px);
    border: 1px solid var(--cui-t-card-border, var(--cui-border));
    background: var(--cui-t-card-bg, var(--cui-card));
    box-shadow: var(--cui-t-card-shadow, none);
    backdrop-filter: var(--cui-t-card-backdrop, none);
    -webkit-backdrop-filter: var(--cui-t-card-backdrop, none);
    color: var(--cui-text);
    font-size: 12px;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-blocker-bar[data-cui-blocker-bar="compact"] {
    margin: 0 10px 4px;
    padding: 5px 9px;
  }
  .dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="critical"] {
    border-color: var(--cui-t-danger-border, rgba(239, 68, 68, 0.44));
    background: color-mix(in srgb, var(--cui-red, #ef4444) 8%, var(--cui-t-card-bg, var(--cui-card)));
  }
  .dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="warn"] {
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 42%, var(--cui-t-card-border, var(--cui-border)));
    background: color-mix(in srgb, var(--cui-amber, #f59e0b) 7%, var(--cui-t-card-bg, var(--cui-card)));
  }
  .dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="accent"] {
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-blocker-bar',
], `    background: var(--cui-t-card-bg, var(--cui-card));
    border-color: var(--cui-t-card-border, var(--cui-border));
    color: var(--cui-text);`)}
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="critical"]',
], `    border-color: var(--cui-t-danger-border, rgba(220, 38, 38, 0.38));
    background: color-mix(in srgb, var(--cui-red, #dc2626) 7%, var(--cui-t-card-bg, var(--cui-card)));`)}
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-blocker-bar[data-severity="warn"]',
], `    border-color: color-mix(in srgb, var(--cui-amber, #d97706) 40%, var(--cui-t-card-border, var(--cui-border)));
    background: color-mix(in srgb, var(--cui-amber, #d97706) 8%, var(--cui-t-card-bg, var(--cui-card)));`)}
  .dnb-panel.cui-v3-host .cui-blocker-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 22px;
  }
  .dnb-panel.cui-v3-host .cui-blocker-main {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex: 1;
  }
  .dnb-panel.cui-v3-host .cui-blocker-dot {
    width: 6.5px;
    height: 6.5px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-t-accent, var(--cui-accent));
  }
  .dnb-panel.cui-v3-host .cui-blocker-dot[data-severity="critical"] {
    background: var(--cui-red, #ef4444);
  }
  .dnb-panel.cui-v3-host .cui-blocker-dot[data-severity="warn"] {
    background: var(--cui-amber, #f59e0b);
  }
  .dnb-panel.cui-v3-host .cui-blocker-badge {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: var(--cui-t-radius-chip, 999px);
    flex-shrink: 0;
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-blocker-badge[data-severity="critical"] {
    color: var(--cui-t-danger-fg, var(--cui-red));
    border-color: var(--cui-t-danger-border, var(--cui-red));
    background: var(--cui-t-danger-bg, var(--cui-red-soft));
  }
  .dnb-panel.cui-v3-host .cui-blocker-badge[data-severity="warn"] {
    color: var(--cui-amber, #f59e0b);
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 38%, transparent);
    background: color-mix(in srgb, var(--cui-amber, #f59e0b) 12%, transparent);
  }
  .dnb-panel.cui-v3-host .cui-blocker-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-blocker-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-blocker-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 4px;
    border-top: 1px dashed var(--cui-t-card-border, var(--cui-border));
  }

  /* Quote-to-Steer Active Task Capsule */
  .dnb-panel.cui-v3-host .cui-quote-pill {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding: 5px 8px;
    margin-bottom: 5px;
    border-radius: var(--cui-t-radius-chip, 10px);
    border: 1px solid var(--cui-t-active-border, var(--cui-accent-border));
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    color: var(--cui-text);
    font-size: 11.5px;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-quote-pill',
], `    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-text);`)}
  .dnb-panel.cui-v3-host .cui-quote-pill-main {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    flex: 1;
  }
  .dnb-panel.cui-v3-host .cui-quote-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-quote-kicker {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    flex-shrink: 0;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-quote-kicker {
    color: var(--cui-t-accent, var(--cui-accent));
  }
  .dnb-panel.cui-v3-host .cui-quote-title {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 600;
  }
  .dnb-panel.cui-v3-host .cui-quote-agent {
    font-size: 10.5px;
    padding: 0 5px;
    border-radius: 999px;
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-card-bg, var(--cui-card));
    color: var(--cui-muted);
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-quote-pill-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-quote-chip {
    appearance: none;
    height: 21px;
    padding: 0 7px;
    border-radius: var(--cui-t-radius-chip, 999px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-t-btn-fg, var(--cui-text));
    font-size: 10.5px;
    font-weight: 500;
    cursor: pointer;
    transition: background 140ms ease, border-color 140ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .cui-quote-chip:hover {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    transform: translateY(var(--cui-t-hover-y, -1px));
  }
  .dnb-panel.cui-v3-host .cui-quote-chip:active {
    transform: scale(0.96);
  }
  .dnb-panel.cui-v3-host .cui-quote-close {
    width: 20px;
    height: 20px;
  }

  /* Command Palette & Search Drawer */
  .dnb-panel.cui-v3-host .cui-cmd-palette {
    margin: 4px 12px 8px;
    padding: 8px;
    border-radius: var(--cui-t-radius-card, 12px);
    border: 1px solid var(--cui-t-card-border-hover, var(--cui-border-strong));
    background: var(--cui-t-card-bg, var(--cui-card));
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.44), var(--cui-t-card-shadow, none);
    flex-shrink: 0;
    animation: none;
    opacity: 1;
    position: relative;
    z-index: 35;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-cmd-palette {
    background: rgba(20, 28, 42, 0.92);
    backdrop-filter: blur(22px) saturate(140%);
    -webkit-backdrop-filter: blur(22px) saturate(140%);
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-cmd-palette',
], `    background: var(--cui-t-card-bg, var(--cui-card));
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong));
    box-shadow: 0 12px 30px rgba(15, 23, 42, 0.14), var(--cui-t-card-shadow, none);`)}
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-cmd-palette',
], `    background: rgba(251, 253, 255, 0.94);`)}
  .dnb-panel.cui-v3-host .cui-cmd-palette .dnb-input {
    color: var(--cui-text);
    background: var(--cui-t-well-bg, var(--cui-well));
    border-color: var(--cui-t-card-border-hover, var(--cui-border-strong));
  }
  .dnb-panel.cui-v3-host .cui-cmd-palette .dnb-input::placeholder {
    color: var(--cui-muted);
    opacity: 0.88;
  }
  .dnb-panel.cui-v3-host .cui-cmd-list {
    margin-top: 6px;
    border-radius: var(--cui-t-radius-card, 9px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
    max-height: 212px;
    overflow-y: auto;
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-cmd-list',
], `    background: var(--cui-t-well-bg, var(--cui-well));
    border-color: var(--cui-t-well-border, var(--cui-border));`)}
  .dnb-panel.cui-v3-host .cui-cmd-item {
    appearance: none;
    width: 100%;
    text-align: left;
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 6px 8px;
    border-radius: var(--cui-t-radius-chip, 7px);
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-text);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .dnb-panel.cui-v3-host .cui-cmd-item[data-active="1"],
  .dnb-panel.cui-v3-host .cui-cmd-item:hover,
  .dnb-panel.cui-v3-host .cui-cmd-hit[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-cmd-badge {
    font-size: 10px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: var(--cui-t-radius-chip, 6px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-card-bg, var(--cui-card));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    flex-shrink: 0;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-cmd-badge {
    color: var(--cui-t-accent, var(--cui-accent));
  }
  .dnb-panel.cui-v3-host .cui-cmd-title {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-cmd-hint {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-muted);
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-cmd-foot {
    padding: 5px 4px 1px;
    margin-top: 6px;
    border-top: 1px solid var(--cui-t-well-border, var(--cui-border));
    font-size: 10.5px;
    color: var(--cui-muted);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  /* Onboarding Meta Strip */
  .dnb-panel.cui-v3-host .cui-chief-onb-meta {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 4px;
    padding-top: 7px;
    border-top: 1px dashed var(--cui-t-card-border, var(--cui-border));
    font-size: 10.5px;
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-chief-onb-badge {
    padding: 1px 7px;
    border-radius: var(--cui-t-radius-chip, 999px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    color: var(--cui-text);
    font-weight: 500;
  }
  .dnb-panel.cui-v3-host .cui-chief-onb-kbd {
    color: var(--cui-faint);
    font-family: var(--cui-font-mono);
    font-size: 10px;
  }

  /* High-frequency micro controls harmonized across 5 themes x Dark/Light */
  .dnb-panel.cui-v3-host .dnb-flow-mini-btn,
  .dnb-panel.cui-v3-host .dnb-icon-btn,
  .dnb-panel.cui-v3-host .dnb-ghost-btn,
  .dnb-panel.cui-v3-host .dnb-sec-chip,
  .dnb-panel.cui-v3-host .dnb-text-filter-btn,
  .dnb-panel.cui-v3-host .cui-chief-desk-chip {
    border-radius: var(--cui-t-radius-chip, 6px);
    transition: background 140ms ease, border-color 140ms ease, color 140ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .dnb-flow-mini-btn:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-icon-btn:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-ghost-btn:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-sec-chip:hover:not(:disabled),
  .dnb-panel.cui-v3-host .dnb-text-filter-btn:hover:not(:disabled) {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .dnb-flow-mini-btn[data-active="1"],
  .dnb-panel.cui-v3-host .dnb-icon-btn[data-active="1"],
  .dnb-panel.cui-v3-host .dnb-sec-chip[data-active="1"],
  .dnb-panel.cui-v3-host .dnb-text-filter-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .dnb-flow-mini-btn[data-active="1"]',
  '.dnb-panel.cui-v3-host .dnb-icon-btn[data-active="1"]',
  '.dnb-panel.cui-v3-host .dnb-sec-chip[data-active="1"]',
  '.dnb-panel.cui-v3-host .dnb-text-filter-btn[data-active="1"]',
], `    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent, var(--cui-accent));`)}
  .dnb-panel.cui-v3-host .dnb-flow-mini-btn:focus-visible,
  .dnb-panel.cui-v3-host .dnb-icon-btn:focus-visible,
  .dnb-panel.cui-v3-host .dnb-ghost-btn:focus-visible,
  .dnb-panel.cui-v3-host .dnb-sec-chip:focus-visible,
  .dnb-panel.cui-v3-host .dnb-text-filter-btn:focus-visible,
  .dnb-panel.cui-v3-host .cui-cmd-item:focus-visible,
  .dnb-panel.cui-v3-host .cui-quote-chip:focus-visible {
    outline: none;
    box-shadow: var(--cui-t-focus-ring);
  }

  /* 5.7 Native Markdown Typography (.cui-md) */
  .dnb-panel.cui-v3-host .cui-md {
    position: relative;
    white-space: normal;
    word-break: break-word;
    overflow-wrap: anywhere;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .dnb-panel.cui-v3-host .cui-md-toolbar {
    display: flex;
    justify-content: flex-end;
    margin-bottom: -3px;
  }
  .dnb-panel.cui-v3-host .cui-md-raw-btn {
    appearance: none;
    height: 20px;
    padding: 0 7px;
    border-radius: var(--cui-t-radius-chip, 999px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 10.5px;
    font-weight: 500;
    cursor: pointer;
    transition: background 140ms ease, border-color 140ms ease, color 140ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .cui-md-raw-btn:hover {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-raw-btn[data-active="1"] {
    background: var(--cui-t-active-bg, var(--cui-accent-soft));
    border-color: var(--cui-t-active-border, var(--cui-accent-border));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-md-raw-btn[data-active="1"]',
], `    color: var(--cui-t-accent, var(--cui-accent));`)}
  .dnb-panel.cui-v3-host .cui-md-raw {
    font-family: var(--cui-font-mono);
    font-size: 0.9em;
    line-height: 1.58;
    white-space: pre-wrap;
    word-break: break-word;
    color: var(--cui-text);
    padding: 8px 10px;
    border-radius: var(--cui-t-radius-card, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
  }
  .dnb-panel.cui-v3-host .cui-md-h {
    font-family: var(--cui-font-title);
    color: var(--cui-text);
    font-weight: 700;
    line-height: 1.38;
    margin: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-h1 {
    font-size: 1.18em;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--cui-t-card-border, var(--cui-border));
  }
  .dnb-panel.cui-v3-host .cui-md-h2 {
    font-size: 1.08em;
    margin-top: 6px;
    padding-bottom: 3px;
    border-bottom: 1px dashed var(--cui-t-card-border, var(--cui-border));
    color: var(--cui-t-accent-fg, var(--cui-text));
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-md-h2',
], `    color: var(--cui-t-accent, var(--cui-text));`)}
  .dnb-panel.cui-v3-host .cui-md-h3 {
    font-size: 1.02em;
    margin-top: 4px;
  }
  .dnb-panel.cui-v3-host .cui-md-h4 {
    font-size: 0.96em;
    margin-top: 3px;
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-md > .cui-md-h:first-child,
  .dnb-panel.cui-v3-host .cui-md-toolbar + .cui-md-h {
    margin-top: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-p {
    margin: 0;
    line-height: 1.66;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-strong {
    font-weight: 700;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-em {
    font-style: italic;
  }
  .dnb-panel.cui-v3-host .cui-md-del {
    opacity: 0.72;
    text-decoration: line-through;
  }
  .dnb-panel.cui-v3-host .cui-md-code {
    display: inline-block;
    max-width: 100%;
    vertical-align: baseline;
    font-family: var(--cui-font-mono);
    font-size: 0.87em;
    line-height: 1.4;
    padding: 0 5px;
    margin: 1px 1px;
    border-radius: 5px;
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    word-break: normal;
    overflow-wrap: anywhere;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-md-code',
], `    color: var(--cui-t-accent, var(--cui-accent));
    background: color-mix(in srgb, var(--cui-t-well-bg, var(--cui-well)) 82%, transparent);
    border-color: var(--cui-t-btn-border, var(--cui-border));`)}
  .dnb-panel.cui-v3-host .cui-md-link {
    color: var(--cui-t-accent-fg, var(--cui-accent-hi));
    text-decoration: underline;
    text-underline-offset: 2px;
  }
${cuiTacLightRules([
  '.dnb-panel.cui-v3-host .cui-md-link',
], `    color: var(--cui-t-accent, var(--cui-accent));`)}
  .dnb-panel.cui-v3-host .cui-md-link:hover {
    opacity: 0.85;
  }
  .dnb-panel.cui-v3-host .cui-md-hr {
    border: none;
    border-top: 1px solid var(--cui-t-card-border, var(--cui-border));
    margin: 4px 0;
  }
  .dnb-panel.cui-v3-host .cui-md-quote {
    margin: 0;
    padding: 5px 10px;
    border-left: 3px solid var(--cui-t-accent, var(--cui-accent));
    border-radius: 0 var(--cui-t-radius-chip, 6px) var(--cui-t-radius-chip, 6px) 0;
    background: color-mix(in srgb, var(--cui-t-well-bg, var(--cui-well)) 72%, transparent);
    color: var(--cui-muted);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .dnb-panel.cui-v3-host .cui-md-quote .cui-md-p {
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-md-ul,
  .dnb-panel.cui-v3-host .cui-md-ol {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .dnb-panel.cui-v3-host .cui-md-li {
    line-height: 1.64;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-li-task {
    list-style: none;
    margin-left: -14px;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 6px;
  }
  .dnb-panel.cui-v3-host .cui-md-task-box {
    width: 14px;
    height: 14px;
    margin-top: 3px;
    border-radius: 4px;
    border: 1px solid var(--cui-t-btn-border, var(--cui-border-strong));
    background: var(--cui-t-well-bg, var(--cui-well));
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-task-box[data-checked="1"] {
    background: var(--cui-t-chk-bg, var(--cui-accent));
    border-color: var(--cui-t-chk-border, var(--cui-accent));
    color: var(--cui-t-chk-fg, #ffffff);
  }
  .dnb-panel.cui-v3-host .cui-md-li-text {
    flex: 1;
    min-width: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-li-sub {
    width: 100%;
    margin-top: 4px;
    padding-left: 12px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    color: var(--cui-muted);
    font-size: 0.96em;
  }
  .dnb-panel.cui-v3-host .cui-md-subitem {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }
  .dnb-panel.cui-v3-host .cui-md-subdot {
    color: var(--cui-faint);
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-md-codeblock {
    border-radius: var(--cui-t-radius-card, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    box-shadow: var(--cui-t-well-shadow, none);
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host .cui-md-codehead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 9px;
    border-bottom: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: color-mix(in srgb, var(--cui-t-card-bg, var(--cui-card)) 56%, var(--cui-t-well-bg, var(--cui-well)));
  }
  .dnb-panel.cui-v3-host .cui-md-codelang {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.04em;
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-md-codecopy {
    appearance: none;
    height: 19px;
    padding: 0 7px;
    border-radius: var(--cui-t-radius-chip, 5px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-t-btn-fg, var(--cui-text));
    font-family: var(--cui-font-sans);
    font-size: 10px;
    font-weight: 500;
    cursor: pointer;
    transition: background 120ms ease, border-color 120ms ease, transform 90ms ease;
  }
  .dnb-panel.cui-v3-host .cui-md-codecopy:hover {
    background: var(--cui-t-btn-bg-hover, var(--cui-card-hover));
    border-color: var(--cui-t-btn-border-hover, var(--cui-accent-border));
  }
  .dnb-panel.cui-v3-host .cui-md-codecopy[data-copied="1"] {
    background: var(--cui-t-success-bg, var(--cui-green-soft));
    border-color: var(--cui-t-success-border, var(--cui-green));
    color: var(--cui-t-success-fg, var(--cui-green));
  }
  .dnb-panel.cui-v3-host .cui-md-pre {
    margin: 0;
    padding: 8px 10px;
    overflow-x: auto;
    font-family: var(--cui-font-mono);
    font-size: 0.87em;
    line-height: 1.52;
    color: var(--cui-text);
    white-space: pre;
    word-break: normal;
  }
  .dnb-panel.cui-v3-host .cui-md-table-wrap {
    width: 100%;
    overflow-x: auto;
    border-radius: var(--cui-t-radius-card, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
  }
  .dnb-panel.cui-v3-host .cui-md-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.92em;
    line-height: 1.48;
  }
  .dnb-panel.cui-v3-host .cui-md-table th,
  .dnb-panel.cui-v3-host .cui-md-table td {
    padding: 5px 8px;
    border-bottom: 1px solid var(--cui-t-well-border, var(--cui-border));
    text-align: left;
    vertical-align: top;
  }
  .dnb-panel.cui-v3-host .cui-md-table th {
    font-weight: 600;
    color: var(--cui-text);
    background: color-mix(in srgb, var(--cui-t-card-bg, var(--cui-card)) 64%, var(--cui-t-well-bg, var(--cui-well)));
  }
  .dnb-panel.cui-v3-host .cui-md-table tbody tr:last-child td {
    border-bottom: none;
  }
  .dnb-panel.cui-v3-host .cui-hl-kw,
  .dnb-panel.cui-v3-host .cui-hl-tag { color: #c084fc; }
  .dnb-panel.cui-v3-host .cui-hl-str { color: #6ee7b7; }
  .dnb-panel.cui-v3-host .cui-hl-num { color: #fbbf24; }
  .dnb-panel.cui-v3-host .cui-hl-com { color: #94a3b8; font-style: italic; }
  .dnb-panel.cui-v3-host .cui-hl-fn { color: #38bdf8; }
  .dnb-panel.cui-v3-host .cui-hl-type { color: #2dd4bf; }
  .dnb-panel.cui-v3-host .cui-hl-prop,
  .dnb-panel.cui-v3-host .cui-hl-attr { color: #7dd3fc; }
  .dnb-panel.cui-v3-host .cui-hl-var { color: #f472b6; }
  .dnb-panel.cui-v3-host .cui-hl-meta { color: #fdba74; }
  .dnb-panel.cui-v3-host .cui-hl-op { color: rgba(226, 232, 240, 0.72); }
  .dnb-panel.cui-v3-host .cui-hl-add {
    color: #6ee7b7;
    background: rgba(16, 185, 129, 0.12);
  }
  .dnb-panel.cui-v3-host .cui-hl-del {
    color: #fca5a5;
    background: rgba(239, 68, 68, 0.12);
  }
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-kw', '.dnb-panel.cui-v3-host .cui-hl-tag'], '    color: #9333ea;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-str'], '    color: #047857;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-num'], '    color: #b45309;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-com'], '    color: #64748b;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-fn'], '    color: #0369a1;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-type'], '    color: #0f766e;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-prop', '.dnb-panel.cui-v3-host .cui-hl-attr'], '    color: #0284c7;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-var'], '    color: #be185d;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-meta'], '    color: #c2410c;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-op'], '    color: #475569;')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-add'], '    color: #047857;\n    background: rgba(16, 185, 129, 0.10);')}
${cuiTacLightRules(['.dnb-panel.cui-v3-host .cui-hl-del'], '    color: #b91c1c;\n    background: rgba(220, 38, 38, 0.08);')}
  .dnb-panel.cui-v3-host .cui-md-math-block {
    position: relative;
    padding: 12px 14px;
    border-radius: var(--cui-t-radius-card, 8px);
    border: 1px solid var(--cui-t-well-border, var(--cui-border));
    background: var(--cui-t-well-bg, var(--cui-well));
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host .cui-md-math-scroll {
    overflow-x: auto;
    overflow-y: hidden;
    text-align: center;
    padding: 2px 4px;
  }
  .dnb-panel.cui-v3-host .cui-md-mathml {
    font-family: "Cambria Math", "STIX Two Math", "Latin Modern Math", "Times New Roman", serif;
    font-size: 1.04em;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-md-mathml-block {
    font-size: 1.12em;
    padding: 2px 0;
  }
  .dnb-panel.cui-v3-host .cui-md-math-inline {
    display: inline-block;
    padding: 0 2px;
    vertical-align: middle;
  }
  .dnb-panel.cui-v3-host .cui-md-math-copy {
    position: absolute;
    top: 6px;
    right: 8px;
    appearance: none;
    height: 19px;
    padding: 0 7px;
    border-radius: var(--cui-t-radius-chip, 5px);
    border: 1px solid var(--cui-t-btn-border, var(--cui-border));
    background: var(--cui-t-btn-bg, var(--cui-card));
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 10px;
    cursor: pointer;
    opacity: 0;
    transition: opacity 120ms ease, background 120ms ease, color 120ms ease;
  }
  .dnb-panel.cui-v3-host .cui-md-math-block:hover .cui-md-math-copy,
  .dnb-panel.cui-v3-host .cui-md-math-copy[data-copied="1"] {
    opacity: 1;
  }
  .dnb-panel.cui-v3-host .cui-md-math-copy[data-copied="1"] {
    background: var(--cui-t-success-bg, var(--cui-green-soft));
    border-color: var(--cui-t-success-border, var(--cui-green));
    color: var(--cui-t-success-fg, var(--cui-green));
  }
  .dnb-panel.cui-v3-host .dnb-structured-md {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  /* ============================================================================
   * 6. 微交互关键帧与无障碍减少动态效果兜底
   * ============================================================================ */
  @keyframes cui-tactile-pop {
    0% { transform: scale(0.5); opacity: 0.2; }
    65% { transform: scale(1.14); opacity: 1; }
    100% { transform: scale(1); opacity: 1; }
  }
  @keyframes cui-tactile-toast-in {
    0% { opacity: 0; transform: translateY(-4px); }
    100% { opacity: 1; transform: translateY(0); }
  }

  @media (prefers-reduced-motion: reduce) {
    .cui-port-toast,
    .cui-host-settings .cui-ns-note,
    .cui-port-scope-chip[data-checked="1"] .cui-port-chk svg,
    .cui-host-settings .cui-ns-option[data-active="1"] .cui-ns-radio::after {
      animation: none !important;
    }
    .cui-port-primary-btn::after {
      display: none !important;
    }
    .cui-port-primary-btn:hover,
    .cui-port-primary-btn:active,
    .cui-port-scope-chip:hover,
    .cui-port-scope-chip:active,
    .cui-port-ghost-btn:active,
    .cui-port-ghost-btn:hover .cui-port-refresh-ico,
    .cui-port-aux-link:active,
    .cui-port-dropzone:hover .cui-port-drop-icon,
    .cui-port-dropzone[data-drag="1"] .cui-port-drop-icon,
    .cui-port-seg-btn:active,
    .cui-host-settings .cui-ns-sticky-nav a:hover,
    .cui-host-settings .cui-ns-option:hover,
    .cui-host-settings .cui-ns-option:active,
    .cui-host-settings .cui-ns-chip:hover,
    .cui-host-settings .cui-ns-chip:active,
    .dnb-panel.cui-v3-host .cui-btn:hover,
    .dnb-panel.cui-v3-host .cui-btn:active,
    .dnb-panel.cui-v3-host .dnb-primary-btn:hover,
    .dnb-panel.cui-v3-host .dnb-primary-btn:active,
    .dnb-panel.cui-v3-host .dnb-pill:hover,
    .dnb-panel.cui-v3-host .dnb-pill:active,
    .dnb-panel.cui-v3-host .dnb-mini-btn:hover,
    .dnb-panel.cui-v3-host .dnb-mini-btn:active,
    .dnb-panel.cui-v3-host .dnb-seg-btn:active,
    .dnb-panel.cui-v3-host .cui-chip:active,
    .dnb-panel.cui-v3-host .cui-sq-btn:active,
    .dnb-panel.cui-v3-host .cui-quote-chip:hover,
    .dnb-panel.cui-v3-host .cui-quote-chip:active,
    .dnb-panel.cui-v3-host .dnb-flow-mini-btn:active,
    .dnb-panel.cui-v3-host .dnb-sec-chip:active,
    .dnb-panel.cui-v3-host .cui-md-raw-btn:active,
    .dnb-panel.cui-v3-host .cui-md-codecopy:active,
    .dnb-panel.cui-v3-host .cui-md-math-copy:active {
      transform: none !important;
      transition: background 120ms ease, border-color 120ms ease, color 120ms ease !important;
    }
  }
`
