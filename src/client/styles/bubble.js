/**
 * src/client/styles/bubble.js — 协同系统架构画布、工作态呼吸泛光与连线流光动效样式
 *
 * 【核心职责】
 *   承载统一协同画布（VisionOS Glass）、总控枢纽、主核与次级子代理卫星胶囊、
 *   右侧外协自由悬浮胶囊、官方品牌 Logo 圆标、内联派单条、待命池与「↻ 刷新扫描」按钮、
 *   停止静止 / 工作中微呼吸光效与流动连线动效、明暗主题共用语义色。
 *
 * 【边界约定】
 *   - 排在 `STYLE_SHEETS` 靠后位置，仅服务于「协同」页签中的协同系统面板与待命池。
 */

export const CSS_BUBBLE = `
  /* Unified Collaboration System Canvas (Theme surfaces) */
  .cui-root {
    --cui-advisor: color-mix(in srgb, var(--cui-accent) 40%, var(--cui-text));
  }
  .dnb-liquid-canvas {
    position: relative;
    container-type: inline-size;
    padding: 9px 11px 11px;
    border-radius: 18px;
    corner-shape: round;
    overflow: hidden;
    background:
      linear-gradient(175deg, color-mix(in srgb, var(--cui-card) 72%, transparent) 0%, color-mix(in srgb, var(--cui-card) 80%, transparent) 100%);
    border: 1px solid color-mix(in srgb, var(--cui-accent) 14%, transparent);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--cui-text) 10%, transparent);
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;
  }
  .dnb-liquid-canvas[data-locked="1"] {
    border-color: color-mix(in srgb, var(--cui-amber) 56%, transparent);
    background:
      linear-gradient(175deg, color-mix(in srgb, var(--cui-card) 92%, transparent) 0%, color-mix(in srgb, var(--cui-card) 95%, transparent) 100%);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--cui-text) 18%, transparent),
      0 0 0 1px color-mix(in srgb, var(--cui-amber) 14%, transparent),
      0 8px 24px color-mix(in srgb, var(--cui-panel) 24%, transparent);
  }
  .dnb-liquid-canvas[data-dragover="1"] {
    border-style: dashed;
    border-color: var(--cui-accent);
    box-shadow:
      inset 0 0 0 1.5px color-mix(in srgb, var(--cui-accent) 34%, transparent),
      0 0 24px color-mix(in srgb, var(--cui-accent) 20%, transparent);
  }
  .dnb-liquid-canvas[data-shake="1"] {
    animation: dnb-bubble-shake 0.36s ease;
  }
  .dnb-liquid-core-frame {
    position: relative;
    width: 100%;
    max-width: 660px;
    margin: 0 auto;
    padding: 4px 4px 6px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }
  .dnb-panel.dnb-main .dnb-liquid-core-frame {
    max-width: 780px;
  }
  .dnb-liquid-membrane {
    position: relative;
    z-index: 2;
    padding: 13px 16px;
    border-radius: 20px;
    corner-shape: round;
    background:
      radial-gradient(240px 140px at 22% 45%, color-mix(in srgb, var(--cui-accent) 10%, transparent), transparent 72%),
      radial-gradient(240px 140px at 78% 45%, color-mix(in srgb, var(--cui-green) 7%, transparent), transparent 72%),
      color-mix(in srgb, var(--cui-card) 42%, transparent);
    border: 1px solid color-mix(in srgb, var(--cui-accent) 16%, transparent);
    box-shadow: inset 0 1px 0 color-mix(in srgb, var(--cui-text) 12%, transparent);
    transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  }
  .dnb-liquid-membrane[data-dual="0"] {
    max-width: 100%;
    width: 100%;
    margin: 0 auto;
    background:
      radial-gradient(280px 140px at 50% 42%, color-mix(in srgb, var(--cui-accent) 14%, transparent), transparent 74%),
      color-mix(in srgb, var(--cui-card) 58%, transparent);
  }
  .dnb-liquid-membrane[data-locked="1"] {
    background:
      radial-gradient(240px 140px at 22% 45%, color-mix(in srgb, var(--cui-amber) 14%, transparent), transparent 72%),
      radial-gradient(240px 140px at 78% 45%, color-mix(in srgb, var(--cui-amber) 12%, transparent), transparent 72%),
      color-mix(in srgb, var(--cui-card) 64%, transparent);
    border-color: color-mix(in srgb, var(--cui-amber) 44%, transparent);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--cui-text) 22%, transparent),
      inset 0 -1px 0 color-mix(in srgb, var(--cui-amber) 10%, transparent),
      0 8px 24px color-mix(in srgb, var(--cui-panel) 24%, transparent);
  }
  .dnb-liquid-links-svg {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 3;
  }
  .dnb-squad-link-pill-bg {
    fill: var(--cui-card);
    fill-opacity: 1;
  }
  .dnb-liquid-canvas[data-locked="1"] .dnb-squad-link-pill-bg {
    fill: var(--cui-card);
    fill-opacity: 1;
  }
  .dnb-squad-link-pill-txt {
    font-size: 11px;
    font-weight: 500;
    font-family: "Microsoft YaHei UI", sans-serif;
  }

  .dnb-liquid-topbar {
    position: relative;
    z-index: 4;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }

  /* Central Floating Dual Coordinator Hubs (Chief x Advisor) */
  .dnb-liquid-hub-wrap {
    position: relative;
    z-index: 4;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 0;
  }
  .dnb-liquid-hub {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 9px;
    border-radius: 999px;
    corner-shape: round;
    background: color-mix(in srgb, var(--cui-card) 94%, transparent);
    border: 1px solid color-mix(in srgb, var(--cui-accent) 50%, transparent);
    box-shadow: 0 3px 12px color-mix(in srgb, var(--cui-accent) 18%, transparent);
    font: inherit;
    color: var(--dnb-text);
    cursor: pointer;
    max-width: calc(50% - 6px);
    min-width: 0;
    transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.12s ease;
  }
  .dnb-liquid-hub:hover {
    border-color: color-mix(in srgb, var(--cui-accent) 85%, transparent);
    box-shadow: 0 4px 14px color-mix(in srgb, var(--cui-accent) 28%, transparent);
  }
  .dnb-liquid-advisor-hub {
    background: color-mix(in srgb, var(--cui-card) 94%, transparent);
    border-color: color-mix(in srgb, var(--cui-advisor) 48%, transparent);
    box-shadow: 0 3px 12px color-mix(in srgb, var(--cui-advisor) 16%, transparent);
  }
  .dnb-liquid-advisor-hub:hover {
    border-color: color-mix(in srgb, var(--cui-advisor) 85%, transparent);
    box-shadow: 0 4px 14px color-mix(in srgb, var(--cui-advisor) 28%, transparent);
  }
  .dnb-liquid-advisor-hub[data-explicit="1"] {
    border-color: color-mix(in srgb, var(--cui-advisor) 72%, transparent);
    background: linear-gradient(135deg, color-mix(in srgb, var(--cui-card) 95%, transparent), color-mix(in srgb, var(--cui-card) 95%, transparent));
  }
  .dnb-liquid-advisor-hub[data-busy="1"] {
    border-color: color-mix(in srgb, var(--cui-advisor) 90%, transparent);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--cui-advisor) 26%, transparent), 0 4px 14px color-mix(in srgb, var(--cui-advisor) 34%, transparent);
  }
  .dnb-liquid-hub[data-off="1"] {
    opacity: 0.65;
    border-style: dashed;
  }
  .dnb-liquid-hub[data-locked="1"] {
    background: color-mix(in srgb, var(--cui-card) 95%, transparent);
    border-color: color-mix(in srgb, var(--cui-amber) 62%, transparent);
    box-shadow: 0 3px 12px color-mix(in srgb, var(--cui-amber) 20%, transparent);
  }
  .dnb-liquid-hub-star {
    font-size: 12px;
    font-weight: 500;
    color: var(--cui-accent);
    line-height: 1;
  }
  .dnb-liquid-hub[data-locked="1"] .dnb-liquid-hub-star {
    color: var(--cui-amber);
  }
  .dnb-liquid-hub-name {
    font-size: 11px;
    font-weight: 500;
    color: var(--dnb-text);
    white-space: nowrap;
  }
  .dnb-liquid-hub-model {
    font-size: 11px;
    font-weight: 600;
    color: var(--cui-accent);
    max-width: 96px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dnb-liquid-advisor-hub .dnb-liquid-hub-model {
    color: var(--cui-advisor);
  }
  .dnb-liquid-hub-badge {
    font-size: 11px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-accent) 14%, transparent);
    color: var(--cui-accent);
    white-space: nowrap;
  }
  .dnb-liquid-hub-badge[data-role="advisor"] {
    background: color-mix(in srgb, var(--cui-advisor) 16%, transparent);
    color: var(--cui-advisor);
  }
  .dnb-liquid-hub-meta {
    font-size: 11px;
    color: var(--dnb-text-3);
    white-space: nowrap;
  }
  .dnb-liquid-run-badge {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: 999px;
    corner-shape: round;
    background: color-mix(in srgb, var(--cui-green) 18%, transparent);
    color: var(--cui-green);
    border: 1px solid color-mix(in srgb, var(--cui-green) 40%, transparent);
  }

  /* Two-Lobe Fusion Layout (Solo centers smoothly; Dual top-aligns Lead & Right Top Ally cleanly) */
  .dnb-liquid-body {
    position: relative;
    z-index: 4;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 36px;
    flex: 1;
    padding: 0;
  }
  .dnb-liquid-body[data-dual="1"] {
    align-items: flex-start;
    justify-content: space-between;
    gap: 44px;
    padding: 0;
  }
  @container (max-width: 500px) {
    .dnb-liquid-membrane {
      padding: 12px 10px;
    }
    .dnb-liquid-body[data-dual="1"] {
      flex-direction: column;
      align-items: stretch;
      gap: 16px;
    }
    .dnb-liquid-lead-cluster[data-dual="1"] {
      max-width: 100%;
      align-items: center;
    }
    .dnb-liquid-ally-cluster {
      min-width: 0;
      max-width: 100%;
      width: 100%;
      flex-shrink: 1;
    }
  }
  .dnb-panel.dnb-dock .dnb-liquid-membrane {
    padding: 12px 10px;
  }
  .dnb-panel.dnb-dock .dnb-liquid-body[data-dual="1"] {
    flex-direction: column;
    align-items: stretch;
    gap: 16px;
  }
  .dnb-panel.dnb-dock .dnb-liquid-lead-cluster[data-dual="1"] {
    max-width: 100%;
    align-items: center;
  }
  .dnb-panel.dnb-dock .dnb-liquid-ally-cluster {
    min-width: 0;
    max-width: 100%;
    width: 100%;
    flex-shrink: 1;
  }

  /* Left Primary Lead Core & Rich Visual Subagent Grid */
  .dnb-liquid-lead-cluster {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0;
    width: 100%;
    max-width: 100%;
  }
  .dnb-liquid-lead-cluster[data-dual="1"] {
    align-items: flex-start;
    max-width: 390px;
  }
  .dnb-liquid-lead-cluster[data-dual="1"] .dnb-liquid-satellites {
    justify-content: flex-start;
    padding-left: 6px;
  }
  .dnb-liquid-lead-orb {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    padding: 8px 14px;
    border-radius: 16px;
    corner-shape: round;
    background:
      radial-gradient(ellipse 80% 50% at 25% 0%, color-mix(in srgb, var(--cui-accent) 24%, transparent), transparent 72%),
      color-mix(in srgb, var(--cui-card) 88%, transparent);
    border: 1.5px solid color-mix(in srgb, var(--cui-accent) 62%, transparent);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--cui-text) 24%, transparent),
      0 6px 18px color-mix(in srgb, var(--cui-accent) 18%, transparent);
  }
  .dnb-liquid-lead-top {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
    justify-content: center;
  }
  .dnb-liquid-lead-metrics {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 11px;
    color: var(--dnb-text-2);
  }
  .dnb-squad-model-tag {
    font-size: 11px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-accent) 14%, transparent);
    color: var(--cui-accent);
    white-space: nowrap;
  }
  .dnb-squad-metric-chip {
    padding: 1px 5px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--cui-muted) 12%, transparent);
    color: var(--dnb-text-2);
    white-space: nowrap;
  }
  .dnb-squad-lead-ctx {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 600;
    color: var(--cui-accent);
  }
  .dnb-squad-sub-section {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }
  .dnb-squad-tree-stem {
    width: 1.5px;
    height: 12px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--cui-accent) 65%, transparent), color-mix(in srgb, var(--cui-muted) 25%, transparent));
  }
  .dnb-squad-sub-toolbar {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    padding: 5px 8px;
    border-radius: 10px;
    background: color-mix(in srgb, var(--cui-card) 62%, transparent);
    border: 1px solid color-mix(in srgb, var(--cui-accent) 18%, transparent);
    font-size: 11px;
  }
  .dnb-squad-sub-summary {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }
  .dnb-squad-sub-count {
    font-weight: 500;
    color: var(--dnb-text);
  }
  .dnb-squad-sub-stat {
    padding: 1px 6px;
    border-radius: 999px;
    font-size: 11px;
    background: color-mix(in srgb, var(--cui-muted) 14%, transparent);
    color: var(--dnb-text-2);
    white-space: nowrap;
  }
  .dnb-squad-sub-stat[data-tone="run"] {
    background: color-mix(in srgb, var(--cui-green) 18%, transparent);
    color: var(--cui-green);
  }
  .dnb-squad-sub-stat[data-tone="warn"] {
    background: color-mix(in srgb, var(--cui-amber) 18%, transparent);
    color: var(--cui-amber);
  }
  .dnb-squad-sub-controls {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }
  .dnb-squad-filter-btn {
    padding: 2px 7px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--cui-muted) 22%, transparent);
    background: transparent;
    color: var(--dnb-text-2);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
  }
  .dnb-squad-filter-btn:hover {
    border-color: color-mix(in srgb, var(--cui-accent) 50%, transparent);
    color: var(--dnb-text);
  }
  .dnb-squad-filter-btn[data-active="1"] {
    border-color: color-mix(in srgb, var(--cui-accent) 65%, transparent);
    background: color-mix(in srgb, var(--cui-accent) 18%, transparent);
    color: var(--cui-accent);
  }
  .dnb-squad-sub-empty {
    padding: 10px;
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-squad-sub-grid {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
    gap: 7px;
  }
  .dnb-squad-sub-card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 7px 8px;
    border-radius: 10px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--cui-card) 86%, transparent) 0%, color-mix(in srgb, var(--cui-card) 92%, transparent) 100%);
    border: 1px solid color-mix(in srgb, var(--cui-muted) 22%, transparent);
    border-left: 2.5px solid var(--sub-accent, var(--cui-accent));
    transition: border-color 0.16s ease, box-shadow 0.16s ease;
  }
  .dnb-squad-sub-card:hover {
    border-color: var(--sub-border, color-mix(in srgb, var(--cui-accent) 50%, transparent));
    box-shadow: 0 3px 10px color-mix(in srgb, var(--cui-panel) 22%, transparent);
  }
  .dnb-squad-sub-card[data-running="1"] {
    border-color: color-mix(in srgb, var(--cui-green) 55%, transparent);
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--cui-green) 18%, transparent);
  }
  .dnb-squad-sub-card[data-hot="1"] {
    border-color: color-mix(in srgb, var(--cui-amber) 65%, transparent);
    border-left-color: var(--cui-amber);
    background: linear-gradient(180deg, color-mix(in srgb, var(--cui-green) 84%, transparent) 0%, color-mix(in srgb, var(--cui-card) 92%, transparent) 100%);
  }
  .dnb-squad-sub-card-hd {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }
  .dnb-squad-sub-id {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 4.5px;
    border-radius: 5px;
    background: var(--sub-bg, color-mix(in srgb, var(--cui-accent) 16%, transparent));
    color: var(--sub-accent, var(--cui-accent));
    flex-shrink: 0;
  }
  .dnb-squad-sub-name {
    font-size: 11px;
    font-weight: 500;
    color: var(--dnb-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    flex: 1;
    min-width: 0;
  }
  .dnb-squad-sub-desc {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
    font-size: 11px;
    color: var(--dnb-text-2);
  }
  .dnb-squad-sub-model {
    font-size: 11px;
    font-weight: 600;
    padding: 0 4px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--cui-muted) 16%, transparent);
    color: var(--cui-muted);
    white-space: nowrap;
    flex-shrink: 0;
    max-width: 78px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dnb-squad-sub-role {
    flex: 1;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    opacity: 0.88;
  }
  .dnb-squad-sub-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-squad-sub-metrics {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    min-width: 0;
  }
  .dnb-squad-hot-tag {
    color: var(--cui-amber);
    font-weight: 500;
  }
  .dnb-squad-sub-ctx {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
    font-weight: 600;
    color: var(--dnb-text-2);
  }
  .dnb-squad-sub-bar {
    display: inline-block;
    width: 28px;
    height: 3.5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-muted) 22%, transparent);
    overflow: hidden;
  }
  .dnb-squad-sub-bar-fill {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--cui-accent);
  }
  .dnb-squad-sub-bar-fill[data-level="warn"] {
    background: var(--cui-amber);
  }
  .dnb-squad-sub-bar-fill[data-level="crit"] {
    background: var(--cui-red);
  }
  .dnb-squad-sub-more-btn {
    padding: 3px 12px;
    border-radius: 999px;
    border: 1px dashed color-mix(in srgb, var(--cui-accent) 36%, transparent);
    background: color-mix(in srgb, var(--cui-card) 56%, transparent);
    color: var(--cui-accent);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .dnb-squad-sub-more-btn:hover {
    border-color: color-mix(in srgb, var(--cui-accent) 70%, transparent);
    background: color-mix(in srgb, var(--cui-card) 78%, transparent);
  }
  .dnb-liquid-lead-orb[data-running="1"] {
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--cui-text) 24%, transparent),
      0 0 0 2px color-mix(in srgb, var(--cui-green) 30%, transparent),
      0 6px 18px color-mix(in srgb, var(--cui-accent) 22%, transparent);
  }
  .dnb-liquid-lead-name {
    font-size: 13px;
    font-weight: 500;
    color: var(--dnb-text);
    white-space: nowrap;
  }

  /* Close Satellite Pearls for Subagents (compact mini capsules nested visually under bigger lead orb) */
  .dnb-liquid-satellites {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    flex-wrap: wrap;
    max-width: 320px;
  }
  .dnb-liquid-satellites[data-compact="1"] {
    justify-content: flex-start;
    padding-left: 6px;
  }
  .dnb-liquid-sat-pill {
    display: inline-flex;
    align-items: center;
    gap: 3.5px;
    padding: 2px 5px 2px 6.5px;
    border-radius: 999px;
    corner-shape: round;
    backdrop-filter: blur(10px);
    background: color-mix(in srgb, var(--cui-card) 56%, transparent);
    border: 1px solid color-mix(in srgb, var(--cui-muted) 20%, transparent);
    transition: border-color 0.16s ease, background 0.16s ease;
  }
  .dnb-liquid-sat-pill:hover {
    border-color: color-mix(in srgb, var(--cui-accent) 46%, transparent);
    background: color-mix(in srgb, var(--cui-card) 80%, transparent);
  }
  .dnb-liquid-sat-pill[data-running="1"] {
    border-color: color-mix(in srgb, var(--cui-green) 48%, transparent);
  }
  .dnb-liquid-sat-name {
    font-size: 11px;
    font-weight: 500;
    color: var(--dnb-text-2);
    white-space: nowrap;
  }
  .dnb-liquid-sat-pill:hover .dnb-liquid-sat-name {
    color: var(--dnb-text);
  }
  .dnb-sat-acts {
    display: inline-flex;
    align-items: center;
    gap: 1px;
  }
  .dnb-sat-btn {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    height: 15px;
    padding: 0 4px;
    border-radius: 999px;
    corner-shape: round;
    border: 1px solid transparent;
    background: transparent;
    color: var(--dnb-text-3);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
  }
  .dnb-sat-btn:hover {
    background: color-mix(in srgb, var(--cui-accent) 16%, transparent);
    border-color: color-mix(in srgb, var(--cui-accent) 36%, transparent);
    color: var(--dnb-text);
  }

  /* Right Wing Glass Ally Pills (Floating freely without outer wrapper frame) */
  .dnb-liquid-ally-cluster {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
    min-width: 210px;
    max-width: 252px;
    flex-shrink: 0;
  }
  .dnb-liquid-peer-block {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .dnb-liquid-ally-pill {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px 6px 8px;
    border-radius: 999px;
    corner-shape: round;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    background: color-mix(in srgb, var(--cui-card) 80%, transparent);
    border: 1.2px solid color-mix(in srgb, var(--cui-muted) 34%, transparent);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--cui-text) 14%, transparent),
      0 5px 16px color-mix(in srgb, var(--cui-panel) 20%, transparent);
    cursor: grab;
    min-width: 0;
    max-width: 100%;
    box-sizing: border-box;
  }
  .dnb-liquid-ally-pill:active {
    cursor: grabbing;
  }
  .dnb-liquid-ally-pill[data-tier="harness"] {
    border-style: dashed;
    border-color: color-mix(in srgb, var(--cui-amber) 50%, transparent);
  }
  .dnb-liquid-ally-pill[data-tier="harness"][data-provider="codex"] {
    border-color: color-mix(in srgb, var(--cui-accent) 52%, transparent);
  }
  .dnb-liquid-ally-pill[data-tier="peer"] {
    border-color: var(--pod-border, color-mix(in srgb, var(--cui-advisor) 52%, transparent));
  }
  .dnb-liquid-ally-pill[data-running="1"] {
    border-style: solid;
    border-color: color-mix(in srgb, var(--cui-green) 62%, transparent);
    box-shadow:
      inset 0 1px 0 color-mix(in srgb, var(--cui-text) 18%, transparent),
      0 0 0 2px color-mix(in srgb, var(--cui-green) 20%, transparent),
      0 5px 16px color-mix(in srgb, var(--cui-panel) 22%, transparent);
  }
  .dnb-ally-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .dnb-ally-name-row {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  .dnb-ally-name {
    font-size: 12px;
    font-weight: 500;
    color: var(--dnb-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dnb-ally-sub {
    font-size: 11px;
    color: var(--dnb-text-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dnb-ally-acts {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .dnb-squad-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    corner-shape: round;
    flex-shrink: 0;
  }
  .dnb-tier-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 17px;
    padding: 0 6px;
    border-radius: 999px;
    corner-shape: round;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.02em;
    flex-shrink: 0;
    line-height: 1;
  }
  .dnb-tier-badge[data-tier="primary"] {
    background: var(--dnb-primary-bg, var(--cui-accent));
    color: var(--dnb-primary-fg, Canvas);
    border: 1px solid color-mix(in srgb, var(--cui-accent) 55%, transparent);
  }
  .dnb-tier-badge[data-tier="peer"] {
    height: 15px;
    padding: 0 5px;
    font-size: 11px;
    background: var(--pod-bg, color-mix(in srgb, var(--cui-advisor) 20%, transparent));
    color: var(--pod-text, var(--cui-advisor));
    border: 1px solid var(--pod-border, color-mix(in srgb, var(--cui-advisor) 45%, transparent));
  }
  .dnb-liquid-canvas .dnb-mini-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    height: 20px;
    padding: 0 6px;
    border-radius: 999px;
    corner-shape: round;
    border: 1px solid color-mix(in srgb, var(--cui-text) 15%, transparent);
    background: color-mix(in srgb, var(--cui-text) 6%, transparent);
    color: var(--dnb-text-2);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  }
  .dnb-liquid-canvas .dnb-mini-btn:hover {
    background: color-mix(in srgb, var(--cui-accent) 18%, transparent);
    border-color: color-mix(in srgb, var(--cui-accent) 48%, transparent);
    color: var(--dnb-text);
  }

  /* Official Brand Logo Circular Badges */
  .dnb-brand-badge {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    corner-shape: round;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background: color-mix(in srgb, var(--cui-text) 8%, transparent);
    border: 1px solid color-mix(in srgb, var(--cui-text) 18%, transparent);
    color: var(--dnb-text);
  }
  .dnb-brand-badge[data-provider="codex"] {
    background: color-mix(in srgb, var(--cui-accent) 14%, transparent);
    border-color: color-mix(in srgb, var(--cui-accent) 36%, transparent);
    color: var(--cui-text);
  }
  .dnb-brand-badge[data-provider="claude-code"] {
    background: color-mix(in srgb, var(--cui-amber) 16%, transparent);
    border-color: color-mix(in srgb, var(--cui-amber) 44%, transparent);
  }

  /* Inline Dispatch Input Bar */
  .dnb-bubble-dispatch-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 7px 10px;
    border-radius: 16px;
    corner-shape: round;
    background: color-mix(in srgb, var(--cui-accent) 8%, transparent);
    border: 1px solid color-mix(in srgb, var(--cui-accent) 34%, transparent);
  }
  .dnb-bubble-dispatch-bar .dnb-brand-badge {
    width: 24px;
    height: 24px;
  }
  .dnb-dispatch-target-tag {
    font-size: 11px;
    font-weight: 500;
    color: var(--cui-accent);
    white-space: nowrap;
  }

  /* Compact Shared Standby Pill Dock (replaces oversized card grid) */
  .dnb-liquid-dock {
    padding: 8px 11px;
    border-radius: 18px;
    corner-shape: round;
    background: color-mix(in srgb, var(--cui-text) 3%, transparent);
    border: 1px dashed var(--dnb-border-strong);
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: border-color 0.18s ease, background 0.18s ease;
  }
  .dnb-liquid-dock[data-dragover="1"] {
    border-color: var(--cui-amber);
    background: color-mix(in srgb, var(--cui-amber) 8%, transparent);
  }
  .dnb-dock-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .dnb-dock-title {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    font-weight: 500;
    color: var(--dnb-text-2);
  }
  .dnb-dock-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    corner-shape: round;
    background: var(--cui-green);
    flex-shrink: 0;
  }
  .dnb-dock-hint {
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-dock-head-right {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }
  .dnb-dock-refresh-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 22px;
    padding: 0 8px;
    border-radius: 999px;
    corner-shape: round;
    border: 1px solid var(--dnb-border-strong);
    background: var(--dnb-card);
    color: var(--dnb-text-2);
    font: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
  }
  .dnb-dock-refresh-btn:hover:not(:disabled) {
    border-color: color-mix(in srgb, var(--cui-accent) 56%, transparent);
    background: var(--dnb-card-hover);
    color: var(--dnb-text);
  }
  .dnb-dock-refresh-btn:disabled {
    opacity: 0.65;
    cursor: progress;
  }
  .dnb-dock-flow {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }
  .dnb-dock-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 9px 0 6px;
    border-radius: 999px;
    corner-shape: round;
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border);
    cursor: pointer;
    user-select: none;
    max-width: 100%;
    transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
  }
  .dnb-dock-pill:hover {
    border-color: color-mix(in srgb, var(--cui-accent) 56%, transparent);
    background: var(--dnb-card-hover);
  }
  .dnb-dock-pill:active {
    cursor: grabbing;
    transform: scale(0.98);
  }
  .dnb-dock-pill[data-kind="standby-session"] {
    padding-left: 9px;
  }
  .dnb-dock-pill .dnb-brand-badge {
    width: 20px;
    height: 20px;
  }
  .dnb-dock-pill-name {
    font-size: 11px;
    font-weight: 600;
    color: var(--dnb-text);
    max-width: 152px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dnb-dock-bolt-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 18px;
    height: 18px;
    padding: 0;
    border-radius: 50%;
    corner-shape: round;
    border: 1px solid color-mix(in srgb, var(--cui-accent) 36%, transparent);
    background: color-mix(in srgb, var(--cui-accent) 14%, transparent);
    color: var(--cui-accent);
    font-size: 11px;
    line-height: 1;
    cursor: pointer;
    flex-shrink: 0;
  }
  .dnb-dock-bolt-btn[data-active="1"],
  .dnb-dock-bolt-btn:hover {
    background: var(--dnb-primary-bg, var(--cui-accent));
    color: var(--dnb-primary-fg, Canvas);
    border-color: transparent;
  }
  .dnb-dock-plus {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--dnb-accent, var(--cui-accent));
    line-height: 1;
    flex-shrink: 0;
  }
  .dnb-dock-empty {
    font-size: 11px;
    color: var(--dnb-text-3);
    line-height: 1.4;
  }

  /* Redesigned Grouped Card-Stream Team Mailbox */
  .dnb-mail-threads {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dnb-mail-thread {
    border-radius: 11px;
    border: 1px solid var(--dnb-border);
    background: color-mix(in srgb, var(--cui-card) 16%, transparent);
    overflow: hidden;
    transition: border-color 0.15s ease;
  }
  .dnb-mail-thread:hover {
    border-color: var(--dnb-border-strong);
  }
  .dnb-mail-thread[data-kind="detached"] {
    opacity: 0.72;
  }
  .dnb-mail-thread[data-single="1"] {
    border: none;
    border-radius: 0;
    background: transparent;
  }
  .dnb-mail-thread-head {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 12px;
    cursor: pointer;
    user-select: none;
    background: transparent;
    transition: background 0.14s ease;
  }
  .dnb-mail-thread[data-open="1"] > .dnb-mail-thread-head {
    background: var(--dnb-thread-tint, color-mix(in srgb, var(--cui-accent) 8%, transparent));
    border-bottom: 1px solid var(--dnb-border);
  }
  .dnb-mail-thread-head:hover {
    background: var(--dnb-card-hover);
  }
  .dnb-mail-thread-bar {
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 3px;
  }
  .dnb-mail-thread-meta {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex: 1;
  }
  .dnb-mail-channel-pill {
    font-size: 11px;
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--cui-muted) 24%, transparent);
    background: color-mix(in srgb, var(--cui-muted) 10%, transparent);
    color: var(--dnb-text-2);
    flex-shrink: 0;
  }
  .dnb-mail-channel-pill[data-kind="broadcast"] {
    color: var(--cui-accent);
    background: color-mix(in srgb, var(--cui-accent) 12%, transparent);
    border-color: color-mix(in srgb, var(--cui-accent) 30%, transparent);
  }
  .dnb-mail-channel-pill[data-kind="cross"] {
    color: var(--cui-accent);
    background: color-mix(in srgb, var(--cui-advisor) 12%, transparent);
    border-color: color-mix(in srgb, var(--cui-advisor) 30%, transparent);
  }
  .dnb-mail-channel-pill[data-kind="internal"] {
    color: var(--cui-accent);
    background: color-mix(in srgb, var(--cui-accent) 12%, transparent);
    border-color: color-mix(in srgb, var(--cui-accent) 28%, transparent);
  }
  .dnb-mail-thread-title {
    font-size: 12px;
    font-weight: 600;
    color: var(--dnb-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dnb-mail-feed {
    padding: 10px 12px 12px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .dnb-mail-msg {
    position: relative;
    padding: 0;
    border-radius: 10px;
    border: 1px solid var(--dnb-border);
    background: color-mix(in srgb, var(--cui-text) 3%, transparent);
    overflow: hidden;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .dnb-mail-msg:hover {
    border-color: var(--dnb-border-strong);
  }
  .dnb-mail-msg[data-expanded="1"] {
    background: var(--dnb-card);
    border-color: var(--dnb-border-strong);
  }
  .dnb-mail-row-btn {
    width: 100%;
    border: none;
    background: transparent;
    padding: 9px 11px;
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font: inherit;
    color: inherit;
  }
  .dnb-mail-row-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
  }
  .dnb-mail-row-left {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex: 1;
  }
  .dnb-mail-chevron {
    font-size: 11px;
    line-height: 1;
    color: var(--dnb-text-3);
    flex-shrink: 0;
    width: 10px;
    text-align: center;
  }
  .dnb-mail-row-right {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    flex-shrink: 0;
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-mail-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--dnb-text-3);
  }
  .dnb-mail-dot[data-role="chief"] { background: var(--dnb-accent, var(--cui-accent)); }
  .dnb-mail-dot[data-role="lead"] { background: var(--cui-accent); }
  .dnb-mail-dot[data-role="harness"] { background: var(--cui-amber); }
  .dnb-mail-dot[data-role="subagent"] { background: var(--dnb-accent, var(--cui-accent)); opacity: 0.72; }
  .dnb-mail-route-quiet {
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--dnb-text-3);
    font-size: 11px;
  }
  .dnb-mail-mode {
    border: none;
    background: transparent;
    padding: 0;
    font-size: 11px;
    font-weight: 500;
    color: var(--dnb-text-3);
  }
  .dnb-mail-mode[data-mode="steer"] { color: var(--cui-amber); }
  .dnb-mail-mode[data-mode="followup"] { color: var(--cui-accent); }
  .dnb-mail-time {
    font-size: 11px;
    color: var(--dnb-text-3);
    white-space: nowrap;
  }
  .dnb-mail-subject {
    font-size: 12.4px;
    font-weight: 500;
    color: var(--dnb-text);
    line-height: 1.4;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .dnb-mail-preview {
    padding-left: 16px;
    font-size: 11.6px;
    color: var(--dnb-text-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.45;
  }
  .dnb-mail-detail {
    padding: 9px 12px 10px 27px;
    border-top: 1px solid var(--dnb-border);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .dnb-mail-body {
    font-size: 12px;
    color: var(--dnb-text-2);
    line-height: 1.64;
    max-width: 72ch;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .dnb-mail-detail-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding-top: 6px;
    border-top: 1px dashed var(--dnb-border);
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-mail-foot-btn {
    border: none;
    background: transparent;
    padding: 0;
    font: inherit;
    font-size: 11px;
    color: var(--dnb-text-3);
    cursor: pointer;
    transition: color 0.14s ease;
  }
  .dnb-mail-foot-btn:hover {
    color: var(--dnb-text);
  }
  html[data-ds-theme-source="light"] .dnb-mail-thread {
    background: var(--cui-text);
    border-color: color-mix(in srgb, var(--cui-card) 10%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-mail-thread[data-single="1"] {
    background: transparent;
    border: none;
  }
  html[data-ds-theme-source="light"] .dnb-mail-thread[data-open="1"] > .dnb-mail-thread-head {
    background: color-mix(in srgb, var(--cui-accent, var(--cui-accent)) 8%, var(--cui-card, var(--cui-text)));
    border-bottom-color: var(--cui-border, color-mix(in srgb, var(--cui-card) 8%, transparent));
  }
  html[data-ds-theme-source="light"] .dnb-mail-channel-pill[data-kind="broadcast"] {
    color: var(--cui-accent);
    background: var(--cui-accent);
    border-color: color-mix(in srgb, var(--cui-accent) 26%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-mail-channel-pill[data-kind="cross"] {
    color: var(--cui-accent);
    background: var(--cui-accent);
    border-color: color-mix(in srgb, var(--cui-advisor) 24%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-mail-channel-pill[data-kind="internal"] {
    color: var(--cui-accent);
    background: var(--cui-accent);
    border-color: color-mix(in srgb, var(--cui-accent) 24%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-mail-msg {
    background: var(--cui-text);
    border-color: color-mix(in srgb, var(--cui-card) 10%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-mail-msg:hover {
    border-color: color-mix(in srgb, var(--cui-card) 18%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-mail-msg[data-expanded="1"] {
    background: var(--dnb-primary-fg, Canvas);
    border-color: color-mix(in srgb, var(--cui-card) 18%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-mail-mode[data-mode="steer"] {
    color: var(--cui-accent);
    background: transparent;
  }
  html[data-ds-theme-source="light"] .dnb-mail-mode[data-mode="followup"] {
    color: var(--cui-accent);
    background: transparent;
  }
  html[data-ds-theme-source="light"] .dnb-mail-body {
    color: var(--cui-accent);
  }

  /* Idle = static; Active working = gentle theme-colored breathing glow & flowing links */
  @keyframes dnb-icon-breathe {
    0%, 100% {
      filter: drop-shadow(0 0 2px var(--dnb-glow-soft, color-mix(in srgb, var(--cui-accent) 20%, transparent)));
      box-shadow: var(--dnb-glow-ring-min, 0 0 0 0 color-mix(in srgb, var(--cui-accent) 10%, transparent));
    }
    50% {
      filter: drop-shadow(0 0 6px var(--dnb-glow-strong, color-mix(in srgb, var(--cui-accent) 56%, transparent)));
      box-shadow: var(--dnb-glow-ring-max, 0 0 12px 1px color-mix(in srgb, var(--cui-accent) 28%, transparent));
    }
  }
  @keyframes dnb-link-dash-flow {
    from { stroke-dashoffset: 24; }
    to { stroke-dashoffset: 0; }
  }

  .dnb-bubble-status[data-working="0"] .dnb-bubble-status-dot,
  .dnb-liquid-hub[data-working="0"],
  .dnb-liquid-hub[data-working="0"] .dnb-liquid-hub-star,
  .dnb-liquid-lead-orb[data-running="0"],
  .dnb-liquid-lead-orb[data-running="0"] .dnb-tier-badge[data-tier="primary"],
  .dnb-liquid-sat-pill[data-running="0"],
  .dnb-liquid-ally-pill[data-running="0"] .dnb-brand-badge,
  .dnb-liquid-ally-pill[data-running="0"] .dnb-squad-dot {
    animation: none;
  }

  .dnb-bubble-status[data-working="1"] .dnb-bubble-status-dot {
    --dnb-glow-soft: color-mix(in srgb, var(--cui-green) 26%, transparent);
    --dnb-glow-strong: color-mix(in srgb, var(--cui-green) 72%, transparent);
    --dnb-glow-ring-min: 0 0 0 0 color-mix(in srgb, var(--cui-green) 14%, transparent);
    --dnb-glow-ring-max: 0 0 8px 2px color-mix(in srgb, var(--cui-green) 36%, transparent);
    animation: dnb-icon-breathe 2.4s ease-in-out infinite;
  }
  .dnb-liquid-hub[data-working="1"] {
    --dnb-glow-soft: color-mix(in srgb, var(--cui-accent) 12%, transparent);
    --dnb-glow-strong: color-mix(in srgb, var(--cui-accent) 34%, transparent);
    --dnb-glow-ring-min: 0 3px 10px color-mix(in srgb, var(--cui-accent) 14%, transparent);
    --dnb-glow-ring-max: 0 0 14px color-mix(in srgb, var(--cui-accent) 28%, transparent);
    animation: dnb-icon-breathe 2.6s ease-in-out infinite;
  }
  .dnb-liquid-hub[data-working="1"] .dnb-liquid-hub-star {
    --dnb-glow-soft: color-mix(in srgb, var(--cui-accent) 24%, transparent);
    --dnb-glow-strong: color-mix(in srgb, var(--cui-accent) 72%, transparent);
    --dnb-glow-ring-min: none;
    --dnb-glow-ring-max: none;
    animation: dnb-icon-breathe 2.2s ease-in-out infinite;
  }
  .dnb-liquid-lead-orb[data-running="1"] .dnb-tier-badge[data-tier="primary"] {
    --dnb-glow-soft: color-mix(in srgb, var(--cui-accent) 22%, transparent);
    --dnb-glow-strong: color-mix(in srgb, var(--cui-accent) 65%, transparent);
    --dnb-glow-ring-min: 0 0 0 0 color-mix(in srgb, var(--cui-accent) 10%, transparent);
    --dnb-glow-ring-max: 0 0 10px 1px color-mix(in srgb, var(--cui-accent) 34%, transparent);
    animation: dnb-icon-breathe 2.3s ease-in-out infinite;
  }
  .dnb-liquid-sat-pill[data-running="1"] {
    --dnb-glow-soft: color-mix(in srgb, var(--cui-accent) 16%, transparent);
    --dnb-glow-strong: color-mix(in srgb, var(--cui-accent) 42%, transparent);
    --dnb-glow-ring-min: 0 0 0 0 color-mix(in srgb, var(--cui-accent) 8%, transparent);
    --dnb-glow-ring-max: 0 0 8px 0 color-mix(in srgb, var(--cui-accent) 24%, transparent);
    animation: dnb-icon-breathe 2.4s ease-in-out infinite;
  }
  .dnb-liquid-ally-pill[data-running="1"][data-tier="harness"] .dnb-brand-badge {
    --dnb-glow-soft: color-mix(in srgb, var(--cui-accent) 24%, transparent);
    --dnb-glow-strong: color-mix(in srgb, var(--cui-accent) 64%, transparent);
    --dnb-glow-ring-min: 0 0 0 0 color-mix(in srgb, var(--cui-accent) 14%, transparent);
    --dnb-glow-ring-max: 0 0 12px 1px color-mix(in srgb, var(--cui-accent) 34%, transparent);
    animation: dnb-icon-breathe 2.3s ease-in-out infinite;
  }
  .dnb-liquid-ally-pill[data-running="1"][data-provider="claude-code"] .dnb-brand-badge {
    --dnb-glow-soft: color-mix(in srgb, var(--cui-amber) 26%, transparent);
    --dnb-glow-strong: color-mix(in srgb, var(--cui-amber) 72%, transparent);
    --dnb-glow-ring-min: 0 0 0 0 color-mix(in srgb, var(--cui-amber) 14%, transparent);
    --dnb-glow-ring-max: 0 0 12px 1px color-mix(in srgb, var(--cui-amber) 38%, transparent);
  }
  .dnb-liquid-ally-pill[data-running="1"][data-tier="peer"] .dnb-squad-dot {
    --dnb-glow-soft: color-mix(in srgb, var(--cui-advisor) 24%, transparent);
    --dnb-glow-strong: color-mix(in srgb, var(--cui-advisor) 70%, transparent);
    --dnb-glow-ring-min: 0 0 0 0 color-mix(in srgb, var(--cui-advisor) 14%, transparent);
    --dnb-glow-ring-max: 0 0 10px 1px color-mix(in srgb, var(--cui-advisor) 36%, transparent);
    animation: dnb-icon-breathe 2.3s ease-in-out infinite;
  }

  .dnb-squad-link-path-active {
    animation: dnb-link-dash-flow 1.4s linear infinite;
  }
  .dnb-squad-link-path-active[data-kind="collab-sync"] {
    animation-duration: 1.9s;
  }
  .dnb-squad-link-glow {
    pointer-events: none;
  }
  .dnb-squad-link-pulse {
    filter: drop-shadow(0 0 3px currentColor);
  }

  [data-motion="still"] .dnb-squad-link-pulse { display:none }
  [data-motion="still"] :is(.dnb-liquid-canvas,.dnb-liquid-canvas *) {
    animation:none !important;
    transition:none !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .dnb-squad-link-pulse { display:none }
    .dnb-liquid-canvas, .dnb-liquid-canvas * { transition:none !important }
    .dnb-liquid-canvas[data-shake="1"],
    .dnb-bubble-status[data-working="1"] .dnb-bubble-status-dot,
    .dnb-liquid-hub[data-working="1"],
    .dnb-liquid-hub[data-working="1"] .dnb-liquid-hub-star,
    .dnb-liquid-lead-orb[data-running="1"] .dnb-tier-badge[data-tier="primary"],
    .dnb-liquid-sat-pill[data-running="1"],
    .dnb-liquid-ally-pill[data-running="1"] .dnb-brand-badge,
    .dnb-liquid-ally-pill[data-running="1"] .dnb-squad-dot,
    .dnb-squad-link-path-active {
      animation: none !important;
    }
  }
`
