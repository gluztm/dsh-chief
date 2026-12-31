// @ts-check
export const C4_STYLE_CARDS = `/* Result library, result card & diff integration */
.c4-root .c4-flow .c4-shelf {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0;
  border: 0;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  color: var(--c4-text, var(--cui-text));
  font-size: 14px;
}
.c4-root .c4-shelf-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.c4-root .c4-shelf-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--c4-text);
}
.c4-root .c4-shelf-back {
  min-height: 32px;
  padding: 5px 12px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  color: var(--c4-text);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease;
}
.c4-root .c4-shelf-search {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-well);
  color: var(--c4-text);
  padding: 9px 12px;
  font: inherit;
  font-size: 13.5px;
  transition: background-color 140ms ease, border-color 140ms ease;
}
.c4-root .c4-shelf-search:focus {
  outline: none;
  border-color: var(--c4-accent-edge);
  background: var(--c4-surface);
}
.c4-root .c4-shelf-empty {
  margin: 4px 0;
  font-size: 13px;
  color: var(--c4-muted);
}
.c4-root .c4-shelf-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.c4-root .c4-shelf .c4-entry-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px 4px 4px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  min-width: 0;
  transition: background-color 140ms ease, border-color 140ms ease;
}
.c4-root .c4-shelf .c4-entry-row[data-menu-open="1"],
.c4-root .c4-shelf .c4-entry-row:focus-within {
  background: var(--c4-surface-hover);
  border-color: var(--c4-accent-edge);
}
.c4-root .c4-shelf .c4-entry-row[data-busy="1"] {
  opacity: 0.72;
}
.c4-root .c4-shelf .c4-entry {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  margin: 0;
  padding: 8px 6px 8px 8px;
  background: transparent;
  border: 0;
  border-radius: calc(var(--c4-radius-card) - 2px);
  color: inherit;
  font: inherit;
  font-weight: 400;
  text-align: left;
  cursor: pointer;
  line-height: 1.45;
}
.c4-root .c4-shelf .c4-entry:focus-visible {
  outline: none;
}
.c4-root .c4-shelf .c4-entry-icon {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-accent);
  flex: none;
  transition: background-color 140ms ease, border-color 140ms ease;
}
.c4-root .c4-shelf .c4-entry-row[data-menu-open="1"] .c4-entry-icon,
.c4-root .c4-shelf .c4-entry-row:focus-within .c4-entry-icon {
  background: var(--c4-soft);
  border-color: var(--c4-accent-edge);
}
.c4-root .c4-shelf .c4-entry-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.c4-root .c4-shelf .c4-entry-title {
  color: var(--c4-text);
  font-size: 13.5px;
  font-weight: 500;
  overflow-wrap: anywhere;
}
.c4-root .c4-shelf .c4-entry small {
  display: block;
  color: var(--c4-muted, var(--cui-muted));
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.c4-root .c4-entry time {
  color: var(--c4-muted);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.c4-root .c4-shelf .c4-entry-more {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: var(--c4-radius-btn);
  background: transparent;
  color: var(--c4-muted);
  opacity: 0.48;
  flex: none;
  cursor: pointer;
  transition: opacity 140ms ease, background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}
.c4-root .c4-shelf .c4-entry-row[data-menu-open="1"] .c4-entry-more,
.c4-root .c4-shelf .c4-entry-row:focus-within .c4-entry-more {
  opacity: 1;
}
.c4-root .c4-shelf .c4-entry-more:hover {
  background: var(--c4-wash);
  border-color: var(--c4-edge);
  color: var(--c4-text);
  opacity: 1;
}
.c4-root .c4-shelf .c4-entry-rename {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 8px;
}
.c4-root .c4-shelf .c4-entry-rename-input {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-well);
  color: var(--c4-text);
  font: inherit;
  font-size: 13.5px;
  outline: none;
}
.c4-root .c4-shelf .c4-entry-rename-btn {
  min-height: 30px;
  padding: 0 10px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-text);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
  flex: none;
}
.c4-root .c4-shelf .c4-entry-rename-btn[data-primary="1"] {
  background: var(--c4-primary-bg);
  color: var(--c4-primary-fg);
  border-color: transparent;
}
.c4-root .c4-shelf .c4-entry-rename-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.c4-root .c4-shelf-ctx {
  position: fixed;
  z-index: 260;
  margin: 0;
  inset: auto;
  width: 196px;
  padding: 5px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface-elev);
  color: var(--c4-text);
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-sizing: border-box;
}
.c4-root .c4-shelf-ctx button {
  width: 100%;
  min-height: 32px;
  padding: 6px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--c4-text);
  font: inherit;
  font-size: 13px;
  font-weight: 400;
  display: flex;
  align-items: center;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}
.c4-root .c4-shelf-ctx button svg {
  color: var(--c4-muted);
  flex: none;
}
.c4-root .c4-shelf-ctx button[data-tone="danger"],
.c4-root .c4-shelf-ctx button[data-tone="danger"] svg {
  color: var(--c4-danger);
}
.c4-root .c4-shelf-ctx button[data-confirming="1"] {
  background: var(--c4-danger-soft);
  font-weight: 500;
}
.c4-root .c4-shelf-ctx hr {
  border: 0;
  border-top: 1px solid var(--c4-edge);
  margin: 4px 6px;
}
.c4-root[data-motion="still"] :is(.c4-shelf-back, .c4-shelf-search, .c4-entry-row, .c4-entry-icon, .c4-entry-more, .c4-shelf-ctx button) {
  transition: none;
}
.c4-root .c4-flow .c4-output {
  border: 0;
  padding: 0 2px;
  line-height: 1.65;
}
.c4-root .c4-output .out-row {
  margin: 8px 0;
  gap: 6px;
}
.c4-root .c4-output .out-row strong {
  font-size: 16px;
  font-weight: 500;
  line-height: 1.4;
}
.c4-root .c4-output :is(button, select) {
  border-color: transparent;
  background: transparent;
  min-height: 32px;
  padding: 4px 8px;
  border-radius: var(--c4-radius-btn);
  font-weight: 400;
}
.c4-root .c4-output select {
  background: var(--c4-wash);
}
.c4-root .c4-output .out-segments {
  display: flex;
  gap: 2px;
  align-items: center;
  background: var(--c4-wash);
  padding: 3px;
  border-radius: var(--c4-radius-card);
  flex-wrap: wrap;
}
.c4-root .out-segments button {
  border-radius: var(--c4-radius-btn);
  min-height: 28px;
  padding: 3px 10px;
}
.c4-root .out-segments [data-on=true],
.c4-root .c4-output button[aria-pressed=true] {
  color: var(--c4-accent);
  background: var(--c4-soft);
  border-color: transparent;
  font-weight: 500;
}
.c4-root .c4-output .out-content {
  overscroll-behavior: contain;
  scrollbar-width: thin;
  max-height: min(390px, 42vh);
  overflow-x: auto;
}
.c4-root .c4-output .out-track {
  overflow: hidden;
}
.c4-root .c4-output .out-metrics {
  gap: 8px;
  margin: 12px 0;
}
.c4-root .c4-output .out-metrics div {
  padding: 10px 12px;
  border-radius: var(--c4-radius-card);
}
.c4-root .c4-output .out-metrics strong {
  font-size: 20px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}
.c4-root .c4-output .out-primary-bar {
  margin: 6px 0 8px;
  gap: 6px;
}
.c4-root .c4-output .out-primary-bar button {
  border: 1px solid var(--c4-edge);
  background: var(--c4-wash);
  border-radius: var(--c4-radius-btn);
  padding: 4px 12px;
  min-height: 32px;
  font-size: 13px;
  font-weight: 500;
}
.c4-root .c4-output .out-primary-bar button[data-action="apply-selected"],
.c4-root .c4-output .out-option-bar button[data-action="apply-option"] {
  background: var(--c4-primary-bg);
  color: var(--c4-primary-fg);
  border-color: transparent;
  font-weight: 500;
}
.c4-root .c4-output .out-primary-bar button[data-action="apply-selected"]:disabled,
.c4-root .c4-output .out-primary-bar button[data-action="quote-selected"]:disabled,
.c4-root .c4-output .out-option-bar button[data-action="apply-option"]:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.c4-root .c4-output .out-primary-bar button[data-action="export"] {
  background: var(--c4-primary-bg);
  color: var(--c4-primary-fg);
  border-color: transparent;
  font-weight: 500;
}
.c4-root .c4-output[data-has-check="1"] .out-primary-bar button[data-action="export"] {
  background: var(--c4-wash);
  color: var(--c4-text);
  border-color: var(--c4-edge);
}
.c4-root .c4-output .out-check-tools {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-left: auto;
}
.c4-root .c4-output .out-check-tools button {
  min-height: 24px;
  padding: 2px 8px;
  font-size: 11px;
  border-radius: var(--c4-radius-btn);
}
.c4-root .c4-output .out-option-bar {
  padding-top: 8px;
  border-top: 1px solid var(--c4-edge);
}
.c4-root .c4-output .out-option-bar select {
  flex: 1;
  min-width: 120px;
}
.c4-root .c4-output .out-primary-bar button[data-on="true"]:not([data-action="export"]),
.c4-root .c4-output .out-segments button[data-on="true"] {
  background: color-mix(in srgb, var(--c4-accent) 16%, var(--c4-surface));
  color: var(--c4-text);
  border-color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-output .out-hint {
  font-size: 12px;
  color: var(--c4-muted);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 4px 0;
}
.c4-root .c4-output .out-more {
  margin-top: 8px;
  border-top: 1px solid var(--c4-edge);
  padding-top: 8px;
}
.c4-root .c4-output .out-more > summary {
  font-size: 12px;
  color: var(--c4-muted);
  font-weight: 500;
  cursor: pointer;
}
.c4-root .c4-output .out-more-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
  padding: 8px 10px;
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface);
}
.c4-root .c4-output .out-more-body button {
  background: var(--c4-wash);
  border: 1px solid var(--c4-edge);
  border-radius: var(--c4-radius-btn);
  padding: 4px 10px;
}
.c4-root .c4-output .out-lineage {
  font-size: 12px;
  color: var(--c4-muted);
}
.c4-root .c4-output[data-picking="1"] :is(.out-head strong button, .out-content button, .out-metrics button, .out-groups button) {
  border: 1px dashed color-mix(in srgb, var(--c4-accent) 55%, var(--c4-edge-strong));
  background: var(--c4-soft);
  color: var(--c4-text);
  border-radius: 6px;
  padding: 3px 8px;
  min-height: 28px;
}
.c4-root .c4-output .out-footer {
  border-top: 1px solid var(--c4-edge);
  padding-top: 10px;
}
.c4-root .out-footer button[data-on=true],
.c4-root .c4-direct button:first-of-type:not(:only-of-type) {
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-weight: 500;
  border-color: transparent;
  padding-inline: 14px;
}
.c4-root .c4-direct {
  border-color: var(--c4-edge);
  border-radius: var(--c4-radius-card);
  padding: 10px 12px;
  background: var(--c4-surface);
}
.c4-root .c4-direct .c4-diff {
  scrollbar-width: thin;
  overscroll-behavior: contain;
}
.c4-root .c4-direct button {
  min-height: 30px;
  margin-top: 6px;
}
.c4-root .c4-history-badge {
  margin: 4px 0;
}

/* Hover feedback only on pointer devices */
@media (hover: hover) {
  .c4-root .c4-shelf .c4-shelf-back:hover {
    background: var(--c4-surface-hover);
    border-color: var(--c4-accent-edge);
  }
  .c4-root .c4-shelf .c4-entry-row:hover {
    background: var(--c4-surface-hover);
    border-color: var(--c4-accent-edge);
  }
  .c4-root .c4-shelf .c4-entry-row:hover .c4-entry-icon {
    background: var(--c4-soft);
    border-color: var(--c4-accent-edge);
  }
  .c4-root .c4-shelf .c4-entry-row:hover .c4-entry-more {
    opacity: 1;
  }
  .c4-root .c4-shelf-ctx button:hover {
    background: var(--c4-wash);
  }
  .c4-root .c4-shelf-ctx button[data-tone="danger"]:hover {
    background: var(--c4-danger-soft);
  }
  .c4-root .c4-flow :is(.out-row button:not([data-on=true]), .out-groups button, .c4-btn:not([data-tone]), .c4-btn-ghost):hover {
    background: var(--c4-wash);
  }
  .c4-root .c4-output[data-picking="1"] :is(.out-head strong button, .out-content button, .out-metrics button, .out-groups button):hover {
    border-style: solid;
    border-color: var(--c4-accent);
    color: var(--c4-accent);
  }
}

/* Responsive narrow sidebar (358px target) */
@container (max-width: 420px) {
  .c4-root .c4-head {
    padding: 8px 10px;
    gap: 6px;
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root .cui-stage > .c4-flow {
    padding: 12px 12px 14px;
    gap: 10px;
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root .cui-stage > .c4-flow[data-welcome="1"] {
    padding: 20px 12px clamp(48px, 12vh, 96px);
    gap: 16px;
  }
  .c4-root .c4-welcome h1 {
    font-size: 21px;
  }
  .c4-root .c4-decision,
  .c4-root .c4-status {
    padding: 9px 10px;
  }
  .c4-root .c4-decision-reply {
    flex-wrap: wrap;
  }
  .c4-root .c4-decision-reply button {
    width: 100%;
  }
  .c4-root .c4-output .out-metrics {
    grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  }
  .dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-pill {
    max-width: 94px;
    padding: 0 6px;
  }
}

/* Transform/opacity motion with low-FPS and reduced-motion fallbacks */
@keyframes c4-enter {
  from {
    opacity: 0.72;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes c4-indet {
  0% {
    transform: translateX(-38%) scaleX(0.32);
    opacity: 0.65;
  }
  50% {
    transform: translateX(34%) scaleX(0.42);
    opacity: 1;
  }
  100% {
    transform: translateX(102%) scaleX(0.32);
    opacity: 0.65;
  }
}
@keyframes c4-measure {
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
}

@keyframes c4-pulse-ring {
  0% {
    transform: scale(0.92);
    opacity: 0.65;
  }
  70% {
    transform: scale(1.16);
    opacity: 0;
  }
  100% {
    transform: scale(1.16);
    opacity: 0;
  }
}
@keyframes c4-dash-flow {
  from {
    stroke-dashoffset: 24;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes c4-ring-spin {
  from {
    transform: rotate(-90deg);
  }
  to {
    transform: rotate(270deg);
  }
}

/* Header capability button indicator */
.c4-root .c4-head .c4-head-collab {
  position: relative;
}
.c4-root .c4-head .c4-head-collab.has-active {
  color: var(--c4-accent);
}
.c4-root .c4-head .c4-head-collab.has-active::after {
  content: "";
  position: absolute;
  top: 5px;
  right: 5px;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--c4-accent);
}
.dnb-panel.cui-v3-host .cui-root.c4-root[data-c4-page="1"] .c4-flow .c4-model-pill {
  max-width: 240px;
}
.dnb-panel.cui-v3-host .cui-root.c4-root .c4-flow .c4-model-pill[data-muted="1"] {
  opacity: 0.68;
  color: var(--c4-muted);
}

/* Prism 4-segment solid accent bar (zero CSS gradients) */
.c4-root .c4-prism-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px;
  width: 100%;
  height: 3px;
  flex: none;
  margin-bottom: 10px;
}
.c4-root .c4-prism-bar .c4-pb-1 { background: var(--cui-accent, var(--c4-accent)); border-radius: 2px; }
.c4-root .c4-prism-bar .c4-pb-2 { background: var(--cui-red, var(--c4-danger)); border-radius: 2px; }
.c4-root .c4-prism-bar .c4-pb-3 { background: var(--cui-amber, var(--c4-warn)); border-radius: 2px; }
.c4-root .c4-prism-bar .c4-pb-4 { background: var(--cui-green, var(--c4-ok)); border-radius: 2px; }

/* Collaboration status ribbon */
.c4-root .c4-collab-ribbon {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 2px 0;
  min-width: 0;
}
.c4-root .c4-collab-ribbon.is-compact {
  justify-content: flex-start;
  padding: 0;
  gap: 5px;
}
.c4-root .c4-collab-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 26px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  color: color-mix(in srgb, var(--c4-text) 82%, var(--c4-muted));
  font-size: 11px;
  line-height: 1.3;
  white-space: nowrap;
}
.c4-root .c4-collab-chip:hover {
  border-color: var(--c4-accent-edge);
  color: var(--c4-text);
}
.c4-root .c4-collab-chip[data-active="1"] {
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-text);
}
.c4-root .c4-collab-chip[data-muted="1"] {
  opacity: 0.72;
}
.c4-root .c4-collab-chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--c4-faint);
  flex: none;
}
.c4-root .c4-collab-chip[data-active="1"] .c4-collab-chip-dot {
  background: var(--c4-accent);
}
.c4-root .c4-collab-chip-k {
  color: color-mix(in srgb, var(--c4-text) 78%, var(--c4-muted));
}
.c4-root .c4-collab-chip-v {
  color: var(--c4-text);
  font-weight: 500;
}

/* Collaboration drawer overlay */
.c4-root .c4-collab-backdrop {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  justify-content: flex-end;
  background: color-mix(in srgb, var(--c4-bg) 82%, transparent);
}
.c4-root .c4-collab-drawer {
  width: min(410px, 100%);
  height: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  border-left: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface-elev);
  color: var(--c4-text);
}
@container (max-width: 480px) {
  .c4-root .c4-collab-drawer {
    width: 100%;
    border-left: 0;
  }
}
.c4-root .c4-collab-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--c4-edge);
  flex: none;
}
.c4-root .c4-collab-head-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 14px;
  font-weight: 500;
}
.c4-root .c4-collab-head-title svg {
  color: var(--c4-accent);
}
.c4-root .c4-collab-close {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: var(--c4-radius-btn);
  background: transparent;
  color: var(--c4-muted);
}
.c4-root .c4-collab-close:hover {
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-root .c4-collab-feedback {
  margin: 10px 14px 0;
  padding: 7px 10px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-soft);
  font-size: 12px;
  color: var(--c4-text);
  flex: none;
}
.c4-root .c4-collab-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.c4-root .c4-collab-sec {
  padding: 11px 12px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.c4-root .c4-collab-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.c4-root .c4-collab-row-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.c4-root .c4-collab-row-copy strong {
  font-size: 13px;
  font-weight: 500;
}
.c4-root .c4-collab-row-copy small {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--c4-muted);
}
.c4-root .c4-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 26px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-wash);
  color: var(--c4-muted);
  font-size: 11px;
  flex: none;
  white-space: nowrap;
}
.c4-root .c4-switch[aria-checked="true"] {
  border-color: var(--c4-accent-edge);
  background: var(--c4-soft);
  color: var(--c4-accent);
  font-weight: 500;
}
.c4-root .c4-switch-knob {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: currentColor;
}
.c4-root .c4-collab-subhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--c4-muted);
  padding-top: 2px;
}
.c4-root .c4-collab-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.c4-root .c4-collab-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 9px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
}
.c4-root .c4-collab-item-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}
.c4-root .c4-collab-item-name {
  font-size: 12px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-collab-item-main small {
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-root .c4-collab-mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
  padding: 2px 9px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-surface);
  color: var(--c4-text);
  font-size: 11px;
  flex: none;
  white-space: nowrap;
}
.c4-root .c4-collab-mini-btn[data-on="1"] {
  border-color: var(--c4-accent-edge);
  color: var(--c4-accent);
  background: var(--c4-soft);
}
.c4-root .c4-collab-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 4px 10px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-edge);
  background: var(--c4-well);
  color: var(--c4-text);
  font-size: 11.5px;
}
.c4-root .c4-collab-empty {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--c4-muted);
}
.c4-root .c4-mission-create,
.c4-root .c4-mission-active {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.c4-root .c4-mission-active-info {
  flex: 1;
  min-width: 140px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.c4-root .c4-mission-active-info strong {
  font-size: 12.5px;
  font-weight: 500;
}
.c4-root .c4-mission-active-info small {
  font-size: 11px;
  color: var(--c4-muted);
}
.c4-root .c4-collab-input {
  flex: 1;
  min-width: 140px;
  height: 30px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-well);
  color: var(--c4-text);
  font-size: 12px;
}
.c4-root .c4-collab-primary-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 4px 12px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-primary-bg);
  color: var(--c4-primary-fg);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
}
.c4-root .c4-shelf-curate-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--c4-radius-card);
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-soft);
}
.c4-root .c4-shelf-curate-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--c4-text);
}
.c4-root .c4-shelf-curate-all {
  min-height: 26px;
  padding: 2px 10px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid var(--c4-accent-edge);
  background: var(--c4-primary-bg);
  color: var(--c4-primary-fg);
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}
.c4-root .c4-shelf-curate-all:disabled {
  opacity: 0.55;
  cursor: wait;
}
.c4-root .c4-shelf-curate-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.c4-root .c4-shelf-curate-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  min-height: 26px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--c4-edge-strong);
  background: var(--c4-surface);
  color: var(--c4-text);
  font-size: 11.5px;
  cursor: pointer;
}
.c4-root .c4-shelf-curate-chip span {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.c4-root .c4-shelf-curate-chip em {
  font-style: normal;
  color: var(--c4-accent);
  font-size: 11px;
  flex: none;
}
.c4-root .c4-shelf-curate-chip:hover:not(:disabled) {
  border-color: var(--c4-accent-edge);
  background: var(--c4-surface-hover);
}
.c4-root .c4-shelf-backdrop {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  max-width: none;
  max-height: none;
  margin: 0;
  border: none;
  z-index: 62;
  display: grid;
  place-items: center;
  padding: 20px;
  background: color-mix(in srgb, var(--c4-bg) 62%, transparent);
}
.c4-root .c4-shelf.c4-shelf-modal {
  width: min(560px, 92vw);
  max-height: min(78vh, 640px);
  padding: 14px 16px;
  border: 1px solid var(--c4-edge-strong);
  border-radius: var(--c4-radius-card);
  background: var(--c4-surface-elev);
  overflow: hidden;
}
.c4-root .c4-shelf.c4-shelf-modal .c4-shelf-list {
  overflow-y: auto;
  max-height: min(52vh, 420px);
}
.c4-root .c4-shelf.c4-shelf-modal .c4-shelf-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 28px;
  width: 28px;
  padding: 0;
  border-color: transparent;
  background: transparent;
  color: var(--c4-muted);
}
.c4-root .c4-shelf.c4-shelf-modal .c4-shelf-back:hover {
  border-color: var(--c4-edge);
  background: var(--c4-wash);
  color: var(--c4-text);
}
.c4-root .c4-entry-remove {
  flex: none;
  min-height: 26px;
  padding: 2px 8px;
  border-radius: var(--c4-radius-btn);
  border: 1px solid transparent;
  background: transparent;
  color: var(--c4-muted);
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease;
}
.c4-root .c4-entry-remove:hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--c4-danger) 42%, var(--c4-edge));
  background: var(--c4-danger-soft);
  color: var(--c4-danger);
}
.c4-root .c4-entry-remove:disabled {
  opacity: 0.5;
  cursor: wait;
}
`
