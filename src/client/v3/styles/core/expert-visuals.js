import { CSS_MODEL_PRICES } from '../../../simple/styles/telemetry.js'
/**
 * src/client/v3/styles/core/expert-visuals.js — 专家模式轻量化与高可视化样式（零强制覆盖）
 * 全部基于语义主题变量，兼容 class / slate / linen / glass / prism 五套主题与亮暗双模。
 */
export const CSS_CUI_EXPERT_VISUALS = CSS_MODEL_PRICES + `
  /* ==========================================================================
   * Expert Live Pulse Hero (Spotlight Header + Frameless Status Strip + Watch)
   * ========================================================================== */
  .cui-exp-pulse {
    --watch-line: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 11%, transparent);
    --watch-tint: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 9%, transparent);
    --watch-ink: var(--cui-green, var(--dnb-sage, #49b88e));
    container-type: inline-size;
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 10px 11px 8px;
    min-width: 0;
    flex: none;
    border-radius: var(--cui-card-radius, 11px);
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 68%, transparent);
    border-top: 2px solid var(--watch-ink);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 84%, transparent);
    font-variant-numeric: tabular-nums;
  }
  .cui-exp-pulse[data-busy="1"] {
    --watch-ink: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-exp-pulse[data-blocked="1"] {
    --watch-ink: var(--cui-red, var(--dnb-coral, #f07178));
    border-color: color-mix(in srgb, var(--cui-red, var(--dnb-coral, #f07178)) 40%, var(--cui-border, var(--dnb-border)));
    border-top-color: var(--watch-ink);
  }

  /* Zone 1: High-contrast Hero Header */
  .cui-exp-pulse-head {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
    padding: 6px 8px;
    border-radius: 8px;
    border-left: 3px solid transparent;
    background: transparent;
  }
  .cui-exp-pulse-head[data-busy="1"] {
    border-left-color: color-mix(in srgb, var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent))) 68%, transparent);
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 6%, transparent);
  }
  .cui-exp-pulse-head[data-blocked="1"] {
    border-left-color: var(--cui-red, var(--dnb-coral, #f07178));
    background: color-mix(in srgb, var(--cui-red, var(--dnb-coral, #f07178)) 11%, transparent);
  }
  .cui-exp-pulse-ring-btn {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 1;
    min-width: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    border-radius: 7px;
    transition: opacity 140ms ease;
  }
  .cui-exp-pulse-ring-btn:hover {
    opacity: 0.92;
  }
  .cui-exp-ring-wrap {
    position: relative;
    width: 48px;
    height: 48px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
  }
  .cui-exp-ring-svg {
    width: 48px;
    height: 48px;
    transform: rotate(-90deg);
    display: block;
  }
  .cui-exp-ring-track {
    fill: none;
    stroke: color-mix(in srgb, var(--cui-border, var(--dnb-border)) 82%, transparent);
    stroke-width: 4;
  }
  .cui-exp-ring-seg {
    fill: none;
    stroke-width: 4;
    stroke-linecap: butt;
    transition: stroke-dasharray 260ms ease, stroke-dashoffset 260ms ease;
  }
  .cui-exp-ring-seg.is-done {
    stroke: var(--cui-green, var(--dnb-sage, #49b88e));
  }
  .cui-exp-ring-seg.is-doing {
    stroke: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent, #5b8cff)));
  }
  .cui-exp-ring-seg.is-blocked {
    stroke: var(--cui-red, var(--dnb-coral, #f07178));
  }
  .cui-exp-ring-seg.is-spinner {
    stroke: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent, #5b8cff)));
    stroke-linecap: round;
    transform-origin: 25px 25px;
    animation: cui-exp-spin 1.4s linear infinite;
  }
  .cui-exp-ring-center {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: 11px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--cui-text, var(--dnb-text));
    pointer-events: none;
  }
  .cui-exp-ring-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--cui-green, var(--dnb-sage, #49b88e));
  }
  .cui-exp-ring-dot[data-tone="active"] {
    background: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
    animation: cui-exp-beat 1.6s ease-in-out infinite;
  }
  .cui-exp-ring-dot[data-tone="danger"] {
    background: var(--cui-red, var(--dnb-coral, #f07178));
  }
  .cui-exp-pulse-copy {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .cui-exp-pulse-title-row {
    display: flex;
    align-items: baseline;
    gap: 7px;
    min-width: 0;
  }
  .cui-exp-pulse-state {
    font-size: 14px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--watch-ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-exp-pulse-state[data-blocked="1"] {
    color: var(--cui-red, var(--dnb-coral, #f07178));
  }
  .cui-exp-pulse-pct {
    font-size: 11.5px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: var(--cui-muted, var(--dnb-text-2));
    flex-shrink: 0;
  }
  .cui-exp-pulse-headline {
    font-size: 12px;
    line-height: 1.38;
    color: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 88%, var(--cui-muted, var(--dnb-text-2)));
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .cui-exp-mini-bar {
    display: flex;
    height: 3.5px;
    margin-top: 5px;
    border-radius: 999px;
    overflow: hidden;
    gap: 1.5px;
    background: color-mix(in srgb, var(--cui-border, var(--dnb-border)) 48%, transparent);
  }
  .cui-exp-mini-bar .is-done {
    background: var(--cui-green, var(--dnb-sage, #49b88e));
  }
  .cui-exp-mini-bar .is-doing {
    background: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-exp-mini-bar .is-blocked {
    background: var(--cui-red, var(--dnb-coral, #f07178));
  }
  .cui-exp-mini-bar .is-todo {
    background: color-mix(in srgb, var(--cui-muted, var(--dnb-text-3)) 28%, transparent);
  }

  /* Single primary CTA button in the Hero Header */
  .cui-exp-hero-cta {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex: none;
    min-height: 27px;
    padding: 0 9px;
    border-radius: 6px;
    border: 1px solid color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 38%, var(--cui-border, var(--dnb-border)));
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 13%, transparent);
    color: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
    font: inherit;
    font-size: 11.5px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
  }
  .cui-exp-hero-cta:hover {
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 22%, transparent);
    border-color: var(--cui-accent, var(--dnb-accent));
  }
  .cui-exp-hero-cta[data-tone="danger"] {
    border-color: color-mix(in srgb, var(--cui-red, var(--dnb-coral, #f07178)) 52%, transparent);
    background: color-mix(in srgb, var(--cui-red, var(--dnb-coral, #f07178)) 16%, transparent);
    color: var(--cui-red, var(--dnb-coral, #f07178));
  }
  .cui-exp-hero-cta[data-tone="danger"]:hover {
    background: color-mix(in srgb, var(--cui-red, var(--dnb-coral, #f07178)) 26%, transparent);
    border-color: var(--cui-red, var(--dnb-coral, #f07178));
  }
  .cui-exp-hero-cta[data-tone="neutral"] {
    border-color: color-mix(in srgb, var(--cui-border, var(--dnb-border)) 88%, transparent);
    background: color-mix(in srgb, var(--cui-well, var(--dnb-fill)) 72%, transparent);
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-exp-hero-cta[data-tone="neutral"]:hover {
    border-color: var(--cui-accent-border, var(--dnb-accent-border));
    color: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-exp-hero-arrow {
    font-size: 11px;
    opacity: 0.85;
  }

  /* Zone 2: Frameless 4-Role Status Light Strip */
  .cui-exp-pulse-topo {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 2px;
    min-width: 0;
    padding: 5px 0;
    border-top: 1px solid var(--watch-line);
    border-bottom: 1px solid var(--watch-line);
  }
  .cui-exp-topo-node {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-width: 0;
    min-height: 34px;
    max-height: 46px;
    padding: 3px 2px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    text-align: center;
    cursor: pointer;
    transition: background-color 140ms ease;
  }
  .cui-exp-topo-node + .cui-exp-topo-node::before {
    content: "";
    position: absolute;
    left: -1px;
    top: 50%;
    transform: translateY(-50%);
    width: 1px;
    height: 16px;
    background: var(--watch-line);
    pointer-events: none;
  }
  .cui-exp-topo-node:hover {
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 6%, transparent);
  }
  .cui-exp-topo-head {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    max-width: 100%;
    min-width: 0;
  }
  .cui-exp-topo-dot {
    width: 5.5px;
    height: 5.5px;
    border-radius: 50%;
    flex-shrink: 0;
    background: color-mix(in srgb, var(--cui-muted, var(--dnb-text-3)) 58%, transparent);
  }
  .cui-exp-topo-node[data-tone="ok"] .cui-exp-topo-dot {
    background: var(--cui-green, var(--dnb-sage, #49b88e));
  }
  .cui-exp-topo-node[data-tone="ready"] .cui-exp-topo-dot,
  .cui-exp-topo-node[data-tone="active"] .cui-exp-topo-dot {
    background: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-exp-topo-node[data-tone="active"] .cui-exp-topo-dot {
    animation: cui-exp-beat 1.5s ease-in-out infinite;
  }
  .cui-exp-topo-node[data-tone="amber"] .cui-exp-topo-dot {
    background: var(--cui-amber, var(--dnb-amber, #f59e0b));
  }
  .cui-exp-topo-node[data-tone="danger"] .cui-exp-topo-dot {
    background: var(--cui-red, var(--dnb-coral, #f07178));
  }
  .cui-exp-topo-label {
    font-size: 11px;
    font-weight: 600;
    line-height: 1.2;
    color: var(--cui-text, var(--dnb-text));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-exp-topo-sub {
    max-width: 100%;
    font-size: 11px;
    line-height: 1.15;
    color: var(--cui-muted, var(--dnb-text-2));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-variant-numeric: tabular-nums;
  }
  .cui-exp-topo-node[data-tone="active"] .cui-exp-topo-sub {
    color: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-exp-topo-node[data-tone="danger"] .cui-exp-topo-sub {
    color: var(--cui-red, var(--dnb-coral, #f07178));
    font-weight: 600;
  }
  .cui-exp-topo-node[data-tone="amber"] .cui-exp-topo-sub {
    color: var(--cui-amber, var(--dnb-amber, #f59e0b));
  }

  /* Zone 4: Unified Quiet Footer Telemetry Strip */
  .cui-exp-pulse-telemetry {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    padding-top: 6px;
    border-top: 1px solid var(--watch-line);
  }
  .cui-exp-tel-group {
    display: inline-flex;
    align-items: center;
    gap: 1px;
    padding: 1px 4px;
    border-radius: 6px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 62%, transparent);
    background: color-mix(in srgb, var(--cui-well, var(--dnb-fill)) 46%, transparent);
  }
  .cui-exp-tel-seg {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 22px;
    padding: 0 5px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 82%, var(--cui-muted, var(--dnb-text-2)));
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    cursor: pointer;
    transition: color 120ms ease, background-color 120ms ease;
  }
  .cui-exp-tel-seg:hover {
    color: var(--cui-text, var(--dnb-text));
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 6%, transparent);
  }
  .cui-exp-tel-seg[data-tone="green"] {
    color: var(--cui-green, var(--dnb-sage, #49b88e));
  }
  .cui-exp-tel-sep {
    color: var(--cui-muted, var(--dnb-text-3));
    font-size: 11px;
    line-height: 1;
    user-select: none;
  }
  .cui-exp-tel-caret {
    font-size: 10px;
    opacity: 0.65;
  }
  .cui-exp-tel-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-exp-tel-seg[data-tone="green"] .cui-exp-tel-dot {
    background: var(--cui-green, var(--dnb-sage, #49b88e));
  }
  .cui-exp-tel-seg[data-tone="accent"] .cui-exp-tel-dot,
  .cui-exp-tel-seg[data-tone="ready"] .cui-exp-tel-dot {
    background: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-exp-tel-seg[data-tone="amber"] .cui-exp-tel-dot {
    background: var(--cui-amber, var(--dnb-amber, #f59e0b));
  }
  .cui-exp-tel-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 22px;
    padding: 0 4px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-2));
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    white-space: nowrap;
    transition: color 120ms ease, background-color 120ms ease;
  }
  .cui-exp-tel-pill:hover {
    color: var(--cui-text, var(--dnb-text));
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 6%, transparent);
  }
  .cui-exp-tel-usage {
    margin-left: auto;
  }
  .cui-exp-tel-meter {
    display: inline-flex;
    width: 34px;
    height: 3.5px;
    border-radius: 999px;
    overflow: hidden;
    background: color-mix(in srgb, var(--cui-border, var(--dnb-border)) 72%, transparent);
  }
  .cui-exp-tel-meter > span {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }

  /* ==========================================================================
   * Compact Dual-Slot Model Strip (replaces tall 3-line rectangles)
   * ========================================================================== */
  .cui-home-model-grid[data-compact="1"] {
    gap: 6px;
  }
  .cui-home-model-grid[data-compact="1"] .cui-home-model-tile {
    flex-direction: row;
    align-items: center;
    gap: 7px;
    min-height: 34px;
    padding: 5px 10px;
  }
  .cui-home-model-grid[data-compact="1"] .cui-home-model-role {
    font-size: 11px;
    flex-shrink: 0;
  }
  .cui-home-model-grid[data-compact="1"] .cui-home-model-name {
    flex: 1;
    min-width: 0;
    font-size: 11.5px;
    text-align: left;
  }
  .cui-home-model-grid[data-compact="1"] .cui-home-model-badge {
    flex-shrink: 0;
    font-size: 10px;
    padding: 1px 6px;
  }

  /* ==========================================================================
   * Lighter, De-boxed Expert Home Surfaces (scoped strictly to expert home)
   * ========================================================================== */
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] {
    display: flex;
    flex-direction: column;
    gap: 9px;
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] > .cui-home-zone[data-dnb-section] {
    margin-top: 0;
    padding-top: 0;
    border-top: 0;
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] .dnb-acc-card {
    border-color: color-mix(in srgb, var(--cui-border, var(--dnb-border)) 64%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 78%, transparent);
    box-shadow: none;
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] .dnb-acc-card > .dnb-acc-head {
    background: transparent;
    border-bottom-color: color-mix(in srgb, var(--cui-border, var(--dnb-border)) 52%, transparent);
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] .dnb-editorial-foot {
    opacity: 0.86;
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] .dnb-qa-turn-box {
    margin: 0;
    padding: 8px 12px;
    border: 0;
    border-bottom: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 56%, transparent);
    border-radius: 0;
    background: transparent;
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] .dnb-qa-turn-box:last-child {
    border-bottom: 0;
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] .dnb-turn-reply-item {
    border: 0;
    background: color-mix(in srgb, var(--cui-well, var(--dnb-fill)) 46%, transparent);
    border-radius: 8px;
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] .dnb-turn-reply-item:hover {
    background: color-mix(in srgb, var(--cui-well, var(--dnb-fill)) 78%, transparent);
  }
  .dnb-panel.cui-v3-host [data-cui-expert-home="1"] .dnb-sec-targets {
    opacity: 0.92;
  }

  /* ==========================================================================
   * 5-Theme Refinements (linen / glass / prism / slate / class)
   * ========================================================================== */
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-exp-pulse {
    border: 0;
    border-top: 1px solid var(--cui-border);
    border-bottom: 1px solid var(--cui-border);
    border-radius: 0;
    background: transparent;
    padding-left: 2px;
    padding-right: 2px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-exp-pulse[data-blocked="1"] {
    border-top-color: var(--cui-red, var(--dnb-coral, #f07178));
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-exp-pulse-state {
    font-family: var(--cui-font-title);
    font-size: 14.5px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="linen"] .cui-home-model-grid[data-compact="1"] .cui-home-model-tile {
    border-radius: 10px;
    background: color-mix(in srgb, var(--cui-card) 58%, transparent);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-exp-pulse {
    border-radius: 14px;
    background: var(--cui-mica-card, var(--cui-card));
    border-color: var(--cui-mica-rim-soft, var(--cui-border));
    box-shadow: var(--cui-mica-edge, none);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-exp-pulse[data-blocked="1"] {
    border-color: color-mix(in srgb, var(--cui-red, var(--dnb-coral, #f07178)) 42%, var(--cui-mica-rim-soft, var(--cui-border)));
  }
  .dnb-panel.cui-v3-host[data-cui-theme="glass"] .cui-home-model-grid[data-compact="1"] .cui-home-model-tile {
    border-radius: 10px;
    background: color-mix(in srgb, var(--cui-well) 68%, transparent);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-exp-pulse {
    position: relative;
    border-radius: 6px;
    background: var(--cui-card);
    border-color: color-mix(in srgb, var(--cui-prism-card-accent, var(--cui-accent)) 28%, var(--cui-border));
    overflow: hidden;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-exp-pulse::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1.5px;
    background: var(--cui-prism-grad, var(--cui-accent));
    opacity: 0.85;
    pointer-events: none;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-exp-pulse[data-blocked="1"]::before {
    background: var(--cui-red, var(--dnb-coral, #f07178));
    opacity: 1;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="prism"] .cui-home-model-grid[data-compact="1"] .cui-home-model-tile {
    border-radius: 5px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .cui-exp-pulse {
    border-radius: 7px;
    border-left: 2px solid var(--watch-ink);
    background: color-mix(in srgb, var(--cui-card) 92%, transparent);
  }
  .dnb-panel.cui-v3-host[data-cui-theme="slate"] .cui-home-model-grid[data-compact="1"] .cui-home-model-tile {
    border-radius: 6px;
  }
  .dnb-panel.cui-v3-host[data-cui-theme="class"] .cui-exp-pulse {
    border-radius: 10px;
  }

  @keyframes cui-exp-spin {
    to { transform: rotate(360deg); }
  }
  @keyframes cui-exp-beat {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.22); opacity: 0.7; }
  }
  @media (prefers-reduced-motion: reduce) {
    .cui-exp-ring-seg.is-spinner,
    .cui-exp-ring-dot[data-tone="active"],
    .cui-exp-topo-node[data-tone="active"] .cui-exp-topo-dot,
    .cui-watch-live-dot {
      animation: none;
    }
  }

  /* Zone 3: De-boxed ExpertWatch Monitor */
  .cui-watch {
    color: var(--cui-text);
    min-width: 0;
    font-size: 12px;
    line-height: 1.45;
  }
  .cui-watch button {
    min-width: 0;
    padding: 3px 4px;
    font: inherit;
    cursor: pointer;
    color: var(--cui-muted);
    border: 0;
    background: transparent;
    overflow-wrap: anywhere;
    border-radius: 5px;
  }
  .cui-watch .cui-watch-live {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 100%;
    padding: 4px 2px 6px;
    margin-bottom: 2px;
    border-radius: 4px;
    border-bottom: 1px dashed var(--watch-line);
    background: transparent;
    color: var(--cui-text);
    font-size: 11px;
    text-align: left;
  }
  .cui-watch-live-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex: none;
    background: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
    animation: cui-exp-beat 1.4s ease-in-out infinite;
  }
  .cui-watch-live-tool {
    margin-right: auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--cui-font-mono, monospace);
    color: color-mix(in srgb, var(--cui-text) 86%, var(--cui-muted));
  }
  .cui-watch-live-count {
    flex: none;
    color: var(--cui-muted);
    font-family: var(--cui-font-mono, monospace);
  }
  .cui-watch-live-go {
    flex: none;
    color: var(--cui-accent-hi, var(--cui-accent));
    opacity: 0.78;
    white-space: nowrap;
  }
  .cui-watch time {
    flex: none;
    font: 11px var(--cui-font-mono, monospace);
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-watch-tabs {
    display: flex;
    align-items: center;
    gap: 14px;
    border-bottom: 1px solid var(--watch-line);
  }
  .cui-watch[data-open="0"] .cui-watch-tabs {
    border-bottom-color: transparent;
  }
  .cui-watch-tabs .cui-watch-tabs-jump {
    margin-left: auto;
    font-size: 11.5px;
    color: var(--cui-muted);
    transition: color 140ms ease;
  }
  .cui-watch-tabs .cui-watch-tabs-jump:hover {
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-watch-tabs button {
    min-height: 30px;
    padding: 0 2px;
    border-radius: 0;
    font-size: 12px;
    white-space: nowrap;
    color: var(--cui-muted);
  }
  .cui-watch-tabs button span {
    font-size: 11px;
    margin-left: 3px;
    opacity: 0.72;
    font-variant-numeric: tabular-nums;
  }
  .cui-watch-tabs button[aria-pressed="true"] {
    box-shadow: inset 0 -2px 0 var(--cui-accent-hi, var(--cui-accent));
    color: var(--cui-text);
    font-weight: 600;
  }
  .cui-watch-tabs button[aria-pressed="true"] span {
    opacity: 1;
    color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-watch-filter {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
    margin: 7px 0 3px;
  }
  .cui-watch [data-state] { --mark: var(--cui-muted); }
  .cui-watch :is([data-state="blocked"], [data-state="failed"]) { --mark: var(--cui-red, var(--dnb-coral, #f07178)); }
  .cui-watch :is([data-state="doing"], [data-state="running"]) { --mark: var(--cui-accent-hi, var(--cui-accent)); }
  .cui-watch [data-state="done"] { --mark: var(--cui-green, var(--dnb-sage, #49b88e)); }
  .cui-watch-filter button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    min-height: 22px;
    padding: 1px 8px;
    border-radius: 999px;
    border: 1px solid transparent;
    background: transparent;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    color: var(--cui-muted);
    white-space: nowrap;
  }
  .cui-watch-filter button[data-state="blocked"] {
    color: var(--cui-red, var(--dnb-coral, #f07178));
    background: color-mix(in srgb, var(--cui-red, var(--dnb-coral, #f07178)) 10%, transparent);
  }
  .cui-watch-filter button[data-state="doing"] {
    color: var(--cui-accent-hi, var(--cui-accent));
    background: color-mix(in srgb, var(--cui-accent) 9%, transparent);
  }
  .cui-watch-filter button[aria-pressed="true"] {
    color: var(--cui-text);
    background: color-mix(in srgb, var(--mark) 14%, transparent);
    border-color: color-mix(in srgb, var(--mark) 58%, transparent);
    font-weight: 600;
  }
  .cui-watch-filter button[data-state="all"][aria-pressed="true"] {
    background: color-mix(in srgb, var(--cui-text) 9%, transparent);
    border-color: color-mix(in srgb, var(--cui-text) 26%, transparent);
  }
  .cui-watch-filter-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--mark);
    flex: none;
  }
  .cui-watch-body {
    max-height: min(26vh, 222px);
    overflow: auto;
    scrollbar-width: thin;
    overflow-wrap: anywhere;
    margin-top: 3px;
  }
  .cui-watch-task {
    margin: 2px 0;
    border-radius: 5px;
    border-left: 2.5px solid transparent;
  }
  .cui-watch-task[data-state="blocked"] {
    border-left-color: var(--cui-red, var(--dnb-coral, #f07178));
    background: color-mix(in srgb, var(--cui-red, var(--dnb-coral, #f07178)) 7%, transparent);
  }
  .cui-watch-task[data-state="doing"] {
    border-left-color: var(--cui-accent-hi, var(--cui-accent));
  }
  .cui-watch-task[data-state="done"] {
    opacity: 0.58;
    transition: opacity 140ms ease;
  }
  .cui-watch-task[data-state="done"]:is(:hover, [open]) {
    opacity: 1;
  }
  .cui-watch-task summary, .cui-watch-line, .cui-watch-meter {
    display: grid;
    align-items: center;
    grid-template-columns: auto minmax(0, 1fr) auto;
    gap: 7px;
    padding: 5px 6px;
    min-height: 29px;
    box-sizing: border-box;
  }
  .cui-watch-line + .cui-watch-line,
  .cui-watch-meter + .cui-watch-meter {
    border-top: 1px solid var(--watch-line);
  }
  .cui-watch-task summary {
    cursor: pointer;
    list-style: none;
    border-radius: 5px;
  }
  .cui-watch-task summary span {
    font-size: 11px;
    font-weight: 600;
    color: var(--mark);
  }
  .cui-watch-task summary strong {
    font-size: 12px;
    font-weight: 500;
    color: var(--cui-text);
  }
  .cui-watch-task[data-state="blocked"] summary strong {
    font-weight: 600;
  }
  .cui-watch-task:not([open]) summary strong {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-watch-task summary small {
    max-width: 64px;
    color: var(--cui-muted);
    font-size: 11px;
    opacity: 0.55;
    transition: opacity 120ms ease;
  }
  .cui-watch-task summary:hover small,
  .cui-watch-task[open] summary small {
    opacity: 0.92;
  }
  .cui-watch-task summary small::after { content: ' ›'; }
  .cui-watch-task[open] summary small::after { content: ' ⌄'; }
  .cui-watch-proof {
    padding: 5px 8px 6px;
    margin: 2px 6px 5px;
    background: var(--cui-well);
    border-left: 2px solid var(--mark);
    border-radius: 0 4px 4px 0;
    white-space: pre-wrap;
    font-size: 11.5px;
  }
  .cui-watch-line { grid-template-columns: minmax(0, 1fr) auto; }
  .cui-watch-line small { color: var(--mark); font: 11px var(--cui-font-mono, monospace); max-width: 90px; }
  .cui-watch-meter { grid-template-columns: 32% minmax(0, 1fr) auto; }
  .cui-watch-meter meter { width: 100%; height: 10px; }
  .cui-watch-meter meter::-webkit-meter-bar { border: 0; background: var(--watch-line); }
  .cui-watch-meter meter::-webkit-meter-optimum-value { background: var(--cui-accent); }
  .cui-watch-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    gap: 6px;
    color: var(--cui-muted);
    padding-top: 3px;
  }
  .cui-watch .cui-watch-link {
    color: var(--cui-accent-hi, var(--cui-accent));
    min-height: 24px;
    padding: 2px 4px;
  }
  .cui-watch-empty { padding: 10px 4px; color: var(--cui-muted); }
  .cui-watch :is(button, summary):hover {
    background: color-mix(in srgb, var(--cui-text) 5%, transparent);
    color: var(--cui-text);
  }
  .cui-exp-pulse :is(button, summary):focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: -2px;
  }
  @container (max-width: 248px) {
    .cui-exp-pulse .cui-exp-pulse-topo { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cui-exp-topo-node + .cui-exp-topo-node::before { display: none; }
  }
  @container (min-width: 620px) {
    .cui-watch-body { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 16px; align-items: start; }
    .cui-watch-body > :only-child { grid-column: 1 / -1; }
  }
  [data-motion="still"] .cui-exp-pulse :is(.cui-exp-ring-seg.is-spinner, .cui-exp-ring-dot, .cui-exp-topo-node .cui-exp-topo-dot, .cui-watch-live-dot) { animation: none; }
  @media (prefers-reduced-motion: no-preference) {
    .cui-watch :is(button, summary) { transition: background-color .15s ease, color .15s ease; }
    [data-motion="still"] .cui-watch :is(button, summary) { transition: none; }
  }

  .cui-rail .cui-rail-caption { display: none; }
  @media (min-height: 640px) {
    .cui-rail .cui-rail-btn:has(.cui-rail-caption) { height: 44px; width: 36px; flex-direction: column; gap: 3px; }
    .cui-rail .cui-rail-caption { display: block; font-size: 11px; line-height: 1.2; max-width: 100%; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
  }
  .cui-rail:has(.cui-rail-caption) { overflow-y: auto; scrollbar-width: none; }
  .cui-rail:has(.cui-rail-caption) .cui-rail-btn { flex-shrink: 0; }
  [data-cui-expert-home="1"]:has(.cui-watch) .cui-chief-onb-badge { display: none; }
  [data-cui-expert-home="1"] .dnb-qa-filter-quiet { display: flex; flex-wrap: wrap; align-items: center; }
  [data-cui-expert-home="1"] .dnb-qa-filter-quiet .dnb-text-filter-btn {
    appearance: none; padding: 4px 6px; min-height: 26px; border-radius: 6px; font-size: 11px;
    background: transparent; border: 0; color: var(--cui-muted); cursor: pointer;
  }
  [data-cui-expert-home="1"] .dnb-qa-filter-quiet .dnb-text-filter-btn:is(:hover,[data-active="1"]) {
    background: var(--cui-accent-soft); color: var(--cui-accent);
  }
  [data-cui-expert-home="1"] .cui-home-model-grid[data-compact="1"] .cui-home-model-tile { gap: 4px; padding-inline: 6px; }
  [data-cui-expert-home="1"] .cui-home-model-name { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .cui-exp-pulse .cui-watch-line small { max-width: 70px; }

  /* Geek-friendly scannable digest brief (reduces prose wall fatigue) */
  .cui-digest-signals {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
  }
  .cui-digest-sig {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 600;
    line-height: 1.4;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 72%, transparent);
    background: color-mix(in srgb, var(--cui-well, var(--dnb-fill)) 60%, transparent);
    color: var(--cui-text-2, var(--dnb-text-2));
  }
  .cui-digest-sig-dot {
    width: 5.5px;
    height: 5.5px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.9;
  }
  .cui-digest-sig[data-tone="danger"] {
    color: var(--cui-red, #f87171);
    border-color: color-mix(in srgb, var(--cui-red, #f87171) 34%, transparent);
    background: color-mix(in srgb, var(--cui-red, #f87171) 10%, transparent);
  }
  .cui-digest-sig[data-tone="warn"] {
    color: var(--cui-amber, #fbbf24);
    border-color: color-mix(in srgb, var(--cui-amber, #fbbf24) 32%, transparent);
    background: color-mix(in srgb, var(--cui-amber, #fbbf24) 10%, transparent);
  }
  .cui-digest-sig[data-tone="next"] {
    color: var(--cui-accent-hi, var(--cui-accent, #38bdf8));
    border-color: color-mix(in srgb, var(--cui-accent, #38bdf8) 32%, transparent);
    background: color-mix(in srgb, var(--cui-accent, #38bdf8) 10%, transparent);
  }
  .cui-digest-sig[data-tone="ok"] {
    color: var(--cui-green, #34d399);
    border-color: color-mix(in srgb, var(--cui-green, #34d399) 30%, transparent);
    background: color-mix(in srgb, var(--cui-green, #34d399) 9%, transparent);
  }
  .cui-digest-compact-list {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }
  .cui-digest-row {
    display: grid;
    grid-template-columns: 58px minmax(0, 1fr);
    gap: 8px;
    align-items: start;
    padding: 5px 8px;
    border-radius: 7px;
    background: color-mix(in srgb, var(--cui-well, var(--dnb-fill)) 42%, transparent);
    border-left: 2px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 80%, transparent);
  }
  .cui-digest-row[data-tone="danger"] { border-left-color: var(--cui-red, #f87171); }
  .cui-digest-row[data-tone="warn"] { border-left-color: var(--cui-amber, #fbbf24); }
  .cui-digest-row[data-tone="next"] { border-left-color: var(--cui-accent, #38bdf8); }
  .cui-digest-row[data-tone="ok"] { border-left-color: var(--cui-green, #34d399); }
  .cui-digest-row-key {
    font-size: 11px;
    font-weight: 600;
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.5;
  }
  .cui-digest-row[data-tone="danger"] .cui-digest-row-key { color: var(--cui-red, #f87171); }
  .cui-digest-row[data-tone="warn"] .cui-digest-row-key { color: var(--cui-amber, #fbbf24); }
  .cui-digest-row[data-tone="next"] .cui-digest-row-key { color: var(--cui-accent-hi, var(--cui-accent, #38bdf8)); }
  .cui-digest-row-val {
    font-size: 12px;
    line-height: 1.5;
    color: var(--cui-text-2, var(--dnb-text-2));
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    word-break: break-word;
  }
  .cui-digest-expand-btn {
    margin-top: 0;
    padding: 2px 8px;
    font-size: 11px;
  }

  /* ==========================================================================
   * Expert Telemetry Strip & Cockpit (zero rAF, zero backdrop-filter, zero !important)
   * ========================================================================== */
  .cui-tel-strip {
    display: flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    padding: 4px 8px;
    border-radius: 8px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 72%, transparent);
    background: color-mix(in srgb, var(--cui-well, var(--dnb-bg-2)) 65%, transparent);
    color: var(--cui-muted, var(--dnb-text-3));
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    overflow: hidden;
  }
  .cui-tel-strip[data-tone="warn"] {
    border-color: color-mix(in srgb, var(--cui-amber, var(--dnb-amber)) 50%, var(--cui-border, var(--dnb-border)));
  }
  .cui-tel-mini-bar {
    display: inline-flex;
    width: 36px;
    height: 5px;
    border-radius: 999px;
    overflow: hidden;
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 12%, transparent);
    flex-shrink: 0;
  }
  .cui-tel-mini-bar i { display: block; height: 100%; }
  .cui-tel-mini-bar .is-sys, .cui-tel-seg-sys, .cui-tel-dot.is-sys {
    background: color-mix(in srgb, var(--cui-muted, var(--dnb-text-3)) 78%, transparent);
  }
  .cui-tel-mini-bar .is-tools, .cui-tel-seg-tools, .cui-tel-dot.is-tools {
    background: var(--cui-amber, var(--dnb-amber));
  }
  .cui-tel-mini-bar .is-msg, .cui-tel-seg-msg, .cui-tel-dot.is-msg {
    background: var(--cui-accent, var(--dnb-accent));
  }
  .cui-tel-mini-bar .is-other, .cui-tel-seg-other, .cui-tel-dot.is-other {
    background: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-tel-strip-val {
    color: var(--cui-text, var(--dnb-text));
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .cui-tel-strip-sep { opacity: 0.45; }
  .cui-tel-strip-btn {
    margin-left: auto;
    border: 0;
    background: transparent;
    color: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
    font: inherit;
    font-size: 10.5px;
    padding: 1px 4px;
    border-radius: 5px;
    cursor: pointer;
    flex-shrink: 0;
  }
  .cui-tel-strip-btn:hover {
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 12%, transparent);
  }
  .cui-tel-cockpit {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 9px 10px;
    min-width: 0;
    border-radius: 9px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 82%, transparent);
    background: color-mix(in srgb, var(--cui-well, var(--dnb-bg-2)) 72%, transparent);
    color: var(--cui-text, var(--dnb-text));
    font-variant-numeric: tabular-nums;
  }
  .cui-tel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .cui-tel-title {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 11.5px;
    font-weight: 500;
  }
  .cui-tel-live-tag {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 14%, transparent);
    color: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-tel-close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-3));
    cursor: pointer;
  }
  .cui-tel-close:hover {
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 8%, transparent);
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-tel-ctx { display: flex; flex-direction: column; gap: 4px; }
  .cui-tel-ctx-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 11px;
    flex-wrap: wrap;
  }
  .cui-tel-ctx-rem { color: var(--cui-muted, var(--dnb-text-3)); }
  .cui-tel-ctx-rem[data-exceeded="1"] { color: var(--cui-amber, var(--dnb-amber)); }
  .cui-tel-ctx-track {
    position: relative;
    display: flex;
    width: 100%;
    height: 6px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 11%, transparent);
  }
  .cui-tel-ctx-track > span:first-child {
    border-top-left-radius: 999px;
    border-bottom-left-radius: 999px;
  }
  .cui-tel-watermark {
    position: absolute;
    top: -2px;
    bottom: -2px;
    width: 2px;
    background: var(--cui-amber, var(--dnb-amber));
    border-radius: 2px;
    pointer-events: none;
  }
  .cui-tel-ctx-legend {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-tel-ctx-legend span { display: inline-flex; align-items: center; gap: 4px; }
  .cui-tel-dot { width: 6px; height: 6px; border-radius: 50%; display: inline-block; }
  .cui-tel-kpis {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }
  .cui-tel-kpi {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 6px 8px;
    min-width: 0;
    border-radius: 7px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 65%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 75%, transparent);
  }
  .cui-tel-kpi-k { font-size: 11px; color: var(--cui-muted, var(--dnb-text-3)); }
  .cui-tel-kpi-v { font-size: 13px; font-weight: 500; color: var(--cui-text, var(--dnb-text)); }
  .cui-tel-kpi small {
    font-size: 11px;
    color: var(--cui-faint, var(--dnb-text-3));
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-tel-billing {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 6px 8px;
    min-width: 0;
    border-radius: 7px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 65%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 72%, transparent);
  }
  .cui-tel-billing-title {
    display: inline-flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 3px 9px;
  }
  .cui-tel-amount {
    color: var(--cui-text, var(--dnb-text));
    font-size: 16px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .cui-tel-billing.is-billing .cui-tel-amount {
    color: var(--cui-ok, var(--dnb-text));
  }
  .cui-tel-setting {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  flex-wrap: wrap;
  font-size: 11px;
}
.cui-tel-setting > span {
  color: var(--cui-muted, var(--dnb-text-3));
}
.cui-tel-setting + .cui-tel-setting { margin-inline-end: auto; }
.cui-tel-controls .cui-tel-ctrl-row:first-child {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(108px, 100%), 1fr));
  }
  .cui-tel-ctrl-row:first-child .cui-tel-btn {
    justify-content: center;
    min-height: 30px;
    font-size: 11px;
  }
  .cui-tel-billing-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }
  .cui-tel-billing-title { font-size: 11px; font-weight: 500; color: var(--cui-muted, var(--dnb-text-3)); }
  .cui-tel-billing-badges { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  .cui-tel-billing-pill {
    font-size: 11px;
    line-height: 1.3;
    padding: 1px 5px;
    border-radius: 999px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 65%, transparent);
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
  }
  .cui-tel-billing-pill.is-plan {
    border-color: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 30%, transparent);
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 10%, transparent);
    color: var(--cui-accent, var(--dnb-accent));
  }
  .cui-tel-billing-pill.is-hit { color: var(--cui-text, var(--dnb-text)); }
  .cui-tel-mix-track {
    display: flex;
    width: 100%;
    height: 4px;
    border-radius: 999px;
    overflow: hidden;
    gap: 1px;
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 10%, transparent);
  }
  .cui-tel-mix-in, .cui-tel-mix-dot.is-in { background: var(--cui-accent, var(--dnb-accent)); }
  .cui-tel-mix-cache, .cui-tel-mix-dot.is-cache { background: var(--cui-ok, #3fb950); }
  .cui-tel-mix-out, .cui-tel-mix-dot.is-out { background: var(--cui-warn, #d29922); }
  .cui-tel-billing-legend {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-tel-billing-items { display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .cui-tel-billing-items span { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
  .cui-tel-mix-dot { width: 5px; height: 5px; border-radius: 50%; display: inline-block; flex-shrink: 0; }
  .cui-tel-billing-total { color: var(--cui-faint, var(--dnb-text-3)); white-space: nowrap; }
  .cui-tel-spark-box {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 7px;
    border-radius: 7px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 65%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 72%, transparent);
  }
  .cui-tel-spark-head, .cui-tel-spark-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    font-size: 10px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-tel-spark-svg { width: 100%; height: 50px; display: block; }
  .cui-tel-spark-area { fill: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 16%, transparent); }
  .cui-tel-spark-line {
    fill: none;
    stroke: var(--cui-accent, var(--dnb-accent));
    stroke-width: 1.6;
    stroke-linejoin: round;
    stroke-linecap: round;
  }
  .cui-tel-spark-dot { fill: var(--cui-accent, var(--dnb-accent)); }
  .cui-tel-spark-empty { font-size: 10px; color: var(--cui-faint, var(--dnb-text-3)); padding: 6px 0; }
  .cui-tel-seg-tabs, .cui-tel-policy-seg, .cui-tel-effort-seg {
    display: inline-flex;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 82%, transparent);
    border-radius: 6px;
    overflow: hidden;
    flex-shrink: 0;
  }
  .cui-tel-seg-tabs button, .cui-tel-policy-seg button, .cui-tel-effort-seg button {
    border: 0;
    background: transparent;
    color: var(--cui-muted, var(--dnb-text-3));
    font: inherit;
    font-size: 10px;
    padding: 2px 6px;
    cursor: pointer;
  }
  .cui-tel-seg-tabs button[data-active="1"],
  .cui-tel-policy-seg button[data-active="1"],
  .cui-tel-effort-seg button[data-active="1"] {
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 16%, transparent);
    color: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-tel-controls { display: flex; flex-direction: column; gap: 5px; }
  .cui-tel-ctrl-row { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; min-width: 0; }
  .cui-tel-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 3px 7px;
    border-radius: 6px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 80%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 80%, transparent);
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    font-size: 10.5px;
    cursor: pointer;
  }
  .cui-tel-btn.is-primary {
    border-color: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 45%, var(--cui-border, var(--dnb-border)));
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 14%, transparent);
    color: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-tel-btn.is-warn {
    border-color: color-mix(in srgb, var(--cui-amber, var(--dnb-amber)) 48%, var(--cui-border, var(--dnb-border)));
    color: var(--cui-amber, var(--dnb-amber));
  }
  .cui-tel-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .cui-tel-model-label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    color: var(--cui-muted, var(--dnb-text-3));
    flex-shrink: 0;
  }
  .cui-tel-model-select {
    flex: 1;
    min-width: 110px;
    max-width: 100%;
    height: 24px;
    border-radius: 6px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 82%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 85%, transparent);
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    font-size: 10.5px;
    padding: 0 5px;
  }
  .cui-tel-drawer {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 7px 8px;
    border-radius: 7px;
    border: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 72%, transparent);
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 88%, transparent);
    max-height: 180px;
    overflow-y: auto;
  }
  .cui-tel-drawer-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--cui-text, var(--dnb-text));
  }
  .cui-tel-badge {
    font-size: 9.5px;
    padding: 1px 5px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 14%, transparent);
    color: var(--cui-accent-hi, var(--cui-accent, var(--dnb-accent)));
  }
  .cui-tel-drawer-item {
    font-size: 10.5px;
    line-height: 1.45;
    color: var(--cui-text-2, var(--dnb-text-2));
    white-space: pre-wrap;
    word-break: break-word;
  }
  .cui-tel-drawer-tools { display: flex; gap: 4px; flex-wrap: wrap; }
  .cui-tel-tool-chip {
    font-size: 9.5px;
    padding: 1px 5px;
    border-radius: 4px;
    background: color-mix(in srgb, var(--cui-text, var(--dnb-text)) 7%, transparent);
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-tel-empty { font-size: 10.5px; color: var(--cui-faint, var(--dnb-text-3)); }
`
