/**
 * src/client/v3/styles/shell-base.js — V3 Root Shell, Slate Base Tokens & Controls
 */
import { CUI_THEMES, CUI_DEFAULT_THEME } from '../themes.js'

const CUI_BASE_THEME = CUI_THEMES[CUI_DEFAULT_THEME]
const CUI_DARK = CUI_BASE_THEME.dark
const CUI_LIGHT = CUI_BASE_THEME.light

export const CSS_CUI_SHELL_BASE = `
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

    /* Unified Theme Canvas Surface Tokens (Blueprint Default / Slate) */
    --dnb-canvas-pattern: blueprint;
    --dnb-canvas-surface-alpha: 1;
    --dnb-canvas-bg: #081326;
    --dnb-canvas-line: #6EA4F5;
    --dnb-canvas-label: #ECF1F8;
    --dnb-canvas-label-meta: #94A3B8;
    --dnb-canvas-focus: #458EFF;
    --dnb-canvas-glow-a: rgba(47, 124, 246, 0.10);
    --dnb-canvas-glow-b: rgba(75, 184, 240, 0.08);
    --dnb-canvas-border: rgba(96, 152, 240, 0.30);
    --dnb-canvas-shadow: inset 0 0 0 1px rgba(110, 164, 245, 0.10), inset 0 2px 14px rgba(0, 6, 18, 0.44);
    --dnb-canvas-bg-image: linear-gradient(90deg, rgba(92, 168, 255, 0.52), rgba(92, 168, 255, 0.52)), linear-gradient(rgba(92, 168, 255, 0.52), rgba(92, 168, 255, 0.52)), linear-gradient(90deg, rgba(92, 168, 255, 0.52), rgba(92, 168, 255, 0.52)), linear-gradient(rgba(92, 168, 255, 0.52), rgba(92, 168, 255, 0.52)), linear-gradient(90deg, rgba(92, 168, 255, 0.52), rgba(92, 168, 255, 0.52)), linear-gradient(rgba(92, 168, 255, 0.52), rgba(92, 168, 255, 0.52)), linear-gradient(90deg, rgba(92, 168, 255, 0.52), rgba(92, 168, 255, 0.52)), linear-gradient(rgba(92, 168, 255, 0.52), rgba(92, 168, 255, 0.52)), linear-gradient(155deg, rgba(47, 124, 246, 0.12) 0%, rgba(12, 27, 56, 0.04) 48%, rgba(56, 189, 248, 0.08) 100%), linear-gradient(to right, rgba(110, 164, 245, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(110, 164, 245, 0.045) 1px, transparent 1px), linear-gradient(to right, rgba(110, 164, 245, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(110, 164, 245, 0.12) 1px, transparent 1px);
    --dnb-canvas-bg-size: 12px 1.5px, 1.5px 12px, 12px 1.5px, 1.5px 12px, 12px 1.5px, 1.5px 12px, 12px 1.5px, 1.5px 12px, 100% 100%, 24px 24px, 24px 24px, 120px 120px, 120px 120px;
    --dnb-canvas-bg-pos: left 10px top 10px, left 10px top 10px, right 10px top 10px, right 10px top 10px, left 10px bottom 10px, left 10px bottom 10px, right 10px bottom 10px, right 10px bottom 10px, 0 0, 0 0, 0 0, 0 0, 0 0;
    --dnb-canvas-bg-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, repeat, repeat, repeat, repeat;
    --dnb-canvas-float-bg: rgba(10, 20, 38, 0.88);
    --dnb-canvas-float-border: rgba(110, 164, 245, 0.28);
    --dnb-canvas-float-text: #ECF1F8;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);

    font-family: var(--cui-font-sans);
    font-weight: 400;
    letter-spacing: 0.014em;
    background: var(--cui-panel);
    background-image: none;
    backdrop-filter: none !important;
    color: var(--cui-text);
    border-color: var(--cui-border-strong);
    border-radius: var(--cui-radius);
    box-shadow: ${CUI_DARK.shadow};
  }

  .dnb-panel.cui-v3-host.dnb-main {
    border-radius: 0 !important;
    box-shadow: none;
    border: none;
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

    --dnb-canvas-pattern: blueprint;
    --dnb-canvas-surface-alpha: 1;
    --dnb-canvas-bg: #DCE9FA;
    --dnb-canvas-line: #3B6EC4;
    --dnb-canvas-label: #121E33;
    --dnb-canvas-label-meta: #445978;
    --dnb-canvas-focus: #1E63E6;
    --dnb-canvas-glow-a: rgba(30, 99, 230, 0.08);
    --dnb-canvas-glow-b: rgba(3, 119, 181, 0.06);
    --dnb-canvas-border: rgba(30, 99, 230, 0.28);
    --dnb-canvas-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.45), inset 0 1px 6px rgba(18, 38, 78, 0.09);
    --dnb-canvas-bg-image: linear-gradient(90deg, rgba(30, 99, 230, 0.46), rgba(30, 99, 230, 0.46)), linear-gradient(rgba(30, 99, 230, 0.46), rgba(30, 99, 230, 0.46)), linear-gradient(90deg, rgba(30, 99, 230, 0.46), rgba(30, 99, 230, 0.46)), linear-gradient(rgba(30, 99, 230, 0.46), rgba(30, 99, 230, 0.46)), linear-gradient(90deg, rgba(30, 99, 230, 0.46), rgba(30, 99, 230, 0.46)), linear-gradient(rgba(30, 99, 230, 0.46), rgba(30, 99, 230, 0.46)), linear-gradient(90deg, rgba(30, 99, 230, 0.46), rgba(30, 99, 230, 0.46)), linear-gradient(rgba(30, 99, 230, 0.46), rgba(30, 99, 230, 0.46)), linear-gradient(155deg, rgba(255, 255, 255, 0.18) 0%, rgba(30, 99, 230, 0.03) 52%, rgba(30, 99, 230, 0.09) 100%), linear-gradient(to right, rgba(30, 99, 230, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(30, 99, 230, 0.045) 1px, transparent 1px), linear-gradient(to right, rgba(30, 99, 230, 0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(30, 99, 230, 0.12) 1px, transparent 1px);
    --dnb-canvas-bg-size: 12px 1.5px, 1.5px 12px, 12px 1.5px, 1.5px 12px, 12px 1.5px, 1.5px 12px, 12px 1.5px, 1.5px 12px, 100% 100%, 24px 24px, 24px 24px, 120px 120px, 120px 120px;
    --dnb-canvas-bg-pos: left 10px top 10px, left 10px top 10px, right 10px top 10px, right 10px top 10px, left 10px bottom 10px, left 10px bottom 10px, right 10px bottom 10px, right 10px bottom 10px, 0 0, 0 0, 0 0, 0 0, 0 0;
    --dnb-canvas-bg-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, repeat, repeat, repeat, repeat;
    --dnb-canvas-float-bg: rgba(244, 248, 255, 0.92);
    --dnb-canvas-float-border: rgba(30, 99, 230, 0.24);
    --dnb-canvas-float-text: #121E33;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    box-shadow: ${CUI_LIGHT.shadow};
  }

  /* ------------------------------------------------ Root Workbench Shell */
  .cui-root {
    position: relative;
    isolation: isolate;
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
  .cui-rail-btn[data-mem-off="1"] {
    color: var(--cui-faint);
    opacity: 0.42;
    filter: grayscale(1);
  }
  .cui-rail-btn[data-mem-off="1"]:hover {
    opacity: 0.72;
  }
  .cui-rail-btn[data-mem-off="1"][data-active="1"] {
    opacity: 0.72;
    filter: grayscale(0.88);
  }
  .cui-rail-cnt {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 2;
    min-width: 13px;
    height: 13px;
    padding: 0 3px;
    box-sizing: border-box;
    border-radius: 4px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    color: var(--cui-cyan);
    font-family: var(--cui-font-mono);
    font-size: 9px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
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
    position: relative;
    z-index: 4;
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
    height: 100%;
    padding-left: 6px;
    margin-left: -6px;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 7px;
  }
  .cui-topbar svg {
    vertical-align: 0;
  }
  .cui-style-pill {
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 10px;
    font-weight: 500;
    line-height: 1.4;
    flex-shrink: 0;
    white-space: nowrap;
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
  .cui-mute-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    box-sizing: border-box;
    height: 26px;
    padding: 0 8px 0 9px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    color: var(--cui-muted);
    font-family: var(--cui-font-sans);
    font-size: 11px;
    font-weight: 500;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
  }
  .cui-mute-pill:hover {
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
  }
  .cui-mute-pill[data-active="1"] {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
    color: var(--cui-text);
  }
  .cui-mute-pill-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--cui-faint);
    flex-shrink: 0;
  }
  .cui-mute-pill-caret {
    font-size: 9px;
    line-height: 1;
    opacity: 0.65;
    margin-left: -1px;
  }
  .cui-mute-pill[data-state="on"] {
    border-color: color-mix(in srgb, var(--cui-green) 36%, var(--cui-border));
    color: var(--cui-text);
  }
  .cui-mute-pill[data-state="on"] .cui-mute-pill-dot {
    background: var(--cui-green);
  }
  .cui-mute-pill[data-state="managed"] {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }
  .cui-mute-pill[data-state="managed"] .cui-mute-pill-dot {
    background: var(--cui-accent-hi);
  }
  .cui-mute-pill[data-state="working"] {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }
  .cui-mute-pill[data-state="working"] .cui-mute-pill-dot {
    background: var(--cui-accent-hi);
    box-shadow: 0 0 0 3px var(--cui-accent-soft);
  }
  .cui-mute-pill[data-state="muted"] {
    border-color: color-mix(in srgb, var(--cui-amber) 45%, transparent);
    background: var(--cui-amber-soft);
    color: var(--cui-amber);
  }
  .cui-mute-pill[data-state="muted"] .cui-mute-pill-dot {
    background: var(--cui-amber);
  }
  .cui-mute-pill[data-state="off"] .cui-mute-pill-dot {
    background: var(--cui-faint);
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
    height: 100%;
    gap: 5px;
    flex-shrink: 0;
  }
  .cui-telemetry {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    box-sizing: border-box;
    height: 26px;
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
    box-sizing: border-box;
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
    position: relative;
    z-index: 1;
    isolation: isolate;
    overscroll-behavior: contain;
    contain: layout style;
    flex: 1 1 auto;
    min-height: 0;
    min-width: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 10px 12px 80px;
  }
  .cui-stage::-webkit-scrollbar {
    width: 4px;
    height: 4px;
  }
  .cui-stage::-webkit-scrollbar-button {
    display: none;
    width: 0;
    height: 0;
  }
  .cui-stage::-webkit-scrollbar-track,
  .cui-stage::-webkit-scrollbar-corner {
    background: transparent;
  }
  .cui-stage::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
  }
  .cui-stage:hover::-webkit-scrollbar-thumb,
  .cui-stage[data-cui-scrolling="1"]::-webkit-scrollbar-thumb {
    background: color-mix(in srgb, var(--cui-muted) 38%, transparent);
  }
  .cui-stage::-webkit-scrollbar-thumb:hover,
  .cui-stage::-webkit-scrollbar-thumb:active {
    background: color-mix(in srgb, var(--cui-accent) 56%, var(--cui-muted));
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
  .cui-pop-item-main {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .cui-pop-ico {
    width: 14px;
    height: 14px;
    color: var(--cui-muted);
    flex-shrink: 0;
  }
  .cui-pop-item:hover .cui-pop-ico {
    color: var(--cui-text);
  }
  .cui-pop-brand-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 2px 6px 5px;
    font-size: 11px;
    color: var(--cui-muted);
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
  .cui-well-input:focus-visible,
  .cui-well-select:focus-visible,
  .cui-well-textarea:focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: -1px;
    border-color: var(--cui-accent);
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
    contain: layout style;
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
  .cui-v3-host :is(.cui-btn, .cui-chip, .dnb-ghost-btn, .dnb-squad-filter-btn, .dnb-squad-sub-more-btn):focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: 1px;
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
    padding: 0;
    font-family: var(--cui-font-sans);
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
    background: var(--cui-card);
    background-image: none;
    border-color: var(--cui-border);
    border-radius: var(--cui-card-radius);
    box-shadow: var(--cui-bevel);
  }
  .cui-root .dnb-input,
  .cui-root .dnb-select {
    background: var(--cui-well);
    border-color: var(--cui-border);
    border-radius: var(--cui-btn-radius);
    box-shadow: var(--cui-well-shadow);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
  }
  .cui-root .dnb-textarea,
  .cui-root .dnb-points-sheet,
  .cui-root .dnb-subpoint-detail {
    background: var(--cui-well);
    border-color: var(--cui-border);
    border-radius: min(var(--cui-card-radius, 10px), 10px);
    box-shadow: var(--cui-well-shadow);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
  }
  .cui-root .dnb-pill,
  .cui-root .dnb-mini-btn,
  .cui-root .dnb-primary-btn,
  .cui-root .dnb-seg-btn {
    border-radius: var(--cui-btn-radius);
    font-family: var(--cui-font-sans);
  }
  .cui-root .dnb-primary-btn {
    background: linear-gradient(180deg, var(--cui-accent-hi) 0%, var(--cui-accent) 100%);
    border-color: var(--cui-accent);
    color: #FFFFFF;
  }
  .dnb-panel.cui-v3-host .dnb-composer {
    background: var(--cui-card);
    border-top: 1px solid var(--cui-border);
    border-radius: 0 !important;
    font-family: var(--cui-font-sans);
  }
  .dnb-panel.cui-v3-host .dnb-composer-box {
    border-radius: 10px;
    font-family: var(--cui-font-sans);
  }
  .dnb-panel.cui-v3-host .dnb-sec-shell {
    border-radius: 12px;
  }
  .dnb-panel.cui-v3-host .dnb-sec-input {
    border-radius: 4px;
    font-family: var(--cui-font-sans);
  }
  .dnb-panel.cui-v3-host .dnb-modal-card {
    background: var(--cui-card);
    border: 1px solid var(--cui-border-strong);
    border-radius: var(--cui-radius);
    box-shadow: 0 18px 44px rgba(0, 0, 0, 0.58), var(--cui-bevel);
    font-family: var(--cui-font-sans);
  }
  .dnb-panel.cui-v3-host .dnb-theme-diy-embedded > :last-child {
    padding-right: calc(8px + var(--dnb-safe-right, 0px));
    padding-bottom: 14px;
  }

`
