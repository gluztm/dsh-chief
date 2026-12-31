// @ts-check
export const C4_STYLE_STAGE = `/* Visual stage: pipeline, topology, metrics */
.c4-root .c4-pipeline {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.c4-root .c4-pipeline.is-compact {
  padding: 4px 2px 0;
}
.c4-root .c4-pipeline-track {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 4px;
  min-width: 0;
}
.c4-root .c4-pipeline-step {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  flex: none;
}
.c4-root .c4-pipeline-node {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-well);
  color: var(--c4-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.c4-root .c4-pipeline-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}
.c4-root .c4-pipeline-step[data-state="done"] .c4-pipeline-node {
  border-color: var(--c4-ok);
  background: var(--c4-ok-soft);
  color: var(--c4-ok);
}
.c4-root .c4-pipeline-step[data-state="active"] .c4-pipeline-node {
  border-color: var(--c4-accent);
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.c4-root .c4-pipeline-step[data-state="waiting"] .c4-pipeline-node {
  border-color: var(--c4-warn);
  background: var(--c4-warn-soft);
  color: var(--c4-warn);
}
.c4-root .c4-pipeline-step[data-state="failed"] .c4-pipeline-node {
  border-color: var(--c4-danger);
  background: var(--c4-danger-soft);
  color: var(--c4-danger);
}
.c4-root .c4-pipeline-label {
  font-size: 11px;
  color: color-mix(in srgb, var(--c4-text) 80%, var(--c4-muted));
  white-space: nowrap;
}
.c4-root .c4-pipeline-step[data-state="active"] .c4-pipeline-label,
.c4-root .c4-pipeline-step[data-state="done"] .c4-pipeline-label {
  color: var(--c4-text);
  font-weight: 500;
}
.c4-root .c4-pipeline-rail {
  flex: 1;
  min-width: 10px;
  height: 2px;
  border-radius: 2px;
  background: var(--c4-edge);
}
.c4-root .c4-pipeline-rail[data-state="done"] {
  background: var(--c4-ok);
}
.c4-root .c4-pipeline-rail[data-state="active"] {
  background: var(--c4-accent);
}
.c4-root .c4-pipeline-caption {
  font-size: 12px;
  line-height: 1.45;
  color: color-mix(in srgb, var(--c4-text) 80%, var(--c4-muted));
}

.c4-root .c4-topo {
  width: 100%;
  min-width: 0;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  padding: 6px;
}
.c4-root .c4-topo-svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  user-select: none;
  -webkit-user-select: none;
}
.c4-root .c4-topo-svg text {
  user-select: none;
  -webkit-user-select: none;
}
.c4-root .c4-topo-edge {
  stroke: var(--c4-edge-strong);
  stroke-width: 1.4;
}
.c4-root .c4-topo-edge.is-muted {
  stroke-dasharray: 4 4;
  opacity: 0.45;
}
.c4-root .c4-topo-edge.is-active {
  stroke: color-mix(in srgb, var(--route, var(--c4-accent)) 62%, var(--c4-surface));
  stroke-width: 1.8;
  stroke-dasharray: 4 8;
  stroke-linecap: round;
}
.c4-root .c4-topo-edge.is-ok {
  stroke: var(--c4-ok);
  stroke-width: 1.7;
}
.c4-root .c4-topo-edge.is-ready {
  stroke: color-mix(in srgb, var(--c4-accent) 44%, var(--c4-edge-strong));
}
.c4-root .c4-topo-hub-opaque {
  fill: var(--c4-surface);
  stroke: none;
}
.c4-root .c4-topo-hub-bg {
  fill: var(--c4-soft);
  stroke: var(--c4-accent);
  stroke-width: 1.5;
}
.c4-root .c4-topo-pulse {
  fill: none;
  stroke: var(--c4-accent);
  stroke-width: 1.4;
  opacity: 0;
  pointer-events: none;
  transform-box: fill-box;
  transform-origin: center;
}
.c4-root .c4-topo-hub-title {
  fill: var(--c4-text);
  font-size: 12px;
  font-weight: 500;
}
.c4-root .c4-topo-hub-sub {
  fill: var(--c4-accent);
  font-size: 11px;
}
.c4-root .c4-topo-node rect {
  fill: var(--c4-surface);
  stroke: var(--c4-edge-strong);
  stroke-width: 1;
}
.c4-root .c4-topo-node[data-tone="active"] rect {
  stroke: var(--c4-accent-edge);
  fill: var(--c4-soft);
}
.c4-root .c4-topo-node[data-tone="ready"] rect {
  stroke: color-mix(in srgb, var(--c4-accent) 48%, var(--c4-edge-strong));
  fill: color-mix(in srgb, var(--c4-soft) 45%, var(--c4-surface));
}
.c4-root .c4-model-pill[data-c4-model-slot="advisor"][data-muted="0"] {
  border-color: color-mix(in srgb, var(--c4-accent) 42%, var(--c4-edge-strong));
  color: var(--c4-text);
}
.c4-root .c4-topo-node[data-tone="ok"] rect {
  stroke: var(--c4-ok);
  fill: var(--c4-ok-soft);
}
.c4-root .c4-topo-node[data-tone="warn"] rect {
  stroke: var(--c4-warn);
  fill: var(--c4-warn-soft);
}
.c4-root .c4-topo-node[data-tone="danger"] rect {
  stroke: var(--c4-danger);
  fill: var(--c4-danger-soft);
}
.c4-root .c4-topo-node[data-tone="muted"] rect {
  stroke-dasharray: 3 3;
  opacity: 0.65;
}
.c4-root .c4-topo-title {
  fill: var(--c4-text);
  font-size: 11.5px;
  font-weight: 500;
}
.c4-root .c4-topo-sub {
  fill: var(--c4-muted);
  font-size: 11px;
}

.c4-root .c4-metrics {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.c4-root .c4-metrics-ring-wrap {
  position: relative;
  width: 56px;
  height: 56px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.c4-root .c4-metrics-ring {
  width: 56px;
  height: 56px;
  transform: rotate(-90deg);
}
.c4-root .c4-ring-bg {
  fill: none;
  stroke: var(--c4-edge);
  stroke-width: 4;
}
.c4-root .c4-ring-fg {
  fill: none;
  stroke: var(--c4-accent);
  stroke-width: 4;
  stroke-linecap: round;
}
.c4-root .c4-ring-fg.is-done {
  stroke: var(--c4-ok);
}
.c4-root .c4-metrics-ring-val {
  position: absolute;
  font-size: 11px;
  font-weight: 500;
  color: var(--c4-text);
  font-variant-numeric: tabular-nums;
}
.c4-root .c4-metrics-stats {
  flex: 1;
  min-width: 150px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.c4-root .c4-stat-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 2px;
  padding: 9px 10px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
}
.c4-root .c4-stat-k {
  font-size: 11px;
  color: color-mix(in srgb, var(--c4-text) 78%, var(--c4-muted));
}
.c4-root .c4-stat-v {
  font-size: 18px;
  line-height: 1.2;
  font-weight: 500;
  color: var(--c4-text);
  font-family: var(--c4-font-mono);
  font-variant-numeric: tabular-nums;
}
.c4-root .c4-dur-bars {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 4px;
  border-top: 1px solid var(--c4-edge);
}
.c4-root .c4-dur-row {
  display: grid;
  grid-template-columns: minmax(92px, 132px) minmax(0, 1fr) 50px;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}
.c4-root .c4-dur-label {
  color: color-mix(in srgb, var(--c4-text) 80%, var(--c4-muted));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.c4-root .c4-dur-track {
  height: 6px;
  border-radius: 999px;
  background: var(--c4-wash);
  overflow: hidden;
}
.c4-root .c4-dur-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--c4-accent);
}
.c4-root .c4-dur-time {
  text-align: right;
  white-space: nowrap;
  color: var(--c4-muted);
  font-family: var(--c4-font-mono);
  font-variant-numeric: tabular-nums;
}

/* Delivered workspace files card */
.c4-root .c4-deliver-card {
  padding: 10px 12px;
  border: 1px solid var(--c4-edge-strong);
  border-radius: 12px;
  background: var(--c4-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  overflow: visible;
}
.c4-root .c4-deliver-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.c4-root .c4-deliver-head-main {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 500;
}
.c4-root .c4-deliver-head-main svg {
  color: var(--c4-ok);
}
.c4-root .c4-deliver-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.c4-root .c4-deliver-head-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-muted);
  font-size: 11px;
  line-height: 1.3;
  cursor: pointer;
  transition: border-color .15s ease, color .15s ease, background .15s ease;
}
.c4-root .c4-deliver-head-btn:hover:not(:disabled) {
  border-color: var(--c4-accent-edge);
  color: var(--c4-text);
  background: var(--c4-soft);
}
.c4-root .c4-deliver-head-btn:disabled {
  opacity: .5;
  cursor: wait;
}
.c4-root .c4-deliver-err {
  padding: 6px 9px;
  border-radius: 8px;
  border: 1px solid var(--c4-danger);
  background: var(--c4-danger-soft);
  color: var(--c4-danger);
  font-size: 11.5px;
}
.c4-root .c4-deliver-ok {
  padding: 6px 9px;
  border-radius: 8px;
  border: 1px solid var(--c4-ok);
  background: var(--c4-ok-soft);
  color: var(--c4-ok);
  font-size: 11.5px;
}
.c4-root .c4-deliver-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: visible;
}
.c4-root .c4-deliver-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  min-width: 0;
  transition: border-color 140ms ease, background 140ms ease;
}
.c4-root .c4-deliver-row:hover {
  border-color: var(--c4-edge-strong);
  background: var(--c4-surface-hover);
}
.c4-root .c4-deliver-link {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: inherit;
  cursor: pointer;
}
.c4-root .c4-deliver-ico {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--c4-soft);
  color: var(--c4-accent);
  border: 1px solid var(--c4-accent-edge);
}
.c4-root .c4-deliver-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.c4-root .c4-deliver-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--c4-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-deliver-link:hover .c4-deliver-name {
  color: var(--c4-accent);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.c4-root .c4-deliver-subline {
  font-size: 11.5px;
  color: var(--c4-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-deliver-split {
  flex: none;
  display: inline-flex;
  align-items: center;
  border-radius: 8px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  overflow: hidden;
}
.c4-root .c4-deliver-open-btn,
.c4-root .c4-deliver-caret-btn {
  min-height: 28px;
  min-width: 28px;
  padding: 0 7px;
  border: 0;
  background: transparent;
  color: var(--c4-text);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.c4-root .c4-deliver-open-btn:hover,
.c4-root .c4-deliver-caret-btn:hover {
  background: var(--c4-wash);
}
.c4-root .c4-deliver-split-sep {
  width: 1px;
  height: 16px;
  background: var(--c4-edge);
  flex: none;
}
.c4-root .c4-deliver-caret-glyph {
  display: inline-flex;
  transform: rotate(90deg);
}
.c4-root .c4-deliver-menu {
  position: fixed;
  margin: 0;
  inset: auto;
  right: 0;
  bottom: calc(100% + 6px);
  width: min(236px, calc(100vw - 48px));
  max-height: min(360px, calc(100vh - 32px));
  overflow-y: auto;
  padding: 5px;
  border-radius: 10px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface-elev);
  color: var(--c4-text);
  z-index: 40;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.c4-root .c4-deliver-curate-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  color: var(--c4-text);
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
}
.c4-root .c4-deliver-curate-btn:hover:not(:disabled) {
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.c4-root .c4-deliver-curate-btn[data-curated="1"] {
  border-color: color-mix(in srgb, var(--c4-ok) 45%, var(--c4-edge));
  background: var(--c4-ok-soft);
  color: var(--c4-ok);
}
.c4-root .c4-deliver-curate-btn:disabled {
  opacity: 0.55;
  cursor: wait;
}
.c4-root .c4-deliver-head-btn.is-curate {
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.c4-root .c4-head-lib-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--c4-soft);
  border: 1px solid var(--c4-accent-edge);
  color: var(--c4-accent);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
@container (max-width: 480px) {
  .c4-root .c4-deliver-curate-text { display: none; }
}
.c4-root .c4-deliver-menu button {
  width: 100%;
  min-height: 30px;
  padding: 5px 9px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--c4-text);
  font-size: 12.5px;
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  justify-content: flex-start;
}
.c4-root .c4-deliver-menu button:hover {
  background: var(--c4-wash);
}
.c4-root .c4-deliver-menu hr {
  border: 0;
  border-top: 1px solid var(--c4-edge);
  margin: 4px 6px;
}

/* Full-Page two-column command canvas */
.c4-root[data-c4-page="1"] .c4-flow-page {
  padding: var(--c4-page-pad, 14px);
  gap: 0;
  overflow: hidden;
}
.c4-root[data-c4-page="1"] .c4-page-grid {
  display: flex;
  flex-direction: column;
  gap: var(--c4-page-gap, 14px);
  flex: 1;
  height: 100%;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
}
.c4-root[data-c4-page="1"] .c4-page-chat,
.c4-root[data-c4-page="1"] .c4-page-stage {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  min-height: 0;
  height: 100%;
}
.c4-root[data-c4-page="1"] .c4-stage-head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: none;
}
.c4-root[data-c4-page="1"] .c4-stage-head-copy h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
  color: var(--c4-text);
}
.c4-root[data-c4-page="1"] .c4-stage-head-copy p {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--c4-muted);
}
.c4-root[data-c4-page="1"] .c4-stage-card {
  padding: 13px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: none;
}
.c4-root[data-c4-page="1"] .c4-deliver-deck {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  min-height: 120px;
}
.c4-root[data-c4-page="1"] .c4-deliver-deck[data-has-files="1"] {
  flex: none;
  min-height: 0;
  overflow: visible;
}
.c4-root[data-c4-page="1"] .c4-deliver-empty {
  flex: 1 1 auto;
  padding: 20px 24px;
  border-radius: var(--c4-radius-card);
  border: 1px dashed var(--c4-edge-strong);
  background: var(--c4-well);
  color: color-mix(in srgb, var(--c4-text) 72%, var(--c4-muted));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 6px;
}
.c4-root .dnb-prose-kv-value {
  text-wrap: pretty;
}
.c4-root[data-c4-page="1"] .c4-deliver-empty strong {
  font-size: 13px;
  font-weight: 500;
  color: var(--c4-text);
}
.c4-root[data-c4-page="1"] .c4-deliver-empty p {
  margin: 0;
  font-size: 12px;
}
.c4-root[data-c4-page="1"] .c4-welcome.is-page-welcome {
  max-width: 720px;
  margin-inline: auto;
  padding: 28px 24px 8px;
}
.c4-root[data-c4-page="1"] .c4-welcome.is-page-welcome h1 {
  font-size: 32px;
}
.c4-root .c4-output .out-head {
  flex-wrap: wrap;
  gap: 8px;
}
.c4-root .c4-output .out-head strong {
  min-width: 140px;
}

.c4-root[data-c4-page="1"] .c4-page-splitter {
  display: none;
}
@container (min-width: 880px) {
  .c4-root[data-c4-page="1"] .c4-page-grid {
    display: grid;
    grid-template-columns: minmax(320px, var(--c4-split-left, 48%)) 10px minmax(360px, 1fr);
    column-gap: 6px;
    row-gap: 12px;
    align-items: stretch;
    overflow: hidden;
  }
  .c4-root[data-c4-page="1"] .c4-page-grid[data-resizing="1"] {
    user-select: none;
    cursor: col-resize;
  }
  .c4-root[data-c4-page="1"] .c4-page-splitter {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 10px;
    cursor: col-resize;
    position: relative;
    touch-action: none;
    border-radius: 6px;
    outline: none;
  }
  .c4-root[data-c4-page="1"] .c4-page-splitter-grip {
    width: 2px;
    height: 36px;
    border-radius: 999px;
    background: var(--c4-edge-strong);
    opacity: 0.45;
    transition: opacity 160ms ease, height 180ms var(--c4-ease), background-color 160ms ease, width 160ms ease;
  }
  .c4-root[data-c4-page="1"] .c4-page-splitter:is(:hover, :focus-visible) .c4-page-splitter-grip,
  .c4-root[data-c4-page="1"] .c4-page-grid[data-resizing="1"] .c4-page-splitter-grip {
    background: var(--c4-accent);
    opacity: 1;
    height: 58px;
    width: 3px;
  }
  .c4-root[data-c4-page="1"] .c4-page-chat {
    overflow: hidden;
    padding-right: 4px;
  }
  .c4-root[data-c4-page="1"] .c4-page-chat .c4-feed {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  .c4-root[data-c4-page="1"] .c4-page-stage {
    overflow-y: auto;
    padding-right: 2px;
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme] .c4-page-grid .c4-page-stage:has(> .c4-page-stage-scroll) {
    overflow: visible;
    padding: 0;
  }
  .c4-root[data-c4-page="1"] .c4-page-stage-scroll {
    display: flex;
    flex-direction: column;
    gap: inherit;
    flex: 1 1 auto;
    min-height: 0;
    max-height: 100%;
    overflow-y: auto;
    overflow-x: hidden;
    padding: clamp(14px, 1.45cqw, 26px);
    box-sizing: border-box;
    border-radius: inherit;
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="slate"] .c4-page-stage-scroll {
    padding: 12px;
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="class"] .c4-page-stage-scroll {
    padding-left: 20px;
  }
}
@container (max-width: 879px) {
  .c4-root[data-c4-page="1"] .c4-page-stage-scroll {
    display: flex;
    flex-direction: column;
    gap: inherit;
    overflow-y: visible;
  }
}

/* 5-Theme bespoke Full-Page expansions (theme variables) */
.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-c4-page="1"][data-cui-theme="class"] {
  --c4-page-pad: 18px;
  --c4-page-gap: 20px;
  --c4-radius-card: 12px;
  --c4-radius-btn: 8px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="class"] .c4-page-stage {
  border-left: 1px solid var(--c4-edge);
  padding-left: 20px;
}

.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-c4-page="1"][data-cui-theme="slate"] {
  --c4-page-pad: 12px;
  --c4-page-gap: 12px;
  --c4-radius-card: 4px;
  --c4-radius-btn: 3px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="slate"] .c4-page-stage {
  padding: 12px;
  border-radius: 4px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-well);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="slate"] :is(.c4-stage-head-copy h2, .c4-pipeline-label, .c4-collab-chip, .c4-stat-v, .c4-topo-title, .c4-topo-hub-title, .c4-deliver-head-main strong) {
  font-family: var(--c4-font-mono);
  letter-spacing: 0.02em;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="slate"] .c4-stage-head-copy h2::before {
  content: "> ";
  color: var(--c4-accent);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="slate"] .c4-stage-card {
  border-color: var(--c4-edge-strong);
  border-radius: 4px;
  outline: 1px solid color-mix(in srgb, var(--c4-accent) 18%, transparent);
  outline-offset: -3px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="slate"] .c4-collab-chip {
  border-radius: 4px;
}

.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-c4-page="1"][data-cui-theme="linen"] {
  --c4-page-pad: 22px;
  --c4-page-gap: 24px;
  --c4-radius-card: 18px;
  --c4-radius-btn: 999px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="linen"] .c4-page-stage {
  padding: 20px 22px;
  border-radius: 22px;
  border: 1px solid color-mix(in srgb, var(--c4-accent-edge) 55%, var(--c4-edge));
  background: var(--c4-well);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="linen"] :is(.c4-stage-head-copy h2, .c4-deliver-head-main strong, .c4-deliver-empty strong, .c4-welcome.is-page-welcome h1, .c4-stat-v) {
  font-family: var(--c4-font-title, Georgia, "Noto Serif CJK SC", "Noto Serif SC", "Source Han Serif SC", "STSong", "Songti SC", "SimSun", "NSimSun", serif);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="linen"] .c4-stage-head {
  padding-bottom: 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--c4-accent-edge) 55%, var(--c4-edge));
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="linen"] .c4-stage-card {
  border-color: color-mix(in srgb, var(--c4-accent-edge) 38%, var(--c4-edge));
}

.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-c4-page="1"][data-cui-theme="glass"] {
  --c4-page-pad: 16px;
  --c4-page-gap: 18px;
  --c4-radius-card: 18px;
  --c4-radius-btn: 999px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="glass"] :is(.c4-page-chat, .c4-page-stage) {
  padding: 16px;
  border-radius: 22px;
  border: 1px solid var(--cui-mica-rim, var(--c4-edge-strong));
  background: var(--cui-mica-card-raised, var(--c4-surface));
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="glass"] {
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="glass"] :is(.c4-stage-card, .c4-deliver-empty) {
  border-color: color-mix(in srgb, var(--cui-mica-rim, var(--c4-accent-edge)) 62%, transparent);
  background: color-mix(in srgb, var(--c4-surface) 78%, transparent);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="glass"][data-motion="still"] :is(.c4-page-chat, .c4-page-stage) {
  background: var(--cui-card, var(--c4-surface));
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}

.dnb-panel.cui-v3-host:not([data-dnb-skin="custom"]) .cui-root.c4-root[data-c4-page="1"][data-cui-theme="prism"] {
  --c4-page-pad: 10px;
  --c4-page-gap: 10px;
  --c4-radius-card: 4px;
  --c4-radius-btn: 4px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="prism"] :is(.c4-page-chat, .c4-page-stage) {
  padding: 12px;
  border-radius: 5px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="prism"] .c4-stage-card {
  border-color: var(--c4-edge-strong);
  background: var(--c4-well);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="prism"] :is(.c4-stage-head-copy h2, .c4-stat-v) {
  font-family: var(--c4-font-mono);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"][data-cui-theme="prism"] .c4-collab-chip {
  border-radius: 4px;
}

@media (prefers-reduced-motion: no-preference) {
  .c4-root .c4-topo-pulse {
    animation: c4-topo-ripple 2.1s cubic-bezier(0.22, 0.61, 0.36, 1) infinite;
  }
  .c4-root .c4-topo-pulse.is-echo {
    animation-delay: -1.05s;
  }
  .c4-root .c4-topo-edge.is-active {
    animation: c4-dash-flow 1.4s linear infinite;
  }
  .c4-root .c4-topo-hub-arc {
    animation: c4-prism-ring 3.2s linear infinite;
  }
  .c4-root .c4-node-live-halo {
    animation: c4-node-beacon 1.9s ease-out infinite;
  }
  .c4-root .c4-topo-hub:not(.is-busy) .c4-topo-hub-bg {
    animation: c4-hub-breathe 4.2s ease-in-out infinite;
  }
  .c4-root .c4-ring-fg.is-indeterminate {
    transform-origin: center;
    transform-box: fill-box;
    animation: c4-ring-spin 1600ms linear infinite;
  }
  .c4-root .c4-collab-drawer {
    animation: c4-enter 160ms cubic-bezier(0.2, 0.7, 0.3, 1);
  }
  .c4-root :is(.c4-menu, .c4-shelf, .c4-output, .c4-direct, .c4-status, .c4-decision, .c4-welcome, .cui-voice-menu) {
    animation: c4-enter 160ms cubic-bezier(0.2, 0.7, 0.3, 1);
  }
  .c4-root .c4-output .out-content {
    animation: c4-enter 130ms ease-out;
  }
  .c4-root .c4-progress-fill[data-indeterminate="1"] {
    animation: c4-indet 1400ms cubic-bezier(0.4, 0, 0.2, 1) infinite;
  }
  .c4-root .c4-progress-fill[data-indeterminate="0"] {
    transition: transform 220ms cubic-bezier(0.2, 0.7, 0.3, 1);
  }
  .c4-root .out-track > div,
  .c4-root .c4-diff-rail > span {
    transform-origin: left center;
    animation: c4-measure 220ms cubic-bezier(0.2, 0.7, 0.3, 1);
  }
  .c4-root :is(.c4-head, .c4-flow) button {
    transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease, transform 110ms ease;
  }
  .c4-root :is(.c4-head, .c4-flow) button:not(:disabled):active {
    transform: scale(0.985);
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .dnb-sec-bar {
    transition: border-color 140ms ease, background-color 140ms ease;
  }
}

.dnb-panel.cui-v3-host .cui-root.c4-root[data-cui-theme="glass"][data-motion="still"] {
  --c4-bg: var(--cui-panel);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
.c4-root[data-motion="still"] :is(.c4-menu, .c4-shelf, .c4-output, .c4-direct, .c4-status, .c4-decision, .c4-welcome, .cui-voice-menu, .out-content, .out-track > div, .c4-diff-rail > span, .c4-progress-fill, button, .dnb-sec-bar, .c4-topo-pulse, .c4-topo-hub-arc, .c4-topo-hub-bg, .c4-node-live-halo, .c4-topo-edge, .c4-ring-fg, .c4-collab-drawer, .c4-live-feed-dot) {
  animation: none !important;
  transition: none !important;
}

/* Two-tier autonomy switch: Collab (confirm) vs Away (auto) */
.c4-root .c4-autonomy {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-well);
  flex: none;
}
.c4-root .c4-autonomy[data-away="1"] {
  border-color: var(--c4-warn);
  background: var(--c4-warn-soft);
}
.c4-root .c4-autonomy .c4-autonomy-btn {
  min-width: 68px;
  min-height: 24px;
  padding: 2px 10px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: color-mix(in srgb, var(--c4-text) 78%, var(--c4-muted));
  font-size: 11px;
  line-height: 1.3;
  white-space: nowrap;
}
.c4-root .c4-autonomy .c4-autonomy-btn[aria-checked="true"][data-autonomy="collab"] {
  background: color-mix(in srgb, var(--c4-accent) 24%, var(--c4-surface-elev));
  color: var(--c4-accent);
  font-weight: 600;
}
.c4-root .c4-autonomy .c4-autonomy-btn[aria-checked="true"][data-autonomy="away"] {
  background: var(--c4-warn);
  color: var(--c4-bg);
  font-weight: 500;
}
.c4-root .c4-autonomy-block {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
.c4-root .c4-autonomy-desc {
  font-size: 11.5px;
  line-height: 1.45;
  color: color-mix(in srgb, var(--c4-text) 82%, var(--c4-muted));
}
.c4-root .c4-welcome-mode-note {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 10px;
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  color: color-mix(in srgb, var(--c4-text) 82%, var(--c4-muted));
  font-size: 11.5px;
  line-height: 1.4;
}
.c4-root .c4-welcome-mode-note[data-away="1"] {
  border-color: var(--c4-warn);
  background: var(--c4-warn-soft);
  color: var(--c4-warn);
}
/* Interactive topology & Away hub */
.c4-root .c4-topo-hub,
.c4-root .c4-topo-node,
.c4-root .c4-route-tag {
  outline: none;
  -webkit-tap-highlight-color: transparent;
  user-select: none;
  -webkit-user-select: none;
}
.c4-root .c4-topo-hub:is(:focus, :focus-visible),
.c4-root .c4-topo-node:is(:focus, :focus-visible),
.c4-root .c4-route-tag:is(:focus, :focus-visible) {
  outline: none;
}
.c4-root .c4-topo-hub-focus,
.c4-root .c4-topo-node-focus {
  fill: none;
  stroke: var(--c4-accent);
  stroke-width: 1.8;
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms ease, stroke-width 150ms ease, stroke 150ms ease;
}
.c4-root .c4-topo-hub.is-away .c4-topo-hub-focus {
  stroke: var(--c4-warn);
}
.c4-root .c4-topo-hub:is(:focus, :focus-visible, [data-selected="1"]) .c4-topo-hub-focus,
.c4-root .c4-topo-node:is(:focus, :focus-visible, [data-selected="1"]) .c4-topo-node-focus {
  opacity: 0.88;
}
.c4-root .c4-topo-hub:is(:focus-visible, [data-selected="1"]) .c4-topo-hub-focus,
.c4-root .c4-topo-node:is(:focus-visible, [data-selected="1"]) .c4-topo-node-focus {
  stroke-width: 2;
  opacity: 0.96;
}
.c4-root:not([data-cui-theme="class"]):not([data-cui-theme="linen"]) .c4-topo-hub:is(:focus, :focus-visible, [data-selected="1"]) .c4-topo-hub-focus,
.c4-root:not([data-cui-theme="class"]):not([data-cui-theme="linen"]) .c4-topo-node:is(:focus, :focus-visible, [data-selected="1"]) .c4-topo-node-focus {
  filter: drop-shadow(0 0 4px var(--c4-glint));
}
.c4-root .c4-route-tag.is-clickable:is(:hover, :focus, :focus-visible) .c4-route-pill {
  stroke: var(--c4-accent);
  stroke-width: 1.4;
}
.c4-root .c4-topo-node.is-clickable,
.c4-root .c4-topo-hub.is-clickable {
  cursor: pointer;
  pointer-events: all;
}
.c4-root .c4-collab-sec[data-focused="1"] {
  border-color: var(--c4-accent);
  background: var(--c4-soft);
}
.c4-root .c4-topo-node.is-clickable:hover rect {
  stroke: var(--c4-accent);
  stroke-width: 1.5;
}
.c4-root .c4-topo-hub.is-away .c4-topo-hub-bg,
.c4-root .c4-topo-hub.is-away .c4-topo-pulse {
  stroke: var(--c4-warn);
}
.c4-root .c4-topo-hub.is-away .c4-topo-hub-bg {
  fill: var(--c4-warn-soft);
}
.c4-root .c4-topo-hub.is-away .c4-topo-hub-sub {
  fill: var(--c4-warn);
}
.c4-root .c4-deliver-deck.is-flash .c4-deliver-card,
.c4-root .c4-deliver-deck.is-flash .c4-deliver-empty {
  border-color: var(--c4-accent);
}

/* Waiting-time live activity feed & companion controls */
.c4-root .c4-live-feed {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--c4-edge);
}
.c4-root .c4-live-feed-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.c4-root .c4-live-feed-row {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  line-height: 1.4;
  color: color-mix(in srgb, var(--c4-text) 84%, var(--c4-muted));
}
.c4-root .c4-live-feed-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--c4-faint);
  flex: none;
}
.c4-root .c4-live-feed-row[data-status="running"] .c4-live-feed-dot {
  background: var(--c4-accent);
}
.c4-root .c4-live-feed-row[data-status="done"] .c4-live-feed-dot {
  background: var(--c4-ok);
}
.c4-root .c4-live-feed-row[data-status="waiting"] .c4-live-feed-dot {
  background: var(--c4-warn);
}
.c4-root .c4-live-feed-row[data-status="failed"] .c4-live-feed-dot {
  background: var(--c4-danger);
}
.c4-root .c4-live-feed-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-live-feed-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.c4-root .c4-live-action-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 26px;
  padding: 3px 10px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-well);
  color: var(--c4-text);
  font-size: 11px;
  white-space: nowrap;
}
.c4-root .c4-live-action-btn:hover {
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
}
.c4-root .c4-live-action-btn.is-warn {
  border-color: var(--c4-warn);
  background: var(--c4-warn-soft);
  color: var(--c4-warn);
}

.c4-root .c4-welcome-tiers {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
  max-width: 440px;
  margin-top: 14px;
}
.c4-root .c4-tier-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 10px 12px;
  text-align: left;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  color: var(--c4-text);
  min-width: 0;
}
.c4-root .c4-tier-card:hover {
  border-color: var(--c4-accent-edge);
  background: var(--c4-wash);
}
.c4-root .c4-tier-card[aria-checked="true"][data-autonomy="collab"] {
  border-color: var(--c4-accent);
  background: var(--c4-soft);
}
.c4-root .c4-tier-card[aria-checked="true"][data-autonomy="away"] {
  border-color: var(--c4-warn);
  background: var(--c4-warn-soft);
}
.c4-root .c4-tier-title {
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.35;
  color: var(--c4-text);
}
.c4-root .c4-tier-card[aria-checked="true"][data-autonomy="collab"] .c4-tier-title {
  color: var(--c4-accent);
}
.c4-root .c4-tier-card[aria-checked="true"][data-autonomy="away"] .c4-tier-title {
  color: var(--c4-warn);
}
.c4-root .c4-tier-desc {
  font-size: 11px;
  line-height: 1.35;
  color: color-mix(in srgb, var(--c4-text) 78%, var(--c4-muted));
}
.c4-root .c4-live-pulse-bar {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-text);
  font-size: 11.5px;
}
@keyframes c4-pulse-opacity {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
.c4-root .c4-live-pulse-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--c4-accent);
  flex: none;
  animation: c4-pulse-opacity 1.4s ease-in-out infinite;
}
.c4-root .c4-live-pulse-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-live-pulse-time {
  flex: none;
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--c4-accent);
}
.c4-root .c4-live-nudges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.c4-root .c4-live-nudge-chip {
  min-height: 24px;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  color: color-mix(in srgb, var(--c4-text) 84%, var(--c4-muted));
  font-size: 11px;
  white-space: nowrap;
}
.c4-root .c4-live-nudge-chip:hover {
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent);
}

@container (max-width: 400px) {
  .c4-root .c4-head {
    gap: 4px;
    padding: 6px 8px;
  }
  .c4-root .c4-head-brand {
    gap: 4px;
  }
  .c4-root .c4-head-ver {
    padding: 1px 4px;
    font-size: 11px;
  }
  .c4-root .c4-head .cui-star-icon-btn {
    width: 22px;
    height: 22px;
  }
  .c4-root .c4-head-mark {
    width: 20px;
    height: 20px;
  }
  .c4-root .c4-head button {
    min-width: 26px;
    min-height: 26px;
    padding: 3px;
  }
  .c4-root .c4-autonomy .c4-autonomy-btn {
    padding: 2px 5px;
    font-size: 11px;
  }
  .c4-root .c4-welcome-tiers {
    grid-template-columns: 1fr;
  }
}
.c4-root[data-motion="still"] .c4-progress-fill[data-indeterminate="1"] {
  transform: translateX(0) scaleX(0.38);
  opacity: 0.72;
}

.c4-root {
  --c4-tempo: 2.4s;
  --c4-haze: color-mix(in srgb, var(--c4-accent) 9%, transparent);
  --c4-glint: color-mix(in srgb, var(--c4-accent) 38%, transparent);
  --c4-depth: color-mix(in srgb, var(--c4-text) 7%, transparent);
}
.c4-root .c4-stage-head-copy p { overflow-wrap: anywhere; }
.c4-root .c4-stage-head-copy [data-alert="true"] { color: var(--c4-warn); font-weight: 600; }
.c4-root .c4-instruments { display: grid; gap: 14px; align-items: center; grid-template-columns: minmax(0,1fr); }
.c4-root .c4-stage-card { container: stage / inline-size; }
.c4-root .c4-topo { box-sizing: border-box; padding: 4px; }

.c4-root .c4-topo-svg { max-height: 188px; }
.c4-root .c4-route-pill { fill: var(--c4-surface-elev); stroke: var(--c4-edge-strong); stroke-width: 0.9; pointer-events: none; }
.c4-root :is(.c4-link,.c4-route-tag):not([data-flow=""]) .c4-route-pill { stroke: color-mix(in srgb,var(--route) 46%,var(--c4-edge-strong)); }
.c4-root .c4-route-tag.is-clickable { pointer-events: auto; cursor: pointer; }
.c4-root .c4-route-label { fill: var(--c4-muted); font-size: 11px; font-weight: 500; pointer-events: none; }
.c4-root .c4-topo-port { fill: var(--c4-surface); stroke: var(--c4-edge-strong); stroke-width: 1.1; pointer-events: none; }
.c4-root .c4-topo-port.is-active { fill: var(--route,var(--c4-accent)); stroke: var(--c4-surface); stroke-width: 1; }
.c4-root .c4-topo-hub-arc { fill: none; stroke: var(--c4-accent); stroke-width: 1.8; stroke-linecap: round; pointer-events: none; transform-origin: 180px 114px; opacity: 0.88; }
.c4-root .c4-topo-hub.is-away .c4-topo-hub-arc { stroke: var(--c4-warn); }
.c4-root .c4-node-live-dot { fill: var(--route,var(--c4-accent)); pointer-events: none; }
.c4-root .c4-node-live-halo { fill: none; stroke: var(--route,var(--c4-accent)); stroke-width: 1.2; opacity: 0.5; pointer-events: none; transform-box: fill-box; transform-origin: center; }

.c4-root [data-flow],.cui-routes [data-flow] { --route: var(--cui-accent,var(--c4-accent)); --speed: 1.5s; --pattern: 14 36; }
:is(.c4-root,.cui-routes) [data-flow="working"] { --speed: 1.75s; --pattern: 12 38; }
:is(.c4-root,.cui-routes) [data-flow="review"] { --route: color-mix(in srgb,var(--cui-accent,var(--c4-accent)) 52%,var(--cui-red,var(--c4-danger))); --pattern: 16 34; --speed: 1.35s; }
:is(.c4-root,.cui-routes) [data-flow="inquiry"] { --route: var(--c4-warn); --pattern: 12 38; --speed: 1.25s; }
:is(.c4-root,.cui-routes) [data-flow="dispatch"] { --pattern: 12 18 6 14; --speed: 1.05s; }
:is(.c4-root,.cui-routes) [data-flow="worker"] { --pattern: 8 17; --speed: 1.65s; }
:is(.c4-root,.cui-routes) [data-flow="harness"] { --route: var(--cui-amber,var(--c4-warn)); --pattern: 8 10 8 24; --speed: 1.25s; }
:is(.c4-root,.cui-routes) :is([data-flow="receive"],[data-flow="send"],[data-flow="deliver"]) { --route: var(--cui-green,var(--c4-ok)); --pattern: 18 32; --speed: 1.15s; }
.c4-root .c4-topo-node[data-tone="active"] rect { stroke: var(--route); fill: color-mix(in srgb,var(--route) 9%,var(--c4-surface)); }
.c4-root .c4-link:not([data-flow=""]) .c4-topo-edge { stroke: color-mix(in srgb,var(--route) 62%,var(--c4-surface)); opacity: .72; }
.c4-root :is(.c4-link,.c4-route-tag):not([data-flow=""]) .c4-route-label { fill: var(--c4-text); }
.cui-routes { flex: none; display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,260px),1fr)); gap: 3px 8px; margin: 6px 0 10px; }
.cui-routes button {
  display: grid; align-items: center; grid-template-columns: 3.5em minmax(18px,1fr) 5em auto;
  text-align: left; gap: 1px 5px; padding: 6px 8px; min-width: 0; cursor: pointer;
  background: var(--cui-well); border: 1px solid transparent; border-radius: 7px;
  color: var(--cui-text); font-size: 12px; line-height: 1.4;
}
.cui-routes button:hover,.cui-routes button:focus-visible { border-color: var(--route); }
.cui-routes button span:last-of-type,.cui-routes button small { color: var(--cui-muted); }
.cui-routes button small { grid-column: 1/-1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 11px; }
.cui-routes svg { width: 100%; max-height: 14px; stroke: var(--cui-muted); fill: none; stroke-width: 1.5; }
.cui-routes button[data-tone="active"] { background: color-mix(in srgb,var(--route) 9%,var(--cui-card)); }
.cui-routes button[data-tone="active"] svg { stroke: var(--route); }
.cui-routes button[data-tone="active"] span:last-of-type { color: var(--cui-text); font-weight: 600; }
.c4-root .c4-transit,
.c4-root .c4-transit-core,
.cui-routes .c4-transit { display: none; pointer-events: none; stroke-linecap: round; }
:is(.c4-root,.cui-routes) [data-flow] .c4-transit { stroke: var(--route); stroke-dasharray: var(--pattern); stroke-width: 2.8; opacity: .92; filter: drop-shadow(0 0 2px var(--route)); }
.c4-root [data-flow] .c4-transit-core { stroke: color-mix(in srgb,var(--c4-text) 78%,var(--route)); stroke-dasharray: 4 46; stroke-width: 1.5; opacity: .96; }
@media (prefers-reduced-motion: no-preference) {
  :is(.c4-root,.cui-routes) [data-flow] .c4-transit { display: inline; animation: c4-transit var(--speed) linear infinite; }
  .c4-root [data-flow] .c4-transit-core { display: inline; animation: c4-transit var(--speed) linear infinite; }
}
[data-motion="still"] :is(.c4-transit,.c4-transit-core,.dnb-squad-link-pulse) { display: none !important; }
[data-motion="still"] :is(.c4-topo-hub-arc,.c4-topo-hub-bg,.c4-node-live-halo,.dnb-squad-link-path-active) { animation: none !important; }
@media (prefers-reduced-motion: reduce) {
  .dnb-squad-link-pulse { display: none; }
}

.c4-root .c4-instruments { gap: 10px; }
.c4-root .c4-topo { position: relative; }
.c4-root .c4-topo .c4-map-size {
  position: absolute; top: 5px; right: 5px; display: grid; place-items: center;
  width: 30px; height: 30px; border-radius: 8px; color: var(--c4-muted);
  background: var(--c4-surface); border: 1px solid var(--c4-edge); cursor: pointer;
}
.c4-root .c4-topo .c4-map-size:hover { background: var(--c4-soft); color: var(--c4-accent); }
.c4-root .c4-map-dialog {
  width: min(820px,92vw); max-height: 85vh; margin: auto; padding: 14px; box-sizing: border-box;
  color: var(--c4-text); background-color: var(--c4-surface-elev); background-image: none;
  border-radius: 16px; border: 1px solid var(--c4-edge-strong);
}
.c4-root .c4-map-dialog::backdrop { background: color-mix(in srgb,CanvasText 28%,transparent); }
.c4-root .c4-map-dialog .c4-topo-svg { max-height: 65vh; }
.c4-root .c4-map-title { display: flex; justify-content: space-between; align-items: center; font-size: 15px; font-weight: 600; }
.c4-root .c4-map-title button { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; border: 0; background: var(--c4-wash); color: var(--c4-text); cursor: pointer; }
.c4-root .c4-stage-card .c4-pipeline-label { font-size: 13px; }
.c4-root .c4-stage-card .c4-stat-v { font-size: 17px; }
.c4-root .c4-stage-card .c4-stat-k,.c4-root .c4-stage-card .c4-dur-row { font-size: 12px; }
.c4-root .c4-stage-card .c4-dur-label { color: var(--c4-text); }
.c4-root .c4-quiet-log { font-size: 12px; color: var(--c4-muted); line-height: 1.8; }
.c4-root .c4-quiet-log summary { cursor: pointer; width: fit-content; padding: 3px 0; }
.c4-root .c4-quiet-log summary:hover { color: var(--c4-accent); }
.c4-root .c4-quiet-log > div { padding-left: 14px; border-left: 1px solid var(--c4-edge); }
@container stage (max-width: 580px) {
  .c4-root .c4-topo { padding-top: 34px; }
}
@container stage (min-width: 480px) {
  .c4-root .c4-dur-bars { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 5px 18px; padding-top: 7px; }
  .c4-root .c4-dur-row { grid-template-columns: minmax(0,32%) minmax(0,1fr) max-content; }
  .c4-root .c4-dur-row:only-child { grid-column: 1/-1; }
  .c4-root .c4-stage-card .c4-stat-chip { flex-direction: row; gap: 8px; flex-wrap: wrap; }
  .c4-root .c4-stage-card .c4-metrics { row-gap: 5px; }
}
@media (prefers-reduced-motion: no-preference) {
  .c4-root:not([data-motion="still"]) .c4-map-dialog[open] { animation: c4-enter .2s ease-out; }
}
.c4-root .c4-metrics-stats { grid-template-columns: 1.6fr 1fr 1fr; min-width: min(100%,190px); }
.c4-root .c4-stat-chip { padding: 7px 2px; border-radius: min(10px,var(--c4-radius-card)); }
.c4-root .c4-stat-v { font-size: 15px; font-weight: 600; overflow-wrap: anywhere; max-width: 100%; }
.c4-root .c4-dur-bars { min-width: 0; row-gap: 7px; padding-top: 9px; }
.c4-root .c4-dur-row { grid-template-columns: minmax(0,30%) minmax(0,1fr) max-content; }
.c4-root .c4-dur-fill { background: linear-gradient(90deg,var(--c4-accent-edge),var(--c4-accent)); }
.c4-root .c4-dur-row[data-running="true"] .c4-dur-fill,
.c4-root .c4-pipeline-rail[data-state="active"] {
  background: linear-gradient(100deg,var(--c4-accent) 30%,var(--c4-surface) 50%,var(--c4-accent) 70%) 100% 0 / 260% 100%;
}
.c4-root button.c4-pipeline-step {
  appearance: none; background: transparent; border: 0; color: inherit; font: inherit;
  padding: 4px 3px; border-radius: 6px; cursor: pointer;
}
.c4-root button.c4-pipeline-step:is(:hover,:focus-visible,[aria-expanded="true"]) {
  background: var(--c4-soft); box-shadow: inset 0 0 0 1px var(--c4-accent-edge);
}
.c4-root .c4-inspect {
  max-height: 9em; overflow: auto; overflow-wrap: anywhere; font-size: 12px; line-height: 1.75;
  background: var(--c4-well); color: var(--c4-text); border-inline-start: 2px solid var(--c4-accent);
  padding: 6px 12px; border-radius: 0 6px 6px 0;
}
.c4-root .c4-inspect > div + div { border-top: 1px solid var(--c4-edge); }
.c4-root .c4-topo-svg:has([data-lit="true"]) :is(.c4-link,.c4-topo-node,.c4-topo-hub):not([data-lit="true"]) { opacity: .32; }
.c4-root .c4-link[data-lit="true"] .c4-topo-edge, .c4-root .c4-topo-node[data-lit="true"] rect {
  stroke: var(--c4-accent); stroke-width: 2.2;
}
.c4-root .c4-link { pointer-events: none; }
.c4-root[data-c4-page="1"] .c4-stage-head-copy h2 { font-size: 19px; line-height: 1.4; font-weight: 600; }
.c4-root[data-c4-page="1"] .c4-stage-head-copy p { margin-top: 4px; font-size: 13px; color: var(--c4-text); }
.c4-root[data-c4-page="1"] .c4-stage-head { container: command / inline-size; }
@container command (min-width: 538px) {
  .c4-root .c4-stage-head-copy { display: flex; align-items: baseline; gap: 16px; }
  .c4-root .c4-stage-head-copy h2 { flex: none; }
}
@container stage (min-width: 538px) {
  .c4-root .c4-live-feed { display: grid; grid-template-columns: 1fr auto; align-items: center; }
  .c4-root .c4-live-feed-list { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 5px 16px; }
  .c4-root :is(.c4-live-feed-list,.c4-live-pulse-bar) { grid-column: 1 / -1; }
  .c4-root .c4-live-feed-actions { grid-column: 2; }
  .c4-root .c4-live-feed-row { min-width: 0; }


  .c4-root .c4-metrics { gap: 8px; }
  .c4-root .c4-metrics-stats { min-width: 178px; }
}
@container (max-width: 420px) {
  .c4-root .c4-pipeline-step { flex-direction: column; flex: 1 1 0; text-align: center; }
  .c4-root .c4-pipeline-rail { flex: 0 1 12px; min-width: 0; }
  .c4-root .c4-pipeline-label { white-space: normal; overflow-wrap: anywhere; }
  .c4-root .c4-pipeline-track { align-items: flex-start; }
  .c4-root .c4-pipeline-rail { margin-top: 13px; }
}
.c4-root[data-c4-page="1"] .c4-stage-card { box-shadow: 0 8px 24px -10px var(--c4-depth); }
.c4-root[data-cui-theme="class"] .c4-stage-card { border-top: 2px solid var(--c4-accent); }
.c4-root[data-cui-theme="class"] .c4-topo { border-color: transparent; background: radial-gradient(ellipse,var(--c4-haze),transparent 72%); }
.c4-root[data-cui-theme="class"] .c4-stat-chip { background: transparent; border: 0; border-left: 1px solid var(--c4-edge); border-radius: 0; }
.c4-root[data-cui-theme="class"] .c4-stat-v { font-family: var(--c4-font-sans); }
.c4-root[data-cui-theme="slate"] { --c4-tempo: 1.6s; }
.c4-root[data-cui-theme="slate"] :is(.c4-flow-page,.c4-topo) {
  background-image: linear-gradient(var(--c4-haze) 1px,transparent 1px),linear-gradient(90deg,var(--c4-haze) 1px,transparent 1px);
  background-size: 22px 22px;
}
.c4-root[data-cui-theme="slate"] .c4-topo { background-size: 12px 12px; }
.c4-root[data-cui-theme="slate"] .c4-dur-track { border-radius: 0; mask-image: repeating-linear-gradient(90deg,currentColor 0 6px,transparent 6px 8px); }
.c4-root[data-cui-theme="slate"] .c4-transit { stroke-linecap: butt; stroke-width: 2.6; }
.c4-root[data-cui-theme="slate"] .c4-transit-core { stroke-linecap: butt; }
.c4-root[data-cui-theme="linen"] { --c4-tempo: 3.6s; }
.c4-root[data-cui-theme="linen"] .c4-flow-page {
  background-image: repeating-linear-gradient(112deg,transparent 0 3px,color-mix(in srgb,var(--c4-text) 2%,transparent) 3px 4px);
}
.c4-root[data-cui-theme="linen"] .c4-topo {
  background-image: repeating-linear-gradient(transparent 0 23px,var(--c4-haze) 23px 24px);
  border-block: 3px double var(--c4-accent-edge); border-inline: 0; border-radius: 0;
}
.c4-root[data-cui-theme="linen"] :is(.c4-pipeline-label,.c4-topo-title,.c4-topo-hub-title) { font-family: var(--c4-font-title); letter-spacing: .06em; }
.c4-root[data-cui-theme="linen"] .c4-link .c4-topo-edge { stroke-width: 1.2; stroke-dasharray: 2 4; }
.c4-root[data-cui-theme="linen"] [data-flow] { --speed: 2.1s; }
.c4-root[data-cui-theme="linen"] .c4-dur-track { height: 3px; }
.c4-root[data-cui-theme="glass"] { --c4-tempo: 3s; }
.c4-root[data-cui-theme="glass"] :is(.c4-flow-page,.c4-topo) {
  background-image: radial-gradient(ellipse at 10% 0%,var(--c4-glint),transparent 56%),radial-gradient(ellipse at 95% 95%,var(--c4-ok-soft),transparent 56%);
}
.c4-root[data-cui-theme="glass"] :is(.c4-stage-card,.c4-stat-chip,.c4-topo) {
  box-shadow: inset 0 1px 0 var(--c4-surface),0 12px 28px -10px var(--c4-glint);
}
.c4-root[data-cui-theme="glass"] .c4-link .c4-topo-edge.is-active { stroke-width: 2; stroke: color-mix(in srgb,var(--route,var(--c4-accent)) 68%,var(--c4-surface)); }
.c4-root[data-cui-theme="prism"] { --c4-tempo: 1.95s; }
.c4-root[data-cui-theme="prism"] :is(.c4-flow-page,.c4-topo) {
  background-image: radial-gradient(circle at 17px 20px,var(--c4-glint) 1px,transparent 1.4px),
    radial-gradient(circle at 9px 5px,var(--c4-edge-strong) .7px,transparent 1px),
    conic-gradient(from 40deg at 50% 52%,var(--c4-haze),transparent,var(--c4-ok-soft),transparent,var(--c4-haze));
  background-size: 71px 59px,43px 37px,100% 100%;
}
.c4-root[data-cui-theme="prism"] :is(.c4-topo-hub-bg,.c4-transit,.c4-topo-node[data-tone="active"] rect) { filter: drop-shadow(0 0 4px var(--c4-glint)); }
.c4-root[data-cui-theme="prism"] .c4-dur-fill { background-color: var(--c4-accent); box-shadow: 0 0 9px var(--c4-glint); }
.c4-root[data-cui-theme="prism"] .c4-pipeline-node { border-radius: 3px; }
@keyframes c4-transit { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -100; } }
@keyframes c4-topo-ripple { 0% { transform: scale(0.96); opacity: 0.68; } 85% { transform: scale(1.36); opacity: 0; } 100% { transform: scale(1.36); opacity: 0; } }
@keyframes c4-node-beacon { 0% { transform: scale(0.8); opacity: 0.72; } 100% { transform: scale(1.85); opacity: 0; } }
@keyframes c4-hub-breathe { 0%, 100% { opacity: 0.92; } 50% { opacity: 1; } }
@keyframes c4-sweep { to { background-position: -60% 0; } }
@media (prefers-reduced-motion: no-preference) {

  .c4-root:not([data-motion="still"]) :is(.c4-stage-card,.c4-inspect) { animation: c4-enter .24s ease-out; }
  .c4-root:not([data-motion="still"]) :is(.c4-link,.c4-topo-node,.c4-pipeline-step,.c4-dur-fill,.c4-ring-fg) {
    transition: width .45s ease, opacity .18s ease, background-color .18s ease, stroke-dashoffset .48s ease;
  }
  .c4-root:not([data-motion="still"]) :is(.c4-dur-row[data-running="true"] .c4-dur-fill,.c4-pipeline-rail[data-state="active"]) {
    animation: c4-sweep var(--c4-tempo) linear infinite;
  }
}
@container (max-width: 879px) {
  .c4-root[data-c4-page="1"] .c4-page-chat,
  .c4-root[data-c4-page="1"] .c4-page-stage { height: auto; flex: none; }
  .c4-root[data-c4-page="1"] .c4-page-chat .c4-feed { max-height: 44vh; }
}
`
