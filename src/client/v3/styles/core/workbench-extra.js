/**
 * src/client/v3/styles/core/workbench-extra.js — Extracted from v3/styles/pages-core.js.
 */
export const CSS_CUI_WB_EXTRA = `
  .cui-dual-channel-actions {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    flex-shrink: 0;
  }
  .cui-dual-channel-detail {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 5px;
    border-top: 1px solid var(--cui-border, var(--dnb-border));
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-2));
  }
  .cui-dual-channel-subrow {
    overflow-wrap: anywhere;
  }
  .cui-rcpt-mut-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 9px;
    border-radius: var(--cui-btn-radius, 999px);
    border: 1px solid var(--cui-accent-border, var(--cui-border));
    background: var(--cui-accent-soft, rgba(56, 189, 248, 0.12));
    color: var(--cui-accent-hi, var(--cui-accent, #38bdf8));
    font: inherit;
    font-size: 11px;
    font-weight: 500;
    cursor: pointer;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .cui-rcpt-mut-btn[data-risk="warn"] {
    border-color: color-mix(in srgb, var(--cui-amber, #f59e0b) 42%, transparent);
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.14));
    color: var(--cui-amber, #f59e0b);
  }
  .cui-rcpt-mut-btn[data-risk="high"] {
    border-color: color-mix(in srgb, var(--cui-red, #ef4444) 45%, transparent);
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.14));
    color: var(--cui-red, #ff6b6b);
  }
  .cui-rcpt-mut-btn:hover {
    border-color: var(--cui-border-strong, var(--cui-accent));
    filter: brightness(1.06);
  }
  .cui-rcpt-mut-caret {
    font-size: 11px;
    opacity: 0.85;
  }
  .cui-rcpt-mut-list {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 6px;
    padding: 9px 10px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-well, rgba(128, 138, 156, 0.08));
  }
  .cui-rcpt-guide {
    display: flex;
    flex-direction: column;
    gap: 7px;
    padding: 8px 10px;
    border-radius: calc(var(--cui-radius, 10px) - 2px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    border-left: 3px solid var(--cui-accent, #38bdf8);
    background: var(--cui-card, var(--dnb-card));
  }
  .cui-rcpt-guide[data-risk="warn"] {
    border-left-color: var(--cui-amber, #f59e0b);
  }
  .cui-rcpt-guide[data-risk="high"] {
    border-left-color: var(--cui-red, #ef4444);
  }
  .cui-rcpt-guide-desc {
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--cui-text, var(--dnb-text));
    overflow-wrap: anywhere;
  }
  .cui-rcpt-mut-item {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding-bottom: 6px;
    border-bottom: 1px dashed var(--cui-border, var(--dnb-border));
  }
  .cui-rcpt-mut-item:last-child {
    padding-bottom: 0;
    border-bottom: none;
  }
  .cui-rcpt-mut-head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cui-rcpt-mut-ops {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-left: auto;
  }
  .cui-rcpt-mut-file {
    font-family: var(--cui-font-mono, monospace);
    font-size: 11.5px;
    font-weight: 500;
    color: var(--cui-text, var(--dnb-text));
    overflow-wrap: anywhere;
  }
  .cui-rcpt-mut-tag {
    font-size: 11px;
    font-weight: 500;
    padding: 1px 6px;
    border-radius: var(--cui-btn-radius, 999px);
    background: var(--cui-amber-soft, rgba(245, 158, 11, 0.14));
    color: var(--cui-amber, #f59e0b);
  }
  .cui-rcpt-mut-tag[data-risk="high"] {
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.14));
    color: var(--cui-red, #ef4444);
  }
  .cui-rcpt-mut-tag[data-risk="info"] {
    background: var(--cui-accent-soft, rgba(56, 189, 248, 0.13));
    color: var(--cui-accent-hi, var(--cui-accent, #38bdf8));
  }
  .cui-rcpt-mut-diff {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-family: var(--cui-font-mono, monospace);
    font-size: 11px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  .cui-rcpt-mut-old {
    padding: 4px 7px;
    border-radius: 6px;
    background: var(--cui-red-soft, rgba(239, 68, 68, 0.12));
    color: var(--cui-red, #fca5a5);
  }
  .cui-rcpt-mut-new {
    padding: 4px 7px;
    border-radius: 6px;
    background: var(--cui-green-soft, rgba(16, 185, 129, 0.12));
    color: var(--cui-green, #34d399);
  }
  html[data-ds-theme-source="light"] .cui-rcpt-mut-old {
    color: #b91c1c;
    background: rgba(239, 68, 68, 0.09);
  }
  html[data-ds-theme-source="light"] .cui-rcpt-mut-new {
    color: #047857;
    background: rgba(16, 185, 129, 0.09);
  }
  .cui-rcpt-mut-empty,
  .cui-rcpt-mut-more {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-rcpt-editor {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 7px;
    margin-top: 6px;
    padding: 9px 10px;
    border-radius: var(--cui-radius, 10px);
    border: 1px solid var(--cui-border, var(--dnb-border));
    background: var(--cui-well, rgba(128, 138, 156, 0.08));
  }
  .cui-rcpt-quick-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 5px;
  }
  .cui-rcpt-quick-label {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-rcpt-textarea {
    width: 100%;
    box-sizing: border-box;
    min-height: 62px;
    max-height: 180px;
    padding: 7px 9px;
    border-radius: 8px;
    border: 1px solid var(--cui-border-strong, var(--dnb-border-strong));
    background: var(--cui-card, var(--dnb-card));
    color: var(--cui-text, var(--dnb-text));
    font: inherit;
    font-size: 12px;
    line-height: 1.5;
    resize: vertical;
    outline: none;
  }
  .cui-rcpt-textarea:focus {
    border-color: var(--cui-accent, var(--dnb-accent));
    box-shadow: 0 0 0 2px var(--cui-accent-soft, rgba(56, 189, 248, 0.16));
  }
  .cui-rcpt-editor-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
  }
  .cui-rcpt-editor-hint {
    font-size: 11px;
    color: var(--cui-muted, var(--dnb-text-3));
  }
  .cui-rcpt-editor-btns {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
  }
  [data-cui-theme="prism"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-rcpt-guide, .cui-simple-qa-card) {
    border-radius: 5px;
    border-color: color-mix(in srgb, var(--cui-prism-card-accent, #4C8DF6) 24%, var(--cui-border));
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }
  [data-cui-theme="linen"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-rcpt-guide, .cui-simple-qa-card) {
    border-radius: 12px;
    box-shadow: none;
  }
  [data-cui-theme="glass"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-simple-qa-card) {
    border-radius: 12px;
    background: var(--cui-mica-card, var(--cui-card));
  }
  [data-cui-theme="slate"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-rcpt-guide, .cui-simple-qa-card) {
    border-radius: 7px;
  }
  [data-cui-theme="class"] :is(.cui-dual-channel-strip, .cui-rcpt-mut-list, .cui-rcpt-editor, .cui-rcpt-guide, .cui-simple-qa-card) {
    border-radius: 8px;
  }
  .cui-home-zone {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .cui-home-zone-hd {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 2px;
  }
  .cui-home-zone-hd::after {
    content: '';
    flex: 1;
    height: 1px;
    background: color-mix(in srgb, var(--cui-border, var(--dnb-border)) 78%, transparent);
  }
  .cui-home-zone-title {
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.02em;
    color: var(--cui-muted, var(--dnb-text-3));
    white-space: nowrap;
  }
  .cui-home-zone-fold {
    order: 2;
    flex-shrink: 0;
    font-size: 11px;
    margin-left: 2px;
  }
  .cui-simple-card-foot {
    margin-top: 4px;
    padding-top: 8px;
    border-top: 1px solid color-mix(in srgb, var(--cui-border, var(--dnb-border)) 64%, transparent);
  }
  .cui-simple-actions-bar {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding-top: 0;
  }
  html[data-ds-theme-source="light"] .cui-v3-host[data-cui-theme="glass"]:not([data-dnb-skin="custom"]) .dnb-sec-bar {
    background: var(--dsw-alias-bg-layer-2, var(--dnb-elevated, #f5f7fb));
  }
  html[data-ds-theme-source="light"] .cui-v3-host[data-cui-theme="slate"]:not([data-dnb-skin="custom"]) .dnb-sec-bar {
    background: var(--dsw-alias-bg-layer-2, var(--dnb-elevated, #f5f7fb));
  }
  html[data-ds-theme-source="light"] .cui-v3-host[data-cui-theme="prism"]:not([data-dnb-skin="custom"]) .dnb-sec-bar {
    background: var(--dsw-alias-bg-layer-2, var(--dnb-elevated, #f5f7fb));
  }
  @container chief-bar (max-width: 265px) {
    .cui-chief-name[data-default-name="1"] .cui-chief-char:nth-child(-n+4) { display: none; }
  }
  .cui-top-alerts-zone {
    flex: 0 0 auto;
    min-height: 0;
    max-height: min(36vh, 330px);
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 5px 12px;
    border-bottom: 1px solid var(--cui-border);
  }
  .cui-top-alerts-zone:has(> .cui-alert-list:only-child:empty),
  .cui-alert-list:empty,
  .cui-advisor-zone:empty { display: none; }
  .cui-top-alerts-zone > [data-cui-safety-reminder] {
    margin: 0;
    padding: 4px 8px;
    gap: 6px;
    font-size: 12px;
    box-shadow: none;
  }
  [data-cui-safety-reminder] button.cui-btn {
    min-height: 25px;
    padding: 3px 8px;
    white-space: nowrap;
    flex-shrink: 0;
    font-size: 11px;
  }
  .cui-alert-list { display: flex; flex-wrap: wrap; gap: 2px 12px; align-items: center; }
  [data-cui-safety-reminder] + .cui-alert-list:not(:empty) { margin-top: 3px; }
  .cui-notice, .cui-home-more { min-width: 0; max-width: 100%; }
  .cui-notice[open], .cui-alert-list > .cui-banner { flex: 1 0 100%; margin: 0; min-width: 0; }
  .cui-alert-list > .cui-job-link { padding: 3px 0; border: 0; background: none; }
  .cui-notice > summary, .cui-home-more > summary {
    color: var(--cui-muted);
    cursor: pointer;
    font-size: 12px;
    line-height: 1.5;
    padding: 4px 0;
    overflow-wrap: anywhere;
  }
  .cui-notice[data-priority="decision"] > summary { color: var(--cui-text); font-weight: 500; }
  .cui-notice[data-priority="decision"] > summary::marker { color: var(--cui-amber); }
  .cui-notice > .cui-banner, .cui-notice > .dnb-sug-group { margin: 2px 0 5px; }
  .cui-notice .cui-banner > *, .cui-notice .dnb-sug-group { min-width: 0; max-width: 100%; }
  .cui-notice .dnb-sug-top { flex-wrap: wrap; gap: 4px; }
  .cui-notice .cui-rcpt-mut-btn { white-space: normal; overflow-wrap: anywhere; }
  .cui-home-more { margin-top: 3px; }
  .cui-home-more > summary { font-size: 11.5px; width: fit-content; }
  .cui-home-more > .cui-simple-big-btn { margin-top: 6px; width: 100%; }
  .cui-home-more > summary:hover, .cui-notice > summary:hover { color: var(--cui-accent); }
  .cui-home-zone { min-width: 0; }
  .cui-page-wrap > .cui-home-zone[data-dnb-section] {
    margin-top: 4px;
    padding-top: 10px;
    border-top: 1px solid var(--cui-border);
  }
  .cui-page-wrap > .cui-home-zone:first-child { margin-top: 0; padding-top: 0; border-top: 0; }
  .cui-simple-progress-card {
    padding: 11px 12px;
    gap: 8px;
    border-color: color-mix(in srgb, var(--cui-accent, var(--dnb-accent)) 28%, var(--cui-border, var(--dnb-border)));
    background: color-mix(in srgb, var(--cui-card, var(--dnb-card)) 94%, var(--cui-accent, var(--dnb-accent)) 6%);
  }
  .cui-simple-progress-card .cui-simple-hero-title { font-size: 14px; font-weight: 500; }
  .cui-current-task { display: flex; gap: 8px; line-height: 1.55; font-size: 13px; color: var(--cui-text); }
  .cui-current-task span:first-child { flex: none; color: var(--cui-muted); }
  .cui-current-task span:last-child { overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
  .cui-update-progress { display: inline-flex; flex-shrink: 0; align-items: center; gap: 4px; padding: 3px 0 3px 5px; }
  .cui-simple-big-grid .cui-simple-big-btn {
    justify-content: center;
    min-height: 28px;
    padding: 4px 10px;
    font-size: 11.5px;
    border-radius: 8px;
  }
  .cui-simple-big-btn:not([data-tone]):not(:hover) {
    background: color-mix(in srgb, var(--cui-text) 5%, transparent);
    border-color: transparent;
  }
  .cui-home-zone > .dnb-qa-stream { border-top: 0; padding-top: 0; margin-top: 0; }
  .cui-simple-qa-q, .cui-simple-qa-a-body { font-size: 13px; overflow-wrap: anywhere; }
  .cui-simple-qa-q .dnb-qa-who { font-size: 11px; color: var(--cui-muted); flex-shrink: 0; }
  .cui-simple-qa-a-ops .dnb-mini-btn { font-size: 11px; color: var(--cui-muted); }
  .cui-team-usage {
    padding: 3px 5px;
    font: inherit;
    font-size: 11.5px;
    color: var(--cui-accent);
    border: 0;
    background: transparent;
    cursor: pointer;
  }
  .cui-team-usage:hover { text-decoration: underline; }
  .cui-member-state { font-size: 11px; color: var(--cui-muted); }
  [data-running="1"] > .cui-member-state { color: var(--cui-accent); }
  .cui-v3-host [data-team-compact="1"] .dnb-squad-sub-grid .dnb-squad-sub-card {
    min-height: 0;
    gap: 5px;
    background: var(--cui-card);
    border-color: var(--cui-border);
    box-shadow: none;
  }
  .cui-v3-host [data-team-compact="1"] .dnb-squad-sub-card .dnb-squad-sub-role {
    color: var(--cui-text);
    font-size: 12px;
    overflow-wrap: anywhere;
    white-space: normal;
  }
  .cui-top-alerts-zone:has(.cui-notice[open]) { max-height: min(48vh, 420px); }
  .cui-alert-list > .cui-notice[open] > summary { color: var(--cui-accent); }
  .cui-notice .cui-banner { box-shadow: none; }
  .cui-notice .cui-rcpt-guide-desc { font-size: 12px; }
  .cui-notice :is(.cui-rcpt-editor,.cui-rcpt-mut-list) { width: 100%; }

  /* v3.4.0 / v4.0.0 Waiting Center (low-entropy, 5 themes x light/dark + 358px narrow sidebar) */
  .cui-waiting-center {
    min-width: 0;
    margin-bottom: 8px;
    padding: 7px 9px;
    border: 1px solid var(--cui-border);
    border-radius: 10px;
    background: color-mix(in srgb, var(--cui-card) 86%, transparent);
    color: var(--cui-text);
    font-size: 12px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  .cui-waiting-center[data-tone="unknown"] {
    border-color: color-mix(in srgb, var(--cui-amber) 42%, var(--cui-border));
  }
  .cui-waiting-center[data-tone="blocked"] {
    border-color: color-mix(in srgb, var(--cui-danger, #e05252) 48%, var(--cui-border));
  }
  .cui-waiting-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 5px 6px;
  }
  .cui-waiting-head-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .cui-waiting-title-wrap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }
  .cui-waiting-title {
    font-weight: 600;
    font-size: 12px;
  }
  .cui-waiting-badge {
    display: inline-flex;
    align-items: center;
    padding: 0 6px;
    border-radius: 999px;
    font-size: 10.5px;
    line-height: 1.5;
    border: 1px solid var(--cui-border);
    color: var(--cui-muted);
    background: color-mix(in srgb, var(--cui-text) 5%, transparent);
  }
  .cui-waiting-badge[data-tone="unknown"],
  .cui-waiting-badge[data-tone="warn"] {
    color: var(--cui-amber);
    border-color: color-mix(in srgb, var(--cui-amber) 45%, transparent);
    background: color-mix(in srgb, var(--cui-amber) 12%, transparent);
  }
  .cui-waiting-reconcile-btn {
    height: 22px;
    font-size: 10.5px;
    padding: 0 7px;
    flex-shrink: 0;
  }
  .cui-waiting-notice {
    margin-top: 5px;
    padding: 4px 7px;
    border-radius: 6px;
    font-size: 11px;
    color: var(--cui-muted);
    background: color-mix(in srgb, var(--cui-text) 5%, transparent);
  }
  .cui-waiting-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 6px;
    min-width: 0;
  }
  .cui-waiting-item {
    min-width: 0;
    border: 1px solid color-mix(in srgb, var(--cui-border) 78%, transparent);
    border-radius: 7px;
    background: var(--cui-card);
    overflow: hidden;
  }
  .cui-waiting-summary {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 5px 8px;
    cursor: pointer;
    list-style: none;
    min-width: 0;
  }
  .cui-waiting-summary::-webkit-details-marker { display: none; }
  .cui-waiting-summary:focus-visible {
    outline: 2px solid var(--cui-accent);
    outline-offset: -2px;
  }
  .cui-waiting-summary-top {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }
  .cui-waiting-status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--cui-accent);
  }
  .cui-waiting-status-dot[data-status="unknown"] { background: var(--cui-amber); }
  .cui-waiting-status-dot[data-status="blocked"] { background: var(--cui-danger, #e05252); }
  .cui-waiting-status-dot[data-status="accepted"] { background: var(--cui-ok, #3aa76d); }
  .cui-waiting-status-dot[data-status="cancelled"],
  .cui-waiting-status-dot[data-status="stopped"] { background: var(--cui-muted); }
  .cui-waiting-item-title {
    font-weight: 600;
    font-size: 11.5px;
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-waiting-chip {
    display: inline-flex;
    align-items: center;
    padding: 0 5px;
    border-radius: 4px;
    font-size: 10px;
    line-height: 1.5;
    flex-shrink: 0;
    border: 1px solid var(--cui-border);
    color: var(--cui-muted);
    background: color-mix(in srgb, var(--cui-text) 4%, transparent);
  }
  .cui-waiting-chip[data-status="unknown"] { color: var(--cui-amber); border-color: color-mix(in srgb, var(--cui-amber) 45%, transparent); }
  .cui-waiting-chip[data-status="blocked"] { color: var(--cui-danger, #e05252); border-color: color-mix(in srgb, var(--cui-danger, #e05252) 45%, transparent); }
  .cui-waiting-chip[data-status="accepted"] { color: var(--cui-ok, #3aa76d); border-color: color-mix(in srgb, var(--cui-ok, #3aa76d) 45%, transparent); }
  .cui-waiting-elapsed {
    font-size: 10.5px;
    color: var(--cui-muted);
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
  .cui-waiting-elapsed.is-timeout {
    color: var(--cui-amber);
    font-weight: 600;
  }
  .cui-waiting-summary-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 8px;
    font-size: 10.5px;
    color: var(--cui-muted);
    min-width: 0;
    padding-left: 11px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .cui-waiting-unknown-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px 6px;
    margin-top: 6px;
    padding: 5px 8px;
    border-radius: 7px;
    border: 1px solid color-mix(in srgb, var(--cui-amber) 38%, var(--cui-border));
    background: color-mix(in srgb, var(--cui-amber) 8%, transparent);
    font-size: 11px;
    color: var(--cui-amber);
  }
  .cui-waiting-unknown-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }
  .cui-waiting-more-btn {
    align-self: flex-start;
    margin-top: 4px;
    height: 22px;
    padding: 0 8px;
    font-size: 10.5px;
  }
  .cui-waiting-timeout-warn {
    color: var(--cui-amber);
    font-weight: 600;
  }
  .cui-waiting-wakeup-tag {
    color: var(--cui-accent);
    font-weight: 500;
  }
  .cui-waiting-raw-cmd {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 10.5px;
    padding: 4px 6px;
    border-radius: 5px;
    background: color-mix(in srgb, var(--cui-text) 5%, transparent);
    color: var(--cui-muted);
    overflow-wrap: anywhere;
  }
  .cui-waiting-detail {
    border-top: 1px solid color-mix(in srgb, var(--cui-border) 70%, transparent);
    padding: 6px 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    background: color-mix(in srgb, var(--cui-text) 2%, transparent);
    min-width: 0;
  }
  .cui-waiting-node {
    display: grid;
    grid-template-columns: 7.4em minmax(0, 1fr);
    gap: 6px;
    font-size: 11px;
    align-items: start;
  }
  @media (max-width: 390px) {
    .cui-waiting-node {
      grid-template-columns: 1fr;
      gap: 2px;
    }
  }
  .cui-waiting-node-name {
    color: var(--cui-muted);
    font-weight: 600;
  }
  .cui-waiting-node-body {
    color: var(--cui-text);
    overflow-wrap: anywhere;
  }
  .cui-waiting-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding-top: 4px;
  }
  .cui-waiting-reject-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    padding-top: 2px;
  }
  .cui-waiting-reject-input {
    flex: 1 1 140px;
    min-width: 0;
    padding: 4px 8px;
    font-size: 11.5px;
    color: var(--cui-text);
    background: var(--cui-card);
    border: 1px solid var(--cui-border);
    border-radius: 6px;
  }
  .cui-waiting-audit {
    margin-top: 3px;
    font-size: 10.5px;
    color: var(--cui-muted);
  }
  .cui-waiting-audit summary {
    cursor: pointer;
  }
  .cui-waiting-audit-row {
    padding: 2px 0;
    overflow-wrap: anywhere;
  }
`
