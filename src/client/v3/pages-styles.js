/**
 * src/client/v3/pages-styles.js — V3 剩余全页面四套独立架构精装与有色浅色去白底样式
 *
 * 严格约束：
 *   1. 禁止在模板字符串注释内使用反引号，请仅使用单引号 '。
 *   2. 所有 'html[data-ds-theme-source="light"] ...' 规则必须单行前缀不带同行逗号，
 *      以便 'expandLightThemeSelectors()' 准确展开多宿主选择器。
 *   3. 全面消除浅色模式直白纯白 (#FFFFFF / #fff) 底色：
 *      - 'slate' (原生简约): 清透雾冰淡蓝
 *      - 'linen' (温润纸感): 带一点陶土色的暖砂纸
 *      - 'glass' (晨雾琉璃): 清润晨雾淡绿云母玻璃
 *      - 'prism' (星夜幻想): 高雅温润浅紫月光丁香
 */

export const CSS_CUI_PAGES = `
  /* ============================================================================
   * 0. 共享内页基础与四套 CuiPageLeadBand 结构组件
   * ============================================================================ */
  .cui-page-wrap {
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
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 3px;
  }
  .dnb-panel.cui-v3-host .dnb-seg.cui-settings-seg .dnb-seg-btn::after {
    display: none !important;
  }
  .dnb-panel.cui-v3-host .dnb-seg:not(.cui-ed-seg):not(.cui-cdx-seg):not(.cui-prm-seg) {
    background: var(--cui-well) !important;
    border-color: var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host .dnb-seg-btn {
    font-size: 12.5px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-seg:not(.cui-ed-seg):not(.cui-cdx-seg):not(.cui-prm-seg) {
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
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-canvas {
    background-color: var(--cui-well) !important;
    background-image: radial-gradient(color-mix(in srgb, var(--cui-faint) 34%, transparent) 1px, transparent 1px) !important;
    border-color: var(--cui-border) !important;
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
    background: linear-gradient(175deg, var(--cui-well) 0%, var(--cui-rail) 100%) !important;
    border-color: var(--cui-border-strong) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-liquid-membrane {
    background: color-mix(in srgb, var(--cui-card) 86%, transparent) !important;
    border-color: var(--cui-border) !important;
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
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-tpl-card {
    background: var(--cui-card) !important;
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
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-tpl-card,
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
    border-radius: 14px !important;
    background: var(--cui-well) !important;
    border: 0.5px solid var(--cui-border-strong) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-sec-send {
    border-radius: 50% !important;
    background: var(--cui-accent) !important;
    color: #FAF1E8 !important;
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
    border: 0.5px solid var(--cui-border-strong) !important;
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
    font-family: var(--cui-font-title) !important;
    font-size: 13px !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-doc-summary {
    font-family: var(--cui-font-title);
    font-size: 12.25px;
    line-height: 1.58;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-msg-body,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-msg-text,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-turn-reply-item,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-qa-q,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-acc-sub {
    font-family: var(--cui-font-title) !important;
    line-height: 1.65;
  }

  /* ============================================================================
   * 4. THEME C: 晨雾琉璃 ('glass') 云母玻璃与终端舱内页精装
   * ============================================================================ */
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card[data-tone],
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-acc-card.dnb-wall-box {
    border-radius: 12px !important;
    border: 1px solid var(--cui-border-strong) !important;
    background: var(--cui-card) !important;
    box-shadow: var(--cui-bevel) !important;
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
    background: var(--cui-card) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-sec-shell {
    border-radius: 22px !important;
    border: 1px solid var(--cui-mica-rim) !important;
    background: var(--cui-well) !important;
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
    border: 1px solid var(--cui-border-strong) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-flow-stage {
    border-radius: 10px !important;
    border: 1px solid var(--cui-border-strong) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-liquid-canvas {
    border-radius: 14px !important;
    border: 1px solid var(--cui-mica-rim-soft) !important;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-liquid-membrane {
    border-radius: 12px !important;
    border: 1px solid var(--cui-border-strong) !important;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-preset-card,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-ledger-chip,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-tpl-card,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-safety-banner,
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-bound-quickbar {
    border-radius: 10px !important;
    border: 1px solid var(--cui-border-strong) !important;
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
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-acc-card[data-open="1"] > .dnb-acc-head {
    border-bottom: 1px solid var(--cui-border) !important;
    box-shadow: inset 0 1.5px 0 rgba(155, 114, 203, 0.35) !important;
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
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
    box-shadow: inset 0 1.5px 0 rgba(91, 137, 214, 0.50), var(--cui-bevel) !important;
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
    border: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-canvas {
    border-radius: 6px !important;
    border: 1px solid var(--cui-border) !important;
    box-shadow: inset 0 1.5px 0 rgba(155, 114, 203, 0.36) !important;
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
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-ledger-grid,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-tpl-grid {
    gap: 0 !important;
    padding: 0 !important;
    border: 1px solid var(--cui-border) !important;
    border-radius: 6px !important;
    overflow: hidden !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-ledger-chip,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-tpl-card {
    border-radius: 0 !important;
    border: none !important;
    border-right: 1px solid var(--cui-border) !important;
    border-bottom: 1px solid var(--cui-border) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card[data-active="1"] {
    background: var(--cui-card-hover) !important;
    box-shadow: inset 0 2px 0 #4C8DF6, inset 0 0 0 1px rgba(155, 114, 203, 0.55) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card[data-active="1"] {
    background: var(--cui-card-hover) !important;
    box-shadow: inset 0 2px 0 #4B79D6, inset 0 0 0 1px rgba(107, 76, 199, 0.55) !important;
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
   * 6. 记忆 (随身轻便签 + 活力条) VS 档案 (双层工程卷宗 + 桌面在用横带) 差异化视觉
   * ============================================================================ */

  /* 6.1 参谋记忆: 轻便签脉络流 */
  .cui-mem-list {
    gap: 5px;
  }
  .cui-mem-note-head {
    flex-direction: row !important;
    align-items: stretch !important;
    gap: 9px !important;
    padding: 8px 10px !important;
  }
  .cui-mem-stem {
    width: 3px;
    border-radius: 99px;
    flex-shrink: 0;
    background: var(--cui-cyan);
    opacity: 0.85;
  }
  .cui-mem-stem[data-cat="rule"] {
    background: var(--cui-red);
  }
  .cui-mem-stem[data-cat="decision"] {
    background: var(--cui-accent-hi);
  }
  .cui-mem-stem[data-cat="lesson"] {
    background: var(--cui-amber);
  }
  .cui-mem-stem[data-cat="bond"] {
    background: var(--cui-magenta);
  }
  .cui-mem-note-main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .cui-mem-note-title {
    font-size: 12.25px !important;
    font-weight: 500 !important;
  }
  .cui-mem-cat-txt {
    font-size: 10px;
    color: var(--cui-faint);
    white-space: nowrap;
  }
  .cui-mem-vital {
    position: relative;
    width: 32px;
    height: 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-well) 60%, transparent);
    border: 1px solid color-mix(in srgb, var(--cui-border) 82%, transparent);
    overflow: hidden;
    flex-shrink: 0;
  }
  .cui-mem-vital-fill {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #22c55e, #4ade80);
    transition: width 180ms ease, background 180ms ease;
  }
  .cui-mem-vital-fill[data-level="low"] {
    background: linear-gradient(90deg, #ef4444, #f87171);
    box-shadow: 0 0 6px rgba(248, 113, 113, 0.35);
  }
  .cui-mem-vital-fill[data-level="orange"] {
    background: linear-gradient(90deg, #f97316, #fb923c);
    box-shadow: 0 0 6px rgba(251, 146, 60, 0.32);
  }
  .cui-mem-vital-fill[data-level="yellow"] {
    background: linear-gradient(90deg, #eab308, #facc15);
    box-shadow: 0 0 6px rgba(250, 204, 21, 0.30);
  }
  .cui-mem-vital-fill[data-level="high"] {
    background: linear-gradient(90deg, #22c55e, #4ade80);
    box-shadow: 0 0 6px rgba(74, 222, 128, 0.30);
  }
  html[data-ds-theme-source="light"] .cui-mem-vital-fill[data-level="low"] {
    background: #dc2626;
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .cui-mem-vital-fill[data-level="orange"] {
    background: #ea580c;
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .cui-mem-vital-fill[data-level="yellow"] {
    background: #ca8a04;
    box-shadow: none;
  }
  html[data-ds-theme-source="light"] .cui-mem-vital-fill[data-level="high"] {
    background: #16a34a;
    box-shadow: none;
  }

  /* 6.2 经验与档案柜: 桌面在用横带（左 3px 竖条 + 极简浅底） */
  .cui-desk-strip {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 9px 12px;
    margin-bottom: 10px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    border-left: 3px solid var(--cui-accent);
    background: color-mix(in srgb, var(--cui-accent) 6%, var(--cui-card));
  }
  .cui-desk-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11px;
    font-weight: 600;
    color: var(--cui-accent-hi);
  }
  .cui-desk-pills {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-desk-pill {
    height: 23px;
    padding: 0 9px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-text);
    font-family: inherit;
    font-size: 11px;
    cursor: pointer;
    transition: border-color 120ms ease, background 120ms ease;
  }
  .cui-desk-pill:hover,
  .cui-desk-pill[data-active="1"] {
    border-color: var(--cui-accent);
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }
  [data-cui-theme="linen"] .cui-desk-strip {
    border-radius: 0;
    border: none;
    border-left: 2.5px solid var(--cui-accent);
    background: color-mix(in srgb, var(--cui-accent) 6%, transparent);
    padding: 6px 10px;
  }
  [data-cui-theme="linen"] .cui-desk-pill {
    border-radius: 999px;
  }

  /* 6.3 经验与档案柜: 轻盈发丝双层卷宗卡片 (去盒中盒 + 等宽计数) */
  .cui-doc-list {
    gap: 10px;
  }
  .cui-doc-dossier {
    overflow: hidden;
  }
  .cui-doc-dossier[data-cat="wiki"] {
    border-left: 3px solid var(--cui-accent);
  }
  .cui-doc-dossier[data-cat="desktop"] {
    border-left: 3px solid var(--cui-green);
  }
  .cui-doc-dossier[data-cat="global"] {
    border-left: 3px solid var(--cui-magenta);
  }
  .cui-doc-dossier[data-cat="session"] {
    border-left: 3px solid var(--cui-cyan);
  }
  .cui-doc-ribbon {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 13px 6px;
    background: transparent;
    border-bottom: 1px solid color-mix(in srgb, var(--cui-border) 55%, transparent);
    cursor: pointer;
  }
  .cui-doc-ribbon[data-flat="1"] {
    background: transparent;
    border-bottom: none;
    padding: 6px 13px 0;
  }
  [data-cui-theme="linen"] .cui-doc-ribbon[data-flat="1"] {
    padding: 0 0 3px;
  }
  .cui-doc-ribbon-left {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex-wrap: wrap;
  }
  .cui-doc-kind {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 0;
    border-radius: 0;
    background: transparent;
    border: none;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--cui-cyan);
    white-space: nowrap;
  }
  .cui-doc-kind-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-cyan);
  }
  .cui-doc-kind-dot[data-cat="wiki"] {
    background: var(--cui-accent-hi);
  }
  .cui-doc-kind-dot[data-cat="desktop"] {
    background: var(--cui-green);
  }
  .cui-doc-kind-dot[data-cat="global"] {
    background: var(--cui-magenta);
  }
  .cui-doc-kind[data-cat="wiki"] {
    color: var(--cui-accent-hi);
  }
  .cui-doc-kind[data-cat="desktop"] {
    color: var(--cui-green);
  }
  .cui-doc-kind[data-cat="global"] {
    color: var(--cui-magenta);
  }
  .cui-doc-kind-text {
    font-size: 10.5px;
    color: var(--cui-faint);
    white-space: nowrap;
  }
  .cui-doc-tag {
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    padding: 1px 7px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-muted);
    white-space: nowrap;
  }
  .cui-doc-relay-mini {
    flex-shrink: 0;
    height: 21px;
    padding: 0 8px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: transparent;
    color: var(--cui-accent-hi);
    font-family: inherit;
    font-size: 10px;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .cui-doc-relay-mini:hover {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
  }
  [data-cui-theme="linen"] .cui-doc-relay-mini {
    height: auto;
    padding: 0 2px;
    border: none;
    background: transparent;
    color: var(--cui-accent-hi);
  }
  .cui-doc-title {
    font-size: 13px !important;
    font-weight: 600 !important;
  }
  .cui-doc-summary {
    font-size: 11.75px;
    line-height: 1.54;
    color: var(--cui-muted);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-word;
  }
  .cui-doc-footmeta {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 2px;
    font-family: var(--cui-font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 10px;
    color: var(--cui-faint);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-doc-ribbon:not([data-flat="1"]) {
    background: var(--cui-well) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-doc-kind {
    background: var(--cui-card) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-desk-pill {
    background: var(--cui-card) !important;
  }

  /* ============================================================================
   * 7. 全局自定义悬停提示卡 (CuiTooltipLayer) + 主题化范围菜单 (.cui-scope-*)
   * ============================================================================ */
  @keyframes cuiTipIn {
    from { opacity: 0; transform: translateY(2px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .cui-tooltip {
    position: fixed;
    z-index: 9999;
    pointer-events: none;
    max-width: 256px;
    padding: 8px 10px;
    border-radius: var(--cui-card-radius);
    background: var(--cui-card);
    border: 1px solid var(--cui-border-strong);
    color: var(--cui-text);
    box-shadow: var(--cui-bevel), 0 12px 28px rgba(0, 0, 0, 0.36);
    animation: cuiTipIn 120ms ease-out;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-tooltip {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
    box-shadow: var(--cui-bevel), 0 10px 24px rgba(18, 30, 51, 0.14) !important;
  }
  .cui-tooltip-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 3px;
  }
  .cui-tooltip-title {
    font-family: var(--cui-font-title);
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text);
    line-height: 1.35;
  }
  .cui-tooltip-meta {
    flex-shrink: 0;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--cui-accent-soft);
    border: 1px solid var(--cui-accent-border);
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    color: var(--cui-accent-hi);
    white-space: nowrap;
  }
  .cui-tooltip-body {
    font-size: 11.5px;
    line-height: 1.52;
    color: var(--cui-muted);
    word-break: break-word;
  }

  /* 4 套主题专属悬停提示卡质感 */
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-tooltip {
    border-radius: 11px;
    border-width: 0.5px;
    box-shadow: var(--cui-ed-shadow);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-tooltip-title,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-tooltip-body {
    font-family: var(--cui-font-title);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-tooltip-meta {
    border-radius: 999px;
    border-width: 0.5px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-tooltip {
    border-radius: 12px;
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim);
    backdrop-filter: blur(20px) saturate(140%);
    -webkit-backdrop-filter: blur(20px) saturate(140%);
    box-shadow: var(--cui-mica-edge), 0 12px 30px rgba(0, 0, 0, 0.42);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-tooltip {
    background: rgba(238, 248, 242, 0.96) !important;
    border-color: rgba(18, 76, 52, 0.22) !important;
    box-shadow: inset 0 1px 0 rgba(246, 253, 249, 0.85), 0 10px 26px rgba(16, 48, 34, 0.14) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-tooltip {
    border-radius: 6px;
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-tooltip::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad);
  }

  /* 可提示元素鼠标手型微提示 (不破坏按钮自身 cursor) */
  .cui-pg-classic-meta[data-cui-tip],
  .cui-pg-ed-meta[data-cui-tip],
  .cui-pg-cdx-meta[data-cui-tip],
  .cui-pg-prm-meta[data-cui-tip],
  .cui-desk-label[data-cui-tip],
  .cui-mem-vital[data-cui-tip] {
    cursor: help;
  }

  /* 主题化资料范围选择器 (.cui-scope-*) */
  .cui-scope-wrap {
    position: relative;
    flex-shrink: 0;
  }
  .cui-scope-btn {
    height: 28px;
    padding: 0 9px;
    border-radius: var(--cui-btn-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    font-size: 12px;
    font-weight: 500;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    white-space: nowrap;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-scope-btn:hover,
  .cui-scope-btn[data-open="1"] {
    border-color: var(--cui-accent-border);
    background: var(--cui-card-hover);
  }
  .cui-scope-btn-lbl {
    white-space: nowrap;
  }
  .cui-scope-caret {
    font-size: 10px;
    color: var(--cui-faint);
    transition: transform 140ms ease;
  }
  .cui-scope-btn[data-open="1"] .cui-scope-caret {
    transform: rotate(180deg);
    color: var(--cui-accent-hi);
  }
  .cui-scope-menu {
    position: absolute;
    top: calc(100% + 5px);
    right: 0;
    width: 248px;
    padding: 5px;
    border-radius: var(--cui-radius);
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel), 0 16px 38px rgba(0, 0, 0, 0.50);
    z-index: 45;
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-scope-menu {
    background: var(--cui-card) !important;
    border-color: var(--cui-border-strong) !important;
    box-shadow: var(--cui-bevel), 0 12px 30px rgba(18, 30, 51, 0.14) !important;
  }
  .cui-scope-opt {
    width: 100%;
    padding: 6px 8px;
    border-radius: var(--cui-btn-radius);
    border: 1px solid transparent;
    background: transparent;
    color: var(--cui-text);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 2px;
    transition: background 120ms ease, border-color 120ms ease;
  }
  .cui-scope-opt:hover {
    background: var(--cui-well);
    border-color: var(--cui-border);
  }
  .cui-scope-opt[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent-border);
  }
  .cui-scope-opt-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .cui-scope-opt-name {
    font-size: 12px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-scope-opt[data-active="1"] .cui-scope-opt-name {
    color: var(--cui-accent-hi);
  }
  .cui-scope-opt-badge {
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    color: var(--cui-faint);
    white-space: nowrap;
  }
  .cui-scope-opt[data-active="1"] .cui-scope-opt-badge {
    color: var(--cui-accent-hi);
    border-color: var(--cui-accent-border);
  }
  .cui-scope-opt-sub {
    font-size: 10.5px;
    line-height: 1.4;
    color: var(--cui-muted);
  }

  /* 4 套主题专属 .cui-scope-menu 细节 */
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-scope-btn {
    border-radius: 999px;
    padding: 0 11px;
    font-family: var(--cui-font-title);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-scope-menu {
    border-radius: 13px;
    border-width: 0.5px;
    box-shadow: var(--cui-ed-shadow);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-scope-opt-name,
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-scope-opt-sub {
    font-family: var(--cui-font-title);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-scope-menu {
    border-radius: 13px;
    background: var(--cui-mica-card-raised);
    border-color: var(--cui-mica-rim);
    backdrop-filter: blur(22px) saturate(145%);
    -webkit-backdrop-filter: blur(22px) saturate(145%);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-scope-menu {
    background: rgba(238, 248, 242, 0.96) !important;
    border-color: rgba(18, 76, 52, 0.20) !important;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-scope-menu {
    border-radius: 6px;
    border-top: 1.5px solid var(--cui-magenta);
  }

  /* ============================================================================
   * 8. 顶栏首位「参谋昵称 + 版本号 + 极简星星图标」
   * ============================================================================ */
  .cui-chief-name {
    flex-shrink: 0;
    max-width: 118px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-head-ver {
    flex-shrink: 0;
    font-family: var(--cui-font-mono);
    font-size: 10px;
    line-height: 1;
    padding: 2px 5px;
    border-radius: 4px;
    background: var(--cui-well);
    border: 1px solid var(--cui-border);
    color: var(--cui-faint);
    white-space: nowrap;
    cursor: help;
  }
  .cui-head-ver[data-stale="1"] {
    color: var(--cui-amber);
    border-color: var(--cui-amber);
    background: var(--cui-amber-soft);
  }
  .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn {
    width: 22px !important;
    height: 22px !important;
    padding: 0 !important;
    gap: 0 !important;
    border-radius: 999px !important;
    border-color: transparent !important;
    background: transparent !important;
    color: var(--cui-faint) !important;
    box-shadow: none !important;
  }
  .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn:hover {
    background: rgba(250, 204, 21, 0.14) !important;
    border-color: rgba(250, 204, 21, 0.45) !important;
    color: #FDE047 !important;
  }
  .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn[data-starred="1"] {
    background: transparent !important;
    border-color: transparent !important;
    color: #FACC15 !important;
    box-shadow: none !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn {
    background: transparent !important;
    border-color: transparent !important;
    color: var(--cui-faint) !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn:hover {
    background: rgba(234, 179, 8, 0.16) !important;
    border-color: rgba(234, 179, 8, 0.45) !important;
    color: #B45309 !important;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .dnb-star-btn.cui-star-icon-btn[data-starred="1"] {
    background: transparent !important;
    border-color: transparent !important;
    color: #D97706 !important;
    box-shadow: none !important;
  }
  .cui-head-ctx {
    font-size: 11px;
    color: var(--cui-faint);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* ============================================================================
   * 9. 正交收束增强：记忆 3 桶、资料正交栏、可折叠画像与语音手记角标
   * ============================================================================ */
  .cui-chip-dot[data-cat="clue"] {
    background: var(--cui-green);
  }
  .cui-ed-kicker-dot[data-cat="clue"] {
    background: var(--cui-green);
  }
  .cui-mem-stem[data-cat="clue"] {
    background: var(--cui-green);
  }
  .cui-prm-micro-badge[data-cat="clue"] {
    color: var(--cui-green);
    background: var(--cui-green-soft);
    border-color: var(--cui-green);
  }
  .cui-mem-profile-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex: 1 1 auto;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .cui-mem-profile-inline {
    font-size: 11px;
    color: var(--cui-faint);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
    flex: 1 1 auto;
  }
  .cui-docs-scope-bar {
    margin-bottom: 6px;
    align-items: center;
  }
  .cui-scope-divider {
    width: 1px;
    height: 14px;
    background: var(--cui-border);
    margin: 0 2px;
    flex-shrink: 0;
  }
  .cui-cold-toggle {
    flex-shrink: 0;
    font-size: 11px;
  }
  .cui-cold-toggle[data-active="1"] {
    border-color: var(--cui-accent-border);
    background: var(--cui-accent-soft);
    color: var(--cui-accent-hi);
  }
  .cui-voice-head-btn {
    position: relative;
  }
  .cui-voice-inbox-dot {
    position: absolute;
    top: -3px;
    right: -3px;
    min-width: 14px;
    height: 14px;
    padding: 0 3px;
    border-radius: 999px;
    background: var(--cui-accent);
    color: #f8fafc;
    font-family: var(--cui-font-mono);
    font-size: 9px;
    font-weight: 700;
    line-height: 14px;
    text-align: center;
    pointer-events: none;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
  }

  /* ============================================================================
   * 10. V3 四套独立视觉架构语音界面 (slate / linen / glass / prism) + 手记箱
   * ============================================================================ */
  .dnb-panel.cui-v3-host .dnb-voice-stage.cui-voice-stage {
    background: var(--cui-panel);
    color: var(--cui-text);
    font-family: var(--cui-font-sans);
    justify-content: flex-start;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 16px 16px 18px;
    gap: 10px;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-glow {
    inset: 0;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-title {
    color: var(--cui-text);
    font-family: var(--cui-font-title);
    text-shadow: none;
    letter-spacing: -0.01em;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-sub {
    color: var(--cui-muted);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-caption {
    background: var(--cui-card);
    border-color: var(--cui-border-strong);
    border-radius: var(--cui-card-radius);
    color: var(--cui-text);
    box-shadow: var(--cui-bevel);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-handoff-card {
    background: var(--cui-card);
    border-color: var(--cui-accent-border);
    border-radius: var(--cui-card-radius);
    color: var(--cui-text);
    box-shadow: var(--cui-shadow);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-orb {
    border-radius: 50% !important;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-pill-btn {
    border-radius: var(--cui-btn-radius);
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    color: var(--cui-text);
    padding: 4px 10px;
    font-size: 11px;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-pill-btn:hover {
    background: var(--cui-card-hover);
    border-color: var(--cui-accent-border);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-pill-btn[data-active="1"] {
    background: var(--cui-accent-soft);
    border-color: var(--cui-accent);
    color: var(--cui-accent-hi);
  }
  .cui-vs-head {
    position: relative;
    z-index: 2;
    flex-shrink: 0;
  }
  .cui-vs-state-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--cui-green);
    box-shadow: 0 0 8px var(--cui-green-soft);
    flex-shrink: 0;
  }
  .cui-vs-state-dot[data-state="recording"] {
    background: var(--cui-red);
    box-shadow: 0 0 9px var(--cui-red-soft);
  }
  .cui-vs-state-dot[data-state="thinking"] {
    background: var(--cui-amber);
    box-shadow: 0 0 9px var(--cui-amber-soft);
  }
  .cui-vs-state-dot[data-state="speaking"] {
    background: var(--cui-cyan);
    box-shadow: 0 0 9px var(--cui-cyan-soft);
  }
  .cui-vs-state-dot[data-state="idle"][data-standby="1"] {
    background: var(--cui-cyan);
    box-shadow: 0 0 9px var(--cui-cyan-soft);
    opacity: 0.92;
  }
  .cui-vs-standby-heard {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: -2px;
    padding: 3px 10px;
    border-radius: 999px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    color: var(--cui-muted);
    font-size: 11px;
    max-width: 88%;
  }
  .cui-vs-standby-heard > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-vs-tag {
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 4px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    color: var(--cui-muted);
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    line-height: 1.3;
  }
  .cui-vs-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 15px;
    height: 15px;
    padding: 0 4px;
    border-radius: 999px;
    background: var(--cui-accent);
    color: #f8fafc;
    font-family: var(--cui-font-mono);
    font-size: 9.5px;
    font-weight: 700;
  }

  /* Theme A: slate (原生简约 — 机械遥测与精密刻度) */
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="slate"] .cui-vs-slate-bar {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
    margin-bottom: 4px;
  }
  .cui-vs-slate-mono {
    font-family: var(--cui-font-mono);
    font-size: 10.5px;
    letter-spacing: 0.06em;
    color: var(--cui-cyan);
  }
  .cui-vs-dial-ticks {
    position: absolute;
    inset: 4px;
    border-radius: 50%;
    border: 1.5px dashed var(--cui-border-strong);
    opacity: 0.65;
    pointer-events: none;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="slate"] .dnb-voice-orb {
    border-color: var(--cui-border-strong);
    box-shadow: 0 12px 34px rgba(15, 23, 42, 0.34), inset 0 1px 0 rgba(190, 218, 255, 0.25);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="slate"] .dnb-voice-caption {
    background: var(--cui-well);
    box-shadow: var(--cui-well-shadow);
  }

  /* Theme B: linen (温润纸感 — 零霓虹陶土印章与衬线对谈室) */
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-stage-glow {
    opacity: 0.24;
    background:
      radial-gradient(circle at 26% 24%, rgba(217, 119, 87, 0.24), transparent 46%),
      radial-gradient(circle at 78% 72%, rgba(212, 176, 109, 0.22), transparent 48%);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .cui-vs-ed-head {
    width: min(92%, 400px);
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 0 2px 6px;
    border-bottom: 0.5px solid var(--cui-border);
    margin-bottom: 4px;
  }
  .cui-vs-ed-kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-family: var(--cui-font-title);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--cui-text);
  }
  .cui-vs-ed-meta {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-accent-hi);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb {
    background: radial-gradient(circle at 35% 30%, rgba(217, 119, 87, 0.45), rgba(38, 38, 36, 0.72));
    border-color: var(--cui-accent-border);
    box-shadow: 0 12px 32px rgba(92, 46, 26, 0.24), inset 0 1px 2px rgba(250, 241, 232, 0.35);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-halo {
    background: conic-gradient(from 0deg, #D97757, #D4B06D, #8CA87E, #D97757);
    opacity: 0.38;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-blob-a { background: #D97757; }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-blob-b { background: #D4B06D; }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-blob-c { background: #8CA87E; }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-ring,
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb-ring-2 {
    border-color: rgba(217, 119, 87, 0.48);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-caption {
    border: 0;
    border-left: 2.5px solid var(--cui-accent);
    border-radius: 0 10px 10px 0;
    background: var(--cui-card);
    font-family: var(--cui-font-title);
    text-align: left;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-stage-pill-btn {
    border-radius: 999px;
  }

  /* Theme C: glass (晨雾琉璃 — 悬浮云母胶囊 + 液态玻璃控制岛) */
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="glass"] .cui-vs-glass-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 4px 11px;
    border-radius: 999px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    backdrop-filter: blur(18px) saturate(145%);
    -webkit-backdrop-filter: blur(18px) saturate(145%);
    box-shadow: var(--cui-bevel);
  }
  .cui-vs-glass-cube {
    width: 8px;
    height: 8px;
    border-radius: 2px;
    background: var(--cui-accent);
    box-shadow: 0 0 8px var(--cui-accent-soft);
  }
  .cui-vs-glass-cube[data-state="recording"] { background: var(--cui-red); }
  .cui-vs-glass-cube[data-state="speaking"] { background: var(--cui-green); }
  .cui-vs-glass-lbl {
    font-size: 11px;
    font-weight: 500;
    color: var(--cui-text);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="glass"] .dnb-voice-orb {
    background: rgba(24, 24, 27, 0.36);
    border-color: var(--cui-border-strong);
    backdrop-filter: blur(20px);
    -webkit-backdrop-filter: blur(20px);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="glass"] .dnb-voice-orb {
    background: rgba(16, 48, 34, 0.24);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="glass"] .cui-vs-glass-dock {
    padding: 7px 10px;
    border-radius: 16px;
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    backdrop-filter: blur(18px) saturate(145%);
    -webkit-backdrop-filter: blur(18px) saturate(145%);
    box-shadow: var(--cui-shadow);
  }

  /* Theme D: prism (星夜幻想 — 四色光谱折光 + 零缝蚀刻便当盒) */
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .cui-vs-prism-head {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    background: var(--cui-card);
    box-shadow: var(--cui-bevel);
  }
  .cui-vs-prism-dots {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .cui-vs-prism-dots > span {
    width: 6px;
    height: 6px;
    border-radius: 50%;
  }
  .cui-vs-prism-title {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    letter-spacing: 0.08em;
    color: var(--cui-muted);
  }
  .cui-vs-prism-code {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    font-weight: 600;
    color: var(--cui-accent-hi);
  }
  .cui-vs-prism-rim {
    position: absolute;
    inset: 9px;
    border-radius: 50%;
    padding: 1.5px;
    background: conic-gradient(from 0deg, #4C8DF6, #9B72CB, #D96570, #F2B84B, #4C8DF6);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor;
    mask-composite: exclude;
    opacity: 0.55;
    pointer-events: none;
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .dnb-voice-orb-halo {
    background: conic-gradient(from 0deg, #4C8DF6, #9B72CB, #D96570, #F2B84B, #4C8DF6);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .dnb-voice-caption {
    border-radius: 6px;
    border-top: 1.5px solid var(--cui-magenta);
  }
  .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .dnb-voice-stage-pill-btn {
    border-radius: 5px;
    font-size: 11px;
  }

  /* 独立内嵌语音手记收件箱 (.cui-voice-inbox-panel) */
  .dnb-panel.cui-v3-host .dnb-voice-inbox-card.cui-voice-inbox-panel {
    position: relative;
    z-index: 2;
    width: min(94%, 440px);
    max-height: 210px;
    display: flex;
    flex-direction: column;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border-strong);
    background: var(--cui-card);
    box-shadow: var(--cui-shadow);
    overflow: hidden;
    flex-shrink: 0;
  }
  .dnb-panel.cui-v3-host .cui-voice-inbox-panel[data-cui-theme="linen"] {
    border-left: 2.5px solid var(--cui-accent);
  }
  .dnb-panel.cui-v3-host .cui-voice-inbox-panel[data-cui-theme="glass"] {
    border-radius: 13px;
    backdrop-filter: blur(18px) saturate(145%);
    -webkit-backdrop-filter: blur(18px) saturate(145%);
  }
  .dnb-panel.cui-v3-host .cui-voice-inbox-panel[data-cui-theme="prism"] {
    border-radius: 6px;
    border-top: 1.5px solid var(--cui-cyan);
  }
  .cui-vs-inbox-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 10px;
    border-bottom: 1px solid var(--cui-border);
    background: var(--cui-well);
    flex-wrap: wrap;
  }
  .cui-vs-inbox-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--cui-text);
    flex-wrap: wrap;
  }
  .cui-vs-inbox-cnt {
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-muted);
  }
  .cui-vs-inbox-dir {
    padding: 5px 10px;
    font-family: var(--cui-font-mono);
    font-size: 10px;
    color: var(--cui-faint);
    border-bottom: 1px solid var(--cui-border);
    word-break: break-all;
  }
  .cui-vs-inbox-digest {
    padding: 5px 10px;
    font-size: 10.5px;
    color: var(--cui-green);
    border-bottom: 1px solid var(--cui-border);
  }
  .cui-vs-inbox-list {
    overflow-y: auto;
    max-height: 156px;
  }
  .dnb-panel.cui-v3-host .dnb-voice-inbox-row.cui-vs-inbox-row {
    border-top: 1px solid var(--cui-border);
    padding: 7px 10px;
    align-items: center;
    font-size: 11.5px;
  }
  .dnb-panel.cui-v3-host .dnb-voice-inbox-row.cui-vs-inbox-row:first-child {
    border-top: 0;
  }
  .cui-vs-inbox-empty {
    padding: 10px 12px;
    font-size: 11px;
    line-height: 1.5;
    color: var(--cui-muted);
  }

  /* 浅色去纯白保护 (单行前缀，无逗号，适配 4 套有色浅底) */
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-title {
    color: var(--cui-text);
    text-shadow: none;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage .dnb-voice-stage-sub {
    color: var(--cui-muted);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="slate"] .dnb-voice-orb {
    background: rgba(30, 64, 132, 0.24);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="linen"] .dnb-voice-orb {
    background: radial-gradient(circle at 35% 30%, rgba(201, 99, 64, 0.56), rgba(82, 62, 52, 0.72));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-stage[data-cui-theme="prism"] .dnb-voice-orb {
    background: rgba(68, 46, 128, 0.28);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-voice-inbox-dot {
    color: #F4F7FC;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host .cui-vs-badge {
    color: #F4F7FC;
  }

  /* ============================================================================
   * 11. 数值等宽对齐 + 全屏宽屏工作台 (max-width 1120px + 4 格 KPI + 2 列栅格)
   * ============================================================================ */
  .cui-rail-cnt,
  .cui-ed-tab-cnt,
  .cui-head-ver,
  .cui-pg-classic-meta,
  .cui-pg-ed-meta,
  .cui-pg-cdx-meta,
  .cui-pg-prm-meta,
  .cui-vs-badge,
  .cui-vs-inbox-cnt,
  .cui-voice-inbox-dot,
  .dnb-acc-badge,
  .dnb-ledger-chip-val,
  .dnb-budget-meta {
    font-variant-numeric: tabular-nums;
  }

  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage {
    padding: 20px 26px 28px;
  }
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .cui-kpi-grid,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .cui-page-wrap,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > .dnb-view,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-stage > div,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-banner,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-slim-bar,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-ed-composer-card,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-cdx-composer-pill,
  .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-prm-slim-box {
    max-width: 1120px;
    width: 100%;
    margin-left: auto;
    margin-right: auto;
  }

  .cui-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 14px;
  }
  .cui-kpi-card {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
    padding: 11px 14px;
    border-radius: var(--cui-card-radius);
    border: 1px solid var(--cui-border);
    background: color-mix(in srgb, var(--cui-card) 74%, transparent);
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.2);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.2);
    color: var(--cui-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-kpi-card:hover {
    border-color: var(--cui-border-strong);
    background: var(--cui-card-hover);
  }
  .cui-kpi-card[data-active="1"] {
    border-color: var(--cui-accent-border);
  }
  .cui-kpi-label {
    font-size: 11px;
    color: var(--cui-faint);
  }
  .cui-kpi-val {
    font-size: 20px;
    font-weight: 600;
    line-height: 1.2;
    font-variant-numeric: tabular-nums;
    color: var(--cui-text);
  }
  .cui-kpi-sub {
    font-size: 11px;
    color: var(--cui-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-kpi-card {
    background: rgb(16 22 42 / min(.78, calc(var(--dsh-skin-bubble-alpha, .52) * .82)));
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.25);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.25);
    border-color: var(--cui-mica-rim-soft);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-kpi-card {
    background: rgb(236 246 241 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * 1.00)));
    border-color: rgba(18, 76, 52, 0.16);
  }

  @media (max-width: 720px) {
    .cui-kpi-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (min-width: 860px) {
    .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-doc-list,
    .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-mem-list {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      align-items: start;
    }
    .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-doc-list > [data-expanded="1"],
    .dnb-panel.cui-v3-host.dnb-main:not(.dnb-dock) .cui-mem-list > [data-expanded="1"] {
      grid-column: 1 / -1;
    }
  }

  /* ============================================================================
   * 12. DSH 原生 settings.section 页样式 (.cui-host-settings / .cui-ns-*)
   * ============================================================================ */
  .cui-host-settings {
    max-width: 760px;
    margin: 0 auto;
    padding: 6px 2px 26px;
    display: grid;
    gap: 16px;
    color: var(--dsw-alias-label-primary, #e7ecf7);
    font-size: 13px;
  }
  .cui-ns-head h2 {
    font-size: 19px;
    font-weight: 600;
    margin: 0 0 4px;
    color: var(--dsw-alias-label-primary, #e7ecf7);
  }
  .cui-ns-head p {
    margin: 0;
    font-size: 12px;
    line-height: 1.6;
    color: var(--dsw-alias-label-tertiary, #7f8ca8);
  }
  .cui-ns-section {
    border: 1px solid var(--dsw-alias-border-l2, rgba(150, 170, 220, 0.18));
    border-radius: 12px;
    padding: 15px 18px;
    background: rgb(16 22 42 / min(.76, calc(var(--dsh-skin-bubble-alpha, .50) * .72)));
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.25);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 10px)) saturate(1.25);
  }
  html[data-ds-theme-source="light"] .cui-host-settings {
    color: var(--dsw-alias-label-primary, #172133);
  }
  html[data-ds-theme-source="light"] .cui-ns-head h2 {
    color: var(--dsw-alias-label-primary, #172133);
  }
  html[data-ds-theme-source="light"] .cui-ns-section {
    background: rgb(238 242 249 / min(.86, calc(var(--dsh-skin-bubble-alpha, .58) * 1.04)));
    border-color: rgba(44, 58, 115, 0.14);
  }
  .cui-ns-sec-head h3 {
    font-size: 14px;
    font-weight: 600;
    margin: 0 0 3px;
  }
  .cui-ns-sec-head p {
    margin: 0;
    font-size: 12px;
    line-height: 1.55;
    color: var(--dsw-alias-label-tertiary, #7f8ca8);
  }
  .cui-ns-body {
    margin-top: 12px;
    display: grid;
    gap: 12px;
  }
  .cui-ns-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 0;
    border-top: 1px solid var(--dsw-alias-border-l1, rgba(150, 170, 220, 0.12));
  }
  .cui-ns-row:first-child {
    border-top: 0;
    padding-top: 0;
  }
  .cui-ns-row-text {
    min-width: 0;
    display: grid;
    gap: 2px;
  }
  .cui-ns-label {
    font-size: 12.5px;
    font-weight: 500;
  }
  .cui-ns-hint {
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--dsw-alias-label-tertiary, #7f8ca8);
  }
  .cui-ns-grid-2 {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .cui-ns-grid-3 {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  @media (max-width: 640px) {
    .cui-ns-grid-2,
    .cui-ns-grid-3 {
      grid-template-columns: 1fr;
    }
  }
  .cui-ns-option {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--dsw-alias-border-l2, rgba(150, 170, 220, 0.20));
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .cui-ns-option:hover {
    background: rgba(110, 140, 230, 0.06);
  }
  .cui-ns-option[data-active="1"] {
    border-color: rgba(96, 132, 235, 0.65);
    background: rgba(96, 132, 235, 0.10);
  }
  .cui-ns-radio {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 1.5px solid var(--dsw-alias-border-l2, rgba(150, 170, 220, 0.45));
    margin-top: 2px;
    flex-shrink: 0;
    position: relative;
  }
  .cui-ns-option[data-active="1"] .cui-ns-radio {
    border-color: var(--dsw-alias-state-business-primary, #4b7cf0);
  }
  .cui-ns-option[data-active="1"] .cui-ns-radio::after {
    content: "";
    position: absolute;
    inset: 3px;
    border-radius: 50%;
    background: var(--dsw-alias-state-business-primary, #4b7cf0);
  }
  .cui-ns-opt-body {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .cui-ns-opt-body b {
    font-size: 12.5px;
    font-weight: 600;
  }
  .cui-ns-opt-body span {
    font-size: 11px;
    line-height: 1.45;
    color: var(--dsw-alias-label-tertiary, #7f8ca8);
  }
  .cui-ns-input-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cui-ns-input {
    box-sizing: border-box;
    padding: 7px 11px;
    border-radius: 8px;
    border: 1px solid var(--dsw-alias-border-l2, rgba(150, 170, 220, 0.24));
    background: var(--dsw-alias-bg-input, rgba(0, 0, 0, 0.18));
    color: inherit;
    font-size: 12.5px;
    font-family: inherit;
    outline: none;
  }
  html[data-ds-theme-source="light"] .cui-ns-input {
    background: #E6ECF6;
    border-color: rgba(44, 58, 115, 0.20);
    color: #172133;
  }
  .cui-ns-input:focus {
    border-color: rgba(96, 132, 235, 0.8);
  }
  .cui-ns-num {
    width: 86px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .cui-ns-chips {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cui-ns-chip {
    border: 1px solid var(--dsw-alias-border-l1, rgba(150, 170, 220, 0.22));
    border-radius: 999px;
    padding: 4px 11px;
    font: inherit;
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
    color: inherit;
    background: transparent;
    cursor: pointer;
  }
  .cui-ns-chip:hover {
    background: rgba(110, 140, 230, 0.08);
  }
  .cui-ns-chip[data-active="1"] {
    background: rgba(96, 132, 235, 0.15);
    border-color: rgba(96, 132, 235, 0.65);
    font-weight: 500;
  }
  .cui-ns-stat-strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .cui-ns-stat-cell {
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid var(--dsw-alias-border-l1, rgba(150, 170, 220, 0.14));
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
    font-size: 11.5px;
    font-variant-numeric: tabular-nums;
  }
  .cui-ns-note {
    position: sticky;
    bottom: 10px;
    justify-self: end;
    font-size: 11.5px;
    padding: 5px 12px;
    border-radius: 999px;
    background: rgba(64, 201, 119, 0.15);
    border: 1px solid rgba(64, 201, 119, 0.35);
    color: #5ee099;
  }
  html[data-ds-theme-source="light"] .cui-ns-note {
    color: #166534;
    background: rgba(22, 163, 74, 0.12);
    border-color: rgba(22, 163, 74, 0.30);
  }
`
