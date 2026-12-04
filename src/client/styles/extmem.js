/**
 * src/client/styles/extmem.js — 「记忆」高定星图工作台样式（极简双栏/微网格风格）
 *
 * 【设计要点】
 *   1. 基于 CSS Container Query (`@container`) 自适应：宽屏呈现左导航右大画布经典工作台，窄侧栏自动折叠为顶部细胶囊条；
 *   2. 极简 4 格左竖色条 KPI 概览带（可一键收起让星图全屏沉浸）；
 *   3. 44px 工程微网格沉浸星图画布，内置顶部居中浮窗搜索条、左下角分类图例、右下角极简微控条与右侧滑出式星辰详情浮层；
 *   4. 完整自适应 DSH 深色与浅色宿主，以及全部自定义 DIY 皮肤令牌。
 *
 * 【边界约定】
 *   - 全部样式类名严格使用 `.dnb-extmem-*` 前缀，严禁出现旧版私有脑禁用词。
 */

export const CSS_EXTMEM = `
  /* === Root Workspace & Responsive 2-Column Starfield Shell === */
  .dnb-extmem-root {
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }
  .dnb-extmem-shell {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    width: 100%;
    min-width: 0;
  }
  @container (min-width: 640px) {
    .dnb-extmem-shell {
      display: grid;
      grid-template-columns: 158px minmax(0, 1fr);
      gap: 12px;
      align-items: start;
    }
    .dnb-extmem-root[data-outer-rail="1"] .dnb-extmem-shell {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      width: 100%;
      gap: 10px;
    }
    .dnb-extmem-root[data-outer-rail="1"] .dnb-extmem-rail {
      display: none;
    }
  }

  /* === Left Workspace Rail (Sidebar in Wide Mode, Slim Strip in Narrow Mode) === */
  .dnb-extmem-rail {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px;
    border-radius: var(--dnb-radius-card, 14px);
    border: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    box-shadow: var(--dnb-skin-shadow);
  }
  .dnb-extmem-rail-brand {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 2px 4px 6px;
    border-bottom: 1px solid var(--dnb-border);
  }
  .dnb-extmem-rail-brand-left {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
  }
  .dnb-extmem-rail-logo {
    width: 24px;
    height: 24px;
    border-radius: 7px;
    background: var(--dnb-accent-soft, rgba(139, 124, 246, 0.16));
    border: 1px solid color-mix(in srgb, var(--dnb-accent, #8b7cf6) 38%, transparent);
    color: var(--dnb-accent, #9f8eff);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .dnb-extmem-rail-name {
    font-size: 12.5px;
    font-weight: 650;
    color: var(--dnb-text);
    letter-spacing: -0.01em;
    white-space: nowrap;
  }
  .dnb-extmem-rail-nav {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
  }
  .dnb-extmem-rail-btn {
    flex: 1 1 auto;
    appearance: none;
    border: 1px solid transparent;
    background: transparent;
    color: var(--dnb-text-2);
    border-radius: 9px;
    padding: 6px 5px;
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-width: 0;
    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  }
  .dnb-extmem-rail-btn:hover {
    background: var(--dnb-fill);
    color: var(--dnb-text);
  }
  .dnb-extmem-rail-btn[data-active="1"] {
    background: var(--dnb-accent-soft, rgba(108, 92, 231, 0.16));
    border-color: color-mix(in srgb, var(--dnb-accent, #8b7cf6) 42%, transparent);
    color: var(--dnb-text);
    font-weight: 600;
  }
  .dnb-extmem-rail-count {
    font-size: 10px;
    color: var(--dnb-text-3);
    font-variant-numeric: tabular-nums;
  }
  .dnb-extmem-rail-btn[data-active="1"] .dnb-extmem-rail-count {
    color: var(--dnb-accent);
  }
  .dnb-extmem-rail-foot {
    display: none;
  }
  @container (max-width: 639px) {
    .dnb-extmem-rail {
      display: none;
    }
  }
  @container (min-width: 640px) {
    .dnb-extmem-rail {
      position: sticky;
      top: 0;
      padding: 10px 8px;
      gap: 10px;
    }
    .dnb-extmem-rail-brand-switch {
      display: none;
    }
    .dnb-extmem-rail-nav {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .dnb-extmem-rail-btn {
      justify-content: space-between;
      padding: 7px 9px;
      font-size: 12px;
    }
    .dnb-extmem-rail-btn-label {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .dnb-extmem-rail-foot {
      display: flex;
      flex-direction: column;
      gap: 7px;
      padding: 8px 4px 2px;
      border-top: 1px solid var(--dnb-border);
    }
  }

  /* === Main Canvas Stage + Top Header + 4-Card KPI Strip (.dnb-extmem-hero) === */
  .dnb-extmem-main {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
  }
  .dnb-extmem-hero {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .dnb-extmem-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding: 2px 2px 0;
  }
  .dnb-extmem-topbar-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .dnb-extmem-title {
    font-size: 14.5px;
    font-weight: 650;
    color: var(--dnb-text);
    letter-spacing: -0.01em;
  }
  .dnb-extmem-status-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 8px;
    border-radius: 999px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-sub);
    font-size: 10.5px;
    color: var(--dnb-text-3);
  }
  .dnb-extmem-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--dnb-text-3);
    flex-shrink: 0;
  }
  .dnb-extmem-status-pill[data-live="1"] .dnb-extmem-status-dot {
    background: var(--dnb-sage, #30d158);
    box-shadow: 0 0 6px var(--dnb-sage, #30d158);
  }
  .dnb-extmem-status-pill[data-live="1"] {
    color: var(--dnb-text-2);
  }
  .dnb-extmem-topbar-actions {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .dnb-extmem-tool-btn {
    height: 24px;
    padding: 0 6px;
    border-radius: 6px;
    border: none;
    background: transparent;
    color: var(--dnb-text-3);
    font: inherit;
    font-size: 12px;
    font-weight: 400;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
    transition: background 0.14s ease, color 0.14s ease;
  }
  .dnb-extmem-tool-btn:hover {
    background: var(--dnb-fill);
    color: var(--dnb-text);
  }
  .dnb-extmem-tool-btn[data-active="1"] {
    background: var(--dnb-accent-soft);
    color: var(--dnb-accent);
    font-weight: 500;
  }

  /* 4-Card Minimal Accent-Stripe KPI Row */
  .dnb-extmem-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }
  @container (max-width: 440px) {
    .dnb-extmem-kpi-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  .dnb-extmem-kpi-card {
    appearance: none;
    text-align: left;
    cursor: pointer;
    border-radius: 10px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    padding: 8px 11px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
  }
  .dnb-extmem-kpi-card:hover {
    border-color: var(--dnb-border-strong);
    background: var(--dnb-card-hover);
    transform: translateY(-1px);
  }
  .dnb-extmem-kpi-inner {
    padding-left: 9px;
    border-left: 2.5px solid var(--kpi-accent, var(--dnb-accent));
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .dnb-extmem-kpi-label {
    font-size: 10.5px;
    color: var(--dnb-text-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dnb-extmem-kpi-val {
    font-size: 19px;
    font-weight: 650;
    line-height: 1.15;
    color: var(--dnb-text);
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.02em;
  }
  .dnb-extmem-kpi-val-wrap {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }
  .dnb-extmem-kpi-sub {
    font-size: 10px;
    color: var(--dnb-text-3);
  }

  /* Kept for Vitality Ring component */
  .dnb-extmem-ring-wrap {
    position: relative;
    width: 42px;
    height: 42px;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .dnb-extmem-ring-val {
    position: absolute;
    font-size: 10px;
    font-weight: 650;
    color: var(--dnb-text);
    font-variant-numeric: tabular-nums;
  }

  /* === Quick Capture Drawer === */
  .dnb-extmem-capture {
    border-radius: var(--dnb-radius-card, 13px);
    border: 1px solid var(--dnb-border-strong);
    background: var(--dnb-card);
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dnb-extmem-cat-pills {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .dnb-extmem-cat-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 999px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-sub);
    color: var(--dnb-text-2);
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
  }
  .dnb-extmem-cat-pill:hover {
    border-color: var(--dnb-border-strong);
    color: var(--dnb-text);
  }
  .dnb-extmem-cat-pill[data-active="1"] {
    border-color: var(--cat-color, var(--dnb-accent));
    background: color-mix(in srgb, var(--cat-color, var(--dnb-accent)) 14%, transparent);
    color: var(--dnb-text);
    font-weight: 600;
  }
  .dnb-extmem-cat-dot {
    width: 6.5px;
    height: 6.5px;
    border-radius: 50%;
    background: var(--cat-color, var(--dnb-accent));
    flex-shrink: 0;
  }

  /* === Dual-Mode Starfield Stage (.dnb-extmem-sky) === */
  .dnb-extmem-sky {
    container-type: inline-size;
    position: relative;
    border-radius: var(--dnb-radius-card, 14px);
    border: 1px solid var(--dnb-canvas-border, var(--dnb-border-strong));
    background-color: var(--dnb-canvas-bg, #13161e);
    overflow: hidden;
    box-shadow: var(--dnb-canvas-shadow, var(--dnb-skin-shadow));
    transition: background-color 0.2s ease, border-color 0.2s ease;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .dnb-extmem-sky {
    border-radius: 7px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .dnb-extmem-sky {
    border-radius: 12px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-extmem-sky {
    border-radius: 14px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-extmem-sky {
    border-radius: 6px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="class"] .dnb-extmem-sky {
    border-radius: 10px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .dnb-extmem-sky[data-sky-mode="2d"],
  .dnb-panel.cui-v3-host[data-cui-host-glass="1"] .dnb-extmem-sky[data-sky-mode="2d"],
  .dnb-panel[data-dnb-skin="custom"] .dnb-extmem-sky[data-sky-mode="2d"] {
    backdrop-filter: blur(var(--dsh-skin-bubble-blur, 16px)) saturate(1.30);
    -webkit-backdrop-filter: blur(var(--dsh-skin-bubble-blur, 16px)) saturate(1.30);
  }
  .dnb-extmem-sky[data-sky-mode="3d"] {
    background-color: #020409;
    background-image: var(
      --dnb-canvas-3d-bg,
      radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%)
    );
    border-color: rgba(226, 236, 255, 0.16);
    color: #f4f7ff;
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="3d"] {
    background-color: #020409;
    background-image: var(
      --dnb-canvas-3d-bg,
      radial-gradient(circle at 50% 48%, #070b14 0%, #03050a 64%, #010205 100%)
    );
    color: #f4f7ff;
  }
  .dnb-extmem-sky-stage {
    position: relative;
    width: 100%;
    height: clamp(460px, 64vh, 620px);
    user-select: none;
  }
  @container (min-width: 640px) {
    .dnb-extmem-sky-stage {
      height: clamp(500px, 68vh, 660px);
    }
  }
  .dnb-extmem-sky-canvas2d,
  .dnb-extmem-sky-canvas3d {
    width: 100%;
    height: 100%;
    display: block;
    touch-action: none;
    cursor: grab;
  }
  .dnb-extmem-sky-canvas2d[data-dragging="1"],
  .dnb-extmem-sky-canvas3d[data-dragging="1"] {
    cursor: grabbing;
  }

  /* 3D Space Label Capsule Pool */
  .dnb-extmem-space-labels {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
    z-index: 4;
  }
  .dnb-extmem-space-label {
    --label-dot: #dceaff;
    position: absolute;
    top: 0;
    left: 0;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 152px;
    padding: 1.5px 8px 1.5px 6px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: rgba(244, 247, 255, 0.90);
    background: rgba(5, 8, 14, 0.64);
    border: 1px solid rgba(226, 236, 255, 0.18);
    border-radius: 99px;
    box-shadow: 0 3px 12px rgba(0, 0, 0, 0.56);
    backdrop-filter: blur(8px);
    font-size: 10.5px;
    font-weight: 500;
    line-height: 17px;
    letter-spacing: 0.01em;
    text-shadow: 0 1px 4px #000000;
  }
  .dnb-extmem-space-label::before {
    content: "";
    width: 5.5px;
    height: 5.5px;
    flex: 0 0 5.5px;
    border-radius: 50%;
    background: var(--label-dot);
    box-shadow: 0 0 5px rgba(244, 247, 255, 0.45);
  }
  .dnb-extmem-space-label[data-cat="preference"] { --label-dot: #dceaff; }
  .dnb-extmem-space-label[data-cat="rule"] { --label-dot: #f5ead6; }
  .dnb-extmem-space-label[data-cat="decision"] { --label-dot: #e4e0fa; }
  .dnb-extmem-space-label[data-cat="lesson"] { --label-dot: #d6f2ea; }
  .dnb-extmem-space-label[data-cat="bond"] { --label-dot: #f5dfe8; }
  .dnb-extmem-space-label.is-hub {
    color: #f8fbff;
    background: rgba(9, 13, 21, 0.76);
    border-color: rgba(226, 236, 255, 0.30);
    font-weight: 600;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.65);
  }
  .dnb-extmem-space-label.is-focus {
    z-index: 2;
    max-width: 204px;
    color: #ffffff;
    background: rgba(14, 19, 30, 0.86);
    border-color: rgba(232, 240, 255, 0.54);
    font-weight: 650;
    box-shadow: 0 0 0 1px rgba(232, 240, 255, 0.20), 0 6px 20px rgba(0, 0, 0, 0.76);
  }
  .dnb-extmem-space-label[hidden] {
    display: none;
  }

  /* 2D/3D Segmented Mode Switcher */
  .dnb-extmem-dim-seg {
    display: inline-flex;
    align-items: center;
    padding: 2px;
    border-radius: 8px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-sub);
    gap: 2px;
  }
  .dnb-extmem-dim-btn {
    appearance: none;
    height: 22px;
    padding: 0 9px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--dnb-text-3);
    font: inherit;
    font-size: 11px;
    font-weight: 550;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
  }
  .dnb-extmem-dim-btn:hover {
    color: var(--dnb-text);
  }
  .dnb-extmem-dim-btn[data-active="1"] {
    background: var(--dnb-card);
    color: var(--dnb-text);
    font-weight: 650;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
  }
  .dnb-extmem-search-hit {
    font-size: 10px;
    font-weight: 600;
    color: #93c5fd;
    padding: 1px 6px;
    border-radius: 99px;
    background: rgba(59, 130, 246, 0.18);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  /* Floating Glass Top-Center Search Capsule */
  .dnb-extmem-float-search {
    position: absolute;
    top: 14px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 8;
    display: flex;
    align-items: center;
    gap: 5px;
    height: 34px;
    box-sizing: border-box;
    width: min(calc(100% - 24px), 360px);
    padding: 3px 4px 3px 12px;
    border-radius: 10px;
    background: rgba(12, 18, 32, 0.84);
    border: 1px solid rgba(148, 163, 184, 0.26);
    backdrop-filter: blur(12px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
  }
  .dnb-extmem-float-search-input {
    flex: 1 1 auto;
    min-width: 0;
    height: 26px;
    border: none;
    background: transparent;
    color: #f1f5f9;
    font: inherit;
    font-size: 11.5px;
    outline: none;
  }
  .dnb-extmem-float-search-input::placeholder {
    color: rgba(148, 163, 184, 0.65);
  }
  .dnb-extmem-float-search-btn {
    height: 26px;
    padding: 0 10px;
    border-radius: 7px;
    border: none;
    background: var(--dnb-primary-bg, #2563eb);
    color: var(--dnb-primary-fg, #ffffff);
    font: inherit;
    font-size: 11px;
    font-weight: 550;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
    transition: background 0.14s ease;
  }
  .dnb-extmem-float-search-btn:hover {
    background: var(--dnb-primary-bg-hover, #1d4ed8);
  }

  /* Hover Lightweight Tooltip */
  .dnb-extmem-sky-tooltip {
    position: absolute;
    left: 12px;
    top: 52px;
    z-index: 7;
    max-width: min(82%, 300px);
    padding: 7px 10px;
    border-radius: 9px;
    background: rgba(14, 20, 32, 0.90);
    border: 1px solid rgba(148, 163, 184, 0.24);
    backdrop-filter: blur(10px);
    color: #f8fafc;
    font-size: 11px;
    line-height: 1.45;
    pointer-events: none;
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.36);
  }

  /* Bottom-Left Floating Category Legend Pill */
  .dnb-extmem-float-legend {
    position: absolute;
    left: 10px;
    bottom: 12px;
    z-index: 8;
    max-width: calc(100% - 256px - var(--dnb-safe-right, 0px) * 1.56);
    display: flex;
    align-items: center;
    gap: 2px;
    flex-wrap: wrap;
    padding: 3px 6px;
    border-radius: 9px;
    background: rgba(15, 21, 34, 0.78);
    border: 1px solid rgba(148, 163, 184, 0.20);
    backdrop-filter: blur(10px);
  }
  @container (max-width: 820px) {
    .dnb-extmem-float-legend {
      max-width: max(220px, calc(100% - 20px - var(--dnb-safe-right, 0px) * 1.48));
      bottom: 50px;
    }
  }
  .dnb-extmem-legend-chip {
    appearance: none;
    border: 1px solid transparent;
    background: transparent;
    color: rgba(226, 232, 240, 0.80);
    border-radius: 6px;
    padding: 2px 6px;
    font: inherit;
    font-size: 10px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  }
  .dnb-extmem-legend-chip:hover {
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
  }
  .dnb-extmem-legend-chip[data-active="1"] {
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.26);
    color: #ffffff;
    font-weight: 600;
  }

  .dnb-extmem-legend-dot {
    width: 6.5px;
    height: 6.5px;
    border-radius: 50%;
    flex-shrink: 0;
    box-shadow: 0 0 6px currentColor;
  }

  /* Bottom-Right Floating Zoom / Link / Timeline Controls */
  .dnb-extmem-float-controls {
    position: absolute;
    right: min(calc(12px + var(--dnb-safe-right, 0px) * 1.56), max(10px, calc(100% - 242px)));
    bottom: 12px;
    z-index: 8;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 6px;
  }
  .dnb-extmem-ctrl-bar {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 4px;
    border-radius: 10px;
    background: rgba(15, 21, 34, 0.80);
    border: 1px solid rgba(148, 163, 184, 0.22);
    backdrop-filter: blur(12px);
  }
  .dnb-extmem-ctrl-btn {
    height: 25px;
    min-width: 25px;
    padding: 0 8px;
    border-radius: 7px;
    border: none;
    background: transparent;
    color: rgba(226, 232, 240, 0.84);
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    transition: background 0.13s ease, color 0.13s ease;
  }
  .dnb-extmem-ctrl-btn:hover {
    background: rgba(255, 255, 255, 0.10);
    color: #ffffff;
  }
  .dnb-extmem-ctrl-btn[data-active="1"] {
    background: rgba(140, 180, 255, 0.20);
    color: #ffffff;
    font-weight: 600;
  }
  .dnb-extmem-ctrl-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: rgba(151, 164, 204, 0.45);
    flex-shrink: 0;
  }
  .dnb-extmem-ctrl-btn[data-active="1"] .dnb-extmem-ctrl-dot {
    background: #8cb4ff;
    box-shadow: 0 0 8px #8cb4ff;
  }
  .dnb-extmem-timeline-pop {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 5px 9px;
    border-radius: 9px;
    background: rgba(15, 21, 34, 0.88);
    border: 1px solid rgba(148, 163, 184, 0.22);
    backdrop-filter: blur(10px);
    font-size: 10.5px;
    color: #e2e8f0;
  }
  .dnb-extmem-timeline-slider {
    width: 112px;
    accent-color: var(--dnb-accent, #60a5fa);
    cursor: pointer;
  }

  /* Empty State Frosted Center Prompt */
  .dnb-extmem-empty-float {
    position: absolute;
    left: 50%;
    top: 52%;
    transform: translate(-50%, -50%);
    z-index: 6;
    width: min(calc(100% - 36px), 410px);
    padding: 13px 15px;
    border-radius: 12px;
    background: rgba(14, 20, 34, 0.86);
    border: 1px solid rgba(148, 163, 184, 0.22);
    backdrop-filter: blur(12px);
    color: #f1f5f9;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 8px;
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.38);
  }

  /* Floating Right Star Inspector Drawer inside Sky Container (always stays inside stage!) */
  .dnb-extmem-inspector {
    border-top: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    padding: 11px 13px;
    display: flex;
    flex-direction: column;
    gap: 7px;
    color: var(--dnb-text);
    animation: dnb-extmem-pop 0.16s ease-out;
  }
  .dnb-extmem-inspector-float {
    position: absolute;
    left: 10px;
    right: 10px;
    bottom: 50px;
    max-height: 44%;
    z-index: 9;
    border: 1px solid rgba(157, 178, 255, 0.26);
    border-radius: 12px;
    background: rgba(13, 20, 40, 0.90);
    backdrop-filter: blur(16px);
    color: #eaefff;
    overflow-y: auto;
    box-shadow: 0 14px 40px rgba(0, 0, 0, 0.48);
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-float-search {
    background: var(--dnb-canvas-float-bg, rgba(12, 18, 32, 0.84));
    border-color: var(--dnb-canvas-float-border, rgba(148, 163, 184, 0.26));
    color: var(--dnb-canvas-float-text, #f1f5f9);
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-float-search-input {
    color: var(--dnb-canvas-float-text, #f1f5f9);
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-float-search-input::placeholder {
    color: var(--dnb-canvas-label-meta, rgba(148, 163, 184, 0.65));
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-float-legend {
    background: var(--dnb-canvas-float-bg, rgba(15, 21, 34, 0.78));
    border-color: var(--dnb-canvas-float-border, rgba(148, 163, 184, 0.20));
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-bar {
    background: var(--dnb-canvas-float-bg, rgba(15, 21, 34, 0.80));
    border-color: var(--dnb-canvas-float-border, rgba(148, 163, 184, 0.22));
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-legend-chip,
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-btn {
    color: var(--dnb-canvas-label-meta, rgba(226, 232, 240, 0.84));
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-legend-chip:hover,
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-btn:hover {
    color: var(--dnb-canvas-float-text, #ffffff);
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-legend-chip[data-active="1"],
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-btn[data-active="1"] {
    background: var(--dnb-accent-soft, rgba(140, 180, 255, 0.20));
    border-color: var(--dnb-accent-border, rgba(140, 180, 255, 0.36));
    color: var(--dnb-canvas-float-text, #ffffff);
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-btn[data-active="1"] .dnb-extmem-ctrl-dot {
    background: var(--dnb-canvas-focus, #8cb4ff);
    box-shadow: 0 0 8px var(--dnb-canvas-focus, #8cb4ff);
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-timeline-pop,
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-sky-tooltip,
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-empty-float {
    background: var(--dnb-canvas-float-bg, rgba(15, 21, 34, 0.88));
    border-color: var(--dnb-canvas-float-border, rgba(148, 163, 184, 0.22));
    color: var(--dnb-canvas-float-text, #f1f5f9);
  }
  .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-inspector-float {
    background: var(--dnb-canvas-float-bg, rgba(19, 23, 34, 0.92));
    border-color: var(--dnb-canvas-float-border, rgba(148, 163, 184, 0.24));
    color: var(--dnb-canvas-float-text, #eaefff);
  }
  .dnb-extmem-sky[data-sky-mode="3d"] .dnb-extmem-float-search,
  .dnb-extmem-sky[data-sky-mode="3d"] .dnb-extmem-float-legend,
  .dnb-extmem-sky[data-sky-mode="3d"] .dnb-extmem-ctrl-bar {
    background: rgba(8, 12, 20, 0.68);
    border-color: rgba(226, 236, 255, 0.16);
    color: #f4f7ff;
  }
  .dnb-extmem-sky[data-sky-mode="3d"] .dnb-extmem-timeline-pop,
  .dnb-extmem-sky[data-sky-mode="3d"] .dnb-extmem-sky-tooltip,
  .dnb-extmem-sky[data-sky-mode="3d"] .dnb-extmem-empty-float,
  .dnb-extmem-sky[data-sky-mode="3d"] .dnb-extmem-inspector-float {
    background: rgba(8, 12, 20, 0.80);
    border-color: rgba(226, 236, 255, 0.20);
    color: #f4f7ff;
  }
  .dnb-extmem-sky[data-sky-mode="3d"] .dnb-extmem-ctrl-btn[data-active="1"] .dnb-extmem-ctrl-dot {
    background: #eef4ff;
    box-shadow: 0 0 7px rgba(238, 244, 255, 0.65);
  }
  @container (min-width: 520px) {
    .dnb-extmem-inspector-float {
      left: auto;
      top: 56px;
      right: 10px;
      bottom: 50px;
      max-height: none;
      width: 236px;
    }
  }
  @keyframes dnb-extmem-pop {
    from { opacity: 0; transform: translateY(4px); }
    to { opacity: 1; transform: translateY(0); }
  }
  .dnb-extmem-vitalbar {
    height: 4px;
    border-radius: 999px;
    background: var(--dnb-fill);
    overflow: hidden;
  }
  .dnb-extmem-vitalfill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.25s ease;
  }

  /* === Clean Notebook Cards (Things 3 / Flexoki Borderless Hover Rows) === */
  .dnb-extmem-card {
    border-radius: 7px;
    border: none;
    background: transparent;
    padding: 9px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    box-shadow: none;
    transition: background 0.13s ease;
  }
  .dnb-extmem-card:hover {
    background: var(--dnb-card-hover);
  }
  .dnb-extmem-card[data-pinned="1"] {
    background: var(--dnb-card);
  }
  .dnb-extmem-card-actions,
  .dnb-hover-reveal-action {
    opacity: 0;
    transition: opacity 0.14s ease;
  }
  .dnb-extmem-card:hover .dnb-extmem-card-actions,
  .dnb-extmem-card:focus-within .dnb-extmem-card-actions,
  .dnb-hover-reveal-parent:hover .dnb-hover-reveal-action,
  .dnb-hover-reveal-parent:focus-within .dnb-hover-reveal-action {
    opacity: 1;
  }

  /* === Curve & X-Ray Containers === */
  .dnb-extmem-curve-box,
  .dnb-extmem-xray-box {
    border-radius: var(--dnb-radius-card, 14px);
    border: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    box-shadow: var(--dnb-skin-shadow);
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .dnb-extmem-xray-pre {
    margin: 0;
    padding: 10px 12px;
    border-radius: 9px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-sub);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    line-height: 1.55;
    color: var(--dnb-text-2);
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 220px;
    overflow-y: auto;
  }

  /* === Light Theme Clean Anti-Glare Adaptation (2D adapts to theme tokens; 3D stays deep space) === */
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] {
    background-color: var(--dnb-canvas-bg, #f7f8fc);
    border-color: var(--dnb-canvas-border, #c8d2df);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-float-search {
    background: var(--dnb-canvas-float-bg, rgba(255, 255, 255, 0.88));
    border-color: var(--dnb-canvas-float-border, rgba(60, 60, 67, 0.20));
    color: var(--dnb-canvas-float-text, #1d1d1f);
    box-shadow: 0 8px 24px rgba(28, 42, 90, 0.10);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-float-legend {
    background: var(--dnb-canvas-float-bg, rgba(255, 255, 255, 0.86));
    border-color: var(--dnb-canvas-float-border, rgba(60, 60, 67, 0.20));
    color: var(--dnb-canvas-float-text, #1d1d1f);
    box-shadow: 0 8px 24px rgba(28, 42, 90, 0.10);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-bar {
    background: var(--dnb-canvas-float-bg, rgba(255, 255, 255, 0.88));
    border-color: var(--dnb-canvas-float-border, rgba(60, 60, 67, 0.20));
    color: var(--dnb-canvas-float-text, #1d1d1f);
    box-shadow: 0 8px 24px rgba(28, 42, 90, 0.10);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-timeline-pop {
    background: var(--dnb-canvas-float-bg, rgba(255, 255, 255, 0.92));
    border-color: var(--dnb-canvas-float-border, rgba(60, 60, 67, 0.20));
    color: var(--dnb-canvas-float-text, #1d1d1f);
    box-shadow: 0 8px 24px rgba(28, 42, 90, 0.10);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-empty-float {
    background: var(--dnb-canvas-float-bg, rgba(255, 255, 255, 0.94));
    border-color: var(--dnb-canvas-float-border, rgba(60, 60, 67, 0.20));
    color: var(--dnb-canvas-float-text, #1d1d1f);
    box-shadow: 0 12px 30px rgba(28, 42, 90, 0.12);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-float-search-input {
    color: var(--dnb-canvas-float-text, #1d1d1f);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-float-search-input::placeholder {
    color: var(--dnb-canvas-label-meta, #65656c);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-search-hit {
    background: color-mix(in srgb, var(--dnb-accent, #007aff) 14%, transparent);
    color: var(--dnb-accent, #007aff);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-legend-chip {
    color: var(--dnb-canvas-label-meta, #334155);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-btn {
    color: var(--dnb-canvas-label-meta, #334155);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-legend-chip:hover {
    background: rgba(15, 23, 42, 0.08);
    color: var(--dnb-canvas-float-text, #0f172a);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-btn:hover {
    background: rgba(15, 23, 42, 0.08);
    color: var(--dnb-canvas-float-text, #0f172a);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-legend-chip[data-active="1"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-ctrl-btn[data-active="1"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-sky-tooltip {
    background: var(--dnb-canvas-float-bg, rgba(255, 255, 255, 0.96));
    border-color: var(--dnb-canvas-float-border, rgba(60, 60, 67, 0.22));
    color: var(--dnb-canvas-float-text, #1d1d1f);
    box-shadow: 0 8px 22px rgba(15, 23, 42, 0.13);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-inspector-float {
    background: var(--dnb-canvas-float-bg, rgba(255, 255, 255, 0.94));
    border-color: var(--dnb-canvas-float-border, rgba(60, 60, 67, 0.22));
    color: var(--dnb-canvas-float-text, #1d1d1f);
    box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14);
  }
  html[data-ds-theme-source="light"] .dnb-extmem-sky[data-sky-mode="2d"] .dnb-extmem-legend-dot {
    box-shadow: none;
  }

  /* === Diary, User Profile & Prompt Studio Cards === */
  .dnb-extmem-studio-head {
    border-radius: var(--dnb-radius-card, 14px);
    border: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    padding: 11px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .dnb-extmem-diary-card {
    border-radius: calc(var(--dnb-radius-card, 13px) - 1px);
    border: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    padding: 11px 13px;
    display: flex;
    flex-direction: column;
    gap: 7px;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .dnb-extmem-diary-card:hover {
    border-color: var(--dnb-border-strong);
    background: var(--dnb-card-hover);
  }
  .dnb-extmem-diary-highlights {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 6px 9px;
    border-radius: 8px;
    background: var(--dnb-surface-sub);
    border: 1px solid var(--dnb-border);
    font-size: 11px;
    color: var(--dnb-text-2);
  }
  .dnb-extmem-profile-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 10px;
  }
  .dnb-extmem-profile-sec {
    border-radius: calc(var(--dnb-radius-card, 13px) - 1px);
    border: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    padding: 12px 13px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dnb-extmem-profile-sec[data-locked="1"] {
    border-color: color-mix(in srgb, var(--dnb-amber, #f3be6d) 48%, var(--dnb-border));
  }
  .dnb-extmem-profile-status {
    display: inline-flex;
    align-items: center;
    padding: 1px 6px;
    border-radius: 999px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-sub);
    color: var(--dnb-text-3);
    font-size: 10px;
    line-height: 1.4;
    flex-shrink: 0;
  }
  .dnb-extmem-profile-status[data-locked="1"] {
    border-color: color-mix(in srgb, var(--dnb-amber, #f3be6d) 48%, transparent);
    color: var(--dnb-amber, #f3be6d);
  }
  .dnb-extmem-profile-body {
    flex: 1 1 auto;
    padding: 9px 11px;
    border-radius: 9px;
    border: 1px solid transparent;
    background: var(--dnb-surface-sub);
    font-size: 12px;
    line-height: 1.66;
    color: var(--dnb-text);
    white-space: pre-wrap;
    word-break: break-word;
    cursor: text;
    outline: none;
    transition: border-color 140ms ease, background 140ms ease;
  }
  .dnb-extmem-profile-body:hover,
  .dnb-extmem-profile-body:focus-visible {
    border-color: var(--dnb-border-strong);
  }
  .dnb-extmem-profile-empty {
    flex: 1 1 auto;
    appearance: none;
    text-align: left;
    padding: 12px;
    border-radius: 9px;
    border: 1px dashed var(--dnb-border);
    background: transparent;
    color: var(--dnb-text-3);
    font: inherit;
    font-size: 11.5px;
    line-height: 1.55;
    cursor: pointer;
    transition: border-color 140ms ease, color 140ms ease;
  }
  .dnb-extmem-profile-empty:hover {
    border-color: var(--dnb-border-strong);
    color: var(--dnb-text-2);
  }
  .dnb-extmem-profile-textarea {
    width: 100%;
    padding: 8px 10px;
    font-size: 12px;
    line-height: 1.6;
    resize: vertical;
    box-sizing: border-box;
    min-height: 108px;
  }
  .dnb-extmem-prompt-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 9px;
  }
  .dnb-extmem-prompt-card {
    border-radius: calc(var(--dnb-radius-card, 13px) - 1px);
    border: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    padding: 11px 12px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .dnb-extmem-prompt-pre {
    margin: 0;
    padding: 8px 10px;
    border-radius: 8px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-sub);
    font-size: 11px;
    line-height: 1.5;
    color: var(--dnb-text-2);
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 140px;
    overflow-y: auto;
  }
  .dnb-extmem-var-chip {
    display: inline-flex;
    align-items: center;
    padding: 1.5px 6px;
    border-radius: 5px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-fill);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 10px;
    color: var(--dnb-accent);
  }
  .dnb-extmem-profile-mini {
    border-radius: 8px;
    border: none;
    background: var(--dnb-card);
    padding: 12px 14px;
    margin-bottom: 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .dnb-extmem-profile-mini-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .dnb-extmem-profile-mini-list {
    margin: 0;
    padding-left: 16px;
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12.5px;
    line-height: 1.55;
    color: var(--dnb-text-2);
  }
  .dnb-extmem-old-toggle {
    appearance: none;
    border: none;
    background: transparent;
    color: var(--dnb-text-3);
    font: inherit;
    font-size: 11px;
    cursor: pointer;
    padding: 3px 8px;
  }
  .dnb-extmem-old-toggle:hover {
    color: var(--dnb-text);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .dnb-extmem-old-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 9px;
    border-radius: 8px;
    border: 1px solid var(--dnb-border);
    background: var(--dnb-surface-sub);
    font-size: 11.5px;
    line-height: 1.45;
    color: var(--dnb-text-3);
  }
`
