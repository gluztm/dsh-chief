/**
 * src/client/v3/styles/core/prism-mission-bottom.js — Extracted from v3/styles/pages-core.js.
 */
export const CSS_CUI_CORE_PRISM_MISSION_BOTTOM = `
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
    border-radius: 5px;
    border: 1px solid var(--cui-border);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-drawer {
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    border-top: 2px solid var(--cui-magenta);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-canvas {
    border-radius: 6px;
    border: 1px solid var(--dnb-canvas-border, var(--cui-border-strong));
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
    fill: color-mix(in srgb, var(--cui-card) 94%, transparent);
    stroke: color-mix(in srgb, var(--cui-text) 16%, transparent);
    stroke-width: 1.2;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="todo"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-card) 94%, transparent);
    stroke: color-mix(in srgb, var(--cui-text) 16%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="done"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, #20A276 8%, var(--cui-card));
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
    fill: color-mix(in srgb, var(--cui-accent) 11%, var(--cui-card));
    stroke: color-mix(in srgb, var(--cui-accent) 72%, var(--cui-magenta));
    filter: drop-shadow(0 0 8px color-mix(in srgb, var(--cui-magenta) 24%, transparent));
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="blocked"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-red) 9%, var(--cui-card));
    stroke: color-mix(in srgb, var(--cui-red) 62%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-status="waiting"] .dnb-beam-node-rect {
    fill: color-mix(in srgb, var(--cui-amber) 8%, var(--cui-card));
    stroke: color-mix(in srgb, var(--cui-amber) 56%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node:hover .dnb-beam-node-rect {
    stroke-width: 1.8;
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-beam-node[data-selected="1"] .dnb-beam-node-rect {
    stroke-width: 1.8;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-canvas {
    border-radius: 6px;
    border: 1px solid var(--cui-border);
    box-shadow: inset 0 1.5px 0 color-mix(in srgb, var(--cui-prism-rim-accent, #4285F4) 36%, transparent);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-membrane {
    border-radius: 6px;
    border: 1px solid var(--cui-border);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-hub,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-lead-orb,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-sat-pill,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-liquid-ally-pill {
    border-radius: 6px;
    border: 1px solid var(--cui-border-strong);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-grid,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-ledger-grid {
    gap: 0;
    padding: 0;
    border: 1px solid var(--cui-border);
    border-radius: 6px;
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-ledger-chip {
    border-radius: 0 !important;
    border: none;
    border-right: 1px solid var(--cui-border);
    border-bottom: 1px solid var(--cui-border);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card[data-active="1"] {
    background: var(--cui-card-hover);
    box-shadow: inset 0 2px 0 var(--cui-prism-card-accent, #4285F4), inset 0 0 0 1px color-mix(in srgb, var(--cui-prism-rim-accent, #4285F4) 55%, transparent);
  }
  html[data-ds-theme-source="light"] .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-preset-card[data-active="1"] {
    background: var(--cui-card-hover);
    box-shadow: inset 0 2px 0 var(--cui-prism-card-accent, #2563EB), inset 0 0 0 1px color-mix(in srgb, var(--cui-prism-rim-accent, #2563EB) 55%, transparent);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-budget-fill {
    background: var(--cui-prism-grad);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-safety-banner,
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .dnb-bound-quickbar {
    border-radius: 6px;
    border: 1px solid var(--cui-border);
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
