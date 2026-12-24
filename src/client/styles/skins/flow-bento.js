/**
 * src/client/styles/skins/flow-bento.js — Bento Cards, SVG Task Flow & Cross-Tab Polish
 */
export const CSS_SKINS_FLOW_BENTO = `
  /* ========================================================================
   * 5. Route C: Apple Bento Objective & Circular Ring Hero Card
   * ======================================================================== */

  .dnb-bento-hero {
    display: grid;
    grid-template-columns: minmax(0, 1.45fr) minmax(215px, 0.95fr);
    gap: 10px;
    padding: 12px;
    margin-bottom: 10px;
    border-radius: var(--dnb-radius-card, 14px);
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
    transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
  }
  .dnb-bento-hero[data-locked="1"] {
    border-color: var(--dnb-amber);
    box-shadow: 0 0 0 1px var(--dnb-amber-soft);
  }
  .dnb-bento-hero[data-collapsed="1"] {
    grid-template-columns: 1fr;
    padding: 9px 12px;
  }
  .dnb-bento-hero[data-compact-goal="1"] {
    grid-template-columns: 1fr;
    padding: 9px 12px;
    gap: 6px;
  }
  @media (max-width: 520px) {
    .dnb-bento-hero {
      grid-template-columns: 1fr;
      gap: 9px;
    }
  }
  .dnb-panel.dnb-dock .dnb-bento-hero {
    grid-template-columns: 1fr;
    gap: 9px;
  }
  @container (max-width: 540px) {
    .dnb-bento-hero {
      grid-template-columns: 1fr;
      gap: 9px;
    }
  }
  .dnb-bento-goal {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }
  .dnb-bento-goal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .dnb-bento-head-left {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }
  .dnb-bento-title {
    font-family: var(--dnb-font-display);
    font-size: 13px;
    font-weight: 600;
    color: var(--dnb-text);
    letter-spacing: -0.01em;
  }
  .dnb-bento-head-ops {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
  }
  .dnb-bento-goal-text {
    font-size: 12.8px;
    font-weight: 450;
    line-height: 1.56;
    color: var(--dnb-text);
    padding: 7px 10px;
    border-radius: calc(var(--dnb-radius-card, 12px) - 3px);
    background: var(--dnb-fill);
    border: 1px solid transparent;
    cursor: text;
    word-break: break-word;
    transition: border-color 0.16s ease, background 0.16s ease;
  }
  .dnb-bento-goal-text:hover {
    border-color: var(--dnb-border);
    background: var(--dnb-card-hover);
  }
  .dnb-bento-textarea {
    border-radius: calc(var(--dnb-radius-card, 12px) - 3px);
    background: var(--dnb-fill);
    border: 1px solid var(--dnb-border-strong);
    padding: 8px 10px;
    font-size: 12.5px;
    line-height: 1.55;
  }
  .dnb-bento-goal-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 4px;
    border-top: 1px solid var(--dnb-border);
    margin-top: auto;
  }
  .dnb-bento-collapsed-preview {
    font-size: 12px;
    color: var(--dnb-text-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .dnb-bento-ring-tile {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 9px;
    padding: 10px 11px;
    border-radius: calc(var(--dnb-radius-card, 14px) - 2px);
    background: var(--dnb-surface-sub, var(--dnb-fill));
    border: 1px solid var(--dnb-border-strong);
    min-width: 0;
  }
  .dnb-bento-ring-top {
    display: flex;
    align-items: center;
    gap: 11px;
    min-width: 0;
  }
  .dnb-bento-ring-wrap {
    position: relative;
    width: 62px;
    height: 62px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .dnb-bento-ring {
    display: block;
  }
  .dnb-bento-ring-val {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 1px;
    pointer-events: none;
  }
  .dnb-bento-ring-num {
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1;
    color: var(--dnb-text);
    font-variant-numeric: tabular-nums;
  }
  .dnb-bento-ring-pct {
    font-size: 9.5px;
    color: var(--dnb-text-3);
  }
  .dnb-bento-stats {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    flex: 1;
  }
  .dnb-bento-stat-main {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--dnb-text);
  }
  .dnb-bento-stat-sub {
    font-size: 10.8px;
    color: var(--dnb-text-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dnb-bento-focus-pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    margin-top: 2px;
    padding: 3px 8px;
    border-radius: var(--dnb-radius-pill, 999px);
    border: 1px solid var(--dnb-border-strong);
    background: var(--dnb-card);
    color: var(--dnb-accent);
    font: inherit;
    font-size: 10.5px;
    font-weight: 500;
    cursor: pointer;
    text-align: left;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .dnb-bento-focus-pill:hover {
    background: var(--dnb-card-hover);
    border-color: var(--dnb-accent);
  }
  .dnb-bento-focus-pill[data-done="1"] {
    cursor: default;
    color: var(--dnb-sage);
    border-color: var(--dnb-sage-soft);
    background: var(--dnb-sage-soft);
  }
  .dnb-bento-focus-dot {
    width: 5.5px;
    height: 5.5px;
    border-radius: 50%;
    background: var(--dnb-accent);
    flex-shrink: 0;
    animation: dnb-beam-pulse-dot 1.8s ease-in-out infinite;
  }
  .dnb-bento-focus-txt {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dnb-bento-ring-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding-top: 7px;
    border-top: 1px solid var(--dnb-border);
  }
  .dnb-bento-foot-hint {
    font-size: 10.5px;
    color: var(--dnb-text-3);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* ========================================================================
   * 6. Route B: Classic Dot-Matrix Interactive SVG Flow Canvas (5-Skin Adaptive)
   * ======================================================================== */

  @keyframes dnb-beam-flow {
    from { stroke-dashoffset: 24; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes dnb-beam-sub-flow {
    from { stroke-dashoffset: 16; }
    to { stroke-dashoffset: 0; }
  }
  @keyframes dnb-beam-pulse-dot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50% { opacity: 0.45; transform: scale(0.84); }
  }

  .dnb-panel[data-dnb-skin] .dnb-acc-mini-mile {
    border-color: var(--dnb-border-strong);
    background: var(--dnb-fill);
    color: var(--dnb-text-2);
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-mini-mile[data-status="done"] {
    background: var(--dnb-sage);
    border-color: var(--dnb-sage);
    color: #ffffff;
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-mini-mile[data-status="doing"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
    box-shadow: 0 0 0 2px var(--dnb-accent-soft);
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-mini-mile[data-status="blocked"] {
    background: var(--dnb-coral-soft);
    border-color: var(--dnb-coral);
    color: var(--dnb-coral);
    box-shadow: 0 0 0 2px var(--dnb-coral-soft);
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-mini-link {
    background: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-mini-link[data-done="1"] {
    background: var(--dnb-sage);
  }

  .dnb-beam-pipeline {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-zoom-group {
    background: var(--dnb-surface-sub, var(--dnb-fill));
    border-color: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-zoom-btn[data-active="1"] {
    background: var(--dnb-card);
    color: var(--dnb-text);
    border: 1px solid var(--dnb-border-strong);
    box-shadow: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-canvas {
    border-radius: var(--dnb-radius-card, 13px);
    border: 1px solid var(--dnb-canvas-border, var(--dnb-border-strong));
    background-color: var(--dnb-canvas-bg, color-mix(in srgb, var(--dnb-skin-bg) 86%, #000000));
    background-image: var(--dnb-canvas-bg-image, none);
    background-size: var(--dnb-canvas-bg-size, auto);
    box-shadow: var(--dnb-canvas-shadow, none);
  }

  /* SVG Curves & Directional Arrows */
  .dnb-beam-edge {
    fill: none;
    stroke: var(--dnb-border-strong);
    stroke-width: 1.65;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 5 4;
    opacity: 0.78;
  }
  .dnb-beam-edge[data-status="done"] {
    stroke: var(--dnb-sage);
    stroke-width: 2.2;
    stroke-dasharray: none;
    opacity: 0.85;
  }
  .dnb-beam-edge[data-status="doing"] {
    stroke: var(--dnb-accent);
    stroke-width: 1.9;
    opacity: 0.85;
  }
  .dnb-beam-edge[data-status="blocked"] {
    stroke: var(--dnb-coral);
    stroke-width: 1.9;
    opacity: 0.85;
  }
  .dnb-beam-edge[data-status="waiting"] {
    stroke: var(--dnb-amber);
    stroke-width: 1.7;
    opacity: 0.72;
  }
  .dnb-beam-arrow-path[data-status="done"] { fill: var(--dnb-sage); }
  .dnb-beam-arrow-path[data-status="doing"] { fill: var(--dnb-accent); }
  .dnb-beam-arrow-path[data-status="blocked"] { fill: var(--dnb-coral); }
  .dnb-beam-arrow-path[data-status="waiting"] { fill: var(--dnb-amber); }
  .dnb-beam-arrow-path[data-status="todo"] { fill: var(--dnb-border-strong); }
  .dnb-beam-turn-pill {
    fill: var(--dnb-card);
    stroke: var(--dnb-border-strong);
    stroke-width: 1.2;
  }
  .dnb-beam-turn-badge[data-status="done"] .dnb-beam-turn-pill { stroke: var(--dnb-sage); }
  .dnb-beam-turn-badge[data-status="doing"] .dnb-beam-turn-pill { stroke: var(--dnb-accent); }
  .dnb-beam-turn-badge[data-status="blocked"] .dnb-beam-turn-pill { stroke: var(--dnb-coral); }
  .dnb-beam-turn-badge[data-status="waiting"] .dnb-beam-turn-pill { stroke: var(--dnb-amber); }
  .dnb-beam-turn-text {
    fill: var(--dnb-text-2);
    font-family: var(--dnb-font-sans, inherit);
    font-variant-numeric: tabular-nums;
  }
  .dnb-beam-turn-badge[data-status="done"] .dnb-beam-turn-text { fill: var(--dnb-sage); }
  .dnb-beam-turn-badge[data-status="doing"] .dnb-beam-turn-text { fill: var(--dnb-accent); }
  .dnb-beam-turn-badge[data-status="blocked"] .dnb-beam-turn-text { fill: var(--dnb-coral); }
  .dnb-beam-turn-badge[data-status="waiting"] .dnb-beam-turn-text { fill: var(--dnb-amber); }
  .dnb-beam-step-ord {
    fill: var(--dnb-text-3);
    font-family: var(--dnb-font-mono, monospace);
    font-variant-numeric: tabular-nums;
    opacity: 0.85;
  }
  .dnb-beam-pulse {
    fill: none;
    stroke: var(--dnb-accent);
    stroke-width: 2.3;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-dasharray: 6 18;
    animation: dnb-beam-flow 1.6s linear infinite;
    opacity: 0.92;
  }
  .dnb-beam-pulse[data-status="done"] {
    stroke: var(--dnb-sage);
    opacity: 0.78;
  }
  .dnb-beam-pulse[data-status="blocked"] {
    stroke: var(--dnb-coral);
    opacity: 0.85;
  }
  .dnb-beam-dispatch {
    fill: none;
    stroke: var(--dnb-accent);
    stroke-opacity: 0.58;
    stroke-width: 1.45;
    stroke-linecap: round;
    stroke-dasharray: 4 3.5;
  }
  .dnb-beam-dispatch[data-status="done"] {
    stroke: var(--dnb-sage);
    stroke-opacity: 0.62;
  }
  .dnb-beam-dispatch[data-status="blocked"] {
    stroke: var(--dnb-coral);
    stroke-opacity: 0.66;
  }
  .dnb-beam-dispatch[data-status="waiting"] {
    stroke: var(--dnb-amber);
    stroke-opacity: 0.56;
  }
  .dnb-beam-return {
    fill: none;
    stroke: var(--dnb-border-strong);
    stroke-width: 1.65;
    stroke-linecap: round;
    stroke-dasharray: 4 3.5;
  }
  .dnb-beam-return[data-status="done"] {
    stroke: var(--dnb-sage);
    stroke-width: 2.15;
    stroke-dasharray: none;
    opacity: 0.88;
  }
  .dnb-beam-return[data-status="doing"] {
    stroke: var(--dnb-accent);
    stroke-width: 1.85;
    opacity: 0.86;
  }
  .dnb-beam-return[data-status="blocked"] {
    stroke: var(--dnb-coral);
    stroke-width: 1.85;
    opacity: 0.86;
  }
  .dnb-beam-return[data-status="waiting"] {
    stroke: var(--dnb-amber);
    stroke-width: 1.7;
    opacity: 0.76;
  }
  .dnb-beam-sub-pulse {
    fill: none;
    stroke: var(--dnb-accent);
    stroke-width: 2;
    stroke-linecap: round;
    stroke-dasharray: 5 11;
    animation: dnb-beam-sub-flow 1.25s linear infinite;
    opacity: 0.9;
  }
  .dnb-beam-sub-pulse[data-status="done"] {
    stroke: var(--dnb-sage);
    opacity: 0.8;
  }
  .dnb-beam-sub-pulse[data-status="blocked"] {
    stroke: var(--dnb-coral);
    opacity: 0.85;
  }

  /* Classic SVG Step Cards & Subagent Lane Cards */
  .dnb-beam-node-rect {
    fill: var(--dnb-card);
    stroke: var(--dnb-border-strong);
    stroke-width: 1.45;
    transition: stroke-width 0.14s ease, filter 0.16s ease, fill 0.16s ease;
  }
  .dnb-beam-node[data-status="done"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--dnb-sage) 15%, var(--dnb-skin-bg));
    stroke: var(--dnb-sage);
  }
  .dnb-beam-node[data-status="doing"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--dnb-accent) 16%, var(--dnb-skin-bg));
    stroke: var(--dnb-accent);
  }
  .dnb-beam-node[data-status="blocked"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--dnb-coral) 16%, var(--dnb-skin-bg));
    stroke: var(--dnb-coral);
  }
  .dnb-beam-node[data-status="waiting"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--dnb-amber) 10%, var(--dnb-skin-bg));
    stroke: color-mix(in srgb, var(--dnb-amber) 68%, var(--dnb-border-strong));
  }
  .dnb-beam-node:hover .dnb-beam-node-rect,
  .dnb-beam-node[data-selected="1"] .dnb-beam-node-rect {
    stroke-width: 2.2;
  }
  .dnb-beam-node[data-selected="1"][data-status="doing"] .dnb-beam-node-rect {
    filter: drop-shadow(0 0 8px var(--dnb-accent-soft));
  }
  .dnb-beam-node[data-selected="1"][data-status="done"] .dnb-beam-node-rect {
    filter: drop-shadow(0 0 8px var(--dnb-sage-soft));
  }
  .dnb-beam-node[data-selected="1"][data-status="blocked"] .dnb-beam-node-rect {
    filter: drop-shadow(0 0 8px var(--dnb-coral-soft));
  }

  .dnb-beam-node-bar { fill: var(--dnb-border-strong); }
  .dnb-beam-node[data-status="done"] .dnb-beam-node-bar { fill: var(--dnb-sage); }
  .dnb-beam-node[data-status="doing"] .dnb-beam-node-bar { fill: var(--dnb-accent); }
  .dnb-beam-node[data-status="blocked"] .dnb-beam-node-bar { fill: var(--dnb-coral); }
  .dnb-beam-node[data-status="waiting"] .dnb-beam-node-bar { fill: var(--dnb-amber); }

  .dnb-beam-idx-circle {
    fill: var(--dnb-fill);
    stroke: var(--dnb-border-strong);
    stroke-width: 1.25;
  }
  .dnb-beam-node[data-status="done"] .dnb-beam-idx-circle {
    fill: var(--dnb-sage);
    stroke: var(--dnb-sage);
  }
  .dnb-beam-node[data-status="doing"] .dnb-beam-idx-circle {
    fill: var(--dnb-accent-soft);
    stroke: var(--dnb-accent);
  }
  .dnb-beam-node[data-status="blocked"] .dnb-beam-idx-circle {
    fill: var(--dnb-coral-soft);
    stroke: var(--dnb-coral);
  }
  .dnb-beam-node[data-status="waiting"] .dnb-beam-idx-circle {
    fill: var(--dnb-amber-soft);
    stroke: var(--dnb-amber);
  }
  .dnb-beam-idx-text { fill: var(--dnb-text-2); }
  .dnb-beam-node[data-status="done"] .dnb-beam-idx-text { fill: #ffffff; }
  .dnb-beam-node[data-status="doing"] .dnb-beam-idx-text { fill: var(--dnb-accent); }
  .dnb-beam-node[data-status="blocked"] .dnb-beam-idx-text { fill: var(--dnb-coral); }
  .dnb-beam-node[data-status="waiting"] .dnb-beam-idx-text { fill: var(--dnb-amber); }

  .dnb-beam-svg-title { fill: var(--dnb-text); }
  .dnb-beam-svg-meta { fill: var(--dnb-text-3); }
  .dnb-beam-node[data-status="done"] .dnb-beam-svg-meta { fill: var(--dnb-sage); }
  .dnb-beam-node[data-status="doing"] .dnb-beam-svg-meta { fill: var(--dnb-accent); }
  .dnb-beam-node[data-status="blocked"] .dnb-beam-svg-meta { fill: var(--dnb-coral); }
  .dnb-beam-node[data-status="waiting"] .dnb-beam-svg-meta { fill: var(--dnb-amber); }

  .dnb-beam-agent-rect {
    fill: var(--dnb-card);
    stroke: var(--dnb-border-strong);
    stroke-width: 1.35;
    transition: stroke-width 0.14s ease, filter 0.16s ease, fill 0.16s ease;
  }
  .dnb-beam-agent-node[data-status="done"] .dnb-beam-agent-rect {
    fill: color-mix(in srgb, var(--dnb-sage) 13%, var(--dnb-skin-bg));
    stroke: color-mix(in srgb, var(--dnb-sage) 82%, transparent);
  }
  .dnb-beam-agent-node[data-status="doing"] .dnb-beam-agent-rect {
    fill: color-mix(in srgb, var(--dnb-accent) 14%, var(--dnb-skin-bg));
    stroke: color-mix(in srgb, var(--dnb-accent) 85%, transparent);
  }
  .dnb-beam-agent-node[data-status="blocked"] .dnb-beam-agent-rect {
    fill: color-mix(in srgb, var(--dnb-coral) 14%, var(--dnb-skin-bg));
    stroke: color-mix(in srgb, var(--dnb-coral) 85%, transparent);
  }
  .dnb-beam-agent-node[data-status="waiting"] .dnb-beam-agent-rect {
    fill: color-mix(in srgb, var(--dnb-amber) 10%, var(--dnb-skin-bg));
    stroke: color-mix(in srgb, var(--dnb-amber) 68%, transparent);
  }
  .dnb-beam-agent-node:hover .dnb-beam-agent-rect,
  .dnb-beam-agent-node[data-focused="1"] .dnb-beam-agent-rect {
    stroke-width: 2.1;
  }
  .dnb-beam-agent-dot-svg { fill: var(--dnb-border-strong); }
  .dnb-beam-agent-node[data-status="done"] .dnb-beam-agent-dot-svg { fill: var(--dnb-sage); }
  .dnb-beam-agent-node[data-status="doing"] .dnb-beam-agent-dot-svg { fill: var(--dnb-accent); }
  .dnb-beam-agent-node[data-status="blocked"] .dnb-beam-agent-dot-svg { fill: var(--dnb-coral); }
  .dnb-beam-agent-node[data-status="waiting"] .dnb-beam-agent-dot-svg { fill: var(--dnb-amber); }
  .dnb-beam-agent-svg-name { fill: var(--dnb-text); }
  .dnb-beam-agent-svg-meta { fill: var(--dnb-text-3); }
  .dnb-beam-agent-node[data-status="done"] .dnb-beam-agent-svg-meta { fill: var(--dnb-sage); }
  .dnb-beam-agent-node[data-status="doing"] .dnb-beam-agent-svg-meta { fill: var(--dnb-accent); }
  .dnb-beam-agent-node[data-status="blocked"] .dnb-beam-agent-svg-meta { fill: var(--dnb-coral); }
  .dnb-beam-agent-node[data-status="waiting"] .dnb-beam-agent-svg-meta { fill: var(--dnb-amber); }

  /* Keep HTML button .dnb-beam-idx for inline drawer header */
  .dnb-beam-idx {
    width: 21px;
    height: 21px;
    border-radius: 50%;
    border: 1px solid var(--dnb-border-strong);
    background: var(--dnb-fill);
    color: var(--dnb-text-2);
    font-size: 10.5px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    flex-shrink: 0;
    cursor: pointer;
    transition: transform 0.12s ease, background 0.15s ease, border-color 0.15s ease;
  }
  .dnb-beam-idx:hover:not(:disabled) { transform: scale(1.08); }
  .dnb-beam-idx:disabled { cursor: default; opacity: 0.85; }
  .dnb-beam-idx[data-status="done"] {
    background: var(--dnb-sage);
    border-color: var(--dnb-sage);
    color: #0e1a15;
  }
  .dnb-beam-idx[data-status="doing"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
  }
  .dnb-beam-idx[data-status="blocked"] {
    background: var(--dnb-coral-soft);
    border-color: var(--dnb-coral);
    color: var(--dnb-coral);
  }

  .dnb-beam-drawer {
    border-radius: var(--dnb-radius-card, 14px);
    border: 1px solid var(--dnb-border-strong);
    border-left: 2.5px solid var(--dnb-accent);
    background: var(--dnb-elevated);
    padding: 11px 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    animation: dnb-enter 0.16s ease-out;
  }
  .dnb-beam-drawer[data-status="done"] { border-left-color: var(--dnb-sage); }
  .dnb-beam-drawer[data-status="blocked"] { border-left-color: var(--dnb-coral); }
  .dnb-beam-drawer[data-status="waiting"] { border-left-color: var(--dnb-amber); }
  .dnb-beam-drawer-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
  }
  .dnb-beam-drawer-title {
    font-size: 13px;
    font-weight: 550;
    line-height: 1.45;
    color: var(--dnb-text);
    word-break: break-word;
  }

  /* ========================================================================
   * 7. Whole-Frontend 5-Skin Polish (Header, Tasks List, Chief, Peers, Archives)
   * ======================================================================== */

  /* Live Cursor Bar & Header Run-Mode Pill Harmony (Crisp Bounded Status Strip) */
  .dnb-live-cursor-bar {
    padding: 6px 11px;
    border-radius: 10px;
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
    color: var(--dnb-text-2);
    font-size: 11.5px;
    font-weight: 480;
    display: flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }
  .dnb-live-cursor-bar:hover {
    background: var(--dnb-card-hover);
    border-color: var(--dnb-accent);
    color: var(--dnb-text);
  }
  .dnb-live-cursor-bar[data-blocked="1"] {
    padding: 6px 11px;
    border-radius: 10px;
    background: var(--dnb-coral-soft);
    border-color: var(--dnb-coral);
    color: var(--dnb-coral);
    font-weight: 550;
  }

  .dnb-panel[data-dnb-skin] .dnb-run-mode-pill {
    background: var(--dnb-fill);
    border-color: var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-run-mode-btn[data-active="1"][data-rm="managed"] {
    background: var(--dnb-sage-soft);
    border-color: var(--dnb-sage);
    color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-run-mode-btn[data-active="1"][data-rm="patrol"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-run-mode-btn[data-active="1"][data-rm="off"] {
    background: var(--dnb-card);
    border-color: var(--dnb-border-strong);
    color: var(--dnb-text);
  }

  /* Wash Away Harsh Neon Hexes in Task List & Milestone Bar */
  .dnb-panel[data-dnb-skin] .dnb-flow-stage {
    border-radius: var(--dnb-radius-card, 13px);
    border-width: 1px;
    border-left-width: 2.5px;
    border-color: var(--dnb-border);
    border-left-color: var(--dnb-border-strong);
    background: var(--dnb-card);
    box-shadow: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-stage[data-status="done"] {
    border-color: var(--dnb-border);
    border-left-color: var(--dnb-sage);
    background: linear-gradient(90deg, var(--dnb-sage-soft) 0%, var(--dnb-card) 52%);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-stage[data-status="doing"] {
    border-color: var(--dnb-border-strong);
    border-left-color: var(--dnb-accent);
    background: linear-gradient(90deg, var(--dnb-accent-soft) 0%, var(--dnb-card) 58%);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-stage[data-status="blocked"] {
    border-color: var(--dnb-border);
    border-left-color: var(--dnb-coral);
    background: linear-gradient(90deg, var(--dnb-coral-soft) 0%, var(--dnb-card) 58%);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-step-num[data-status="done"] {
    background: var(--dnb-sage);
    border-color: var(--dnb-sage);
    color: #0e1a15;
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-step-num[data-status="doing"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
    box-shadow: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-step-num[data-status="blocked"] {
    background: var(--dnb-coral-soft);
    border-color: var(--dnb-coral);
    color: var(--dnb-coral);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-status-pill[data-status="done"] {
    background: var(--dnb-sage-soft);
    color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-status-pill[data-status="doing"] {
    background: var(--dnb-accent-soft);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-status-pill[data-status="blocked"] {
    background: var(--dnb-coral-soft);
    color: var(--dnb-coral);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-connector {
    color: var(--dnb-border-strong);
    padding: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-connector[data-done="1"] {
    color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-connector[data-doing="1"] {
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-stage-summary,
  .dnb-panel[data-dnb-skin] .dnb-flow-task-ev {
    color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-count-chip[data-kind="agents"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-border-strong);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-agent-card[data-status="done"],
  .dnb-panel[data-dnb-skin] .dnb-flow-return-badge[data-status="done"] {
    border-color: var(--dnb-sage);
    background: var(--dnb-sage-soft);
    color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-agent-card[data-status="doing"],
  .dnb-panel[data-dnb-skin] .dnb-flow-return-badge[data-status="doing"] {
    border-color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-flow-agent-card[data-status="blocked"],
  .dnb-panel[data-dnb-skin] .dnb-flow-return-badge[data-status="blocked"] {
    border-color: var(--dnb-coral);
    background: var(--dnb-coral-soft);
    color: var(--dnb-coral);
  }
  .dnb-panel[data-dnb-skin] .dnb-text-filter-btn {
    border-radius: var(--dnb-radius-pill, 999px);
    background: var(--dnb-fill);
    border: 1px solid var(--dnb-border);
    color: var(--dnb-text-2);
    transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  }
  .dnb-panel[data-dnb-skin] .dnb-text-filter-btn:hover {
    border-color: var(--dnb-border-strong);
    color: var(--dnb-text);
  }
  .dnb-panel[data-dnb-skin] .dnb-text-filter-btn[data-active="1"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
    font-weight: 600;
  }

  /* Chief Overview: Plan A Editorial Calm Layout, Ghost Actions & Thread Stream */
  .dnb-panel[data-dnb-skin] .dnb-ghost-btn {
    height: 24px;
    padding: 0 8px;
    border-radius: 7px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--dnb-text-2);
    font: inherit;
    font-size: 11.5px;
    font-weight: 450;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
    white-space: nowrap;
    transition: background 0.14s ease, color 0.14s ease;
  }
  .dnb-panel[data-dnb-skin] .dnb-ghost-btn:hover:not(:disabled) {
    background: var(--dnb-fill);
    color: var(--dnb-text);
  }
  .dnb-panel[data-dnb-skin] .dnb-ghost-btn:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .dnb-panel[data-dnb-skin] .dnb-ghost-btn[data-active="1"] {
    background: var(--dnb-fill);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-goal {
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--dnb-surface-sub);
    border: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-goal-kicker {
    font-size: 11px;
    color: var(--dnb-text-3);
    margin-bottom: 3px;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-goal-text {
    font-size: 13.5px;
    font-weight: 550;
    line-height: 1.55;
    color: var(--dnb-text);
    word-break: break-word;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-alert {
    padding: 9px 12px;
    border-radius: 10px;
    background: var(--dnb-coral-soft);
    border-left: 2.5px solid var(--dnb-coral);
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-alert-row {
    display: flex;
    align-items: baseline;
    gap: 12px;
    font-size: 12px;
    line-height: 1.55;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-alert-key {
    width: 64px;
    flex-shrink: 0;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--dnb-coral);
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-alert-row[data-tone="amber"] .dnb-editorial-alert-key {
    color: var(--dnb-amber);
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-alert-val {
    flex: 1;
    min-width: 0;
    color: var(--dnb-text);
    word-break: break-word;
  }
  .dnb-panel[data-dnb-skin] .dnb-six-brief {
    display: flex;
    flex-direction: column;
    gap: 0;
    margin-top: 0;
    border-top: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-six-row {
    display: flex;
    align-items: baseline;
    gap: 12px;
    padding: 8px 6px;
    background: transparent;
    border: none;
    border-bottom: 1px solid var(--dnb-border);
    border-radius: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-six-row:last-child {
    border-bottom: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-six-tag {
    width: 64px;
    flex-shrink: 0;
    padding: 0;
    background: transparent;
    color: var(--dnb-text-3);
    font-size: 11.5px;
    font-weight: 450;
    line-height: 1.55;
  }
  .dnb-panel[data-dnb-skin] .dnb-six-body {
    flex: 1;
    min-width: 0;
    font-size: 12.5px;
    line-height: 1.65;
    color: var(--dnb-text-2);
    word-break: break-word;
  }
  .dnb-panel[data-dnb-skin] .dnb-six-row[data-role="advice"] {
    background: var(--dnb-accent-soft);
    border: 1px solid var(--dnb-border-strong);
    border-left: 3px solid var(--dnb-accent);
    border-radius: 9px;
    padding: 9px 11px;
    margin-top: 6px;
  }
  .dnb-panel[data-dnb-skin] .dnb-six-row[data-role="advice"] .dnb-six-tag {
    width: 56px;
    color: var(--dnb-accent);
    font-weight: 550;
  }
  .dnb-panel[data-dnb-skin] .dnb-six-row[data-role="advice"] .dnb-six-body {
    color: var(--dnb-text);
    font-weight: 480;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 9px;
    border-top: 1px solid var(--dnb-border);
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-quiet-btn {
    border: none;
    background: transparent;
    padding: 0;
    font: inherit;
    font-size: 11.5px;
    color: var(--dnb-text-3);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    cursor: pointer;
    transition: color 0.14s ease;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-quiet-btn:hover {
    color: var(--dnb-text-2);
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-quiet-check {
    color: var(--dnb-sage);
    font-weight: 600;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-quiet-more {
    text-decoration: underline;
    text-underline-offset: 2px;
    opacity: 0.85;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-alert-badge {
    font-size: 11.5px;
    color: var(--dnb-coral);
    font-weight: 500;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-meta {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-meta > * + *::before {
    content: "·";
    margin-right: 7px;
    opacity: 0.65;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-meta-btn {
    border: none;
    background: transparent;
    padding: 0;
    font: inherit;
    color: var(--dnb-text-3);
    cursor: pointer;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-meta-btn:hover {
    color: var(--dnb-accent);
    text-decoration: underline;
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-quiet-orig {
    padding: 9px 12px;
    border-radius: 10px;
    background: var(--dnb-fill);
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 11.5px;
    line-height: 1.55;
    color: var(--dnb-text-2);
  }
  .dnb-panel[data-dnb-skin] .dnb-editorial-quiet-orig-key {
    color: var(--dnb-text-3);
  }

  /* Unboxed Key-Value Prose Rows (Replaces Colored Inline Pills in Structured Text) */
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-row {
    display: flex;
    align-items: baseline;
    gap: 11px;
    padding: 5px 0;
    border-bottom: 1px solid var(--dnb-border);
    font-size: 12.2px;
    line-height: 1.58;
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-row:last-child {
    border-bottom: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-key {
    width: 78px;
    flex-shrink: 0;
    font-size: 11.5px;
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-val {
    flex: 1;
    min-width: 0;
    color: var(--dnb-text-2);
    word-break: break-word;
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-row[data-tone="accent"] .dnb-prose-kv-key {
    color: var(--dnb-accent);
    font-weight: 500;
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-row[data-tone="accent"] .dnb-prose-kv-val {
    color: var(--dnb-text);
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-row[data-tone="coral"] .dnb-prose-kv-key {
    color: var(--dnb-coral);
    font-weight: 550;
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-row[data-tone="coral"] .dnb-prose-kv-val {
    color: var(--dnb-text);
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-row[data-tone="amber"] .dnb-prose-kv-key {
    color: var(--dnb-amber);
    font-weight: 500;
  }
  .dnb-panel[data-dnb-skin] .dnb-prose-kv-row[data-tone="sage"] .dnb-prose-kv-key {
    color: var(--dnb-sage);
    font-weight: 500;
  }
  .dnb-panel[data-dnb-skin] .dnb-struct-head.is-compact {
    font-size: 11.8px;
    padding: 2px 6px;
    margin: 6px 0 4px;
  }

  /* Bounded Q&A & Log Section + L2 Turn Cards + L1 Reply Cards */
  .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-qa-section {
    margin-top: 10px;
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-qa-section > .dnb-acc-head {
    padding: 9px 13px;
    min-height: 36px;
  }
  .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-qa-section > .dnb-acc-body {
    padding: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-filter-quiet .dnb-text-filter-btn {
    border: 1px solid transparent;
    background: transparent;
    padding: 2px 7px;
    border-radius: 7px;
    font-size: 11.5px;
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-filter-quiet .dnb-text-filter-btn:hover {
    background: var(--dnb-fill);
    color: var(--dnb-text);
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-filter-quiet .dnb-text-filter-btn[data-active="1"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-border-strong);
    color: var(--dnb-accent);
    font-weight: 600;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-filter-sep {
    color: var(--dnb-border-strong);
    font-size: 11px;
    margin: 0 2px;
    user-select: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-stream {
    gap: 10px;
    padding: 10px 12px 12px;
    border-top: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-turn-box,
  .dnb-panel[data-dnb-skin] .dnb-qa-turn-box[data-turn-kind="system"] {
    border: 1px solid var(--dnb-border-strong);
    background: var(--dnb-surface-sub);
    box-shadow: none;
    border-radius: 11px;
    overflow: hidden;
    padding: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-turn-box:last-child {
    border-bottom: 1px solid var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-question,
  .dnb-panel[data-dnb-skin] .dnb-qa-turn-box[data-turn-kind="system"] .dnb-turn-question {
    background: var(--dnb-head-tint);
    border-bottom: 1px solid var(--dnb-border);
    padding: 8px 11px;
    border-radius: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-turn-box[data-collapsed="1"] .dnb-turn-question,
  .dnb-panel[data-dnb-skin] .dnb-turn-question[data-collapsed="1"],
  .dnb-panel[data-dnb-skin] .dnb-turn-question:last-child {
    border-bottom: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-question:hover,
  .dnb-panel[data-dnb-skin] .dnb-qa-turn-box[data-turn-kind="system"] .dnb-turn-question:hover {
    background: var(--dnb-card-hover);
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-q-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-q-main {
    display: flex;
    align-items: baseline;
    gap: 8px;
    min-width: 0;
    flex: 1;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-who {
    font-size: 11.5px;
    font-weight: 550;
    color: var(--dnb-accent);
    flex-shrink: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-who[data-role="system"] {
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-q-text {
    font-size: 12.8px;
    font-weight: 500;
    line-height: 1.5;
    color: var(--dnb-text);
    white-space: pre-wrap;
    word-break: break-word;
    min-width: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-q-text[data-clamped="1"] {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-img-pill {
    font-size: 11px;
    color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
    padding: 0 6px;
    border-radius: 99px;
    flex-shrink: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-q-meta {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
    font-size: 11px;
    color: var(--dnb-text-3);
    padding-top: 2px;
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-replies {
    margin-left: 0;
    padding: 8px 10px 10px;
    border-left: none;
    gap: 6px;
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-reply-item,
  .dnb-panel[data-dnb-skin] .dnb-turn-reply-item[data-role="receipt"],
  .dnb-panel[data-dnb-skin] .dnb-qa-card[data-role="chief"],
  .dnb-panel[data-dnb-skin] .dnb-receipt-card {
    border: 1px solid var(--dnb-border);
    background: var(--dnb-card);
    border-radius: 9px;
    padding: 6px 10px;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .dnb-panel[data-dnb-skin] .dnb-turn-reply-item:hover,
  .dnb-panel[data-dnb-skin] .dnb-turn-reply-item[data-role="receipt"]:hover {
    background: var(--dnb-card-hover);
    border-color: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-summary-btn {
    width: 100%;
    border: none;
    background: transparent;
    padding: 2px 0;
    font: inherit;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    text-align: left;
    cursor: pointer;
    color: var(--dnb-text-2);
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-summary-left {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    flex: 1;
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-chevron {
    font-size: 11px;
    color: var(--dnb-text-3);
    flex-shrink: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-summary-text {
    font-size: 12.5px;
    color: var(--dnb-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-summary-right {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
    font-size: 11.5px;
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-action-txt {
    font-size: 11.5px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-action-txt[data-tone="accent"] {
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-action-txt[data-tone="muted"] {
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-time {
    font-size: 11.5px;
    color: var(--dnb-text-2);
    font-variant-numeric: tabular-nums;
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-short-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 11px;
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-detail {
    margin-top: 6px;
    padding: 7px 0 2px 14px;
    border-top: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-reply-detail-meta {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 6px;
    font-size: 11px;
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-receipt-badge {
    color: var(--dnb-sage);
    background: var(--dnb-sage-soft);
  }
  .dnb-panel[data-dnb-skin] .dnb-qa-badge[data-role="chief"] {
    color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
  }
  .dnb-panel[data-dnb-skin] .dnb-sug-card,
  .dnb-panel[data-dnb-skin] .dnb-disclaimer-box {
    border-radius: var(--dnb-radius-card, 13px);
    background: var(--dnb-amber-soft);
    border-color: var(--dnb-amber);
  }
  .dnb-panel[data-dnb-skin] .dnb-goal-approval-card {
    border-radius: var(--dnb-radius-card, 13px);
    background: var(--dnb-sage-soft);
    border-color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-sec-bar {
    background: var(--dnb-skin-bg);
    border-top: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-sec-shell {
    border-radius: var(--dnb-radius-pill, 999px);
    background: var(--dnb-card);
    border-color: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-sec-shell:focus-within {
    border-color: var(--dnb-accent);
    box-shadow: 0 0 0 2px var(--dnb-accent-soft);
  }
  .dnb-panel[data-dnb-skin] .dnb-sec-chip {
    border-radius: var(--dnb-radius-pill, 999px);
  }
  .dnb-panel[data-dnb-skin] .dnb-sec-chip[data-active="1"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-tac-chip[data-tone="amber"] {
    background: var(--dnb-amber-soft);
    border-color: var(--dnb-amber);
    color: var(--dnb-amber);
  }
  .dnb-panel[data-dnb-skin] .dnb-tac-chip[data-tone="accent"] {
    background: var(--dnb-accent-soft);
    border-color: var(--dnb-accent);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-tac-chip[data-tone="red"],
  .dnb-panel[data-dnb-skin] .dnb-stop-btn {
    background: var(--dnb-coral-soft);
    border-color: var(--dnb-coral);
    color: var(--dnb-coral);
    box-shadow: none;
  }

  /* Collab 2.0 (Peers Arena) Skin Harmonization */
  .dnb-panel[data-dnb-skin] .dnb-liquid-canvas {
    border-radius: var(--dnb-radius-panel, 20px);
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
    box-shadow: var(--dnb-skin-shadow);
  }
  .dnb-panel[data-dnb-skin] .dnb-liquid-membrane {
    border-radius: var(--dnb-radius-card, 16px);
    background: var(--dnb-surface-sub);
    border: 1px solid var(--dnb-border);
    box-shadow: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-liquid-hub,
  .dnb-panel[data-dnb-skin] .dnb-liquid-lead-orb,
  .dnb-panel[data-dnb-skin] .dnb-liquid-sat-pill,
  .dnb-panel[data-dnb-skin] .dnb-liquid-ally-pill {
    background: var(--dnb-elevated);
    border-color: var(--dnb-border-strong);
    box-shadow: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-liquid-hub-star {
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-liquid-run-badge {
    background: var(--dnb-sage-soft);
    border-color: var(--dnb-sage);
    color: var(--dnb-sage);
  }
  .dnb-panel[data-dnb-skin] .dnb-stream-box,
  .dnb-panel[data-dnb-skin] .dnb-mail-thread {
    border-radius: var(--dnb-radius-card, 13px);
    border: 1px solid var(--dnb-border-strong);
    background: var(--dnb-card);
    box-shadow: var(--dnb-skin-shadow);
    overflow: hidden;
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-threads {
    gap: 8px;
    padding: 0;
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-thread[data-single="1"] {
    border: none;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
  }
  .dnb-panel[data-dnb-skin] .dnb-stream-head,
  .dnb-panel[data-dnb-skin] .dnb-mail-thread-head {
    background: var(--dnb-head-tint);
    border-bottom: 1px solid var(--dnb-border);
    padding: 6px 12px;
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-thread[data-open="1"] > .dnb-mail-thread-head {
    background: var(--dnb-head-tint);
    border-bottom-color: var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-stream-tab {
    border-color: var(--dnb-border);
    color: var(--dnb-text-2);
  }
  .dnb-panel[data-dnb-skin] .dnb-stream-tab[data-active="1"] {
    border-color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
    color: var(--dnb-accent);
    font-weight: 600;
  }
  .dnb-panel[data-dnb-skin] .dnb-chain-row {
    border-radius: calc(var(--dnb-radius-card, 13px) - 2px);
    border: 1px solid var(--dnb-border-strong);
    background: var(--dnb-surface-sub);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-channel-pill[data-kind="broadcast"],
  .dnb-panel[data-dnb-skin] .dnb-mail-channel-pill[data-kind="cross"],
  .dnb-panel[data-dnb-skin] .dnb-mail-channel-pill[data-kind="internal"] {
    color: var(--dnb-text-2);
    background: var(--dnb-fill);
    border-color: var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-feed {
    padding: 10px 12px 12px;
    gap: 7px;
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-msg {
    border-radius: 10px;
    border: 1px solid var(--dnb-border);
    border-left-width: 1px;
    border-left-color: var(--dnb-border);
    background: var(--dnb-surface-sub);
    padding: 0;
    overflow: hidden;
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-msg:hover {
    border-color: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-msg[data-expanded="1"] {
    background: var(--dnb-card);
    border-color: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-dot {
    background: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-dot[data-role="chief"] { background: var(--dnb-accent); }
  .dnb-panel[data-dnb-skin] .dnb-mail-dot[data-role="lead"] { background: var(--dnb-sage); }
  .dnb-panel[data-dnb-skin] .dnb-mail-dot[data-role="harness"] { background: var(--dnb-amber); }
  .dnb-panel[data-dnb-skin] .dnb-mail-dot[data-role="subagent"] { background: var(--dnb-accent); opacity: 0.72; }
  .dnb-panel[data-dnb-skin] .dnb-mail-mode {
    border: none;
    background: transparent;
    padding: 0;
    font-size: 11px;
    font-weight: 500;
    color: var(--dnb-text-3);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-mode[data-mode="steer"] {
    color: var(--dnb-amber);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-mode[data-mode="followup"] {
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-detail {
    border-top-color: var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-detail-foot {
    border-top-color: var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-foot-btn {
    border: none;
    background: transparent;
    padding: 0;
    font: inherit;
    font-size: 11px;
    color: var(--dnb-text-3);
    cursor: pointer;
  }
  .dnb-panel[data-dnb-skin] .dnb-mail-foot-btn:hover {
    color: var(--dnb-text);
  }

  /* Archives & Cognitive Desktop Skin Harmonization */
  .dnb-panel[data-dnb-skin] .dnb-desktop-zone {
    border-radius: var(--dnb-radius-card, 12px);
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
    border-left: 3px solid var(--dnb-amber);
    box-shadow: var(--dnb-skin-shadow);
  }
  .dnb-panel[data-dnb-skin] .dnb-vault-banner {
    border-radius: var(--dnb-radius-card, 12px);
    background: var(--dnb-surface-sub);
    border: 1px solid var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-drawer-box,
  .dnb-panel[data-dnb-skin] .dnb-strip-bar {
    border-radius: var(--dnb-radius-card, 12px);
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-cabinet-drawer[data-open="1"] .dnb-drawer-box {
    border-color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-drawer-front {
    background: var(--dnb-head-tint);
  }
  .dnb-panel[data-dnb-skin] .dnb-drawer-well {
    background: var(--dnb-surface-sub);
    border-top: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-dossier-card {
    border-radius: calc(var(--dnb-radius-card, 12px) - 1px);
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-dossier-card[data-open="1"] {
    border-color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-dossier-card[data-out="1"] {
    border-color: var(--dnb-amber);
  }
  .dnb-panel[data-dnb-skin] .dnb-mem-point {
    border-radius: calc(var(--dnb-radius-card, 12px) - 3px);
    background: var(--dnb-surface-sub);
    border: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-mem-point:hover,
  .dnb-panel[data-dnb-skin] .dnb-mem-point[data-open="1"] {
    border-color: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-mem-point[data-open="1"] .dnb-mem-point-idx {
    background: var(--dnb-accent-soft);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-mini-btn {
    border-color: var(--dnb-border-strong);
  }
  .dnb-panel[data-dnb-skin] .dnb-mini-btn[data-tone="accent"] {
    border-color: var(--dnb-accent);
    background: var(--dnb-accent-soft);
    color: var(--dnb-accent);
  }
  .dnb-panel[data-dnb-skin] .dnb-mini-btn[data-tone="amber"] {
    border-color: var(--dnb-amber);
    background: var(--dnb-amber-soft);
    color: var(--dnb-amber);
  }
  .dnb-panel[data-dnb-skin] .dnb-desk-tray {
    border-radius: var(--dnb-radius-card, 12px);
    background: var(--dnb-amber-soft);
    border-color: var(--dnb-amber);
  }

  /* Boundaries, Settings & Private Brain Clear Boundaries */
  .dnb-panel[data-dnb-skin] .dnb-group {
    border-radius: var(--dnb-radius-card, 14px);
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
    box-shadow: var(--dnb-skin-shadow);
  }
  .dnb-panel[data-dnb-skin] .dnb-settings-bar {
    padding-bottom: 8px;
    border-bottom: 1px solid var(--dnb-border);
  }
  .dnb-panel[data-dnb-skin] .dnb-bound-sec-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
    padding: 6px 2px 7px;
    margin-bottom: 8px;
    border-bottom: 1px solid var(--dnb-border);
    color: var(--dnb-text-2);
    font-weight: 600;
  }
  .dnb-panel[data-dnb-skin] .dnb-wall-item {
    border-radius: calc(var(--dnb-radius-card, 12px) - 1px);
    background: var(--dnb-card);
    border: 1px solid var(--dnb-border-strong);
    box-shadow: var(--dnb-skin-shadow);
  }
  .dnb-panel[data-dnb-skin] .dnb-wall-item:hover {
    border-color: var(--dnb-accent);
    background: var(--dnb-card-hover);
  }
  /* Light Theme Compatibility Overrides for Route B/C & Harmonized Surfaces */
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-bento-hero { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-bento-ring-tile { background: var(--dnb-surface-sub); border-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-canvas { background-color: var(--dnb-canvas-bg, var(--dnb-surface-sub)); background-image: var(--dnb-canvas-bg-image, none); background-size: var(--dnb-canvas-bg-size, auto); border-color: var(--dnb-canvas-border, var(--dnb-border-strong)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-node[data-status="todo"] .dnb-beam-node-rect { fill: var(--dnb-card); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-node[data-status="done"] .dnb-beam-node-rect { fill: color-mix(in srgb, var(--dnb-sage) 11%, var(--dnb-card)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-node[data-status="doing"] .dnb-beam-node-rect { fill: color-mix(in srgb, var(--dnb-accent) 11%, var(--dnb-card)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-node[data-status="blocked"] .dnb-beam-node-rect { fill: color-mix(in srgb, var(--dnb-coral) 11%, var(--dnb-card)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-node[data-status="waiting"] .dnb-beam-node-rect { fill: color-mix(in srgb, var(--dnb-amber) 10%, var(--dnb-card)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-agent-node[data-status="todo"] .dnb-beam-agent-rect { fill: var(--dnb-card); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-agent-node[data-status="done"] .dnb-beam-agent-rect { fill: color-mix(in srgb, var(--dnb-sage) 10%, var(--dnb-card)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-agent-node[data-status="doing"] .dnb-beam-agent-rect { fill: color-mix(in srgb, var(--dnb-accent) 10%, var(--dnb-card)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-agent-node[data-status="blocked"] .dnb-beam-agent-rect { fill: color-mix(in srgb, var(--dnb-coral) 10%, var(--dnb-card)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-agent-node[data-status="waiting"] .dnb-beam-agent-rect { fill: color-mix(in srgb, var(--dnb-amber) 10%, var(--dnb-card)); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-drawer { background: var(--dnb-elevated); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-flow-stage { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-flow-stage[data-status="done"] { background: linear-gradient(90deg, var(--dnb-sage-soft) 0%, var(--dnb-card) 52%); border-color: var(--dnb-border); border-left-color: var(--dnb-sage); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-flow-stage[data-status="doing"] { background: linear-gradient(90deg, var(--dnb-accent-soft) 0%, var(--dnb-card) 58%); border-color: var(--dnb-border-strong); border-left-color: var(--dnb-accent); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-flow-stage[data-status="blocked"] { background: linear-gradient(90deg, var(--dnb-coral-soft) 0%, var(--dnb-card) 58%); border-color: var(--dnb-border); border-left-color: var(--dnb-coral); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-beam-idx[data-status="done"] { background: var(--dnb-sage); border-color: var(--dnb-sage); color: #ffffff; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-flow-step-num[data-status="done"] { background: var(--dnb-sage); border-color: var(--dnb-sage); color: #ffffff; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-text-filter-btn { background: var(--dnb-fill); border-color: var(--dnb-border); color: var(--dnb-text-2); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-text-filter-btn[data-active="1"] { background: var(--dnb-accent-soft); border-color: var(--dnb-accent); color: var(--dnb-accent); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mini-btn[data-tone="accent"] { background: var(--dnb-accent-soft); border-color: var(--dnb-accent); color: var(--dnb-accent); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mini-btn[data-tone="amber"] { background: var(--dnb-amber-soft); border-color: var(--dnb-amber); color: var(--dnb-amber); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-sec-bar { background: var(--dnb-skin-bg); border-top-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-liquid-canvas { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-liquid-membrane { background: var(--dnb-surface-sub); border-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-liquid-hub { background: var(--dnb-elevated); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-liquid-lead-orb { background: var(--dnb-elevated); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-liquid-sat-pill { background: var(--dnb-elevated); border-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-liquid-ally-pill { background: var(--dnb-elevated); border-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-stream-box { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-stream-head { background: var(--dnb-head-tint); border-bottom-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-stream-tab[data-active="1"] { background: var(--dnb-accent-soft); border-color: var(--dnb-accent); color: var(--dnb-accent); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-thread { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-thread[data-single="1"] { background: transparent; border: none; box-shadow: none; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-thread-head { background: var(--dnb-head-tint); border-bottom-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-thread[data-open="1"] > .dnb-mail-thread-head { background: var(--dnb-head-tint); border-bottom-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-channel-pill[data-kind="broadcast"] { background: var(--dnb-fill); border-color: var(--dnb-border); color: var(--dnb-text-2); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-channel-pill[data-kind="cross"] { background: var(--dnb-fill); border-color: var(--dnb-border); color: var(--dnb-text-2); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-channel-pill[data-kind="internal"] { background: var(--dnb-fill); border-color: var(--dnb-border); color: var(--dnb-text-2); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-msg { background: var(--dnb-surface-sub); border-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-msg:hover { background: var(--dnb-surface-sub); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-msg[data-expanded="1"] { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-mode { background: transparent; border: none; color: var(--dnb-text-3); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-mode[data-mode="steer"] { background: transparent; border: none; color: var(--dnb-amber); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-mode[data-mode="followup"] { background: transparent; border: none; color: var(--dnb-accent); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mail-body { color: var(--dnb-text-2); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-desktop-zone { background: var(--dnb-card); border-color: var(--dnb-border-strong); border-left-color: var(--dnb-amber); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-vault-banner { background: var(--dnb-surface-sub); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-drawer-box { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-drawer-front { background: var(--dnb-head-tint); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-drawer-well { background: var(--dnb-surface-sub); border-top-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-dossier-card { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-mem-point { background: var(--dnb-surface-sub); border-color: var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-group { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-wall-item { background: var(--dnb-card); border-color: var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-acc-card.dnb-qa-section { background: var(--dnb-card); border: 1px solid var(--dnb-border-strong); box-shadow: var(--dnb-skin-shadow); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-qa-turn-box { background: var(--dnb-surface-sub); border: 1px solid var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-qa-turn-box:last-child { border-bottom: 1px solid var(--dnb-border-strong); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-turn-question { background: var(--dnb-head-tint); border-bottom: 1px solid var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-qa-turn-box[data-collapsed="1"] .dnb-turn-question { border-bottom: none; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-turn-question[data-collapsed="1"] { border-bottom: none; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-turn-question:last-child { border-bottom: none; }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-turn-question:hover { background: var(--dnb-card-hover); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-turn-reply-item { background: var(--dnb-card); border: 1px solid var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-turn-reply-item[data-role="receipt"] { background: var(--dnb-card); border: 1px solid var(--dnb-border); }
  html[data-ds-theme-source="light"] .dnb-panel[data-dnb-skin] .dnb-qa-filter-quiet .dnb-text-filter-btn[data-active="1"] { background: var(--dnb-accent-soft); border-color: var(--dnb-border-strong); color: var(--dnb-accent); }

`
