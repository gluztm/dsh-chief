/**
 * src/client/v3/styles/class-theme.js — Class Theme ('class') & Custom DIY Bridges
 */
import { CUI_THEMES, CUI_CLASS_DARK, CUI_CLASS_LIGHT } from '../themes.js'

export const CSS_CUI_CLASS = `
  /* ============================================================================
   * PRESET 5: Class 主题 ('class')
   * 独立架构：零背景纹理纯色画布 + 顶部分段胶囊切换栏 + 清晰边界卡片 + 扁平输入底栏
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="class"] {
    --cui-font-sans: ${CUI_THEMES['class'].fontSans};
    --cui-font-title: ${CUI_THEMES['class'].fontTitle};
    --cui-font-mono: ${CUI_THEMES['class'].fontMono};
    --cui-radius: ${CUI_THEMES['class'].radius};
    --cui-card-radius: ${CUI_THEMES['class'].cardRadius};
    --cui-btn-radius: ${CUI_THEMES['class'].btnRadius};

    --cui-rail: ${CUI_CLASS_DARK.rail};
    --cui-panel: ${CUI_CLASS_DARK.panel};
    --cui-card: ${CUI_CLASS_DARK.card};
    --cui-card-hover: ${CUI_CLASS_DARK.cardHover};
    --cui-well: ${CUI_CLASS_DARK.well};
    --cui-well-shadow: ${CUI_CLASS_DARK.wellShadow};
    --cui-bevel: ${CUI_CLASS_DARK.bevel};
    --cui-border: ${CUI_CLASS_DARK.border};
    --cui-border-strong: ${CUI_CLASS_DARK.borderStrong};
    --cui-text: ${CUI_CLASS_DARK.text};
    --cui-muted: ${CUI_CLASS_DARK.muted};
    --cui-faint: ${CUI_CLASS_DARK.faint};
    --cui-accent: ${CUI_CLASS_DARK.accent};
    --cui-accent-hi: ${CUI_CLASS_DARK.accentHi};
    --cui-accent-soft: ${CUI_CLASS_DARK.accentSoft};
    --cui-accent-border: ${CUI_CLASS_DARK.accentBorder};
    --cui-cyan: ${CUI_CLASS_DARK.cyan};
    --cui-cyan-soft: ${CUI_CLASS_DARK.cyanSoft};
    --cui-green: ${CUI_CLASS_DARK.green};
    --cui-green-soft: ${CUI_CLASS_DARK.greenSoft};
    --cui-red: ${CUI_CLASS_DARK.red};
    --cui-red-soft: ${CUI_CLASS_DARK.redSoft};
    --cui-amber: ${CUI_CLASS_DARK.amber};
    --cui-amber-soft: ${CUI_CLASS_DARK.amberSoft};
    --cui-magenta: ${CUI_CLASS_DARK.magenta};
    --cui-magenta-soft: ${CUI_CLASS_DARK.magentaSoft};

    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(255, 255, 255, 0.025);
    --dnb-card: var(--cui-card);
    --dnb-card-hover: var(--cui-card-hover);
    --dnb-fill: var(--cui-well);
    --dnb-elevated: var(--cui-card);
    --dnb-popover: var(--cui-card);
    --dnb-border: var(--cui-border);
    --dnb-border-strong: var(--cui-border-strong);
    --dnb-text: var(--cui-text);
    --dnb-text-2: var(--cui-muted);
    --dnb-text-3: var(--cui-faint);
    --dnb-accent: var(--cui-accent);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-accent-border: var(--cui-accent-border);
    --dnb-primary-bg: var(--cui-accent);
    --dnb-primary-bg-hover: var(--cui-accent-hi);
    --dnb-primary-fg: #FFFFFF;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: rgba(156, 163, 175, 0.25);
    --dnb-radius-panel: var(--cui-radius);
    --dnb-radius-card: var(--cui-card-radius);
    --dnb-radius-pill: var(--cui-btn-radius);
    --dnb-font-display: var(--cui-font-sans);

    --dnb-canvas-pattern: plain;
    --dnb-canvas-surface-alpha: 1;
    --dnb-canvas-bg: #1E1F24;
    --dnb-canvas-line: #6B7280;
    --dnb-canvas-label: #ECEEF2;
    --dnb-canvas-label-meta: #9CA3AF;
    --dnb-canvas-focus: #3B82F6;
    --dnb-canvas-glow-a: transparent;
    --dnb-canvas-glow-b: transparent;
    --dnb-canvas-border: var(--cui-border);
    --dnb-canvas-shadow: none;
    --dnb-canvas-bg-image: none;
    --dnb-canvas-bg-size: auto;
    --dnb-canvas-float-bg: rgba(38, 40, 48, 0.94);
    --dnb-canvas-float-border: rgba(255, 255, 255, 0.14);
    --dnb-canvas-float-text: #ECEEF2;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    background: var(--cui-panel) !important;
    background-image: none !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    box-shadow: ${CUI_CLASS_DARK.shadow} !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="class"] {
    --cui-rail: ${CUI_CLASS_LIGHT.rail};
    --cui-panel: ${CUI_CLASS_LIGHT.panel};
    --cui-card: ${CUI_CLASS_LIGHT.card};
    --cui-card-hover: ${CUI_CLASS_LIGHT.cardHover};
    --cui-well: ${CUI_CLASS_LIGHT.well};
    --cui-well-shadow: ${CUI_CLASS_LIGHT.wellShadow};
    --cui-bevel: ${CUI_CLASS_LIGHT.bevel};
    --cui-border: ${CUI_CLASS_LIGHT.border};
    --cui-border-strong: ${CUI_CLASS_LIGHT.borderStrong};
    --cui-text: ${CUI_CLASS_LIGHT.text};
    --cui-muted: ${CUI_CLASS_LIGHT.muted};
    --cui-faint: ${CUI_CLASS_LIGHT.faint};
    --cui-accent: ${CUI_CLASS_LIGHT.accent};
    --cui-accent-hi: ${CUI_CLASS_LIGHT.accentHi};
    --cui-accent-soft: ${CUI_CLASS_LIGHT.accentSoft};
    --cui-accent-border: ${CUI_CLASS_LIGHT.accentBorder};
    --cui-cyan: ${CUI_CLASS_LIGHT.cyan};
    --cui-cyan-soft: ${CUI_CLASS_LIGHT.cyanSoft};
    --cui-green: ${CUI_CLASS_LIGHT.green};
    --cui-green-soft: ${CUI_CLASS_LIGHT.greenSoft};
    --cui-red: ${CUI_CLASS_LIGHT.red};
    --cui-red-soft: ${CUI_CLASS_LIGHT.redSoft};
    --cui-amber: ${CUI_CLASS_LIGHT.amber};
    --cui-amber-soft: ${CUI_CLASS_LIGHT.amberSoft};
    --cui-magenta: ${CUI_CLASS_LIGHT.magenta};
    --cui-magenta-soft: ${CUI_CLASS_LIGHT.magentaSoft};
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(15, 23, 42, 0.025);
    --dnb-card: var(--cui-card);
    --dnb-card-hover: var(--cui-card-hover);
    --dnb-fill: var(--cui-well);
    --dnb-elevated: var(--cui-card);
    --dnb-popover: var(--cui-card);
    --dnb-border: var(--cui-border);
    --dnb-border-strong: var(--cui-border-strong);
    --dnb-text: var(--cui-text);
    --dnb-text-2: var(--cui-muted);
    --dnb-text-3: var(--cui-faint);
    --dnb-accent: var(--cui-accent);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-accent-border: var(--cui-accent-border);
    --dnb-primary-bg: var(--cui-accent);
    --dnb-primary-bg-hover: var(--cui-accent-hi);
    --dnb-primary-fg: #FFFFFF;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: #CBD5E1;
    --dnb-canvas-pattern: plain;
    --dnb-canvas-surface-alpha: 1;
    --dnb-canvas-bg: #F4F6FA;
    --dnb-canvas-line: #64748B;
    --dnb-canvas-label: #1E2430;
    --dnb-canvas-label-meta: #525C6E;
    --dnb-canvas-focus: #2563EB;
    --dnb-canvas-glow-a: transparent;
    --dnb-canvas-glow-b: transparent;
    --dnb-canvas-border: var(--cui-border);
    --dnb-canvas-shadow: none;
    --dnb-canvas-bg-image: none;
    --dnb-canvas-bg-size: auto;
    --dnb-canvas-float-bg: rgba(255, 255, 255, 0.95);
    --dnb-canvas-float-border: rgba(15, 23, 42, 0.14);
    --dnb-canvas-float-text: #1E2430;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    background: var(--cui-panel) !important;
    background-image: none !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    box-shadow: ${CUI_CLASS_LIGHT.shadow} !important;
  }

  /* Shell E: Class Segmented Topbar (no left icon rail, crisp segmented tabs & attached footer bar) */
  .cui-cls-shell {
    flex-direction: column !important;
    background: var(--cui-panel);
  }
  .cui-cls-header {
    position: relative;
    flex-shrink: 0;
    background: var(--cui-card);
    border-bottom: 1px solid var(--cui-border);
    padding: 0 12px 8px;
    z-index: 6;
  }
  .cui-cls-header-top {
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-cls-title {
    font-family: var(--cui-font-sans);
    font-size: 14px;
    font-weight: 600;
    color: var(--cui-text);
    white-space: nowrap;
  }
  .cui-cls-telemetry {
    height: 24px;
    padding: 0 8px;
    border-radius: 6px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    color: var(--cui-accent-hi);
    white-space: nowrap;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
  }
  .cui-cls-icon-btn {
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    color: var(--cui-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-family: inherit;
    font-size: 13px;
    transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
  }
  .cui-cls-icon-btn:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
  }
  .cui-cls-icon-btn[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
    color: var(--cui-accent-hi);
  }
  .cui-cls-nav-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .cui-cls-nav-tools {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
  }
  .cui-cls-seg-tabs {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 3px;
    padding: 3px;
    border-radius: 8px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .cui-cls-seg-tabs::-webkit-scrollbar {
    display: none;
  }
  .cui-cls-seg-tab {
    flex: 1 0 auto;
    height: 28px;
    padding: 0 8px;
    border-radius: 6px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 12px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    cursor: pointer;
    white-space: nowrap;
    transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
  }
  .cui-cls-seg-tab:hover:not([data-active="1"]) {
    color: var(--cui-text);
    background: color-mix(in srgb, var(--cui-accent) 7%, transparent);
  }
  .cui-cls-seg-tab:focus-visible {
    outline: none;
    box-shadow: 0 0 0 2px var(--cui-accent-soft);
  }
  .cui-cls-seg-tab[data-active="1"] {
    background: var(--cui-card);
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
  }
  .cui-cls-seg-cnt {
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }
  .cui-cls-seg {
    display: grid;
    grid-template-columns: repeat(var(--cui-seg-cols, 2), minmax(0, 1fr));
    gap: 3px;
    padding: 3px;
    border-radius: 9px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
  }
  .cui-cls-seg .cui-seg-btn {
    height: 29px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 500;
  }
  .cui-cls-seg .cui-seg-btn[data-active="1"] {
    background: var(--cui-card);
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
    font-weight: 600;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.09);
  }
  html[data-ds-theme-source="light"] .cui-cls-seg .cui-seg-btn[data-active="1"] {
    background: #ffffff;
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
    box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
  }
  .cui-cls-seg-tab[data-mem-off="1"] {
    color: var(--cui-faint);
    opacity: 0.46;
    filter: grayscale(1);
  }
  .cui-cls-seg-tab[data-mem-off="1"]:hover {
    opacity: 0.76;
  }
  .cui-cls-seg-tab[data-mem-off="1"][data-active="1"] {
    color: var(--cui-muted);
    opacity: 0.72;
  }
  .cui-cls-composer-bar {
    flex-shrink: 0;
    padding: 8px calc(12px + var(--dnb-safe-right, 0px)) 10px 12px;
    background: var(--cui-card);
    border-top: 1px solid var(--cui-border);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .cui-cls-composer-prompt {
    flex: 1 1 auto;
    min-width: 0;
    height: 32px;
    padding: 0 10px;
    border-radius: 8px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    color: var(--cui-faint);
    font-family: var(--cui-font-sans);
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 7px;
    text-align: left;
    cursor: text;
  }
  .cui-cls-composer-prompt:hover {
    border-color: var(--cui-border-strong);
    color: var(--cui-muted);
  }
  .cui-cls-send-btn {
    height: 32px;
    padding: 0 12px;
    border-radius: 7px;
    border: none;
    background: var(--cui-accent);
    color: #FFFFFF;
    font-family: var(--cui-font-sans);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 140ms ease;
  }
  .cui-cls-send-btn:hover {
    background: var(--cui-accent-hi);
  }
  .cui-cls-composer-shell .dnb-composer,
  .cui-cls-composer-shell .dnb-sec-bar {
    background: var(--cui-card) !important;
    border-top: 1px solid var(--cui-border) !important;
    padding: 8px calc(12px + var(--dnb-safe-right, 0px)) 10px 12px !important;
  }
  [data-cui-theme="class"] .cui-card {
    box-shadow: none;
    border-radius: 8px;
  }

  /* Cross-Architecture Palette Overlays: Community 'tide' & Custom DIY ('custom')
   * Preserves all 4 layout architectures & typography while swapping colors & wallpaper cleanly. */
  .dnb-panel.cui-v3-host[data-cui-theme][data-dnb-skin="tide"] {
    --cui-rail: #08101B;
    --cui-panel: #0B1420;
    --cui-card: #122033;
    --cui-card-hover: #182A42;
    --cui-well: #0E1826;
    --cui-well-shadow: inset 0 1px 2px rgba(4, 10, 22, 0.55);
    --cui-bevel: inset 0 1px 0 rgba(122, 170, 240, 0.08);
    --cui-border: rgba(122, 170, 240, 0.19);
    --cui-border-strong: rgba(122, 170, 240, 0.34);
    --cui-text: #EAF2FC;
    --cui-muted: rgba(218, 232, 248, 0.78);
    --cui-faint: rgba(186, 208, 234, 0.56);
    --cui-accent: #5C98F0;
    --cui-accent-hi: #7AAAF0;
    --cui-accent-soft: rgba(122, 170, 240, 0.16);
    --cui-accent-border: rgba(122, 170, 240, 0.44);
    --cui-cyan: #7AAAF0;
    --cui-cyan-soft: rgba(122, 170, 240, 0.15);
    --cui-green: #35C98B;
    --cui-green-soft: rgba(53, 201, 139, 0.14);
    --cui-amber: #F2BC68;
    --cui-amber-soft: rgba(242, 188, 104, 0.15);
    --cui-red: #F08080;
    --cui-red-soft: rgba(240, 128, 128, 0.14);
    --cui-magenta: #92A8F8;
    --cui-magenta-soft: rgba(146, 168, 248, 0.14);
    --cui-prism-grad: linear-gradient(135deg, var(--cui-accent) 0%, var(--cui-magenta) 38%, var(--cui-green) 72%, var(--cui-amber) 100%);
    --cui-prism-conic: conic-gradient(from 0deg, var(--cui-accent), var(--cui-magenta), var(--cui-green), var(--cui-amber), var(--cui-accent));
    --cui-prism-rim-accent: var(--cui-magenta);
    --cui-prism-card-accent: var(--cui-accent);
    --cui-prism-btn-grad: linear-gradient(135deg, var(--cui-accent) 0%, color-mix(in srgb, var(--cui-accent) 52%, var(--cui-magenta)) 60%, var(--cui-magenta) 100%);
    --cui-mica-card: rgba(18, 32, 51, 0.80);
    --cui-mica-card-raised: rgba(20, 36, 56, 0.88);
    --cui-mica-rim: rgba(122, 170, 240, 0.28);
    --cui-mica-rim-soft: rgba(122, 170, 240, 0.16);
    --cui-mica-hover: rgba(122, 170, 240, 0.10);
    --cui-mica-active: rgba(122, 170, 240, 0.18);
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-card: var(--cui-card);
    --dnb-card-hover: var(--cui-card-hover);
    --dnb-fill: var(--cui-well);
    --dnb-elevated: var(--cui-card);
    --dnb-popover: #142438;
    --dnb-border: var(--cui-border);
    --dnb-border-strong: var(--cui-border-strong);
    --dnb-text: var(--cui-text);
    --dnb-text-2: var(--cui-muted);
    --dnb-text-3: var(--cui-faint);
    --dnb-accent: var(--cui-accent-hi);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-accent-border: var(--cui-accent-border);
    --dnb-primary-bg: #3B7BE0;
    --dnb-primary-bg-hover: #2D6CD0;
    --dnb-primary-fg: #EAF2FC;
    --dnb-canvas-bg: #08111E;
    --dnb-canvas-line: #6DA0E8;
    --dnb-canvas-label: #EAF2FC;
    --dnb-canvas-label-meta: #9EB8DA;
    --dnb-canvas-focus: #7AAAF0;
    --dnb-canvas-glow-a: rgba(92, 152, 240, 0.16);
    --dnb-canvas-glow-b: rgba(53, 201, 139, 0.12);
    --dnb-canvas-border: rgba(122, 170, 240, 0.34);
    --dnb-canvas-float-bg: rgba(13, 24, 40, 0.88);
    --dnb-canvas-float-border: rgba(122, 170, 240, 0.30);
    --dnb-canvas-float-text: #EAF2FC;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    background: var(--cui-panel) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"][data-dnb-skin="tide"] {
    --dnb-canvas-bg: rgba(8, 17, 30, 0.78);
    background: radial-gradient(58% 46% at 18% 6%, rgba(122, 170, 240, 0.16), transparent 68%), radial-gradient(48% 42% at 86% 14%, rgba(53, 201, 139, 0.08), transparent 62%), linear-gradient(165deg, #0D1725 0%, #0B1420 55%, #070E18 100%) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme][data-dnb-skin="tide"] {
    --cui-rail: #D4E4F7;
    --cui-panel: #E1EEFB;
    --cui-card: #ECF4FD;
    --cui-card-hover: #DFECFA;
    --cui-well: #D7E7F8;
    --cui-well-shadow: inset 0 1px 2px rgba(15, 30, 48, 0.06);
    --cui-bevel: inset 0 1px 0 rgba(236, 244, 253, 0.90);
    --cui-border: rgba(36, 88, 182, 0.17);
    --cui-border-strong: rgba(36, 88, 182, 0.28);
    --cui-text: #0F1E30;
    --cui-muted: #3B5068;
    --cui-faint: #647B96;
    --cui-accent: #2458B6;
    --cui-accent-hi: #1C4796;
    --cui-accent-soft: rgba(36, 88, 182, 0.12);
    --cui-accent-border: rgba(36, 88, 182, 0.38);
    --cui-cyan: #2458B6;
    --cui-cyan-soft: rgba(36, 88, 182, 0.11);
    --cui-green: #1A9464;
    --cui-green-soft: rgba(26, 148, 100, 0.11);
    --cui-amber: #B87615;
    --cui-amber-soft: rgba(184, 118, 21, 0.12);
    --cui-red: #C94A58;
    --cui-red-soft: rgba(201, 74, 88, 0.11);
    --cui-magenta: #526BD4;
    --cui-magenta-soft: rgba(82, 107, 212, 0.11);
    --cui-prism-grad: linear-gradient(135deg, var(--cui-accent) 0%, var(--cui-magenta) 38%, var(--cui-green) 72%, var(--cui-amber) 100%);
    --cui-prism-conic: conic-gradient(from 0deg, var(--cui-accent), var(--cui-magenta), var(--cui-green), var(--cui-amber), var(--cui-accent));
    --cui-prism-rim-accent: var(--cui-magenta);
    --cui-prism-card-accent: var(--cui-accent);
    --cui-prism-btn-grad: linear-gradient(135deg, var(--cui-accent) 0%, color-mix(in srgb, var(--cui-accent) 52%, var(--cui-magenta)) 60%, var(--cui-magenta) 100%);
    --cui-mica-card: rgba(232, 242, 252, 0.86);
    --cui-mica-card-raised: rgba(236, 244, 253, 0.92);
    --cui-mica-rim: rgba(36, 88, 182, 0.22);
    --cui-mica-rim-soft: rgba(36, 88, 182, 0.14);
    --cui-mica-hover: rgba(36, 88, 182, 0.08);
    --cui-mica-active: rgba(36, 88, 182, 0.14);
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-card: var(--cui-card);
    --dnb-card-hover: var(--cui-card-hover);
    --dnb-fill: var(--cui-well);
    --dnb-elevated: var(--cui-card);
    --dnb-popover: var(--cui-card);
    --dnb-border: var(--cui-border);
    --dnb-border-strong: var(--cui-border-strong);
    --dnb-text: var(--cui-text);
    --dnb-text-2: var(--cui-muted);
    --dnb-text-3: var(--cui-faint);
    --dnb-accent: var(--cui-accent);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-accent-border: var(--cui-accent-border);
    --dnb-primary-bg: #2458B6;
    --dnb-primary-bg-hover: #1C4796;
    --dnb-primary-fg: #ECF4FD;
    --dnb-canvas-bg: #DCEBFB;
    --dnb-canvas-line: #2B62BE;
    --dnb-canvas-label: #0F1E30;
    --dnb-canvas-label-meta: #3B5068;
    --dnb-canvas-focus: #2458B6;
    --dnb-canvas-glow-a: rgba(36, 88, 182, 0.11);
    --dnb-canvas-glow-b: rgba(26, 148, 100, 0.09);
    --dnb-canvas-border: rgba(36, 88, 182, 0.28);
    --dnb-canvas-float-bg: rgba(238, 246, 254, 0.92);
    --dnb-canvas-float-border: rgba(36, 88, 182, 0.24);
    --dnb-canvas-float-text: #0F1E30;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    background: var(--cui-panel) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"][data-dnb-skin="tide"] {
    --dnb-canvas-bg: rgba(220, 235, 251, 0.84);
    background: radial-gradient(58% 46% at 18% 6%, rgba(36, 88, 182, 0.12), transparent 68%), radial-gradient(48% 42% at 86% 14%, rgba(26, 148, 100, 0.08), transparent 62%), linear-gradient(165deg, #E5F0FC 0%, #D9E9FA 55%, #CEE2F8 100%) !important;
  }

  /* Custom DIY dynamic palette & wallpaper bridge preserving active 5-theme layout (zero var cycles) */
  .dnb-panel.cui-v3-host[data-cui-theme][data-dnb-skin="custom"] {
    --cui-panel: var(--cui-diy-panel, #191c2b);
    --cui-rail: var(--cui-diy-rail, #141724);
    --cui-card: var(--cui-diy-card, #23273b);
    --cui-card-hover: var(--cui-diy-card-hover, #2b3048);
    --cui-well: var(--cui-diy-well, #141724);
    --cui-border: var(--cui-diy-border, rgba(235, 238, 250, 0.16));
    --cui-border-strong: var(--cui-diy-border-strong, rgba(235, 238, 250, 0.28));
    --cui-text: var(--cui-diy-text, #f2f2f7);
    --cui-muted: var(--cui-diy-muted, #b8c0d0);
    --cui-faint: var(--cui-diy-faint, #8892a8);
    --cui-accent: var(--cui-diy-accent, #a397f9);
    --cui-accent-hi: var(--cui-diy-accent-hi, #bcb3fc);
    --cui-accent-soft: var(--cui-diy-accent-soft, rgba(139, 124, 246, 0.165));
    --cui-accent-border: var(--cui-diy-accent-border, rgba(139, 124, 246, 0.44));
    --cui-cyan: var(--cui-diy-green, #5cc9a7);
    --cui-cyan-soft: var(--cui-diy-green-soft, rgba(92, 201, 167, 0.14));
    --cui-green: var(--cui-diy-green, #5cc9a7);
    --cui-green-soft: var(--cui-diy-green-soft, rgba(92, 201, 167, 0.14));
    --cui-amber: var(--cui-diy-amber, #f0b868);
    --cui-amber-soft: var(--cui-diy-amber-soft, rgba(240, 184, 104, 0.14));
    --cui-red: var(--cui-diy-red, #ef8787);
    --cui-red-soft: var(--cui-diy-red-soft, rgba(239, 135, 135, 0.13));
    --cui-magenta: color-mix(in srgb, var(--cui-accent) 62%, var(--cui-cyan) 38%);
    --cui-magenta-soft: color-mix(in srgb, var(--cui-accent) 14%, transparent);
    --cui-prism-grad: linear-gradient(135deg, var(--cui-accent) 0%, var(--cui-magenta) 38%, var(--cui-green) 72%, var(--cui-amber) 100%);
    --cui-prism-conic: conic-gradient(from 0deg, var(--cui-accent), var(--cui-magenta), var(--cui-green), var(--cui-amber), var(--cui-accent));
    --cui-prism-rim-accent: var(--cui-magenta);
    --cui-prism-card-accent: var(--cui-accent);
    --cui-prism-btn-grad: linear-gradient(135deg, var(--cui-accent) 0%, color-mix(in srgb, var(--cui-accent) 52%, var(--cui-magenta)) 60%, var(--cui-magenta) 100%);
    --cui-mica-card: var(--cui-diy-card, rgba(32, 36, 54, 0.80));
    --cui-mica-card-raised: var(--cui-diy-card-hover, rgba(38, 42, 62, 0.88));
    --cui-mica-rim: var(--cui-diy-border-strong, rgba(235, 238, 250, 0.28));
    --cui-mica-rim-soft: var(--cui-diy-border, rgba(235, 238, 250, 0.16));
    --cui-mica-hover: var(--cui-diy-accent-soft, rgba(139, 124, 246, 0.14));
    --cui-mica-active: var(--cui-diy-accent-soft, rgba(139, 124, 246, 0.20));
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: var(--cui-diy-head-tint, rgba(235, 238, 250, 0.055));
    --dnb-card: var(--cui-card);
    --dnb-card-hover: var(--cui-card-hover);
    --dnb-fill: var(--cui-diy-fill, rgba(235, 238, 250, 0.09));
    --dnb-elevated: var(--cui-diy-elevated, var(--cui-card));
    --dnb-popover: var(--cui-diy-popover, var(--cui-card));
    --dnb-border: var(--cui-border);
    --dnb-border-strong: var(--cui-border-strong);
    --dnb-text: var(--cui-text);
    --dnb-text-2: var(--cui-muted);
    --dnb-text-3: var(--cui-faint);
    --dnb-accent: var(--cui-accent);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-accent-border: var(--cui-accent-border);
    --dnb-primary-bg: var(--cui-diy-primary-bg, #7b6aed);
    --dnb-primary-bg-hover: var(--cui-diy-primary-bg-hover, #6858db);
    --dnb-primary-fg: var(--cui-diy-primary-fg, #ffffff);
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-diy-switch-on, var(--cui-green));
    --dnb-switch-off: var(--cui-diy-switch-off, rgba(235, 238, 248, 0.19));
    --dnb-canvas-surface-alpha: var(--dnb-custom-canvas-surface-alpha, 1);
    --dnb-canvas-bg: var(--dnb-custom-canvas-bg, var(--cui-well));
    --dnb-canvas-line: var(--dnb-custom-canvas-line, var(--cui-accent));
    --dnb-canvas-label: var(--dnb-custom-canvas-label, var(--cui-text));
    --dnb-canvas-label-meta: var(--dnb-custom-canvas-label-meta, var(--cui-muted));
    --dnb-canvas-focus: var(--dnb-custom-canvas-focus, var(--cui-accent));
    --dnb-canvas-glow-a: var(--dnb-custom-canvas-glow-a, rgba(139, 124, 246, 0.14));
    --dnb-canvas-glow-b: var(--dnb-custom-canvas-glow-b, rgba(92, 201, 167, 0.10));
    --dnb-canvas-border: var(--cui-border-strong);
    --dnb-canvas-float-bg: var(--dnb-custom-canvas-float-bg, rgba(24, 26, 40, 0.88));
    --dnb-canvas-float-border: var(--dnb-custom-canvas-float-border, var(--cui-border-strong));
    --dnb-canvas-float-text: var(--cui-text);
    --dnb-canvas-3d-bg: var(--dnb-custom-canvas-3d-bg);
    background-color: var(--cui-panel) !important;
    background-image: var(--cui-diy-ambient, none) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme][data-dnb-skin="custom"] {
    --cui-panel: var(--cui-diy-panel, #dfe3ef);
    --cui-rail: var(--cui-diy-rail, #d7dce9);
    --cui-card: var(--cui-diy-card, #f2f4fa);
    --cui-card-hover: var(--cui-diy-card-hover, #eaeef7);
    --cui-well: var(--cui-diy-well, #e7ebf5);
    --cui-border: var(--cui-diy-border, rgba(58, 66, 98, 0.22));
    --cui-border-strong: var(--cui-diy-border-strong, rgba(58, 66, 98, 0.34));
    --cui-text: var(--cui-diy-text, #161b2e);
    --cui-muted: var(--cui-diy-muted, #3d4661);
    --cui-faint: var(--cui-diy-faint, #5d6782);
    --cui-accent: var(--cui-diy-accent, #5e4bd8);
    --cui-accent-hi: var(--cui-diy-accent-hi, #4d3bc4);
    --cui-accent-soft: var(--cui-diy-accent-soft, rgba(94, 75, 216, 0.12));
    --cui-accent-border: var(--cui-diy-accent-border, rgba(94, 75, 216, 0.34));
    --cui-cyan: var(--cui-diy-green, #268468);
    --cui-cyan-soft: var(--cui-diy-green-soft, rgba(38, 132, 104, 0.115));
    --cui-green: var(--cui-diy-green, #268468);
    --cui-green-soft: var(--cui-diy-green-soft, rgba(38, 132, 104, 0.115));
    --cui-amber: var(--cui-diy-amber, #b87615);
    --cui-amber-soft: var(--cui-diy-amber-soft, rgba(184, 118, 21, 0.115));
    --cui-red: var(--cui-diy-red, #be4d4d);
    --cui-red-soft: var(--cui-diy-red-soft, rgba(190, 77, 77, 0.105));
    --cui-magenta: color-mix(in srgb, var(--cui-accent) 62%, var(--cui-cyan) 38%);
    --cui-magenta-soft: color-mix(in srgb, var(--cui-accent) 14%, transparent);
    --cui-prism-grad: linear-gradient(135deg, var(--cui-accent) 0%, var(--cui-magenta) 38%, var(--cui-green) 72%, var(--cui-amber) 100%);
    --cui-prism-conic: conic-gradient(from 0deg, var(--cui-accent), var(--cui-magenta), var(--cui-green), var(--cui-amber), var(--cui-accent));
    --cui-prism-rim-accent: var(--cui-magenta);
    --cui-prism-card-accent: var(--cui-accent);
    --cui-prism-btn-grad: linear-gradient(135deg, var(--cui-accent) 0%, color-mix(in srgb, var(--cui-accent) 52%, var(--cui-magenta)) 60%, var(--cui-magenta) 100%);
    --cui-mica-card: var(--cui-diy-card, rgba(242, 244, 250, 0.86));
    --cui-mica-card-raised: var(--cui-diy-card-hover, rgba(242, 244, 250, 0.92));
    --cui-mica-rim: var(--cui-diy-border-strong, rgba(58, 66, 98, 0.34));
    --cui-mica-rim-soft: var(--cui-diy-border, rgba(58, 66, 98, 0.22));
    --cui-mica-hover: var(--cui-diy-accent-soft, rgba(94, 75, 216, 0.12));
    --cui-mica-active: var(--cui-diy-accent-soft, rgba(94, 75, 216, 0.18));
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: var(--cui-diy-head-tint, rgba(58, 66, 98, 0.055));
    --dnb-card: var(--cui-card);
    --dnb-card-hover: var(--cui-card-hover);
    --dnb-fill: var(--cui-diy-fill, rgba(58, 66, 98, 0.082));
    --dnb-elevated: var(--cui-diy-elevated, var(--cui-card));
    --dnb-popover: var(--cui-diy-popover, var(--cui-card));
    --dnb-border: var(--cui-border);
    --dnb-border-strong: var(--cui-border-strong);
    --dnb-text: var(--cui-text);
    --dnb-text-2: var(--cui-muted);
    --dnb-text-3: var(--cui-faint);
    --dnb-accent: var(--cui-accent);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-accent-border: var(--cui-accent-border);
    --dnb-primary-bg: var(--cui-diy-primary-bg, #5e4bd8);
    --dnb-primary-bg-hover: var(--cui-diy-primary-bg-hover, #4d3bc4);
    --dnb-primary-fg: var(--cui-diy-primary-fg, #ffffff);
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-diy-switch-on, var(--cui-green));
    --dnb-switch-off: var(--cui-diy-switch-off, #c8d0e4);
    --dnb-canvas-surface-alpha: var(--dnb-custom-canvas-surface-alpha, 1);
    --dnb-canvas-bg: var(--dnb-custom-canvas-bg, var(--cui-well));
    --dnb-canvas-line: var(--dnb-custom-canvas-line, var(--cui-accent));
    --dnb-canvas-label: var(--dnb-custom-canvas-label, var(--cui-text));
    --dnb-canvas-label-meta: var(--dnb-custom-canvas-label-meta, var(--cui-muted));
    --dnb-canvas-focus: var(--dnb-custom-canvas-focus, var(--cui-accent));
    --dnb-canvas-glow-a: var(--dnb-custom-canvas-glow-a, rgba(94, 75, 216, 0.10));
    --dnb-canvas-glow-b: var(--dnb-custom-canvas-glow-b, rgba(38, 132, 104, 0.08));
    --dnb-canvas-border: var(--cui-border-strong);
    --dnb-canvas-float-bg: var(--dnb-custom-canvas-float-bg, rgba(244, 246, 252, 0.92));
    --dnb-canvas-float-border: var(--dnb-custom-canvas-float-border, var(--cui-border-strong));
    --dnb-canvas-float-text: var(--cui-text);
    --dnb-canvas-3d-bg: var(--dnb-custom-canvas-3d-bg);
    background-color: var(--cui-panel) !important;
    background-image: var(--cui-diy-ambient, none) !important;
  }

  /* Keep wallpaper ::before layer visible across all 5 layouts during custom DIY */
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-root,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-main,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-cls-shell,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-cdx-shell,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-ed-shell,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-ed-header,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-ed-composer-wrap,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-prm-shell,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-prm-slim-wrap {
    position: relative;
    z-index: 2;
    background: transparent;
  }

  /* Keep composer shells above body scroll layer whenever a popover (.dnb-menu) is open */
  .cui-ed-composer-wrap:has(.dnb-menu),
  .cui-ed-composer-shell:has(.dnb-menu),
  .cui-cls-composer-shell:has(.dnb-menu),
  .cui-cdx-composer-dock:has(.dnb-menu),
  .dnb-sec-bar:has(.dnb-menu) {
    position: relative;
    z-index: 60 !important;
  }
  .dnb-panel.cui-v3-host[data-dnb-skin="tide"] .cui-ed-seg .cui-seg-btn[data-active="1"],
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-ed-seg .cui-seg-btn[data-active="1"] {
    background: var(--cui-card);
    border-color: var(--cui-accent-border);
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host[data-dnb-skin="tide"] .cui-ed-pill-btn,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-ed-pill-btn {
    background: var(--cui-card);
  }
  .dnb-panel.cui-v3-host[data-dnb-skin="tide"] .cui-cdx-seg .cui-seg-btn[data-active="1"],
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-cdx-seg .cui-seg-btn[data-active="1"] {
    background: var(--cui-card);
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host[data-dnb-skin="tide"] .cui-cdx-shell .cui-rail-btn[data-active="1"],
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-cdx-shell .cui-rail-btn[data-active="1"] {
    background: var(--cui-accent-soft);
    color: var(--cui-text);
  }

  /* Optional Host Wallpaper Frosted Glass Adaptation for slate / linen / prism / class
   * Uses a single static ::before blur layer on the panel host instead of per-card
   * backdrop-filter inside scrolling containers to prevent Chromium ANGLE RenderPass eviction.
   * Only applies when user explicitly enables data-cui-host-glass="1";
   * Glass theme manages its own frosted Mica translucency independently. */
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    --dnb-canvas-surface-alpha: 0.78;
    --dnb-canvas-bg: rgb(16 22 42 / min(.76, calc(var(--dsh-skin-bubble-alpha, .54) * .72)));
    isolation: isolate;
    background: transparent !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"].dnb-main:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    position: relative;
    isolation: isolate;
    background: transparent !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"])::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    z-index: 0;
    pointer-events: none;
    background: rgb(14 20 38 / min(.74, calc(var(--dsh-skin-bubble-alpha, .54) * .64)));
    backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 12px), 14px)) saturate(1.24);
    -webkit-backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 12px), 14px)) saturate(1.24);
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) {
    --dnb-canvas-surface-alpha: 0.80;
    --dnb-canvas-bg: rgb(32 29 27 / min(.78, calc(var(--dsh-skin-bubble-alpha, .54) * .74)));
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"])::before {
    background: rgb(32 29 27 / min(.76, calc(var(--dsh-skin-bubble-alpha, .54) * .68)));
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .cui-root,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .cui-slim-bar,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .cui-cls-composer-bar,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .cui-cls-composer-shell,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .cui-ed-composer-wrap,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .cui-ed-composer-shell,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .cui-cdx-composer-dock,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .cui-blocker-bar,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) > .dnb-composer {
    position: relative;
    z-index: 1;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-root,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-main,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-cls-shell,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-shell,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-composer-wrap {
    background: transparent !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-rail,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-topbar,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-header,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-cls-header,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-slim-bar,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-cls-composer-bar {
    background: rgb(16 22 42 / min(.76, calc(var(--dsh-skin-bubble-alpha, .54) * .72))) !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-header {
    background: rgb(32 29 27 / min(.78, calc(var(--dsh-skin-bubble-alpha, .54) * .74))) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-kpi-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-prm-bento,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-profile-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-mem-profile-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-doc-ribbon {
    background: rgb(20 27 48 / min(.82, calc(var(--dsh-skin-bubble-alpha, .54) * .84))) !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-kpi-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-profile-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-mem-profile-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-doc-ribbon,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .dnb-acc-card {
    background: rgb(38 35 32 / min(.82, calc(var(--dsh-skin-bubble-alpha, .54) * .86))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    --dnb-canvas-surface-alpha: 0.80;
    --dnb-canvas-bg: rgb(232 238 248 / min(.82, calc(var(--dsh-skin-bubble-alpha, .58) * .86)));
    background: transparent !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"])::before {
    background: rgb(236 241 248 / min(.82, calc(var(--dsh-skin-bubble-alpha, .58) * .82)));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) {
    --dnb-canvas-surface-alpha: 0.84;
    --dnb-canvas-bg: rgb(250 249 245 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .90)));
    background: transparent !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"])::before {
    background: rgb(250 249 245 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .88)));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"].dnb-main:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: transparent !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-rail {
    background: rgb(228 235 245 / min(.84, calc(var(--dsh-skin-bubble-alpha, .58) * .88))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-topbar {
    background: rgb(234 240 248 / min(.84, calc(var(--dsh-skin-bubble-alpha, .58) * .90))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-cls-header {
    background: rgb(234 240 248 / min(.84, calc(var(--dsh-skin-bubble-alpha, .58) * .90))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-slim-bar {
    background: rgb(234 240 248 / min(.84, calc(var(--dsh-skin-bubble-alpha, .58) * .90))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-cls-composer-bar {
    background: rgb(234 240 248 / min(.84, calc(var(--dsh-skin-bubble-alpha, .58) * .90))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-header {
    background: rgb(250 249 245 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .92))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-card {
    background: rgb(242 246 252 / min(.90, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-kpi-card {
    background: rgb(242 246 252 / min(.90, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-prm-bento {
    background: rgb(242 246 252 / min(.90, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .dnb-acc-card {
    background: rgb(242 246 252 / min(.90, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-profile-card {
    background: rgb(242 246 252 / min(.90, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-mem-profile-card {
    background: rgb(242 246 252 / min(.90, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-doc-ribbon {
    background: rgb(242 246 252 / min(.90, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-composer-card {
    background: rgb(255 255 255 / min(.92, calc(var(--dsh-skin-bubble-alpha, .58) * 1.06))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-kpi-card {
    background: rgb(255 255 255 / min(.92, calc(var(--dsh-skin-bubble-alpha, .58) * 1.06))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-doc-ribbon {
    background: rgb(255 255 255 / min(.92, calc(var(--dsh-skin-bubble-alpha, .58) * 1.06))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-profile-card {
    background: rgb(255 255 255 / min(.92, calc(var(--dsh-skin-bubble-alpha, .58) * 1.06))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"]:not([data-dnb-skin="custom"]) .cui-mem-profile-card {
    background: rgb(255 255 255 / min(.92, calc(var(--dsh-skin-bubble-alpha, .58) * 1.06))) !important;
  }

`
