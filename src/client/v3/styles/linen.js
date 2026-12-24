/**
 * src/client/v3/styles/linen.js — Warm Paper ('linen') Visual Architecture
 */
import { CUI_THEMES } from '../themes.js'

const CUI_CLAUDE_THEME = CUI_THEMES['linen']
const CUI_CLAUDE_DARK = CUI_CLAUDE_THEME.dark
const CUI_CLAUDE_LIGHT = CUI_CLAUDE_THEME.light

export const CSS_CUI_LINEN = `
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
    --dnb-canvas-pattern: ledger;
    --dnb-canvas-surface-alpha: 1;
    --dnb-canvas-bg: #23211E;
    --dnb-canvas-line: #9D968A;
    --dnb-canvas-label: #FAF9F5;
    --dnb-canvas-label-meta: #B0AEA5;
    --dnb-canvas-focus: #D97757;
    --dnb-canvas-glow-a: rgba(235, 198, 164, 0.065);
    --dnb-canvas-glow-b: rgba(16, 13, 10, 0.34);
    --dnb-canvas-border: rgba(222, 214, 198, 0.16);
    --dnb-canvas-shadow: inset 0 1px 0 rgba(250, 245, 234, 0.06), inset 0 0 28px rgba(10, 8, 6, 0.30);
    --dnb-canvas-bg-image: radial-gradient(86% 74% at 14% 10%, var(--dnb-canvas-glow-a), transparent 64%), radial-gradient(80% 70% at 88% 92%, var(--dnb-canvas-glow-b), transparent 68%), linear-gradient(168deg, #282521 0%, #22201C 52%, #1D1B18 100%);
    --dnb-canvas-bg-size: 100% 100%, 100% 100%, 100% 100%;
    --dnb-canvas-bg-pos: 0 0, 0 0, 0 0;
    --dnb-canvas-bg-repeat: no-repeat, no-repeat, no-repeat;
    --dnb-canvas-float-bg: rgba(38, 38, 36, 0.92);
    --dnb-canvas-float-border: rgba(222, 220, 209, 0.22);
    --dnb-canvas-float-text: #FAF9F5;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    letter-spacing: 0.004em;
    font-feature-settings: "kern" 1, "liga" 1;
    caret-color: var(--cui-accent);
    box-shadow: ${CUI_CLAUDE_DARK.shadow};
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"][data-cui-claude-font="system"] {
    --cui-font-title: var(--cui-font-sans);
    --dnb-font-display: var(--cui-font-sans);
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
    --cui-ed-shadow: 0 4px 20px rgba(0, 0, 0, 0.05), 0 0 0 1px rgba(31, 30, 29, 0.08);
    --cui-ed-shadow-hover: 0 6px 24px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(31, 30, 29, 0.14);
    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-card);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(31, 30, 29, 0.035);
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
    --dnb-primary-fg: #FAF9F5;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: #D9D6CB;
    --dnb-font-display: var(--cui-font-title);
    --dnb-canvas-pattern: ledger;
    --dnb-canvas-surface-alpha: 1;
    --dnb-canvas-bg: #EFE5D7;
    --dnb-canvas-line: #8C8578;
    --dnb-canvas-label: #141413;
    --dnb-canvas-label-meta: #5E5D59;
    --dnb-canvas-focus: #C96442;
    --dnb-canvas-glow-a: rgba(250, 240, 226, 0.55);
    --dnb-canvas-glow-b: rgba(210, 192, 162, 0.24);
    --dnb-canvas-border: rgba(138, 120, 96, 0.24);
    --dnb-canvas-shadow: inset 0 1px 0 rgba(255, 248, 238, 0.45), inset 0 0 26px rgba(138, 112, 76, 0.07);
    --dnb-canvas-bg-image: radial-gradient(84% 72% at 16% 10%, var(--dnb-canvas-glow-a), transparent 62%), radial-gradient(82% 72% at 86% 92%, var(--dnb-canvas-glow-b), transparent 66%), linear-gradient(168deg, #F4EBDF 0%, #EEE3D3 54%, #E7DAC7 100%);
    --dnb-canvas-bg-size: 100% 100%, 100% 100%, 100% 100%;
    --dnb-canvas-bg-pos: 0 0, 0 0, 0 0;
    --dnb-canvas-bg-repeat: no-repeat, no-repeat, no-repeat;
    --dnb-canvas-float-bg: rgba(248, 240, 229, 0.94);
    --dnb-canvas-float-border: rgba(31, 30, 29, 0.16);
    --dnb-canvas-float-text: #141413;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    box-shadow: ${CUI_CLAUDE_LIGHT.shadow};
  }
  [data-cui-theme="linen"] ::selection {
    background: rgba(217, 119, 87, 0.40);
    color: var(--cui-text);
  }

  /* Shell B: Editorial Book Page (Vertical stack, ZERO left icon rail) */
  .cui-ed-shell {
    flex-direction: column;
    background: var(--cui-panel);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"]:not([data-dnb-skin="custom"]):not([data-cui-host-glass="1"]) .cui-ed-shell {
    background: radial-gradient(86% 72% at 16% 10%, rgba(235, 198, 164, 0.045), transparent 64%), linear-gradient(170deg, #282724 0%, #252422 55%, #21201D 100%);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"]:not([data-dnb-skin="custom"]):not([data-cui-host-glass="1"]) .cui-ed-shell {
    background: radial-gradient(86% 72% at 16% 10%, rgba(250, 240, 226, 0.48), transparent 62%), linear-gradient(170deg, #F6EDE0 0%, #F3EADF 56%, #ECE0D0 100%);
  }
  .cui-ed-header {
    position: relative;
    flex-shrink: 0;
    container: ed-header / inline-size;
    background: var(--cui-panel);
    border-bottom: 0.5px solid var(--cui-border);
    padding: 0 10px;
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
  [data-cui-theme="linen"] .cui-mute-pill {
    border-width: 0.5px;
    background: transparent;
  }
  [data-cui-theme="linen"] .cui-popover,
  [data-cui-theme="linen"] .cui-usage-popover {
    border-radius: 14px;
    border-width: 0.5px;
    box-shadow: var(--cui-ed-shadow);
  }

  /* Top Horizontal Editorial Nav Tabs with 2.5px Terracotta Underline */
  .cui-ed-nav-row {
    display: flex;
    align-items: stretch;
    gap: 4px;
    min-width: 0;
    width: 100%;
  }
  .cui-ed-nav-tabs {
    flex: 1 1 auto;
    min-width: 0;
    height: 40px;
    display: flex;
    align-items: stretch;
    gap: 10px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .cui-ed-nav-tabs::-webkit-scrollbar {
    display: none;
  }
  .cui-ed-nav-tools {
    margin-left: 0;
    display: inline-flex;
    align-items: center;
    gap: 2px;
    flex-shrink: 0;
    padding-left: 2px;
  }
  @container ed-header (max-width: 440px) {
    .cui-ed-nav-tabs {
      gap: 7px;
      height: 36px;
    }
    .cui-ed-tab {
      font-size: 12px;
      padding: 0 1px;
      gap: 3px;
      letter-spacing: 0;
    }
    .cui-ed-tab-cnt {
      font-size: 9.5px;
      padding: 0 3px;
    }
    .cui-ed-nav-tools {
      gap: 1px;
      padding-left: 0;
    }
    .cui-ed-icon-btn {
      width: 22px;
      height: 22px;
    }
  }
  .cui-ed-tab {
    position: relative;
    border: none;
    background: transparent;
    padding: 0 3px;
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 13.5px;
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
  .cui-ed-tab:focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: -2px;
    border-radius: 4px;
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
    font-variant-numeric: tabular-nums;
    font-size: 10.5px;
    color: var(--cui-accent);
  }
  .cui-ed-tab[data-mem-off="1"] {
    color: var(--cui-faint);
    opacity: 0.46;
    filter: grayscale(1);
  }
  .cui-ed-tab[data-mem-off="1"]:hover {
    opacity: 0.76;
  }
  .cui-ed-tab[data-mem-off="1"][data-active="1"] {
    color: var(--cui-muted);
    opacity: 0.68;
  }
  .cui-ed-tab[data-mem-off="1"][data-active="1"]::after {
    background: var(--cui-muted);
  }
  .cui-ed-shell .cui-stage {
    padding: 14px 18px 68px;
  }

  /* Jade / Warm-Stone Slider Segmented Control */
  .cui-ed-seg {
    display: grid;
    grid-template-columns: repeat(var(--cui-seg-cols, 2), minmax(0, 1fr));
    gap: 3px;
    padding: 3.5px;
    border-radius: 999px;
    background: var(--cui-well);
    border: 0.5px solid var(--cui-border);
  }
  .cui-ed-seg .cui-seg-btn {
    border-radius: 999px;
    height: 31px;
    font-family: var(--cui-font-sans);
    font-size: 12.5px;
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
    background: var(--cui-card);
    border-color: rgba(31, 30, 29, 0.14);
    color: #141413;
    box-shadow: 0 1px 4px rgba(31, 30, 29, 0.08);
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
  .cui-ed-palette-grid > :first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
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
    font-family: var(--cui-font-sans);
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
    font-family: var(--cui-font-sans);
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
    background: #F0EEE6;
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
    font-family: var(--cui-font-sans);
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
    font-family: var(--cui-font-sans);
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

  /* Editorial Floating Warm Paper Composer (Official Claude 20px floating card + Anthropic Sans) */
  .cui-ed-composer-wrap {
    flex-shrink: 0;
    padding: 8px calc(14px + var(--dnb-safe-right, 0px)) 12px 14px;
    background: var(--cui-panel);
  }
  .cui-ed-composer-card {
    height: 44px;
    padding: 0 8px 0 15px;
    border-radius: 20px;
    background: var(--cui-card);
    border: 1px solid var(--cui-border);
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
    font-family: var(--cui-font-sans);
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
    border-radius: 10px;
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
  .cui-ed-composer-shell .dnb-composer,
  .cui-ed-composer-shell .dnb-sec-bar {
    margin: 6px 14px 12px;
    border-radius: 20px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    box-shadow: var(--cui-ed-shadow);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-sec-input,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-sec-shell {
    font-family: var(--cui-font-sans);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"]:not([data-cui-claude-font="system"]) .cui-root.c4-root .dnb-sec-input {
    font-family: var(--cui-font-title);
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
    background: var(--cui-accent);
    border-color: var(--cui-accent);
    color: #FAF9F5;
    border-radius: 999px;
    box-shadow: none;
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
    font-family: var(--cui-font-sans);
    font-size: 12.25px;
    line-height: 1.55;
  }
  [data-cui-theme="linen"] .dnb-seg {
    background: var(--cui-well);
    border: 0.5px solid var(--cui-border);
    border-radius: 999px;
  }
  [data-cui-theme="linen"] .dnb-seg-btn[data-active="1"] {
    background: var(--cui-card);
    color: var(--cui-accent-hi);
    border-color: var(--cui-accent-border);
    box-shadow: none;
  }
  [data-cui-theme="linen"] .dnb-acc-badge[data-tone="accent"],
  [data-cui-theme="linen"] .dnb-mini-btn[data-tone="accent"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
    color: var(--cui-accent-hi);
  }
  [data-cui-theme="linen"] .dnb-switch[data-on="1"] {
    background: var(--cui-accent);
  }
  [data-cui-theme="linen"] .dnb-skin-card,
  [data-cui-theme="linen"] .dnb-diy-preview,
  [data-cui-theme="linen"] .dnb-theme-diy-embedded {
    border-radius: 12px;
    box-shadow: none;
  }
  [data-cui-theme="linen"] .dnb-skin-card[data-active="1"] {
    border-color: var(--cui-accent-border);
    box-shadow: 0 0 0 1px var(--cui-accent-border);
  }
  [data-cui-theme="linen"] .dnb-pill,
  [data-cui-theme="linen"] .dnb-mini-btn {
    border-radius: 999px;
    border-color: var(--cui-border);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] :is(
    .dnb-editorial-goal-text,
    .dnb-six-body,
    .dnb-turn-q-text,
    .dnb-reply-detail,
    .cui-exp-pulse-state
  ) {
    font-family: var(--cui-font-title);
  }

`
