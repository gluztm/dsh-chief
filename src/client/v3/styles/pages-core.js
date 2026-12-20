/**
 * src/client/v3/styles/pages-core.js — LeadBand, Anti-Glare Base & Theme Interior Overrides
 */
export const CSS_CUI_PAGES_CORE = `
  /* ============================================================================
   * 0. 共享内页基础与四套 CuiPageLeadBand 结构组件
   * ============================================================================ */
  .cui-page-wrap {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  /* Lead Band A: Classic Clean (硬件状态导览条 + LED 圆点) */
  .cui-pg-classic-band {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 10px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    border-left: 2.5px solid var(--cui-accent);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
  }
  .cui-pg-classic-left {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    flex-wrap: wrap;
  }
  .cui-pg-classic-led {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-accent);
    box-shadow: 0 0 6px var(--cui-accent-soft);
  }
  .cui-pg-classic-led[data-tone="ok"] {
    background: var(--cui-green);
    box-shadow: 0 0 6px var(--cui-green-soft);
  }
  .cui-pg-classic-led[data-tone="warn"] {
    background: var(--cui-amber);
    box-shadow: 0 0 6px var(--cui-amber-soft);
  }
  .cui-pg-classic-title {
    font-family: var(--cui-font-title);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-pg-classic-sub {
    font-size: 11px;
    color: var(--cui-faint);
  }
  .cui-pg-classic-meta {
    padding: 2px 7px;
    border-radius: 5px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    box-shadow: var(--cui-well-shadow);
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    color: var(--cui-cyan);
    white-space: nowrap;
    flex-shrink: 0;
  }

  /* Lead Band B: Warm Paper (零外框书卷章节题头 + 0.5px 细丝底线) */
  .cui-pg-ed-band {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    padding: 2px 2px 8px;
    border-bottom: 0.5px solid var(--cui-border);
  }
  .cui-pg-ed-main {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    flex-wrap: wrap;
  }
  .cui-pg-ed-title {
    font-family: var(--cui-font-title);
    font-size: 16px;
    font-weight: 600;
    color: var(--cui-text);
    letter-spacing: -0.015em;
  }
  .cui-pg-ed-sub {
    font-family: var(--cui-font-title);
    font-size: 12px;
    color: var(--cui-muted);
  }
  .cui-pg-ed-meta {
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    color: var(--cui-accent-hi);
    white-space: nowrap;
    flex-shrink: 0;
  }

  /* Lead Band C: Frosted Mist (云母终端区块条 + 发光立方体标识) */
  .cui-pg-cdx-band {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 11px;
    border-radius: 11px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
  }
  .cui-pg-cdx-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex-wrap: wrap;
  }
  .cui-pg-cdx-cube {
    width: 9px;
    height: 9px;
    border-radius: 2.5px;
    background: var(--cui-pg-cube, var(--cui-accent));
    box-shadow: 0 0 6px color-mix(in srgb, var(--cui-pg-cube, var(--cui-accent)) 45%, transparent);
    flex-shrink: 0;
  }
  .cui-pg-cdx-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-pg-cdx-sub {
    font-size: 11px;
    color: var(--cui-faint);
  }
  .cui-pg-cdx-meta {
    padding: 2px 7px;
    border-radius: 6px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border-strong);
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    color: var(--cui-muted);
    white-space: nowrap;
    flex-shrink: 0;
  }

  /* Lead Band D: Starlight (零缝光学蚀刻导览带 + 1.5px 四色微光线) */
  .cui-pg-prm-band {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 10px 7px;
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
  }
  .cui-pg-prm-line {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad);
    opacity: 0.88;
  }
  .cui-pg-prm-left {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    flex-wrap: wrap;
  }
  .cui-pg-prm-code {
    padding: 1px 5px;
    border-radius: 3px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    letter-spacing: 0.06em;
    color: var(--cui-accent-hi);
    flex-shrink: 0;
  }
  .cui-pg-prm-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-pg-prm-sub {
    font-size: 11px;
    color: var(--cui-faint);
  }
  .cui-pg-prm-right {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    flex-shrink: 0;
  }
  .cui-pg-prm-meta {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-muted);
    white-space: nowrap;
  }

  /* Lead Band E: Class Theme (中性卡片导览条, 无发光点与底纹) */
  .cui-pg-cls-band {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 11px;
    border-radius: 8px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
  }
  .cui-pg-cls-title {
    font-family: var(--cui-font-sans);
    font-size: 13px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-pg-cls-meta {
    padding: 2px 7px;
    border-radius: 5px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    color: var(--cui-accent-hi);
    white-space: nowrap;
    flex-shrink: 0;
  }

  /* ============================================================================
   * 1. 全域基线去白底与内页组件统一 (覆盖 legacy 硬编码 #ffffff / #eff6ff 等)
   * ============================================================================ */
  .dnb-panel.cui-v3-host .dnb-acc-card,
  .dnb-panel.cui-v3-host .dnb-acc-card[data-tone],
  .dnb-panel.cui-v3-host .dnb-acc-card.dnb-obj-card,
  .dnb-panel.cui-v3-host .dnb-acc-card.dnb-board-card,
  .dnb-panel.cui-v3-host .dnb-acc-card.dnb-handoff-card,
  .dnb-panel.cui-v3-host .dnb-acc-card.dnb-fleet-card,
  .dnb-panel.cui-v3-host .dnb-acc-card.dnb-topo-card,
  .dnb-panel.cui-v3-host .dnb-acc-card.dnb-wall-box {
    background: var(--cui-card) !important;
    background-image: none !important;
    border-color: var(--cui-border) !important;
    color: var(--cui-text);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-acc-card {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-acc-card[data-tone] {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-acc-card.dnb-obj-card {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-acc-card.dnb-board-card {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-acc-card.dnb-handoff-card {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-acc-card.dnb-qa-section {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-acc-card > .dnb-acc-head {
    background: var(--dnb-head-tint, transparent) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-acc-card[data-tone] > .dnb-acc-head {
    background: var(--dnb-head-tint, transparent) !important;
  }

  /* Settings Segmented Control Harmonization */
  .dnb-panel.cui-v3-host .dnb-seg.cui-settings-seg {
    display: grid;
    grid-template-columns: repeat(var(--cui-settings-cols, 5), minmax(0, 1fr));
    gap: 3px;
  }
  .dnb-panel.cui-v3-host .dnb-seg.cui-settings-seg.cui-prm-seg {
    padding: 0 !important;
    gap: 0 !important;
  }
  .dnb-panel.cui-v3-host .dnb-seg.cui-settings-seg .dnb-seg-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: 0;
  }
  .dnb-panel.cui-v3-host .dnb-seg.cui-settings-seg .dnb-seg-btn::after {
    display: none !important;
  }
  .dnb-panel.cui-v3-host .dnb-seg:not(.cui-ed-seg):not(.cui-cdx-seg):not(.cui-prm-seg):not(.cui-cls-seg) {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn {
    font-size: 12.5px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-seg:not(.cui-ed-seg):not(.cui-cdx-seg):not(.cui-prm-seg):not(.cui-cls-seg) {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-seg-btn {
    color: var(--cui-muted) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-seg-btn[data-active="1"] {
    background: var(--cui-card) !important;
    background-image: none !important;
    color: var(--cui-text) !important;
    border-color: var(--cui-accent-border) !important;
  }

  /* Light-Mode Non-White Surfaces Across Tasks / Flow / Peers / Boundaries / Settings / Modals */
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-stage {
    background: var(--cui-card) !important;
    background-image: none !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-stage[data-status="done"] {
    background: color-mix(in srgb, var(--cui-green) 8%, var(--cui-card)) !important;
    border-color: color-mix(in srgb, var(--cui-green) 34%, var(--cui-border)) !important;
    border-left-color: var(--cui-green) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-stage[data-status="doing"] {
    background: color-mix(in srgb, var(--cui-accent) 9%, var(--cui-card)) !important;
    border-color: var(--cui-accent-border) !important;
    border-left-color: var(--cui-accent) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-stage[data-status="blocked"] {
    background: color-mix(in srgb, var(--cui-red) 9%, var(--cui-card)) !important;
    border-color: color-mix(in srgb, var(--cui-red) 38%, var(--cui-border)) !important;
    border-left-color: var(--cui-red) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-agent-card {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-agent-card[data-status="done"] {
    background: color-mix(in srgb, var(--cui-green) 9%, var(--cui-well)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-agent-card[data-status="doing"] {
    background: color-mix(in srgb, var(--cui-accent) 9%, var(--cui-well)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-agent-card[data-status="blocked"] {
    background: color-mix(in srgb, var(--cui-red) 9%, var(--cui-well)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-task-row {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-task-row:hover {
    background: var(--cui-card-hover) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-done-fold-btn {
    background: color-mix(in srgb, var(--cui-green) 10%, var(--cui-well)) !important;
    border-color: color-mix(in srgb, var(--cui-green) 28%, var(--cui-border)) !important;
    color: var(--cui-green) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-step-kicker {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
    color: var(--cui-muted) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-count-chip[data-kind="agents"] {
    background: var(--cui-accent-soft) !important;
    border-color: var(--cui-accent-border) !important;
    color: var(--cui-accent) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-flow-count-chip[data-kind="tasks"] {
    background: color-mix(in srgb, var(--cui-magenta) 12%, var(--cui-well)) !important;
    border-color: color-mix(in srgb, var(--cui-magenta) 32%, var(--cui-border)) !important;
    color: var(--cui-magenta) !important;
  }
  .dnb-panel.cui-v3-host .dnb-canvas {
    background-color: var(--dnb-canvas-bg, var(--cui-well)) !important;
    background-image: var(--dnb-canvas-bg-image) !important;
    background-size: var(--dnb-canvas-bg-size, auto) !important;
    background-position: var(--dnb-canvas-bg-pos, 0 0) !important;
    background-repeat: var(--dnb-canvas-bg-repeat, repeat) !important;
    border-color: var(--dnb-canvas-border, var(--cui-border-strong)) !important;
    box-shadow: var(--dnb-canvas-shadow, none) !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    transition: background-color 0.2s ease, border-color 0.2s ease;
  }
  .dnb-panel.cui-v3-host .dnb-toast {
    background-color: var(--cui-card);
    background-image: none;
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host:has(.cui-blocker-bar) .dnb-toast {
    bottom: 214px;
  }
  .dnb-panel.cui-v3-host:has(.cui-quote-pill) .dnb-toast {
    bottom: 224px;
  }
  .dnb-panel.cui-v3-host:has(.cui-blocker-bar):has(.cui-quote-pill) .dnb-toast {
    bottom: 268px;
  }
  .dnb-panel.cui-v3-host:has(.dnb-extmem-float-controls) .dnb-toast {
    bottom: 228px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"]:has(.dnb-sec-bar) .dnb-toast {
    bottom: 184px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"]:has(.cui-blocker-bar) .dnb-toast {
    bottom: 242px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"]:has(.cui-quote-pill) .dnb-toast {
    bottom: 250px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"]:has(.cui-blocker-bar):has(.cui-quote-pill) .dnb-toast {
    bottom: 294px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"]:has(.dnb-extmem-float-controls) .dnb-toast {
    bottom: 244px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-toast {
    background-color: var(--cui-card);
    background-image: none;
    border-color: var(--cui-border-strong);
    color: var(--cui-text);
    box-shadow: 0 10px 26px rgba(15, 23, 42, 0.12);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-canvas {
    background-color: var(--dnb-canvas-bg, var(--cui-well)) !important;
    background-image: var(--dnb-canvas-bg-image) !important;
    background-size: var(--dnb-canvas-bg-size, auto) !important;
    background-position: var(--dnb-canvas-bg-pos, 0 0) !important;
    background-repeat: var(--dnb-canvas-bg-repeat, repeat) !important;
    border-color: var(--dnb-canvas-border, var(--cui-border-strong)) !important;
    box-shadow: var(--dnb-canvas-shadow, none) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-node[data-status="todo"] .dnb-beam-node-rect {
    fill: var(--cui-card) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-node[data-status="done"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-green) 11%, var(--cui-card)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-node[data-status="doing"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-accent) 12%, var(--cui-card)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-node[data-status="blocked"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-red) 11%, var(--cui-card)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-node[data-status="waiting"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-amber) 10%, var(--cui-card)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-agent-node[data-status="todo"] .dnb-beam-agent-rect {
    fill: var(--cui-card) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-agent-node[data-status="done"] .dnb-beam-agent-rect {
    fill: color-mix(in srgb, var(--cui-green) 10%, var(--cui-card)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-agent-node[data-status="doing"] .dnb-beam-agent-rect {
    fill: color-mix(in srgb, var(--cui-accent) 10%, var(--cui-card)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-agent-node[data-status="blocked"] .dnb-beam-agent-rect {
    fill: color-mix(in srgb, var(--cui-red) 10%, var(--cui-card)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-agent-node[data-status="waiting"] .dnb-beam-agent-rect {
    fill: color-mix(in srgb, var(--cui-amber) 10%, var(--cui-card)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-beam-drawer {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-bento-hero {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-bento-ring-tile {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }

  /* Light-Mode Non-White Surfaces for Peers, Safety, Settings & Popovers */
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-liquid-canvas {
    background: radial-gradient(56% 48% at 14% 12%, var(--dnb-canvas-glow-a, transparent), transparent 68%), linear-gradient(175deg, var(--cui-well) 0%, var(--cui-rail) 100%) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-liquid-membrane {
    background: color-mix(in srgb, var(--cui-card) 86%, transparent) !important;
    border-color: color-mix(in srgb, var(--cui-border) 50%, transparent) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-liquid-hub {
    background: var(--cui-card) !important;
    border-color: var(--cui-accent-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-liquid-lead-orb {
    background: var(--cui-card) !important;
    border-color: var(--cui-accent-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-liquid-sat-pill {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-liquid-ally-pill {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-squad-link-pill-bg {
    fill: var(--cui-card) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-dock-pill {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-dock-pill:hover {
    background: var(--cui-card-hover) !important;
    border-color: var(--cui-accent-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-dock-refresh-btn {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
    color: var(--cui-text) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-stream-box {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-stream-head {
    background: var(--cui-card) !important;
    border-bottom-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-stream-tab[data-active="1"] {
    background: var(--cui-accent-soft) !important;
    border-color: var(--cui-accent-border) !important;
    color: var(--cui-accent) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-qa-turn-box {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-turn-question {
    background: transparent !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-turn-question:hover {
    background: var(--cui-card-hover) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-turn-reply-item {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-preset-card {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-preset-card[data-active="1"] {
    background: var(--cui-accent-soft) !important;
    border-color: var(--cui-accent-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-ledger-chip {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-wall-item {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-safety-banner {
    background: color-mix(in srgb, var(--cui-green) 11%, var(--cui-card)) !important;
    border-color: color-mix(in srgb, var(--cui-green) 36%, var(--cui-border)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-safety-banner[data-off="1"] {
    background: color-mix(in srgb, var(--cui-amber) 12%, var(--cui-card)) !important;
    border-color: color-mix(in srgb, var(--cui-amber) 38%, var(--cui-border)) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-bound-quickbar {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-skin-card {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-diy-dropzone {
    background: var(--cui-well) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-diy-preview {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-menu {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-more-menu {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-perm-pop {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-tactical-pop {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-sec-shell {
    background: var(--cui-well) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-pill {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
    color: var(--cui-text) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-pill:hover {
    background: var(--cui-card-hover) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-mini-btn {
    background: var(--cui-card) !important;
    border-color: var(--cui-border) !important;
    color: var(--cui-text) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-star-btn {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }

  /* ============================================================================
   * 2. THEME A: 原生简约 ('slate' & 'custom-diy') 全内页硬件压痕精装
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-bento-hero {
    border-radius: 7px !important;
    border: 1px solid var(--cui-border) !important;
    border-left: 2px solid var(--cui-accent) !important;
    box-shadow: var(--cui-bevel) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-acc-card[data-tone="emerald"],
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-acc-card[data-tone="cyan"] {
    border-left-color: var(--cui-cyan) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-acc-card[data-tone="amber"] {
    border-left-color: var(--cui-amber) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-acc-card[data-tone="rose"],
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-acc-card.dnb-wall-box {
    border-left-color: var(--cui-red) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-six-row,
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-editorial-goal {
    border-radius: 6px !important;
    background: var(--cui-well) !important;
    border: 1px solid var(--cui-border) !important;
    box-shadow: var(--cui-well-shadow) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-qa-turn-box {
    border-radius: 7px !important;
    margin: 6px 8px !important;
    padding: 8px 10px !important;
    border: 1px solid var(--cui-border) !important;
    background: var(--cui-well) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-turn-reply-item {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
    background: var(--cui-card) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-sec-shell {
    border-radius: 7px !important;
    background: var(--cui-well) !important;
    border: 1px solid var(--cui-border-strong) !important;
    box-shadow: var(--cui-well-shadow) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-sec-send {
    border-radius: 6px !important;
    background: linear-gradient(180deg, var(--cui-accent-hi) 0%, var(--cui-accent) 100%) !important;
    color: #FFFFFF !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-flow-stage,
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-beam-drawer,
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-canvas {
    border-radius: 7px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-preset-card,
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-ledger-chip,
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-safety-banner,
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-bound-quickbar {
    border-radius: 6px !important;
  }

  /* ============================================================================
   * 3. THEME B: 温润纸感 ('linen') 去框化书卷编辑流精装
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card[data-tone],
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-obj-card,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-board-card,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-handoff-card,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-wall-box,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-qa-section {
    background: transparent !important;
    background-image: none !important;
    border: none !important;
    border-radius: 0 !important;
    border-top: 0.5px solid var(--cui-border) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
    box-shadow: none !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card {
    background: transparent !important;
    border: none !important;
    border-top: 0.5px solid var(--cui-border) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card[data-tone] {
    background: transparent !important;
    border: none !important;
    border-top: 0.5px solid var(--cui-border) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-obj-card {
    background: transparent !important;
    border: none !important;
    border-top: 0.5px solid var(--cui-border) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-board-card {
    background: transparent !important;
    border: none !important;
    border-top: 0.5px solid var(--cui-border) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-handoff-card {
    background: transparent !important;
    border: none !important;
    border-top: 0.5px solid var(--cui-border) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-card.dnb-qa-section {
    background: transparent !important;
    border: none !important;
    border-top: 0.5px solid var(--cui-border) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-head {
    background: transparent !important;
    padding: 8px 2px !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-head {
    background: transparent !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-body {
    padding-left: 2px !important;
    padding-right: 2px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-title {
    font-family: var(--cui-font-title) !important;
    font-size: 14px !important;
    font-weight: 600 !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-editorial-goal {
    border: none !important;
    border-left: 2.5px solid var(--cui-accent) !important;
    border-radius: 0 !important;
    background: color-mix(in srgb, var(--cui-accent) 7%, transparent) !important;
    padding: 8px 12px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-editorial-goal-text,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-bento-goal-text {
    font-family: var(--cui-font-title) !important;
    line-height: 1.65 !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-six-brief {
    display: flex !important;
    flex-direction: column !important;
    gap: 0 !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-six-row {
    background: transparent !important;
    border: none !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
    border-radius: 0 !important;
    padding: 7px 2px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-qa-turn-box {
    background: transparent !important;
    border: none !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
    border-radius: 0 !important;
    padding: 10px 2px !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-qa-turn-box {
    background: transparent !important;
    border: none !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-turn-replies {
    border-left: 2px solid var(--cui-accent) !important;
    padding-left: 12px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-turn-reply-item {
    background: transparent !important;
    border: none !important;
    border-radius: 0 !important;
    padding: 5px 2px !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-turn-reply-item {
    background: transparent !important;
    border: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-sec-chip {
    border-radius: 999px !important;
    background: transparent !important;
    border: 0.5px solid var(--cui-border-strong) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-sec-chip[data-active="1"] {
    background: var(--cui-accent-soft) !important;
    border-color: var(--cui-accent-border) !important;
    color: var(--cui-accent-hi) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-sec-shell {
    border-radius: 12px !important;
    background: transparent !important;
    border: none !important;
    box-shadow: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-sec-send {
    border-radius: 10px !important;
    background: var(--cui-accent) !important;
    color: #FFFFFF !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-plus-btn:hover {
    border-color: var(--cui-accent-border) !important;
    color: var(--cui-accent-hi) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-plus-btn[data-active="1"] {
    border-color: var(--cui-accent-border) !important;
    background: var(--cui-accent-soft) !important;
    color: var(--cui-accent-hi) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-bento-hero {
    border: 0.5px solid var(--cui-border-strong) !important;
    border-radius: 14px !important;
    background: var(--cui-card) !important;
    box-shadow: var(--cui-ed-shadow) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-bento-title {
    font-family: var(--cui-font-title) !important;
    font-size: 14px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-flow-stage {
    border-radius: 0 !important;
    border: none !important;
    border-left: 2.5px solid var(--cui-border-strong) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
    background: transparent !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-flow-stage {
    background: transparent !important;
    border: none !important;
    border-left: 2.5px solid var(--cui-border-strong) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-flow-stage[data-status="doing"] {
    border-left-color: var(--cui-accent) !important;
    background: color-mix(in srgb, var(--cui-accent) 6%, transparent) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-flow-stage[data-status="doing"] {
    border-left-color: var(--cui-accent) !important;
    background: color-mix(in srgb, var(--cui-accent) 7%, transparent) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-flow-stage[data-status="done"] {
    border-left-color: var(--cui-green) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-flow-stage[data-status="blocked"] {
    border-left-color: var(--cui-red) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-beam-drawer {
    border: none !important;
    border-left: 2.5px solid var(--cui-accent) !important;
    border-radius: 0 !important;
    background: color-mix(in srgb, var(--cui-accent) 6%, var(--cui-card)) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-canvas {
    border-radius: 12px !important;
    border: 1px solid var(--cui-border-strong) !important;
    outline: 1px solid color-mix(in srgb, var(--dnb-canvas-line) 22%, transparent);
    outline-offset: -9px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-liquid-canvas {
    border-radius: 14px !important;
    border: 0.5px solid var(--cui-border-strong) !important;
    background: linear-gradient(175deg, var(--cui-rail) 0%, var(--cui-panel) 100%) !important;
    box-shadow: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-liquid-membrane {
    border-radius: 12px !important;
    border: 0.5px solid var(--cui-border) !important;
    background: color-mix(in srgb, var(--cui-card) 82%, transparent) !important;
    box-shadow: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-liquid-hub,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-liquid-lead-orb,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-liquid-sat-pill,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-liquid-ally-pill {
    border-radius: 12px !important;
    border: 0.5px solid var(--cui-border-strong) !important;
    box-shadow: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-safety-banner,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-bound-quickbar {
    border-radius: 12px !important;
    border: 0.5px solid var(--cui-border-strong) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-wall-item {
    border-radius: 0 !important;
    border: none !important;
    border-left: 2px solid var(--cui-red) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
    background: transparent !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-wall-item {
    background: transparent !important;
    border: none !important;
    border-left: 2px solid var(--cui-red) !important;
    border-bottom: 0.5px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-preset-card,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-ledger-chip {
    border-radius: 12px !important;
    border: 0.5px solid var(--cui-border) !important;
    background: var(--cui-card) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-preset-card[data-active="1"] {
    border-color: var(--cui-accent-border) !important;
    box-shadow: inset 0 -2px 0 var(--cui-accent) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-budget-fill {
    background: var(--cui-accent) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-seg-btn {
    font-family: var(--cui-font-sans) !important;
    font-variant-numeric: tabular-nums;
    font-size: 13px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-doc-summary {
    font-family: var(--cui-font-sans);
    font-variant-numeric: tabular-nums;
    font-size: 12.5px;
    line-height: 1.58;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-msg-body,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-msg-text,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-turn-reply-item,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-qa-q,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-sub {
    font-family: var(--cui-font-sans) !important;
    font-variant-numeric: tabular-nums;
    line-height: 1.65;
  }

  /* ============================================================================
   * 4. THEME C: 晨雾琉璃 ('glass') 云母玻璃与终端舱内页精装
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card[data-tone],
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-wall-box {
    border-radius: 12px !important;
    border: 1px solid var(--cui-mica-rim-soft) !important;
    background: var(--cui-mica-card-raised) !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    box-shadow: var(--cui-mica-edge), 0 4px 16px rgba(2, 14, 10, 0.16) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card {
    background: var(--cui-mica-card-raised) !important;
    border-color: var(--cui-mica-rim-soft) !important;
    box-shadow: var(--cui-mica-edge), 0 3px 14px rgba(14, 46, 34, 0.06) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card[data-tone] {
    background: var(--cui-mica-card-raised) !important;
    border-color: var(--cui-mica-rim-soft) !important;
    box-shadow: var(--cui-mica-edge), 0 3px 14px rgba(14, 46, 34, 0.06) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-obj-card {
    background: var(--cui-mica-card-raised) !important;
    border-color: var(--cui-mica-rim-soft) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-board-card {
    background: var(--cui-mica-card-raised) !important;
    border-color: var(--cui-mica-rim-soft) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-handoff-card {
    background: var(--cui-mica-card-raised) !important;
    border-color: var(--cui-mica-rim-soft) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-qa-section {
    background: var(--cui-mica-card-raised) !important;
    border-color: var(--cui-mica-rim-soft) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-head {
    background: var(--dnb-head-tint) !important;
    border-bottom: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-editorial-goal,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-six-row,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-qa-turn-box {
    border-radius: 10px !important;
    border: 1px solid var(--cui-border-strong) !important;
    background: var(--cui-well) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-qa-turn-box {
    margin: 7px 8px !important;
    padding: 8px 10px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-turn-reply-item {
    border-radius: 8px !important;
    border: 1px solid var(--cui-border-strong) !important;
    background: var(--cui-mica-card) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-shell {
    border-radius: 22px !important;
    border: 1px solid var(--cui-mica-rim) !important;
    background: var(--cui-well) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-shell[data-multiline="1"] {
    border-radius: 16px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-send {
    border-radius: 50% !important;
    background: var(--dnb-primary-bg) !important;
    color: var(--dnb-primary-fg) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-chip {
    border-radius: 8px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-chip[data-active="1"] {
    background: var(--dnb-primary-bg) !important;
    border-color: var(--dnb-primary-bg) !important;
    color: var(--dnb-primary-fg) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-bento-hero,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-canvas,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-beam-drawer {
    border-radius: 12px !important;
    border: 1px solid var(--dnb-canvas-border, var(--cui-mica-rim-soft)) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-flow-stage {
    border-radius: 10px !important;
    background: var(--cui-mica-card) !important;
    border: 1px solid var(--cui-mica-rim-soft) !important;
    box-shadow: var(--cui-mica-edge) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-flow-stage {
    background: var(--cui-mica-card) !important;
    border-color: var(--cui-mica-rim-soft) !important;
    box-shadow: var(--cui-mica-edge) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-liquid-canvas {
    border-radius: 14px !important;
    border: 1px solid var(--cui-mica-rim-soft) !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-liquid-membrane {
    border-radius: 12px !important;
    border: 1px solid var(--cui-border-strong) !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-ledger-chip,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-safety-banner,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-bound-quickbar {
    border-radius: 10px !important;
    background: var(--cui-mica-card) !important;
    border: 1px solid var(--cui-mica-rim-soft) !important;
    box-shadow: var(--cui-mica-edge) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card {
    background: var(--cui-mica-card) !important;
    border-color: var(--cui-mica-rim-soft) !important;
    box-shadow: var(--cui-mica-edge) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] {
    background: color-mix(in srgb, var(--cui-accent) 14%, var(--cui-card)) !important;
    border-color: var(--cui-accent) !important;
    box-shadow: 0 0 0 1px var(--cui-accent), 0 2px 10px color-mix(in srgb, var(--cui-accent) 18%, transparent) !important;
    color: var(--cui-text) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] {
    background: color-mix(in srgb, var(--cui-accent) 15%, var(--cui-card)) !important;
    border-color: var(--cui-accent) !important;
    box-shadow: 0 0 0 1px var(--cui-accent), 0 2px 10px color-mix(in srgb, var(--cui-accent) 16%, transparent) !important;
    color: var(--cui-text) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] .dnb-preset-title {
    color: var(--cui-text) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] .dnb-preset-desc {
    color: var(--cui-muted) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card[data-active="1"] .dnb-preset-tag {
    color: var(--cui-accent) !important;
    border-color: var(--cui-accent-border) !important;
    background: var(--cui-accent-soft) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-budget-fill {
    background: var(--cui-green) !important;
  }

  /* ============================================================================
   * 5. THEME D: 星夜幻想 ('prism') 零缝蚀刻便当盒 + 四色棱镜折光内页精装
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-tone],
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card.dnb-wall-box {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
    background: var(--cui-card) !important;
    box-shadow: var(--cui-bevel) !important;
    overflow: hidden !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card:has(.dnb-more-menu) {
    overflow: visible !important;
    z-index: 20;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-open="1"] {
    position: relative;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-open="1"]::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad);
    opacity: 0.78;
    pointer-events: none;
    z-index: 2;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-open="1"] > .dnb-acc-head {
    border-bottom: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-six-brief {
    display: flex !important;
    flex-direction: column !important;
    gap: 0 !important;
    border: 1px solid var(--cui-border) !important;
    border-radius: 6px !important;
    overflow: hidden !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-six-row {
    border-radius: 0 !important;
    border: none !important;
    border-bottom: 1px solid var(--cui-border) !important;
    background: var(--cui-well) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-six-row:last-child {
    border-bottom: none !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-editorial-goal {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
    border-top: 2px solid var(--cui-magenta) !important;
    background: var(--cui-well) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-qa-turn-box {
    margin: 0 !important;
    border-radius: 0 !important;
    border: none !important;
    border-bottom: 1px solid var(--cui-border) !important;
    padding: 9px 10px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-turn-reply-item {
    border-radius: 4px !important;
    border: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-sec-shell {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-sec-send {
    border-radius: 5px !important;
    background: var(--cui-prism-grad) !important;
    color: #FFFFFF !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-bento-hero {
    position: relative;
    overflow: hidden !important;
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
    box-shadow: var(--cui-bevel) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-bento-hero:has(.dnb-more-menu) {
    overflow: visible !important;
    z-index: 20;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-bento-hero::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad);
    opacity: 0.78;
    pointer-events: none;
    z-index: 2;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-flow-stage {
    border-radius: 5px !important;
    border: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-drawer {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
    border-top: 2px solid var(--cui-magenta) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-canvas {
    border-radius: 6px !important;
    border: 1px solid var(--dnb-canvas-border, var(--cui-border-strong)) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-card) 88%, transparent);
    stroke: color-mix(in srgb, var(--cui-text) 13%, transparent);
    stroke-width: 1.2;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, #42D6A4 9%, rgba(21, 21, 28, 0.84));
    stroke: color-mix(in srgb, #42D6A4 62%, transparent);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-node-bar {
    fill: #42D6A4;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-idx-circle {
    fill: #42D6A4;
    stroke: #42D6A4;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-svg-meta {
    fill: #5CE0B2;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="doing"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-accent) 11%, var(--cui-card));
    stroke: color-mix(in srgb, var(--cui-accent) 70%, var(--cui-magenta));
    filter: drop-shadow(0 0 10px color-mix(in srgb, var(--cui-magenta) 30%, transparent));
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="blocked"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-red) 9%, var(--cui-card));
    stroke: color-mix(in srgb, var(--cui-red) 60%, transparent);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="waiting"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-amber) 8%, var(--cui-card));
    stroke: color-mix(in srgb, var(--cui-amber) 56%, transparent);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-edge[data-status="done"] {
    stroke-width: 1.6;
    opacity: 0.7;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node:hover .dnb-beam-node-rect,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-selected="1"] .dnb-beam-node-rect {
    stroke-width: 1.8;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-card) 94%, transparent) !important;
    stroke: color-mix(in srgb, var(--cui-text) 16%, transparent);
    stroke-width: 1.2;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="todo"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-card) 94%, transparent) !important;
    stroke: color-mix(in srgb, var(--cui-text) 16%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, #20A276 8%, var(--cui-card)) !important;
    stroke: color-mix(in srgb, #20A276 62%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-node-bar {
    fill: #20A276;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-idx-circle {
    fill: #20A276;
    stroke: #20A276;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-svg-meta {
    fill: #1B8762;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="doing"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-accent) 11%, var(--cui-card)) !important;
    stroke: color-mix(in srgb, var(--cui-accent) 72%, var(--cui-magenta));
    filter: drop-shadow(0 0 8px color-mix(in srgb, var(--cui-magenta) 24%, transparent));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="blocked"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-red) 9%, var(--cui-card)) !important;
    stroke: color-mix(in srgb, var(--cui-red) 62%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="waiting"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-amber) 8%, var(--cui-card)) !important;
    stroke: color-mix(in srgb, var(--cui-amber) 56%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node:hover .dnb-beam-node-rect {
    stroke-width: 1.8;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-selected="1"] .dnb-beam-node-rect {
    stroke-width: 1.8;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-canvas {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
    box-shadow: inset 0 1.5px 0 color-mix(in srgb, var(--cui-prism-rim-accent, #9B72CB) 36%, transparent) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-membrane {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-hub,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-lead-orb,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-sat-pill,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-ally-pill {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border-strong) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-grid,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-ledger-grid {
    gap: 0 !important;
    padding: 0 !important;
    border: 1px solid var(--cui-border) !important;
    border-radius: 6px !important;
    overflow: hidden !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-ledger-chip {
    border-radius: 0 !important;
    border: none !important;
    border-right: 1px solid var(--cui-border) !important;
    border-bottom: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card[data-active="1"] {
    background: var(--cui-card-hover) !important;
    box-shadow: inset 0 2px 0 var(--cui-prism-card-accent, #4C8DF6), inset 0 0 0 1px color-mix(in srgb, var(--cui-prism-rim-accent, #9B72CB) 55%, transparent) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card[data-active="1"] {
    background: var(--cui-card-hover) !important;
    box-shadow: inset 0 2px 0 var(--cui-prism-card-accent, #4B79D6), inset 0 0 0 1px color-mix(in srgb, var(--cui-prism-rim-accent, #6B4CC7) 55%, transparent) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-budget-fill {
    background: var(--cui-prism-grad) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-safety-banner,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-bound-quickbar {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
  }

  /* ============================================================================
   * 8. Mission Command Room — High-Visualization Card / Timeline / Team Tree
   * ============================================================================ */
  .cui-msn-card {
    padding: 11px 12px;
    border-radius: var(--cui-card-radius, 11px);
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-card, var(--dnb-card, rgba(255, 255, 255, 0.03)));
    display: flex;
    flex-direction: column;
    gap: 8px;
    transition: border-color 150ms ease, box-shadow 150ms ease;
  }
  .cui-msn-card[data-current="1"] {
    border-color: var(--cui-accent-border, var(--cui-accent, #3b82f6));
    box-shadow: inset 2.5px 0 0 var(--cui-accent, #3b82f6);
  }
  .cui-msn-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cui-msn-title-row {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 120px;
    flex: 1;
  }
  .cui-msn-title {
    font-weight: 700;
    font-size: 13px;
    color: var(--cui-text, var(--dnb-text));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-msn-status-pill {
    font-size: 10px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 999px;
    flex-shrink: 0;
  }
  .cui-msn-live-pill {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--cui-green, #10b981);
    flex-shrink: 0;
  }
  .cui-msn-cur-tag {
    font-size: 10.5px;
    font-weight: 700;
    color: var(--cui-accent, #3b82f6);
    padding: 0 5px;
  }
  .cui-msn-obj {
    font-size: 11.5px;
    color: var(--cui-muted, var(--dnb-text-2));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-msn-progress-wrap {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .cui-msn-prog-bar {
    width: 100%;
    height: 5px;
    border-radius: 999px;
    background: var(--cui-well, rgba(148, 163, 184, 0.16));
    overflow: hidden;
    display: flex;
    gap: 1px;
  }
  .cui-msn-prog-seg {
    height: 100%;
    min-width: 3px;
    transition: width 220ms ease;
  }
  .cui-msn-prog-seg[data-kind="done"] { background: var(--cui-green, #10b981); }
  .cui-msn-prog-seg[data-kind="doing"] { background: var(--cui-accent, #3b82f6); }
  .cui-msn-prog-seg[data-kind="blocked"] { background: var(--cui-coral, #ef4444); }
  .cui-msn-prog-seg[data-kind="todo"] { background: rgba(148, 163, 184, 0.35); }
  .cui-msn-task-stats {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 7px;
    font-size: 10.5px;
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-msn-task-stats > span {
    min-width: 0;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-msn-pct {
    font-family: var(--cui-font-mono, monospace);
    font-variant-numeric: tabular-nums;
    font-weight: 700;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-msn-blocker-pill {
    font-size: 10.5px;
    padding: 3px 7px;
    border-radius: 6px;
    border: 1px solid rgba(239, 68, 68, 0.35);
    background: rgba(239, 68, 68, 0.08);
    color: #ef4444;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-msn-section {
    padding: 7px 9px;
    border-radius: 8px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.16));
    background: var(--cui-well, var(--dnb-fill, rgba(148, 163, 184, 0.04)));
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-msn-sec-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-msn-sec-title {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-msn-sec-cnt {
    font-size: 10px;
    font-weight: 500;
    color: var(--cui-faint, var(--dnb-text-3));
    padding: 0 5px;
    border-radius: 999px;
    background: var(--cui-card, rgba(148, 163, 184, 0.1));
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.16));
  }
  .cui-msn-mini-act {
    height: 20px;
    padding: 0 7px;
    border-radius: 999px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.24));
    background: var(--cui-card, transparent);
    color: var(--cui-muted, var(--dnb-text-2));
    font: inherit;
    font-size: 10px;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    white-space: nowrap;
    transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
  }
  .cui-msn-mini-act:hover:not(:disabled) {
    background: var(--cui-card-hover, rgba(148, 163, 184, 0.14));
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-msn-mini-act[data-tone="accent"] {
    color: var(--cui-accent-hi, var(--cui-accent, #3b82f6));
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.42));
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.1));
  }
  .cui-msn-mini-act[data-tone="ok"] {
    color: var(--cui-green, #10b981);
    border-color: rgba(16, 185, 129, 0.45);
    background: rgba(16, 185, 129, 0.11);
  }
  .cui-msn-mini-act:disabled { opacity: 0.55; cursor: default; }
  .cui-msn-empty-row {
    font-size: 10.5px;
    color: var(--cui-faint, var(--dnb-text-3));
    padding: 2px 0;
  }
  .cui-msn-timeline {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cui-msn-seg-row {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 5px 7px;
    min-height: 24px;
  }
  .cui-msn-seg-row:not([data-last="1"])::before {
    content: "";
    position: absolute;
    left: 9px;
    top: 20px;
    bottom: -6px;
    width: 1.5px;
    background: var(--cui-border-strong, rgba(148, 163, 184, 0.28));
  }
  .cui-msn-seg-dot {
    position: relative;
    z-index: 1;
    width: 19px;
    height: 19px;
    border-radius: 999px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--cui-font-mono, monospace);
    font-size: 9.5px;
    font-weight: 700;
    border: 1.5px solid var(--cui-border-strong, rgba(148, 163, 184, 0.35));
    background: var(--cui-card, var(--dnb-card));
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-msn-seg-dot[data-active="1"] {
    border-color: var(--cui-accent, #3b82f6);
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.14));
    color: var(--cui-accent-hi, var(--cui-accent, #3b82f6));
  }
  .cui-msn-seg-dot[data-running="1"] {
    border-color: var(--cui-green, #10b981);
    background: rgba(16, 185, 129, 0.15);
    color: var(--cui-green, #10b981);
  }
  .cui-msn-seg-main {
    min-width: 110px;
    flex: 1 1 110px;
  }
  .cui-msn-seg-top {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  .cui-msn-seg-title {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--cui-text, var(--dnb-text));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-msn-seg-row[data-active="0"] .cui-msn-seg-title {
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-msn-seg-tag {
    font-size: 9.5px;
    font-weight: 600;
    padding: 0 5px;
    height: 16px;
    line-height: 15px;
    border-radius: 999px;
    flex-shrink: 0;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    color: var(--cui-faint, var(--dnb-text-3));
  }
  .cui-msn-seg-tag[data-tone="accent"] {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.4));
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.12));
    color: var(--cui-accent-hi, var(--cui-accent, #3b82f6));
  }
  .cui-msn-seg-tag[data-tone="ok"] {
    border-color: rgba(16, 185, 129, 0.42);
    background: rgba(16, 185, 129, 0.12);
    color: var(--cui-green, #10b981);
  }
  .cui-msn-seg-tag[data-tone="amber"] {
    border-color: rgba(245, 158, 11, 0.42);
    background: rgba(245, 158, 11, 0.12);
    color: var(--cui-amber, #f59e0b);
  }
  .cui-msn-seg-acts {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    flex-shrink: 0;
    margin-left: auto;
  }
  .cui-msn-cfg-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .cui-msn-cfg-pill {
    font-size: 10px;
    font-weight: 550;
    padding: 1px 6px;
    border-radius: 5px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.2));
    background: var(--cui-card, rgba(255, 255, 255, 0.04));
    color: var(--cui-muted, var(--dnb-text-2));
    white-space: nowrap;
  }
  .cui-msn-cfg-pill[data-tone="accent"] {
    border-color: var(--cui-accent-border, rgba(59, 130, 246, 0.42));
    background: var(--cui-accent-soft, rgba(59, 130, 246, 0.11));
    color: var(--cui-accent-hi, var(--cui-accent, #3b82f6));
  }
  .cui-msn-cfg-pill[data-tone="amber"] {
    border-color: rgba(245, 158, 11, 0.4);
    background: rgba(245, 158, 11, 0.11);
    color: var(--cui-amber, #f59e0b);
  }
  .cui-msn-cfg-pill[data-tone="sky"] {
    border-color: rgba(56, 189, 248, 0.36);
    background: rgba(56, 189, 248, 0.1);
    color: var(--cui-cyan, #38bdf8);
  }
  .cui-msn-cfg-pill[data-tone="muted"] {
    opacity: 0.78;
  }
  .cui-msn-tree {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .cui-msn-tree-root {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-msn-tree-children {
    position: relative;
    margin-left: 4px;
    padding-left: 11px;
    border-left: 1.5px solid var(--cui-border-strong, rgba(148, 163, 184, 0.28));
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    padding-top: 2px;
  }
  .cui-msn-tree-branch {
    position: relative;
    display: inline-flex;
    align-items: center;
  }
  .cui-msn-tree-branch[data-nested="1"] {
    margin-left: 4px;
  }
  .cui-msn-node-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
    background: rgba(148, 163, 184, 0.6);
  }
  .cui-msn-node-dot[data-state="running"] {
    background: var(--cui-green, #10b981);
    box-shadow: 0 0 0 2.5px rgba(16, 185, 129, 0.22);
  }
  .cui-msn-node-dot[data-state="stale"] {
    background: var(--cui-amber, #f59e0b);
  }
  .cui-msn-agent-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 7px;
    border-radius: 6px;
    border: 1px solid var(--cui-border, rgba(148, 163, 184, 0.22));
    background: var(--cui-card, rgba(255, 255, 255, 0.04));
    color: var(--cui-text, var(--dnb-text));
    font-size: 10.5px;
    font-weight: 550;
  }
  .cui-msn-agent-chip[data-state="running"] {
    border-color: rgba(16, 185, 129, 0.42);
    background: rgba(16, 185, 129, 0.08);
  }
  .cui-msn-agent-chip[data-state="stale"] {
    opacity: 0.72;
  }
  .cui-msn-peer-chip {
    cursor: pointer;
    border-color: rgba(56, 189, 248, 0.32);
    font-family: inherit;
  }
  .cui-msn-peer-chip:hover {
    background: var(--cui-card-hover, rgba(56, 189, 248, 0.12));
  }
  .cui-msn-peer-badge {
    font-size: 9.5px;
    font-weight: 700;
    color: var(--cui-cyan, #38bdf8);
  }
  .cui-msn-parent-tag {
    font-size: 9.5px;
    color: var(--cui-faint, var(--dnb-text-3));
  }
  .cui-msn-agent-name {
    max-width: 130px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-msn-agent-meta {
    font-size: 9.5px;
    color: var(--cui-faint, var(--dnb-text-3));
  }
  .cui-msn-agent-cnt {
    font-family: var(--cui-font-mono, monospace);
    font-size: 9.5px;
    color: var(--cui-accent-hi, var(--cui-accent, #3b82f6));
  }
  .cui-msn-tree-solo {
    margin-left: 11px;
    font-size: 10.5px;
    color: var(--cui-faint, var(--dnb-text-3));
  }
  .cui-msn-archived-note {
    font-size: 10px;
    color: var(--cui-faint, var(--dnb-text-3));
    padding-left: 11px;
  }
  .cui-msn-foot {
    display: flex;
    gap: 10px;
    font-size: 10.5px;
    color: var(--cui-faint, var(--dnb-text-3));
    flex-wrap: wrap;
    align-items: center;
  }
  html[data-ds-theme-source="light"] .cui-msn-section {
    background: rgba(15, 23, 42, 0.025);
  }
  html[data-ds-theme-source="light"] .cui-msn-cfg-pill[data-tone="sky"] {
    color: #0284c7;
  }
  html[data-ds-theme-source="light"] .cui-msn-peer-badge {
    color: #0284c7;
  }

`

export const CSS_CUI_WORKBENCH = `
  .cui-simple-home {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .cui-simple-desk-strip {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 5px 9px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 64%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 66%, transparent);
  }
  .cui-simple-desk-head-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 22px;
  }
  .cui-simple-desk-ops {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .cui-simple-desk-toggle {
    font-size: 11px;
    padding: 1px 5px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 5%, transparent);
  }
  .cui-simple-hero {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 10px 12px;
    border-radius: var(--cui-card-radius, 11px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 68%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 84%, transparent);
    box-shadow: none;
  }
  .cui-simple-hero-badge {
    align-self: flex-start;
    font-size: 11px;
    font-weight: 500;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--cui-accent-soft, var(--dnb-accent-soft));
    color: var(--cui-accent-hi, var(--dnb-accent));
    border: 1px solid var(--cui-accent-border, var(--dnb-accent-border));
  }
  .cui-simple-hero-title {
    font-size: 13.5px;
    font-weight: 500;
    line-height: 1.35;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-simple-hero-sub {
    font-size: 11.5px;
    line-height: 1.48;
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-simple-progress-hd {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }
  .cui-simple-progress-toggle {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .cui-simple-progress-toggle:hover .cui-simple-hero-title {
    color: var(--cui-accent-hi, var(--dnb-accent));
  }
  .cui-simple-progress-chevron {
    flex-shrink: 0;
    font-size: 11px;
    line-height: 1.75;
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-simple-progress-titles {
    min-width: 0;
    flex: 1;
  }
  .cui-simple-progress-preview {
    font-size: 12px;
    line-height: 1.45;
    color: var(--cui-muted, var(--dnb-text-2));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    padding-left: 14px;
  }
  .cui-simple-editorial {
    gap: 7px;
  }
  .cui-simple-editorial .dnb-editorial-goal {
    margin: 0;
    padding: 7px 10px;
  }
  .cui-simple-editorial .dnb-six-brief {
    gap: 5px;
  }
  .cui-simple-editorial .dnb-six-row {
    font-size: 12px;
    line-height: 1.5;
  }
  .cui-simple-quiet-line {
    font-size: 11px;
    line-height: 1.4;
    color: var(--cui-muted, var(--dnb-text-2));
    opacity: 0.84;
  }
  .cui-simple-progress-meter {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 2px;
  }
  .cui-simple-progress-nums {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11.5px;
    font-weight: 500;
    color: var(--cui-muted, var(--dnb-text-2));
    font-variant-numeric: tabular-nums;
  }
  .cui-simple-progress-pct {
    color: var(--cui-accent-hi, var(--dnb-accent));
  }
  .cui-simple-progress-warn {
    color: var(--cui-red, var(--dnb-coral));
  }
  .cui-simple-progress-track {
    height: 4px;
    border-radius: 999px;
    background: var(--cui-well, var(--dnb-fill));
    overflow: hidden;
  }
  .cui-simple-progress-fill {
    height: 100%;
    border-radius: 999px;
    background: var(--cui-accent-hi, var(--dnb-accent));
    transition: width 220ms ease;
  }
  .cui-simple-summary-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 4px;
    padding-top: 8px;
    border-top: 1px solid var(--cui-border, var(--dnb-border));
  }
  .cui-simple-summary-item {
    display: flex;
    align-items: baseline;
    gap: 7px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-simple-summary-tag {
    flex-shrink: 0;
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--cui-well, var(--dnb-fill));
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-simple-summary-body {
    flex: 1;
    min-width: 0;
  }
  .cui-simple-fold-btn {
    align-self: flex-start;
    appearance: none;
    border: none;
    background: transparent;
    padding: 2px 0;
    font: inherit;
    font-size: 11.5px;
    color: var(--cui-muted, var(--dnb-text-2));
    cursor: pointer;
    transition: color 120ms ease;
  }
  .cui-simple-fold-btn:hover {
    color: var(--cui-accent-hi, var(--dnb-accent));
  }
  .cui-simple-big-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .cui-simple-sec-label {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--cui-muted, var(--dnb-text-2));
    padding: 0 2px;
  }
  .cui-home-model-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  @container (max-width: 229px) {
    .cui-home-model-grid {
      grid-template-columns: 1fr;
    }
  }
  .cui-home-model-tile {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 6px 9px;
    border-radius: var(--cui-btn-radius, 10px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 76%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 84%, transparent);
    color: var(--cui-text, var(--dnb-text));
    text-align: left;
    font: inherit;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-home-model-tile:hover {
    background: var(--cui-card-hover, var(--dnb-card-hover));
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
  }
  .cui-home-model-tile[data-off="1"] {
    opacity: 0.62;
  }
  .cui-home-model-hd {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .cui-home-model-role {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 500;
    color: var(--cui-muted, var(--dnb-text-2));
    white-space: nowrap;
  }
  .cui-home-model-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-accent-hi, var(--dnb-accent));
  }
  .cui-home-model-tile[data-role="advisor"] .cui-home-model-dot {
    background: var(--cui-amber, var(--dnb-amber, var(--dnb-accent)));
  }
  .cui-home-model-tile[data-off="1"] .cui-home-model-dot {
    background: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-home-model-badge {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: 999px;
    background: var(--cui-well, var(--dnb-fill));
    color: var(--cui-muted, var(--dnb-text-2));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-home-model-name {
    font-size: 11.5px;
    font-weight: 500;
    letter-spacing: -0.01em;
    color: var(--cui-text, var(--dnb-text));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-home-model-sub {
    font-size: 10px;
    color: var(--cui-faint, var(--dnb-text-3));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-simple-big-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }
  @container (max-width: 280px) {
    .cui-simple-big-grid {
      grid-template-columns: 1fr;
    }
  }
  .cui-simple-big-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 7px 10px;
    border-radius: var(--cui-btn-radius, 10px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-card, var(--dnb-card));
    color: var(--cui-text, var(--dnb-text));
    text-align: left;
    font: inherit;
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
  }
  .cui-simple-big-btn:hover:not(:disabled) {
    background: var(--cui-card-hover, var(--dnb-card-hover));
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
  }
  .cui-simple-big-btn[data-tone="accent"] {
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
    background: var(--cui-accent-soft, var(--dnb-accent-soft));
  }
  .cui-simple-big-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .cui-simple-big-ico {
    font-size: 13.5px;
    line-height: 1;
    flex-shrink: 0;
  }
  .cui-simple-big-label {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-simple-qa-card {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 9px 11px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 74%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 84%, transparent);
  }
  .cui-simple-qa-card[data-latest="1"] {
    border-color: color-mix(in srgb, var(--cui-accent-border, var(--dnb-accent-border)) 64%, var(--cui-border, var(--dnb-border)));
    background: var(--cui-card, var(--dnb-card));
  }
  .cui-simple-qa-card[data-latest="0"] {
    opacity: 0.9;
  }
  .cui-simple-qa-a-body[data-clamped="1"] {
    max-height: 168px;
    overflow: hidden;
    overflow-wrap: anywhere;
    -webkit-mask-image: linear-gradient(180deg, #000 70%, transparent 100%);
    mask-image: linear-gradient(180deg, #000 70%, transparent 100%);
  }
  .cui-simple-qa-q {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding-bottom: 5px;
    border-bottom: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 52%, transparent);
    font-size: 12.5px;
    font-weight: 500;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-simple-qa-a {
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 12.5px;
    line-height: 1.6;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-simple-qa-a-ops {
    display: flex;
    align-items: center;
    gap: 6px;
    justify-content: flex-end;
    opacity: 0.8;
    transition: opacity 140ms ease;
  }
  .cui-simple-qa-card:hover .cui-simple-qa-a-ops {
    opacity: 1;
  }
  .cui-host-teams-bridge {
    min-width: 0;
    margin-bottom: 8px;
    border: 1px solid var(--cui-border);
    border-radius: 10px;
    color: var(--cui-text);
    font-size: 12px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .cui-host-teams-bridge summary {
    padding: 8px 10px;
    cursor: pointer;
    font-weight: 500;
  }
  .cui-host-teams-bridge summary span {
    display: inline-block;
    margin-inline-end: 10px;
    white-space: nowrap;
  }
  .cui-host-teams-bridge summary span:last-child { margin-inline-end: 0; }
  .cui-host-teams-bridge summary:focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: -2px;
    border-radius: 9px;
  }
  .cui-host-teams-bridge summary::marker { color: var(--cui-muted); }
  .cui-host-teams-bridge[data-warn="1"] summary::marker { color: var(--cui-amber); }
  .cui-host-activity {
    max-height: 16rem;
    overflow: auto;
    padding: 0 10px;
  }
  .cui-host-activity-row {
    display: grid;
    grid-template-columns: 6em minmax(0, 1fr);
    gap: 8px;
    padding: 7px 0;
    border-top: 1px solid var(--cui-border);
  }
  .cui-host-activity-row > span, .cui-host-activity-row > div > div {
    color: var(--cui-muted);
    font-size: 11px;
  }
  .cui-job-link {
    width: auto;
    align-self: stretch;
    box-shadow: none;
    cursor: pointer;
    font: inherit;
    font-size: 12px;
    color: var(--cui-text);
    text-align: start;
  }
  .cui-job-link span:nth-child(2) {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--cui-muted);
  }
  .cui-job-link span:last-child { color: var(--cui-accent); }
  .cui-host-team-alert {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    padding: 8px 10px;
    margin: 0 0 10px;
    border-radius: 10px;
    border: 1px solid var(--cui-border);
    background: var(--cui-amber-soft);
    color: var(--cui-text, var(--dnb-text));
    font-size: 11.5px;
    line-height: 1.45;
  }
  .cui-host-team-alert-text {
    overflow-wrap: anywhere;
    flex: 1 1 200px;
    min-width: 0;
  }
  .cui-host-team-alert-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .cui-home-model-badge[data-alert="block"],
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-badge[data-alert="block"] {
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.14));
    color: var(--cui-red, #ef4444);
    font-weight: 500;
  }
  .cui-home-model-badge[data-alert="inquiry"],
  .cui-v3-host .dnb-liquid-hub-wrap .dnb-liquid-hub-badge[data-alert="inquiry"] {
    background: var(--cui-accent-soft, rgba(56, 189, 248, 0.15));
    color: var(--cui-accent, var(--dnb-accent, #38bdf8));
    font-weight: 500;
  }
  .cui-home-model-tile[data-blocked="1"],
  .cui-v3-host .dnb-liquid-hub[data-blocked="1"] {
    border-color: var(--cui-red, rgba(239, 68, 68, 0.45));
  }
  .cui-mini-chip-btn {
    height: 22px;
    padding: 0 8px;
    border-radius: var(--cui-btn-radius, 6px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-card, var(--dnb-card));
    color: var(--cui-text, var(--dnb-text));
    font-family: inherit;
    font-size: 11px;
    font-weight: 500;
    line-height: 20px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color .12s ease, background .12s ease, color .12s ease;
  }
  .cui-mini-chip-btn:hover:not(:disabled) {
    background: var(--cui-card-hover, var(--cui-well));
    border-color: var(--cui-border-strong, var(--cui-accent-border));
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-mini-chip-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  [data-cui-theme="prism"] .cui-mini-chip-btn {
    border-radius: 4px;
  }
  [data-cui-theme="linen"] .cui-mini-chip-btn {
    border-radius: 999px;
  }
  [data-cui-theme="glass"] .cui-mini-chip-btn {
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-card) 82%, transparent);
  }
  .cui-dual-channel-strip {
    display: flex;
    flex-direction: column;
    gap: 5px;
    margin: 0 0 10px;
    padding: 8px 10px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-card, var(--dnb-card));
    font-size: 11.5px;
    line-height: 1.45;
  }
  .cui-dual-channel-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-dual-channel-row[data-kind="hold"] {
    border-left: 2.5px solid var(--cui-red, #ef4444);
    padding-left: 7px;
  }
  .cui-dual-channel-row[data-kind="inquiry"] {
    border-left: 2.5px solid var(--cui-accent, var(--dnb-accent, #38bdf8));
    padding-left: 7px;
  }
  .cui-dual-channel-row[data-kind="inquiry"][data-channel="advisor"] {
    border-left-color: var(--cui-amber, #f59e0b);
  }
  .cui-dual-channel-main {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
    flex: 1 1 180px;
    min-width: 0;
  }
  .cui-dual-channel-tag {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: 999px;
    white-space: nowrap;
    background: var(--cui-accent-soft, rgba(56, 189, 248, 0.14));
    color: var(--cui-accent, var(--dnb-accent));
  }
  .cui-dual-channel-tag[data-kind="hold"] {
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.14));
    color: var(--cui-red, #ef4444);
  }
  .cui-dual-channel-tag[data-kind="inquiry"][data-channel="advisor"] {
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.15));
    color: var(--cui-amber, #d97706);
  }
  .cui-dual-channel-text {
    color: var(--cui-text, var(--dnb-text));
    overflow-wrap: anywhere;
    min-width: 0;
  }
  .cui-dual-channel-state {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
  }
  .cui-dual-channel-actions {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }
  .cui-dual-channel-detail {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 5px;
    border-top: 1px solid var(--cui-border, var(--dnb-border));
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-dual-channel-subrow {
    overflow-wrap: anywhere;
  }
  .cui-rcpt-mut-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 9px;
    border-radius: var(--cui-btn-radius, 999px);
    border: 1px solid var(--cui-accent-border, var(--cui-border));
    background: var(--cui-accent-soft, rgba(56, 189, 248, 0.12));
    color: var(--cui-accent-hi, var(--cui-accent, #38bdf8));
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .cui-rcpt-mut-btn[data-risk="warn"] {
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 42%, transparent);
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.14));
    color: var(--cui-amber, #f59e0b);
  }
  .cui-rcpt-mut-btn[data-risk="high"] {
    border-color: color-mix(in srgb, var(--cui-red, #ef4444) 45%, transparent);
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.14));
    color: var(--cui-red, #ff6b6b);
  }
  .cui-rcpt-mut-btn:hover {
    border-color: var(--cui-border-strong, var(--cui-accent));
    filter: brightness(1.06);
  }
  .cui-rcpt-mut-caret {
    font-size: 11px;
    opacity: 0.85;
  }
  .cui-rcpt-mut-list {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 6px;
    padding: 9px 10px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-well, rgba(128, 138, 156, 0.08));
  }
  .cui-rcpt-guide {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 8px 10px;
    border-radius: calc(var(--cui-radius, 10px) - 2px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    border-left: 3px solid var(--cui-accent, #38bdf8);
    background: var(--cui-card, var(--dnb-card));
  }
  .cui-rcpt-guide[data-risk="warn"] {
    border-left-color: var(--cui-amber, #f59e0b);
  }
  .cui-rcpt-guide[data-risk="high"] {
    border-left-color: var(--cui-red, #ef4444);
  }
  .cui-rcpt-guide-desc {
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--cui-text, var(--dnb-text));
    overflow-wrap: anywhere;
  }
  .cui-rcpt-mut-item {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding-bottom: 6px;
    border-bottom: 1px dashed var(--cui-border, var(--dnb-border));
  }
  .cui-rcpt-mut-item:last-child {
    padding-bottom: 0;
    border-bottom: none;
  }
  .cui-rcpt-mut-head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cui-rcpt-mut-ops {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-left: auto;
  }
  .cui-rcpt-mut-file {
    font-family: var(--cui-font-mono, monospace);
    font-size: 11.5px;
    font-weight: 500;
    color: var(--cui-text, var(--dnb-text));
    overflow-wrap: anywhere;
  }
  .cui-rcpt-mut-tag {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: var(--cui-btn-radius, 999px);
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.14));
    color: var(--cui-amber, #f59e0b);
  }
  .cui-rcpt-mut-tag[data-risk="high"] {
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.14));
    color: var(--cui-red, #ef4444);
  }
  .cui-rcpt-mut-tag[data-risk="info"] {
    background: var(--cui-accent-soft, rgba(56, 189, 248, 0.13));
    color: var(--cui-accent-hi, var(--cui-accent, #38bdf8));
  }
  .cui-rcpt-mut-diff {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-family: var(--cui-font-mono, monospace);
    font-size: 11px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .cui-rcpt-mut-old {
    padding: 4px 7px;
    border-radius: calc(var(--cui-btn-radius, 6px) - 1px);
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.12));
    color: var(--cui-red, #fca5a5);
  }
  .cui-rcpt-mut-new {
    padding: 4px 7px;
    border-radius: calc(var(--cui-btn-radius, 6px) - 1px);
    background: var(--cui-green-soft, rgba(16, 185, 129, 0.12));
    color: var(--cui-green, #34d399);
  }
  html[data-ds-theme-source="light"] .cui-rcpt-mut-old {
    color: #b91c1c;
    background: rgba(239, 68, 68, 0.09);
  }
  html[data-ds-theme-source="light"] .cui-rcpt-mut-new {
    color: #047857;
    background: rgba(16, 185, 129, 0.09);
  }
  .cui-rcpt-mut-empty,
  .cui-rcpt-mut-more {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-rcpt-editor {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 7px;
    margin-top: 6px;
    padding: 9px 10px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-well, rgba(128, 138, 156, 0.08));
  }
  .cui-rcpt-quick-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
  }
  .cui-rcpt-quick-label {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-rcpt-textarea {
    width: 100%;
    box-sizing: border-box;
    min-height: 62px;
    max-height: 180px;
    padding: 7px 9px;
    border-radius: var(--cui-btn-radius, 7px);
    border: 1px solid var(--cui-border-strong, var(--dnb-border-strong));
    background: var(--cui-card, var(--dnb-card));
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    font-size: 12px;
    line-height: 1.5;
    resize: vertical;
    outline: none;
  }
  .cui-rcpt-textarea:focus {
    border-color: var(--cui-accent, var(--dnb-accent));
    box-shadow: 0 0 0 2px var(--cui-accent-soft, rgba(56, 189, 248, 0.16));
  }
  .cui-rcpt-editor-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }
  .cui-rcpt-editor-hint {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-rcpt-editor-btns {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
  }
  [data-cui-theme="prism"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-rcpt-guide, .cui-simple-qa-card) {
    border-radius: 5px;
    border-color: color-mix(in srgb, var(--cui-prism-card-accent, #4C8DF6) 24%, var(--cui-border));
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }
  [data-cui-theme="linen"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-rcpt-guide, .cui-simple-qa-card) {
    border-radius: 12px;
    box-shadow: none;
  }
  [data-cui-theme="glass"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-simple-qa-card) {
    border-radius: 12px;
    background: var(--cui-mica-card, var(--cui-card));
  }
  [data-cui-theme="slate"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-rcpt-guide, .cui-simple-qa-card) {
    border-radius: 7px;
  }
  [data-cui-theme="class"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-rcpt-guide, .cui-simple-qa-card) {
    border-radius: 8px;
  }
  .cui-home-zone {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-home-zone-hd {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 2px;
  }
  .cui-home-zone-hd::after {
    content: '';
    flex: 1;
    height: 1px;
    background: color-mix(in srgb, var(--cui-border, var(--dnb-border)) 78%, transparent);
  }
  .cui-home-zone-title {
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.02em;
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
  }
  .cui-home-zone-fold {
    order: 2;
    flex-shrink: 0;
    font-size: 11px;
    margin-left: 2px;
  }
  .cui-simple-card-foot {
    margin-top: 4px;
    padding-top: 8px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 64%, transparent);
  }
  .cui-simple-actions-bar {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 0;
  }
  html[data-ds-theme-source="light"] .cui-v3-host[data-cui-theme="glass"] .dnb-sec-bar {
    background: var(--dsw-alias-bg-layer-2, var(--dnb-elevated, #f5f7fb));
  }
  html[data-ds-theme-source="light"] .cui-v3-host[data-cui-theme="slate"] .dnb-sec-bar {
    background: var(--dsw-alias-bg-layer-2, var(--dnb-elevated, #f5f7fb));
  }
  html[data-ds-theme-source="light"] .cui-v3-host[data-cui-theme="prism"] .dnb-sec-bar {
    background: var(--dsw-alias-bg-layer-2, var(--dnb-elevated, #f5f7fb));
  }
  @container chief-bar (max-width: 265px) {
    .cui-chief-name[data-default-name="1"] .cui-chief-char:nth-child(-n+4) { display: none; }
  }
  .cui-top-alerts-zone {
    flex: 0 0 auto;
    min-height: 0;
    max-height: min(36vh, 330px);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 5px 12px;
    border-bottom: 1px solid var(--cui-border);
  }
  .cui-top-alerts-zone:has(> .cui-alert-list:only-child:empty),
  .cui-alert-list:empty,
  .cui-advisor-zone:empty { display: none; }
  .cui-top-alerts-zone > [data-cui-safety-reminder] {
    margin: 0;
    padding: 4px 8px;
    gap: 6px;
    font-size: 12px;
    box-shadow: none;
  }
  [data-cui-safety-reminder] button.cui-btn {
    min-height: 25px;
    padding: 3px 8px;
    white-space: nowrap;
    flex-shrink: 0;
    font-size: 11px;
  }
  .cui-alert-list { display: flex; flex-wrap: wrap; gap: 2px 12px; align-items: center; }
  [data-cui-safety-reminder] + .cui-alert-list:not(:empty) { margin-top: 3px; }
  .cui-notice, .cui-home-more { min-width: 0; max-width: 100%; }
  .cui-notice[open], .cui-alert-list > .cui-banner { flex: 1 0 100%; margin: 0; min-width: 0; }
  .cui-alert-list > .cui-job-link { padding: 3px 0; border: 0; background: none; }
  .cui-notice > summary, .cui-home-more > summary {
    color: var(--cui-muted);
    cursor: pointer;
    font-size: 12px;
    line-height: 1.5;
    padding: 4px 0;
    overflow-wrap: anywhere;
  }
  .cui-notice[data-priority="decision"] > summary { color: var(--cui-text); font-weight: 500; }
  .cui-notice[data-priority="decision"] > summary::marker { color: var(--cui-amber); }
  .cui-notice > .cui-banner, .cui-notice > .dnb-sug-group { margin: 2px 0 5px; }
  .cui-notice .cui-banner > *, .cui-notice .dnb-sug-group { min-width: 0; max-width: 100%; }
  .cui-notice .dnb-sug-top { flex-wrap: wrap; gap: 4px; }
  .cui-notice .cui-rcpt-mut-btn { white-space: normal; overflow-wrap: anywhere; }
  .cui-home-more { margin-top: 3px; }
  .cui-home-more > summary { font-size: 11.5px; width: fit-content; }
  .cui-home-more > .cui-simple-big-btn { margin-top: 6px; width: 100%; }
  .cui-home-more > summary:hover, .cui-notice > summary:hover { color: var(--cui-accent); }
  .cui-home-zone { min-width: 0; }
  .cui-page-wrap > .cui-home-zone[data-dnb-section] {
    margin-top: 4px;
    padding-top: 10px;
    border-top: 1px solid var(--cui-border);
  }
  .cui-page-wrap > .cui-home-zone:first-child { margin-top: 0; padding-top: 0; border-top: 0; }
  .cui-simple-progress-card {
    padding: 11px 12px;
    gap: 8px;
    border-color: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 28%, var(--cui-border, var(--dnb-border)));
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 94%, var(--cui-accent, var(--dnb-accent)) 6%);
  }
  .cui-simple-progress-card .cui-simple-hero-title { font-size: 14px; font-weight: 500; }
  .cui-current-task { display: flex; gap: 8px; line-height: 1.55; font-size: 13px; color: var(--cui-text); }
  .cui-current-task span:first-child { flex: none; color: var(--cui-muted); }
  .cui-current-task span:last-child { overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
  .cui-update-progress { display: inline-flex; flex-shrink: 0; align-items: center; gap: 4px; padding: 3px 0 3px 5px; }
  .cui-simple-big-grid .cui-simple-big-btn {
    justify-content: center;
    min-height: 28px;
    padding: 4px 10px;
    font-size: 11.5px;
    border-radius: 8px;
  }
  .cui-simple-big-btn:not([data-tone]):not(:hover) {
    background: color-mix(in srgb, var(--cui-text) 5%, transparent);
    border-color: transparent;
  }
  .cui-home-zone > .dnb-qa-stream { border-top: 0; padding-top: 0; margin-top: 0; }
  .cui-simple-qa-q, .cui-simple-qa-a-body { font-size: 13px; overflow-wrap: anywhere; }
  .cui-simple-qa-q .dnb-qa-who { font-size: 11px; color: var(--cui-muted); flex-shrink: 0; }
  .cui-simple-qa-a-ops .dnb-mini-btn { font-size: 11px; color: var(--cui-muted); }
  .cui-team-usage {
    padding: 3px 5px;
    font: inherit;
    font-size: 11.5px;
    color: var(--cui-accent);
    border: 0;
    background: transparent;
    cursor: pointer;
  }
  .cui-team-usage:hover { text-decoration: underline; }
  .cui-member-state { font-size: 11px; color: var(--cui-muted); }
  [data-running="1"] > .cui-member-state { color: var(--cui-accent); }
  .cui-v3-host [data-team-compact="1"] .dnb-squad-sub-grid .dnb-squad-sub-card {
    min-height: 0;
    gap: 5px;
    background: var(--cui-card);
    border-color: var(--cui-border);
    box-shadow: none;
  }
  .cui-v3-host [data-team-compact="1"] .dnb-squad-sub-card .dnb-squad-sub-role {
    color: var(--cui-text);
    font-size: 12px;
    overflow-wrap: anywhere;
    white-space: normal;
  }
  .cui-top-alerts-zone:has(.cui-notice[open]) { max-height: min(48vh, 420px); }
  .cui-alert-list > .cui-notice[open] > summary { color: var(--cui-accent); }
  .cui-notice .cui-banner { box-shadow: none; }
  .cui-notice .cui-rcpt-guide-desc { font-size: 12px; }
  .cui-notice :is(.cui-rcpt-editor,.cui-rcpt-mut-list) { width: 100%; }

  /* v3.4.0 Waiting Center (5 themes x light/dark + 358px narrow sidebar) */
  .cui-waiting-center {
    min-width: 0;
    margin-bottom: 8px;
    padding: 8px 10px;
    border: 1px solid var(--cui-border);
    border-radius: 10px;
    background: color-mix(in srgb, var(--cui-card) 86%, transparent);
    color: var(--cui-text);
    font-size: 12px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .cui-waiting-center[data-tone="unknown"] {
    border-color: color-mix(in srgb, var(--cui-amber) 55%, var(--cui-border));
  }
  .cui-waiting-center[data-tone="blocked"] {
    border-color: color-mix(in srgb, var(--cui-danger, #e05252) 50%, var(--cui-border));
  }
  .cui-waiting-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-bottom: 6px;
  }
  .cui-waiting-title-wrap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  .cui-waiting-title {
    font-weight: 600;
    font-size: 12px;
  }
  .cui-waiting-badge {
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 999px;
    font-size: 10.5px;
    line-height: 1.5;
    border: 1px solid var(--cui-border);
    color: var(--cui-muted);
    background: color-mix(in srgb, var(--cui-text) 5%, transparent);
  }
  .cui-waiting-badge[data-tone="unknown"],
  .cui-waiting-badge[data-tone="warn"] {
    color: var(--cui-amber);
    border-color: color-mix(in srgb, var(--cui-amber) 45%, transparent);
    background: color-mix(in srgb, var(--cui-amber) 12%, transparent);
  }
  .cui-waiting-reconcile-btn {
    height: 22px;
    font-size: 10.5px;
    padding: 0 8px;
    flex-shrink: 0;
  }
  .cui-waiting-notice {
    margin-bottom: 6px;
    padding: 4px 8px;
    border-radius: 6px;
    font-size: 11px;
    color: var(--cui-muted);
    background: color-mix(in srgb, var(--cui-text) 5%, transparent);
  }
  .cui-waiting-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  .cui-waiting-item {
    min-width: 0;
    border: 1px solid color-mix(in srgb, var(--cui-border) 80%, transparent);
    border-radius: 8px;
    background: var(--cui-card);
    overflow: hidden;
  }
  .cui-waiting-summary {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 7px 9px;
    cursor: pointer;
    list-style: none;
    min-width: 0;
  }
  .cui-waiting-summary::-webkit-details-marker { display: none; }
  .cui-waiting-summary:focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: -2px;
  }
  .cui-waiting-summary-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  .cui-waiting-status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-accent);
  }
  .cui-waiting-status-dot[data-status="unknown"] { background: var(--cui-amber); }
  .cui-waiting-status-dot[data-status="blocked"] { background: var(--cui-danger, #e05252); }
  .cui-waiting-status-dot[data-status="accepted"] { background: var(--cui-ok, #3aa76d); }
  .cui-waiting-status-dot[data-status="cancelled"],
  .cui-waiting-status-dot[data-status="stopped"] { background: var(--cui-muted); }
  .cui-waiting-item-title {
    font-weight: 600;
    font-size: 12px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .cui-waiting-chip {
    display: inline-flex;
    align-items: center;
    padding: 1px 5px;
    border-radius: 5px;
    font-size: 10px;
    border: 1px solid var(--cui-border);
    color: var(--cui-muted);
    background: color-mix(in srgb, var(--cui-text) 4%, transparent);
  }
  .cui-waiting-chip[data-status="unknown"] { color: var(--cui-amber); border-color: color-mix(in srgb, var(--cui-amber) 45%, transparent); }
  .cui-waiting-chip[data-status="blocked"] { color: var(--cui-danger, #e05252); border-color: color-mix(in srgb, var(--cui-danger, #e05252) 45%, transparent); }
  .cui-waiting-chip[data-status="accepted"] { color: var(--cui-ok, #3aa76d); border-color: color-mix(in srgb, var(--cui-ok, #3aa76d) 45%, transparent); }
  .cui-waiting-summary-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    font-size: 11px;
    color: var(--cui-muted);
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .cui-waiting-timeout-warn {
    color: var(--cui-amber);
    font-weight: 600;
  }
  .cui-waiting-wakeup-tag {
    color: var(--cui-accent);
    font-weight: 500;
  }
  .cui-waiting-detail {
    border-top: 1px solid color-mix(in srgb, var(--cui-border) 70%, transparent);
    padding: 7px 9px;
    display: flex;
    flex-direction: column;
    gap: 5px;
    background: color-mix(in srgb, var(--cui-text) 2%, transparent);
    min-width: 0;
  }
  .cui-waiting-node {
    display: grid;
    grid-template-columns: 7.4em minmax(0, 1fr);
    gap: 6px;
    font-size: 11px;
    align-items: start;
  }
  @media (max-width: 390px) {
    .cui-waiting-node {
      grid-template-columns: 1fr;
      gap: 2px;
    }
  }
  .cui-waiting-node-name {
    color: var(--cui-muted);
    font-weight: 600;
  }
  .cui-waiting-node-body {
    color: var(--cui-text);
    overflow-wrap: anywhere;
  }
  .cui-waiting-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding-top: 4px;
  }
  .cui-waiting-reject-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding-top: 2px;
  }
  .cui-waiting-reject-input {
    flex: 1 1 140px;
    min-width: 0;
    padding: 4px 8px;
    font-size: 11.5px;
    color: var(--cui-text);
    background: var(--cui-card);
    border: 1px solid var(--cui-border);
    border-radius: 6px;
  }
  .cui-waiting-audit {
    margin-top: 3px;
    font-size: 10.5px;
    color: var(--cui-muted);
  }
  .cui-waiting-audit summary {
    cursor: pointer;
  }
  .cui-waiting-audit-row {
    padding: 2px 0;
    overflow-wrap: anywhere;
  }
`
