// @ts-check
export const C4_STYLE_TELEMETRY = `
.c4-tel-wrap {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
}
.c4-tel-wrap[data-variant="inline"] {
  padding-top: 8px;
  border-top: 1px solid var(--c4-edge);
}
.c4-tel-wrap[data-variant="compact"] {
  padding-top: 6px;
  border-top: 1px solid var(--c4-edge);
}
.c4-tel-bar {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 10px;
  width: 100%;
  min-width: 0;
  min-height: 30px;
  padding: 4px 6px;
  border: 0;
  border-radius: var(--c4-radius-btn);
  background: transparent;
  color: var(--c4-muted);
  font-size: 11.5px;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  transition: background-color 140ms ease, color 140ms ease;
}
.c4-tel-bar:hover,
.c4-tel-wrap[data-open="1"] .c4-tel-bar {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-tel-bar:focus-visible {
  outline: 1px solid var(--c4-accent-edge);
  outline-offset: 1px;
}
.c4-tel-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  white-space: nowrap;
}
.c4-tel-ring-svg {
  width: 16px;
  height: 16px;
  flex: none;
  display: block;
  transform: rotate(-90deg);
}
.c4-tel-ring-bg {
  fill: none;
  stroke: var(--c4-edge-strong);
  stroke-width: 2;
}
.c4-tel-ring-fg {
  fill: none;
  stroke: var(--c4-accent);
  stroke-width: 2;
  stroke-linecap: round;
}
.c4-tel-ring-svg[data-tone="warn"] .c4-tel-ring-fg {
  stroke: var(--c4-warn);
}
.c4-tel-pct {
  color: var(--c4-text);
  font-weight: 500;
  font-size: 11.5px;
}
.c4-tel-bar[data-tone="warn"] .c4-tel-pct {
  color: var(--c4-warn);
}
.c4-tel-mini-track {
  position: relative;
  display: inline-flex;
  align-items: stretch;
  width: 52px;
  height: 4px;
  border-radius: 999px;
  flex: none;
  overflow: visible;
  background: color-mix(in srgb, var(--c4-text) 10%, transparent);
}
.c4-tel-mini-track > span:first-child {
  border-top-left-radius: 999px;
  border-bottom-left-radius: 999px;
}
.c4-tel-mini-wm {
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 1.5px;
  border-radius: 1px;
  background: var(--c4-warn);
  pointer-events: none;
}
.c4-tel-ctx-brief {
  color: var(--c4-muted);
  font-size: 11px;
}
.c4-tel-sep {
  width: 1px;
  height: 11px;
  flex: none;
  background: var(--c4-edge-strong);
}
.c4-tel-metric {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  white-space: nowrap;
}
.c4-tel-ico {
  flex: none;
  opacity: 0.78;
}
.c4-tel-val {
  color: var(--c4-text);
  font-size: 11.5px;
}
.c4-tel-warm-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  flex: none;
  background: var(--c4-ok);
}
.c4-tel-bar[data-billed="1"] .c4-tel-cost-chip {
  min-width: 0;
  flex: 0 1 auto;
}
.c4-tel-cost-chip strong {
  overflow: hidden;
  text-overflow: ellipsis;
}
@container (max-width: 405px) {
  .c4-tel-bar[data-billed="1"] .is-cache {
    display: none;
  }
  .c4-tel-caret-text {
    display: none;
  }
}
.c4-tel-cost-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--c4-ok) 28%, var(--c4-edge));
  background: color-mix(in srgb, var(--c4-ok) 11%, transparent);
  color: var(--c4-text);
  font-size: 11px;
  line-height: 1.35;
  white-space: nowrap;
}
.c4-tel-cost-chip strong {
  color: var(--c4-ok);
  font-weight: 500;
}
.c4-tel-cost-sub {
  color: var(--c4-muted);
  font-size: 11px;
}
.c4-tel-summary {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--c4-faint);
  font-size: 11px;
  text-align: right;
}
.c4-tel-caret {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
  color: var(--c4-muted);
  font-size: 11px;
  white-space: nowrap;
}
.c4-tel-bar:hover .c4-tel-caret,
.c4-tel-wrap[data-open="1"] .c4-tel-caret {
  color: var(--c4-accent);
}
.c4-tel-chevron {
  flex: none;
  transition: transform 160ms ease;
}
.c4-tel-wrap[data-open="1"] .c4-tel-chevron {
  transform: rotate(180deg);
}
@container stage (max-width: 640px) {
  .c4-tel-summary {
    display: none;
  }
}
@container stage (max-width: 560px) {
  .c4-tel-cost-sub {
    display: none;
  }
}
@container (max-width: 580px) {
  .c4-tel-summary {
    display: none;
  }
}
@container (max-width: 520px) {
  .c4-tel-cost-sub {
    display: none;
  }
}
@container stage (max-width: 470px) {
  .c4-tel-ctx-brief,
  .c4-tel-cost-sub {
    display: none;
  }
}
@container (max-width: 440px) {
  .c4-tel-ctx-brief {
    display: none;
  }
}
@container stage (max-width: 390px) {
  .c4-tel-mini-track,
  .c4-tel-caret-text,
  .c4-tel-sep {
    display: none;
  }
  .c4-tel-bar {
    gap: 8px;
  }
}
@container (max-width: 380px) {
  .c4-tel-mini-track,
  .c4-tel-caret-text,
  .c4-tel-sep {
    display: none;
  }
  .c4-tel-bar {
    gap: 8px;
  }
}
.c4-tel-wrap[data-variant="compact"] .c4-tel-summary,
.c4-tel-wrap[data-variant="compact"] .c4-tel-cost-sub,
.c4-tel-wrap[data-variant="compact"] .c4-tel-ctx-brief,
.c4-tel-wrap[data-variant="compact"] .c4-tel-mini-track,
.c4-tel-wrap[data-variant="compact"] .c4-tel-caret-text,
.c4-tel-wrap[data-variant="compact"] .c4-tel-sep {
  display: none;
}
.c4-tel-wrap[data-variant="compact"] .c4-tel-bar {
  gap: 8px;
  padding: 3px 4px;
}
.c4-tel-cockpit {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 12px;
  min-width: 0;
  max-width: 100%;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: color-mix(in srgb, var(--c4-well) 65%, transparent);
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
  cursor: pointer;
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
  white-space: nowrap;
  flex-shrink: 0;
}
.c4-tel-ctx-rem[data-exceeded="1"] {
  color: var(--c4-warn);
}
.c4-tel-ctx-track {
  position: relative;
  display: flex;
  width: 100%;
  height: 6px;
  border-radius: 999px;
  overflow: visible;
  background: color-mix(in srgb, var(--c4-text) 10%, transparent);
}
.c4-tel-ctx-track > span:first-child {
  border-top-left-radius: 999px;
  border-bottom-left-radius: 999px;
}
.c4-tel-seg-sys, .c4-tel-dot.is-sys {
  background: color-mix(in srgb, var(--c4-muted) 80%, transparent);
}
.c4-tel-seg-tools, .c4-tel-dot.is-tools {
  background: var(--c4-warn);
}
.c4-tel-seg-msg, .c4-tel-dot.is-msg {
  background: var(--c4-accent);
}
.c4-tel-seg-other, .c4-tel-dot.is-other {
  background: color-mix(in srgb, var(--c4-accent) 42%, var(--c4-muted));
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
  flex-shrink: 0;
}
.c4-tel-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.c4-tel-kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 6px;
  min-width: 0;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: color-mix(in srgb, var(--c4-surface) 70%, transparent);
}
.c4-tel-kpi-k {
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-tel-kpi-v {
  font-size: 14px;
  font-weight: 500;
  letter-spacing: -0.01em;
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
.c4-tel-billing {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 9px;
  min-width: 0;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: color-mix(in srgb, var(--c4-surface) 70%, transparent);
}
.c4-tel-billing-title {
  display: inline-flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 3px 9px;
}
.c4-tel-amount {
  color: var(--c4-text);
  font-size: 16px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.c4-tel-billing.is-billing .c4-tel-amount {
  color: var(--c4-ok);
}
.c4-tel-setting {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  flex-wrap: wrap;
  font-size: 11px;
}
.c4-tel-setting > span {
  color: var(--c4-muted);
}
.c4-tel-setting + .c4-tel-setting { margin-inline-end: auto; }
.c4-tel-controls .c4-tel-ctrl-row:first-child {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(108px, 100%), 1fr));
}
.c4-tel-ctrl-row:first-child .c4-tel-btn {
  cursor: pointer;
  justify-content: center;
  min-height: 30px;
  font-size: 11px;
}
.c4-tel-billing-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.c4-tel-billing-title {
  font-size: 11px;
  font-weight: 500;
  color: var(--c4-muted);
}
.c4-tel-billing-badges {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.c4-tel-billing-pill {
  font-size: 11px;
  line-height: 1.3;
  padding: 1px 6px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge);
  background: color-mix(in srgb, var(--c4-well) 60%, transparent);
  color: var(--c4-muted);
  white-space: nowrap;
}
.c4-tel-billing-pill.is-plan {
  border-color: color-mix(in srgb, var(--c4-accent) 28%, var(--c4-edge));
  background: color-mix(in srgb, var(--c4-accent) 10%, transparent);
  color: var(--c4-accent);
}
.c4-tel-billing-pill.is-hit {
  color: var(--c4-text);
}
.c4-tel-mix-track {
  display: flex;
  align-items: stretch;
  width: 100%;
  height: 5px;
  border-radius: 999px;
  overflow: hidden;
  gap: 1px;
  background: color-mix(in srgb, var(--c4-text) 10%, transparent);
}
.c4-tel-mix-in, .c4-tel-mix-dot.is-in {
  background: var(--c4-accent);
}
.c4-tel-mix-cache, .c4-tel-mix-dot.is-cache {
  background: var(--c4-ok);
}
.c4-tel-mix-out, .c4-tel-mix-dot.is-out {
  background: var(--c4-warn);
}
.c4-tel-billing-legend {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-tel-billing-items {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.c4-tel-billing-items span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
.c4-tel-mix-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}
.c4-tel-billing-total {
  font-size: 11px;
  color: var(--c4-faint);
  white-space: nowrap;
}
.c4-tel-spark-box {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 7px 8px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: color-mix(in srgb, var(--c4-surface) 70%, transparent);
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
  max-width: 100%;
  flex-wrap: wrap;
}
.c4-tel-seg-tabs button, .c4-tel-policy-seg button, .c4-tel-effort-seg button {
  border: 0;
  background: transparent;
  color: var(--c4-muted);
  font-size: 11px;
  padding: 5px 8px;
  line-height: 1.2;
  cursor: pointer;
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
  background: color-mix(in srgb, var(--c4-surface) 70%, transparent);
  color: var(--c4-text);
  font-size: 11px;
  line-height: 1.2;
  cursor: pointer;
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
  background: color-mix(in srgb, var(--c4-surface) 70%, transparent);
  color: var(--c4-text);
  font-size: 11px;
  padding: 0 6px;
}
`

export const CSS_MODEL_PRICES = `
.chief-prices {
  font-size: 12px;
  font-weight: 400;
  line-height: 1.55;
  min-width: 0;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
  color: var(--c4-text, var(--cui-text, inherit));
}
.chief-prices summary { padding: 6px 0; cursor: pointer; }
.chief-prices summary span { margin-inline-start: 8px; }
.chief-prices summary span, .chief-prices p { color: var(--c4-muted, var(--cui-muted, inherit)); }
.chief-prices p { font-size: 11px; margin: 4px 0; }
.chief-prices .chief-price-block { border-top: 1px solid var(--c4-edge, var(--cui-border, currentColor)); padding: 8px 0; }
.chief-prices .chief-price-grid { display: grid; gap: 6px; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 5px 0; }
.chief-prices :is(.chief-price-line,.chief-price-columns) {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.55fr) minmax(0, .75fr) minmax(0, 1fr);
  gap: 4px; margin: 4px 0;
}
.chief-prices .chief-price-columns { font-size: 11px; color: var(--c4-muted, var(--cui-muted, inherit)); margin-top: 8px; }
.chief-prices :is(.chief-price-line,.chief-price-columns) span:not(:first-child) { text-align: end; }
.chief-prices strong { display: block; font-size: 14px; font-weight: 500; }
.chief-prices input { width: 100%; min-width: 0; box-sizing: border-box; font: inherit; background: transparent; color: inherit; border: 1px solid var(--c4-edge-strong, var(--cui-border, currentColor)); padding: 5px; border-radius: 5px; }
.chief-prices .chief-price-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
.chief-prices :is(input,summary,button):focus-visible { outline: 2px solid var(--c4-accent, var(--cui-accent)); outline-offset: -2px; }
`
