/**
 * src/client/v3/styles.js — V3 四套独立前端组件视觉系统 ('.cui-*')
 *
 *   1. 'slate'    (原生简约): CleanUI 三阶压痕景深 + 钴蓝/翡翠/珊瑚多语义状态灯 + MiSans
 *   2. 'linen' (温润纸感): typora_claude & dsh-claude-style 双层书页头 + 0.5px 编辑流 + 陶土引文抽屉 + 暖纸浮卡
 *   3. 'glass'      (晨雾琉璃): dsh-codex-ui 悬浮云母三岛 + 主题立方体/代码预览卡 + 终端舱详栏 + 24px 悬浮胶囊
 *   4. 'prism'     (星夜幻想): obsidian-prism 禅意晶石轨 + 零缝蚀刻便当盒 + 4色折光边框 + 24px 光学状态栏
 */

import { React, h } from '../react-runtime.js'
import { expandLightThemeSelectors } from '../styles/theme.js'
import { CUI_THEMES, CUI_DEFAULT_THEME } from './themes.js'
import { CSS_CUI_PAGES } from './pages-styles.js'

const CUI_BASE_THEME = CUI_THEMES[CUI_DEFAULT_THEME]
const CUI_DARK = CUI_BASE_THEME.dark
const CUI_LIGHT = CUI_BASE_THEME.light
const CUI_CLAUDE_THEME = CUI_THEMES['linen']
const CUI_CLAUDE_DARK = CUI_CLAUDE_THEME.dark
const CUI_CLAUDE_LIGHT = CUI_CLAUDE_THEME.light
const CUI_CODEX_THEME = CUI_THEMES['glass']
const CUI_CODEX_DARK = CUI_CODEX_THEME.dark
const CUI_CODEX_LIGHT = CUI_CODEX_THEME.light
const CUI_PRISM_THEME = CUI_THEMES['prism']
const CUI_PRISM_DARK = CUI_PRISM_THEME.dark
const CUI_PRISM_LIGHT = CUI_PRISM_THEME.light

const CSS_CUI_RAW = `
  .dnb-panel.cui-v3-host {
    --cui-font-sans: ${CUI_BASE_THEME.fontSans};
    --cui-font-title: ${CUI_BASE_THEME.fontTitle};
    --cui-font-mono: ${CUI_BASE_THEME.fontMono};
    --cui-radius: ${CUI_BASE_THEME.radius};
    --cui-card-radius: ${CUI_BASE_THEME.cardRadius};
    --cui-btn-radius: ${CUI_BASE_THEME.btnRadius};

    --cui-rail: ${CUI_DARK.rail};
    --cui-panel: ${CUI_DARK.panel};
    --cui-card: ${CUI_DARK.card};
    --cui-card-hover: ${CUI_DARK.cardHover};
    --cui-well: ${CUI_DARK.well};
    --cui-well-shadow: ${CUI_DARK.wellShadow};
    --cui-bevel: ${CUI_DARK.bevel};
    --cui-border: ${CUI_DARK.border};
    --cui-border-strong: ${CUI_DARK.borderStrong};
    --cui-text: ${CUI_DARK.text};
    --cui-muted: ${CUI_DARK.muted};
    --cui-faint: ${CUI_DARK.faint};
    --cui-accent: ${CUI_DARK.accent};
    --cui-accent-hi: ${CUI_DARK.accentHi};
    --cui-accent-soft: ${CUI_DARK.accentSoft};
    --cui-accent-border: ${CUI_DARK.accentBorder};
    --cui-cyan: ${CUI_DARK.cyan};
    --cui-cyan-soft: ${CUI_DARK.cyanSoft};
    --cui-green: ${CUI_DARK.green};
    --cui-green-soft: ${CUI_DARK.greenSoft};
    --cui-red: ${CUI_DARK.red};
    --cui-red-soft: ${CUI_DARK.redSoft};
    --cui-amber: ${CUI_DARK.amber};
    --cui-amber-soft: ${CUI_DARK.amberSoft};
    --cui-magenta: ${CUI_DARK.magenta};
    --cui-magenta-soft: ${CUI_DARK.magentaSoft};

    /* Bridge legacy --dnb-* tokens cleanly so all embedded views & modals align with DSH Shell V3 */
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(148, 163, 184, 0.055);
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
    --dnb-accent: var(--cui-accent-hi);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-accent-border: var(--cui-accent-border);
    --dnb-primary-bg: var(--cui-accent);
    --dnb-primary-bg-hover: var(--cui-accent-hi);
    --dnb-primary-fg: #FFFFFF;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-switch-on: var(--cui-green);
    --dnb-switch-off: rgba(148, 163, 184, 0.25);
    --dnb-radius-panel: var(--cui-radius);
    --dnb-radius-card: var(--cui-card-radius);
    --dnb-radius-pill: var(--cui-btn-radius);
    --dnb-font-sans: var(--cui-font-sans);
    --dnb-font-display: var(--cui-font-title);

    font-family: var(--cui-font-sans) !important;
    font-weight: 400;
    letter-spacing: 0.014em;
    background: var(--cui-panel) !important;
    background-image: none !important;
    backdrop-filter: none !important;
    color: var(--cui-text) !important;
    border-color: var(--cui-border-strong) !important;
    border-radius: var(--cui-radius) !important;
    box-shadow: ${CUI_DARK.shadow} !important;
  }

  .dnb-panel.cui-v3-host.dnb-main {
    border-radius: 0 !important;
    box-shadow: none !important;
    border: none !important;
  }

  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host {
    --cui-rail: ${CUI_LIGHT.rail};
    --cui-panel: ${CUI_LIGHT.panel};
    --cui-card: ${CUI_LIGHT.card};
    --cui-card-hover: ${CUI_LIGHT.cardHover};
    --cui-well: ${CUI_LIGHT.well};
    --cui-well-shadow: ${CUI_LIGHT.wellShadow};
    --cui-bevel: ${CUI_LIGHT.bevel};
    --cui-border: ${CUI_LIGHT.border};
    --cui-border-strong: ${CUI_LIGHT.borderStrong};
    --cui-text: ${CUI_LIGHT.text};
    --cui-muted: ${CUI_LIGHT.muted};
    --cui-faint: ${CUI_LIGHT.faint};
    --cui-accent: ${CUI_LIGHT.accent};
    --cui-accent-hi: ${CUI_LIGHT.accentHi};
    --cui-accent-soft: ${CUI_LIGHT.accentSoft};
    --cui-accent-border: ${CUI_LIGHT.accentBorder};
    --cui-cyan: ${CUI_LIGHT.cyan};
    --cui-cyan-soft: ${CUI_LIGHT.cyanSoft};
    --cui-green: ${CUI_LIGHT.green};
    --cui-green-soft: ${CUI_LIGHT.greenSoft};
    --cui-red: ${CUI_LIGHT.red};
    --cui-red-soft: ${CUI_LIGHT.redSoft};
    --cui-amber: ${CUI_LIGHT.amber};
    --cui-amber-soft: ${CUI_LIGHT.amberSoft};
    --cui-magenta: ${CUI_LIGHT.magenta};
    --cui-magenta-soft: ${CUI_LIGHT.magentaSoft};
    --dnb-accent: var(--cui-accent);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-primary-bg: var(--cui-accent);
    --dnb-primary-bg-hover: var(--cui-accent-hi);
    --dnb-primary-fg: #F0F6FE;
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: #B3C8E8;
    --dnb-head-tint: rgba(30, 99, 230, 0.045);
    box-shadow: ${CUI_LIGHT.shadow} !important;
  }

  /* ------------------------------------------------ Root Workbench Shell */
  .cui-root {
    flex: 1 1 auto;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: row;
    overflow: hidden;
    background: var(--cui-panel);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    -webkit-font-smoothing: antialiased;
  }
  .cui-root *,
  .cui-root *::before,
  .cui-root *::after {
    box-sizing: border-box;
  }

  /* 44px Docked Left Vertical Icon Rail (DSH Shell Cobalt-Blue Active Pill) */
  .cui-rail {
    width: 44px;
    flex-shrink: 0;
    background: var(--cui-rail);
    border-right: 1px solid var(--cui-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 8px 0;
    gap: 5px;
    user-select: none;
    z-index: 5;
  }
  .cui-rail-btn {
    position: relative;
    width: 32px;
    height: 32px;
    padding: 0;
    border-radius: var(--cui-btn-radius);
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-faint);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background .14s ease, color .14s ease, border-color .14s ease, box-shadow .14s ease;
  }
  .cui-rail-btn:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-border);
    color: var(--cui-text);
  }
  .cui-rail-btn[data-active="1"] {
    background: linear-gradient(180deg, var(--cui-accent-hi) 0%, var(--cui-accent) 100%);
    border-color: rgba(255, 255, 255, 0.18);
    color: #FFFFFF;
    box-shadow: 0 2px 10px rgba(47, 124, 246, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.24);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-rail-btn[data-active="1"] {
    box-shadow: 0 2px 8px rgba(30, 99, 230, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.30);
  }
  .cui-rail-dot {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 5.5px;
    height: 5.5px;
    border-radius: 50%;
    background: var(--cui-green);
    box-shadow: 0 0 0 1.5px var(--cui-rail);
    pointer-events: none;
  }
  .cui-rail-btn[data-active="1"] .cui-rail-dot {
    box-shadow: 0 0 0 1.5px var(--cui-accent);
  }
  .cui-rail-dot[data-tone="warn"] {
    background: var(--cui-red);
  }
  .cui-rail-cnt {
    position: absolute;
    top: 2px;
    right: 2px;
    min-width: 13px;
    height: 13px;
    padding: 0 3px;
    border-radius: 4px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    color: var(--cui-cyan);
    font-family: var(--cui-font-mono);
    font-size: 9px;
    line-height: 11px;
    text-align: center;
    pointer-events: none;
  }
  .cui-rail-btn[data-active="1"] .cui-rail-cnt {
    background: rgba(11, 14, 20, 0.55);
    border-color: rgba(255, 255, 255, 0.28);
    color: #FFFFFF;
  }
  .cui-rail-spacer {
    flex: 1 1 auto;
    min-height: 8px;
  }
  .cui-rail-div {
    width: 22px;
    height: 1px;
    background: var(--cui-border);
    margin: 2px 0;
  }

  /* Main Right Column */
  .cui-main {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--cui-panel);
  }

  /* 40px Precision Topbar */
  .cui-topbar {
    position: relative;
    height: 40px;
    flex-shrink: 0;
    padding: 0 10px 0 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: var(--cui-card);
    border-bottom: 1px solid var(--cui-border);
    box-shadow: var(--cui-bevel);
    z-index: 6;
  }
  .cui-topbar-left {
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .cui-status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-faint);
  }
  .cui-status-dot[data-state="on"] {
    background: var(--cui-green);
    box-shadow: 0 0 6px rgba(59, 200, 104, 0.45);
  }
  .cui-status-dot[data-state="working"] {
    background: var(--cui-cyan);
    box-shadow: 0 0 0 3px var(--cui-cyan-soft);
  }
  .cui-topbar-title {
    font-family: var(--cui-font-title);
    font-size: 14px;
    font-weight: 600;
    color: var(--cui-text);
    white-space: nowrap;
  }
  .cui-topbar-sub {
    font-size: 11px;
    color: var(--cui-faint);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-topbar-right {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }
  .cui-telemetry {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 24px;
    padding: 0 8px;
    border-radius: 5px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    box-shadow: var(--cui-well-shadow);
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10.5px;
    color: var(--cui-cyan);
    white-space: nowrap;
  }
  .cui-sq-btn {
    width: 26px;
    height: 26px;
    padding: 0;
    border-radius: var(--cui-btn-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-panel);
    box-shadow: var(--cui-bevel);
    color: var(--cui-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-family: inherit;
    font-size: 13px;
    line-height: 1;
    transition: background .12s ease, border-color .12s ease, color .12s ease;
  }
  .cui-sq-btn:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
  }
  .cui-sq-btn[data-active="1"] {
    border-color: var(--cui-accent-border);
    color: var(--cui-cyan);
    background: var(--cui-accent-soft);
  }

  /* Scroll Stage */
  .cui-stage {
    flex: 1 1 auto;
    min-height: 0;
    min-width: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 10px 12px 14px;
  }
  .cui-stage::-webkit-scrollbar {
    width: 5px;
    height: 5px;
  }
  .cui-stage::-webkit-scrollbar-track {
    background: transparent;
  }
  .cui-stage::-webkit-scrollbar-thumb {
    background: rgba(148, 163, 184, 0.24);
    border-radius: 3px;
  }

  /* Banners & Popovers */
  .cui-banner {
    margin: 7px 12px 0;
    padding: 6px 10px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
    font-size: 11.5px;
    line-height: 1.45;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }
  .cui-banner[data-tone="warn"] {
    border-color: rgba(232, 179, 73, 0.45);
    background: var(--cui-amber-soft);
    color: var(--cui-amber);
  }
  .cui-banner[data-tone="danger"] {
    border-color: rgba(242, 92, 84, 0.45);
    background: var(--cui-red-soft);
    color: var(--cui-red);
  }

  .cui-popover {
    position: absolute;
    top: calc(100% + 4px);
    right: 8px;
    width: 248px;
    padding: 6px;
    border-radius: var(--cui-radius);
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55), var(--cui-bevel);
    z-index: 40;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .cui-pop-item {
    width: 100%;
    padding: 6px 8px;
    border-radius: 5px;
    border: none;
    background: transparent;
    color: var(--cui-text);
    font-family: inherit;
    font-size: 12px;
    font-weight: 400;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    text-align: left;
    cursor: pointer;
  }
  .cui-pop-item:hover {
    background: var(--cui-well);
  }
  .cui-pop-sep {
    height: 1px;
    background: var(--cui-border);
    margin: 3px 2px;
  }

  /* ------------------------------------------------ CleanUI Controls & Cards */
  .cui-toolbar {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
  }
  .cui-well-input,
  .cui-well-select,
  .cui-well-textarea {
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    box-shadow: var(--cui-well-shadow);
    border-radius: var(--cui-btn-radius);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    font-size: 12px;
    font-weight: 400;
    outline: none;
    transition: border-color .12s ease;
  }
  .cui-well-input,
  .cui-well-select {
    height: 28px;
    padding: 0 9px;
  }
  .cui-well-input {
    flex: 1 1 auto;
    min-width: 0;
  }
  .cui-well-select {
    flex-shrink: 0;
    cursor: pointer;
  }
  .cui-well-textarea {
    width: 100%;
    min-height: 68px;
    padding: 8px 9px;
    line-height: 1.55;
    resize: vertical;
  }
  .cui-well-input:focus,
  .cui-well-select:focus,
  .cui-well-textarea:focus {
    border-color: var(--cui-accent-hi);
  }
  .cui-well-input::placeholder,
  .cui-well-textarea::placeholder {
    color: var(--cui-faint);
  }

  .cui-chips {
    display: flex;
    align-items: center;
    gap: 5px;
    overflow-x: auto;
    padding-bottom: 2px;
    margin-bottom: 8px;
    scrollbar-width: none;
  }
  .cui-chips::-webkit-scrollbar {
    display: none;
  }
  .cui-chip {
    flex-shrink: 0;
    height: 24px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-muted);
    font-family: inherit;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    font-weight: 400;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    cursor: pointer;
    transition: border-color .12s ease, color .12s ease, background .12s ease;
  }
  .cui-chip:hover {
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
  }
  .cui-chip[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
    color: var(--cui-text);
    font-weight: 500;
  }
  html[data-ds-theme-source="light"] .cui-chip[data-active="1"] {
    color: var(--cui-accent);
  }
  .cui-chip-dot {
    width: 5.5px;
    height: 5.5px;
    border-radius: 50%;
    background: var(--cui-cyan);
    flex-shrink: 0;
  }
  .cui-chip-dot[data-cat="preference"] { background: var(--cui-cyan); }
  .cui-chip-dot[data-cat="rule"] { background: var(--cui-red); }
  .cui-chip-dot[data-cat="decision"] { background: var(--cui-accent-hi); }
  .cui-chip-dot[data-cat="lesson"] { background: var(--cui-amber); }
  .cui-chip-dot[data-cat="bond"] { background: var(--cui-magenta); }

  /* Tactile Cards (Obsidian Navy-Slate + Multi-Semantic Category Accents) */
  .cui-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-card {
    background: var(--cui-card);
    border: 1px solid var(--cui-border);
    border-radius: var(--cui-card-radius);
    box-shadow: var(--cui-bevel);
    transition: border-color .12s ease, background .12s ease;
  }
  .cui-card:hover {
    border-color: var(--cui-border-strong);
    box-shadow: inset 0 1px 0 rgba(190, 218, 255, 0.08), 0 2px 8px rgba(0, 0, 0, 0.14);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-card:hover {
    box-shadow: inset 0 1px 0 rgba(240, 246, 254, 0.95), 0 2px 8px rgba(18, 30, 51, 0.08);
  }
  .cui-card[data-expanded="1"] {
    border-color: var(--cui-accent-border);
  }
  .cui-card[data-muted="1"] {
    opacity: 0.72;
  }
  .cui-card-head {
    padding: 11px 13px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cui-card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }
  .cui-card-title {
    font-family: var(--cui-font-title);
    font-size: 13px;
    font-weight: 500;
    line-height: 1.44;
    color: var(--cui-text);
    word-break: break-word;
  }
  .cui-card-meta {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
    margin-top: 2px;
  }
  .cui-cat-tag {
    font-size: 10.5px;
    font-weight: 500;
    color: var(--cui-cyan);
    white-space: nowrap;
  }
  .cui-cat-tag[data-cat="preference"],
  .cui-cat-tag[data-cat="session"] { color: var(--cui-cyan); }
  .cui-cat-tag[data-cat="rule"] { color: var(--cui-red); }
  .cui-cat-tag[data-cat="decision"],
  .cui-cat-tag[data-cat="wiki"] { color: var(--cui-accent-hi); }
  .cui-cat-tag[data-cat="lesson"] { color: var(--cui-amber); }
  .cui-cat-tag[data-cat="bond"],
  .cui-cat-tag[data-cat="global"] { color: var(--cui-magenta); }
  .cui-cat-tag[data-cat="desktop"] { color: var(--cui-green); }

  .cui-pin-dot {
    width: 5.5px;
    height: 5.5px;
    border-radius: 50%;
    background: var(--cui-green);
    flex-shrink: 0;
  }
  .cui-card-preview {
    font-size: 11.75px;
    font-weight: 400;
    line-height: 1.48;
    color: var(--cui-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Flat Hairline Detail Drawer inside Expanded Card (no box-inside-box) */
  .cui-well-box {
    margin: 0;
    padding: 10px 13px 12px;
    border-radius: 0;
    background: color-mix(in srgb, var(--cui-well) 52%, transparent);
    border: none;
    border-top: 1px solid var(--cui-border);
    box-shadow: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-well-body {
    font-family: var(--cui-font-title);
    font-size: 12px;
    line-height: 1.62;
    color: var(--cui-text);
    white-space: pre-wrap;
    word-break: break-word;
  }
  .cui-well-actions {
    padding-top: 7px;
    border-top: 1px solid var(--cui-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-btn-group {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .cui-btn {
    height: 24px;
    padding: 0 9px;
    border-radius: 5px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
    color: var(--cui-text);
    font-family: inherit;
    font-size: 11px;
    font-weight: 400;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    transition: border-color .12s ease, background .12s ease, color .12s ease;
  }
  .cui-btn:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-border-strong);
  }
  .cui-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  .cui-btn[data-tone="primary"] {
    border-color: var(--cui-accent);
    background: linear-gradient(180deg, var(--cui-accent-hi) 0%, var(--cui-accent) 100%);
    color: #FFFFFF;
    font-weight: 500;
    box-shadow: 0 1px 6px rgba(47, 124, 246, 0.30), inset 0 1px 0 rgba(255, 255, 255, 0.22);
  }
  .cui-btn[data-tone="accent"] {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
    color: var(--cui-cyan);
    font-weight: 500;
  }
  html[data-ds-theme-source="light"] .cui-btn[data-tone="accent"] {
    color: var(--cui-accent);
  }
  .cui-btn[data-tone="cyan"] {
    border-color: rgba(75, 184, 240, 0.42);
    background: var(--cui-cyan-soft);
    color: var(--cui-cyan);
    font-weight: 500;
  }
  .cui-btn[data-tone="success"] {
    border-color: rgba(59, 200, 104, 0.42);
    background: var(--cui-green-soft);
    color: var(--cui-green);
    font-weight: 500;
  }
  .cui-btn[data-tone="amber"] {
    border-color: rgba(232, 179, 73, 0.42);
    background: var(--cui-amber-soft);
    color: var(--cui-amber);
    font-weight: 500;
  }
  .cui-btn[data-tone="danger"] {
    color: var(--cui-red);
  }
  .cui-btn[data-tone="danger"]:hover {
    border-color: rgba(242, 92, 84, 0.50);
    background: var(--cui-red-soft);
  }

  .cui-profile-card {
    margin-bottom: 8px;
    padding: 8px 10px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .cui-profile-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-subbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 0 0 8px;
    margin-bottom: 8px;
    border-bottom: 1px solid var(--cui-border);
  }
  .cui-fold-link {
    margin-top: 8px;
    padding: 5px 2px;
    border: none;
    background: transparent;
    color: var(--cui-faint);
    font-family: inherit;
    font-size: 11px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
  .cui-fold-link:hover {
    color: var(--cui-text);
  }
  .cui-empty {
    padding: 24px 14px;
    border-radius: var(--cui-card-radius);
    border: 1px dashed var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  /* Bottom Recessed Slim Composer */
  .cui-slim-bar {
    flex-shrink: 0;
    padding: 7px 10px;
    background: var(--cui-card);
    border-top: 1px solid var(--cui-border);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .cui-slim-trigger {
    flex: 1 1 auto;
    min-width: 0;
    height: 30px;
    padding: 0 10px;
    border-radius: var(--cui-btn-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
    color: var(--cui-faint);
    font-family: inherit;
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 7px;
    cursor: text;
    text-align: left;
  }
  .cui-slim-trigger:hover {
    border-color: var(--cui-border-strong);
    color: var(--cui-muted);
  }

  /* ------------------------------------------------ DSH Shell Unification for Embedded Views & Modals */
  .cui-root .dnb-view {
    padding: 0 !important;
    font-family: var(--cui-font-sans) !important;
  }
  .cui-root .dnb-card,
  .cui-root .dnb-group,
  .cui-root .dnb-dossier-card,
  .cui-root .dnb-paper-dossier,
  .cui-root .dnb-extmem-card,
  .cui-root .dnb-extmem-profile-sec,
  .cui-root .dnb-extmem-studio-head,
  .cui-root .dnb-drawer-box,
  .cui-root .dnb-settings-bar {
    background: var(--cui-card) !important;
    background-image: none !important;
    border-color: var(--cui-border) !important;
    border-radius: var(--cui-card-radius) !important;
    box-shadow: var(--cui-bevel) !important;
  }
  .cui-root .dnb-input,
  .cui-root .dnb-textarea,
  .cui-root .dnb-select,
  .cui-root .dnb-points-sheet,
  .cui-root .dnb-subpoint-detail {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
    border-radius: var(--cui-btn-radius) !important;
    box-shadow: var(--cui-well-shadow) !important;
    color: var(--cui-text) !important;
    font-family: var(--cui-font-sans) !important;
  }
  .cui-root .dnb-pill,
  .cui-root .dnb-mini-btn,
  .cui-root .dnb-primary-btn,
  .cui-root .dnb-seg-btn {
    border-radius: var(--cui-btn-radius) !important;
    font-family: var(--cui-font-sans) !important;
  }
  .cui-root .dnb-primary-btn {
    background: linear-gradient(180deg, var(--cui-accent-hi) 0%, var(--cui-accent) 100%) !important;
    border-color: var(--cui-accent) !important;
    color: #FFFFFF !important;
  }
  .dnb-panel.cui-v3-host .dnb-composer {
    background: var(--cui-card) !important;
    border-top: 1px solid var(--cui-border) !important;
    border-radius: 0 !important;
    font-family: var(--cui-font-sans) !important;
  }
  .dnb-panel.cui-v3-host .dnb-composer-box,
  .dnb-panel.cui-v3-host .dnb-sec-input {
    border-radius: var(--cui-btn-radius) !important;
    font-family: var(--cui-font-sans) !important;
  }
  .dnb-panel.cui-v3-host .dnb-modal-card {
    background: var(--cui-card) !important;
    border: 1px solid var(--cui-border-strong) !important;
    border-radius: var(--cui-radius) !important;
    box-shadow: 0 18px 44px rgba(0, 0, 0, 0.58), var(--cui-bevel) !important;
    font-family: var(--cui-font-sans) !important;
  }

  /* ------------------------------------------------ V3 Theme Preset Switcher UI */
  .cui-theme-grid {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-theme-opt {
    width: 100%;
    padding: 11px 12px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    display: flex;
    align-items: center;
    gap: 12px;
    text-align: left;
    cursor: pointer;
    transition: border-color .14s ease, background .14s ease, box-shadow .14s ease;
  }
  .cui-theme-opt:hover {
    border-color: var(--cui-border-strong);
    background: var(--cui-card-hover);
  }
  .cui-theme-opt[data-active="1"] {
    border-color: var(--cui-accent-border);
    box-shadow: inset 3px 0 0 var(--cui-accent), 0 0 0 1px var(--cui-accent-border), var(--cui-bevel);
  }
  .cui-theme-thumb {
    width: 58px;
    height: 44px;
    border-radius: 6px;
    overflow: hidden;
    flex-shrink: 0;
    display: flex;
    border: 1px solid rgba(128, 138, 155, 0.28);
  }
  .cui-theme-quick {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    padding: 3px 4px;
  }
  .cui-seg {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px;
    padding: 3px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
  }
  .cui-seg-btn {
    height: 30px;
    padding: 0 10px;
    border-radius: var(--cui-btn-radius);
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    transition: background .14s ease, color .14s ease, border-color .14s ease;
  }
  .cui-seg-btn:hover {
    color: var(--cui-text);
  }
  .cui-seg-btn[data-active="1"] {
    background: var(--cui-card);
    border-color: var(--cui-accent-border);
    color: var(--cui-text);
    font-weight: 600;
    box-shadow: var(--cui-bevel);
  }

  /* ============================================================================
   * PRESET 2: 温润纸感 ('linen', typora_claude + dsh-claude-style)
   * 独立架构：无左侧轨 + 双层书页顶栏 + 汉白玉分段条 + 5-Seed 圆片书卡 + 零外框发丝编辑流 + 暖纸三层阴影浮卡
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] {
    --cui-font-sans: ${CUI_CLAUDE_THEME.fontSans};
    --cui-font-title: ${CUI_CLAUDE_THEME.fontTitle};
    --cui-font-mono: ${CUI_CLAUDE_THEME.fontMono};
    --cui-radius: ${CUI_CLAUDE_THEME.radius};
    --cui-card-radius: ${CUI_CLAUDE_THEME.cardRadius};
    --cui-btn-radius: ${CUI_CLAUDE_THEME.btnRadius};

    --cui-rail: ${CUI_CLAUDE_DARK.rail};
    --cui-panel: ${CUI_CLAUDE_DARK.panel};
    --cui-card: ${CUI_CLAUDE_DARK.card};
    --cui-card-hover: ${CUI_CLAUDE_DARK.cardHover};
    --cui-well: ${CUI_CLAUDE_DARK.well};
    --cui-well-shadow: ${CUI_CLAUDE_DARK.wellShadow};
    --cui-bevel: ${CUI_CLAUDE_DARK.bevel};
    --cui-border: ${CUI_CLAUDE_DARK.border};
    --cui-border-strong: ${CUI_CLAUDE_DARK.borderStrong};
    --cui-text: ${CUI_CLAUDE_DARK.text};
    --cui-muted: ${CUI_CLAUDE_DARK.muted};
    --cui-faint: ${CUI_CLAUDE_DARK.faint};
    --cui-accent: ${CUI_CLAUDE_DARK.accent};
    --cui-accent-hi: ${CUI_CLAUDE_DARK.accentHi};
    --cui-accent-soft: ${CUI_CLAUDE_DARK.accentSoft};
    --cui-accent-border: ${CUI_CLAUDE_DARK.accentBorder};
    --cui-cyan: ${CUI_CLAUDE_DARK.cyan};
    --cui-cyan-soft: ${CUI_CLAUDE_DARK.cyanSoft};
    --cui-green: ${CUI_CLAUDE_DARK.green};
    --cui-green-soft: ${CUI_CLAUDE_DARK.greenSoft};
    --cui-red: ${CUI_CLAUDE_DARK.red};
    --cui-red-soft: ${CUI_CLAUDE_DARK.redSoft};
    --cui-amber: ${CUI_CLAUDE_DARK.amber};
    --cui-amber-soft: ${CUI_CLAUDE_DARK.amberSoft};
    --cui-magenta: ${CUI_CLAUDE_DARK.magenta};
    --cui-magenta-soft: ${CUI_CLAUDE_DARK.magentaSoft};
    --cui-ed-shadow: 0 18px 48px -28px rgba(0, 0, 0, 0.72), 0 8px 18px -12px rgba(0, 0, 0, 0.45), 0 0 0 0.5px rgba(222, 220, 209, 0.16);
    --cui-ed-shadow-hover: 0 22px 56px -26px rgba(0, 0, 0, 0.80), 0 10px 22px -12px rgba(0, 0, 0, 0.52), 0 0 0 0.5px rgba(222, 220, 209, 0.28);

    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(245, 232, 214, 0.04);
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
    --dnb-primary-fg: #FAF1E8;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: rgba(245, 232, 214, 0.22);
    --dnb-radius-panel: var(--cui-radius);
    --dnb-radius-card: var(--cui-card-radius);
    --dnb-radius-pill: var(--cui-btn-radius);
    --dnb-font-display: var(--cui-font-title);
    letter-spacing: 0.004em;
    font-feature-settings: "kern" 1, "liga" 1;
    caret-color: var(--cui-accent);
    box-shadow: ${CUI_CLAUDE_DARK.shadow} !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] {
    --cui-rail: ${CUI_CLAUDE_LIGHT.rail};
    --cui-panel: ${CUI_CLAUDE_LIGHT.panel};
    --cui-card: ${CUI_CLAUDE_LIGHT.card};
    --cui-card-hover: ${CUI_CLAUDE_LIGHT.cardHover};
    --cui-well: ${CUI_CLAUDE_LIGHT.well};
    --cui-border: ${CUI_CLAUDE_LIGHT.border};
    --cui-border-strong: ${CUI_CLAUDE_LIGHT.borderStrong};
    --cui-text: ${CUI_CLAUDE_LIGHT.text};
    --cui-muted: ${CUI_CLAUDE_LIGHT.muted};
    --cui-faint: ${CUI_CLAUDE_LIGHT.faint};
    --cui-accent: ${CUI_CLAUDE_LIGHT.accent};
    --cui-accent-hi: ${CUI_CLAUDE_LIGHT.accentHi};
    --cui-accent-soft: ${CUI_CLAUDE_LIGHT.accentSoft};
    --cui-accent-border: ${CUI_CLAUDE_LIGHT.accentBorder};
    --cui-cyan: ${CUI_CLAUDE_LIGHT.cyan};
    --cui-cyan-soft: ${CUI_CLAUDE_LIGHT.cyanSoft};
    --cui-green: ${CUI_CLAUDE_LIGHT.green};
    --cui-green-soft: ${CUI_CLAUDE_LIGHT.greenSoft};
    --cui-red: ${CUI_CLAUDE_LIGHT.red};
    --cui-red-soft: ${CUI_CLAUDE_LIGHT.redSoft};
    --cui-amber: ${CUI_CLAUDE_LIGHT.amber};
    --cui-amber-soft: ${CUI_CLAUDE_LIGHT.amberSoft};
    --cui-magenta: ${CUI_CLAUDE_LIGHT.magenta};
    --cui-magenta-soft: ${CUI_CLAUDE_LIGHT.magentaSoft};
    --cui-ed-shadow: 0 18px 48px -28px rgba(72, 42, 26, 0.24), 0 8px 18px -14px rgba(72, 42, 26, 0.14), 0 0 0 0.5px rgba(128, 70, 44, 0.20);
    --cui-ed-shadow-hover: 0 22px 58px -30px rgba(72, 42, 26, 0.30), 0 10px 22px -15px rgba(72, 42, 26, 0.18), 0 0 0 0.5px rgba(128, 70, 44, 0.30);
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(128, 70, 44, 0.05);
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
    --dnb-primary-fg: #FAF1E8;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: #D9C3B1;
    --dnb-font-display: var(--cui-font-title);
    box-shadow: ${CUI_CLAUDE_LIGHT.shadow} !important;
  }
  [data-cui-theme="linen"] ::selection {
    background: rgba(217, 119, 87, 0.40);
    color: var(--cui-text);
  }

  /* Shell B: Editorial Book Page (Vertical stack, ZERO left icon rail) */
  .cui-ed-shell {
    flex-direction: column !important;
    background: var(--cui-panel);
  }
  .cui-ed-header {
    position: relative;
    flex-shrink: 0;
    background: var(--cui-panel);
    border-bottom: 0.5px solid var(--cui-border);
    padding: 0 14px;
    z-index: 6;
  }
  .cui-ed-header-top {
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-ed-title {
    font-family: var(--cui-font-title);
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.015em;
    color: var(--cui-text);
    white-space: nowrap;
  }
  .cui-ed-telemetry {
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    color: var(--cui-faint);
    padding: 0 4px;
    white-space: nowrap;
  }
  .cui-ed-icon-btn {
    width: 26px;
    height: 26px;
    padding: 0;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--cui-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    font-family: inherit;
    font-size: 13px;
    transition: background 140ms ease, color 140ms ease;
  }
  .cui-ed-icon-btn:hover {
    background: var(--cui-card-hover);
    color: var(--cui-text);
  }
  .cui-ed-icon-btn[data-active="1"] {
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }

  /* Top Horizontal Editorial Nav Tabs with 2.5px Terracotta Underline */
  .cui-ed-nav-tabs {
    height: 40px;
    display: flex;
    align-items: stretch;
    gap: 20px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .cui-ed-nav-tabs::-webkit-scrollbar {
    display: none;
  }
  .cui-ed-tab {
    position: relative;
    border: none;
    background: transparent;
    padding: 0 3px;
    color: var(--cui-muted);
    font-family: var(--cui-font-title);
    font-size: 14.5px;
    font-weight: 500;
    letter-spacing: 0.005em;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    white-space: nowrap;
    transition: color 160ms ease;
  }
  .cui-ed-tab:hover {
    color: var(--cui-text);
  }
  .cui-ed-tab[data-active="1"] {
    color: var(--cui-text);
    font-weight: 600;
  }
  .cui-ed-tab[data-active="1"]::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2.5px;
    border-radius: 2px 2px 0 0;
    background: var(--cui-accent);
  }
  .cui-ed-tab-cnt {
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    color: var(--cui-accent);
  }
  .cui-ed-tab-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--cui-green);
  }
  .cui-ed-tab-dot[data-tone="warn"] {
    background: var(--cui-red);
  }
  .cui-ed-shell .cui-stage {
    padding: 14px 18px 22px;
  }

  /* Jade / Warm-Stone Slider Segmented Control */
  .cui-ed-seg {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3px;
    padding: 3.5px;
    border-radius: 999px;
    background: var(--cui-well);
    border: 0.5px solid var(--cui-border);
  }
  .cui-ed-seg .cui-seg-btn {
    border-radius: 999px;
    height: 31px;
    font-family: var(--cui-font-title);
    font-size: 13px;
    font-weight: 500;
    color: var(--cui-muted);
  }
  .cui-ed-seg .cui-seg-btn[data-active="1"] {
    background: #30302E;
    border-color: rgba(222, 220, 209, 0.22);
    color: #FAF9F5;
    font-weight: 600;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.24);
  }
  html[data-ds-theme-source="light"] .cui-ed-seg .cui-seg-btn[data-active="1"] {
    background: #FAF1E8;
    border-color: rgba(128, 70, 44, 0.20);
    color: #211814;
    box-shadow: 0 2px 6px rgba(72, 42, 26, 0.10);
  }

  /* Editorial 5-Seed Disc Palette Grid */
  .cui-ed-picker-wrap {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .cui-ed-palette-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .cui-ed-palette-card {
    position: relative;
    padding: 14px 15px 15px;
    border-radius: 12px;
    border: 0.5px solid var(--cui-border);
    background: var(--cui-card);
    color: var(--cui-text);
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: border-color 160ms ease, background 160ms ease, box-shadow 160ms ease;
  }
  .cui-ed-palette-card:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-border-strong);
  }
  .cui-ed-palette-card[data-active="1"] {
    border-color: var(--cui-accent-border);
    background: color-mix(in srgb, var(--cui-accent) 7%, var(--cui-card));
    box-shadow: inset 0 -2px 0 var(--cui-accent);
  }
  .cui-ed-card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-bottom: 2px;
  }
  .cui-ed-disc-row {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
  .cui-ed-disc {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 0.5px solid rgba(128, 124, 114, 0.35);
    flex-shrink: 0;
  }
  .cui-ed-active-mark {
    font-family: var(--cui-font-title);
    font-size: 11px;
    font-weight: 600;
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--cui-accent-soft);
    border: 0.5px solid var(--cui-accent-border);
    color: var(--cui-accent-hi);
  }
  .cui-ed-card-name {
    font-family: var(--cui-font-title);
    font-size: 15px;
    font-weight: 600;
    color: var(--cui-text);
    line-height: 1.32;
  }
  .cui-ed-card-desc {
    font-family: var(--cui-font-title);
    font-size: 12px;
    line-height: 1.58;
    color: var(--cui-muted);
  }
  .cui-ed-card-nick {
    font-size: 10.5px;
    color: var(--cui-faint);
    margin-top: 2px;
  }
  .cui-ed-diy-strip {
    padding: 12px 2px 4px;
    border-top: 0.5px solid var(--cui-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .cui-ed-pill-btn {
    height: 26px;
    padding: 0 11px;
    border-radius: 999px;
    border: 0.5px solid var(--cui-border-strong);
    background: #30302E;
    color: var(--cui-text);
    font-family: inherit;
    font-size: 11px;
    cursor: pointer;
  }
  html[data-ds-theme-source="light"] .cui-ed-pill-btn {
    background: #EBD9CA;
  }

  /* Editorial Borderless Hairline Stream & Terracotta Quote Drawer */
  .cui-ed-profile-quote {
    margin-bottom: 12px;
    padding: 4px 0 10px 12px;
    border-left: 2px solid var(--cui-accent);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cui-ed-profile-title {
    font-family: var(--cui-font-title);
    font-size: 13.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-ed-profile-text {
    font-family: var(--cui-font-title);
    font-size: 12.25px;
    line-height: 1.62;
    color: var(--cui-muted);
  }
  .cui-ed-stream {
    display: flex;
    flex-direction: column;
  }
  .cui-ed-entry {
    padding: 10px 4px;
    border-bottom: 0.5px solid var(--cui-border);
    transition: background 140ms ease;
  }
  .cui-ed-entry:hover {
    background: color-mix(in srgb, var(--cui-accent) 4%, transparent);
    border-radius: 6px;
  }
  .cui-ed-entry:first-child {
    border-top: 0.5px solid var(--cui-border);
  }
  .cui-ed-entry-head {
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .cui-ed-entry-kicker {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .cui-ed-kicker-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--cui-accent);
  }
  .cui-ed-kicker-dot[data-cat="rule"] { background: var(--cui-red); }
  .cui-ed-kicker-dot[data-cat="lesson"] { background: var(--cui-amber); }
  .cui-ed-kicker-dot[data-cat="decision"],
  .cui-ed-kicker-dot[data-cat="wiki"] { background: var(--cui-accent); }
  .cui-ed-kicker-dot[data-cat="bond"],
  .cui-ed-kicker-dot[data-cat="global"] { background: var(--cui-magenta); }
  .cui-ed-kicker-label {
    font-size: 10.5px;
    color: var(--cui-faint);
    font-weight: 500;
  }
  .cui-ed-pin-badge {
    font-size: 10px;
    color: var(--cui-accent);
    font-weight: 600;
  }
  .cui-ed-entry-title {
    font-family: var(--cui-font-title);
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.48;
    color: var(--cui-text);
  }
  .cui-ed-entry-preview {
    font-family: var(--cui-font-title);
    font-size: 12.25px;
    line-height: 1.55;
    color: var(--cui-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-ed-quote-drawer {
    margin: 8px 0 3px 4px;
    padding: 8px 0 6px 13px;
    border-left: 2.5px solid var(--cui-accent);
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .cui-ed-quote-body {
    font-family: var(--cui-font-title);
    font-size: 13px;
    line-height: 1.78;
    color: var(--cui-text);
    white-space: pre-wrap;
    word-break: break-word;
  }
  .cui-ed-quote-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-ed-link-group {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .cui-ed-link-btn {
    border: none;
    background: transparent;
    padding: 2px 0;
    font-family: var(--cui-font-sans);
    font-size: 11.5px;
    color: var(--cui-muted);
    cursor: pointer;
    text-decoration: none;
  }
  .cui-ed-link-btn:hover {
    color: var(--cui-accent-hi);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .cui-ed-link-btn[data-active="1"] {
    color: var(--cui-accent);
    font-weight: 600;
  }
  .cui-ed-link-btn[data-tone="danger"]:hover {
    color: var(--cui-red);
  }
  .cui-ed-stamp {
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    color: var(--cui-faint);
  }

  /* Editorial Floating Warm Paper Composer (typora_claude 3-tier soft paper shadow + circle button) */
  .cui-ed-composer-wrap {
    flex-shrink: 0;
    padding: 8px 14px 12px;
    background: var(--cui-panel);
  }
  .cui-ed-composer-card {
    height: 40px;
    padding: 0 7px 0 12px;
    border-radius: 16px;
    background: var(--cui-card);
    border: 0.5px solid var(--cui-border);
    box-shadow: var(--cui-ed-shadow);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    transition: box-shadow 160ms ease, border-color 160ms ease;
  }
  .cui-ed-composer-card:hover {
    box-shadow: var(--cui-ed-shadow-hover);
    border-color: var(--cui-border-strong);
  }
  .cui-ed-composer-prompt {
    flex: 1 1 auto;
    min-width: 0;
    border: none;
    background: transparent;
    padding: 0;
    color: var(--cui-faint);
    font-family: var(--cui-font-title);
    font-size: 13px;
    display: flex;
    align-items: center;
    gap: 8px;
    text-align: left;
    cursor: text;
  }
  .cui-ed-composer-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .cui-ed-send-circle {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: none;
    background: var(--cui-accent);
    color: #FAF9F5;
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background 140ms ease, transform 140ms ease;
  }
  .cui-ed-send-circle:hover {
    background: var(--cui-accent-hi);
  }
  .cui-ed-composer-shell .dnb-composer {
    margin: 6px 14px 12px !important;
    border-radius: 16px !important;
    border: 0.5px solid var(--cui-border-strong) !important;
    background: var(--cui-card) !important;
    box-shadow: var(--cui-ed-shadow) !important;
  }

  /* Warm-Tone Overrides across Shared Controls in Warm Paper */
  [data-cui-theme="linen"] .cui-chip {
    border-radius: 999px;
    height: 24px;
    padding: 0 10px;
    background: transparent;
  }
  [data-cui-theme="linen"] .cui-chip[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
    color: var(--cui-accent-hi);
  }
  [data-cui-theme="linen"] .cui-well-input,
  [data-cui-theme="linen"] .cui-well-select,
  [data-cui-theme="linen"] .cui-well-textarea {
    border-radius: 12px;
    box-shadow: none;
  }
  [data-cui-theme="linen"] .cui-btn[data-tone="primary"],
  [data-cui-theme="linen"] .dnb-primary-btn {
    background: var(--cui-accent) !important;
    border-color: var(--cui-accent) !important;
    color: #FAF9F5 !important;
    border-radius: 999px !important;
    box-shadow: none !important;
  }
  [data-cui-theme="linen"] .cui-btn[data-tone="cyan"],
  [data-cui-theme="linen"] .cui-btn[data-tone="accent"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
    color: var(--cui-accent-hi);
  }
  [data-cui-theme="linen"] .cui-sq-btn[data-active="1"],
  [data-cui-theme="linen"] .cui-telemetry {
    color: var(--cui-accent-hi);
    border-color: var(--cui-accent-border);
  }
  [data-cui-theme="linen"] .cui-banner {
    margin: 8px 14px 0;
    border-radius: 12px;
    background: var(--cui-card);
    border-color: var(--cui-border);
    box-shadow: none;
    font-family: var(--cui-font-title);
    font-size: 12.25px;
    line-height: 1.55;
  }
  [data-cui-theme="linen"] .dnb-seg {
    background: var(--cui-well) !important;
    border: 0.5px solid var(--cui-border) !important;
    border-radius: 999px !important;
  }
  [data-cui-theme="linen"] .dnb-seg-btn[data-active="1"] {
    background: var(--cui-card) !important;
    color: var(--cui-accent-hi) !important;
    border-color: var(--cui-accent-border) !important;
    box-shadow: none !important;
  }
  [data-cui-theme="linen"] .dnb-acc-badge[data-tone="accent"],
  [data-cui-theme="linen"] .dnb-mini-btn[data-tone="accent"] {
    background: var(--cui-accent-soft) !important;
    border-color: var(--cui-accent-border) !important;
    color: var(--cui-accent-hi) !important;
  }
  [data-cui-theme="linen"] .dnb-switch[data-on="1"] {
    background: var(--cui-accent) !important;
  }
  [data-cui-theme="linen"] .dnb-skin-card,
  [data-cui-theme="linen"] .dnb-diy-preview,
  [data-cui-theme="linen"] .dnb-theme-diy-embedded {
    border-radius: 12px !important;
    box-shadow: none !important;
  }
  [data-cui-theme="linen"] .dnb-skin-card[data-active="1"] {
    border-color: var(--cui-accent-border) !important;
    box-shadow: 0 0 0 1px var(--cui-accent-border) !important;
  }
  [data-cui-theme="linen"] .dnb-pill,
  [data-cui-theme="linen"] .dnb-mini-btn {
    border-radius: 999px !important;
    border-color: var(--cui-border) !important;
  }

  /* ============================================================================
   * PRESET 3: 晨雾琉璃 ('glass', MichengAI/dsh-codex-ui source)
   * 独立架构：云母三岛悬浮布局 (左岛 + 独立悬浮顶栏岛 + 主内容岛) + 立方体选卡 + Shiki 代码预览 + 终端舱详情 + 24px 胶囊
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] {
    --cui-font-sans: ${CUI_CODEX_THEME.fontSans};
    --cui-font-title: ${CUI_CODEX_THEME.fontTitle};
    --cui-font-mono: ${CUI_CODEX_THEME.fontMono};
    --cui-radius: ${CUI_CODEX_THEME.radius};
    --cui-card-radius: ${CUI_CODEX_THEME.cardRadius};
    --cui-btn-radius: ${CUI_CODEX_THEME.btnRadius};

    --cui-rail: ${CUI_CODEX_DARK.rail};
    --cui-panel: ${CUI_CODEX_DARK.panel};
    --cui-card: ${CUI_CODEX_DARK.card};
    --cui-card-hover: ${CUI_CODEX_DARK.cardHover};
    --cui-well: ${CUI_CODEX_DARK.well};
    --cui-well-shadow: ${CUI_CODEX_DARK.wellShadow};
    --cui-bevel: ${CUI_CODEX_DARK.bevel};
    --cui-border: ${CUI_CODEX_DARK.border};
    --cui-border-strong: ${CUI_CODEX_DARK.borderStrong};
    --cui-text: ${CUI_CODEX_DARK.text};
    --cui-muted: ${CUI_CODEX_DARK.muted};
    --cui-faint: ${CUI_CODEX_DARK.faint};
    --cui-accent: ${CUI_CODEX_DARK.accent};
    --cui-accent-hi: ${CUI_CODEX_DARK.accentHi};
    --cui-accent-soft: ${CUI_CODEX_DARK.accentSoft};
    --cui-accent-border: ${CUI_CODEX_DARK.accentBorder};
    --cui-cyan: ${CUI_CODEX_DARK.cyan};
    --cui-cyan-soft: ${CUI_CODEX_DARK.cyanSoft};
    --cui-green: ${CUI_CODEX_DARK.green};
    --cui-green-soft: ${CUI_CODEX_DARK.greenSoft};
    --cui-red: ${CUI_CODEX_DARK.red};
    --cui-red-soft: ${CUI_CODEX_DARK.redSoft};
    --cui-amber: ${CUI_CODEX_DARK.amber};
    --cui-amber-soft: ${CUI_CODEX_DARK.amberSoft};
    --cui-magenta: ${CUI_CODEX_DARK.magenta};
    --cui-magenta-soft: ${CUI_CODEX_DARK.magentaSoft};

    --cui-mica-card: rgb(16 22 40 / min(.74, calc(var(--dsh-skin-bubble-alpha, .52) * .64)));
    --cui-mica-card-raised: rgb(16 22 40 / min(.80, calc(var(--dsh-skin-bubble-alpha, .52) * .78)));
    --cui-mica-rim: rgba(160, 180, 230, 0.20);
    --cui-mica-rim-soft: rgba(160, 180, 230, 0.13);
    --cui-mica-edge: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    --cui-mica-drop: 0 8px 24px rgba(2, 6, 14, 0.34);
    --cui-mica-hover: rgba(160, 180, 230, 0.08);
    --cui-mica-active: rgba(160, 180, 230, 0.15);

    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(255, 255, 255, 0.03);
    --dnb-card: var(--cui-mica-card-raised);
    --dnb-card-hover: var(--cui-card-hover);
    --dnb-fill: var(--cui-well);
    --dnb-elevated: var(--cui-card);
    --dnb-popover: #141a2b;
    --dnb-border: var(--cui-border-strong);
    --dnb-border-strong: rgba(160, 180, 230, 0.20);
    --dnb-text: var(--cui-text);
    --dnb-text-2: var(--cui-muted);
    --dnb-text-3: var(--cui-faint);
    --dnb-accent: var(--cui-accent);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-primary-bg: #FAFAFA;
    --dnb-primary-bg-hover: #E4E4E7;
    --dnb-primary-fg: #09090B;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-switch-on: var(--cui-green);
    --dnb-switch-off: rgba(255, 255, 255, 0.16);
    --dnb-radius-panel: var(--cui-radius);
    --dnb-radius-card: var(--cui-card-radius);
    --dnb-radius-pill: var(--cui-btn-radius);
    letter-spacing: -0.006em;
    background: rgb(16 22 40 / min(.70, calc(var(--dsh-skin-bubble-alpha, .52) * .54))) !important;
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 14px)) saturate(1.32) !important;
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 14px)) saturate(1.32) !important;
    box-shadow: ${CUI_CODEX_DARK.shadow} !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"].dnb-main {
    background: transparent !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] {
    --cui-rail: ${CUI_CODEX_LIGHT.rail};
    --cui-panel: ${CUI_CODEX_LIGHT.panel};
    --cui-card: ${CUI_CODEX_LIGHT.card};
    --cui-card-hover: ${CUI_CODEX_LIGHT.cardHover};
    --cui-well: ${CUI_CODEX_LIGHT.well};
    --cui-well-shadow: ${CUI_CODEX_LIGHT.wellShadow};
    --cui-bevel: ${CUI_CODEX_LIGHT.bevel};
    --cui-border: ${CUI_CODEX_LIGHT.border};
    --cui-border-strong: ${CUI_CODEX_LIGHT.borderStrong};
    --cui-text: ${CUI_CODEX_LIGHT.text};
    --cui-muted: ${CUI_CODEX_LIGHT.muted};
    --cui-faint: ${CUI_CODEX_LIGHT.faint};
    --cui-accent: ${CUI_CODEX_LIGHT.accent};
    --cui-accent-hi: ${CUI_CODEX_LIGHT.accentHi};
    --cui-accent-soft: ${CUI_CODEX_LIGHT.accentSoft};
    --cui-accent-border: ${CUI_CODEX_LIGHT.accentBorder};
    --cui-cyan: ${CUI_CODEX_LIGHT.cyan};
    --cui-cyan-soft: ${CUI_CODEX_LIGHT.cyanSoft};
    --cui-green: ${CUI_CODEX_LIGHT.green};
    --cui-green-soft: ${CUI_CODEX_LIGHT.greenSoft};
    --cui-red: ${CUI_CODEX_LIGHT.red};
    --cui-red-soft: ${CUI_CODEX_LIGHT.redSoft};
    --cui-amber: ${CUI_CODEX_LIGHT.amber};
    --cui-amber-soft: ${CUI_CODEX_LIGHT.amberSoft};
    --cui-magenta: ${CUI_CODEX_LIGHT.magenta};
    --cui-magenta-soft: ${CUI_CODEX_LIGHT.magentaSoft};

    --cui-mica-card: rgb(232 243 238 / min(.82, calc(var(--dsh-skin-bubble-alpha, .58) * .90)));
    --cui-mica-card-raised: rgb(238 247 242 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02)));
    --cui-mica-rim: rgba(18, 76, 52, 0.18);
    --cui-mica-rim-soft: rgba(18, 76, 52, 0.12);
    --cui-mica-edge: inset 0 1px 0 rgba(240, 248, 244, 0.78);
    --cui-mica-drop: 0 8px 26px rgba(16, 48, 34, 0.08);
    --cui-mica-hover: rgba(16, 102, 68, 0.07);
    --cui-mica-active: rgba(16, 102, 68, 0.13);

    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-mica-card-raised);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(18, 76, 52, 0.045);
    --dnb-card: var(--cui-mica-card-raised);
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
    --dnb-primary-bg: #142820;
    --dnb-primary-bg-hover: #1E3A2F;
    --dnb-primary-fg: #EEF8F2;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: #B8D6C6;
    background: rgb(228 240 234 / min(.78, calc(var(--dsh-skin-bubble-alpha, .58) * .78))) !important;
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 14px)) saturate(1.28) !important;
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 14px)) saturate(1.28) !important;
    box-shadow: ${CUI_CODEX_LIGHT.shadow} !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"].dnb-main {
    background: transparent !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }

  /* Shell C: Mica Three Floating Islands synced with DSH skin center blur/alpha */
  .cui-cdx-shell {
    background: transparent;
    padding: 8px 8px 0 8px;
    gap: 8px;
  }
  .cui-cdx-shell .cui-rail {
    width: 46px;
    padding: 8px 0;
    gap: 4px;
    border-radius: 14px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card);
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.3);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.3);
    box-shadow: var(--cui-mica-edge), var(--cui-mica-drop);
  }
  .cui-cdx-shell .cui-rail-btn {
    width: 34px;
    height: 34px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--cui-muted);
    box-shadow: none;
    transition: background 150ms ease, color 150ms ease;
  }
  .cui-cdx-shell .cui-rail-btn:hover {
    background: var(--cui-mica-hover);
    border: none;
    color: var(--cui-text);
  }
  .cui-cdx-shell .cui-rail-btn[data-active="1"] {
    background: rgba(255, 255, 255, 0.12);
    border: none;
    color: #FAFAFA;
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .cui-cdx-shell .cui-rail-btn[data-active="1"] {
    background: rgba(16, 102, 68, 0.14);
    border: none;
    color: #10241C;
    box-shadow: none;
  }
  .cui-cdx-shell .cui-rail-btn[data-active="1"] .cui-rail-cnt {
    background: rgba(255, 255, 255, 0.14);
    border-color: rgba(255, 255, 255, 0.18);
    color: #FAFAFA;
  }
  html[data-ds-theme-source="light"] .cui-cdx-shell .cui-rail-btn[data-active="1"] .cui-rail-cnt {
    background: rgba(16, 102, 68, 0.14);
    border-color: rgba(16, 102, 68, 0.22);
    color: #10241C;
  }

  .cui-cdx-col {
    flex: 1 1 auto;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-cdx-float-bar {
    height: 44px;
    padding: 0 12px 0 14px;
    border-radius: 12px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card-raised);
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.3);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.3);
    box-shadow: var(--cui-mica-edge), 0 4px 14px rgba(0, 0, 0, 0.16);
  }
  html[data-ds-theme-source="light"] .cui-cdx-float-bar {
    box-shadow: var(--cui-mica-edge), 0 2px 10px rgba(0, 0, 0, 0.05);
  }
  .cui-cdx-float-stage {
    border-radius: 12px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card-raised);
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.3);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.3);
    box-shadow: var(--cui-mica-edge), var(--cui-mica-drop);
  }
  [data-cui-theme="glass"] .cui-stage {
    padding: 12px 14px 16px;
  }
  [data-cui-theme="glass"] .cui-stage::-webkit-scrollbar-thumb {
    background: #27272A;
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .cui-stage::-webkit-scrollbar-thumb {
    background: rgba(18, 76, 52, 0.28);
  }
  [data-cui-theme="glass"] .cui-topbar-title {
    font-size: 14.5px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }
  [data-cui-theme="glass"] .cui-topbar-sub {
    font-family: var(--cui-font-mono);
    font-size: 11px;
  }
  [data-cui-theme="glass"] .cui-sq-btn {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    border: 1px solid transparent;
    background: transparent;
    box-shadow: none;
    color: var(--cui-muted);
  }
  [data-cui-theme="glass"] .cui-sq-btn:hover {
    background: var(--cui-mica-hover);
    color: var(--cui-text);
  }
  [data-cui-theme="glass"] .cui-sq-btn[data-active="1"] {
    background: var(--cui-mica-active);
    color: var(--cui-text);
  }
  [data-cui-theme="glass"] .cui-telemetry {
    height: 24px;
    padding: 0 8px;
    border-radius: 8px;
    background: var(--cui-mica-hover);
    border: 1px solid var(--cui-border-strong);
    box-shadow: none;
    color: var(--cui-muted);
    font-family: var(--cui-font-mono);
    font-size: 11px;
  }

  /* Codex SegmentedControl */
  .cui-cdx-seg {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3px;
    padding: 3px;
    border-radius: 10px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border-strong);
  }
  html[data-ds-theme-source="light"] .cui-cdx-seg {
    background: #D9ECE2;
  }
  .cui-cdx-seg .cui-seg-btn {
    border-radius: 7px;
    font-weight: 500;
  }
  .cui-cdx-seg .cui-seg-btn[data-active="1"] {
    background: #27272A;
    border-color: rgba(255, 255, 255, 0.08);
    color: #FAFAFA;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.30);
  }
  html[data-ds-theme-source="light"] .cui-cdx-seg .cui-seg-btn[data-active="1"] {
    background: #EEF8F2;
    border-color: rgba(18, 76, 52, 0.14);
    color: #10241C;
    box-shadow: 0 1px 3px rgba(16, 48, 34, 0.08);
  }

  /* Codex Section Card, 2-Column Theme Cubes & Syntax Preview (ThemeSettingsCard.tsx) */
  .cui-cdx-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px 15px;
    border-radius: 12px;
    background: var(--cui-card);
    border: 1px solid var(--cui-border-strong);
    box-shadow: var(--cui-bevel);
  }
  html[data-ds-theme-source="light"] .cui-cdx-section {
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), inset 0 1px 0 rgba(255, 255, 255, 0.65);
  }
  .cui-cdx-profile {
    margin-bottom: 8px;
    padding: 10px 12px;
    gap: 5px;
  }
  .cui-cdx-section-head {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .cui-cdx-section-title {
    margin: 0;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-cdx-section-desc {
    margin: 0;
    font-size: 11.5px;
    color: var(--cui-faint);
    line-height: 1.45;
  }
  .cui-cdx-cube-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .cui-cdx-cube {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    padding: 12px 13px;
    border-radius: 10px;
    border: 1px solid var(--cui-border-strong);
    background: rgba(255, 255, 255, 0.02);
    color: var(--cui-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  html[data-ds-theme-source="light"] .cui-cdx-cube {
    background: #EEF8F2;
    border-color: rgba(18, 76, 52, 0.14);
  }
  .cui-cdx-cube:hover:not([data-active="1"]) {
    background: var(--cui-mica-hover);
    border-color: var(--cui-mica-rim);
  }
  .cui-cdx-cube[data-active="1"] {
    background: color-mix(in srgb, var(--cube-accent) 14%, var(--cui-card)) !important;
    border-color: var(--cube-accent) !important;
    box-shadow: 0 0 0 1px var(--cube-accent), 0 2px 10px color-mix(in srgb, var(--cube-accent) 25%, transparent) !important;
  }
  .cui-cdx-cube-head {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
  }
  .cui-cdx-swatch {
    flex: none;
    width: 13px;
    height: 13px;
    border-radius: 3.5px;
    background-color: var(--cube-accent);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35), 0 0 8px color-mix(in srgb, var(--cube-accent) 50%, transparent);
  }
  .cui-cdx-cube-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-cdx-cube-active {
    margin-left: auto;
    font-size: 10px;
    font-family: var(--cui-font-mono);
    color: var(--cui-green);
  }
  .cui-cdx-cube-sub {
    font-size: 11.5px;
    line-height: 1.48;
    color: var(--cui-muted);
  }
  .cui-cdx-cube-nick {
    font-size: 10px;
    color: var(--cui-faint);
  }

  .cui-cdx-code-preview {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .cui-cdx-code-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .cui-cdx-code-label {
    font-size: 11px;
    font-weight: 500;
    color: var(--cui-muted);
  }
  .cui-cdx-code-lang {
    font-size: 10.5px;
    color: var(--cui-faint);
    font-family: var(--cui-font-mono);
  }
  .cui-cdx-code-sample {
    margin: 0;
    padding: 10px 12px;
    border-radius: 8px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-well);
    font-family: var(--cui-font-mono);
    font-size: 11.25px;
    line-height: 1.65;
    color: var(--cui-text);
    white-space: pre;
    overflow-x: auto;
  }
  .cui-tok-comment { color: var(--cui-faint); font-style: italic; }
  .cui-tok-keyword { color: var(--cui-accent); }
  .cui-tok-function { color: var(--cui-amber); }
  .cui-tok-parameter { color: var(--cui-text); }
  .cui-tok-string { color: var(--cui-green); }
  .cui-tok-punct { color: var(--cui-muted); }

  /* Codex List Cards + Terminal Header Inspector Pane */
  .cui-cdx-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-cdx-card {
    border-radius: 10px;
    background: rgb(16 22 42 / min(.78, calc(var(--dsh-skin-bubble-alpha, .52) * .82)));
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.25);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.25);
    border: 1px solid var(--cui-mica-rim-soft);
    box-shadow: var(--cui-bevel);
    overflow: hidden;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-cdx-card:hover {
    border-color: var(--cui-mica-rim);
  }
  html[data-ds-theme-source="light"] .cui-cdx-card {
    background: rgb(236 246 241 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02)));
    border-color: rgba(18, 76, 52, 0.16);
    box-shadow: 0 1px 3px rgba(16, 48, 34, 0.06);
  }
  .cui-cdx-card[data-expanded="1"] {
    border-color: var(--cui-accent-border);
  }
  .cui-cdx-card-head {
    padding: 12px 14px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .cui-cdx-card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-cdx-card-title {
    font-size: 13px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--cui-text);
    line-height: 1.44;
  }
  .cui-cdx-card-preview {
    font-size: 11.75px;
    color: var(--cui-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-cdx-pane {
    margin: 0;
    border-radius: 0;
    border: none;
    border-top: 1px solid var(--cui-mica-rim-soft);
    background: color-mix(in srgb, var(--cui-well) 60%, transparent);
    overflow: hidden;
  }
  .cui-cdx-pane-head {
    padding: 7px 14px;
    border-bottom: 1px solid var(--cui-mica-rim-soft);
    background: rgba(255, 255, 255, 0.025);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  html[data-ds-theme-source="light"] .cui-cdx-pane-head {
    background: rgba(18, 76, 52, 0.03);
  }
  .cui-cdx-pane-label {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    font-weight: 600;
    color: var(--cui-muted);
    letter-spacing: 0.04em;
  }
  .cui-cdx-pane-meta {
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10.5px;
    color: var(--cui-faint);
  }
  .cui-cdx-pane-body {
    padding: 11px 14px;
  }
  .cui-cdx-pane-foot {
    padding: 8px 14px;
    border-top: 1px solid var(--cui-mica-rim-soft);
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  /* Codex Bottom Floating 24px Mica Capsule Composer */
  .cui-cdx-composer-dock {
    flex-shrink: 0;
    padding: 8px;
    background: transparent;
  }
  .cui-cdx-composer-pill {
    height: 40px;
    padding: 0 6px 0 14px;
    border-radius: 24px;
    border: 1px solid var(--cui-mica-rim);
    background: var(--cui-mica-card-raised);
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.3);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.3);
    box-shadow: var(--cui-mica-edge), 0 4px 14px rgba(0, 0, 0, 0.22);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  html[data-ds-theme-source="light"] .cui-cdx-composer-pill {
    background: rgb(236 246 241 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * 1.02)));
    border-color: rgba(18, 76, 52, 0.16);
    box-shadow: inset 0 1px 0 rgba(244, 252, 247, 0.80), 0 2px 12px rgba(16, 48, 34, 0.08);
  }
  .cui-cdx-composer-prompt {
    flex: 1 1 auto;
    min-width: 0;
    border: none;
    background: transparent;
    padding: 0;
    color: var(--cui-faint);
    font: inherit;
    font-size: 12.5px;
    display: flex;
    align-items: center;
    gap: 8px;
    text-align: left;
    cursor: text;
  }
  .cui-cdx-send-circle {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: none;
    background: #FAFAFA;
    color: #09090B;
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  html[data-ds-theme-source="light"] .cui-cdx-send-circle {
    background: #142820;
    color: #EEF8F2;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-composer {
    margin: 8px !important;
    border-radius: 16px !important;
    border: 1px solid var(--cui-mica-rim) !important;
    background: var(--cui-mica-card-raised) !important;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    box-shadow: var(--cui-mica-edge), var(--cui-mica-drop) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-composer {
    background: rgba(238, 248, 242, 0.94) !important;
    border-color: rgba(18, 76, 52, 0.16) !important;
    box-shadow: inset 0 1px 0 rgba(244, 252, 247, 0.80), 0 4px 16px rgba(16, 48, 34, 0.08) !important;
  }

  /* Shared Control Parity for Frosted Mist */
  [data-cui-theme="glass"] .cui-cat-tag {
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    padding: 1px 6px;
    border-radius: 6px;
    background: var(--cui-mica-hover);
    border: 1px solid var(--cui-border-strong);
  }
  [data-cui-theme="glass"] .cui-chip {
    height: 24px;
    border-radius: 8px;
    background: transparent;
    border: 1px solid var(--cui-border-strong);
    box-shadow: none;
  }
  [data-cui-theme="glass"] .cui-chip[data-active="1"] {
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.22);
    color: #FAFAFA;
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .cui-chip[data-active="1"] {
    background: #142820;
    border-color: #142820;
    color: #EEF8F2;
  }
  [data-cui-theme="glass"] .cui-btn {
    height: 26px;
    padding: 0 10px;
    border-radius: 8px;
    background: var(--cui-card);
    border: 1px solid var(--cui-border-strong);
    box-shadow: none;
  }
  [data-cui-theme="glass"] .cui-btn[data-tone="primary"],
  [data-cui-theme="glass"] .dnb-primary-btn {
    background: #FAFAFA !important;
    border-color: #FAFAFA !important;
    color: #09090B !important;
    font-weight: 600 !important;
    box-shadow: none !important;
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .cui-btn[data-tone="primary"] {
    background: #142820 !important;
    border-color: #142820 !important;
    color: #EEF8F2 !important;
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .dnb-primary-btn {
    background: #142820 !important;
    border-color: #142820 !important;
    color: #EEF8F2 !important;
  }
  [data-cui-theme="glass"] .cui-well-input,
  [data-cui-theme="glass"] .cui-well-select,
  [data-cui-theme="glass"] .cui-well-textarea {
    border-radius: 8px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-well);
    box-shadow: none;
  }
  [data-cui-theme="glass"] .cui-popover {
    border-radius: 14px;
    backdrop-filter: blur(24px) saturate(140%);
    -webkit-backdrop-filter: blur(24px) saturate(140%);
    background: rgba(24, 24, 27, 0.92);
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.48);
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .cui-popover {
    background: rgba(238, 248, 242, 0.96);
    border: 1px solid rgba(18, 76, 52, 0.16);
    box-shadow: 0 10px 28px rgba(16, 48, 34, 0.14);
  }

  /* ============================================================================
   * PRESET 4: 星夜幻想 ('prism', RMvdesi/obsidian-prism v3.5)
   * 独立架构：2.2% 胶片微粒 + 52px 禅意晶石轨 (glide 滑块) + Zero-Gap 零缝蚀刻矩阵/便当盒 + 四色折光输入坞 + 24px 光学底栏
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] {
    --cui-font-sans: ${CUI_PRISM_THEME.fontSans};
    --cui-font-title: ${CUI_PRISM_THEME.fontTitle};
    --cui-font-mono: ${CUI_PRISM_THEME.fontMono};
    --cui-radius: ${CUI_PRISM_THEME.radius};
    --cui-card-radius: ${CUI_PRISM_THEME.cardRadius};
    --cui-btn-radius: ${CUI_PRISM_THEME.btnRadius};
    --cui-prism-grad: linear-gradient(135deg, #4C8DF6 0%, #9B72CB 38%, #D96570 72%, #F2B84B 100%);

    --cui-rail: ${CUI_PRISM_DARK.rail};
    --cui-panel: ${CUI_PRISM_DARK.panel};
    --cui-card: ${CUI_PRISM_DARK.card};
    --cui-card-hover: ${CUI_PRISM_DARK.cardHover};
    --cui-well: ${CUI_PRISM_DARK.well};
    --cui-well-shadow: ${CUI_PRISM_DARK.wellShadow};
    --cui-bevel: ${CUI_PRISM_DARK.bevel};
    --cui-border: ${CUI_PRISM_DARK.border};
    --cui-border-strong: ${CUI_PRISM_DARK.borderStrong};
    --cui-text: ${CUI_PRISM_DARK.text};
    --cui-muted: ${CUI_PRISM_DARK.muted};
    --cui-faint: ${CUI_PRISM_DARK.faint};
    --cui-accent: ${CUI_PRISM_DARK.accent};
    --cui-accent-hi: ${CUI_PRISM_DARK.accentHi};
    --cui-accent-soft: ${CUI_PRISM_DARK.accentSoft};
    --cui-accent-border: ${CUI_PRISM_DARK.accentBorder};
    --cui-cyan: ${CUI_PRISM_DARK.cyan};
    --cui-cyan-soft: ${CUI_PRISM_DARK.cyanSoft};
    --cui-green: ${CUI_PRISM_DARK.green};
    --cui-green-soft: ${CUI_PRISM_DARK.greenSoft};
    --cui-red: ${CUI_PRISM_DARK.red};
    --cui-red-soft: ${CUI_PRISM_DARK.redSoft};
    --cui-amber: ${CUI_PRISM_DARK.amber};
    --cui-amber-soft: ${CUI_PRISM_DARK.amberSoft};
    --cui-magenta: ${CUI_PRISM_DARK.magenta};
    --cui-magenta-soft: ${CUI_PRISM_DARK.magentaSoft};
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(155, 114, 203, 0.05);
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
    --dnb-primary-fg: #F4F0FC;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: rgba(155, 114, 203, 0.24);
    --dnb-radius-panel: var(--cui-radius);
    --dnb-radius-card: var(--cui-card-radius);
    --dnb-radius-pill: var(--cui-btn-radius);
    letter-spacing: 0.002em;
    box-shadow: ${CUI_PRISM_DARK.shadow} !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] {
    --cui-rail: ${CUI_PRISM_LIGHT.rail};
    --cui-panel: ${CUI_PRISM_LIGHT.panel};
    --cui-card: ${CUI_PRISM_LIGHT.card};
    --cui-card-hover: ${CUI_PRISM_LIGHT.cardHover};
    --cui-well: ${CUI_PRISM_LIGHT.well};
    --cui-well-shadow: ${CUI_PRISM_LIGHT.wellShadow};
    --cui-bevel: ${CUI_PRISM_LIGHT.bevel};
    --cui-border: ${CUI_PRISM_LIGHT.border};
    --cui-border-strong: ${CUI_PRISM_LIGHT.borderStrong};
    --cui-text: ${CUI_PRISM_LIGHT.text};
    --cui-muted: ${CUI_PRISM_LIGHT.muted};
    --cui-faint: ${CUI_PRISM_LIGHT.faint};
    --cui-accent: ${CUI_PRISM_LIGHT.accent};
    --cui-accent-hi: ${CUI_PRISM_LIGHT.accentHi};
    --cui-accent-soft: ${CUI_PRISM_LIGHT.accentSoft};
    --cui-accent-border: ${CUI_PRISM_LIGHT.accentBorder};
    --cui-cyan: ${CUI_PRISM_LIGHT.cyan};
    --cui-cyan-soft: ${CUI_PRISM_LIGHT.cyanSoft};
    --cui-green: ${CUI_PRISM_LIGHT.green};
    --cui-green-soft: ${CUI_PRISM_LIGHT.greenSoft};
    --cui-red: ${CUI_PRISM_LIGHT.red};
    --cui-red-soft: ${CUI_PRISM_LIGHT.redSoft};
    --cui-amber: ${CUI_PRISM_LIGHT.amber};
    --cui-amber-soft: ${CUI_PRISM_LIGHT.amberSoft};
    --cui-magenta: ${CUI_PRISM_LIGHT.magenta};
    --cui-magenta-soft: ${CUI_PRISM_LIGHT.magentaSoft};
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(107, 76, 199, 0.055);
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
    --dnb-primary-fg: #F4F0FC;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: #CFC3E8;
    background: radial-gradient(56% 44% at 14% 8%, rgba(107, 76, 199, 0.08), transparent 68%), radial-gradient(46% 38% at 88% 88%, rgba(75, 121, 214, 0.07), transparent 62%), var(--cui-panel) !important;
    box-shadow: ${CUI_PRISM_LIGHT.shadow} !important;
  }

  /* Shell D: Optical Instrument Three-Zone Frame with Film Grain */
  .cui-prm-shell {
    position: relative;
    flex-direction: column !important;
    background: var(--cui-panel);
  }
  .cui-prm-shell::after {
    content: "";
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 25;
    opacity: 0.022;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
  }
  .cui-prm-workspace {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: row;
    overflow: hidden;
  }
  .cui-prm-rail {
    width: 52px;
    padding: 10px 0;
    gap: 4px;
    background: var(--cui-rail);
    border-right: 1px solid var(--cui-border);
  }
  .cui-prm-rail-btn {
    width: 34px;
    height: 34px;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--cui-muted);
  }
  .cui-prm-rail-btn > svg,
  .cui-prm-rail-btn > .cui-rail-cnt,
  .cui-prm-rail-btn > .cui-rail-dot {
    position: relative;
    z-index: 1;
  }
  .cui-prm-rail-btn:hover {
    background: rgba(255, 255, 255, 0.055);
    border: none;
    color: var(--cui-text);
  }
  html[data-ds-theme-source="light"] .cui-prm-rail-btn:hover {
    background: rgba(28, 30, 40, 0.055);
  }
  .cui-prm-rail-btn[data-active="1"] {
    background: transparent;
    border: none;
    color: var(--cui-text);
    box-shadow: none;
  }
  .cui-prm-glide {
    position: absolute;
    inset: 0;
    border-radius: 6px;
    z-index: 0;
    pointer-events: none;
    background: rgba(255, 255, 255, 0.072);
    box-shadow: inset 2px 0 0 #9B72CB, inset 0 1px 0 rgba(255, 255, 255, 0.16);
  }
  html[data-ds-theme-source="light"] .cui-prm-glide {
    background: rgba(107, 76, 199, 0.13);
    box-shadow: inset 2px 0 0 #6B4CC7, inset 0 1px 0 rgba(244, 240, 252, 0.90);
  }
  .cui-prm-topbar {
    height: 38px;
    background: var(--cui-card);
    border-bottom: 1px solid var(--cui-border);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }
  [data-cui-theme="prism"] .cui-topbar-title {
    font-size: 14px;
    font-weight: 600;
  }
  .cui-prm-seg {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    overflow: hidden;
  }
  .cui-prm-seg .cui-seg-btn {
    border-radius: 0;
    border: none;
    height: 28px;
  }
  .cui-prm-seg .cui-seg-btn:first-child {
    border-right: 1px solid var(--cui-border);
  }
  .cui-prm-seg .cui-seg-btn[data-active="1"] {
    background: var(--cui-card-hover);
    color: var(--cui-text);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
  }

  /* Zero-Gap 2x2 Optical Matrix Picker */
  .cui-prm-matrix {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border: 1px solid var(--cui-border);
    border-radius: 6px;
    overflow: hidden;
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
  }
  .cui-prm-cell {
    position: relative;
    padding: 13px 14px;
    border: none;
    border-right: 1px solid var(--cui-border);
    border-bottom: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-text);
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: background 140ms ease;
  }
  .cui-prm-cell:nth-child(2n) {
    border-right: none;
  }
  .cui-prm-cell:nth-last-child(-n+2) {
    border-bottom: none;
  }
  .cui-prm-cell:hover {
    background: var(--cui-card-hover);
  }
  .cui-prm-cell[data-active="1"] {
    background: linear-gradient(var(--cui-card-hover), var(--cui-card-hover)) padding-box;
    box-shadow: inset 0 0 0 1px rgba(155, 114, 203, 0.45);
  }
  .cui-prm-cell[data-active="1"]::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 2px;
    background: var(--cui-prism-grad);
  }
  html[data-ds-theme-source="light"] .cui-prm-cell[data-active="1"] {
    box-shadow: inset 0 0 0 1px rgba(107, 76, 199, 0.45);
  }
  .cui-prm-cell-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .cui-prm-micro {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    letter-spacing: 0.06em;
    color: var(--cui-accent-hi);
  }
  .cui-prm-dots {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .cui-prm-dots > span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
  }
  .cui-prm-cell-title {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-prm-cell-desc {
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--cui-muted);
  }
  .cui-prm-cell-nick {
    font-size: 10px;
    font-family: var(--cui-font-mono);
    color: var(--cui-faint);
  }

  /* Zero-Gap Etched Bento Memory / Docs List */
  .cui-prm-bento {
    border: 1px solid var(--cui-border);
    border-radius: 6px;
    overflow: hidden;
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
  }
  .cui-prm-row {
    border-bottom: 1px solid var(--cui-border);
  }
  .cui-prm-row:last-child {
    border-bottom: none;
  }
  .cui-prm-row-head {
    padding: 10px 11px;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    cursor: pointer;
    transition: background 120ms ease;
  }
  .cui-prm-row-head:hover {
    background: var(--cui-card-hover);
  }
  .cui-prm-micro-badge {
    flex-shrink: 0;
    margin-top: 2px;
    padding: 1px 5px;
    border-radius: 3px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    letter-spacing: 0.06em;
    color: var(--cui-accent-hi);
  }
  .cui-prm-micro-badge[data-cat="rule"] { color: var(--cui-red); }
  .cui-prm-micro-badge[data-cat="lesson"] { color: var(--cui-amber); }
  .cui-prm-micro-badge[data-cat="bond"],
  .cui-prm-micro-badge[data-cat="global"] { color: var(--cui-magenta); }
  .cui-prm-micro-badge[data-cat="desktop"] { color: var(--cui-green); }
  .cui-prm-row-main {
    flex: 1 1 auto;
    min-width: 0;
  }
  .cui-prm-row-title {
    font-size: 12.75px;
    font-weight: 500;
    color: var(--cui-text);
    line-height: 1.4;
  }
  .cui-prm-row-preview {
    font-size: 11px;
    color: var(--cui-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin-top: 2px;
  }
  .cui-prm-drawer {
    position: relative;
    padding: 9px 11px 10px;
    background: var(--cui-well);
    border-top: 1px solid var(--cui-border);
  }
  .cui-prm-spectrum-line {
    position: absolute;
    top: -1px;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad);
    opacity: 0.85;
  }
  .cui-prm-kv-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 7px;
    padding-top: 6px;
    border-top: 1px solid var(--cui-border);
  }
  .cui-prm-kv {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-muted);
  }
  .cui-prm-kv b {
    font-weight: 500;
    color: var(--cui-faint);
  }

  /* 4-Stop Optical Prism Composer Rim + 24px Bottom Optical Statusbar */
  .cui-prm-slim-wrap {
    flex-shrink: 0;
    padding: 7px 10px;
    background: var(--cui-panel);
  }
  .cui-prm-rim {
    position: relative;
    border-radius: 8px;
    background: linear-gradient(var(--cui-card), var(--cui-card)) padding-box, var(--cui-prism-grad) border-box;
    border: 1px solid transparent;
    box-shadow: var(--cui-bevel);
    transition: box-shadow 160ms ease;
  }
  .cui-prm-rim:hover {
    box-shadow: var(--cui-bevel), 0 0 14px rgba(155, 114, 203, 0.18);
  }
  .cui-prm-slim-box {
    height: 32px;
    padding: 0 5px 0 10px;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .cui-prm-slim-prompt {
    flex: 1 1 auto;
    min-width: 0;
    border: none;
    background: transparent;
    color: var(--cui-faint);
    font: inherit;
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 7px;
    text-align: left;
    cursor: text;
  }
  .cui-prm-composer-wrap {
    margin: 0 8px 8px;
    overflow: hidden;
  }
  .cui-prm-composer-wrap .dnb-composer {
    background: transparent !important;
    border-top: none !important;
  }
  .cui-prm-statusbar {
    height: 25px;
    flex-shrink: 0;
    padding: 0 10px;
    background: var(--cui-rail);
    border-top: 1px solid var(--cui-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-faint);
  }
  .cui-prm-status-left,
  .cui-prm-status-right {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }
  .cui-prm-kbd {
    padding: 0 4px;
    border-radius: 3px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    font-size: 9.5px;
    color: var(--cui-muted);
  }

  [data-cui-theme="prism"] .cui-telemetry {
    border-radius: 4px;
    color: var(--cui-accent-hi);
  }
  [data-cui-theme="prism"] .cui-btn,
  [data-cui-theme="prism"] .cui-sq-btn,
  [data-cui-theme="prism"] .cui-chip,
  [data-cui-theme="prism"] .cui-well-input,
  [data-cui-theme="prism"] .cui-well-select,
  [data-cui-theme="prism"] .cui-well-textarea {
    border-radius: 4px;
  }
  [data-cui-theme="prism"] .cui-well-input:focus,
  [data-cui-theme="prism"] .cui-well-textarea:focus {
    box-shadow: 0 0 0 2px rgba(76, 141, 246, 0.22);
  }
  [data-cui-theme="prism"] .cui-btn[data-tone="primary"],
  [data-cui-theme="prism"] .dnb-primary-btn {
    background: linear-gradient(135deg, #4C8DF6 0%, #7B6FD6 60%, #9B72CB 100%) !important;
    border-color: rgba(155, 114, 203, 0.55) !important;
    color: #FFFFFF !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 2px 10px rgba(76, 141, 246, 0.26) !important;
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
    background: var(--cui-panel) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"][data-dnb-skin="tide"] {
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
    background: var(--cui-panel) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"][data-dnb-skin="tide"] {
    background: radial-gradient(58% 46% at 18% 6%, rgba(36, 88, 182, 0.12), transparent 68%), radial-gradient(48% 42% at 86% 14%, rgba(26, 148, 100, 0.08), transparent 62%), linear-gradient(165deg, #E5F0FC 0%, #D9E9FA 55%, #CEE2F8 100%) !important;
  }

  /* Custom DIY dynamic palette & wallpaper bridge preserving active 4-theme layout */
  .dnb-panel.cui-v3-host[data-cui-theme][data-dnb-skin="custom"] {
    --cui-panel: var(--cui-custom-panel-bg, var(--dnb-skin-bg, #161826));
    --cui-rail: var(--dnb-surface-sub, rgba(20, 22, 32, 0.72));
    --cui-card: var(--dnb-card, #212438);
    --cui-card-hover: var(--dnb-card-hover, #292c43);
    --cui-well: var(--dnb-surface-sub, #1b1d2e);
    --cui-border: var(--dnb-border, rgba(255, 255, 255, 0.14));
    --cui-border-strong: var(--dnb-border-strong, rgba(255, 255, 255, 0.24));
    --cui-text: var(--dnb-text, #F2F2F7);
    --cui-muted: var(--dnb-text-2, #B8C0D0);
    --cui-faint: var(--dnb-text-3, #8892A8);
    --cui-accent: var(--dnb-accent, #8b7cf6);
    --cui-accent-hi: var(--dnb-accent, #8b7cf6);
    --cui-accent-soft: var(--dnb-accent-soft, rgba(139, 124, 246, 0.16));
    --cui-accent-border: var(--dnb-border-strong, rgba(139, 124, 246, 0.44));
    --cui-cyan: var(--dnb-sage, #5cc9a7);
    --cui-green: var(--dnb-sage, #5cc9a7);
    --cui-amber: var(--dnb-amber, #f0b868);
    --cui-red: var(--dnb-coral, #ef8787);
    --cui-mica-card: var(--dnb-card, rgba(28, 31, 46, 0.78));
    --cui-mica-card-raised: var(--dnb-card, rgba(28, 31, 46, 0.86));
    background: var(--cui-panel) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme][data-dnb-skin="custom"] {
    --cui-panel: var(--cui-custom-panel-bg, var(--dnb-skin-bg, #dfe3ef));
    --cui-rail: var(--dnb-surface-sub, #e7ebf5);
    --cui-card: var(--dnb-card, #f2f4fa);
    --cui-card-hover: var(--dnb-card-hover, #eaeef7);
    --cui-well: var(--dnb-surface-sub, #e7ebf5);
    --cui-border: var(--dnb-border, rgba(58, 66, 98, 0.22));
    --cui-border-strong: var(--dnb-border-strong, rgba(58, 66, 98, 0.34));
    --cui-text: var(--dnb-text, #161b2e);
    --cui-muted: var(--dnb-text-2, #3d4661);
    --cui-faint: var(--dnb-text-3, #5d6782);
    --cui-accent: var(--dnb-accent, #5e4bd8);
    --cui-accent-hi: var(--dnb-accent, #5e4bd8);
    --cui-accent-soft: var(--dnb-accent-soft, rgba(94, 75, 216, 0.12));
    --cui-accent-border: var(--dnb-border-strong, rgba(94, 75, 216, 0.34));
    --cui-cyan: var(--dnb-sage, #268468);
    --cui-green: var(--dnb-sage, #268468);
    --cui-amber: var(--dnb-amber, #b87615);
    --cui-red: var(--dnb-coral, #be4d4d);
    --cui-mica-card: var(--dnb-card, rgba(242, 244, 250, 0.84));
    --cui-mica-card-raised: var(--dnb-card, rgba(242, 244, 250, 0.90));
    background: var(--cui-panel) !important;
  }

  /* Keep wallpaper ::before layer visible across all 4 layouts during custom DIY */
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-root,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-main,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-ed-header,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-ed-composer-wrap,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-prm-shell,
  .dnb-panel.cui-v3-host[data-dnb-skin="custom"] .cui-prm-slim-wrap {
    position: relative;
    z-index: 2;
    background: transparent;
  }

  /* Ensure editorial / codex controls adapt smoothly when recolored by tide or custom DIY */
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

  /* Base Airy Translucency across slate / linen / prism (avoids opaque box stacking) */
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: color-mix(in srgb, var(--cui-panel) 78%, transparent);
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.22);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.22);
  }
  .dnb-panel.cui-v3-host.dnb-main:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: color-mix(in srgb, var(--cui-panel) 66%, transparent);
  }
  .dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-ed-shell {
    background: transparent;
  }
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-header,
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-topbar,
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-rail {
    background: color-mix(in srgb, var(--cui-rail) 74%, transparent);
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.2);
  }
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-card,
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-prm-bento,
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .dnb-acc-card,
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-doc-ribbon,
  .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-mem-profile-card {
    background: color-mix(in srgb, var(--cui-card) 74%, transparent);
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.18);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.18);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: color-mix(in srgb, var(--cui-panel) 84%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host.dnb-main:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: color-mix(in srgb, var(--cui-panel) 74%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-header {
    background: color-mix(in srgb, var(--cui-panel) 82%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-topbar {
    background: color-mix(in srgb, var(--cui-panel) 82%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-rail {
    background: color-mix(in srgb, var(--cui-rail) 82%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-card {
    background: color-mix(in srgb, var(--cui-card) 84%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-prm-bento {
    background: color-mix(in srgb, var(--cui-card) 84%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .dnb-acc-card {
    background: color-mix(in srgb, var(--cui-card) 84%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-composer-card {
    background: color-mix(in srgb, var(--cui-card) 84%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-doc-ribbon {
    background: color-mix(in srgb, var(--cui-card) 84%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-mem-profile-card {
    background: color-mix(in srgb, var(--cui-card) 84%, transparent);
  }

  /* Optional Host Wallpaper Frosted Glass Adaptation for slate / linen / prism
   * Triggered via data-cui-host-glass="1" while keeping native theme tones intact. */
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: rgb(16 22 42 / min(.74, calc(var(--dsh-skin-bubble-alpha, .54) * .62))) !important;
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.28) !important;
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.28) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] {
    background: rgb(32 29 27 / min(.76, calc(var(--dsh-skin-bubble-alpha, .54) * .66))) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"].dnb-main:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: transparent !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-root,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-main,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-shell,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-composer-wrap {
    background: transparent !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-rail,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-topbar,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-header {
    background: rgb(16 22 42 / min(.76, calc(var(--dsh-skin-bubble-alpha, .54) * .68))) !important;
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.26);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.26);
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-ed-header {
    background: rgb(32 29 27 / min(.76, calc(var(--dsh-skin-bubble-alpha, .54) * .68))) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-kpi-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-prm-bento,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-mem-profile-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-doc-ribbon {
    background: rgb(16 22 42 / min(.78, calc(var(--dsh-skin-bubble-alpha, .54) * .80))) !important;
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.25);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 12px)) saturate(1.25);
  }
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-kpi-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-ed-composer-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-mem-profile-card,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-doc-ribbon,
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .dnb-acc-card {
    background: rgb(38 35 32 / min(.80, calc(var(--dsh-skin-bubble-alpha, .54) * .84))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: rgb(236 241 248 / min(.80, calc(var(--dsh-skin-bubble-alpha, .58) * .80))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] {
    background: rgb(245 239 230 / min(.82, calc(var(--dsh-skin-bubble-alpha, .58) * .84))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"].dnb-main:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) {
    background: transparent !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-rail {
    background: rgb(228 235 245 / min(.82, calc(var(--dsh-skin-bubble-alpha, .58) * .86))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-topbar {
    background: rgb(234 240 248 / min(.82, calc(var(--dsh-skin-bubble-alpha, .58) * .88))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-header {
    background: rgb(245 237 226 / min(.84, calc(var(--dsh-skin-bubble-alpha, .58) * .90))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-card {
    background: rgb(238 243 250 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .98))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-kpi-card {
    background: rgb(238 243 250 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .98))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-prm-bento {
    background: rgb(238 243 250 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .98))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .dnb-acc-card {
    background: rgb(238 243 250 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .98))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"]:not([data-cui-theme="glass"]):not([data-dnb-skin="custom"]) .cui-ed-composer-card {
    background: rgb(248 243 236 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .98))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-kpi-card {
    background: rgb(248 243 236 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .98))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-doc-ribbon {
    background: rgb(248 243 236 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .98))) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-host-glass="1"][data-cui-theme="linen"] .cui-mem-profile-card {
    background: rgb(248 243 236 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * .98))) !important;
  }
`

const CUI_RESOLVED_CSS = expandLightThemeSelectors(CSS_CUI_RAW + '\n' + CSS_CUI_PAGES)

export function CuiStyle() {
  return h('style', { 'data-cui': '3' }, CUI_RESOLVED_CSS)
}
