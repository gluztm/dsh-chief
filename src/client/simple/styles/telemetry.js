// @ts-check
export const C4_STYLE_TELEMETRY = `
.c4-tel-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}
.c4-tel-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  max-width: 100%;
  min-width: 0;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  color: var(--c4-muted);
  font-size: 11px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  transition: border-color 140ms ease, color 140ms ease;
}
.c4-tel-pill:hover {
  border-color: var(--c4-edge-strong);
  color: var(--c4-text);
}
.c4-tel-pill[data-tone="warn"] {
  border-color: color-mix(in srgb, var(--c4-warn) 55%, var(--c4-edge));
  color: var(--c4-warn);
}
.c4-tel-mini-bar {
  display: inline-flex;
  width: 34px;
  height: 5px;
  border-radius: 999px;
  overflow: hidden;
  background: color-mix(in srgb, var(--c4-text) 12%, transparent);
  flex-shrink: 0;
}
.c4-tel-mini-bar i {
  display: block;
  height: 100%;
}
.c4-tel-mini-bar .is-sys, .c4-tel-seg-sys, .c4-tel-dot.is-sys {
  background: color-mix(in srgb, var(--c4-muted) 80%, transparent);
}
.c4-tel-mini-bar .is-tools, .c4-tel-seg-tools, .c4-tel-dot.is-tools {
  background: var(--c4-warn);
}
.c4-tel-mini-bar .is-msg, .c4-tel-seg-msg, .c4-tel-dot.is-msg {
  background: var(--c4-accent);
}
.c4-tel-pill-num {
  color: var(--c4-text);
  overflow: hidden;
  text-overflow: ellipsis;
}
.c4-tel-pill-sep {
  color: var(--c4-faint);
}
.c4-tel-pill-caret {
  display: inline-flex;
  transition: transform 140ms ease;
}
.c4-tel-wrap[data-open="1"] .c4-tel-pill-caret {
  transform: rotate(180deg);
}
.c4-tel-cockpit {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 11px 12px;
  min-width: 0;
  max-width: 100%;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  color: var(--c4-text);
  font-variant-numeric: tabular-nums;
}
.c4-tel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.c4-tel-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
}
.c4-tel-live-tag {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.c4-tel-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: var(--c4-radius-btn);
  background: transparent;
  color: var(--c4-muted);
}
.c4-tel-close:hover {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-tel-ctx {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.c4-tel-ctx-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  flex-wrap: wrap;
}
.c4-tel-ctx-val {
  color: var(--c4-text);
}
.c4-tel-ctx-rem {
  color: var(--c4-muted);
}
.c4-tel-ctx-rem[data-exceeded="1"] {
  color: var(--c4-warn);
}
.c4-tel-ctx-track {
  position: relative;
  display: flex;
  width: 100%;
  height: 7px;
  border-radius: 999px;
  overflow: visible;
  background: color-mix(in srgb, var(--c4-text) 10%, transparent);
}
.c4-tel-ctx-track > span:first-child {
  border-top-left-radius: 999px;
  border-bottom-left-radius: 999px;
}
.c4-tel-watermark {
  position: absolute;
  top: -3px;
  bottom: -3px;
  width: 2px;
  background: var(--c4-warn);
  border-radius: 2px;
  pointer-events: none;
}
.c4-tel-ctx-legend {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-tel-ctx-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.c4-tel-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}
.c4-tel-kpis {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.c4-tel-kpi {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 6px 8px;
  min-width: 0;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
}
.c4-tel-kpi-k {
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-tel-kpi-v {
  font-size: 13px;
  color: var(--c4-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-tel-kpi small {
  font-size: 11px;
  color: var(--c4-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-tel-spark-box {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 7px 8px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
}
.c4-tel-spark-head, .c4-tel-spark-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-tel-spark-svg {
  width: 100%;
  height: 52px;
  display: block;
}
.c4-tel-spark-area {
  fill: color-mix(in srgb, var(--c4-accent) 16%, transparent);
}
.c4-tel-spark-line {
  fill: none;
  stroke: var(--c4-accent);
  stroke-width: 1.7;
  stroke-linejoin: round;
  stroke-linecap: round;
}
.c4-tel-spark-dot {
  fill: var(--c4-accent);
}
.c4-tel-spark-empty {
  font-size: 11px;
  color: var(--c4-faint);
  padding: 8px 0;
}
.c4-tel-seg-tabs, .c4-tel-policy-seg, .c4-tel-effort-seg {
  display: inline-flex;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-btn);
  overflow: hidden;
  flex-shrink: 0;
}
.c4-tel-seg-tabs button, .c4-tel-policy-seg button, .c4-tel-effort-seg button {
  border: 0;
  background: transparent;
  color: var(--c4-muted);
  font-size: 11px;
  padding: 3px 7px;
  line-height: 1.2;
}
.c4-tel-seg-tabs button[data-active="1"],
.c4-tel-policy-seg button[data-active="1"],
.c4-tel-effort-seg button[data-active="1"] {
  background: var(--c4-soft);
  color: var(--c4-accent);
}
.c4-tel-controls {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.c4-tel-ctrl-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}
.c4-tel-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-text);
  font-size: 11px;
  line-height: 1.2;
}
.c4-tel-btn.is-primary {
  background: var(--c4-soft);
  border-color: var(--c4-accent-edge);
  color: var(--c4-accent);
}
.c4-tel-btn.is-warn {
  background: var(--c4-warn-soft);
  border-color: color-mix(in srgb, var(--c4-warn) 45%, var(--c4-edge));
  color: var(--c4-warn);
}
.c4-tel-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.c4-tel-model-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--c4-muted);
  flex-shrink: 0;
}
.c4-tel-model-select {
  flex: 1;
  min-width: 120px;
  max-width: 100%;
  height: 26px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-text);
  font-size: 11px;
  padding: 0 6px;
}
`
