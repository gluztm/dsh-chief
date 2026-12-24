/**
 * src/client/v3/styles/prism.js — Starlight ('prism') Visual Architecture
 */
import { CUI_THEMES } from '../themes.js'

const CUI_PRISM_THEME = CUI_THEMES['prism']
const CUI_PRISM_DARK = CUI_PRISM_THEME.dark
const CUI_PRISM_LIGHT = CUI_PRISM_THEME.light

export const CSS_CUI_PRISM = `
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
    --cui-prism-grad: linear-gradient(125deg, #4285F4 0%, #EA4335 34%, #FBBC05 68%, #34A853 100%);
    --cui-prism-conic: conic-gradient(from 0deg, #4285F4, #EA4335, #FBBC05, #34A853, #4285F4);
    --cui-gemini-border: linear-gradient(125deg, #4285F4 0%, #EA4335 34%, #FBBC05 66%, #34A853 100%);
    --cui-gemini-border-soft: linear-gradient(125deg, rgba(66, 133, 244, 0.44) 0%, rgba(234, 67, 53, 0.34) 34%, rgba(251, 188, 5, 0.34) 66%, rgba(52, 168, 83, 0.42) 100%);
    --cui-prism-rim-accent: #4285F4;
    --cui-prism-card-accent: #4285F4;
    --cui-prism-btn-grad: linear-gradient(135deg, #4285F4 0%, #3B82F6 55%, #34A853 100%);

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
    --dnb-head-tint: rgba(66, 133, 244, 0.05);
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
    --dnb-primary-fg: #F4F7FC;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: rgba(66, 133, 244, 0.24);
    --dnb-radius-panel: var(--cui-radius);
    --dnb-radius-card: var(--cui-card-radius);
    --dnb-radius-pill: var(--cui-btn-radius);
    --dnb-canvas-pattern: prism;
    --dnb-canvas-surface-alpha: 1;
    --dnb-canvas-bg: #0A0D14;
    --dnb-canvas-line: #6F8FBE;
    --dnb-canvas-label: #F2F5FA;
    --dnb-canvas-label-meta: #9EAEC8;
    --dnb-canvas-focus: #4285F4;
    --dnb-canvas-glow-a: rgba(66, 133, 244, 0.16);
    --dnb-canvas-glow-b: rgba(52, 168, 83, 0.14);
    --dnb-canvas-border: rgba(66, 133, 244, 0.34);
    --dnb-canvas-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.05), inset 0 0 0 1px rgba(66, 133, 244, 0.10);
    --dnb-canvas-bg-image: linear-gradient(90deg, transparent 0%, rgba(66, 133, 244, 0.82) 15%, rgba(234, 67, 53, 0.78) 40%, rgba(251, 188, 5, 0.72) 65%, rgba(52, 168, 83, 0.76) 85%, transparent 100%), linear-gradient(112deg, transparent 16%, rgba(66, 133, 244, 0.11) 32%, rgba(234, 67, 53, 0.07) 46%, rgba(251, 188, 5, 0.055) 60%, rgba(52, 168, 83, 0.08) 72%, transparent 86%), radial-gradient(70% 55% at 12% 0%, var(--dnb-canvas-glow-a), transparent 70%), radial-gradient(60% 55% at 92% 100%, var(--dnb-canvas-glow-b), transparent 70%), radial-gradient(42% 36% at 82% 8%, rgba(234, 67, 53, 0.055), transparent 66%), radial-gradient(120% 80% at 50% 50%, transparent 55%, rgba(0, 0, 0, 0.22) 100%);
    --dnb-canvas-bg-size: 100% 1.5px, 100% 100%, 100% 100%, 100% 100%, 100% 100%, 100% 100%;
    --dnb-canvas-bg-pos: 0 0, 0 0, 0 0, 0 0, 0 0, 0 0;
    --dnb-canvas-bg-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat;
    --dnb-canvas-float-bg: rgba(14, 18, 26, 0.88);
    --dnb-canvas-float-border: rgba(66, 133, 244, 0.30);
    --dnb-canvas-float-text: #F2F5FA;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    letter-spacing: 0.002em;
    box-shadow: ${CUI_PRISM_DARK.shadow};
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] {
    --cui-prism-grad: linear-gradient(125deg, #2563EB 0%, #DC2626 34%, #D97706 68%, #16A34A 100%);
    --cui-prism-conic: conic-gradient(from 0deg, #2563EB, #DC2626, #D97706, #16A34A, #2563EB);
    --cui-gemini-border: linear-gradient(125deg, #2563EB 0%, #DC2626 34%, #D97706 66%, #16A34A 100%);
    --cui-gemini-border-soft: linear-gradient(125deg, rgba(37, 99, 235, 0.36) 0%, rgba(220, 38, 38, 0.28) 34%, rgba(217, 119, 6, 0.28) 66%, rgba(22, 163, 74, 0.34) 100%);
    --cui-prism-btn-grad: linear-gradient(135deg, #2563EB 0%, #3B82F6 60%, #16A34A 100%);
    --cui-prism-rim-accent: #2563EB;
    --cui-prism-card-accent: #2563EB;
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
    --dnb-head-tint: rgba(37, 99, 235, 0.05);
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
    --dnb-switch-off: #CBD7EB;
    --dnb-canvas-pattern: prism;
    --dnb-canvas-surface-alpha: 1;
    --dnb-canvas-bg: #E8EFFB;
    --dnb-canvas-line: #5B76A8;
    --dnb-canvas-label: #131C2E;
    --dnb-canvas-label-meta: #455470;
    --dnb-canvas-focus: #2563EB;
    --dnb-canvas-glow-a: rgba(37, 99, 235, 0.10);
    --dnb-canvas-glow-b: rgba(22, 163, 74, 0.10);
    --dnb-canvas-border: rgba(37, 99, 235, 0.24);
    --dnb-canvas-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.07);
    --dnb-canvas-bg-image: linear-gradient(90deg, transparent 0%, rgba(37, 99, 235, 0.72) 15%, rgba(220, 38, 38, 0.62) 40%, rgba(217, 119, 6, 0.56) 65%, rgba(22, 163, 74, 0.64) 85%, transparent 100%), linear-gradient(112deg, transparent 16%, rgba(37, 99, 235, 0.08) 32%, rgba(220, 38, 38, 0.05) 46%, rgba(217, 119, 6, 0.045) 60%, rgba(22, 163, 74, 0.06) 72%, transparent 86%), radial-gradient(70% 56% at 12% 2%, var(--dnb-canvas-glow-a), transparent 72%), radial-gradient(64% 56% at 90% 92%, var(--dnb-canvas-glow-b), transparent 72%), radial-gradient(120% 80% at 50% 50%, transparent 58%, rgba(37, 99, 235, 0.03) 100%);
    --dnb-canvas-bg-size: 100% 1.5px, 100% 100%, 100% 100%, 100% 100%, 100% 100%;
    --dnb-canvas-bg-pos: 0 0, 0 0, 0 0, 0 0, 0 0;
    --dnb-canvas-bg-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat;
    --dnb-canvas-float-bg: rgba(244, 248, 254, 0.92);
    --dnb-canvas-float-border: rgba(37, 99, 235, 0.24);
    --dnb-canvas-float-text: #131C2E;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    background: radial-gradient(56% 44% at 14% 8%, rgba(37, 99, 235, 0.075), transparent 68%), radial-gradient(46% 38% at 88% 88%, rgba(22, 163, 74, 0.065), transparent 62%), var(--cui-panel);
    box-shadow: ${CUI_PRISM_LIGHT.shadow};
  }

  /* Shell D: Optical Instrument Three-Zone Frame with Smooth Crystal Facets */
  .cui-prm-shell {
    position: relative;
    flex-direction: column;
    background: var(--cui-panel);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"]:not([data-dnb-skin="custom"]):not([data-cui-host-glass="1"]) .cui-prm-main {
    background-color: var(--cui-panel);
    background-image: linear-gradient(112deg, transparent 20%, rgba(66, 133, 244, 0.048) 36%, rgba(234, 67, 53, 0.026) 48%, rgba(251, 188, 5, 0.022) 60%, rgba(52, 168, 83, 0.036) 72%, transparent 82%), radial-gradient(54% 44% at 16% 12%, rgba(66, 133, 244, 0.085), transparent 68%), radial-gradient(50% 42% at 88% 86%, rgba(52, 168, 83, 0.068), transparent 68%);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"]:not([data-dnb-skin="custom"]):not([data-cui-host-glass="1"]) .cui-prm-main {
    background-color: var(--cui-panel);
    background-image: linear-gradient(112deg, transparent 20%, rgba(37, 99, 235, 0.045) 36%, rgba(220, 38, 38, 0.025) 48%, rgba(217, 119, 6, 0.022) 60%, rgba(22, 163, 74, 0.032) 72%, transparent 82%), radial-gradient(54% 44% at 16% 12%, rgba(37, 99, 235, 0.07), transparent 68%), radial-gradient(50% 42% at 88% 86%, rgba(22, 163, 74, 0.055), transparent 68%);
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
  .cui-prm-rail-btn > svg {
    position: relative;
    z-index: 1;
  }
  .cui-prm-rail-btn > .cui-rail-cnt {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 2;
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
    overflow: hidden;
    z-index: 0;
    pointer-events: none;
    background: rgba(255, 255, 255, 0.072);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16);
  }
  .cui-prm-glide::before {
    content: "";
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    width: 2px;
    background: var(--cui-prism-grad);
  }
  html[data-ds-theme-source="light"] .cui-prm-glide {
    background: color-mix(in srgb, var(--cui-prism-rim-accent, #2563EB) 12%, transparent);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.90);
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
    grid-template-columns: repeat(var(--cui-seg-cols, 2), minmax(0, 1fr));
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    overflow: hidden;
  }
  .cui-prm-seg .cui-seg-btn {
    position: relative;
    border-radius: 0;
    border: none;
    height: 29px;
  }
  .cui-prm-seg .cui-seg-btn:not(:last-child) {
    border-right: 1px solid var(--cui-border);
  }
  .cui-prm-seg .cui-seg-btn:hover:not([data-active="1"]) {
    background: color-mix(in srgb, var(--cui-card-hover) 55%, transparent);
  }
  .cui-prm-seg .cui-seg-btn:active {
    transform: none;
  }
  .cui-prm-seg .cui-seg-btn[data-active="1"] {
    background: var(--cui-card-hover);
    color: var(--cui-text);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
  }
  .cui-prm-seg .cui-seg-btn[data-active="1"]::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad);
    opacity: 0.85;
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
  .cui-prm-cell:last-child,
  .cui-prm-cell:nth-child(odd):nth-last-child(2) {
    border-bottom: none;
  }
  .cui-prm-matrix > :first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
    border-right: none;
    border-bottom: 1px solid var(--cui-border);
  }
  .cui-prm-matrix > :first-child:nth-last-child(odd) ~ .cui-prm-cell:nth-child(even) {
    border-right: 1px solid var(--cui-border);
  }
  .cui-prm-matrix > :first-child:nth-last-child(odd) ~ .cui-prm-cell:nth-child(odd) {
    border-right: none;
  }
  .cui-prm-matrix > :first-child:nth-last-child(odd) ~ .cui-prm-cell:nth-last-child(-n+2) {
    border-bottom: none;
  }
  .cui-prm-cell:hover {
    background: var(--cui-card-hover);
  }
  .cui-prm-cell[data-active="1"] {
    background: linear-gradient(var(--cui-card-hover), var(--cui-card-hover)) padding-box;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cui-prism-rim-accent, #4285F4) 48%, transparent);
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
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cui-prism-rim-accent, #2563EB) 48%, transparent);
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
    background: var(--cui-card);
    border: 1px solid var(--cui-border-strong);
    box-shadow: var(--cui-bevel);
    transition: border-color 160ms ease, box-shadow 160ms ease;
  }
  .cui-prm-rim:is(:hover, :focus-within) {
    background: linear-gradient(var(--cui-card), var(--cui-card)) padding-box, var(--cui-prism-grad) border-box;
    border-color: transparent;
    box-shadow: var(--cui-bevel), 0 0 14px rgba(66, 133, 244, 0.20), 0 0 10px rgba(52, 168, 83, 0.14);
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
    overflow: visible;
    z-index: 30;
  }
  .cui-prm-composer-wrap > .dnb-sec-bar {
    border-radius: 7px;
  }
  .cui-prm-composer-wrap .dnb-composer {
    background: transparent;
    border-top: none;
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
    gap: 8px;
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-faint);
    overflow: hidden;
  }
  .cui-prm-status-left,
  .cui-prm-status-right {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .cui-prm-status-page {
    color: var(--cui-muted);
    white-space: nowrap;
    flex-shrink: 0;
  }
  .cui-prm-status-sep {
    opacity: 0.45;
    flex-shrink: 0;
  }
  .cui-prm-status-btn,
  .cui-prm-status-state {
    border: none;
    background: transparent;
    padding: 1px 5px;
    border-radius: 3px;
    color: var(--cui-muted);
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition: background 120ms ease, color 120ms ease;
  }
  .cui-prm-status-btn:hover,
  .cui-prm-status-state:hover {
    background: var(--cui-card-hover);
    color: var(--cui-text);
  }
  .cui-prm-status-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--cui-faint);
    flex-shrink: 0;
  }
  .cui-prm-status-state[data-state="on"] .cui-prm-status-dot {
    background: var(--cui-green);
  }
  .cui-prm-status-state[data-state="working"] .cui-prm-status-dot {
    background: var(--cui-accent-hi);
  }
  .cui-prm-status-state[data-state="muted"] .cui-prm-status-dot {
    background: var(--cui-amber);
  }
  .cui-prm-status-state[data-state="muted"] {
    color: var(--cui-amber);
  }
  .cui-prm-kbd {
    padding: 0 4px;
    border-radius: 3px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    font-size: 9.5px;
    color: var(--cui-muted);
    flex-shrink: 0;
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
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--cui-prism-card-accent, #4C8DF6) 22%, transparent);
  }
  [data-cui-theme="prism"] .cui-btn[data-tone="primary"],
  [data-cui-theme="prism"] .dnb-primary-btn {
    background: var(--cui-prism-btn-grad, linear-gradient(135deg, #4285F4 0%, #3B82F6 55%, #34A853 100%));
    border-color: color-mix(in srgb, var(--cui-prism-rim-accent, #4285F4) 58%, transparent);
    color: #FFFFFF;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 2px 10px rgba(66, 133, 244, 0.26), 0 0 12px rgba(52, 168, 83, 0.16);
  }
  html[data-ds-theme-source="light"] [data-cui-theme="prism"] .cui-btn[data-tone="primary"] {
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 2px 10px rgba(37, 99, 235, 0.24);
  }
  html[data-ds-theme-source="light"] [data-cui-theme="prism"] .dnb-primary-btn {
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 2px 10px color-mix(in srgb, var(--cui-prism-card-accent, #4B79D6) 26%, transparent);
  }

`
