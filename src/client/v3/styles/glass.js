/**
 * src/client/v3/styles/glass.js — Frosted Mist ('glass') Visual Architecture
 */
import { CUI_THEMES } from '../themes.js'

const CUI_CODEX_THEME = CUI_THEMES['glass']
const CUI_CODEX_DARK = CUI_CODEX_THEME.dark
const CUI_CODEX_LIGHT = CUI_CODEX_THEME.light

export const CSS_CUI_GLASS = `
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

    --cui-mica-card: rgb(18 25 38 / min(.66, calc(var(--dsh-skin-bubble-alpha, .52) * .72)));
    --cui-mica-card-raised: rgb(23 32 48 / min(.74, calc(var(--dsh-skin-bubble-alpha, .52) * .84)));
    --cui-mica-rim: rgba(206, 226, 248, 0.22);
    --cui-mica-rim-soft: rgba(206, 226, 248, 0.14);
    --cui-mica-edge: inset 0 1px 0 rgba(255, 255, 255, 0.16), inset 0 -1px 0 rgba(255, 255, 255, 0.03);
    --cui-mica-drop: 0 2px 6px rgba(2, 8, 18, 0.28), 0 12px 28px rgba(2, 8, 18, 0.36);
    --cui-mica-hover: rgba(168, 208, 238, 0.09);
    --cui-mica-active: rgba(86, 180, 211, 0.16);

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
    --dnb-popover: #151E2B;
    --dnb-border: var(--cui-border-strong);
    --dnb-border-strong: rgba(206, 226, 248, 0.22);
    --dnb-text: var(--cui-text);
    --dnb-text-2: var(--cui-muted);
    --dnb-text-3: var(--cui-faint);
    --dnb-accent: var(--cui-accent);
    --dnb-accent-soft: var(--cui-accent-soft);
    --dnb-primary-bg: #F1F5FA;
    --dnb-primary-bg-hover: #DCE6F2;
    --dnb-primary-fg: #0D121B;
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
    --dnb-canvas-pattern: mica;
    --dnb-canvas-surface-alpha: 0.82;
    --dnb-canvas-bg: rgba(16, 24, 38, 0.68);
    --dnb-canvas-line: #7EA8C8;
    --dnb-canvas-label: #F1F5FA;
    --dnb-canvas-label-meta: #9BA9BE;
    --dnb-canvas-focus: #7CCCE6;
    --dnb-canvas-glow-a: rgba(86, 180, 211, 0.17);
    --dnb-canvas-glow-b: rgba(154, 136, 214, 0.14);
    --dnb-canvas-border: rgba(206, 226, 248, 0.24);
    --dnb-canvas-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), inset 0 -1px 0 rgba(255, 255, 255, 0.05), 0 10px 26px rgba(3, 8, 18, 0.34);
    --dnb-canvas-bg-image: linear-gradient(90deg, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0.16)), linear-gradient(132deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.05) 36%, rgba(86, 180, 211, 0.07) 58%, rgba(255, 255, 255, 0.04) 100%), radial-gradient(66% 56% at 14% 12%, var(--dnb-canvas-glow-a), transparent 72%), radial-gradient(58% 50% at 88% 88%, var(--dnb-canvas-glow-b), transparent 70%);
    --dnb-canvas-bg-size: 100% 1.5px, 100% 100%, 100% 100%, 100% 100%;
    --dnb-canvas-bg-pos: 0 0, 0 0, 0 0, 0 0;
    --dnb-canvas-bg-repeat: no-repeat, no-repeat, no-repeat, no-repeat;
    --dnb-canvas-float-bg: rgba(22, 30, 44, 0.78);
    --dnb-canvas-float-border: rgba(206, 226, 248, 0.22);
    --dnb-canvas-float-text: #F1F5FA;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    letter-spacing: -0.006em;
    background: rgb(16 23 36 / min(.68, calc(var(--dsh-skin-bubble-alpha, .52) * .60))) !important;
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 18px)) saturate(1.38) !important;
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 18px)) saturate(1.38) !important;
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

    --cui-mica-card: rgb(250 252 255 / min(.72, calc(var(--dsh-skin-bubble-alpha, .58) * 1.12)));
    --cui-mica-card-raised: rgb(253 254 255 / min(.80, calc(var(--dsh-skin-bubble-alpha, .58) * 1.24)));
    --cui-mica-rim: rgba(255, 255, 255, 0.86);
    --cui-mica-rim-soft: rgba(54, 78, 110, 0.14);
    --cui-mica-edge: inset 0 1px 0 rgba(255, 255, 255, 0.94), inset 0 -1px 0 rgba(54, 78, 110, 0.06);
    --cui-mica-drop: 0 2px 6px rgba(24, 38, 62, 0.05), 0 10px 26px rgba(24, 38, 62, 0.08);
    --cui-mica-hover: rgba(46, 111, 142, 0.08);
    --cui-mica-active: rgba(46, 111, 142, 0.14);

    --dnb-skin-bg: var(--cui-panel);
    --dnb-bg: var(--cui-panel);
    --dnb-surface: var(--cui-mica-card-raised);
    --dnb-surface-2: var(--cui-well);
    --dnb-surface-sub: var(--cui-well);
    --dnb-head-tint: rgba(34, 52, 78, 0.04);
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
    --dnb-primary-bg: #1D3548;
    --dnb-primary-bg-hover: #274760;
    --dnb-primary-fg: #F7FAFC;
    --dnb-sage: var(--cui-green);
    --dnb-sage-soft: var(--cui-green-soft);
    --dnb-coral: var(--cui-red);
    --dnb-coral-soft: var(--cui-red-soft);
    --dnb-amber: var(--cui-amber);
    --dnb-amber-soft: var(--cui-amber-soft);
    --dnb-switch-on: var(--cui-accent);
    --dnb-switch-off: #CBD6E2;
    --dnb-canvas-pattern: mica;
    --dnb-canvas-surface-alpha: 0.84;
    --dnb-canvas-bg: rgba(235, 240, 246, 0.72);
    --dnb-canvas-line: #5D7692;
    --dnb-canvas-label: #172334;
    --dnb-canvas-label-meta: #4D5E74;
    --dnb-canvas-focus: #2E6F8E;
    --dnb-canvas-glow-a: rgba(255, 255, 255, 0.68);
    --dnb-canvas-glow-b: rgba(46, 111, 142, 0.13);
    --dnb-canvas-border: rgba(54, 78, 110, 0.18);
    --dnb-canvas-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85), inset 0 -1px 0 rgba(54, 78, 110, 0.08), 0 8px 24px rgba(24, 38, 62, 0.08);
    --dnb-canvas-bg-image: linear-gradient(90deg, rgba(255, 255, 255, 0.88), rgba(255, 255, 255, 0.64)), linear-gradient(132deg, rgba(255, 255, 255, 0.62) 0%, rgba(242, 246, 251, 0.34) 40%, rgba(214, 232, 244, 0.18) 70%, rgba(248, 242, 246, 0.24) 100%), radial-gradient(66% 56% at 14% 10%, var(--dnb-canvas-glow-a), transparent 70%), radial-gradient(60% 52% at 88% 88%, var(--dnb-canvas-glow-b), transparent 70%);
    --dnb-canvas-bg-size: 100% 1.5px, 100% 100%, 100% 100%, 100% 100%;
    --dnb-canvas-bg-pos: 0 0, 0 0, 0 0, 0 0;
    --dnb-canvas-bg-repeat: no-repeat, no-repeat, no-repeat, no-repeat;
    --dnb-canvas-float-bg: rgba(250, 252, 255, 0.88);
    --dnb-canvas-float-border: rgba(54, 78, 110, 0.16);
    --dnb-canvas-float-text: #172334;
    --dnb-canvas-3d-bg: radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%);
    background: rgb(233 238 244 / min(.84, calc(var(--dsh-skin-bubble-alpha, .58) * .96))) !important;
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 18px)) saturate(1.36) !important;
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 18px)) saturate(1.36) !important;
    box-shadow: ${CUI_CODEX_LIGHT.shadow} !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"].dnb-main {
    background: transparent !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }

  /* Shell C: Opal-Mist Three Floating Islands synced with DSH skin center blur/alpha */
  .cui-cdx-shell {
    background: radial-gradient(64% 48% at 14% 8%, rgba(124, 152, 224, 0.15), transparent 68%), radial-gradient(58% 50% at 88% 90%, rgba(86, 180, 211, 0.15), transparent 66%), linear-gradient(150deg, rgba(12, 17, 26, 0.92) 0%, rgba(16, 23, 36, 0.88) 54%, rgba(19, 19, 32, 0.92) 100%);
    padding: 8px 8px 0 8px;
    gap: 8px;
  }
  html[data-ds-theme-source="light"] .cui-cdx-shell {
    background: radial-gradient(62% 48% at 12% 8%, rgba(244, 214, 200, 0.34), transparent 66%), radial-gradient(58% 52% at 88% 88%, rgba(176, 218, 234, 0.38), transparent 68%), linear-gradient(150deg, rgba(235, 239, 246, 0.86) 0%, rgba(231, 239, 244, 0.82) 52%, rgba(239, 234, 243, 0.86) 100%);
  }
  .cui-cdx-shell .cui-rail {
    width: 46px;
    padding: 8px 0;
    gap: 4px;
    border-radius: 14px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card);
    backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 14px), 16px)) saturate(1.42);
    -webkit-backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 14px), 16px)) saturate(1.42);
    box-shadow: var(--cui-mica-edge), var(--cui-mica-drop);
  }
  html[data-ds-theme-source="light"] .cui-cdx-shell .cui-rail {
    border-color: rgba(255, 255, 255, 0.72);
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
    background: rgba(86, 180, 211, 0.18);
    border: none;
    color: #F1F5FA;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 0 0 1px rgba(124, 204, 230, 0.34);
  }
  html[data-ds-theme-source="light"] .cui-cdx-shell .cui-rail-btn[data-active="1"] {
    background: rgba(46, 111, 142, 0.13);
    border: none;
    color: #172334;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.85), 0 0 0 1px rgba(46, 111, 142, 0.20);
  }
  .cui-cdx-shell .cui-rail-btn[data-active="1"] .cui-rail-cnt {
    background: rgba(255, 255, 255, 0.16);
    border-color: rgba(255, 255, 255, 0.22);
    color: #F1F5FA;
  }
  html[data-ds-theme-source="light"] .cui-cdx-shell .cui-rail-btn[data-active="1"] .cui-rail-cnt {
    background: rgba(46, 111, 142, 0.13);
    border-color: rgba(46, 111, 142, 0.26);
    color: #172334;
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
    border-radius: 13px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card-raised);
    backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 14px), 16px)) saturate(1.42);
    -webkit-backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 14px), 16px)) saturate(1.42);
    box-shadow: var(--cui-mica-edge), 0 4px 14px rgba(0, 0, 0, 0.16);
  }
  html[data-ds-theme-source="light"] .cui-cdx-float-bar {
    border-color: rgba(255, 255, 255, 0.78);
    box-shadow: var(--cui-mica-edge), 0 2px 10px rgba(24, 38, 62, 0.06);
  }
  .cui-cdx-float-stage {
    position: relative;
    isolation: isolate;
    border-radius: 13px;
    border: 1px solid var(--cui-mica-rim-soft);
    background-color: var(--cui-mica-card-raised);
    background-image: linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(255, 255, 255, 0.02) 38%, rgba(86, 180, 211, 0.03) 100%);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    box-shadow: var(--cui-mica-edge), var(--cui-mica-drop);
  }
  .cui-cdx-float-stage::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    z-index: 0;
    pointer-events: none;
    backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 14px), 16px)) saturate(1.32);
    -webkit-backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 14px), 16px)) saturate(1.32);
  }
  .cui-cdx-float-stage > .cui-stage,
  .cui-cdx-float-stage > .cui-top-alerts-zone,
  .cui-cdx-float-stage > .cui-banner {
    position: relative;
    z-index: 1;
  }
  html[data-ds-theme-source="light"] .cui-cdx-float-stage {
    border-color: rgba(255, 255, 255, 0.78);
    background-image: linear-gradient(135deg, rgba(255, 255, 255, 0.56) 0%, rgba(255, 255, 255, 0.16) 44%, rgba(208, 228, 242, 0.12) 100%);
  }
  [data-cui-theme="glass"] .cui-stage {
    padding: 12px 14px 64px;
  }
  [data-cui-theme="glass"] .cui-stage::-webkit-scrollbar-thumb {
    background: #1E2938;
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .cui-stage::-webkit-scrollbar-thumb {
    background: rgba(30, 58, 92, 0.26);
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
  [data-cui-theme="glass"] .cui-head-ver {
    height: 22px;
    padding: 0 7px;
    border-radius: 6px;
  }
  [data-cui-theme="glass"] .cui-sq-btn {
    width: 26px;
    height: 26px;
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
    height: 26px;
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
    grid-template-columns: repeat(var(--cui-seg-cols, 2), minmax(0, 1fr));
    gap: 3px;
    padding: 3px;
    border-radius: 10px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border-strong);
  }
  html[data-ds-theme-source="light"] .cui-cdx-seg {
    background: #E2E9F1;
  }
  .cui-cdx-seg .cui-seg-btn {
    border-radius: 7px;
    font-weight: 500;
  }
  .cui-cdx-seg .cui-seg-btn[data-active="1"] {
    background: #1E283A;
    border-color: rgba(206, 226, 248, 0.18);
    color: #F1F5FA;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.30);
  }
  html[data-ds-theme-source="light"] .cui-cdx-seg .cui-seg-btn[data-active="1"] {
    background: #F7FAFC;
    border-color: rgba(255, 255, 255, 0.85);
    color: #172334;
    box-shadow: 0 1px 3px rgba(24, 38, 62, 0.08);
  }

  /* Codex Section Card, 2-Column Theme Cubes & Mica Layer Preview */
  .cui-cdx-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px 15px;
    border-radius: 12px;
    background: var(--cui-mica-card-raised);
    border: 1px solid var(--cui-mica-rim-soft);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    contain: layout style;
    box-shadow: var(--cui-mica-edge), var(--cui-bevel);
  }
  html[data-ds-theme-source="light"] .cui-cdx-section {
    box-shadow: 0 1px 2px rgba(15, 34, 58, 0.04), inset 0 1px 0 rgba(250, 253, 255, 0.58);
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
  .cui-cdx-cube-grid > :first-child:nth-last-child(odd) {
    grid-column: 1 / -1;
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
    background: rgba(253, 254, 255, 0.72);
    border-color: rgba(54, 78, 110, 0.14);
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

  .cui-cdx-mica-preview {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-cdx-mica-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-cdx-mica-label {
    font-size: 11px;
    font-weight: 500;
    color: var(--cui-muted);
  }
  .cui-cdx-mica-badge {
    font-size: 10px;
    color: var(--cui-faint);
    font-family: var(--cui-font-mono);
  }
  .cui-cdx-mica-stage {
    padding: 10px;
    border-radius: 10px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: radial-gradient(65% 80% at 15% 20%, rgba(124, 152, 224, 0.20), transparent 65%), radial-gradient(58% 72% at 88% 82%, rgba(86, 180, 211, 0.18), transparent 62%), var(--cui-well);
    display: flex;
    align-items: stretch;
    gap: 7px;
  }
  html[data-ds-theme-source="light"] .cui-cdx-mica-stage {
    background: radial-gradient(65% 80% at 15% 20%, rgba(244, 214, 200, 0.42), transparent 65%), radial-gradient(58% 72% at 88% 82%, rgba(176, 218, 234, 0.42), transparent 62%), #E2E9F1;
  }
  .cui-cdx-mica-rail {
    width: 18px;
    border-radius: 7px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card);
    padding: 6px 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    box-shadow: var(--cui-mica-edge);
  }
  .cui-cdx-mica-rail-dot {
    width: 6px;
    height: 6px;
    border-radius: 2.5px;
    background: var(--cui-border-strong);
  }
  .cui-cdx-mica-rail-dot.is-on {
    background: var(--cui-accent);
  }
  .cui-cdx-mica-col {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-cdx-mica-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 9px;
    border-radius: 8px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card-raised);
    font-size: 10.5px;
    color: var(--cui-muted);
    box-shadow: var(--cui-mica-edge);
  }
  .cui-cdx-mica-live-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--cui-green);
    flex-shrink: 0;
  }
  .cui-cdx-mica-card {
    padding: 8px 10px;
    border-radius: 9px;
    border: 1px solid var(--cui-mica-rim-soft);
    background: var(--cui-mica-card-raised);
    box-shadow: var(--cui-mica-edge);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-cdx-mica-lines {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cui-cdx-mica-line {
    display: block;
    height: 4px;
    border-radius: 3px;
    background: var(--cui-border-strong);
  }
  .cui-cdx-mica-line.is-title {
    width: 64%;
  }
  .cui-cdx-mica-line.is-sub {
    width: 42%;
    opacity: 0.65;
  }
  .cui-cdx-mica-cta {
    flex-shrink: 0;
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--dnb-primary-bg);
    color: var(--dnb-primary-fg);
    font-size: 10px;
    font-weight: 600;
  }

  /* Codex List Cards + Terminal Header Inspector Pane */
  .cui-cdx-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-cdx-card {
    border-radius: 11px;
    background: rgb(22 30 44 / min(.72, calc(var(--dsh-skin-bubble-alpha, .52) * .80)));
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    contain: layout style;
    border: 1px solid var(--cui-mica-rim-soft);
    box-shadow: var(--cui-mica-edge);
    overflow: hidden;
    transition: border-color 140ms ease, background 140ms ease, box-shadow 140ms ease;
  }
  .cui-cdx-card:hover {
    border-color: var(--cui-mica-rim);
  }
  html[data-ds-theme-source="light"] .cui-cdx-card {
    background: rgb(252 253 255 / min(.78, calc(var(--dsh-skin-bubble-alpha, .58) * 1.18)));
    border-color: rgba(255, 255, 255, 0.80);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 1px 3px rgba(24, 38, 62, 0.06), 0 4px 12px rgba(24, 38, 62, 0.04);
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
    background: rgba(30, 58, 92, 0.035);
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
    border: 1px solid rgba(206, 226, 248, 0.30);
    background: rgb(18 25 38 / max(.86, min(.94, calc(var(--dsh-skin-bubble-alpha, .52) * 1.45))));
    backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 14px), 16px)) saturate(1.3);
    -webkit-backdrop-filter: blur(min(var(--dsh-skin-bubble-blur, 14px), 16px)) saturate(1.3);
    box-shadow: var(--cui-mica-edge), 0 4px 14px rgba(0, 0, 0, 0.22);
    display: flex;
    align-items: center;
    gap: 6px;
  }
  html[data-ds-theme-source="light"] .cui-cdx-composer-pill {
    background: rgb(252 253 255 / min(.82, calc(var(--dsh-skin-bubble-alpha, .58) * 1.22)));
    border-color: rgba(255, 255, 255, 0.84);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 2px 12px rgba(24, 38, 62, 0.08);
  }
  .cui-cdx-composer-prompt {
    flex: 1 1 auto;
    min-width: 0;
    border: none;
    background: transparent;
    padding: 0;
    color: var(--cui-muted);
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
    background: #F1F5FA;
    color: #0D121B;
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
  html[data-ds-theme-source="light"] .cui-cdx-send-circle {
    background: #1D3548;
    color: #F7FAFC;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-composer {
    margin: 8px !important;
    border-radius: 16px !important;
    border: 1px solid rgba(206, 226, 248, 0.30) !important;
    background: rgb(18 25 38 / max(.86, min(.94, calc(var(--dsh-skin-bubble-alpha, .52) * 1.45)))) !important;
    backdrop-filter: blur(18px) saturate(1.42);
    -webkit-backdrop-filter: blur(18px) saturate(1.42);
    box-shadow: var(--cui-mica-edge), var(--cui-mica-drop) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-composer {
    background: rgba(252, 253, 255, 0.84) !important;
    border-color: rgba(255, 255, 255, 0.86) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 4px 16px rgba(24, 38, 62, 0.08) !important;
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
    background: #1D3548;
    border-color: #1D3548;
    color: #F7FAFC;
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
    background: #F1F5FA !important;
    border-color: #F1F5FA !important;
    color: #0D121B !important;
    font-weight: 600 !important;
    box-shadow: none !important;
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .cui-btn[data-tone="primary"] {
    background: #1D3548 !important;
    border-color: #1D3548 !important;
    color: #F7FAFC !important;
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .dnb-primary-btn {
    background: #1D3548 !important;
    border-color: #1D3548 !important;
    color: #F7FAFC !important;
  }
  [data-cui-theme="glass"] .cui-well-input,
  [data-cui-theme="glass"] .cui-well-select,
  [data-cui-theme="glass"] .cui-well-textarea {
    border-radius: 8px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-well);
    box-shadow: none;
  }
  [data-cui-theme="glass"] .cui-popover,
  [data-cui-theme="glass"] .cui-usage-popover {
    border-radius: 14px;
    backdrop-filter: blur(26px) saturate(148%);
    -webkit-backdrop-filter: blur(26px) saturate(148%);
    background: rgba(20, 28, 42, 0.88);
    border: 1px solid rgba(206, 226, 248, 0.22);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 14px 34px rgba(3, 8, 18, 0.52);
  }
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .cui-popover,
  html[data-ds-theme-source="light"] [data-cui-theme="glass"] .cui-usage-popover {
    background: rgba(251, 253, 255, 0.86);
    border: 1px solid rgba(255, 255, 255, 0.88);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 12px 30px rgba(24, 38, 62, 0.14);
  }

`
